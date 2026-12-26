// node tools/optional/check-tactics.mjs [--write | --notebook | --upgraded]
// While drafting, --set=types, --set=game or --set=tree tests a single file.
import {writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {guide} from '../fixtures/continuous-guide.mjs';
import {tacticWorkbench} from '../fixtures/tactic-workbench.mjs';
import {initialTools} from '../../guided/course/proof-unlocks.mjs';
import {tolls} from '../../guided/course/economy.mjs';
import {optionalTolls} from '../../guided/solutions/tactic-recipes.mjs';
import {answers,borrowedNotes} from '../../guided/optional/answers.mjs';
import {readingGroups} from '../../guided/optional/reading-order.mjs';
import {experiment} from '../../guided/engine/tools-for.mjs';

const root=new URL('../../guided/optional/',import.meta.url);
const subset=process.argv.find(arg=>arg.startsWith('--set='))?.slice(6);
const ids=process.argv.filter(arg=>arg.startsWith('opt.'));
const drafts=subset||ids.length;
const recipes={};
for(const key of subset?[subset]:['types','game','tree']){
    const mod=await import(new URL('tactics-'+key+'.mjs',root));
    const list=mod[({types:'type',game:'game',tree:'tree'})[key]+'Tactics'];
    assert(list,key);
    Object.assign(recipes,list);
}
const keep=process.argv.includes('--notebook'),upgraded=process.argv.includes('--upgraded');
const file=new URL('tactic-traces.mjs',root);
const results={},grants=new Set(initialTools),paid=new Set(),entered=new Map();
const {browser,page}=await tacticWorkbench();
let failures=0,total=0;
function unique(rows){
    const fresh=[];
    for(const row of rows){
        const name=row.match(/^(\w+)\s*:=/)?.[1];
        if(!name){fresh.push(row);continue}
        if(entered.has(name)){assert.equal(entered.get(name),row,name);continue}
        entered.set(name,row);
        fresh.push(row);
    }
    return fresh;
}
async function replay(q,rows,recipe,extra=[]){
    const cmd=recipe?rows.at(-1):null;
    if(recipe){
        assert(q.kind==='t'&&cmd&&recipe.title&&recipe.steps.every(([c,b,w])=>c&&b&&w),q.id);
        assert.deepEqual(answers[q.id].blocks.at(-1),[cmd],q.id+' 最后一段应只有助手生成的证明行');
    }
    const commands=recipe?[...recipe.steps.map(([c])=>c),'qed']:[];
    const {error,trace,generated}=await page.evaluate(o=>window.replay(o),{
        tools:[...grants,...(upgraded?['ttelimcond','ttapply2']:[])],
        q,rows:keep?unique(rows):rows,cmd,target:q.target,commands,keep
    });
    if(error){
        console.error(q.id,error,trace.at(-1));
        failures++;
        if(keep)throw Error(q.id);
        return;
    }
    if(recipe){
        assert.equal(trace.length,commands.length);
        assert.equal(trace.at(-1).goals.length,0);
        // The free input is exactly the line produced by qed. Verify a fresh
        // notebook with the same prerequisites but no extra paid tactics.
        if(!keep&&!upgraded){
            const direct=await page.evaluate(o=>window.replay(o),{
                tools:[...grants].filter(id=>!extra.includes(id)),
                q,rows:[...rows.slice(0,-1),generated]
            });
            assert(!direct.error,q.id+' 直接输入失败 '+direct.error);
        }
        results[q.id]={cmd:generated,trace};
        total+=trace.length;
        console.log(q.id,trace.length,'commands');
    }
}
try{
    for(const step of guide.route.steps){
        for(const buy of step.purchases)for(const tool of buy.grants)grants.add(tool);
        const current=step.question;
        if(keep&&current.kind.startsWith('t')&&!experiment(current)){
            const rows=guide.records[step.sourceLine].sections.flatMap(s=>s.commands);
            if(rows.length)await replay(current,rows);
        }
        for(const tool of step.grants)grants.add(tool);
        for(const group of readingGroups){
            if((group.after??guide.route.steps.at(-1).sourceLine)!==step.sourceLine)continue;
            for(const q of group.questions){
                if(q.kind!=='t')continue;
                const recipe=recipes[q.id];
                if(!keep&&(!recipe||ids.length&&!ids.includes(q.id)))continue;
                const answer=answers[q.id];
                const before=keep?[]:(answer.prior??[]).flatMap(p=>p.blocks.flat());
                const borrowed=keep?[]:borrowedNotes(answer).flatMap(set=>set.rows);
                const extra=[];
                for(const line of recipe?optionalTolls(recipe):[]){
                    const toll=tolls.find(t=>t.sourceLine===line);
                    assert(toll.after?.every(n=>guide.positions.get(n)<=guide.positions.get(step.sourceLine))??true);
                    paid.add(toll);
                    for(const tool of toll.grants)if(!grants.has(tool)){grants.add(tool);extra.push(tool)}
                }
                assert(step.balanceAfter>=[...paid].reduce((sum,t)=>sum+t.cost,0));
                await replay(q,[...before,...q.setup,...borrowed,...answer.blocks.flat()],recipe,extra);
                if(!keep){for(const tool of extra)grants.delete(tool);paid.clear()}
            }
        }
    }
    // The demonstrations run after the route so that their definitions
    // cannot help any of the submitted proofs.
    if(keep){
        for(const [id,{application,demo}] of Object.entries(answers)){
            if(!application&&!demo)continue;
            const rows=demo?.lines??application.rows;
            const last=rows.at(-1).split(' := ')[0];
            if(application)await replay({id,checkTarget:application.goal},rows);
            else{
                const {error}=await page.evaluate(o=>window.replay(o),{
                    tools:[...grants],rows:unique(rows),keep:true
                });
                assert(!error,last+' '+error);
            }
            console.log(id,'example OK');
        }
    }
    assert.equal(failures,0);
    assert.equal(Object.keys(results).length,ids.length||Object.keys(recipes).length);
    const source='// Generated by tools/optional/check-tactics.mjs --write\nexport const traces={\n'+
        Object.entries(results).map(([id,r])=>'    '+JSON.stringify(id)+':'+JSON.stringify(r)).join(',\n')+'\n};\n';
    if(!drafts){
        if(process.argv.includes('--write')&&!keep&&!upgraded)writeFileSync(file,source);
        else assert.equal(readFileSync(file,'utf8').replaceAll('\r',''),source);
    }
    console.log('Verified',Object.keys(results).length,'assistant proofs,',total,'steps');
}finally{await browser.close()}

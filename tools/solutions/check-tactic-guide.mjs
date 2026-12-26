import {tacticWorkbench} from '../fixtures/tactic-workbench.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {loadGuide} from '../../guided/solutions/catalog.mjs';
import {typeDependencies,typeReferences} from '../../guided/solutions/continuous-type.mjs';
import {experiment} from '../../guided/engine/tools-for.mjs';
import {tolls} from '../../guided/course/economy.mjs';
import {initialTools} from '../../guided/course/proof-unlocks.mjs';

import {recipes,optionalTolls} from '../../guided/solutions/tactic-recipes.mjs';

const guided=new URL('../../guided/',import.meta.url);
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL(url),'utf8'))});
const guide=await loadGuide();
const {browser,page}=await tacticWorkbench();

const grants=new Set(initialTools),defs=new Map();
const stages=new Map();
for(const step of guide.route.steps){
    const {sourceLine:line,question:q}=step;
    for(const buy of step.purchases)for(const t of buy.grants)grants.add(t);
    if(q.kind.startsWith('t')&&!experiment(q)){
        const rows=guide.records[line].sections?.flatMap(s=>s.commands)??[];
        const needed=new Set();
        // A single exercise only needs the earlier definitions its rows refer to.
        const prior=new Map(defs);
        function visit(row){
            for(const id of typeReferences(row)){
                const d=prior.get(id);
                if(d&&!needed.has(d)){needed.add(d);visit(d);}
            }
        }
        for(const row of rows){
            visit(row);
            const name=row.match(/^(\w+)\s*:=/)?.[1];
            if(name)defs.set(name,row);
        }
        const before=[...prior.values()].filter(row=>needed.has(row));
        stages.set(line,{tools:[...grants],q,rows,before});
    }
    for(const t of step.grants)grants.add(t);
}

const keep=process.argv.includes('--notebook'),write=process.argv.includes('--write');
const upgraded=process.argv.includes('--upgraded');
const file=new URL('solutions/tactic-traces.mjs',guided);
const results={},purchased=new Set();
let total=0,failures=0,replayed=0;
try{
    for(const [line,{tools,q,rows,before}] of stages){
        const recipe=recipes[line];
        if(!recipe&&!keep)continue;
        if(!recipe&&!rows.length)continue;
        const step=guide.stepByLine.get(line);
        const extra=recipe?optionalTolls(recipe):[];
        if(!keep)purchased.clear();
        for(const id of extra){
            const toll=tolls.find(t=>t.sourceLine===id);
            assert(toll.after?.every(l=>guide.stepByLine.get(l).number<step.number)??true);
            purchased.add(id);
        }
        const optional=tolls.filter(t=>purchased.has(t.sourceLine));
        assert(step.balanceBeforeProof>=optional.reduce((n,t)=>n+t.cost,0),line+' 可选工具余额不足');
        const commands=recipe?[...recipe.steps.map(([c])=>c),'qed']:[];
        const cmd=recipe?rows.at(-1):null;
        if(recipe){
            assert(q.kind==='t'&&cmd,line+' 须替代本题最后一行');
            assert(recipe.title&&recipe.steps.every(([c,b,w])=>c&&b&&w),line+' 缺少命令、分支或讲解');
        }
        const {error,trace,generated}=await page.evaluate(o=>window.replay(o),{
            tools:[...tools,...optional.flatMap(t=>t.grants),...(upgraded?['ttelimcond','ttapply2']:[])],
            q,rows:keep?rows:[...before,...rows],
            cmd,target:q.target,commands,keep
        });
        if(error){
            console.error(line,error,trace.at(-1));
            failures++;
            if(keep)break;
            continue;
        }
        replayed++;
        if(recipe){
            assert.equal(trace.length,commands.length);
            assert.equal(trace.at(-1).goals.length,0);
            // Reaching the same goal can conceal a second proof that skips
            // the very lemmas the reader has just entered. A definition may
            // be expanded for destruct, but then the explanation must say so.
            const used=row=>new Set([...typeDependencies(row)].filter(k=>defs.has(k)));
            const handwritten=used(cmd),assisted=used(generated);
            for(const name of handwritten){
                if(assisted.has(name))continue;
                assert(recipe.steps.some(([,,why])=>why.includes(name)&&why.includes('展开')),
                    line+' 助手绕过了逐行证明里的 '+name);
            }
            for(const name of assisted)assert(handwritten.has(name),line+' 助手另用了 '+name);
            results[line]={cmd,trace};
            total+=trace.length;
        }
    }
    assert.equal(failures,0);
    assert.equal(Object.keys(results).length,Object.keys(recipes).length);
    const content='// 由 node tools/solutions/check-tactic-guide.mjs --write 从工作台生成。\nexport const traces={\n'+
        Object.entries(results).map(([line,r])=>'    '+line+':'+JSON.stringify(r)).join(',\n')+'\n};\n';
    if(write&&!keep&&!upgraded)writeFileSync(file,content);
    else assert(readFileSync(file,'utf8')===content,'目标或分支变化，请重新检查示范');
    console.log('Verified '+Object.keys(results).length+' assistant proofs, '+total+' steps, '+replayed+' gates');
}finally{await browser.close();}

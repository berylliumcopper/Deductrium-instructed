import {readFile,readdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {context,replay,discover} from '../fixtures/fs-fixtures.mjs';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {SavesParser} from '../../guided/engine/fs/savesparser.js';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {sections,lessonFor} from '../../guided/content/logic/fs.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {allTolls,buyToll} from '../../guided/course/economy.mjs';
import {walkthroughPacksFor} from '../../guided/content/logic/theorem-packs.mjs';
const root=new URL('../../',import.meta.url), json=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));
const catalog=(await json('guided/data/catalog.json')).filter(q=>q.kind==='p'||q.kind==='d');
const byLine=new Map(catalog.map(q=>[q.sourceLine,q]));
if(process.argv.includes('--discover')){
    const dir=new URL('saves/',root);
    const name=(await readdir(dir)).find(s=>s.endsWith('.txt'));
    const source=initFormalSystem(true).fs;
    new SavesParser().deserializeArr(source,JSON.parse(new LegacyCodec('survival').deserializeStr((await readFile(new URL(name,dir),'utf8')).trim()).split('-(=)-')[2]));
    // Generate arithmetic macro in the reference kernel to obtain its derivation,
    // then expand it and verify each permitted step in the player's tool context.
    source.generateZLiteralOp('.-13*23');
    const fixtures={};
    for(const s of sections){
        if(s.id.includes('experiment'))continue;
        const questions=catalog.filter(q=>lessonFor(q).section===s.id);
        questions.sort((a,b)=>Number(b.sourceLine===s.gateLine)-Number(a.sourceLine===s.gateLine));
        const manual={
            208:[["a2",[],["$1","$2","$3"]],["a1",[],["($1>($2>$3))>(($1>$2)>($1>$3))","$0"]],["mp",[3,2],[]],["a2",[],["$0","$1>($2>$3)","($1>$2)>($1>$3)"]],["mp",[5,4],[]],["mp",[6,1],[]],["a2",[],["$0","$1>$2","$1>$3"]],["mp",[8,7],[]],["mp",[9,0],[]]],
            335:[['a6',[],['Vx:$1','x']]],
            363:[['a4',[],['$0','$1','$0']]],

            37:[['a1',[],['a','c>a']],['a1',[],['a','c']],['a2',[],['a','c>a','a']],['mp',[2,0],[]],['mp',[3,1],[]]],
            82:[['a1',[],['$0','$0>$0']],['a1',[],['$0','$0']],['a2',[],['$0','$0>$0','$0']],['mp',[2,0],[]],['mp',[3,1],[]]],
        };
        for(const q of questions){
            const earnedPacks=walkthroughPacksFor(q);
            const steps=manual[q.sourceLine]||discover(q,source,earnedPacks);
            if(!steps)continue;
            replay(q,steps,earnedPacks);
            fixtures[q.sourceLine]=steps;
            console.log(s.id,q.sourceLine,steps.length);
            break;
        }
        if(!questions.some(q=>fixtures[q.sourceLine]))console.log('missing',s.id);
    }
    for(const line of [397,398]){
        const q=byLine.get(line);
        fixtures[line]=discover(q,source,walkthroughPacksFor(q));
        assert(fixtures[line], 'Missing first-order pack entrance proof at '+line);
    }
    await writeFile(new URL('guided/data/milestones.json',root),JSON.stringify(fixtures,null,2)+'\n');
}else{
    const fixtures=await json('guided/data/milestones.json');
    for(const [line,steps] of Object.entries(fixtures)){
        const q=byLine.get(+line);assert.ok(q);
        // These two older examples take the paid branch. In particular,
        // the recorded proof of 437 applies a rule from 424.
        const fee=({437:424,682:272})[line];
        if(!fee){replay(q,steps,walkthroughPacksFor(q));continue}
        const gate=allTolls.find(g=>g.sourceLine===fee);
        const wallet=[gate.requires?[gate.requires]:[],gate.cost,0,0];
        assert(buyToll(wallet,'survival',gate.id,new Map(),new Map()));
        const bought=new Set([...walkthroughPacksFor(q),...gate.grants]);
        const gui=context(q,['macro','neg','hyp','andor','iff','mct','midt','mdt',...(gate.requires?[gate.requires]:[]),...bought],null,true);
        const fs=gui.formalSystem,parser=new ASTParser(),target=parser.parse(q.target);
        if(q.kind==='d')for(const h of target.nodes[0].nodes)fs.addHypothese(h);
        for(const [rule,conditionIdxs,values] of steps){
            assert(gui.getDeduction(rule),'未解锁 '+rule);
            fs.deduct({deductionIdx:rule,conditionIdxs,replaceValues:values.map(v=>parser.parse(v))});
        }
        const result=q.kind==='d'?fs.deductions[fs.addMacro('fixture','录制*')].value:fs.propositions.at(-1).value;
        assert(new ASTMgr().equal(result,target),'购买后重放未达到目标 '+line);
    }
    console.log('Verified '+Object.keys(fixtures).length+' formal-system proof fixtures with their assigned tools.');
}


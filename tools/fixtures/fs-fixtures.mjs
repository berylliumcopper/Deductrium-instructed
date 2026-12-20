// Build a survival context using the same reward dispatcher and rule lookup as the GUI.
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {FSGui} from '../../guided/engine/fs/gui.js';
import {FSCmd} from '../../guided/engine/fs/cmd.js';
import {experiment} from '../../guided/engine/tools-for.mjs';
import {Unlocks} from '../../guided/engine/unlocks.js';
import {toolsFor,supportRules} from './proof-fixture-tools.mjs';
import {walkthroughPacksFor} from '../../guided/content/logic/theorem-packs.mjs';
import {proofUnlocks,requiredProofTools} from '../../guided/course/proof-unlocks.mjs';
import {shortcuts,gateReady,hasGateTool} from '../../guided/course/economy.mjs';
import {SavesParser} from '../../guided/engine/fs/savesparser.js';
const parser=new ASTParser(), mgr=new ASTMgr(), writer=new SavesParser();
export function classicProofTools(q,extra=[]){
    const after=new Set(proofUnlocks.filter(route=>route.lines.includes(q.sourceLine)).flatMap(route=>route.tools));
    const needed=[...requiredProofTools(q),...walkthroughPacksFor(q).filter(id=>extra.includes(id))];
    const prepared=[...new Set([...toolsFor(q),...extra])];
    const owns=id=>prepared.includes(id)&&(!after.has(id)||needed.includes(id));
    // A free group reward can also be bought before the proof (272, 536).
    // Keep only prepared tools and never assume any exercise has been passed.
    const paid=shortcuts.filter(gate=>gate.guidePurchase&&hasGateTool(gate,owns)&&gateReady(gate,new Set(),owns));
    return prepared.filter(id=>owns(id)||paid.some(gate=>gate.grants.includes(id)));
}
export function context(q, earnedPacks=[],onGrant,exact=false){
    const {fs,arrD}=initFormalSystem(false);
    const gui=Object.create(FSGui.prototype);
    Object.assign(gui,{formalSystem:fs,deductions:arrD,metarules:[],skipRendering:true,cmd:{},onchangeOmitNF(){}});
    const u=new Unlocks(),tools=exact?earnedPacks:classicProofTools(q,earnedPacks);
    Object.assign(u,{fsGui:gui,rewards:tools});
    globalThis.document??={getElementById:()=>({classList:{remove(){}}})};
    for(const id of tools){
        const names=onGrant&&new Set(gui.deductions);
        const operators=fs.fastmetarules;
        u.grant(id);
        if(onGrant)onGrant(id,gui.deductions.filter(name=>!names.has(name)),[...fs.fastmetarules].filter(op=>!operators.includes(op)));
    }
    for(const rule of supportRules(q))if(!gui.deductions.includes(rule))gui.addToDeductions(rule);
    const zone=experiment(q);
    if(zone==='apn5'||zone==='asep'){
        FSCmd.prototype.addWrongDeduction.call({gui,astparser:parser},zone==='apn5'?'apn5x':'asepx');
    }
    return gui;
}
function split(q){
    const ast=parser.parse(q.target);
    return q.kind==='d'?[ast.nodes[0].nodes,ast.nodes[1].nodes[0]]:[[],ast];
}
function match(pattern,term,bindings){
    if(pattern.type==='replvar'){
        if(!bindings.has(pattern.name))bindings.set(pattern.name,term);
        return mgr.equal(bindings.get(pattern.name),term);
    }
    return pattern.type===term.type&&pattern.name===term.name&&
        (pattern.nodes||[]).length===(term.nodes||[]).length&&
        (pattern.nodes||[]).every((v,i)=>match(v,term.nodes[i],bindings));
}
export function replay(q,proof,earnedPacks=[]){
    const gui=context(q,earnedPacks),fs=gui.formalSystem,[hyps,target]=split(q);
    for(const h of hyps)fs.addHypothese(h);
    for(const [rule,conditions,values] of proof){
        if(!gui.getDeduction(rule))throw Error('未解锁 '+rule);
        fs.deduct({deductionIdx:rule,conditionIdxs:conditions,replaceValues:values.map(v=>parser.parse(v))});
    }
    if(!mgr.equal(fs.propositions.at(-1)?.value,target))throw Error('结论不一致');
    if(q.kind==='d'&&!mgr.equal(fs.deductions[fs.addMacro('fixture','录制*')].value,parser.parse(q.target)))throw Error('宏条件或结论不一致');
}
export function discover(q,source,earnedPacks=[]){
    const gui=context(q,earnedPacks),allowed=new Map(),[hyps,target]=split(q);
    function canUse(name){
        if(!allowed.has(name))allowed.set(name,!!gui.getDeduction(name));
        return allowed.get(name);
    }
    source.fastmetarules='cvuqe><:#zZQR';
    const candidates=Object.entries(source.deductions).filter(([name,d])=>d.conditions.length===hyps.length);
    candidates.sort(([n,a],[m,b])=>Number(!canUse(n))-Number(!canUse(m))||(a.steps?.length??0)-(b.steps?.length??0));
    for(const [name,d] of candidates){
        const bindings=new Map();
        if(!match(d.conclusion,target,bindings)||!d.conditions.every((c,i)=>match(c,hyps[i],bindings)))continue;
        if(!d.replaceNames.every(n=>bindings.has(n)))continue;
        source.propositions=[];let budget=400;
        try{
            hyps.forEach(h=>source.addHypothese(h));
            source.deduct({deductionIdx:name,conditionIdxs:hyps.map((h,i)=>i),replaceValues:d.replaceNames.map(n=>bindings.get(n))},step=>{
                if(--budget<0)throw Error('fixture too long');
                if(canUse(step.deductionIdx))return null;
                if(!source.deductions[step.deductionIdx]?.steps?.length)throw Error('missing premise');
                return 'deep';
            });
            const steps=source.propositions.slice(hyps.length).map(p=>writer.serializeDeductionStep(p.from));
            replay(q,steps,earnedPacks);return steps;
        }catch(error){if(process.env.TRACE_GATE===String(q.sourceLine))console.log(name,String(error).slice(-350));}
    }
    return null;
}


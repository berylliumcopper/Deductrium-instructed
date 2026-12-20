// Guided side. Compile the active predicates, including OR inside AND, into
// positive rules. Only fresh survival runs, without legacy or creative flags.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary,newBook} from '../../guided/course/library.mjs';
import {proofSources,initialTools,requiredProofTools,hasProofTool,meetsProof} from '../../guided/course/proof-unlocks.mjs';
import {tollsFor,gateReady,allTolls,collectReward,buyToll,hintStepsFor,buyHintStep} from '../../guided/course/economy.mjs';
import {nativeRewards,nativeRewardGroups,nativeTolls} from '../../guided/data/economy-map.mjs';
import {mathematicalRewardsAfter} from '../../guided/course/achievements.mjs';
import {atom,all,any,or,no,tiles,at,byLine,original,clearCache} from './independent-map-graph.mjs';
const json=name=>JSON.parse(readFileSync(new URL('../../guided/data/'+name+'.json',import.meta.url)));
export const catalog=json('catalog'),rewards=json('rewards');
const lib=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const tasks=new Map(catalog.map(q=>[q.id,q])),items=new Map(rewards.map(r=>[r.id,r]));
const toLine=id=>tasks.get(id).sourceLine;
const qKey=n=>'Q'+n,fKey=g=>'F'+g.id,tool=id=>'T'+id,section=id=>'S'+id;
export const question=new Map(),reward=new Map(),fee=new Map(),coins=new Map();
export const issues=[];
const coord=new Map();
for(const [list,target,test] of [[catalog,question,t=>t.kind],[rewards,reward,t=>t.type===3],[nativeTolls,fee,t=>t.cost]]){
    for(const r of list){
        const t=at.get(r.hash);
        if(!t||!test(t)){
            if(original==='deductrium-main'&&r.sourceLine>=2782)continue;
            issues.push(['无对应坐标',r.sourceLine,r.hash]);continue;
        }
        target.set(t,r);coord.set(r.sourceLine,t);
        if(t.line!==r.sourceLine||r.id!==t.id||r.kind!==t.kind||r.cost!==t.cost)
            issues.push(['标识或数值',t.line,r.sourceLine,t.id,r.id,t.cost,r.cost]);
        if(t.kind){
            let raw=t.text.slice(0,t.text.lastIndexOf('\n#')).trim().replaceAll('\n','');
            if(!t.kind.startsWith('t'))raw=raw.replaceAll('||','|');
            if(raw!==r.target)issues.push(['目标不同',t.line,raw,r.target]);
        }
    }
}
for(const t of tiles)if(t.kind&&!question.has(t)||t.type===3&&!reward.has(t)||t.cost&&!fee.has(t))
    issues.push(['导学数据缺格',t.line,t.id]);
for(const c of [...nativeRewards.values()].flat().concat(nativeRewardGroups)){
    const t=at.get(c.hash??c.id)??tiles.find(t=>t.id===c.id);
    if(!t&&original==='deductrium-main'&&c.sourceLine>=2782)continue;
    if(!t?.amount||c.amount!==t.amount||t.line!==c.sourceLine||coins.has(t))
        issues.push(['奖励坐标或金额',c.sourceLine,t?.line,c.amount,t?.amount]);
    if(t)coins.set(t,c);
}

// Execute membership predicates with lazy Boolean inputs. A true leaf gives
// one sufficient set. These tests have only positive dependencies. Verify
// monotonicity on every branch before deleting the negative literals.
function choices(test){
    const state=new Map(),ask=key=>{
        if(!state.has(key))throw {key};
        return state.get(key);
    };
    function run(){
        try{return test(ask)?[[]]:[];}
        catch(e){
            if(!e.key)throw e;
            state.set(e.key,false);const a=run();
            state.set(e.key,true);const b=run();
            state.delete(e.key);
            const covers=(x,y)=>x.every(k=>y.includes(k));
            assert.ok(a.every(r=>b.some(s=>covers(s,r))),'non-monotone '+e.key);
            return a.concat(b.filter(r=>!a.some(s=>covers(s,r))).map(r=>[e.key,...r]));
        }
    }
    return run();
}
const rules=[],sources=new Map(),aliases=new Set();
function add(id,paths,required=[],spend=[]){
    for(const p of paths){
        const inputs=[...new Set([...required,...p])];
        const pay=spend.map(n=>coord.get(n));
        if(pay.some(t=>!t))continue;
        const r={id,inputs,spend:pay.map(t=>t.line)};
        if(!sources.has(id))sources.set(id,[]);
        sources.get(id).push(r);rules.push(r);
    }
}
function has(id){
    const k='H'+id;
    if(!aliases.has(id)){
        aliases.add(id);
        add(k,choices(ask=>hasProofTool(id,t=>ask(tool(t)))));
    }
    return k;
}
for(const id of initialTools)add(tool(id),[[]]);
for(const s of lib.routeSections){
    const book=newBook();
    add(section(s.id),choices(ask=>{
        book.passed={includes:id=>ask(qKey(toLine(id)))};
        return lib.isOpen(s,book,{includes:id=>ask(tool(id))});
    }));
}
for(const q of catalog){
    const required=[section(lib.byId.get(q.id).section),...requiredProofTools(q).map(has)];
    for(const g of tollsFor(q)){
        const gate='E'+g.id;
        if(!sources.has(gate))add(gate,[[fKey(g)],...(g.bypass?[[qKey(g.bypass)]]:[])]);
        required.push(gate);
    }
    add(qKey(q.sourceLine),[[]],required,[q.sourceLine]);
}
for(const r of proofSources){
    const paths=choices(ask=>meetsProof(r,{has:n=>ask(qKey(n))}));
    for(const id of r.tools)add(tool(id),paths);
}
for(const q of catalog){
    for(const id of mathematicalRewardsAfter(q,new Set(tasks.keys()))){
        const paths=choices(ask=>mathematicalRewardsAfter(q,{has:key=>ask(qKey(toLine(key)))}).includes(id));
        add(tool(id),paths,[qKey(q.sourceLine)]);
    }
}
// gateProgress counts missing exercises on every path, so inspecting it as
// one Boolean predicate would visit even irrelevant choices (over a billion
// cases for automatic inference). Check the common gate and each optional
// path independently, then recheck every minimal witness on the real gate.
function paymentPaths(gate){
    const pathsFor=g=>choices(ask=>gateReady(g,{has:n=>ask(qKey(n))},id=>ask(has(id))));
    if(!gate.approaches)return pathsFor(gate);
    const common=pathsFor({...gate,approaches:null});
    const alternatives=gate.approaches.flatMap(path=>
        pathsFor({approaches:[path],approachKey:gate.approachKey}));
    const paths=[];
    for(const prefix of common)for(const suffix of alternatives){
        const keys=new Set([...prefix,...suffix]);
        if(paths.some(p=>p.every(k=>keys.has(k))))continue;
        const ready=()=>gateReady(gate,{has:n=>keys.has(qKey(n))},id=>keys.has(has(id)));
        assert.ok(ready(),'missing purchase condition '+gate.sourceLine);
        for(const key of [...keys]){
            keys.delete(key);
            if(!ready())keys.add(key);
        }
        for(let i=paths.length-1;i>=0;i--)if([...keys].every(k=>paths[i].includes(k)))paths.splice(i,1);
        paths.push([...keys]);
    }
    return paths;
}
export const payments=new Map();
for(const g of allTolls){
    const receipts=[g.sourceLine,...g.extraTolls||[]];
    const paths=paymentPaths(g);
    // buyToll requires the actual mct receipt for the named special gate.
    add(fKey(g),paths,g.requires?[g.sourceLine===216?tool(g.requires):has(g.requires)]:[],receipts);
    for(const id of g.grants)add(tool(id),[[fKey(g)]]);
    // Some gates consult an earlier payment receipt as an alternative to
    // a proof. A fully paid native gate stores that receipt in the wallet.
    if(!g.shortcut&&!g.hint&&g.cost===g.nativeCost&&allTolls.some(t=>t.insteadToll===g.sourceLine)){
        add(tool(g.id),[[fKey(g)]]);
    }
    for(const n of receipts){
        const t=coord.get(n);
        if(!t)continue;
        if(!payments.has(t))payments.set(t,[]);
        payments.get(t).push(g);
    }
    // Price actually debited, including combined receipts and a repeat claim.
    const path=paths.find(p=>p.every(k=>k.startsWith('Q')))??paths[0];
    const entries=path.map(k=>k.startsWith('Q')?catalog.find(q=>q.sourceLine===Number(k.slice(1))).id:k.slice(1));
    if(g.requires)entries.push(g.requires);
    const wallet=[entries,1e13,0,0];
    try{
        buyToll(wallet,'survival',g.id,items,tasks);
        buyToll(wallet,'survival',g.id,items,tasks);
        if(wallet[2]!==g.cost)issues.push(['实扣',g.sourceLine,g.cost,wallet[2]]);
    }catch(e){issues.push(['购买测试',g.sourceLine,e.message]);}
}
export const hintReceipts=new Map();
for(const q of catalog){
    if(!coord.has(q.sourceLine))continue;
    let steps;
    try{steps=hintStepsFor(q);}
    catch(e){issues.push(['提示定价异常',q.sourceLine,e.message]);continue;}
    if(!steps.length)continue;
    const wallet=[[],1e13,0,0];
    for(let i=1;i<=steps.length;i++){
        buyHintStep(wallet,'survival',q,i);
        const spent=wallet[2];
        buyHintStep(wallet,'survival',q,i);
        assert.equal(wallet[2],spent,'duplicate hint '+q.sourceLine);
    }
    for(const [t,r] of fee)if(wallet[0].includes(r.id)||wallet[0].includes(r.hash))
        hintReceipts.set(t,{question:q.sourceLine,paid:wallet[2]});
}
const coinKey=t=>'C'+t.line;
for(const [t,c] of coins){
    // Exercise real collection logic for every subset and a second pass.
    // Using synthetic receipt sets keeps these tests independent of real saves.
    const lines=c.lines,qs=lines.map(n=>catalog.find(q=>q.sourceLine===n));
    const paths=[];
    for(let mask=0;mask<2**lines.length;mask++){
        const done=qs.filter((q,i)=>mask&(1<<i)),wallet=[[],0,0,0];
        for(const q of done){
            wallet[0].push(q.id);
            collectReward(wallet,q,false);
        }
        const amount=wallet[1];
        for(const q of done)collectReward(wallet,q,false);
        assert.equal(wallet[1],amount,'duplicate '+t.line);
        const credited=wallet[0].includes(c.id);
        const expected=(c.requirements||[c]).every(g=>g.lines.some(n=>done.some(q=>q.sourceLine===n)));
        if(credited!==expected)issues.push(['合奖',c.sourceLine,mask,credited,expected]);
        const path=done.map(q=>qKey(q.sourceLine));
        if(credited&&!paths.some(p=>p.every(k=>path.includes(k))))paths.push(path);
    }
    add(coinKey(t),paths);
}

// Global least fixed point. Local check substitutes *native* reach for direct
// triggers, so changes to a whole preceding chapter do not mask wrong rewards.
function closure(local){
    const value=new Map(),dependents=new Map();
    const input=k=>value.get(k)??no;
    const frozen=new Set();
    if(local){
        for(const [t,q] of question)value.set(qKey(q.sourceLine),t.reach);
        for(const [t,r] of reward)if(r.name)value.set(tool(r.id),t.reach);
        for(const k of value.keys())frozen.add(k);
    }
    const pending=new Set();
    for(const r of rules){
        if(frozen.has(r.id))continue;
        if(!r.inputs.length||local)pending.add(r);
        for(const k of r.inputs){
            if(!dependents.has(k))dependents.set(k,[]);
            dependents.get(k).push(r);
        }
    }
    function evaluate(r,ownGate=false){
        const parts=r.inputs.map(input);
        if(parts.includes(no))return no;
        return all([...parts,...r.spend.map(n=>local&&!ownGate?byLine.get(n).reach:atom(n))]);
    }
    for(const r of pending){
        pending.delete(r);
        const prev=input(r.id),next=or(prev,evaluate(r));
        if(next===prev)continue;
        value.set(r.id,next);
        for(const child of dependents.get(r.id)||[])pending.add(child);
    }
    // A gate being compared is an input, not proof that it was reachable.
    return k=>local&&(frozen.has(k)||k.startsWith('F'))?
        any((sources.get(k)||[]).map(r=>evaluate(r,true))):input(k);
}
const local=closure(true),full=closure(false);
clearCache();
export function guided(t){
    let ids=[];
    if(question.has(t))ids=[qKey(question.get(t).sourceLine)];
    if(coins.has(t))ids=[coinKey(t)];
    if(payments.has(t)){
        // A discounted hint bought under a book-only receipt does not pay
        // for the tool. Compare the native gate to the tool offer in that
        // case, keeping both prices in the report.
        const offers=payments.get(t),tools=offers.filter(g=>!g.hint);
        ids=(tools.length?tools:offers).map(fKey);
    }
    if(t.type===3&&!t.amount&&reward.has(t))ids=[tool(reward.get(t).id)];
    return {
        local:any(ids.map(local)),full:any(ids.map(full)),ids,
        rules:ids.flatMap(k=>sources.get(k)||[]).map(({inputs,spend})=>[...inputs,...spend.map(n=>'@'+n)]),
        mapped:ids.some(k=>sources.has(k))
    };
}
export const courseRules=rules;

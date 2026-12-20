import {revisits} from '../../guided/course/revisits.mjs';
import {context as classicContext} from '../fixtures/fs-fixtures.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {Unlocks} from '../../guided/engine/unlocks.js';
import {experiment} from '../../guided/engine/tools-for.mjs';
﻿import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildLibrary,chapters,newBook} from '../../guided/course/library.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';
import {planGuideRoute} from '../../guided/solutions/proof-route.mjs';
import {proofUnlocks,initialTools,hasProofTool,requiredProofTools,unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {tolls,allTolls,tollsFor,buyToll,canEnter,collectReward,buyHintStep,hintStepsFor} from '../../guided/course/economy.mjs';
import {nativeRewards,nativeRewardGroups} from '../../guided/data/economy-map.mjs';
import {achievementRows,criticalMass,unlistedAchievements,earnedAchievements,recoverAchievements,mathematicalRewardsAfter} from '../../guided/course/achievements.mjs';

const json=async name=>JSON.parse(await readFile(new URL('../../guided/'+name+'.json',import.meta.url),'utf8'));
const [catalog,rewards,classic,partials,...types]=await Promise.all([
    'data/catalog','data/rewards','content/classic-walkthroughs','solutions/types/type-partials',
    ...typeSolutionFiles.map(s=>'solutions/types/'+s)
].map(json));
const library=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const solutions=Object.assign({},partials,...types);
for(const [line,parts] of Object.entries(classic)){
    solutions[line]={sections:parts,tools:parts.flatMap(p=>p.tools||[]),requires:parts.flatMap(p=>p.requires||[])};
}
const order=chapters.flatMap(ch=>library.byChapter.get(ch.id).flatMap(s=>groupSpecs[s.id].flatMap(g=>g.lines)));
const input={library,catalog,rewards,solutions,order};
const started=performance.now();
const {route,records:notebook}=buildContinuousGuide(library,rewards,solutions);
// A formal proof should never depend on a later type exercise for cash.
const formalOnly=planGuideRoute({...input,solutions:Object.fromEntries(Object.entries(solutions).filter(([n])=>classic[n]))});
assert.deepEqual(formalOnly.blocked.map(s=>s.sourceLine),[],'仅推理层从空钱包出发应能完成');
// Omit every return, including its prize and any rules recorded for it.
// A main exercise may move within its chapter, but cannot borrow from a later one.
const core=planGuideRoute({...input,solutions:Object.fromEntries(Object.entries(solutions).filter(([n])=>!revisits.has(+n)))});
const chapterRank=q=>chapters.findIndex(ch=>ch.id===library.sectionMap.get(q.section).chapter);
assert.deepEqual(core.blocked.map(q=>q.sourceLine),[],'回访题不得影响主线');
assert.deepEqual(core.lockedSections.map(s=>s.id),[]);
assert.deepEqual(core.steps.map(s=>chapterRank(s.question)),core.steps.map(s=>chapterRank(s.question)).sort((a,b)=>a-b),'主线不得借用后章工具或奖金');
for(const r of proofUnlocks)for(const id of r.tools)assert(core.state.tools.includes(id),'缺少工具 '+id);
for(const [line,{after}] of revisits){
    const index=route.steps.findIndex(s=>s.sourceLine===line);
    if(index<0)continue;
    assert(route.steps.slice(0,index).some(s=>s.sourceLine===after),'回访过早 '+line);
}

if(process.argv.includes('--profile'))console.log('planGuideRoute: '+(performance.now()-started).toFixed(1)+' ms');
assert.deepEqual(route,planGuideRoute(input),'同一套教材和攻略应产生相同顺序');
const definitionOwners=new Map([...library.byId.values()]
    .filter(q=>q.kind==='t:=').map(q=>[q.name.slice(2),q.sourceLine]));
const firstDefinitions=new Set();
const index=rows=>new Map(rows.flatMap(r=>[[r.id,r],[r.hash,r]]));
const native=index(rewards),tasks=index(catalog),book=newBook(),wallet=[[...initialTools],0,0,0],done=new Set();
// Independently reconstruct the wall from the tools, passed gates and
// balances in this replay, with all existing achievement flags removed.
const trace=process.argv.includes('--achievements');
const firstAward=new Map();
// Repeat the no-return budget with the remaining convenience tools bought
// by the end of their chapter. No future-chapter prize or paid hint is used.
{
    const entries=[...initialTools],account=[entries,0,0,0];
    const extras=tolls.filter(g=>!g.hint&&g.grants.some(id=>!core.state.tools.includes(id)));
    for(const [i,step] of core.steps.entries()){
        for(const p of step.purchases){
            assert(buyToll(account,'survival',p.id,native,tasks),p.title);
            entries.push(...p.grants);
        }
        entries.push(step.question.id,...step.grants);
        collectReward(account,step.question);
        const rank=chapterRank(step.question),next=core.steps[i+1];
        if(next&&chapterRank(next.question)===rank)continue;
        for(const gate of extras){
            if(!gate.near?.some(n=>chapterRank(library.byId.get(catalog.find(q=>q.sourceLine===n).id))===rank))continue;
            if(gate.grants.every(id=>entries.includes(id)))continue;
            assert(buyToll(account,'survival',gate.id,native,tasks),gate.title);
            entries.push(...gate.grants);
        }
    }
    for(const g of tolls.filter(g=>!g.hint))for(const id of g.grants)assert(entries.includes(id),'未取得 '+id);
}
function reconcile(step){
    const rebuilt=[wallet[0].filter(id=>!id.startsWith('[ach]')),...wallet.slice(1)];
    recoverAchievements(rebuilt,tasks,native);
    const names=earnedAchievements(rebuilt[0]);
    for(const name of names)if(!firstAward.has(name))firstAward.set(name,step);
    return new Set(names);
}
if(trace)reconcile('新档');
const owns=id=>wallet[0].includes(id)||wallet[0].includes(native.get(id)?.hash);
const allowedTool=id=>id&&rewards.some(row=>row.name===id)&&!id.endsWith('-err-out')&&!/^(?:enable|disable)/.test(id);
const addTools=tools=>{
    const added=[];
    for(const id of tools)if(allowedTool(id)&&!owns(id)){wallet[0].push(id);added.push(id);}
    return added;
};
const funding=process.argv.includes('--hint-funding');
let buyingWallet=[[...initialTools],0,0,0];
const skippedHints=[];
let completedBuying=0;
let stoppedAtFee;
function quoteHints(q, beforeProof){
    const trial=[[...beforeProof[0]],...beforeProof.slice(1)];
    const levels=hintStepsFor(q);
    const gates=tolls.filter(gate=>gate.hintFor?.includes(q.sourceLine));
    try{
        for(const [index] of levels.entries()){
            buyHintStep(trial,'survival',q,index+1);
        }
        for(const gate of gates){
            buyToll(trial,'survival',gate.id,native,tasks);
        }
    }catch(error){
        const scheduledCost=levels.reduce((sum,level)=>sum+level.cost,0)+gates.reduce((sum,gate)=>sum+gate.cost,0);
        return {quote:{line:q.sourceLine,section:q.section,balance:beforeProof[1],scheduledCost,error:error.message}};
    }
    return {trial};
}
// Compare each recorded lemma with the actual shelf *before* the gate.
// Looking at the final set of rewards would incorrectly reject the exercise
// which proves a theorem for the first time.
const parser=new ASTParser(),shelf=classicContext({sourceLine:37},[],null,true);
const unlock=Object.assign(new Unlocks(),{fsGui:shelf,rewards:[]});
const known=new Map();
function give(ids){
    for(const id of ids){
        if(unlock.rewards.includes(id))continue;
        unlock.rewards.push(id);
        unlock.grant(id);
    }
    for(const name of shelf.deductions){
        const rule=shelf.formalSystem.deductions[name];
        if(rule)known.set(parser.stringifyTight(rule.value),name);
    }
}
function auditTools(step,parts){
    if(!parts)return;
    give(step.purchases.flatMap(p=>p.grants));
    const q=step.question;
    if(!experiment(q))for(const part of parts){
        for(const cmd of part.commands){
            if(cmd.startsWith('mcpt '))assert(shelf.metarules.includes('cpt'),'提前使用 mcpt '+step.sourceLine);
            if(/^d [^ ]*\.filter(?: |$)/.test(cmd))assert(shelf.deductions.includes('.filter'),'提前使用 .filter '+step.sourceLine);
        }
        const signature=part.results.at(-1).replace(/^录得 /,'');
        if(part.commands.length>4&&known.has(signature)){
            assert.fail(step.sourceLine+' 可直接使用 '+known.get(signature)+'，请核对是否重复证明了 '+signature);
        }
    }
    give(step.grants);
}
for(const step of route.steps){
    // Standalone copies contain earlier recordings. Only the rows actually
    // entered at this point can repeat a rule already available on the shelf.
    auditTools(step,classic[step.sourceLine]?notebook[step.sourceLine].sections:null);
    const {question:q,sourceLine:line}=step,record=solutions[line];
    assert(record?.sections?.length&&!record.refutation&&!q.challenge,'只计入有完整证明的普通题 '+line);
    assert(!done.has(line),'不能重复收取同一题的奖励 '+line);
    if(q.kind.startsWith('t'))for(const section of record.sections)for(const command of section.commands){
        const delimiter=command.indexOf(':=');
        if(delimiter<0)continue;
        const name=command.slice(0,delimiter).trim(),owner=definitionOwners.get(name);
        if(owner===undefined||firstDefinitions.has(name))continue;
        assert.equal(line,owner,'公用定义 '+name+' 应在它的定义题首次输入');
        firstDefinitions.add(name);
    }
    assert.equal(wallet[1],step.balanceBefore);
    assert(library.isOpen(library.sectionMap.get(q.section),book),'小节入口已打开 '+line);
    const refs=[...(library.namedInputs.get(q.id)||[]).map(q=>q.sourceLine),...(record.requires||[])];
    assert(refs.every(n=>done.has(n)),'只引用已证的练习 '+line);
    for(const purchase of step.purchases){
        const gate=allTolls.find(item=>item.id===purchase.id);
        assert(gate);
        if(gate.approaches){
            assert.deepEqual(purchase.after,gate.after);
            assert(gate.approaches.some(path=>JSON.stringify(path)===JSON.stringify(purchase.approach)));
            assert([...purchase.after,...purchase.approach].every(n=>done.has(n)));
        }
        assert.equal(wallet[1],purchase.balanceBefore);
        assert.equal(purchase.cost,gate.cost);
        assert(wallet[1]>=gate.cost,'不能先用后面题的奖励 '+line);
        assert(buyToll(wallet,'survival',gate.id,native,tasks),'不能重复付款 '+gate.id);
        assert.deepEqual(addTools(gate.grants),purchase.grants);
        assert.equal(wallet[1],purchase.balanceAfter);
    }
    assert.equal(wallet[1],step.balanceBeforeProof);
    assert(tollsFor(q).every(gate=>canEnter(wallet,'survival',gate,tasks)),'练习入口可支付 '+line);
    for(const id of [...requiredProofTools(q),...(record.tools||[]).flat(Infinity)]){
        assert(hasProofTool(id,owns),'尚未解锁 '+id+' 就尝试 '+line);
    }
    if(funding&&!stoppedAtFee){
        // Follow the verified proof order and attempt each complete hint bundle
        // before collecting this exercise's reward. Skip an unaffordable bundle.
        for(const purchase of step.purchases){
            try{
                buyToll(buyingWallet,'survival',purchase.id,native,tasks);
                buyingWallet[0].push(...purchase.grants);
            }catch(error){
                stoppedAtFee={line,section:q.section,balance:buyingWallet[1],cost:purchase.cost,error:error.message};
                break;
            }
        }
        if(!stoppedAtFee){
            const {trial,quote}=quoteHints(q,buyingWallet);
            if(trial)buyingWallet=trial;
            else skippedHints.push(quote);
            buyingWallet[0].push(q.id,...step.grants);
            collectReward(buyingWallet,q);
            completedBuying++;
        }
    }
    done.add(line);
    book.passed.push(q.id);
    wallet[0].push(q.id);
    collectReward(wallet,q);
    assert.equal(wallet[1]-step.balanceBeforeProof,step.reward);
    assert.deepEqual(addTools([...unlocksAfter(q,done),...mathematicalRewardsAfter(q,new Set(book.passed))]),step.grants);
    assert.equal(wallet[1],step.balanceAfter);
    if(trace)reconcile('攻略第 '+done.size+' 题，教材 '+line);
}
if(funding){
    // This literal subset checks the marked curriculum keys. The economic
    // dependency closure and optional funding routes are in route-budgets.mjs.
    const keyQuestions=[...library.byId.values()].filter(q=>library.routeKeys.has(q.id));
    const keySolutions=Object.fromEntries(keyQuestions.map(q=>[q.sourceLine,solutions[q.sourceLine]]));
    const keyRoute=planGuideRoute({...input,solutions:keySolutions});
    const keyReached=new Set(keyRoute.steps.map(step=>step.sourceLine));
    console.log(JSON.stringify({hintFunding:{
        cumulativePurchases:{completed:completedBuying,balance:buyingWallet[1],spent:buyingWallet[2],skippedHints,stoppedAtFee},
        keyOnly:{proved:keyReached.size,total:keyQuestions.length,balance:keyRoute.state.balance,
            passed:[...keyReached],
            firstBlocked:keyRoute.blocked.slice(0,5).map(({question,sourceLine,prerequisites,tools,gates})=>({
                line:sourceLine,section:question.section,prerequisites,tools,gates
            })),
            noCompleteProof:keyQuestions.filter(q=>!keySolutions[q.sourceLine]?.sections?.length).map(q=>q.sourceLine),
            lockedSections:keyRoute.lockedSections.map(s=>s.id)}
    }}));
}
assert.equal(wallet[1],route.state.balance);
assert.equal(wallet[2],route.state.spent);
const earned=reconcile('完成主线');
assert.deepEqual(new Set(earnedAchievements(route.state.tools)),earned,'攻略的逐项发奖与从完成记录重建的成就不一致');
const wall=achievementRows.flat(),missing=wall.filter(name=>!earned.has(name));
const extra=unlistedAchievements.filter(name=>earned.has(name));
assert.equal(wall.length,96);
assert.deepEqual(missing,[],'有成就无法通过普通题攻略获得');
// Count each available coin exactly once. The separate 999 kg exploration
// bounty must never be used to set a target for the ordinary route.
const coins=new Map();
for(const [line,rewards] of nativeRewards)if(done.has(line)){
    for(const coin of rewards)coins.set(coin.id,coin.amount);
}
for(const group of nativeRewardGroups)if(group.requirements.every(part=>part.lines.some(line=>done.has(line))))coins.set(group.id,group.amount);
const maximum=[...coins.values()].reduce((sum,amount)=>sum+amount,0);
assert(Math.abs(maximum-wallet[1]-wallet[2])<1e-5,'攻略没有收齐可达奖励');
assert(!done.has(2782)&&maximum>criticalMass,'临界质量应能由普通题达到并留有余量');
assert.deepEqual(extra,['吹气球(S2)']);
if(trace){
    for(const [name,source] of firstAward)console.log(source+'　'+name);
    // Check the published 16 × 6 lookup table against this run.
    const doc=await readFile(new URL('../../docs/course/成就与连续攻略.md',import.meta.url),'utf8');
    const published=doc.split(/\r?\n/).filter(line=>/^\| \d+ \|/.test(line))
        .map(line=>line.split('|').slice(1,-1).map(cell=>cell.trim()));
    const expected=achievementRows.map((row,i)=>[String(i+1),...row.map(name=>{
        const source=firstAward.get(name);
        return source==='新档'?source:source.match(/^攻略第 (\d+) 题/)[1];
    })]);
    assert.deepEqual(published,expected,'请同步修订成就文档的首次解锁表');
    console.log('成就墙 '+(wall.length-missing.length)+' / '+wall.length+'，墙外 '+extra.join('、')+(missing.length?'，未获得 '+missing.join('、'):'，已全部取得'));
    console.log('普通题可获 '+maximum+' µg，临界质量 '+criticalMass+' µg，余量 '+(maximum-criticalMass).toFixed(1)+' µg。');
    console.log('累计收入 '+(wallet[1]+wallet[2])+' µg，支出 '+wallet[2]+' µg，余额 '+wallet[1]+' µg。');
}
assert.equal(route.appendixAccess.size,route.partials.length+route.refuted.length+route.explorations.length);
for(const [line,access] of route.appendixAccess){
    assert(!done.has(line),'附录不得计入主路线 '+line);
    assert(access.prerequisites.every(n=>!done.has(n)));
    assert(access.tools.every(id=>!hasProofTool(id,owns)));
    assert(access.gates.every(id=>!canEnter(wallet,'survival',tolls.find(gate=>gate.id===id),tasks)));
    for(const fee of access.fees){
        assert(!canEnter(wallet,'survival',tolls.find(gate=>gate.id===fee.id),tasks));
        assert.equal(fee.shortfall,Math.max(0,fee.cost-wallet[1]));
    }
}
for(const earlier of [1350,1356]){
    assert(done.has(earlier)&&done.has(1359)&&[...done].indexOf(earlier)<[...done].indexOf(1359),
        '1359 之前必须已经解锁三维球面并且保留 Hopf 见证');
}
const appendixQuestion=route.partials.find(question=>partials[question.sourceLine]);
const paidToolGate=tolls.find(gate=>gate.grants.includes('omit-fn'));
if(appendixQuestion&&paidToolGate&&!owns('omit-fn')){
    const line=appendixQuestion.sourceLine;
    const variant={tools:['omit-fn'],partialSections:[]};
    const recipe={...solutions[line],alsoProved:[...(solutions[line].alsoProved||[]),variant]};
    const quote=planGuideRoute({...input,solutions:{...solutions,[line]:recipe}});
    assert.deepEqual(quote.state,route.state,'附录的额外收费条件不能改变主路线余额或解锁记录');
    assert.deepEqual(quote.steps,route.steps,'附录的额外收费条件不能改变主路线');
    const access=quote.appendixAccess.get(line);
    const fee=access.fees.find(fee=>fee.id===paidToolGate.id);
    assert(access.tools.includes('omit-fn')&&fee.tools.includes('omit-fn')&&!fee.entrance);
    assert.equal(fee.cost,paidToolGate.cost);
    assert.equal(fee.shortfall,0);
}
for(const q of route.partials){
    const entry=solutions[q.sourceLine];
    assert((entry?.lemmas?.length||entry?.partialSections?.length||entry?.insight?.length)&&entry.remaining?.length,'普通题缺少完整解答与缺口说明 '+q.sourceLine);
}
if(process.argv.includes('--state'))console.log(JSON.stringify({...route.state,locked:route.lockedSections.map(s=>s.id)}));
console.log('从零余额出发，按攻略的前置条件可完成 '+route.steps.length+' / '+(route.steps.length+route.blocked.length)+' 份普通题解，可进入 '+(library.sectionMap.size-route.lockedSections.length)+' / '+library.sectionMap.size+' 节。');
if(route.partials.length)console.log('仍缺完整解法的普通题：'+route.partials.map(q=>q.sourceLine).join('、'));
if(process.argv.includes('--details'))for(const step of route.blocked)console.log(step.sourceLine,step.question.section,JSON.stringify({tools:step.tools,prerequisites:step.prerequisites,gates:step.gates}));
if(process.argv.includes('--details'))for(const [line,{question,...access}] of route.appendixAccess){
    if(access.tools.length||access.prerequisites.length||access.gates.length)console.log('附录',line,JSON.stringify(access));
}
assert.deepEqual(route.lockedSections.map(s=>s.id),[],'连续攻略中仍缺入口证明的小节');
assert.deepEqual(route.blocked.map(q=>q.sourceLine),[],'已有解法却无法取得其前置条件');
if(process.argv.includes('--require-complete'))assert.equal(route.partials.length,0,'仍有普通题缺少完整解法');

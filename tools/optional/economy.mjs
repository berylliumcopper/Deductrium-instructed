import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildReadingLibrary} from '../../guided/course/reading-library.mjs';
import {trials} from '../../guided/optional/trials.mjs';
import {guide,questions,library} from '../fixtures/continuous-guide.mjs';
import {electives,electiveById,offers,missing,lessonShortcuts} from '../../guided/optional/model.mjs';
import {answers} from '../../guided/optional/answers.mjs';
import {reserve,ledger,buyExtra,transact,credit,readOptions} from '../../guided/optional/ledger.mjs';
import {initialTools,unlocksAfter,hasProofTool} from '../../guided/course/proof-unlocks.mjs';
import {account,allTolls,buyToll,canEnter,buyHintStep,hintStepsFor,collectReward} from '../../guided/course/economy.mjs';
import {stages} from '../../guided/optional/budget.mjs';
import {nativeRewards,nativeRewardGroups} from '../../guided/data/economy-map.mjs';
import {paymentGap} from '../../guided/app/mass.mjs';
import {mathematicalRewardsAfter,recordAchievement,recordZFC,recoverAchievements} from '../../guided/course/achievements.mjs';

const nativeRows=JSON.parse(readFileSync(new URL('../../guided/data/rewards.json',import.meta.url)));
const index=rows=>new Map(rows.flatMap(row=>[row.id,row.hash,row.name??row.id].map(k=>[k,row])));
const native=index(nativeRows),tasks=index(questions);
const grantable=new Set(nativeRows.map(r=>r.name).filter(n=>n&&!n.endsWith('-err-out')&&!/^(?:enable|disable)/.test(n)));
const gates=new Map(allTolls.map(g=>[g.id,g]));
const enabled={enabled:true};
assert.deepEqual(readOptions(),{enabled:false});
for(const courses of [true,false])for(const algebra of [true,false]){
    assert.deepEqual(readOptions({courses,algebra}),{enabled:courses||algebra});
}
assert.deepEqual(readOptions({enabled:false,courses:true,algebra:true}),{enabled:false});
const started=()=>[[...initialTools],0,0,0,1,[],15];
const price=w=>reserve(w,native,tasks);
const view=w=>ledger(w,enabled,false,native,tasks);
const pay=(w,action,option=false)=>transact(w,false,native,tasks,action,option);
const extra=(w,id)=>pay(w,x=>buyExtra(x,view(x),native,tasks,id),true);
assert.equal(paymentGap({amount:100.96,optional:{reserve:0,reserveAfter:{}}},101),0.1);
// Independent backwards calculation. Do not let a changed display of
// reserved funds relax the original cash floor, even for out-of-order claims.
const coins=new Map([...[...nativeRewards.values()].flat(),...nativeRewardGroups].map(c=>[c.sourceLine,c]));
function backwards(w){
    const prices=account(w,native,tasks).shortcutPrices;
    const owned=new Set(w[0]);
    let need=0;
    for(let i=stages.length-1;i>=0;i--){
        const [id,lines]=stages[i],gate=gates.get(id);
        if(!canEnter(w,'survival',gate,tasks))need+=Math.round(10*(gate.shortcut?prices[id]:gate.cost));
        for(const n of lines){
            const coin=coins.get(n);
            if(!owned.has(coin.id)&&!owned.has(coin.hash))need=Math.max(0,need-Math.round(coin.amount*10));
        }
    }
    return need/10;
}
{
    const w=started();
    w[0].push('dE!','iff',questions.find(q=>q.sourceLine===494).hash);
    const paidHint=allTolls.find(t=>t.sourceLine===495&&t.hint);
    const shortcut=allTolls.find(t=>t.sourceLine===495&&t.shortcut);
    for(const [,lines] of stages){
        w[0].push(...lines.map(n=>coins.get(n).id));
        assert.equal(price(w),backwards(w));
        const state=view(w);
        // The hint price counts towards the shortcut. A later purchase
        // cannot consume cash needed at an earlier stage.
        for(const gate of [paidHint,shortcut,allTolls.find(t=>t.sourceLine===308)]){
            const branch=structuredClone(w);
            branch[1]=1e6;
            const buy=x=>buyToll(x,'survival',gate.id,native,tasks);
            buy(branch);
            const actual=backwards(branch);
            assert.equal(state.reserveAfter[gate.id]??state.reserve,actual,gate.title);
            const min=actual+gate.cost;
            for(const delta of [0,-0.1]){
                const copy=structuredClone(w);copy[1]=min+delta;
                assert.equal(paymentGap({amount:copy[1],optional:state},gate.cost,gate),-delta||0);
                if(delta<0)assert.throws(()=>pay(copy,buy,true),/还差/);
                else assert(pay(copy,buy,true));
            }
        }
    }
}
const hints=new Set([715,735,578,2785,2787,2794]);
// Enter chapter 10 immediately after 559, without any other elective income.
// Only the optional comparison of entire graphs needs both projections.
// Replay the full chapter separately once those proofs are available.
// The full cost bounds every order, even if the reader buys hints before
// opting for a shortcut. Exercise the four choices with real transactions.
function checkSymmetry(wallet,completed,owns,line){
    const ext=electiveById.get('opt.symmetry.ext');
    const chapter=electives.filter(q=>q.id.startsWith('opt.symmetry.')&&(line===565||q!==ext));
    if(line===559)assert.deepEqual(missing(ext,view(wallet)),[564,565]);
    const start=wallet[1]-price(wallet);
    const income=chapter.reduce((sum,q)=>sum+q.reward,0);
    const hints=chapter.flatMap(q=>q.hints).reduce((sum,h)=>sum+h.price,0);
    assert.deepEqual([chapter.length,income,hints],line===559?[25,12200,3140]:[26,12700,3270]);
    const worst=hints+lessonShortcuts.reduce((sum,o)=>sum+o.price,0);
    assert(start>=worst,'full chapter cost exceeds unreserved funds');
    assert.equal(lessonShortcuts.length,2);
    const margins=[];
    for(const skips of [[],[lessonShortcuts[0]],[lessonShortcuts[1]],lessonShortcuts]){
        const branch=structuredClone(wallet);
        const book=buildReadingLibrary(library,()=>view(branch).passed);
        let low=start;
        for(const q of chapter){
            const state=view(branch);
            assert(book.isOpen(book.sectionMap.get(q.section),{passed:[...completed],historical:[],opened:[]},state.tools),q.id);
            assert.deepEqual(missing(q,state),[],q.id+' after '+line);
            assert.deepEqual(answers[q.id].tools.filter(tool=>!hasProofTool(tool,owns)),[],q.id+' after '+line);
            for(const i of q.hints.keys())
                assert(pay(branch,w=>buyExtra(w,view(w),native,tasks,q.id,i),true),q.id);
            const shortcut=skips.find(o=>o.lesson===q.id);
            if(shortcut)assert(extra(branch,shortcut.id));
            low=Math.min(low,branch[1]-price(branch));
            if(!shortcut)credit(branch,q,false);
        }
        assert(low>=start-worst);
        margins.push(low);
        const cost=hints+skips.reduce((sum,o)=>sum+o.price,0);
        assert.equal(branch[2]-wallet[2],cost);
        const unpaid=chapter.filter(q=>!view(branch).passed.includes(q.id));
        assert.deepEqual(unpaid.map(q=>q.id),skips.map(o=>o.lesson));
        assert.equal(branch[1]-wallet[1],income-cost-unpaid.reduce((sum,q)=>sum+q.reward,0));
        for(const q of unpaid)credit(branch,q,false);
        assert.equal(branch[1]-wallet[1],income-cost,'a later proof still earns its reward');
    }
    console.log('chapter 10 after '+line+':',chapter.length,'exercises, rewards',income,'hints',hints,
        'entry margin',start,'minus all costs',start-worst,'min margins (none, unit, existence, both)',margins);
}
function run(order,checkBoundary){
    const wallet=started(),done=new Set(),completed=new Set();
    recoverAchievements(wallet,tasks,native);
    const owns=id=>wallet[0].includes(id)||wallet[0].includes(native.get(id)?.hash);
    function grant(ids){
        for (const id of ids)if(grantable.has(id)&&!owns(id)){
            wallet[0].push(id);
            if(['mnt','delAl','del-pn'].includes(id))wallet[3]++;
            recordAchievement(wallet[0],id);
        }
        recordZFC(wallet[0],owns);
    }
    // Replay a second wallet on the same route. Optional income never
    // enters the main wallet or the reserve computed for a later gate.
    const courses=electives.filter(q=>q.option==='courses');
    const pending=new Set(courses);
    let extraIncome=0,hintCost=0,minMargin=Infinity;
    const receipts=[],earned=[];
    const reader=buildReadingLibrary(library,()=>earned);
    const canRead=(q,state)=>reader.isOpen(reader.sectionMap.get(q.section),
        {passed:[...completed],historical:[],opened:[]},state.tools);
    function checkCourses(line){
        if(!pending.size)return;
        const branch=structuredClone(wallet);
        branch[0].push(...receipts);
        branch[1]+=extraIncome-hintCost;
        branch[2]+=hintCost;
        let state=view(branch);
        for(const q of pending){
            if(missing(q,state).length||!canRead(q,state))continue;
            const cost=q.hints.reduce((sum,h)=>sum+h.price,0);
            assert(cost>0 && cost<q.reward,q.id);
            const start=branch[0].length;
            // Hints become available on entry. Never assume the published
            // solution can also be entered immediately on this branch.
            if(!state.hints[q.id]){
                for(const i of q.hints.keys()){
                    assert(pay(branch,w=>buyExtra(w,view(w),native,tasks,q.id,i),true),q.id);
                }
                hintCost+=cost;
            }
            const margin=branch[1]-price(branch);
            minMargin=Math.min(minMargin,margin);
            assert(margin>=0,q.id+' before reward');
            if(answers[q.id].tools.every(t=>hasProofTool(t,owns))){
                credit(branch,q,false);
                credit(branch,q,false);
                extraIncome+=q.reward;
                earned.push(q.id);
                pending.delete(q);
                if(q.id==='opt.rb.upper')console.log('red-blue main after',line,'margin before final credit',margin);
            }
            assert(Math.abs(branch[1]-wallet[1]-extraIncome+hintCost)<0.01,q.id);
            receipts.push(...branch[0].slice(start).filter(s=>s.startsWith('[set]learning-opt:')));
            state=view(branch);
        }
    }
    let count=0,stairsChecked=false;
    const stairs=electiveById.get('opt.stairs');
    for(const s of order){
        const n=s.sourceLine,q=s.question;
        for(const p of s.purchases){
            const gate=gates.get(p.id);
            const cost=wallet[1];
            if(gate.sourceLine===758)extra(wallet,'kitN');
            else pay(wallet,x=>buyToll(x,'survival',p.id,native,tasks));
            grant(gate.grants);
            assert(Math.abs(cost-wallet[1]-p.cost)<0.01,'paid '+gate.sourceLine);
        }
        assert(s.prerequisites.every(k=>done.has(k)),'prerequisites '+n);
        assert.deepEqual(s.required.filter(tool=>!hasProofTool(tool,owns)),[],'tools '+n);
        assert(s.entrances.every(id=>canEnter(wallet,'survival',gates.get(id),tasks)),'entrance '+n);
        if(hints.has(n)){
            for(let level=1;level<=hintStepsFor(q).length;level++)
                assert(pay(wallet,x=>buyHintStep(x,'survival',q,level)));
        }
        done.add(n);completed.add(q.id);wallet[0].push(q.name??q.id);wallet[3]++;
        recordAchievement(wallet[0],q.id,n);
        collectReward(wallet,q);
        grant([...unlocksAfter(q,done),...mathematicalRewardsAfter(q,completed)]);
        if(n===559||n===565)checkSymmetry(wallet,completed,owns,n);
        checkCourses(n);
        if(!stairsChecked&&stairs.requires.every(k=>done.has(k))){
            assert.deepEqual(missing(stairs,view(wallet)),[]);
            assert.deepEqual(answers[stairs.id].tools.filter(tool=>!hasProofTool(tool,owns)),[]);
            // Charge every hint before awarding anything. Continue the main
            // route without relying on any bonus from this elective.
            const branch=structuredClone(wallet);
            for(const step of stairs.hints.keys()){
                assert(pay(branch,w=>buyExtra(w,view(w),native,tasks,stairs.id,step),true));
                assert(branch[1]>=price(branch));
            }
            const cost=wallet[1]-branch[1];
            assert.equal(cost,2400);
            console.log('stairs after',n,'all hints paid, margin above reserve',branch[1]-price(branch));
            credit(branch,stairs,false);
            credit(branch,stairs,false);
            assert.equal(branch[1],wallet[1]-cost+stairs.reward);
            stairsChecked=true;
        }
        for(const offer of offers.slice(1)){
            const trial=electiveById.get(offer.requires.at(-1));
            if(trial&&!missing(trial,view(wallet)).length&&canRead(trial,view(wallet))&&
                trials[trial.id].tools.every(t=>hasProofTool(t,owns)))credit(wallet,trial,false);
            const state=view(wallet);
            if(state.owned.includes(offer.id)||missing(offer,state).length)continue;
            assert(extra(wallet,offer.id));
            assert(!extra(wallet,offer.id));
        }
        if(checkBoundary){
            const floor=price(wallet),copy=structuredClone(wallet);
            assert.equal(floor,backwards(wallet),n);
            const delta=x=>{x[1]-=10;x[2]+=10;x[0].push('[set]test')};
            copy[1]=floor+9.9;
            const baseline=structuredClone(copy);
            assert.throws(()=>pay(copy,delta,true),/预留|留出/);
            assert.deepEqual(copy,baseline);
            copy[1]=floor+10;
            pay(copy,delta,true);
            assert.equal(copy[1],floor);
            count++;
        }
        assert(wallet[1]>=price(wallet)-1e-5);
    }
    assert(stairsChecked);
    assert.deepEqual([...pending].map(q=>q.id),[]);
    console.log(courses.length,'electives earned',extraIncome,courses.flatMap(q=>q.hints).length,'hints cost',hintCost,'min pre-credit margin',minMargin);
    assert.equal(view(wallet).owned.length,8);
    assert.equal(price(wallet),0);
    assert.equal(wallet[2],145370);
    console.log(done.size+' proofs, 8 tools, 6 hints, '+wallet[2]+' spent, '+wallet[1]+' left, '+count+' paired checks');
}
const steps=[...guide.route.steps];
run(steps,false);
const early=steps.splice(steps.findIndex(s=>s.sourceLine===803),steps.findIndex(s=>s.sourceLine===1089)-steps.findIndex(s=>s.sourceLine===803));
steps.splice(steps.findIndex(s=>s.sourceLine===116),0,...early);
run(steps,true);

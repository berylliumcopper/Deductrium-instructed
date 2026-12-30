import {nativeRewards,nativeRewardGroups} from '../data/economy-map.mjs';
import {account,allTolls,buyToll,canEnter} from '../course/economy.mjs';
import {recordCurrencyAchievements} from '../course/achievements.mjs';
import {electiveById,electives,offers,naturalGate,missing,lessonShortcuts,hasLessonAccess} from './model.mjs';
import {stages} from './budget.mjs';
export {readOptions} from './options.mjs';

const prefix='[set]learning-opt:1:';
// An old proof (or hint level) covered both implications. Keep those
// receipts intact, and give each new purchase and proof its own key.
const formerPair=new Map(['opt.rb.table','opt.rb.chain'].flatMap(id=>[[id,id],[id+'Back',id]]));
const receipt=id=>formerPair.has(id)?'direction.'+id:id;
function recorded(records,id,suffix=''){
    return records.has(receipt(id)+suffix)||
        (formerPair.has(id)&&records.has(formerPair.get(id)+suffix));
}
const coins=new Map([...[...nativeRewards].flatMap(([,coins])=>coins),...nativeRewardGroups].map(c=>[c.sourceLine,c]));
const route=stages.map(([id,lines])=>{
    const gate=allTolls.find(g=>g.id===id);
    // A hint sold on the same map cell is credited towards that shortcut.
    const payments=allTolls.filter(t=>t===gate||gate.shortcut&&t.hint&&t.sourceLine===gate.sourceLine);
    return {gate,payments,awards:lines.map(n=>coins.get(n))};
});

// Count unclaimed awards once, at the first stage where they can be earned.
// The greatest cumulative deficit is the cash needed now. Paying a gate
// reduces deficits from that point on, never the cost of earlier stages.
// All intermediate sums are in tenths of a microgram.
export function reserve(global,rewards,tasks,after){
    const owned=new Set(global[0]);
    const prices=account(global,rewards,tasks).shortcutPrices;
    let need=0,deficit=0;
    const credits=[];
    for(const {gate,payments,awards} of route){
        for(const coin of awards)if(!owned.has(coin.id)&&!owned.has(coin.hash))
            deficit-=Math.round(10*coin.amount);
        if(canEnter(global,'survival',gate,tasks))continue;
        const cost=Math.round(10*(gate.shortcut?prices[gate.id]:gate.cost));
        if(after&&cost)for(const payment of payments){
            credits.push([payment.id,need,Math.min(cost,Math.round(10*payment.cost))]);
        }
        deficit+=cost;
        need=Math.max(need,deficit);
    }
    if(after&&need)for(const [id,prior,credit] of credits)after[id]=Math.max(prior,need-credit)/10;
    return need/10;
}
export function ledger(global,options,creative,rewards,tasks){
    const flags=global[0],records=new Set(flags.filter(s=>s.startsWith(prefix)).map(s=>s.slice(prefix.length)));
    const owned=offers.filter(o=>creative||(o.id==='kitN'?
        flags.some(s=>s==='kit+*'||rewards.get(s)?.name==='kit+*'):records.has(o.id))).map(o=>o.id);
    const passed=electives.filter(q=>recorded(records,q.id)).map(q=>q.id);
    const shortcuts=lessonShortcuts.filter(o=>records.has(o.id)).map(o=>o.lesson);
    const hints=Object.fromEntries(electives.map(q=>[q.id,creative?q.hints.length:
        q.hints.filter((_,i)=>recorded(records,q.id,'.'+i)).length]));
    const computers=['natop','dZop'].flatMap((name,i)=>flags.some(s=>s===name||rewards.get(s)?.name===name)?['NZ'[i]]:[]);
    const tools=[...new Set(flags.map(s=>rewards.get(s)?.name).filter(Boolean))];
    // In the native map the payment and the kit pickup are separate cells.
    const naturalClaim=!owned.includes('kitN')&&canEnter(global,'survival',naturalGate,tasks);
    const reserveAfter={};
    return {...options,owned,passed,shortcuts,hints,creative,computers,tools,naturalClaim,lines:flags.map(s=>tasks.get(s)?.sourceLine).filter(Boolean),
        reserveAfter,reserve:!creative&&(records.size||options.enabled)?reserve(global,rewards,tasks,reserveAfter):0};
}

export function checkAccess(item,state){
    if(!item||!state.enabled)throw Error('请先在「存档与设置」中开启「选修课与辅助工具」。');
    if(missing(item,state).length)throw Error('尚未满足前置条件。请在书页查看缺少的练习或工具。');
}
export function credit(global,item,creative){
    const key=prefix+receipt(item.id);
    if(global[0].includes(key)||formerPair.has(item.id)&&global[0].includes(prefix+formerPair.get(item.id)))return;
    global[0].push(key);
    if(!creative&&item.reward){
        global[1]+=item.reward;
        recordCurrencyAchievements(global[0],true,false,global[1]+global[2]);
    }
}

// The engine serializes requests. Publish all flags and amounts together only
// after checking the *post*-purchase rights, including bypasses and discounts.
export function transact(global,creative,rewards,tasks,change,optional=false){
    if(creative||!optional&&!global[0].some(s=>s.startsWith(prefix)))return change(global);
    const copy=structuredClone(global);
    const result=change(copy);
    if(copy[1]<global[1]){
        const floor=reserve(copy,rewards,tasks);
        if(Math.round(copy[1]*10)<Math.round(floor*10)){
            throw Error('付款后需为原课入口留出 '+floor+' µg。还差 '+(Math.round((floor-copy[1])*10)/10)+' µg，可先做未领过奖金的普通练习。');
        }
    }
    global[0].splice(0,global[0].length,...copy[0]);
    for(let i=1;i<=3;i++)global[i]=copy[i];
    return result;
}
export function buyExtra(wallet,state,rewards,tasks,id,step){
    const hint=step!==undefined;
    const item=hint?electiveById.get(id):offers.find(o=>o.id===id)??lessonShortcuts.find(o=>o.id===id);
    if(!hint&&state.enabled&&item&&(item.lesson?hasLessonAccess(item.lesson,state):state.owned.includes(id)))return false;
    checkAccess(item,state);
    if(state.creative)return false;
    if(id==='kitN'){
        const result=buyToll(wallet,'survival',naturalGate.id,rewards,tasks);
        if(result)wallet[0].push(prefix+'native');
        return result;
    }
    if(hint&&(!Number.isInteger(step)||!item.hints[step]||step!==state.hints[id]))
        throw Error('请按次序领取提示，已读的提示可免费重读。');
    const price=hint?item.hints[step].price:item.price;
    if(wallet[1]<price)throw Error('推理素不足，还差 '+(Math.round((price-wallet[1])*10)/10)+' µg。');
    wallet[0].push(prefix+receipt(id)+(hint?'.'+step:''));
    wallet[1]-=price;
    wallet[2]+=price;
    if(price)recordCurrencyAchievements(wallet[0],false,true,wallet[1]+wallet[2]);
    return true;
}

// The native map drops flags belonging to newer map cells when it saves.
// Preserve just the missing historical receipts. Never copy an old balance,
// replay a payment or turn a historical record into a verified submission.
export function keepHistory(table,flags,tasks,rewards){
    if(flags.some(s=>s.startsWith(prefix))||table.algebra){
        table.extraHistory=flags.filter(s=>tasks.has(s)||rewards.has(s));
    }
}
export function restoreHistory(table,flags,tasks,rewards){
    if(!table?.extraHistory)return;
    const existing=new Set(flags.map(s=>tasks.get(s)??rewards.get(s)));
    for(const id of table.extraHistory){
        const record=tasks.get(id)??rewards.get(id);
        if(record&&!existing.has(record)){flags.push(id);existing.add(record)}
    }
}

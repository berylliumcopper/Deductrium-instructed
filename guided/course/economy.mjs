import {meetsGroups} from './conditions.mjs';
import {nativeRewards, nativeRewardGroups, nativeTolls} from '../data/economy-map.mjs';
import {courseTolls, shortcutRoutes} from './course-tolls.mjs';
import {recordCurrencyAchievements} from './achievements.mjs';
import {mulZAssistance} from '../content/types/mulz-assistance.mjs';
import {fsPaidHints} from '../content/logic/fs-paid-hints.mjs';
import {ttPaidHints} from '../content/types/tt-paid-hints.mjs';
import {lessonHint,priceWorkedHint,priorHintGates,workedHintLevels} from '../content/lesson-hint-prices.mjs';
import {hasProofTool} from './proof-unlocks.mjs';

const prices = new Map(nativeTolls.map(gate=>[gate.sourceLine,gate]));
const integerConstruction=mulZAssistance.line, integerEntrance=prices.get(1241);
export const workedHints=[...fsPaidHints,...ttPaidHints].map(priceWorkedHint);
const paidSteps=new Map(workedHints.map(hint=>[hint.line,workedHintLevels(hint)]));
paidSteps.set(integerConstruction,mulZAssistance.levels);
const hintTolls=new Set(courseTolls.flatMap(g=>g.hintFor||[]));
export const hintStepsFor=q=>paidSteps.get(q?.sourceLine)??(hintTolls.has(q?.sourceLine)?[]:lessonHint(q));
const hintFlag=(id,level,part=false)=>(part?'[set]learning-part:':'[set]learning-hint:')+id+':'+level;
function hintLevel(entries,q){
    const steps=hintStepsFor(q);
    if(q.sourceLine===integerConstruction&&owns(entries,integerEntrance))return steps.length;
    if(owns(entries,prices.get(priorHintGates.get(q.sourceLine))))return steps.length;
    if(steps[0]?.part&&entries.includes(hintFlag(q.id,1)))return steps.length;
    return steps.filter((step,i)=>entries.includes(hintFlag(q.id,i+1,step.part))).length;
}
export function buyHintStep(global,mode,q,level){
    const steps=hintStepsFor(q);
    if(!Number.isInteger(level)||level<1||level>steps.length)throw new Error('找不到这一级提示。');
    const current=hintLevel(global[0],q);
    if(mode==='creative'||level<=current)return false;
    if(level!==current+1)throw new Error('请先阅读上一级提示。');
    const {cost}=steps[level-1];
    if(global[1]<cost)throw new Error('推理素不足，还差 '+(cost-global[1])+' µg。');
    record(global[0],hintFlag(q.id,level,steps[level-1].part));
    if(steps[0].part&&level===steps.length)record(global[0],hintFlag(q.id,1));
    if(q.sourceLine===integerConstruction&&level===steps.length){record(global[0],integerEntrance.id);global[3]++;}
    if(steps[level-1].nativeHint){record(global[0],prices.get(steps[level-1].nativeHint).id);global[3]++;}
    recordPayment(global,-cost);
    return true;
}
function nativeToll(line) {
    const price=prices.get(line);
    if(!price)throw new Error('Missing native toll at '+line);
    return price;
}
export const tolls = courseTolls.map(route=>{
    const price=nativeToll(route.sourceLine);
    if(route.hintCost!==undefined&&(!route.hint||!Number.isSafeInteger(route.hintCost)||route.hintCost<=0||route.hintCost>price.cost))
        throw new Error('Invalid hint price at '+route.sourceLine);
    return {lines:[],grants:[],...price,...route,nativeCost:price.cost,cost:route.hintCost??price.cost};
});
const shortcutReceipts = new Map();
export const shortcuts = shortcutRoutes.map(route=>{
    const id='shortcut:'+route.sourceLine;
    const receipts=[...new Set([route.sourceLine,...(route.extraTolls||[])])].map(nativeToll);
    const cost=receipts.reduce((total,receipt)=>total+receipt.cost,0);
    shortcutReceipts.set(id,receipts);
    return {lines:[],grants:[],...receipts[0],...route,id,shortcut:true,nativeCost:cost,cost};
});
export const allTolls = [...tolls,...shortcuts];
const hintsByToll = new Map(tolls.filter(gate=>gate.hint).map(gate=>[gate.sourceLine,gate]));
const entrances = new Map();
for(const gate of tolls)for(const line of gate.lines){
    if(!entrances.has(line))entrances.set(line,[]);
    entrances.get(line).push(gate);
}
export const tollsFor=q=>entrances.get(q?.sourceLine)??[];
export const tollFor=q=>tollsFor(q)[0]??null;
export const feeKind=gate=>gate.hint?'选读提示':gate.lines.length?'练习入口':'工具与公理';
// Prefer exercises from the current chapter in a useful price range. A single
// affordable top-up comes before several small ones or a late-game jackpot.
export function compareFunding(a,b,gap){
    const band=n=>n>=gap/4&&n<=gap*4;
    const distance=n=>Math.max(n/gap,gap/n);
    return Number(band(b.amount))-Number(band(a.amount))||
        Number(b.sameChapter)-Number(a.sameChapter)||
        (band(a.amount)&&band(b.amount)?Number(b.amount>=gap)-Number(a.amount>=gap):0)||
        distance(a.amount)-distance(b.amount)||b.amount-a.amount;
}
const directRewardsByLine = new Map();
for (const [mainLine, coins] of nativeRewards) for (const coin of coins) {
    for (const line of coin.lines ?? [mainLine]) {
        if (!directRewardsByLine.has(line)) directRewardsByLine.set(line,[]);
        directRewardsByLine.get(line).push(coin);
    }
}
export function directRewardsFor(qOrLine) {
    const line=typeof qOrLine==='number'?qOrLine:qOrLine?.sourceLine;
    return directRewardsByLine.get(line)??[];
}
export function rewardFor(q,claimed=[]) {
    const coins=directRewardsFor(q).filter(coin=>!owns(claimed,coin));
    if(!coins.length)return null;
    return {id:coins[0].id, amount:coins.reduce((sum,coin)=>sum+coin.amount,0), coins};
}

const waiver = gate => '[set]learning-waiver:' + gate.id;
const issued = tool => '[set]learning-issued:' + tool;
const bookReceipt = gate => '[set]book-hint:'+gate.sourceLine;
const owns = (entries, tile) => !!tile && (entries.includes(tile.id) || entries.includes(tile.hash));
const record = (entries, flag) => { if (!entries.includes(flag)) entries.push(flag); };
const paidFor = (entries,gate) => gate.shortcut
    ? shortcutReceipts.get(gate.id).every(receipt=>owns(entries,receipt))
    : owns(entries,gate)||entries.includes(bookReceipt(gate));
const waivedFor = (entries,gate,tasks) => !gate.shortcut
    && (entries.includes(waiver(gate))
        || gate.bypass!==undefined&&entries.some(id=>tasks?.get(id)?.sourceLine===gate.bypass));
const questionAt = (tasks,line) => tasks && [...tasks.values()].find(q=>q.sourceLine===line);
const ownsTool = (entries,rewards) => tool=>hasProofTool(tool,id=>owns(entries,rewards?.get(id))||entries.includes(id));
const ownsGrants = (gate,owns) => gate.grants.length>0 && gate.grants.every(owns);

// The native 216 gate checks the specific mct receipt. The automatic
// prover can run the same operation but does not supply that receipt.
export function hasGateTool(gate,owns){
    return !gate.requires||(gate.sourceLine===216?owns(gate.requires):hasProofTool(gate.requires,owns));
}

export function gateProgress({after=[],afterAny=[],instead,insteadToll,approaches,approachKey,proofKey,keyLines},passed,owns=()=>false){
    const covered=proofKey&&owns(proofKey);
    const pending=after.filter(line=>!passed.has(line)&&!(covered&&keyLines.includes(line)));
    const alternative=afterAny.some(line=>passed.has(line))||Boolean(instead&&owns(instead))||
        Boolean(insteadToll&&[nativeToll(insteadToll).id,nativeToll(insteadToll).hash,waiver(nativeToll(insteadToll))].some(owns));
    const ready=alternative||(after.length?!pending.length:!afterAny.length&&!instead&&!insteadToll);
    const paths=approaches?.map(path=>path.filter(n=>!passed.has(n)));
    const reached=!paths||paths.some(path=>!path.length)||Boolean(approachKey&&owns(approachKey));
    return {pending,ready,paths,reached};
}
export function gateReady(gate,passed,owns=()=>false) {
    const {requirements=[]}=gate;
    if(!meetsGroups(requirements,passed,flag=>owns(flag.id)))return false;
    const {ready,reached}=gateProgress(gate,passed,owns);
    return ready&&reached;
}

function shortcutPrice(entries,gate,integerQuestion) {
    return shortcutReceipts.get(gate.id).reduce((total,receipt)=>{
        if(owns(entries,receipt))return total;
        const hint=hintsByToll.get(receipt.sourceLine);
        const singleHintCredit=hint&&entries.includes(bookReceipt(hint))?hint.cost:0;
        const stagedHintCredit=receipt===integerEntrance&&integerQuestion
            ? mulZAssistance.levels.reduce((sum,step,i)=>
                sum+(entries.includes(hintFlag(integerQuestion.id,i+1))?step.cost:0),0)
            : 0;
        return total+Math.max(0,receipt.cost-Math.max(singleHintCredit,stagedHintCredit));
    },0);
}

export function recognizeLegacyAccess(entries, tasks, rewards) {
    const passedLines = new Set(entries.map(id=>tasks.get(id)?.sourceLine).filter(Boolean));
    // The earlier book sold the full induction explanation under the native 642 receipt.
    // A raw receipt cannot tell that purchase apart from the original first hint.
    for(const [whole,other] of [[629,625],[642,638]]){
        const gate=prices.get(whole);
        if(owns(entries,gate)&&!entries.includes(bookReceipt(gate)))record(entries,waiver(prices.get(other)));
    }
    if (entries.includes(waiver(prices.get(642)))) record(entries,waiver(prices.get(638)));
    for (const gate of tolls) {
        if (paidFor(entries,gate) || entries.includes(waiver(gate))) continue;
        const mergedLesson=gate.hintFor?.some(line=>owns(entries,prices.get(priorHintGates.get(line))));
        if (mergedLesson || gate.approachKey&&gate.grants.some(id=>owns(entries,rewards.get(id))) ||
            gate.legacyEntrances?.some(line=>owns(entries,prices.get(line))) ||
            [...gate.lines,...(gate.legacyProofs||[])].some(line=>passedLines.has(line)) ||
            gate.grants.length && gate.grants.every(tool=>owns(entries,rewards.get(tool))&&!entries.includes(issued(tool)))) {
            record(entries,waiver(gate));
        }
    }
}
export function account(global, rewards, tasks) {
    const entries = global[0];
    const integerQuestion=questionAt(tasks,integerConstruction);
    const hasTool=ownsTool(entries,rewards);
    const hintLevels={};
    for(const key of entries){
        const match=key.match(/^\[set\]learning-(hint|part):(.+):([1-3])$/);
        if(!match)continue;
        const [,kind,id,level]=match,steps=paidSteps.get(tasks?.get(id)?.sourceLine);
        const entitlement=kind==='hint'&&steps?.[0].part?steps.length:Number(level);
        hintLevels[id]=Math.max(hintLevels[id]||0,entitlement);
    }
    if(integerQuestion&&owns(entries,integerEntrance))hintLevels[integerQuestion.id]=mulZAssistance.levels.length;
    const claimed = entries.map(id => rewards.get(id)).filter(tile => tile && /^获取[\d.]+(?:µg|mg|g|kg)推理素$/.test(tile.title));
    const legacyHintLessons=[];
    if(tasks)for(const [line,gate] of priorHintGates)if(owns(entries,prices.get(gate))){
        const q=questionAt(tasks,line);
        if(q){legacyHintLessons.push(q.id);if(hintStepsFor(q).length)hintLevels[q.id]=hintStepsFor(q).length;}
    }
    return {
        amount:global[1], spent:global[2],hintLevels,legacyHintLessons,
        paidTolls:allTolls.filter(gate => paidFor(entries,gate)).map(gate => gate.id),
        waivedTolls:tolls.filter(gate => !paidFor(entries,gate) && waivedFor(entries,gate,tasks)).map(gate => gate.id),
        shortcutPrices:Object.fromEntries(shortcuts.map(gate=>
            [gate.id,ownsGrants(gate,hasTool)?0:shortcutPrice(entries,gate,integerQuestion)])),
        claimedRewards:[...new Set(claimed.map(tile => tile.id))],
    };
}
export function canEnter(global, mode, gate, tasks) {
    return !gate || mode === 'creative' || paidFor(global[0],gate) || waivedFor(global[0],gate,tasks);
}
function recordPayment(global, amount, trackAchievements=true) {
    global[1] += amount;
    if (amount < 0) global[2] -= amount;
    if(trackAchievements) recordCurrencyAchievements(global[0],amount>0,amount<0,global[1]+global[2]);
}
export function buyToll(global, mode, id, rewards, tasks) {
    const gate = allTolls.find(gate => gate.id === id);
    if (!gate) throw new Error('找不到这道收费门。');
    const entries=global[0];
    const hasTool=ownsTool(entries,rewards);
    if (canEnter(global,mode,gate,tasks)) {
        // The bridge grants all items even on a free claim. A receipt for
        // opening L alone must not unlock the reward beyond K.
        if(mode!=='creative'&&gate.sourceLine===198&&!hasTool('mcpt')){
            const passed=new Set(entries.map(key=>tasks?.get(key)?.sourceLine));
            if(!gateReady({...gate,approaches:null},passed,hasTool))throw new Error('已付过这笔费用。请先完成逆否和分类讨论的前置练习。');
        }
        return false;
    }
    if (!gate.lines.length&&!gate.hint&&ownsGrants(gate,hasTool)) return false;
    const passedLines = new Set(entries.map(key=>tasks?.get(key)?.sourceLine).filter(Boolean));
    if (!hasGateTool(gate,id=>owns(entries,rewards?.get(id))||entries.includes(id))) {
        throw new Error('请先取得 '+gate.requires+'，再开通「'+gate.title+'」。');
    }
    if (!gateReady(gate,passedLines,hasTool)) {
        throw new Error('请先完成「'+gate.title+'」的前置练习。');
    }
    const cost=gate.shortcut?shortcutPrice(entries,gate,questionAt(tasks,integerConstruction)):gate.cost;
    if (global[1] < cost) throw new Error('推理素不足，还差 '+(cost - global[1])+' µg。');
    if(gate.shortcut){
        for(const receipt of shortcutReceipts.get(gate.id)){
            if(owns(entries,receipt))continue;
            record(entries,receipt.id);
            global[3]++;
        }
    }else{
        if(cost===gate.nativeCost){
            record(entries,gate.id);
            global[3]++;
        }
        if(gate.bookReceipt||cost!==gate.nativeCost)record(entries,bookReceipt(gate));
    }
    if(cost)recordPayment(global,-cost);
    return true;
}
export function collectReward(global, q, trackAchievements=true) {
    const entries=global[0];
    const coins=rewardFor(q,entries)?.coins || [];
    for(const group of nativeRewardGroups){
        if(!group.lines.includes(q.sourceLine)||owns(entries,group))continue;
        // Native saves can record the map reward without a proof-gate receipt.
        if(owns(entries,group.legacyFlag)||group.requirements.every(part=>
            owns(entries,part.legacyFlag)||part.tasks.some(task=>owns(entries,task))))coins.push(group);
    }
    for(const coin of coins){
        entries.push(coin.id);
        recordPayment(global,coin.amount,trackAchievements);
    }
}

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {nativeTolls} from '../../guided/data/economy-map.mjs';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {
    account, allTolls, buyHintStep, buyToll, canEnter, gateReady, hintStepsFor,
    recognizeLegacyAccess, shortcuts, tolls,
} from '../../guided/course/economy.mjs';

const load = async name => JSON.parse(await readFile(new URL(
    '../../guided/data/'+name+'.json',import.meta.url),'utf8'));
const index = rows => new Map(rows.flatMap(row=>[[row.id,row],[row.hash,row]]));
const [catalog,rewards] = await Promise.all([load('catalog'),load('rewards')]);
const tasks=index(catalog), tools=index(rewards);
const byLine=new Map(catalog.map(q=>[q.sourceLine,q]));
const prices=new Map(nativeTolls.map(gate=>[gate.sourceLine,gate]));
const byShortcutLine=new Map(shortcuts.map(gate=>[gate.sourceLine,gate]));
const codec=new LegacyCodec('survival');
const reload = wallet => {
    const restored=JSON.parse(codec.deserializeStr(codec.serializeStr(JSON.stringify(wallet))));
    recognizeLegacyAccess(restored[0],tasks,tools);
    return restored;
};
const has = (wallet,tool) => wallet[0].includes(tool)||wallet[0].includes(tools.get(tool)?.hash);
const quote = (wallet,gate) => account(wallet,tools,tasks).shortcutPrices[gate.id];
const buy = (wallet,gate,mode='survival') => buyToll(wallet,mode,gate.id,tools,tasks);
const walletFor = (gate,{balance=gate.cost,spent=0,passes=0,entries=[]}={}) => {
    const proofLines=gate.after?.length?gate.after:gate.afterAny?.slice(0,1)||[];
    const prerequisites=[...proofLines,...(gate.requirements??[]).map(r=>r.lines[0])].map(line=>byLine.get(line).hash);
    if(!prerequisites.length&&gate.instead)prerequisites.push(tools.get(gate.instead).hash);
    if(gate.requires)prerequisites.push(tools.get(gate.requires).hash);
    return [[...new Set([...prerequisites,...entries])],balance,spent,passes,0,[],15];
};
const rejectUnchanged = (wallet,gate,error) => {
    const before=structuredClone(wallet);
    assert.throws(()=>buy(wallet,gate),error);
    assert.deepEqual(wallet,before);
};

assert.deepEqual(allTolls,[...tolls,...shortcuts]);
assert.equal(new Set(allTolls.map(gate=>gate.id)).size,allTolls.length);
assert(tolls.every(gate=>!gate.shortcut));
for(const line of [411,495,506,1216,1241,1258,1472])assert(byShortcutLine.has(line),String(line));

const recursion=byShortcutLine.get(1472);
assert.deepEqual(shortcuts.filter(gate=>gate.guidePurchase),[byShortcutLine.get(272),byShortcutLine.get(401),byShortcutLine.get(495),byShortcutLine.get(536),recursion]);
assert.deepEqual(recursion.grants,['ttrecS1']);
assert.deepEqual(recursion.after,[1423,1471]);
assert.equal(recursion.cost,2990);
assert(!tolls.some(gate=>gate.sourceLine===1472||gate.grants.includes('ttrecS1')));
rejectUnchanged([[byLine.get(1139).id],2990,0,0],recursion,/前置/);
rejectUnchanged(walletFor(recursion,{balance:2989}),recursion,/不足/);
assert(unlocksAfter(byLine.get(1425),new Set([1425])).includes('ttrecS1'));
assert(!unlocksAfter(byLine.get(1139),new Set([1139])).includes('ttrecS1'));

const real=tolls.find(gate=>gate.sourceLine===2811);
const realTools=['dR'];
assert.deepEqual(real.grants,realTools);
assert.deepEqual(real.lines,[]);
assert.equal(real.cost,1e6);
for(const path of [[2802],[2804,2803,2806]]){
    const paid=[path.map(n=>byLine.get(n).hash),1e6,0,0,0,[],15];
    assert(buy(paid,real),String(path));
    const restored=reload(paid);
    assert.deepEqual(restored.slice(1,4),[0,1e6,1]);
    assert(restored[0].includes(prices.get(2811).id));
    assert(canEnter(restored,'survival',real,tasks));
    assert(!buy(restored,real));
}
for(const line of [2790,2806,2808,2810,2812,2813,2814])rejectUnchanged([[byLine.get(line).id],1e6,0,0],real,/前置/);
const free=[2802,2803,2806,2807,2808,2809,2810,2812,2813,2814];
for(const last of free){
    const progress=new Set(free.filter(line=>line!==last));
    for(const line of progress)assert(!unlocksAfter(byLine.get(line),progress).some(id=>realTools.includes(id)));
    progress.add(last);
    const grants=unlocksAfter(byLine.get(last),progress);
    assert.deepEqual(grants.filter(id=>realTools.includes(id)),realTools);
    const proved=[[...free.map(line=>byLine.get(line).id),...grants],1e6,0,0];
    const before=structuredClone(proved);
    assert(!buy(proved,real));
    assert.deepEqual(proved,before);
    assert(!account(proved,tools,tasks).paidTolls.includes(real.id));
}

const alternatives={after:[1,2],afterAny:[3,4],instead:'tool',requires:'independent'};
const ready = (gate,lines=[],owners=[]) => gateReady(gate,new Set(lines),id=>owners.includes(id));
assert(ready({}));
assert(!ready(alternatives,[1]));
assert(ready(alternatives,[1,2]));
assert(ready(alternatives,[3]));
assert(ready(alternatives,[4]));
assert(ready(alternatives,[],['tool']));
assert(!ready(alternatives,[],['independent']));
assert(!ready({after:[],afterAny:[3]}));
assert(!ready({instead:'tool'}));
assert(!ready({after:[1],afterAny:[]}));

for(const gate of shortcuts){
    const receipts=[...new Set([gate.sourceLine,...(gate.extraTolls||[])])].map(line=>prices.get(line));
    assert(gate.shortcut);
    assert.deepEqual(gate.lines,[]);
    assert.equal(gate.id,'shortcut:'+gate.sourceLine);
    assert.equal(gate.nativeCost,receipts.reduce((total,receipt)=>total+receipt.cost,0));
    assert.equal(gate.cost,gate.nativeCost);
    assert(gate.grants.length>0&&gate.grants.every(id=>tools.has(id)),gate.id);
    const fresh=walletFor(gate,{balance:gate.cost-1,entries:['[set]preserved']});
    const before=structuredClone(fresh);
    assert.equal(quote(fresh,gate),gate.cost);
    assert(!buy(fresh,gate,'creative'));
    assert.deepEqual(fresh,before);
    rejectUnchanged(fresh,gate,/不足/);
    fresh[1]++;
    assert(buy(fresh,gate),gate.id);
    assert.deepEqual(fresh.slice(1,4),[0,gate.cost,receipts.length]);
    for(const receipt of receipts)assert(fresh[0].includes(receipt.id),receipt.id);
    assert(!fresh[0].some(id=>id.startsWith('shortcut:')));
    const restored=reload(fresh), state=account(restored,tools,tasks);
    assert(restored[0].includes('[set]preserved'));
    assert.equal(quote(restored,gate),0);
    assert(state.paidTolls.includes(gate.id));
    assert(canEnter(restored,'survival',gate));
    assert(!buy(restored,gate));
    assert.deepEqual(restored.slice(1,4),fresh.slice(1,4));

    // An original receipt can be presented for a free claim without replaying
    // the purchase prerequisites. The caller issues the tool after checking payment.
    const original=reload([receipts.map(receipt=>receipt.hash),0,gate.cost,receipts.length,0,[],15]);
    assert.equal(quote(original,gate),0);
    assert(account(original,tools,tasks).paidTolls.includes(gate.id));
    assert(!buy(original,gate));
    assert.deepEqual(original.slice(1,4),[0,gate.cost,receipts.length]);

    const owned=walletFor(gate,{entries:gate.grants.map(id=>tools.get(id).hash)});
    assert.equal(quote(owned,gate),0);
    assert(!account(owned,tools,tasks).paidTolls.includes(gate.id));
    assert(!buy(owned,gate));
    assert.deepEqual(owned.slice(1,4),[gate.cost,0,0]);
}

// Exercise the formal purchase API for each configured way to meet a prerequisite.
for(const gate of allTolls){
    const options=[...(gate.after?.length?[gate.after]:[]),...(gate.afterAny||[]).map(line=>[line])];
    const needs=gate.requires?[tools.get(gate.requires).hash]:[];
    if(gate.instead)options.push([]);
    if(!options.length)continue;
    if(!ready(gate,[],gate.requires?[gate.requires]:[])){
        rejectUnchanged([[...needs],gate.cost,0,0],gate,/前置/);
    }
    for(const option of options)for(const path of gate.approaches??[[]]){
        const lines=[...option,...path,...(gate.requirements??[]).map(r=>r.lines[0])];
        const flags=lines.length?lines.map(line=>byLine.get(line).hash):[tools.get(gate.instead).hash];
        const wallet=[[...flags,...needs],gate.cost,0,0];
        assert(buy(wallet,gate),gate.id);
        if(needs.length&&!flags.includes(needs[0])){
            rejectUnchanged([[...flags],gate.cost,0,0],gate,/请先取得/);
        }
    }
}

const ordinary=tolls.find(gate=>gate.sourceLine===919);
const alreadyOpened=walletFor(ordinary,{entries:ordinary.grants.map(id=>tools.get(id).hash)});
assert(!buy(alreadyOpened,ordinary));
assert.deepEqual(alreadyOpened.slice(1,4),[ordinary.cost,0,0]);

const coverEntrance=tolls.find(gate=>gate.sourceLine===1269);
const code=byShortcutLine.get(1275);
rejectUnchanged([['ttS1','ttI'],code.cost,0,0],code,/前置/);
for(const receipt of [coverEntrance.id,coverEntrance.hash,byLine.get(1152).hash]){
    const paid=[['ttS1',receipt],code.cost,0,0];
    assert(buy(paid,code));
    assert.equal(paid[1],0);
}
const twoLoops=byLine.get(1152);
assert.equal(coverEntrance.bypass,twoLoops.sourceLine);
assert(!canEnter(walletFor(coverEntrance),'survival',coverEntrance,tasks));
for(const key of new Set([twoLoops.id,twoLoops.hash])){
    const wallet=reload(walletFor(coverEntrance,{balance:0,entries:[key]}));
    const before=structuredClone(wallet);
    assert(!canEnter(wallet,'survival',coverEntrance));
    assert(canEnter(wallet,'survival',coverEntrance,tasks));
    assert(!buy(wallet,coverEntrance));
    assert.deepEqual(wallet,before);
    assert(account(wallet,tools,tasks).waivedTolls.includes(coverEntrance.id));
    assert(!account(wallet,tools,tasks).paidTolls.includes(coverEntrance.id));
}
const paidCover=walletFor(coverEntrance);
assert(buy(paidCover,coverEntrance));
paidCover[0].push(twoLoops.id);
assert(account(paidCover,tools,tasks).paidTolls.includes(coverEntrance.id));
assert(!account(paidCover,tools,tasks).waivedTolls.includes(coverEntrance.id));

const pair=byShortcutLine.get(411);
assert(pair.extraTolls.includes(415));
for(const [present,missing] of [[411,415],[415,411]]){
    const receipt=prices.get(present), remaining=prices.get(missing);
    const wallet=reload(walletFor(pair,{
        balance:remaining.cost,spent:receipt.cost,passes:1,entries:[receipt.hash],
    }));
    assert.equal(quote(wallet,pair),remaining.cost);
    assert(!account(wallet,tools,tasks).paidTolls.includes(pair.id));
    assert(!canEnter(wallet,'survival',pair));
    assert(buy(wallet,pair));
    assert.deepEqual(wallet.slice(1,4),[0,pair.cost,2]);
    assert(wallet[0].includes(remaining.id));
    assert(account(reload(wallet),tools,tasks).paidTolls.includes(pair.id));
}

const overlappingHints=tolls.filter(gate=>gate.hint&&byShortcutLine.has(gate.sourceLine));
for(const line of [495,506,1216,1258])assert(overlappingHints.some(gate=>gate.sourceLine===line));
for(const hint of overlappingHints){
    const line=hint.sourceLine, shortcut=byShortcutLine.get(line);
    assert(hint.cost<shortcut.cost);
    const balance=shortcut.cost-hint.cost;
    const wallet=walletFor(shortcut);
    assert(buy(wallet,hint));
    const revived=reload(wallet);
    assert.equal(revived[1],balance);
    assert.equal(quote(revived,shortcut),balance);
    assert(!shortcut.grants.some(tool=>has(revived,tool)));
    assert(canEnter(revived,'survival',hint));
    assert(!account(revived,tools,tasks).paidTolls.includes(shortcut.id));
    assert(buy(revived,shortcut));
    assert.deepEqual(revived.slice(1,4),[0,shortcut.cost,1]);
    const restored=reload(revived);
    assert(restored[0].includes('[set]book-hint:'+line));
    assert(canEnter(restored,'survival',hint));
    assert(!buy(restored,hint));
    assert(!buy(restored,shortcut));
    const waived=walletFor(shortcut,{entries:['[set]learning-waiver:'+hint.id]});
    assert.equal(quote(waived,shortcut),shortcut.cost);
    assert(buy(waived,shortcut));
    assert(canEnter(reload(waived),'survival',hint));
    const direct=walletFor(shortcut);
    assert(buy(direct,shortcut));
    assert(canEnter(reload(direct),'survival',hint));
    assert(!buy(direct,hint));
}

const mul=byShortcutLine.get(1241), mulQuestion=byLine.get(1242);
const steps=hintStepsFor(mulQuestion);
for(let count=0;count<=steps.length;count++){
    const wallet=walletFor(mul);
    for(let level=1;level<=count;level++)assert(buyHintStep(wallet,'survival',mulQuestion,level));
    const revived=reload(wallet);
    const credit=steps.slice(0,count).reduce((total,step)=>total+step.cost,0);
    assert.equal(quote(revived,mul),mul.cost-credit);
    assert.equal(account(revived,tools,tasks).hintLevels[mulQuestion.id]||0,count);
    assert.equal(buy(revived,mul),count<steps.length);
    const restored=reload(revived);
    assert.deepEqual(restored.slice(1,4),[0,mul.cost,1]);
    assert.equal(account(restored,tools,tasks).hintLevels[mulQuestion.id],steps.length);
    assert(!buyHintStep(restored,'survival',mulQuestion,steps.length));
    assert(!buy(restored,mul));
}

console.log('Shortcut prices, prerequisites, native receipts and hint entitlements verified.');

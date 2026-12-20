import assert from 'node:assert/strict';
import {mapLine} from '../build/map-lines.mjs';
import {readFile} from 'node:fs/promises';
import {mapData} from '../../original/deductrium-20261212/deductrium-main/js/hy/map.js';
import {mapData as classicMap} from '../../original/deductrium-main/js/hy/map.js';
import {initMap,blockMap,nameMap} from '../../original/deductrium-20261212/deductrium-main/js/hy/maploader.js';
import {Polygon} from '../../original/deductrium-20261212/deductrium-main/js/hy/tiling.js';
import {tollAudit} from '../../guided/content/toll-audit.mjs';
import {account,allTolls,buyToll,gateReady,recognizeLegacyAccess,shortcuts,tolls,hintStepsFor} from '../../guided/course/economy.mjs';
import {initialTools,proofUnlocks,requiredProofTools,unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {nativeRewards} from '../../guided/data/economy-map.mjs';
import {buildLibrary,newBook} from '../../guided/course/library.mjs';
import {sections as formalSections,lessonFor as formalLesson} from '../../guided/content/logic/fs.mjs';
import {sections as typeSections,lessonFor as typeLesson} from '../../guided/content/types/tt.mjs';
import {metatheorems} from '../../guided/content/logic/metatheorems.mjs';

const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
const questions=new Map(catalog.map(q=>[q.sourceLine,q]));
const nativeSource=mapData.split('\n');
const polygon=new Polygon(6,4);
initMap(polygon);
const fees=new Map();
for(const [hash,tile] of blockMap){
    if(tile.type!==2||(!tile.text.startsWith('通过此门需消耗推理素')&&tile.name!=='mct2mdt'))continue;
    const [,amount,unit]=tile.text.match(/消耗推理素([\d.]+)(µg|mg|kg|g)$/);
    fees.set(hash,Number(amount)*({µg:1,mg:1000,g:1e6,kg:1e9}[unit]));
}
assert.equal(fees.size,78);
assert.equal(tollAudit.length,fees.size);
assert.equal(new Set(tollAudit.map(row=>row.sourceLine)).size,fees.size);
assert.deepEqual(new Set(tollAudit.map(row=>row.hash)),new Set(fees.keys()));
const byLine=new Map(tollAudit.map(row=>[row.sourceLine,row]));
const bookFees=new Map(tolls.map(row=>[row.sourceLine,row]));
assert.equal(bookFees.size,tolls.length);
assert.deepEqual(allTolls,[...tolls,...shortcuts]);
assert.equal(new Set(allTolls.map(gate=>gate.id)).size,allTolls.length);
const shortcutsByLine=new Map(shortcuts.map(gate=>[gate.sourceLine,gate]));
for(const gate of shortcuts){
    const lines=new Set([gate.sourceLine,...(gate.extraTolls||[])]);
    assert.equal(gate.id,'shortcut:'+gate.sourceLine);
    assert(gate.shortcut&&gate.grants.length&&!gate.hint);
    assert.deepEqual(gate.lines,[]);
    assert.equal(gate.cost,[...lines].reduce((cost,line)=>cost+byLine.get(line).cost,0));
    assert.equal(gate.nativeCost,gate.cost);
}
const dispositions=new Set(['entry','tool','hint','free','lesson-hint','merged-hint','proof','merged','world']);
for(const row of tollAudit){
    const tile=blockMap.get(row.hash),label=tile.text.replaceAll('\n','[n]');
    assert(nativeSource[mapLine(row.sourceLine)-1].endsWith(label),'wrong native line '+row.sourceLine);
    assert.equal(row.id,tile.name||row.hash);
    assert.equal(row.cost,fees.get(row.hash));
    assert(dispositions.has(row.category)&&row.reason&&row.title);
    row.related.forEach(line=>assert(questions.has(line),'missing related exercise '+line));
    const gate=bookFees.get(row.sourceLine);
    assert.equal(Boolean(gate||row.sourceLine===1241),['entry','tool','hint'].includes(row.category),'disposition '+row.sourceLine);
    if(!gate)continue;
    assert.equal(row.cost,gate.nativeCost);
    assert.equal(gate.cost,gate.hintCost??row.cost);
    if(gate.hintCost!==undefined){
        assert.equal(row.category,'hint');
        assert(gate.hintCost>0&&gate.hintCost<=row.cost);
        assert.deepEqual(gate.grants,[]);
    }
    assert.equal(row.category,gate.hint?'hint':gate.lines.length?'entry':'tool',String(row.sourceLine));
    assert([...(gate.near||[]),...gate.lines,...(gate.hintFor||[]),...(gate.after||[])].length);
    for(const alias of gate.legacyEntrances||[])assert(['merged','tool'].includes(byLine.get(alias)?.category));
}
assert.equal(hintStepsFor(questions.get(1242)).reduce((sum,tier)=>sum+tier.cost,0),byLine.get(1241).cost);
const image=bookFees.get(535);
assert.equal(image.cost,byLine.get(535).cost);
assert.deepEqual(image.lines,[]);
for(const n of [578,579,581]){
    assert(image.near.includes(n)&&requiredProofTools(questions.get(n)).includes('d{|@}'));
}
for(const n of [575,576])assert(!requiredProofTools(questions.get(n)).includes('d{|@}'));
const cover=bookFees.get(1269);
assert.equal(cover.bypass,1152);
assert(gateReady(cover,new Set(),()=>false));
const foundations=bookFees.get(406);
for(const line of [402,403])assert(gateReady(foundations,new Set([line]),()=>false));
assert(!gateReady(foundations,new Set(),()=>false));
assert.equal(bookFees.get(1649).requires,'ttZ');
assert(gateReady(bookFees.get(1649),new Set(),()=>false));

const library=buildLibrary(catalog,[...formalSections,...typeSections],formalLesson,typeLesson);
for(const [section,proofs,tools] of [
    ['sets-ext',[402,403],[]],['arith-rec',[402,403],[]],
    ['sets-build',[443],['aSep']],['sets-pairs',[505],['d{..}']],
    ['arith-ind',[707],['add-mul']],
]){
    const sectionInfo=library.sectionMap.get(section);
    assert(!library.isOpen(sectionInfo,newBook()),section);
    for(const line of proofs){
        assert(library.isOpen(sectionInfo,{...newBook(),passed:[questions.get(line).id]}),section+' / '+line);
    }
    if(tools.length)assert(library.isOpen(sectionInfo,newBook(),tools),section+' / '+tools);
}

// Exercise hints and the rule card preserve what the original reading gates taught.
const mappedHints=new Map([[411,[443,'外延']],[458,[460,'分离']],
    [634,[609,'归纳']],[848,[849,'函数']],[1406,[1410,'区间']]]);
for(const [fee,[line,term]] of mappedHints){
    const q=questions.get(line),lesson=(q.kind.startsWith('t')?typeLesson:formalLesson)(q);
    assert.equal(byLine.get(fee).category,'lesson-hint');
    assert(!bookFees.has(fee));
    assert(lesson.steps.length&&JSON.stringify(lesson).includes(term),'missing lesson for '+line);
}
const cmt=JSON.stringify(metatheorems.find(rule=>rule.id==='cmt'));
for(const [fee,examples] of [[314,['::a,b,c',':a,:b,c']],[315,[':a:b,c',':#:<a1,c.t']]]){
    assert.equal(byLine.get(fee).category,'free');
    assert(!bookFees.has(fee)&&examples.every(example=>cmt.includes(example)));
}

// Several identically priced stations are on different branches. Use the final
// six neighbours, independently of declaration order and player-facing titles.
for(const [line,expected] of [
    [275,'renameD'],[276,'mkdir'],[406,'aExt'],[406,'peano'],[406,'type'],
    [474,'ifft-EU'],[480,'met'],[499,'omit-fn'],[535,'d{|@}'],[536,'d{@|}'],
    [599,'dZ+'],[740,'ddiv'],[766,'natop'],[919,'tthyp'],[927,'ttacticLR'],
    [1174,'ttfnext'],[1216,'ttaddZ'],[1241,'ttmulZ'],[1258,'ttloop^'],
    [1418,'ttaploop'],[1472,'ttrecS1'],[1609,'del-W'],[1653,'ttpredZ'],
    [1656,'ttnat2Z'],[1660,'ttnegZ'],[1673,'del-ttAleph'],[1734,'.filter'],[1738,'stepw']
]){
    const pos=byLine.get(line).hash.split(',').map(Number);
    const names=Array.from({length:6},(_,dir)=>blockMap.get(polygon.getNeighborAndDir(pos,dir,true)[0].join(','))?.name);
    assert(names.includes(expected),'wrong neighbour '+expected+' for '+line);
}
// A paid suggestion never supplies the mathematical object it describes.
for(const [fee,proof,tool] of [[495,494,'d{}'],[506,505,'d{..}'],[1216,1217,'ttaddZ'],
    [1241,1242,'ttmulZ'],[1258,1257,'ttloop^'],[1275,1271,'ttcode_S1'],[1418,1419,'ttaploop'],
    [1656,1655,'ttnat2Z'],[1660,1658,'ttnegZ'],[1734,1732,'.filter']]){
    assert.equal(byLine.get(fee).category,'hint');
    if(fee===495)assert.deepEqual(shortcutsByLine.get(fee).after,[494]);
    else assert(proofUnlocks.some(route=>route.lines.includes(proof)&&route.tools.includes(tool)),'missing '+tool);
    assert(!tolls.some(gate=>gate.grants.includes(tool)),'paid proof shortcut '+tool);
    assert(shortcutsByLine.get(fee)?.grants.includes(tool),'missing separate tool purchase '+tool);
}
const cuts=[2802,2803,2806,2807,2808,2809,2810,2812,2813,2814];
const ordinaryAlternatives=tolls.flatMap(gate=>gate.grants.flatMap(tool=>
    proofUnlocks.filter(route=>route.tools.includes(tool)).map(route=>[gate.sourceLine,tool,route.lines])));
const expectedAlternatives=[
    [43,'macro',[49]],[74,'neg',[80]],[74,'delgate',[80]],
    [216,'mdt',[219]],[424,'mcvt',[437]],[427,'mvt',[431,432,437]],[468,'aPair',[403,479]],
    [474,'ifft-EU',[403,470]],[480,'met',[403,479]],[535,'d{|@}',[555]],
    [766,'natop',[733,761]],[766,'natop',[757,761]],
    ...[1163,1422].flatMap(n=>[1176,[1178,1181,1184,1173]].map(exit=>
        [1174,'ttfnext',[1124,1154,1161,1162,n,...[exit].flat()]])),
    [1174,'ttfnext',[1124,1154,1161,1162,1163,1178,1181,1184,1164,1165,1166,1167,1168,1169,1170,1171]],
    [1649,'ttsuccZ',[1654]],[1653,'ttpredZ',[1654]],
    [2792,'dQop1',[2790,2791]],[2797,'dQ*',[2796]],
    [2811,'dR',cuts],[2811,'dR',[2804,...cuts.slice(1)]],
];
const sortedRoutes=routes=>routes.map(([line,name,proofs])=>JSON.stringify([line,name,[...proofs].sort((a,b)=>a-b)])).sort();
assert.deepEqual(sortedRoutes(ordinaryAlternatives),sortedRoutes(expectedAlternatives));
for(const [fee,tool,lines] of expectedAlternatives){
    const gate=bookFees.get(fee);
    assert(!gate.lines.some(n=>lines.includes(n)),'tool purchase also blocks a proof '+fee);
    for(const last of lines){
        const q=questions.get(last);
        assert(byLine.get(fee).related.includes(last),'audit omits the free route '+last);
        assert(!requiredProofTools(q).includes(tool),'proof requires its tool '+last);
        assert(unlocksAfter(q,new Set(lines)).includes(tool),'free route '+last);
        assert(!unlocksAfter(q,new Set(lines.filter(n=>n!==last))).includes(tool),'partial route '+last);
    }
}
// Even with all other gates open, the 758 detour around 760 requires 757.
const prize=nativeRewards.get(757).find(coin=>coin.sourceLine===760);
const prizeHash=prize.hash??prize.id;
const adjacent=new Map([...blockMap.keys()].map(hash=>[hash,Array.from({length:6},(_,side)=>
    polygon.getNeighborAndDir(hash?hash.split(',').map(Number):[],side,true)[0].join(','))]));
const neighbors=hash=>adjacent.get(hash);
const spawnReachable=(...blocked)=>{
    const queue=[''],visited=new Set(queue);
    for(const hash of queue)for(const next of neighbors(hash)){
        const tile=blockMap.get(next);
        if(!tile||tile.type===1||blocked.includes(next)||visited.has(next))continue;
        visited.add(next);queue.push(next);
    }
    return visited;
};
assert.deepEqual(prize.lines,[757,733]);
const detour=byLine.get(758),proof757=questions.get(757).hash;
const proof733=questions.get(733).hash;
const beforePrize=spawnReachable(prizeHash);
const withoutPaidDetour=spawnReachable(prizeHash,detour.hash);
const withoutProof=spawnReachable(prizeHash,proof757);
assert.equal(detour.cost,5000);
for(const line of [733,757,761,763]){
    const {hash}=questions.get(line);
    assert(neighbors(prizeHash).includes(hash)&&beforePrize.has(hash),String(line));
    assert.equal(withoutPaidDetour.has(hash),[733,757].includes(line),String(line));
}
assert(spawnReachable(prizeHash,detour.hash,proof733).has(proof757));
assert(spawnReachable(prizeHash,detour.hash,proof757).has(proof733));
for(const line of [761,763])assert(!withoutProof.has(questions.get(line).hash),String(line));
const rewards=JSON.parse(await readFile(new URL('../../guided/data/rewards.json',import.meta.url),'utf8'));
const indexed=rows=>new Map(rows.flatMap(item=>[[item.hash,item],[item.id,item]]));
const rewardIndex=indexed(rewards),taskIndex=indexed(catalog);
// These map fragments agree before the 74-line number-system insertion.
// Removing a gate even with every other gate passable proves a necessary
// crossing. A connecting path alone says nothing about solvability or funds.
assert.deepEqual(nativeSource.slice(0,762),classicMap.split('\n').slice(0,762));
const toolIds=new Set([...initialTools,...proofUnlocks.flatMap(g=>g.tools),...allTolls.flatMap(g=>g.grants)]);
for(const id of toolIds){
    const reward=rewardIndex.get(id),tile=blockMap.get(reward.hash);
    assert.equal(tile.type,3,id);
    if(id==='dQ2R')assert.match(tile.text,/Q2R/); // unnamed in map.ts
    else assert.equal(tile.name,id);
}
const crossing=n=>questions.get(n)?.hash??byLine.get(n)?.hash??nameMap.get(n);
const reaches=(target,...blocked)=>{
    const hashes=[target,...blocked].map(crossing);
    assert(hashes.every(Boolean),'unknown gate '+[target,...blocked]);
    return spawnReachable(...hashes.slice(1)).has(hashes[0]);
};
const auto=bookFees.get(198);
for(const [fee,lines] of [[927,[925,926]],[970,[929]],[974,[929]]]){
    const strategy=bookFees.get(fee);
    assert.deepEqual(strategy.after,lines);
    for(const missing of lines){
        const wallet=[lines.filter(n=>n!==missing).map(n=>questions.get(n).id),strategy.cost,0,0];
        if(strategy.requires)wallet[0].push(strategy.requires);
        const before=structuredClone(wallet);
        assert.throws(()=>buyToll(wallet,'survival',strategy.id,rewardIndex,taskIndex),/前置/);
        assert.deepEqual(wallet,before);
    }
}
assert.equal(rewardIndex.get('mcpt').sourceLine,292);
assert.deepEqual(auto.after,[229,237,242,243,287,288,289,290]);
assert.deepEqual(auto.approaches,[[120,153],[137,139,141,143,145,147,149,151,153],[120,177,179,181,183,185,187,189,191,193]]);
assert(reaches('delK',226,241));
assert(reaches('delL',153)&&reaches('delL',193)&&!reaches('delL',153,193));
assert(neighbors(crossing(198)).includes(nativeRewards.get(153)[0].id));
for(const [target,required] of [
    ['delK',[229,237,242,243]],['delL',[198]],['mcpt',['K',287,288,289,290,'L']],
    ['midt',[308]],['mcmt',[308]],['copygateD',[393]],['aChoice',[522]],
    ['mc',[542,543]],['mf',[559,560]],['dU',[663]],['aRepl',[674]],
    ['add-mul',[707]],['dPrime',[733]],['dZop',[763]],['dQ',[763,2785]],
    ['dR*',[2836]],['dCauchy',[2850]],['ttacticEx',[918,919]],['ttacticLR',[925,926,927]],
    ['ttelimcond',[929,970]],['ttapply2',[929,974]],['ttap',[1110,1112,1113]],
    ['ttua',[1124,1154,1161,1162]],['ttTrunc',[1161,1162]],['ttisSet',[1429,1435]],['ttOption',[1587,1588]]
]){
    assert(reaches(target),target);
    for(const n of required)assert(!reaches(target,n),target+' can bypass '+n);
}
for(const line of auto.after){
    const partial=new Set(auto.after.filter(n=>n!==line));
    partial.add(120);partial.add(153);partial.add(193);
    assert(!gateReady(auto,partial,()=>false),'漏掉 K 支 '+line);
}
assert(!gateReady(auto,new Set(auto.after),()=>false));
for(const path of auto.approaches){
    for(const missing of path)assert(!gateReady(auto,new Set([...auto.after,...path.filter(n=>n!==missing)])));
    const entries=[...auto.after,...path].map(n=>questions.get(n).hash);
    const poor=[entries,129,0,0],before=structuredClone(poor);
    assert.throws(()=>buyToll(poor,'survival',auto.id,rewardIndex,taskIndex),/还差 1 µg/);
    assert.deepEqual(poor,before);
    const wallet=[entries,130,0,0];
    assert(buyToll(wallet,'survival',auto.id,rewardIndex,taskIndex));
    assert(!buyToll(wallet,'survival',auto.id,rewardIndex,taskIndex));
    assert.deepEqual(wallet.slice(1),[0,130,1]);
}
// Original saves can contain only the L key or receipt. A free claim must
// still check K. Already granted automatic proving is never revoked.
for(const receipt of [auto.hash,rewardIndex.get('delL').hash]){
    const wallet=[[receipt],0,130,1];
    recognizeLegacyAccess(wallet[0],taskIndex,rewardIndex);
    const before=structuredClone(wallet);
    assert.throws(()=>buyToll(wallet,'survival',auto.id,rewardIndex,taskIndex),/前置/);
    assert.deepEqual(wallet,before);
    wallet[0].push(...auto.after.map(n=>questions.get(n).id));
    assert(!buyToll(wallet,'survival',auto.id,rewardIndex,taskIndex));
    assert.deepEqual(wallet.slice(1),[0,130,1]);
}
const earlyAward=[[rewardIndex.get('mcpt').hash],0,130,1];
recognizeLegacyAccess(earlyAward[0],taskIndex,rewardIndex);
assert(!buyToll(earlyAward,'survival',auto.id,rewardIndex,taskIndex));
assert.deepEqual(earlyAward.slice(1),[0,130,1]);
console.log(toolIds.size+' 个进度与工具标记已核对，K、L 两支和旧档领用已检查。');
for(const [oldLine,newLine] of [[625,629],[638,642]]){
    const old=bookFees.get(oldLine),next=bookFees.get(newLine);
    const previous=[[old.hash],next.cost,old.cost,1];
    recognizeLegacyAccess(previous[0],taskIndex,rewardIndex);
    assert(!buyToll(previous,'survival',old.id,rewardIndex,taskIndex));
    assert(buyToll(previous,'survival',next.id,rewardIndex,taskIndex));
    assert(!buyToll(previous,'survival',next.id,rewardIndex,taskIndex));
    assert.deepEqual(previous.slice(1),[0,old.cost+next.cost,2]);
    assert(previous[0].includes('[set]book-hint:'+newLine));
}
for(const [wholeLine,waivedLine] of [[629,625],[642,638]]){
    const whole=bookFees.get(wholeLine),waived=bookFees.get(waivedLine);
    const previous=[[whole.hash],0,whole.cost,1];
    recognizeLegacyAccess(previous[0],taskIndex,rewardIndex);
    assert(!buyToll(previous,'survival',whole.id,rewardIndex,taskIndex));
    assert(!buyToll(previous,'survival',waived.id,rewardIndex,taskIndex));
    assert.deepEqual(previous.slice(1),[0,whole.cost,1]);
    const fresh=[[],whole.cost+waived.cost,0,0];
    assert(buyToll(fresh,'survival',whole.id,rewardIndex,taskIndex));
    recognizeLegacyAccess(fresh[0],taskIndex,rewardIndex);
    assert(buyToll(fresh,'survival',waived.id,rewardIndex,taskIndex));
    assert.deepEqual(fresh.slice(1),[0,whole.cost+waived.cost,2]);
}
for(const n of [578,579,581]){
    const previous=[[questions.get(n).hash],0,0,0];
    recognizeLegacyAccess(previous[0],taskIndex,rewardIndex);
    assert(account(previous,rewardIndex,taskIndex).waivedTolls.includes(image.id));
    assert.equal(buyToll(previous,'survival',image.id,rewardIndex,taskIndex),false);
    assert.deepEqual(previous.slice(1),[0,0,0]);
}
const withIntegerSet=[[rewardIndex.get('dZ').hash],0,0,0];
recognizeLegacyAccess(withIntegerSet[0],taskIndex,rewardIndex);
assert(!account(withIntegerSet,rewardIndex,taskIndex).waivedTolls.includes(image.id));
for(const [oldLine,newLine,expectedRights] of [[1653,1649,['ttsuccZ']]]){
    const old=byLine.get(oldLine),gate=bookFees.get(newLine);
    const global=[[old.hash],0,old.cost,1,1,[],15];
    recognizeLegacyAccess(global[0],taskIndex,rewardIndex);
    assert.deepEqual(account(global,rewardIndex,taskIndex).waivedTolls,[gate.id]);
    assert.deepEqual(account(global,rewardIndex,taskIndex).paidTolls,[bookFees.get(oldLine).id]);
    assert.equal(buyToll(global,'survival',gate.id,rewardIndex,taskIndex),false);
    assert.deepEqual(global.slice(1,4),[0,old.cost,1]);
    assert.deepEqual(gate.grants,expectedRights);
    assert.equal(global[0].length,2); // Original fee receipt and its waiver.
    assert(global[0].includes(old.hash));
    const saved=structuredClone(global);
    recognizeLegacyAccess(global[0],taskIndex,rewardIndex);
    assert.deepEqual(global,saved);
}
for(const gate of tolls.filter(row=>row.hintCost!==undefined)){
    const old=byLine.get(gate.sourceLine),original=[[old.hash],0,old.cost,1];
    recognizeLegacyAccess(original[0],taskIndex,rewardIndex);
    assert(account(original,rewardIndex,taskIndex).paidTolls.includes(gate.id));
    assert.equal(buyToll(original,'survival',gate.id,rewardIndex,taskIndex),false);
    assert.deepEqual(original.slice(1),[0,old.cost,1]);
    const priorReceipt='[set]book-hint:'+gate.sourceLine;
    const prior=[[priorReceipt],gate.cost,0,0];
    recognizeLegacyAccess(prior[0],taskIndex,rewardIndex);
    assert(account(prior,rewardIndex,taskIndex).paidTolls.includes(gate.id));
    assert.equal(buyToll(prior,'survival',gate.id,rewardIndex,taskIndex),false);
    assert.deepEqual(prior,[[priorReceipt],gate.cost,0,0]);
    const fresh=[[],gate.cost,0,0];
    assert.equal(buyToll(fresh,'survival',gate.id,rewardIndex,taskIndex),true);
    const native=gate.cost===old.cost;
    const expected=native?[old.id]:[];
    if(!native||gate.bookReceipt)expected.push(priorReceipt);
    assert.deepEqual(fresh[0].filter(entry=>!entry.startsWith('[ach]')),expected);
    assert(account(fresh,rewardIndex,taskIndex).paidTolls.includes(gate.id));
    assert.deepEqual(fresh.slice(1),[0,gate.cost,Number(native)]);
    assert.equal(buyToll(fresh,'survival',gate.id,rewardIndex,taskIndex),false);
}
const oldDetour=byLine.get(415),previous=[[oldDetour.hash],0,oldDetour.cost,1];
recognizeLegacyAccess(previous[0],taskIndex,rewardIndex);
assert.deepEqual(previous,[[oldDetour.hash],0,oldDetour.cost,1]);
console.log('Verified all '+fees.size+' native tolls against the loaded map, including the receipts for the '+
    tolls.length+' regular items and the prices of '+shortcuts.length+' optional tool purchases.');

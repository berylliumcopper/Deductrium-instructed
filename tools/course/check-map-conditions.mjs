import assert from 'node:assert/strict';
import {initMap,blockMap} from '../../original/deductrium-main/js/hy/maploader.js';
import {Polygon} from '../../original/deductrium-main/js/hy/tiling.js';
import catalog from '../../guided/data/catalog.json' with {type:'json'};
import rewards from '../../guided/data/rewards.json' with {type:'json'};
import {nativeTolls,nativeRewards,nativeRewardGroups} from '../../guided/data/economy-map.mjs';
import {allTolls,buyToll,gateReady,collectReward,account} from '../../guided/course/economy.mjs';
import {proofSources,proofUnlocks,meetsProof,unlocksAfter,requiredProofTools,hasProofTool} from '../../guided/course/proof-unlocks.mjs';
import {proofPaths} from '../../guided/course/conditions.mjs';

// The extension adds the number system. Check the shared hashes in the
// original loader, including both layers beyond the 74-line insertion.
initMap(new Polygon(6,4));
const classic=row=>row.sourceLine<2782;
const prices=new Map();
for(const [hash,tile] of blockMap){
    if(tile.type!==2||!tile.text.startsWith('通过此门需消耗推理素')&&tile.name!=='mct2mdt')continue;
    const [,n,u]=tile.text.match(/消耗推理素([.\d]+)(µg|mg|g|kg)$/);
    prices.set(hash,Number(n)*({µg:1,mg:1000,g:1e6,kg:1e9})[u]);
}
assert.deepEqual(prices,new Map(nativeTolls.filter(classic).map(r=>[r.hash,r.cost])));
for(const q of catalog.filter(classic))assert.equal(blockMap.get(q.hash)?.type,2,String(q.sourceLine));
for(const r of rewards.filter(classic))assert.equal(blockMap.get(r.hash)?.name||null,r.name,String(r.sourceLine));
const coins=[...nativeRewardGroups,...[...nativeRewards.values()].flat()];
for(const row of coins.filter(classic)){
    const tile=blockMap.get(row.hash??row.id);
    const [,n,u]=tile.text.match(/^获取([.\d]+)(µg|mg|g|kg)推理素$/);
    assert.equal(row.amount,Number(n)*({µg:1,mg:1000,g:1e6,kg:1e9})[u]);
}

const index=rows=>new Map(rows.flatMap(row=>[[row.hash,row],[row.id,row]]));
const q=new Map(catalog.map(row=>[row.sourceLine,row])),tasks=index(catalog),tools=index(rewards);
const normalized=paths=>paths.map(a=>[...a].sort((x,y)=>x-y).join('+')).sort();
const pathsFor=name=>proofUnlocks.filter(r=>r.tools.includes(name)).map(r=>r.lines);
const check=(name,...paths)=>assert.deepEqual(normalized(pathsFor(name)),normalized(paths),name);
const choices=[682,684].flatMap(first=>[418,678].flatMap(second=>[687,689].map(third=>[326,371,second,first,686,third])));
for(const tool of ['mifft','.prop'])check(tool,...choices);
check('.1st',...[385,402].flatMap(n=>[
    [363,n,390,393,397],...[390,391].flatMap(m=>[397,398].map(exit=>[363,n,m,392,exit]))
]));
check('d{@|}',[542,609,613,616,618]);
check('add-mul',[707]);
check('dQop1',[2790,2791]);
check('dQ<=',[2794]);
check('dR<=',[2834]);
check('ttindeq',[929,934,941],[929,956,961]);
check('ttW',[1075],[1058,1067,1068,1069,1070,1071,1072]);
check('ttAleph',[1030,1034,1035,1077],[1030,1034,1035,1058,1059,1060,1061,1062,1063,1064]);
check('tteqv',[1110,1112,1113,1124,1154]);
check('ttI',[1110,1112,1113,1136,1138,1139,1303],[1110,1112,1113,1143,1145,1150]);
check('ttTrunc',[1511,1514,1515],[1512,1515]);
check('ttList',[1668,1669],[1110,1686,1684,1682,1672,1671,1669]);
check('ttua',...[1163,1422].flatMap(n=>[1423,1473].map(m=>[1124,1154,1161,1162,n,m])));
for(const route of proofSources){
    for(const path of proofPaths(route)){
        assert(path.length&&path.every(n=>q.has(n)));
        for(const last of path){
            const done=new Set(path.filter(n=>n!==last));
            assert(!meetsProof(route,done),route.tools+' accepted without '+last);
            done.add(last);
            const grants=unlocksAfter(q.get(last),done);
            assert(route.tools.every(tool=>grants.includes(tool)),route.tools+' missing after '+last);
        }
    }
}
assert(!hasProofTool('dR<=',n=>n==='dR'));
assert(!requiredProofTools(q.get(2794)).includes('dQ<='));
assert(!requiredProofTools(q.get(2834)).includes('dR<='));
assert(requiredProofTools(q.get(2836)).includes('dR<='));
assert(!unlocksAfter(q.get(494),new Set([494])).includes('d{}'));
assert(!allTolls.some(g=>g.grants.includes('add-mul')));
const gate=n=>allTolls.find(g=>g.sourceLine===n&&!g.hint);
const pay=(wallet,n)=>buyToll(wallet,'survival',gate(n).id,tools,tasks);
const blank=[[],101,0,0];
assert(pay(blank,272));
assert.deepEqual(blank.slice(1),[0,101,1]);
assert(!pay(blank,272));
const bought=[['iff'],gate(694).cost,0,0];
assert(pay(bought,694));
bought[0].push('mifft');
const prize=coins.find(r=>r.sourceLine===695);
assert(!bought[0].includes(prize.id));
for(const line of [371,418,687,326,682,686]){
    bought[0].push(q.get(line).hash);
    collectReward(bought,q.get(line),false);
    assert.equal(bought[0].includes(prize.id),line===686);
}
assert(!gateReady(gate(1673),new Set([1672]),()=>true));
assert(gateReady(gate(1673),new Set([1030,1034,1035,1680])));
const automatic=gate(198);
const legacy=id=>id==='delK'||id==='delL';
assert(!gateReady(automatic,new Set([287,288,289]),legacy));
assert(gateReady(automatic,new Set([287,288,289,290]),legacy));
assert.throws(()=>pay([['mcpt'],20,0,0],216),/mct/);
const integer=[['ttZ'],gate(1649).cost+gate(1653).cost,0,0];
assert(pay(integer,1649));
assert.deepEqual(gate(1649).grants,['ttsuccZ']);
assert(!account(integer,tools,tasks).paidTolls.includes(gate(1653).id));
integer[0].push('ttsuccZ');
assert(pay(integer,1653));
assert.equal(integer[1],0);
console.log('旧版地图 '+prices.size+' 笔收费、'+coins.filter(classic).length+' 份奖金，两层 '+proofUnlocks.length+' 条证明路线通过检查。');

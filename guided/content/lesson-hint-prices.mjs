import {nativeRewards,nativeTolls} from '../data/economy-map.mjs';
import {groupSpecs} from './curriculum.mjs';
import {explorationFor} from './explorations.mjs';

// A nearby ordinary exercise sets the scale when this exercise has no payout.
// For sections with no paying exercises, use the preceding construction or
// the price of the relevant tool. IDs point directly into the original map.
const comparison={
 'arith-fractions':2792,'arith-cuts':2811,'arith-limits':2811,
 'pro-first':49,'logic-macro':111,'logic-neg':241,'logic-connect':137,'logic-meta':221,'logic-rewrite':698,
 'first-scope':342,'first-sub':356,'first-eq':385,'first-quant':418,
 'sets-ext':445,'sets-build':513,'sets-pairs':551,'sets-int':575,'sets-omega':629,
 'sets-infinite':646,'sets-experiment':794,'arith-rec':712,'arith-ind':715,
 'arith-order':741,'arith-prime':777,'arith-signed':575,'arith-experiment':790,
 'tt-values':878,'tt-functions':826,'tt-connectives':911,'tt-elimination':984,'tt-equality':867,
 'tt-nat':1042,'tt-even':1075,'tt-algebra':1664,'tt-int':1229,'tt-list':1620,'tt-tree':1092,
 'tt-transport':1206,'tt-equivalence':1178,'tt-levels':1501,'tt-univalence':1453,'tt-circle':1459,
 'tt-winding':1260,'tt-trunc':1373,'tt-interval':1290,'tt-higher':1305,'tt-finite':1572,'tt-infinite':1551
};
const sectionAt=new Map(Object.entries(groupSpecs).flatMap(([id,groups])=>groups.flatMap(g=>g.lines.map(line=>[line,id]))));
// Some sections move from a one-line calculation to a major theorem.
// Use the income and tools appropriate to that part of the section.
const localComparisons=new Map([
    [38,[51]],                 // another single substitution, paid on its own (1 µg)
    [551,[572,573]],                    // substitute four coordinates in the equality criterion
    [642,[649,653,657]],                // native 5 mg set-construction hint, before the large prizes
    [712,[724,725,729,732,737,739]],    // routine arithmetic with successor or zero
    [715,[755,774]],                    // produce two or three explicit quotients
    [772,[770]],                        // nearby Prime(4) exercise, distinct from the Prime(7) prize
    [1004,[1058,1059]],                 // basic constructor; native single-step teaching scale
    [1042,[1060,1062,1063,1064]],       // small induction or an application of the preceding lemma
    [1046,[1067,1068,1069,1070,1071,1072]], // dependent elimination before the 5 mg equivalence
    [826,[907]],                        // eliminate True in a single branch
    [878,[808]],                        // reflexivity, before using general transport
    [1216,[1228,1230,1235,1237,1240]],  // integer recursion and cancellation, near the addition hint
    [1042,[1082,1083,1089]],            // a root or a leaf, before comparing whole W-types
    [1178,[1161,1162,1163,1417,1471]],  // evaluate an identity map or a defining computation rule
].flatMap(([reference,lines])=>lines.map(line=>[line,reference])));
const tollAt=new Map(nativeTolls.map(g=>[g.sourceLine,g.cost]));
const award=line=>(nativeRewards.get(line)||[]).reduce((v,r)=>v+r.amount,0);
const short=new Set([38,40,51,57,84,86,141,143,157,159,177,179,183,185,326,342,373,374,363,431,486,504,509,511,515,557,564,565,
 707,709,710,711,713,717,718,729,732,772,803,805,821,822,823,828,829,838,862,867,872,875,878,910,925,926,934,947,948,1039,1046,
 1132,1224,1266,1417,1471,1495,1517,1570,1590,1592,572,573,724,729,732,737,739,808,907,1020,1021,1022,1023,1030,1034,1035,1058,
 1082,1083,1089,1113,1161,1162,1163,1219,1220,1587,1588]);
const construction=new Set([82,117,122,125,137,139,169,173,189,208,287,290,344,356,385,403,418,435,443,460,463,519,522,549,555,559,
 566,567,575,579,581,594,596,649,653,663,668,671,674,715,721,722,733,753,763,770,774,775,777,779,790,794,929,941,989,990,
 1038,1042,1044,1075,1077,1097,1100,1103,1106,1147,1152,1178,1181,1184,1228,1229,1230,1235,1237,1282,1284,1286,1300,1308,1346,1354,
 1383,1388,1414,1425,1438,1450,1453,1456,1459,1498,1523,1524,1533,1536,1544,1549,1554,1563,1569,1572,1574,1578,1580,1610,1614,1666,1680,1686]);
// The direct native hints taught the same construction. Detours which merely
// led to the exercise do not determine its teaching price.
const direct=new Map([[609,634],[849,848],[1410,1406]]);
export const priorHintGates=new Map([[443,411],[460,458],[609,634],[849,848],[1410,1406]]);
// Relative weights split one exercise's quote. The last stop takes the remainder.
const parts=new Map([
    [576,[[32,'从两个类相等读出什么等式',[0]],[68,'怎样用这两条等式比较和的代表元',[1]]]],
    [646,[[28,'归纳时固定谁，零的情形怎样证',[0],'两种“小于”怎样开始比较'],[72,'怎样把后继那一步的两个方向接起来',[1,2,3],'把两个方向的证明补全']]],
    [780,[[1,'公倍数加一以后，还缺哪一步',[2],'怎样找到合适的候选数'],[2,'怎样把素因子的存在写成归纳命题',[0],'怎样证明所需的素数存在'],[3,'合数分支如何找到更小的数，并把商带回来',[1],'怎样补全存在性证明中最难的一支']]],
    [1280,[[28,'解码函数的类型和基点分支',[0]],[72,'沿圆周走一圈，输入和输出各怎样变',[1,2]]]],
    [1551,[[30,'怎样给一对自然数编号',[0]],[70,'怎样解码，以及怎样证明往返',[1,2]]]],
    [1582,[[30,'先用三个位置找出递归要保留的数据',[0],'从一个小排列看怎样编号'],[70,'怎样限制排列、恢复原排列并核对互逆',[1,2],'验证编号与排列一一对应']]],
]);
export function workedHintLevels(hint){
    const spec=parts.get(hint.line);
    if(!spec)return [hint];
    const weightTotal=spec.reduce((sum,[weight])=>sum+weight,0);
    let remaining=hint.cost;
    return spec.map(([weight,title,indices,preview],i)=>{
        const cost=i===spec.length-1?remaining:round(hint.cost*weight/weightTotal);
        remaining-=cost;
        return {cost,title,preview,part:true,paragraphs:indices.map(index=>hint.paragraphs[index])};
    });
}
const sketches=new Set([1348,1350,1356,1359,...[...sectionAt.keys()].filter(line=>line>=2782)]);
const round=value=>{
    const unit=value>=1e6?100000:value>=100000?5000:value>=10000?500:value>=1000?50:value>=100?10:value>=20?5:1;
    return Math.max(1,Math.round(value/unit)*unit);
};
// These prizes are exceptional even within the same chapter. They still set
// the price; the fraction reflects what the hint supplies and earlier income.
const prizeExceptions=new Map([
    [2855,0.025], // 10 g 的奖金要等两向表示都完成后才能领取
    [2788,0.10],[2802,0.08],[2808,0.12],[2814,0.20],[2836,0.15],[2849,0.025],[2850,0.08],[2853,0.08],
    [2785,0.1],[2787,0.08],[2790,0.05],[2791,0.15],[2800,0.06],[2816,0.04],[2838,0.04],[2852,0.04],
    [344,0.20],   // early optional 3 mg prize in a chapter paying mostly µg
    [775,0.40],   // first large number-theory prize, before the prime theorem
    [780,0.12],   // 999 mg; the preceding common-multiple proof earns 123.456 mg
    [1719,0.05],  // 1.1 g for matching two singletons; comparison of orders earns 30 mg
    [649,0.10],   // 1.5 g; the singleton matching exercise already pays 1.1 g
    [653,0.10],   // 12.3456789 g; the preceding bijection pays 1.5 g
    [657,0.02],   // 420 g; the diagonal argument alone pays over 12 g
    [1356,0.01],[1359,0.01], // Hopf exercises sell partial lemmas and a sketch
]);
// Worked examples without a personal reward use an identifiable nearby
// payout or the original teaching/notation fee appropriate to their content.
const workedComparisons=new Map([
    [328,301],[359,356],[392,385],[470,455],[530,534],[532,534],[576,575],
    [578,575],[720,712],[857,867],[1061,1046],[1112,867],[1121,1125],
    [1150,1125],[1344,1308],[1480,1473],[1561,1570],[1642,1644],
]);
function quote(line,worked=false){
    const own=award(line);
    const section=sectionAt.get(line);
    const reference=own?line:(worked&&workedComparisons.get(line))||localComparisons.get(line)||comparison[section];
    const payout=award(reference),base=payout||tollAt.get(reference);
    if(!(base>0))throw Error('缺少原图定价参照：'+line);
    const share=prizeExceptions.get(line)??(sketches.has(line)||line===1305?0.25:
        worked?0.85:short.has(line)?0.50:construction.has(line)?0.80:0.65);
    return {cost:round(base*share),reference,basis:payout?'reward':'toll',share};
}
export function priceWorkedHint(hint){
    return {...hint,...quote(hint.line,true)};
}
const cache=new Map();
export function lessonHint(q){
    const line=q?.sourceLine,section=sectionAt.get(line);
    if(!section||line===37||line===811||explorationFor(q))return [];
    if(cache.has(line))return cache.get(line);
    const directLine=direct.get(line);
    const price=directLine?{cost:tollAt.get(directLine),reference:directLine,basis:'toll'}:quote(line);
    const brief=short.has(line),sketch=sketches.has(line),method=construction.has(line);
    const title=sketch?'证明思路与关键引理':brief?'这一步的代入和结果':method?'关键构造和分步推导':'本题的分步解法';
    const result=[{line,...price,title,local:true,nativeHint:directLine}];
    cache.set(line,result);return result;
}

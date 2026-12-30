// Each entry pairs a concept with the exercise that first needs it. Names
// and statement numbers are independent of these internal placement anchors.
// Zero means the closing explanation, after the last exercise of the section.
const placements = {
  'pro-first':[51,51,37],
  'logic-macro':[45,86,208,219],
  'logic-neg':[84,260,287],
  'logic-connect':[157,137],
  'logic-meta':[210,221,301],
  'logic-rewrite':[682,684],
  'first-scope':[326,326,335],
  'first-sub':[363,359,353],
  'first-quant':[431,397,420,390,435,470],
  'first-eq':[385,393],
  'sets-ext':[486,460,461],
  'sets-build':[511,663,666,551,0],
  'sets-pairs':[1719,555,557,564],
  'sets-omega':[1711,618,668],
  'sets-infinite':[649,653,657,657],
  'sets-experiment':[794,794],
  'arith-rec':[707,710,717],
  'arith-ind':[728,729,722],
  'arith-order':[739,749,755],
  'arith-prime':[772,774,779],
  'arith-experiment':[790,790],
  'sets-int':[572,576,581],
  'arith-signed':[763,763],
  'arith-fractions':[2787,2790,2791],
  'arith-cuts':[2816,2819,2836],
  'arith-limits':[2849,2852,2852,2855],
  'tt-values':[803,811],
  'tt-functions':[821,838],
  'tt-equality':[862,872,875],
  'tt-connectives':[910,925,947],
  'tt-elimination':[997,968,977,985],
  'tt-nat':[1020,1038],
  'tt-even':[1059],
  'tt-algebra':[1668,1678],
  'tt-int':[1118,1219],
  'tt-list':[1588,1592,1628,1630],
  'tt-tree':[1083,0],
  'tt-transport':[1136,1203],
  'tt-equivalence':[1161,1163],
  'tt-levels':[1429,1440,1435],
  'tt-univalence':[1453,1467,1121,1544],
  'tt-circle':[1145,1471,1152],
  'tt-winding':[1278,1280,1286],
  'tt-trunc':[1370,1364,1381],
  'tt-interval':[1153,1290],
  'tt-higher':[1314,1462,1341,1344],
  'tt-finite':[1569,1576,1570,1578,1582],
  'tt-infinite':[1547,1554]
};
const readingPlacements={
  'sets-ext':[460], 'sets-pairs':[564], 'sets-int':[572,0],
  'tt-transport':[1638], 'tt-equivalence':[1163], 'tt-levels':[1533,1440],
  'tt-circle':[1417,1524], 'tt-winding':[1271,1282], 'tt-trunc':[1375],
  'tt-interval':[1392], 'tt-higher':[1356], 'tt-finite':[1582], 'tt-infinite':[1558]
};
// A diagram can depend on a construction made halfway through a section.
const figurePlacements={
  'pro-first':37, 'logic-macro':86, 'logic-neg':84, 'logic-connect':137, 'logic-meta':210, 'logic-rewrite':682,
  'first-scope':326, 'first-sub':353, 'first-quant':435, 'first-eq':392,
  'sets-ext':461, 'sets-build':663, 'sets-pairs':564, 'sets-omega':668, 'sets-infinite':653, 'sets-experiment':794,
  'arith-rec':710, 'arith-ind':728, 'arith-order':739, 'arith-prime':772, 'arith-experiment':790,
  'sets-int':572, 'arith-signed':763, 'arith-fractions':2787, 'arith-cuts':2816, 'arith-limits':2849,
  'tt-values':810, 'tt-functions':821, 'tt-equality':862, 'tt-connectives':918, 'tt-elimination':1008,
  'tt-nat':1020, 'tt-even':1060, 'tt-algebra':1668, 'tt-int':1118, 'tt-list':1598, 'tt-tree':1089,
  'tt-transport':1136, 'tt-equivalence':1161, 'tt-levels':1429, 'tt-univalence':1121,
  'tt-circle':1425, 'tt-winding':1278, 'tt-trunc':1517, 'tt-interval':1153,
  'tt-higher':1314, 'tt-finite':1570, 'tt-infinite':1554
};
export function lessonFlow(section,readings){
  const flow=new Map();
  function place(items,anchors,kind){
    // A section can declare the placement beside each explanation.
    anchors??=items.map(item=>item.before);
    if(items.length!==anchors.length)throw Error('请核对讲解位置 '+section.title);
    for(const [i,item] of items.entries()){
      const line=anchors[i];
      if(!Number.isInteger(line))throw Error('缺少讲解位置 '+section.title);
      if(!flow.has(line))flow.set(line,[]);
      flow.get(line).push({kind,item});
    }
  }
  place((section.blocks||[]).filter(b=>!b.exercise),placements[section.id],'concept');
  for(const group of section.groups??[])if(group.blocks?.length)place(group.blocks,null,'concept');
  place(readings.filter(r=>r.section===section.id&&!r.exercise),readingPlacements[section.id],'reading');
  if(section.visual){
    const anchor=section.figureBefore??figurePlacements[section.id];
    // A worked example can have its own diagram before the next definition,
    // even when both explanations lead to the very same exercise.
    const entries=flow.get(anchor)??[];
    const example=entries.findIndex(e=>e.kind==='concept'&&e.item.illustrated);
    if(example<0)place([section.visual],[anchor],'figure');
    else entries.splice(example+1,0,{kind:'figure',item:section.visual});
  }
  return flow;
}

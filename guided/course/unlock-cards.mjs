import {sectionForLine} from '../content/curriculum.mjs';
import {formalUnlockCards} from '../content/formal-unlock-cards.mjs';
import {typeUnlockCards} from '../content/type-unlock-cards.mjs';
import {visibleTools,proofSources} from './proof-unlocks.mjs';
import {packById} from './pack-access.mjs';
import {allTolls} from './economy.mjs';

const copy={...typeUnlockCards,...formalUnlockCards,
  ttinveq:['倒转路径','有一条从 x 到 y 的路径，可以沿它反向从 y 回到 x。'],
  ttI:['区间','区间有两个端点和连接它们的路径。给出区间上的函数，可以比较两端的函数值。'],
  macro:['录制推理宏','把验证过的推理录成一条规则，以后可以换用别的公式。'],
  neg:['否定公理','有了 a3，就能从两个否定式之间的蕴含倒推原来的蕴含。'],
  dE:['存在量词','要说有一个对象满足条件，也可以说并非所有对象都不满足它。'],
  sysrule:['检查变量条件','查看替换对自由变量的限制。'],
  a7:['等号自反性','任意项都与自身相等。'],
  a8:['等号替换','相等的两项可以在性质中互换，代入时仍须检查变量约束。'],
  'd{..}':['无序对','把两个对象收在同一个集合里，交换次序得到同一个集合。'],
  'd{.}':['单元素集','把无序对中的两项都取成 a，集合里就只有 a。'],
  dQop1:['有理数加减法','通分以后，分母不变，分子相加或相减。'],
  'dQ<=':['有理数次序','分母同为正数时，通分后可以直接比较分子。'],
  dR:['用分割表示实数','用分界点左边的有理数刻画一个实数。'],
  'dR<=':['实数次序','比较两个下集的包含关系，就能判断实数的大小。'],
  dQ2R:['有理数嵌入实数','用严格小于 q 的所有有理数组成的下集表示 q。'],
  dRn:['实数常量','可以用 0r、1r 表示实数零和一。'],
  'ttdestruct ttsimpl':['分类与化简','对归纳数据分类，或把目标和假设中的表达式展开计算。'],
  ttsuccZ:['整数后继','沿整数轴向右走一步。例如，负一的后继是零。'],
  ttpredZ:['整数前驱','沿整数轴向左走一步。例如，零的前驱是负一。'],
  ttList:['列表','列表要么是空表，要么由一个元素和余下的列表组成。'],
  ttisSet:['集合性','固定两个端点后，任意两条路径都相等。'],
  ttTrunc:['命题截断','只保留一个类型是否有元素的信息。']
};
const forSale=id=>allTolls.filter(t=>t.grants.includes(id));
export const proofCards=[];
export const cardsByLine=new Map();
export const cardForTool=new Map();
// When a condition requires just one member of a combined grant, use
// that member's name, not the title of the whole bundle.
const memberTitles={aExt:'外延公理',peano:'自然数公理',ttZ:'整数类型 Z'};
export const individualTitle=id=>memberTitles[id]??copy[id]?.[0];

function note(ids,lines,gates,route){
  const [title,purpose]=ids.length?copy[ids.join(' ')]:[gates[0].title,gates[0].description];
  // ind_S1 and apd_loop are already in S1. The extra requirement
  // gates the exercise, not a second copy of those constants.
  const exercise=ids.includes('ttindS1')?1471:undefined;
  const card={ids,lines,gates,route,title,purpose,exercise};
  for(const id of ids)cardForTool.set(id,card);
  return card;
}
// A proof and a construction can live in separate catalogues but grant
// their tools together. Compare every route, including the paid alternatives.
// The original sources remain separate for validation and save compatibility.
const groups=new Map();
for(const id of new Set(visibleTools(proofSources.flatMap(r=>r.tools)))){
  if(packById.has(id))continue;
  const gates=forSale(id),routes=proofSources.filter(r=>r.tools.includes(id));
  const signature=JSON.stringify([gates.map(g=>g.id),routes.map(r=>[
    r.requirements??r.lines.map(n=>({lines:[n]})),r.rewardGroup?.sourceLine
  ])]);
  if(!groups.has(signature))groups.set(signature,{ids:[],gates,routes});
  groups.get(signature).ids.push(id);
}
for(const {ids,gates,routes} of groups.values()){
  const lines=[...new Set(routes.flatMap(r=>r.lines))];
  proofCards.push(note(ids,lines,gates,routes[0]));
}
function place(line,card){
  if(!cardsByLine.has(line))cardsByLine.set(line,[]);
  cardsByLine.get(line).push(card);
}
for(const card of proofCards){
  card.any=card.lines.length>1&&card.route.lines.length===1;
  for(const line of card.lines)place(line,card);
}
for(const gate of allTolls){
  if(gate.hint)continue;
  const ids=visibleTools(gate.grants);
  // Proof cards already include their purchase alternatives. Packs have
  // their own previews. All other offers need a place in the book too.
  if(ids.some(id=>packById.has(id)||cardForTool.has(id)))continue;
  const card=note(ids,[],[gate],null);
  if(gate.lines.length){
    // A tool may first appear outside its entrance, e.g. E! in first-order
    // logic before the set theory exercises. Pure fees stay at the entrance.
    card.entrance=gate;
    place(ids.length&&gate.near?.length?gate.near[0]:gate.lines[0],card);
    continue;
  }
  // A tool can be the entire prerequisite. Prefer the proof that gives
  // it. Otherwise use the first nearby example, never as a new condition.
  const anchor=gate.after?.at(-1)??cardForTool.get(gate.requires)?.lines[0]??gate.near?.[0];
  const exits=new Set([anchor,...(gate.approaches||[]).map(path=>path.at(-1))]);
  for(const line of exits){
    if(!sectionForLine.has(line))throw Error('缺少正文解锁位置 '+gate.title);
    place(line,card);
  }
}

// Each cross-section card has one place in the reading order. A line
// points to the lesson that introduces the material. Other contributing
// exercises still expose the full conditions in their statement and search.
const introducedAt={
  '.prop':208, mct:208, mcpt:153, mifft:687,
  '.1st':385, aPair:403, met:403, 'ifft-EU':470,
  'kit+*':722, natop:761,
  ttAleph:1058, ttList:1669, ttpow:1672, ttmulZ:1242,
  tteqv:1154, tteqprop1:1155, ttacticFnext:1187, ttpseudoeqv:1189,
  ttfnext:1163, ttua:1423, ttisProp:1429, ttI:1150,
  'ttloop^':1257, ttTrunc:1515
};
export function inCardSection(card,section){
  const line=introducedAt[card.id??card.ids[0]];
  return line==null||sectionForLine.get(line)===section;
}

// A purchase can include additional tools. Reuse a card title only for
// the very same contents. Keep the original offer title as a search alias.
export function gateTitle(gate){
  const ids=visibleTools(gate.grants);
  const card=cardForTool.get(ids[0]);
  return card&&card.ids.length===ids.length&&ids.every(id=>card.ids.includes(id))?card.title:gate.title;
}

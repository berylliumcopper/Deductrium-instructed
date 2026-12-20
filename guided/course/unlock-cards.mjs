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
const proofCards=new Map();
export const cardsByLine=new Map();
export const cardForTool=new Map();

function note(ids,lines,gates,route){
  const [title,purpose]=copy[ids.join(' ')];
  const card={ids,lines,gates,route,title,purpose};
  for(const id of ids)cardForTool.set(id,card);
  return card;
}
// A single proof can introduce several operations. Keep them together only
// when they have the same proof and purchase conditions.
for(const route of proofSources){
  const groups=new Map();
  for(const id of visibleTools(route.tools)){
    if(packById.has(id))continue;
    const signature=JSON.stringify([forSale(id).map(t=>t.id),proofSources.filter(r=>r.tools.includes(id)).map(r=>r.lines)]);
    if(!groups.has(signature))groups.set(signature,[]);
    groups.get(signature).push(id);
  }
  for(const ids of groups.values()){
    const key=ids.join(' ');
    let card=proofCards.get(key);
    if(!card){
      card=note(ids,[],forSale(ids[0]),route);
      proofCards.set(key,card);
    }
    for(const line of route.lines)if(!card.lines.includes(line))card.lines.push(line);
  }
}
function place(line,card){
  if(!cardsByLine.has(line))cardsByLine.set(line,[]);
  cardsByLine.get(line).push(card);
}
for(const card of proofCards.values()){
  card.any=card.lines.length>1&&card.route.lines.length===1;
  for(const line of card.lines)place(line,card);
}
for(const gate of allTolls){
  if(!gate.after?.length||gate.lines.length||gate.hint||gate.shortcut)continue;
  const ids=visibleTools(gate.grants);
  if(!ids.length||ids.some(id=>packById.has(id)||cardForTool.has(id)))continue;
  // Either branch can finish last. Share one card so the page can deduplicate it.
  const card=note(ids,[],[gate],null);
  const exits=new Set([gate.after.at(-1),...(gate.approaches||[]).map(path=>path.at(-1))]);
  for(const line of exits)place(line,card);
}

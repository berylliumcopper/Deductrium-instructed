import {formalUnlockCards} from '../content/formal-unlock-cards.mjs';
import {typeUnlockCards} from '../content/type-unlock-cards.mjs';
import {visibleTools,proofSources} from './proof-unlocks.mjs';
import {packById} from './pack-access.mjs';
import {allTolls} from './economy.mjs';

const copy={...typeUnlockCards,...formalUnlockCards};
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
  // Paid-only unlocks appear next to the exercise that completes eligibility.
  place(gate.after.at(-1),note(ids,[],[gate],null));
}

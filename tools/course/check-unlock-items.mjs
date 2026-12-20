import assert from 'node:assert/strict';
import {unlockItems} from '../../guided/content/unlock-items.mjs';
import {allTolls} from '../../guided/course/economy.mjs';
import {visibleTools,proofSources} from '../../guided/course/proof-unlocks.mjs';
import {packById} from '../../guided/course/pack-access.mjs';
import {Unlocks} from '../../guided/engine/unlocks.js';
import {numberMacros} from '../../guided/engine/number-macros.js';
import {initTypeSystem} from '../../guided/engine/tt/initial.js';

// Run the real reward dispatch with empty shelves. Compare public terms,
// not the switch keys or the names of the saved permission flags.
const types=initTypeSystem();
const ids=new Set(visibleTools([...proofSources,...allTolls].flatMap(r=>r.tools||r.grants||[])));
const names=id=>unlockItems([id]);
const emptyButton={classList:{remove(){}}};
globalThis.document={getElementById:()=>emptyButton};
for(const id of ids){
  const rules=[],metarules=[],groups=new Set(),tactics=new Set();
  const unlock=new Unlocks();
  unlock.rewards=[id];
  unlock.fsGui={
    formalSystem:{fastmetarules:''},deductions:rules,metarules,
    addToDeductions(name){rules.push(name)},
    updateMetaRuleList(){},updateSysFnList(){},onchangeOmitNF(){}
  };
  unlock.ttGui={unlock:name=>groups.add(name),unlockedTactics:tactics,updateAfterUnlock(){}};
  const pack=packById.get(id);
  if(pack)rules.push(...Object.values(pack.requires||{}));
  const before=rules.length;
  unlock.grant(id);
  if(pack){
    assert.deepEqual(new Set(rules.slice(before)),new Set(pack.rules),pack.title);
    assert.equal(rules.length-before,pack.rules.length,pack.title);
    continue;
  }
  const shown=names(id);
  if(id==='ttlazy'){
    assert.deepEqual(shown,[]);
    assert.equal(unlock.ttGui.enablecopygate,true);
  }else assert(shown.length,'缺少解锁内容 '+id);
  assert.doesNotMatch(shown.join(' '),/\btt[a-z]+\b|\b(?:andor|sysrule|copygateD|natop|dZop)\b/);
  if(id==='dZop'){
    assert.equal(rules.length,numberMacros.length);
    assert(shown.includes(rules.length+' 条引理'));
  }else if(id==='peano'){
    assert.deepEqual(shown,['apn1 至 apn5','d1 至 d10']);
    assert.equal(rules.length,15);
  }else for(const rule of rules)assert(shown.includes(rule),id+' 缺少 '+rule);
  for(const name of metarules)assert(shown.includes('m'+name),id+' 缺少 m'+name);
  for(const name of tactics)assert(shown.some(item=>item.split('（')[0]===name),id+' 缺少 '+name);
  for(const {id:group,ast} of types){
    if(!groups.has(group)||![':',':='].includes(ast.type)||ast.nodes[0].type!=='var')continue;
    const name=ast.nodes[0].name;
    if(!name.startsWith('@'))assert(shown.includes(name),id+' 缺少 '+name);
  }
}
delete globalThis.document;
// The engine lists these under S1. A later lesson uses the same names
// when it opens the corresponding exercises in the course.
assert(names('ttindS1').every(n=>names('ttS1').includes(n)));
assert.deepEqual(unlockItems(['dR']),['ddkCut','dR']);
assert.deepEqual(unlockItems(['dR','dR<=']),['ddkCut','dR','dR<=']);
console.log('已核对 '+ids.size+' 项解锁内容，包括 '+packById.size+' 个定理包。');

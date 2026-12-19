import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {planGuideRoute} from '../../guided/solutions/proof-route.mjs';
import {revisits} from '../../guided/course/revisits.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary,newBook,chapters,chapterIntros} from '../../guided/course/library.mjs';
import {groupSpecs,purposes} from '../../guided/content/curriculum.mjs';
import {reflectionQuestions} from '../../guided/content/questions/reflection-questions.mjs';
import {questionStatement} from '../../guided/content/statements/statements.mjs';
import {ASTParser as FormalParser} from '../../guided/engine/fs/astparser.js';
import {ASTParser as TypeParser} from '../../guided/engine/tt/astparser.js';
import {lessonFlow} from '../../guided/course/lesson-flow.mjs';
import {cardsByLine,cardForTool} from '../../guided/course/unlock-cards.mjs';
import {proofSources,visibleTools} from '../../guided/course/proof-unlocks.mjs';
import {packById} from '../../guided/course/pack-access.mjs';
import {courseReadings} from '../../guided/course/readings.mjs';
import {metatheorems} from '../../guided/content/logic/metatheorems.mjs';
import {explorationFor} from '../../guided/content/explorations.mjs';
import {typeConstructions} from '../../guided/content/types/type-constructions.mjs';
import {proofUnlocks,requiredProofTools,unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {allTolls,gateReady,shortcuts} from '../../guided/course/economy.mjs';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {Polygon} from '../../original/deductrium-20261212/deductrium-main/js/hy/tiling.js';
import {initMap,blockMap} from '../../original/deductrium-20261212/deductrium-main/js/hy/maploader.js';
const qs=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
const certificates=Object.assign({},...await Promise.all(['milestones','tt-proofs'].map(async name=>
  JSON.parse(await readFile(new URL('../../guided/data/'+name+'.json',import.meta.url),'utf8')))));
const load=async name=>JSON.parse(await readFile(new URL('../../guided/'+name+'.json',import.meta.url),'utf8'));
const [classic,partials,rewards,...types]=await Promise.all([
  'content/classic-walkthroughs','solutions/types/type-partials','data/rewards',...typeSolutionFiles.map(n=>'solutions/types/'+n)
].map(load));
const solutions=Object.assign({},classic,...types);
const sections=[...fs,...tt],library=buildLibrary(qs,sections,fsLesson,ttLesson);
assert.deepEqual(chapters.map(c=>c.label),['序章','第一章','第二章','第三章','第四章','第五章','第六章','第七章','第八章','第九章']);
for(const {id} of chapters)assert(chapterIntros[id]?.every(Boolean)&&library.byChapter.get(id).length,'empty chapter '+id);
assert.deepEqual(chapters.flatMap(c=>library.byChapter.get(c.id)),sections,'book and index section order');
assert.deepEqual(library.byChapter.get('arithmetic').map(s=>s.id),
  ['arith-rec','arith-ind','arith-order','arith-prime','arith-experiment']);
assert.deepEqual(library.byChapter.get('numbers').map(s=>s.id),
  ['sets-int','arith-signed','arith-fractions','arith-cuts','arith-limits']);
const priority=library.routeSections.map(s=>s.id);
assert.deepEqual(new Set(priority),new Set(sections.map(s=>s.id)));
assert.deepEqual(priority,sections.map(s=>s.id),'阅读顺序与攻略路线一致');
assert.deepEqual(Object.keys(groupSpecs).sort(),sections.map(s=>s.id).sort());
assert.deepEqual(new Set(metatheorems.map(c=>c.id)),new Set(Object.keys(initFormalSystem(true).fs.metaRules)));
assert.deepEqual(Object.fromEntries(['p','d','t','t:='].map(k=>[k,qs.filter(q=>q.kind===k).length])),{p:183,d:75,t:319,'t:=':17});
assert.equal(library.byId.size,594);assert.equal(library.sectionMap.size,sections.length);
assert.deepEqual(new Set(Object.keys(reflectionQuestions).map(Number)),new Set(qs.map(q=>q.sourceLine)));
const formalParser=new FormalParser(),typeParser=new TypeParser();
for(const q of qs){
  const displayed=questionStatement(q);
  if(q.kind==='t:='){
    const wording=text=>text.replace(/[\s，。]/g,'');
    assert.equal(wording(displayed),wording(q.statement),'定义或计算条件被改动 '+q.sourceLine);
  }else if(displayed!==q.target){
    const parser=q.kind==='t'?typeParser:formalParser;
    assert.deepEqual(parser.parse(displayed.replaceAll('\n',' ')),parser.parse(q.target),'题面分行改变了公式 '+q.sourceLine);
  }
  const prompt=reflectionQuestions[q.sourceLine];
  assert(prompt.trim().endsWith('？'),'missing opening question '+q.sourceLine);
  assert(!library.byId.get(q.id).steps.some(step=>prompt===step.detail),'opening question repeats the worked answer '+q.sourceLine);
}
const statementAt=line=>questionStatement(qs.find(q=>q.sourceLine===line));
assert.equal(statementAt(1438).split('\n').length,1,'code_nat 的一句要求应自然换行');
assert.deepEqual(statementAt(1596).split('\n').slice(1),[
  '若列表非空则输出最后一个放入的值 some x','若列表为 nil 则输出 none','如 lastList Bool (cons 1b (cons 0b nil)) === some 1b'
]);
assert.equal(statementAt(576).split('\n').at(-1),'⊢Z((x1a+y1a,x2a+y2a))=Z((x1b+y1b,x2b+y2b))');
for(const reading of courseReadings){
  assert(library.sectionMap.has(reading.section)&&reading.paragraphs.length);
  if(reading.exercise)assert(library.bySection.get(reading.section).some(q=>q.sourceLine===reading.exercise),'misplaced reading: '+reading.title);
}
const wellOrderReadings=courseReadings.filter(r=>r.exercise===657);
assert.equal(wellOrderReadings.length,4);
for(const {title,paragraphs} of wellOrderReadings){
  for(const text of [title,...paragraphs])assert.doesNotMatch(text,/\?{3,}|\uFFFD/,'良序讲义出现损坏的文字');
}
const itemAt=line=>[...library.byId.values()].find(q=>q.sourceLine===line);
assert.deepEqual(library.namedInputs.get(itemAt(1044).id).map(q=>q.name),[':=ftr']);
assert.deepEqual(library.namedInputs.get(itemAt(1572).id).map(q=>q.name),[':=Fin']);
assert(library.usesOfDefinition.get(itemAt(1569).id).includes(itemAt(1572)));
const counterexamplesAndBlockedGates=[337,338,353,360,807,809,810,1085,1144,1375,1379,1467,1469,1512,1522,1562,2782];
assert.deepEqual([...library.byId.values()].filter(q=>q.challenge).map(q=>q.sourceLine).sort((a,b)=>a-b),counterexamplesAndBlockedGates);
// Proven later, long proofs and correctly scoped wrong-axiom experiments are ordinary exercises.
for(const line of [344,356,657,780,790,794,1410])assert.equal(explorationFor({sourceLine:line}),null);
// A reward can be reached from gates declared hundreds of lines later.
// Check physical adjacency in the original map, not just nearby lines of code.
const polygon=new Polygon(6,4);initMap(polygon);
const byHash=new Map(qs.map(q=>[q.hash,q]));
const warnedGates=new Set();
for(const [hash,tile] of blockMap){
  if(tile.text!=='你永远别想拿到这个奖励！')continue;
  for(let side=0;side<6;side++){
    const [neighbor]=polygon.getNeighborAndDir(hash.split(',').map(Number),side,true);
    const q=byHash.get(neighbor.join(','));
    if(q){warnedGates.add(q.sourceLine);assert(explorationFor(q),'unmarked unreachable reward at '+q.sourceLine)}
  }
}
assert.deepEqual([...warnedGates].sort((a,b)=>a-b),[337,338,353,360,1467,1469,1512,1522]);
const first=newBook(),completed=newBook();
assert(library.isOpen(library.sectionMap.get('pro-first'),first));
assert(!library.isOpen(library.sectionMap.get('logic-macro'),first));
first.passed.push('aa');assert(library.isOpen(library.sectionMap.get('logic-macro'),first));
const sourceLines=new Set([...library.byId.values()].map(q=>q.sourceLine));
for(const [line,cards] of cardsByLine){
  assert(sourceLines.has(line),'missing unlock source '+line);
  assert.equal(cards.length,new Set(cards).size,'duplicate card '+line);
  for(const card of cards){
    assert(card.title?.trim()&&card.purpose?.trim(),'missing card copy '+line);
    assert(!/(?:第\s*\d+\s*题|book\d+L|\btt[a-z]+\b|钥匙)/.test(card.title+card.purpose),'internal name in '+card.title);
    assert(card.lines.includes(line)||card.gates.some(g=>g.after.includes(line)),'misplaced card '+line);
  }
}
for(const route of proofSources)for(const id of visibleTools(route.tools)){
  if(packById.has(id))continue;
  const card=cardForTool.get(id);
  assert(card&&route.lines.every(n=>cardsByLine.get(n)?.includes(card)),'missing unlock card '+id);
}
// The renderer inserts a lesson *before* its exercise. Check examples before
// granting that exercise's tools, including the student-defined functions.
const introduced=new Set();
const prior=new Set();
const namedDefinitions=new Map([...library.byId.values()]
  .filter(q=>q.kind==='t:=').map(q=>[q.name.slice(2),q.sourceLine]));
function checkExample(section,entry){
  if(!entry.example)return;
  const where=section.title+' / '+(entry.title||entry.name);
  if(!section.id.startsWith('tt-')){
    // Conventional notation in a goal is fine. These are workbench-specific
    // invocations, including projection and numerical construction examples.
    const calls={'Pr1':'d()pr','Pr2':'d()pr','Pow':'dPow','Union':'dU','Cauchy':'dCauchy',
      'Cauchy2R':'dCauchy2R','Rising':'dCauchy2R','Q2R':'dQ2R','Q':'dQ','Z':'dfZ'};
    for(const [,symbol] of entry.example.matchAll(/\b([A-Za-z][A-Za-z0-9]*)\(/g)){
      if((symbol==='Q'||symbol==='Z')&&section.chapter!=='numbers')continue;
      if(Object.hasOwn(calls,symbol))assert(introduced.has(calls[symbol]),where+' uses '+symbol+' too early');
    }
    return;
  }
  for(const target of entry.example.split(/\n|，|　+/).map(s=>s.trim()).filter(Boolean)){
    const needed=new Set(requiredProofTools({kind:'t',target}));
    if(target.includes('->'))needed.add('ttsimplFn');
    for(const tool of needed){
      if(introduced.has(tool))continue;
      // The S¹ recursion workshop presents both routes. The purchase becomes
      // available before the example, the free alternative can be taken later.
      const paid=allTolls.some(g=>g.grants.includes(tool)&&g.after?.length&&
        gateReady(g,prior,id=>introduced.has(id))&&(!g.requires||introduced.has(g.requires)));
      assert(paid,where+' uses '+tool+' too early: '+target);
    }
    for(const word of target.match(/[A-Za-z][A-Za-z0-9_]*/g)||[]){
      const source=namedDefinitions.get(word);
      if(source)assert(prior.has(source),where+' calls '+word+' before its definition');
    }
  }
}
// Unlock routes and prices are rendered from the economy on the cards. Avoid
// embedding a second, soon out-of-date copy in the public reading sequence.
function checkLessonText(label,passages){
  const text=passages.flat(Infinity).filter(Boolean).join('\n');
  assert.doesNotMatch(text,/(?:[0-9]\s*(?:[µμmkn]?g)\b|推理素|解锁条件|购买|支付|付费|开通|任选一题通过|全部通过后|通过[“「].{1,45}[”」](?:后|即可|取得|开放))/,label+' repeats acquisition details');
}
for(const [id,intro] of Object.entries(chapterIntros))checkLessonText(id,intro);
const seen=new Set();
for(const s of sections){
  assert(chapters.some(c=>c.id===s.chapter),s.id);
  assert(s.lead?.length&&s.blocks?.length&&s.tools?.length,'missing text: '+s.id);
  const gate=library.gates.get(s.id),items=library.bySection.get(s.id);
  assert(items.length,'empty section: '+s.id);
  const groups=groupSpecs[s.id];
  const flow=lessonFlow(s,courseReadings);
  checkLessonText(s.id,[
    s.lead,groups.map(g=>g.intro),groups.flatMap(g=>g.lines.map(n=>purposes[n])),
    [...flow.values()].flat().map(({item})=>[item.title,item.text,item.example,item.paragraphs]),
    s.tools.map(t=>[t.text,t.example])
  ]);
  const lines=[...groups.flatMap(g=>g.lines),0];
  for(const n of lines){
    for(const {item} of flow.get(n)||[])checkExample(s,item);
    if(!n)continue;
    prior.add(n);
    for(const id of unlocksAfter(items.find(q=>q.sourceLine===n),prior))introduced.add(id);
  }
  for(const tool of s.tools)checkExample(s,tool);
  const ordered=lines.flatMap(n=>flow.get(n)||[]).map(x=>x.item);
  const material=[...(s.visual?[s.visual]:[]),...s.blocks.filter(b=>!b.exercise),...courseReadings.filter(r=>r.section===s.id&&!r.exercise)];
  assert.equal(ordered.length,material.length,'missing or duplicate placement '+s.id);
  assert.deepEqual(new Set(ordered),new Set(material),'reading outside the section '+s.id);
  for(const n of flow.keys())assert(n===0||items.some(q=>q.sourceLine===n),'foreign exercise '+n);
  if(s.id==='logic-macro')assert.deepEqual([45,86,208,219].map(n=>flow.get(n)?.[0]?.item),
    s.blocks.filter(b=>!b.exercise),'introduce each macro concept at its exercise');
  if(s.id==='sets-pairs')assert(flow.get(564)?.some(x=>x.kind==='reading'),'read about projections after uniqueness');

  for(const g of groups)assert(g.title&&g.intro&&g.lines.length,'empty exercise group '+s.id);
  assert.deepEqual(groups.flatMap(g=>g.lines).sort((a,b)=>a-b),items.map(q=>q.sourceLine).sort((a,b)=>a-b),'exercise grouping '+s.id);
  if(gate){
    assert(!gate.challenge,'challenge prerequisite: '+gate.id);
    assert(certificates[gate.sourceLine]||solutions[gate.sourceLine]?.sections?.length||solutions[gate.sourceLine]?.length,'unverified milestone: '+s.id+' / '+gate.sourceLine);
  }
  for(const q of items){
    const exploration=explorationFor(q);
    assert.equal(!!exploration,q.challenge,'exploration label '+q.sourceLine);
    if(exploration)assert(exploration.basis&&exploration.prompt&&exploration.assessment&&exploration.reason,'missing exploration explanation '+q.sourceLine);
    assert(purposes[q.sourceLine]?.trim(),'missing purpose '+q.sourceLine);
    assert(!seen.has(q.id));seen.add(q.id);assert(q.title&&q.reading&&q.steps.length,'empty lesson '+q.sourceLine);
    for(const step of q.steps)assert(step.title&&step.hint&&step.detail,'empty step '+q.sourceLine);
  }
}
// Complete actual section entrance proofs, without implicitly passing representative exercises.
assert.deepEqual(new Set(library.prerequisites.keys()),new Set(sections.map(s=>s.id)));
for(const id of library.routeKeys)assert(!library.byId.get(id).challenge,'exploration blocks a section: '+id);
for(let n=0;n<sections.length;n++){
  const before=completed.passed.length;
  for(const s of sections)if(library.isOpen(s,completed)){
    for(const q of library.bySection.get(s.id)){
      if(library.routeKeys.has(q.id)&&!completed.passed.includes(q.id))completed.passed.push(q.id);
    }
  }
  if(before===completed.passed.length)break;
}
assert(sections.every(s=>library.isOpen(s,completed)),'unreachable section');
for(const line of [522,1719]){
  const q=itemAt(line);
  assert(!library.routeKeys.has(q.id)&&!proofUnlocks.some(route=>route.lines.includes(line)),'optional prize gates further work: '+line);
}
assert(!library.routeKeys.has(itemAt(1425).id));
assert(unlocksAfter(itemAt(1425),new Set([1425])).includes('ttrecS1'));
assert(!unlocksAfter(itemAt(1139),new Set([1139])).includes('ttrecS1'));
const guideShortcuts=shortcuts.filter(g=>g.guidePurchase);
assert.deepEqual(guideShortcuts.map(g=>g.sourceLine),[1472]);
for(const [section,alternative] of [['sets-ext',403],['arith-rec',403],['sets-build','aSep'],['sets-pairs','d{..}'],['arith-ind','add-mul'],['tt-equivalence','tteqv']]){
  const reader=newBook(),target=library.sectionMap.get(section);
  assert(!library.isOpen(target,reader));
  if(typeof alternative==='number')reader.passed.push(itemAt(alternative).id);
  assert(library.isOpen(target,reader,[alternative]),'并行入口 '+section);
}
for(const [line,former] of [[208,'logic-meta'],[374,'first-scope'],[1438,'tt-levels'],[1155,'tt-circle']]){
  const reader=newBook(),q=itemAt(line);
  Object.assign(reader,{section:former,question:q.id,routeRevision:2});
  library.retainPreviousAccess(reader,2);
  assert.equal(reader.section,q.section);
  assert(library.isOpen(library.sectionMap.get(q.section),reader));
  assert.deepEqual(reader.passed,[]);
}
const oldBook=newBook();
oldBook.historical.push(itemAt(1668).id);
oldBook.opened.push('tt-infinite');
library.retainPreviousAccess(oldBook,undefined);
assert(library.isOpen(library.sectionMap.get('tt-int'),oldBook),'keep a section opened by its former entrance');
assert(oldBook.opened.includes('tt-infinite'));
assert.deepEqual(oldBook.passed,[]);
const revisedBook=newBook();
revisedBook.historical.push(itemAt(1668).id);
library.retainPreviousAccess(revisedBook,revisedBook.routeRevision);
assert(!library.isOpen(library.sectionMap.get('tt-int'),revisedBook));
const olds=newBook();olds.legacyTools=['ttS1','ttindS1'];library.recover(olds);
assert(tt.some(s=>s.legacy.includes('ttS1')&&library.isOpen(s,olds)));
assert(tt.find(s=>s.id===library.resumeAfterImport(olds).section).legacy.includes('ttindS1'));
const earlier=newBook();earlier.legacyTools=['peano'];library.recover(earlier);
assert(fs.find(s=>s.id===library.resumeAfterImport(earlier).section).legacy.includes('peano'));
const integerArchive=newBook();integerArchive.legacyTools=['dZ'];library.recover(integerArchive);
assert(library.isOpen(library.sectionMap.get('sets-int'),integerArchive));
assert.equal(library.resumeAfterImport(integerArchive).section,'sets-int');
const oldIntegerBook=newBook();
oldIntegerBook.historical.push(itemAt(564).id);
library.retainPreviousAccess(oldIntegerBook,undefined);
assert(library.isOpen(library.sectionMap.get('sets-int'),oldIntegerBook));
assert(!library.isOpen(library.sectionMap.get('arith-signed'),oldIntegerBook));
for(const [id,lines] of [['sets-int',[567]],['arith-signed',[581,575]],['arith-experiment',[728]],
    ['arith-fractions',[763]],['arith-cuts',[2810]],['arith-limits',[2810]]]){
  assert.deepEqual(library.prerequisites.get(id),lines.map(line=>itemAt(line).id),id);
}
for(const id of ['arith-cuts','arith-limits']){
  const target=library.sectionMap.get(id),purchased=newBook(),proof=newBook();
  assert(!library.isOpen(target,purchased,['dQop1','dQ*']));
  assert(library.isOpen(target,purchased,['dR','dR<=']));
  assert.deepEqual(purchased.passed,[]);
  proof.passed.push(itemAt(2810).id);
  assert(library.isOpen(target,proof),'2810 opens the proof route in '+id);
  assert(!unlocksAfter(itemAt(2810),new Set([2810])).includes('dR'));
}
assert(!library.isOpen(library.sectionMap.get('sets-infinite'),integerArchive),'native integer definition opens an unrelated sibling');
assert.deepEqual(integerArchive.passed,[]);
assert.equal(olds.passed.length,0);
const definitionEntries=typeConstructions.filter(c=>c.kind==='definition');
assert.deepEqual(definitionEntries.map(c=>c.line).sort((a,b)=>a-b),qs.filter(q=>q.kind==='t:=').map(q=>q.sourceLine));
// Only designated side questions can point ahead. They never hold a section key.
const order=sections.flatMap(s=>groupSpecs[s.id].flatMap(g=>g.lines));
for(const [line,{after}] of revisits){
  assert(order.indexOf(line)<order.indexOf(after),'回访时机 '+line);
  assert(!library.routeKeys.has(itemAt(line).id)&&!itemAt(after).challenge);
}
for(const [i,line] of order.entries()){
  const q=itemAt(line);
  if(q.challenge||revisits.has(line))continue;
  for(const source of library.namedInputs.get(q.id)||[]){
    assert(!revisits.has(source.sourceLine)&&order.indexOf(source.sourceLine)<i,'late named definition '+source.name+' for '+line);
  }
  if(!q.kind.startsWith('t'))continue;
  const earlier=new Set(order.slice(0,i).filter(n=>!revisits.has(n)));
  for(const tool of requiredProofTools(q)){
    const routes=proofUnlocks.filter(r=>r.tools.includes(tool));
    if(!routes.length)continue;
    assert(routes.some(r=>r.lines.every(n=>earlier.has(n)))||guideShortcuts.some(g=>
      !g.requires&&g.grants.includes(tool)&&gateReady(g,earlier,()=>false)),'late tool '+tool+' for '+line);
  }
}
// Run the continuous guide without the optional free proof for rec_S1.
const withoutOptional=assembleSolutions(types,partials,classic);
delete withoutOptional[1425];
const route=planGuideRoute({library,catalog:qs,rewards,solutions:withoutOptional,order});
const recursivePurchase=route.steps.flatMap((step,i)=>step.purchases
  .filter(p=>p.id==='shortcut:1472').map(p=>({step,i,p})));
assert.equal(recursivePurchase.length,1);
const [{step,i,p}]=recursivePurchase;
assert(step.required.includes('ttrecS1'));
assert(route.steps.slice(0,i).some(s=>s.sourceLine===1471));
assert.deepEqual(p.grants,['ttrecS1']);
assert.equal(p.balanceBefore-p.balanceAfter,2990);
assert(p.balanceAfter>=0);
assert(route.state.done.includes(1417)&&route.state.done.includes(1271));
for(const card of typeConstructions){
  assert(qs.some(q=>q.kind.startsWith('t')&&q.sourceLine===card.line),'unknown construction source '+card.line);
  if(card.kind==='definition')assert.deepEqual(card.tools,[],'a user definition must be supplied by the notebook');
  for(const tool of card.tools){
    assert(proofUnlocks.some(r=>r.lines.includes(card.line)&&r.tools.includes(tool)),'unsourced tool '+tool+' at '+card.line);
  }
}
console.log(qs.length+' 题，'+sections.length+' 节，'+Object.keys(reflectionQuestions).length+' 道免费设问，'+[...library.byId.values()].reduce((sum,q)=>sum+q.steps.length,0)+' 项局部提示。全书可达。');

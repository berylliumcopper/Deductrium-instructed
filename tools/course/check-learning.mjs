import {branchPath} from './branch-path.mjs';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {planGuideRoute} from '../../guided/solutions/proof-route.mjs';
import {allSources,courseModel,simulate} from './route-budgets.mjs';
import {revisits} from '../../guided/course/revisits.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary,newBook,chapters,chapterIntros} from '../../guided/course/library.mjs';
import {groupSpecs,purposes,sectionForLine} from '../../guided/content/curriculum.mjs';
import {reflectionQuestions} from '../../guided/content/questions/reflection-questions.mjs';
import {questionStatement} from '../../guided/content/statements/statements.mjs';
import {ASTParser as FormalParser} from '../../guided/engine/fs/astparser.js';
import {ASTParser as TypeParser} from '../../guided/engine/tt/astparser.js';
import {lessonFlow} from '../../guided/course/lesson-flow.mjs';
import {cardsByLine,cardForTool,inCardSection} from '../../guided/course/unlock-cards.mjs';
import {proofSources,visibleTools} from '../../guided/course/proof-unlocks.mjs';
import {packById} from '../../guided/course/pack-access.mjs';
import {courseReadings} from '../../guided/course/readings.mjs';
import {metatheorems} from '../../guided/content/logic/metatheorems.mjs';
import {explorationFor} from '../../guided/content/explorations.mjs';
import {typeConstructions} from '../../guided/content/types/type-constructions.mjs';
import {courseRequirements,proofUnlocks,requiredProofTools,unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {allTolls,buyToll,collectReward,gateReady,shortcuts,tolls} from '../../guided/course/economy.mjs';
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
const bookCards=new Set();
for(const [line,cards] of cardsByLine){
  assert(sourceLines.has(line),'missing unlock source '+line);
  assert.equal(cards.length,new Set(cards).size,'duplicate card '+line);
  for(const card of cards){
    assert(card.title?.trim()&&card.purpose?.trim(),'missing card copy '+line);
    assert(!/(?:第\s*\d+\s*题|book\d+L|\btt[a-z]+\b|钥匙)/.test(card.title+card.purpose),'internal name in '+card.title);
    assert(card.lines.includes(line)||card.entrance?.lines[0]===line||
      card.entrance?.near?.includes(line)&&card.ids.some(id=>requiredProofTools(qs.find(q=>q.sourceLine===line)).includes(id))||
      card.gates.some(g=>g.after?.includes(line)||
      g.approaches?.some(path=>path.includes(line))||g.requires&&
      (cardForTool.get(g.requires)?.lines.includes(line)||g.near?.includes(line))),'misplaced card '+line);
    if(inCardSection(card,sectionForLine.get(line)))bookCards.add(card);
  }
}
for(const line of [290,153,193]){
  assert(cardsByLine.get(line)?.includes(cardForTool.get('mcpt')),'缺少同一张自动推理卡 '+line);
}
for(const route of proofSources)for(const id of visibleTools(route.tools)){
  if(packById.has(id))continue;
  const card=cardForTool.get(id);
  assert(bookCards.has(card)&&route.lines.every(n=>cardsByLine.get(n)?.includes(card)),'missing unlock card '+id);
}
// Search reads the purchase catalogue directly. Start here as well, so
// skipping an entire kind of purchase in the book cannot pass unnoticed.
for(const gate of allTolls){
  if(gate.hint)continue;
  const ids=visibleTools(gate.grants);
  if(!ids.length)assert([...bookCards].some(c=>c.entrance===gate),'missing exercise entrance '+gate.title);
  for(const id of ids){
    const pack=packById.get(id),card=cardForTool.get(id);
    assert(pack?pack.fee===gate||pack.shortcut===gate:bookCards.has(card)&&card.gates.includes(gate),
      'missing purchase in book '+gate.title+' / '+id);
  }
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
for(const line of [1719]){
  const q=itemAt(line);
  assert(!library.routeKeys.has(q.id)&&!proofUnlocks.some(route=>route.lines.includes(line)),'optional prize gates further work: '+line);
}
assert(!library.routeKeys.has(itemAt(1425).id));
assert(unlocksAfter(itemAt(1425),new Set([1425])).includes('ttrecS1'));
assert(!unlocksAfter(itemAt(1139),new Set([1139])).includes('ttrecS1'));
const guideShortcuts=shortcuts.filter(g=>g.guidePurchase);
assert.deepEqual(guideShortcuts.map(g=>g.sourceLine),[272,401,495,536,1472]);
for(const [section,alternative] of [
  ['first-scope',37],['logic-connect',117],['logic-connect',120],['logic-rewrite',117],
  ['sets-ext',403],['arith-rec',403],['sets-build','aSep'],['sets-pairs','d{..}'],['sets-infinite',532],
  ['arith-ind','add-mul'],['arith-order','add-mul'],['arith-experiment','add-mul'],
  ['tt-functions',803],['tt-functions',805],['tt-equivalence','tteqv'],['tt-infinite',1161]
]){
  const reader=newBook(),target=library.sectionMap.get(section);
  assert(!library.isOpen(target,reader));
  if(typeof alternative==='number')reader.passed.push(itemAt(alternative).id);
  assert(library.isOpen(target,reader,[alternative]),'并行入口 '+section);
}
for(const n of [139,728,1030,1655])assert(!library.routeKeys.has(itemAt(n).id),'无关的开节题 '+n);
const keySources=courseRequirements([...library.byId.values()].filter(q=>!q.challenge).flatMap(requiredProofTools),tolls).proofs;
for(const n of [674,1512,1178,1181,1184])assert(!keySources.has(n),'替代路径误标为关键题 '+n);
for(const n of [555,2790,2791,2796,2802,2810,2812,2813,2814])assert(keySources.has(n),'构造路线遗漏关键题 '+n);
for(const [id,required] of [['tt-winding',[1154,1134]],['tt-finite',[1008,918]],['arith-signed',[581,575]]]){
  const reader=newBook(),section=library.sectionMap.get(id);
  for(const line of required){
    reader.passed=[itemAt(line).id];
    assert(!library.isOpen(section,reader),id+' 的一个条件不能代替其余条件');
  }
  reader.passed=required.map(n=>itemAt(n).id);
  assert(library.isOpen(section,reader),id);
}
for(const [id,old,tools=[]] of [
  ['logic-rewrite',[139,208]],['first-scope',[82]],['arith-order',[728]],['arith-experiment',[728]],
  ['tt-list',[1023]],['tt-tree',[1059]],['tt-equivalence',[941]],
  ['sets-infinite',[559]],['tt-winding',[1154,1655]],['tt-winding',[1154],['ttnat2Z']]
]){
  const reader={...newBook(),routeRevision:4,historical:old.map(n=>itemAt(n).id),legacyTools:tools};
  library.retainPreviousAccess(reader,4);
  assert(library.isOpen(library.sectionMap.get(id),reader),'保留旧入口 '+id);
  assert.deepEqual(reader.passed,[]);
  assert.deepEqual(reader.historical,old.map(n=>itemAt(n).id));
  const migrated=structuredClone(reader);
  library.retainPreviousAccess(reader,reader.routeRevision);
  assert.deepEqual(reader,migrated);
}
for(const [line,former,revision=2] of [[719,'arith-rec',4],[720,'arith-rec',4],[208,'logic-meta'],[374,'first-scope'],[1438,'tt-levels'],[1155,'tt-circle']]){
  const reader=newBook(),q=itemAt(line);
  Object.assign(reader,{section:former,question:q.id,routeRevision:revision});
  library.retainPreviousAccess(reader,revision);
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
for(const [id,lines] of [['sets-int',[567]],['arith-signed',[581,575]],['arith-experiment',[707]],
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
// A return can point ahead, but it must not become a section key.
const order=sections.flatMap(s=>groupSpecs[s.id].flatMap(g=>g.lines));
for(const [line,{after}] of revisits){
  assert(order.indexOf(line)<order.indexOf(after),'回访时机 '+line);
  assert(!library.routeKeys.has(itemAt(line).id)&&!itemAt(after).challenge);
}
// Omit entire exercises, their proof records, purchases and rewards. In
// particular neither 153 nor 193 may become the sole route to the prover.
const records=assembleSolutions(types,partials,classic);
const subset=keep=>Object.fromEntries(Object.entries(records).filter(([n])=>keep(+n)));
const run=solutions=>planGuideRoute({library,catalog:qs,rewards,solutions,order});
// The two branches within the paths chapter meet at 1154 and 1303.
// Check their actual order with all optional returns removed.
const noReturns=run(subset(n=>!revisits.has(n)));
const scheduled=new Map(noReturns.steps.map((step,i)=>[step.sourceLine,i]));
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
    const join=tool==='tteqv'&&line===1176?1154:tool==='ttI'?1303:undefined;
    const joined=join&&scheduled.get(join)<scheduled.get(line)&&routes.some(r=>r.lines.includes(join)&&
      r.lines.every(n=>scheduled.get(n)<scheduled.get(line)));
    assert(joined||routes.some(r=>r.lines.every(n=>earlier.has(n)))||guideShortcuts.some(g=>
      !g.requires&&g.grants.includes(tool)&&gateReady(g,earlier,()=>false)),'late tool '+tool+' for '+line);
  }
}
// The statement-only budget omits tools actually cited by worked proofs.
// Check the compact route without any funding from a later chapter.
const model=await courseModel();
const base=simulate(model,allSources(model),{openAll:true});
const additional=[
  38,40,45,49,57,84,86,111,208,210,229,232,233,246,250,252,253,255,257,260,262,264,226,241,129,219,221,122,125,137,141,143,145,237,242,243,287,288,289,290,153,
  301,682,684,686,687,689,698,700,431,432,437,385,391,392,397,403,455,491,1732,794,1719,564,542,609,613,616,618,712,722,
  829,1155,1417,1419,1385,1339,1341
];
const selected=new Set([...base.plan,...additional]);
const compact=run(subset(n=>selected.has(n)));
assert.deepEqual(compact.blocked.map(b=>b.sourceLine),[],'精简路线缺少证明或经费');
assert.deepEqual(compact.lockedSections,[]);
assert.deepEqual(new Set(compact.state.done),selected);
const chapterRanks=compact.steps.map(s=>chapters.findIndex(c=>c.id===library.sectionMap.get(s.question.section).chapter));
assert.deepEqual(chapterRanks,[...chapterRanks].sort((a,b)=>a-b),'不能借用后章奖金');
const purchases=compact.steps.flatMap(s=>s.purchases);
assert.equal(purchases.filter(g=>g.id==='shortcut:272').length,1);
assert(!purchases.some(g=>g.id==='shortcut:401'));
assert(compact.steps.some(s=>s.sourceLine===392&&s.grants.includes('.1st')));
assert(compact.steps.every(s=>!revisits.has(s.sourceLine)&&s.balanceBeforeProof>=0));
console.log('开节和题面工具 '+base.plan.length+' 题，按攻略补足前置和经费后 '+compact.steps.length+
  ' 题，支出 '+compact.state.spent+' µg，余额 '+compact.state.balance+' µg。');
const skip=new Set([...revisits.keys(),139,728,522,1719,780,657]);
const automatic=allTolls.find(g=>g.sourceLine===198);
for(const [exit,other] of [[153,193],[193,153]]){
  const reduced=run(subset(n=>!skip.has(n)&&n!==other&&!(exit===153&&n>=177&&n<=191)));
  assert.deepEqual(reduced.blocked.map(s=>s.sourceLine),[]);
  assert.deepEqual(reduced.lockedSections,[]);
  const at=reduced.steps.findIndex(s=>s.purchases.some(p=>p.id===automatic.id));
  assert(at>0);
  const before=new Set(reduced.steps.slice(0,at).map(s=>s.sourceLine));
  assert(before.has(exit)&&!before.has(other)&&automatic.after.every(n=>before.has(n)));
  assert(reduced.steps.slice(0,at).every(s=>!s.required.includes('mcpt')));
  assert.equal(reduced.steps.flatMap(s=>s.purchases).filter(p=>p.id===automatic.id).length,1);
  console.log('仅留出口 '+exit+'，跳过回访和选做后完成 '+reduced.steps.length+' 题，开放 '+sections.length+' 节。');
}
// The same two branches are replayed by check-branch-workbench.mjs.
for(const exit of [153,193]){
  const short=branchPath({library,catalog:qs,rewards,solutions:records},exit);
  const wallet=[[...short.state.tools],short.state.balance,short.state.spent,0];
  const native=new Map(rewards.map(r=>[r.id,r]));
  assert.throws(()=>buyToll(wallet,'survival',automatic.id,native,library.byId),/前置/);
  wallet[0].push(itemAt(short.last).id);
  collectReward(wallet,itemAt(short.last));
  assert(buyToll(wallet,'survival',automatic.id,native,library.byId));
  assert.equal(wallet[2],short.state.spent+automatic.cost);
}
// Run the continuous guide without the optional free proof for rec_S1.
const withoutOptional=subset(n=>n!==1425);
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

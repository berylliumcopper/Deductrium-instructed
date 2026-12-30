// node tools/optional/check-reading-library.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildLibrary,newBook} from '../../guided/course/library.mjs';
import {buildReadingLibrary} from '../../guided/course/reading-library.mjs';
import {courseReadings} from '../../guided/course/readings.mjs';
import {lessonFlow} from '../../guided/course/lesson-flow.mjs';
import {ASTParser} from '../../guided/engine/tt/astparser.js';
import {Core} from '../../guided/engine/tt/core.js';
import {definitionType} from '../../guided/engine/tt/definition-checks.js';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {additions,readingOrder} from '../../guided/optional/reading-order.mjs';
import {electives,offers} from '../../guided/optional/model.mjs';
import {gameSections,gameQuestions} from '../../guided/optional/game-chapter.mjs';
import {symmetryCards} from '../../guided/optional/symmetry-reference.mjs';
import {grantedSetup} from '../../guided/optional/symmetry-grants.mjs';
import {groupRecords} from '../../guided/engine/group-records.js';
import {symmetrySections} from '../../guided/optional/symmetry-chapter.mjs';

const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
const base=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const originalGroups=structuredClone(groupSpecs);
let passed=[];
const full=buildReadingLibrary(base,()=>passed);
const stairs=full.byId.get('opt.stairs');
assert.equal(stairs.sourceLine,-1001,'keep the existing stair-counting save key');
const stairGroup=full.sectionMap.get(stairs.section).groups.find(g=>g.lines.includes(stairs.sourceLine));
assert.equal(stairGroup.intro,stairs.intro);
assert.deepEqual(stairs.methods.map(m=>m[0]),['按最后一步分','按跨两级的次数分']);
assert.equal(stairs.target,'Pn:nat, diagSum Combin n = fib (succ n)');
assert.equal(stairs.setup.length,4);
assert(!lessonFlow(base.sectionMap.get(stairs.section),[]).has(stairs.sourceLine));
assert.equal(full.byId.size,663);
assert.equal(full.byLine.size,663);
assert.equal(full.routeSections.length,base.routeSections.length+symmetrySections.length+gameSections.length);
assert.equal(full.chapters.length,base.chapters.length+2);
assert.deepEqual(full.chapters.slice(-2).map(c=>[c.id,c.label,c.title]),[
  ['symmetry','第十章','对称性和群论'],['game-theory','第十一章','组合游戏理论']
]);
assert.deepEqual(full.chapters.flatMap(c=>full.byChapter.get(c.id)),full.routeSections);
assert.deepEqual(gameSections.flatMap(s=>full.bySection.get(s.id)),gameQuestions);
// The reader may also refer to an earlier example in plain prose (such
// as sumList for mapList). Every actual input must be linked in the reader.
const parser=new ASTParser();
const named=new Set(catalog.filter(q=>q.kind==='t:=').map(q=>q.name.slice(2)));
const dependencies={ordinary:0,definition:0,elective:0};
for(const q of full.byId.values()){
  if(!q.kind.startsWith('t'))continue;
  const type=q.kind==='t:='?definitionType(q.name.slice(2)):q.checkTarget??q.target;
  if(!type){assert.equal(q.name,':=what');continue}
  const refs=[...Core.getFreeVars(parser.parse(type))].filter(name=>named.has(name));
  const displayed=(full.namedInputs.get(q.id)??[]).map(source=>source.name.slice(2));
  for(const name of refs)assert(displayed.includes(name),q.id+' needs '+name);
  if(q.kind==='t')assert.deepEqual(new Set(displayed),new Set(refs),q.id);
  if(refs.length)dependencies[q.option?'elective':q.kind==='t:='?'definition':'ordinary']++;
}
assert.deepEqual(dependencies,{ordinary:21,definition:1,elective:2});
for(const q of electives){
  assert.equal(full.byId.get(q.id),q);
  assert.equal(full.byLine.get(q.sourceLine),q);
  assert(full.bySection.get(q.section).includes(q));
}

// Check actual boundaries independently of the registration table. A
// prerequisite, return link or numbered lecture may be inside an old group.
const places=[];
for(const original of base.routeSections){
  const s=full.sectionMap.get(original.id);
  const groups=s.groups??groupSpecs[s.id];
  const untouched=[];
  for(const [i,group] of groups.entries()){
    const rows=group.lines.map(line=>full.byLine.get(line));
    assert(rows.every(q=>q?.section===s.id),s.id+' '+group.title);
    assert(rows.every(q=>!!q.option===!!rows[0].option),'mixed group '+group.title);
    if(rows[0].option){
      places.push([s.id,groups[i-1].lines.at(-1),rows.map(q=>q.id).join(','),groups[i+1]?.lines[0]]);
      assert(group.intro&&group.title&&group.questions.length===rows.length);
    }else untouched.push(group);
  }
  assert.deepEqual(untouched,originalGroups[s.id]);
  assert.deepEqual(full.bySection.get(s.id).map(q=>q.sourceLine),groups.flatMap(g=>g.lines));
  assert.deepEqual(full.prerequisites.get(s.id),base.prerequisites.get(s.id));
  const flow=lessonFlow(s,courseReadings);
  // Inserted readings can precede their own exercise, but may neither move
  // an old reading nor leak into the book with electives switched off.
  const extra=new Map([...flow].filter(([line])=>line<0));
  for(const [line,entries] of extra){
    assert.equal(full.byLine.get(line)?.section,s.id);
    assert(entries.every(e=>e.kind==='concept'&&e.item.before===line));
  }
  assert.deepEqual(new Map([...flow].filter(([line])=>line>=0)),lessonFlow(original,courseReadings));
}
assert.deepEqual(places,[
  ['arith-order',733,'opt.pell',undefined],
  ['arith-prime',775,'opt.gap',779],
  ['arith-signed',763,'opt.test.z',undefined],
  ['arith-fractions',2800,'opt.test.q',2806],
  ['tt-algebra',1680,'opt.stairs',undefined],
  ['tt-tree',1106,'opt.probe',undefined],
  ['tt-winding',1523,'opt.circle',1500],
  ['tt-trunc',1383,'opt.poly.give,opt.poly.get',undefined],
  ['tt-infinite',1558,'opt.fixed',1561]
]);
assert.equal(additions.length,places.length);
const pages=full.routeSections.flatMap(s=>full.bySection.get(s.id));
assert.deepEqual(pages.filter(q=>q.option),readingOrder);
assert.equal(new Set(readingOrder).size,electives.length);
assert.equal(new Set(pages).size,full.byId.size);
assert.equal(pages.length,full.byId.size);
// No optional exercise should send the reader forward to a later exercise.
// Traverse the tool requirements too, so that a trial cannot precede its kit.
function prior(id,limit){
  const offer=offers.find(o=>o.id===id);
  if(offer)return offer.requires.every(k=>prior(k,limit))&&(!offer.any||offer.any.some(k=>prior(k,limit)));
  const source=(typeof id==='number'?full.byLine:full.byId).get(id);
  return !!source&&pages.indexOf(source)<limit;
}
for(const q of readingOrder){
  for(const id of q.requires)assert(prior(id,pages.indexOf(q)),q.id+' requires '+id+' later in the book');
  assert(prior(q.anchor,pages.indexOf(q)),q.id+' returns to a later exercise');
}
for(const s of full.routeSections){
  const lines=new Set(full.bySection.get(s.id).map(q=>q.sourceLine));
  const flow=lessonFlow(s,s.readings??courseReadings);
  for(const line of flow.keys())assert(line===0||lines.has(line),s.id+' misplaced prose or diagram at '+line);
  assert.equal([...flow.values()].flat().filter(e=>e.kind==='figure').length,1,s.id);
}
for(const [id,line] of [['opt.game.solve',1569],['opt.stairs',1678]]){
  const definition=base.byLine.get(line);
  assert.deepEqual(full.namedInputs.get(id),[definition]);
  assert(full.usesOfDefinition.get(definition.id).includes(full.byId.get(id)));
  assert(!base.usesOfDefinition.get(definition.id)?.some(q=>q.option));
}

const reader=newBook();
const open=()=>gameSections.filter(s=>full.isOpen(s,reader)).map(s=>s.id);
const first=base.byLine.get(1083);
const foundation=base.byLine.get(559).id;
const groupLayout=[
  [foundation,['graph','ext']],
  [foundation,['right','unit','unique','existence','interchange']],
  ['opt.symmetry.unique',['equation','reverse','commute','conjugate','translation']],
  ['opt.symmetry.unique',['coset','subgroup']],
  ['opt.symmetry.unique',['need','enough','indexTwo','cross']],
  ['opt.symmetry.unique',['homUnit','homInv','fiber','injective','kernel']],
  ['opt.symmetry.unique',['samePoint','predict','changePoint']]
];
// A rule can be real and searchable but still unavailable at the point
// where a lesson asks the reader to use it. Check against each batch,
// not the fully unlocked creative library.
function checkCitations(label,batches,items){
  const visible=new Set(batches.flatMap(key=>groupRecords[key].map(([name])=>name)));
  for(const text of items.flat(Infinity)){
    if(typeof text!=='string')continue;
    for(const [name] of text.matchAll(/\bm\.[a-zA-Z]\w*/g))assert(visible.has(name),label+' uses '+name);
  }
}
for(const card of symmetryCards){
  checkCitations(card.title,grantedSetup(card.grant),[card.description,card.example,card.pitfall,card.rules.map(r=>r.meaning)]);
}
for(const section of symmetrySections){
  for(const q of section.questions){
    const blocks=section.blocks.filter(b=>b.before===q.sourceLine);
    checkCitations(q.title,q.fsSetup,[q.intro,q.ask,q.hints,blocks.map(b=>[b.title,b.text,b.example])]);
  }
}
const groupIds=symmetrySections.map(s=>s.id);
assert.deepEqual(symmetrySections.map(s=>s.title),[
  '映射与函数值','群的公理与逆元','群中的方程与变换','子群与陪集','正规子群与陪集乘法','同态与核','群作用与稳定子'
]);
// Check exercise identifiers independently of their section order.
const groupKeys=['right','unique','reverse','conjugate','coset','subgroup','need','enough','indexTwo',
  'unit','existence','equation','commute','homUnit','homInv','fiber','injective','kernel','graph','ext',
  'interchange','translation','samePoint','predict','changePoint','cross'];
for(const [i,name] of groupKeys.entries()){
  const q=full.byId.get('opt.symmetry.'+name);
  assert.equal(q.sourceLine,-1199-i,name);
  assert.equal(q.kind,'d',name);
  assert.match(q.target,/⊢/,name);
  assert(q.fsSetup.length,name);
}
const openGroups=()=>symmetrySections.filter(s=>full.isOpen(s,reader)).map(s=>s.id);
assert.equal(groupIds.length,groupLayout.length);
for(const [i,[key,list]] of groupLayout.entries()){
  const id=groupIds[i];
  assert.deepEqual(full.bySection.get(id).map(q=>q.id),list.map(name=>'opt.symmetry.'+name));
  assert.deepEqual(full.prerequisites.get(id),[key]);
  assert(full.routeKeys.has(key),key);
}
assert.deepEqual(openGroups(),[]);
reader.passed=[foundation];
const introductory=['symmetry-maps','symmetry-actions'];
assert.deepEqual(openGroups(),introductory);
passed=['opt.symmetry.graph','opt.symmetry.ext'];
assert.deepEqual(openGroups(),introductory);
passed.push('opt.symmetry.right','opt.symmetry.unit');
assert.deepEqual(openGroups(),introductory);
passed.push('opt.symmetry.unique');
assert.deepEqual(openGroups(),groupIds);
// The two-subgroup problem is a terminal exercise, even outside its section.
// These are endpoints. They can never be required to open another lesson or section.
for(const name of ['graph','ext','interchange','equation','commute','conjugate','translation',
  'need','enough','indexTwo','cross','injective','kernel','predict','changePoint']){
  const id='opt.symmetry.'+name;
  assert(!full.routeKeys.has(id),id);
  assert(!electives.some(q=>q.requires.includes(id)),id);
}
assert.deepEqual(open(),[]);
// The game entrance and the symmetry entrance are independent.
reader.passed=[first.id];
passed=[];
assert.deepEqual(openGroups(),[]);
reader.passed=[];
// These are independent expectations, not a second reading of game-chapter.
const layout=[
  ['games-play',first.id,'game','clash mirror book piles ticket solve limit'],
  ['games-equivalence',first.id,'game','sym relay assoc cancel'],
  ['games-trees','opt.game.mirror','rb','mirror lower upper reverse opposite'],
  ['games-comparison','opt.rb.mirror','rb','commute trans add cancel rotate associate shift'],
  ['games-halves','opt.rb.mirror','rb','twins decrease half gain'],
  ['games-chains','opt.rb.mirror','rb','preserve reflect table tableBack chain chainBack']
];
const ids=layout.map(([id])=>id),fair=ids.slice(0,2);
assert.deepEqual(gameSections.map(s=>s.id),ids);
for(const [id,key,domain,list] of layout){
  assert.deepEqual(full.bySection.get(id).map(q=>q.id),list.split(' ').map(name=>'opt.'+domain+'.'+name),id);
  assert.deepEqual(full.prerequisites.get(id),[key],id);
  assert(full.routeKeys.has(key),key);
}
assert.deepEqual(open(),[]);
assert(!full.alternatives.has(1083),'the previous entrance should not be advertised as a new prerequisite');
for(const line of [1072,1075]){
  reader.passed=[base.byLine.get(line).id];
  assert(full.isOpen(full.sectionMap.get(first.section),reader));
  assert.deepEqual(open(),[]);
}
reader.passed=[];
reader.legacyTools=['ttW'];
assert(full.isOpen(full.sectionMap.get(first.section),reader));
assert.deepEqual(open(),[]);
reader.historical=[base.byLine.get(1092).id];
assert.deepEqual(open(),fair,'retain earlier reading access');
reader.historical=[first.id];
assert.deepEqual(open(),fair);
passed=['opt.game.clash'];
assert.deepEqual(open(),fair);
passed.push('opt.game.mirror');
assert.deepEqual(open(),[...fair,'games-trees']);
passed.push('opt.rb.mirror');
assert.deepEqual(open(),ids);
assert(!passed.includes('opt.rb.upper'));
assert.equal(full.byId.get('opt.rb.preserve').section,'games-chains');

// An old partial history can reopen its own page. It cannot count as proof
// of the missing prerequisite or add anything to the core save.
passed=['opt.rb.chain'];
reader.historical=[];
const readerBefore=structuredClone(reader);
assert.deepEqual(open(),['games-chains']);
assert(!full.entranceSatisfied('opt.rb.mirror',reader));
assert.deepEqual(reader,readerBefore);
for(const [id,exercise] of [['games-play','opt.game.clash'],['games-equivalence','opt.game.cancel'],
  ['games-trees','opt.rb.lower'],['games-comparison','opt.rb.shift'],['games-halves','opt.rb.gain']]){
  passed=[exercise];
  assert.deepEqual(open(),[id],exercise);
  assert.deepEqual(reader,readerBefore);
}
passed=[];
assert.deepEqual(open(),[]);
assert.equal(base.byId.size,594);
assert.equal(base.routeSections.length,48);
assert(!base.routeKeys.has(first.id));
assert.deepEqual(groupSpecs,originalGroups);
assert.deepEqual(buildReadingLibrary(base).routeKeys,full.routeKeys);
console.log('Reading library: 594 original + 69 optional, all placements, named inputs, section gates and old records OK');

import {revisits} from './revisits.mjs';
export const chapters = [
  ['prologue','序章','开始形式证明'],['logic','第一章','命题逻辑'],['first','第二章','一阶逻辑'],
  ['sets','第三章','公理化集合论'],['arithmetic','第四章','自然数与数论'],['numbers','第五章','从整数到实数'],
  ['types','第六章','类型与证据'],['induction','第七章','归纳与程序构造'],
  ['hott','第八章','路径与同伦'],['cardinal','第九章','有限与无限']
].map(([id,label,title])=>({id,label,title}));
export const chapterIntros = {
  prologue:['一张推导表怎样读','从上往下读，可以看到每条结论从哪里来。从最后一行往回读，沿着引用的行号追下去，能看出整份证明用到了哪些前提。一张表里，相邻的两行未必有关系，相隔很远的两行却可能恰好能一起用。'],
  logic:['连接词怎样改变推理','“有车票并且带了证件”和“有车票或者带了证件”，能从中断定的事情不一样。遇到一个新的逻辑连接词（logical connective），可以从两个方向认识它。手里要有什么，才足以说出这句话？听到这句话，又能据此推出什么？'],
  first:['谁可以随谁变化','“每个人都读过某本书”和“有一本书每个人都读过”，差别在哪里？前一句允许不同的人读不同的书，后一句要求同一本书适用于所有人。量词（quantifier）的次序决定了选择对象时可以依赖哪些信息。'],
  sets:['用成员关系搭出数学对象','集合论要用“属于”表达丰富的结构。集合只看成员，交换两个成员不会改变集合。可是在平面上，坐标 (1,2) 和 (2,1) 明明是两个点。怎样用集合把次序也保存下来？'],
  arithmetic:['从一次计算到一般规律','算出 3×4 和 4×3 都是 12，只能核对这一对数。要解释交换任意两个因数为什么都不改变乘积，就得回到乘法与加法的关系。后来研究整除和素数时，这些运算规律又会成为证明的依据。'],
  numbers:['为什么要扩充数系','方程 2+x=1 在自然数里无解，2×x=1 在整数里也无解。引入新数能解决旧问题，还会带来新的问题。比如 1/2 和 2/4 写法不同，拿去做加法，怎样保证两次得到的仍是同一个数？'],
  types:['证明可以是怎样的对象','在推理表里，从 A 推出 B 要给出一段推导。换一个角度看，这段推导也给了我们一个办法，输入 A 的证据，就能得到 B 的证据。把这个办法写成函数，就能像检查其他数学对象一样检查一份证明。'],
  induction:['递归和归纳为什么总是成对出现','计算一张非空列表（list）的长度时，先求余下部分的长度，再加一。要证明这个计算满足某条规律，也可以先用余下部分已经满足的规律。数据怎样由小变大，决定了程序怎样递归，也提示了证明怎样归纳。'],
  hott:['相等的证据也能比较','在同伦类型论（homotopy type theory）里，等式的证据本身也能成为研究对象。两份证据之间还可以有等式，把前一层等式看作路径，后一层就描述一条路径如何连续变成另一条。'],
  cardinal:['怎样比较两个类型的大小','有 n 个开关，每个开关有两种状态。一份设置既能写成一串开关状态，也能看成给每个位置指定状态的函数。两种表示可以互相还原，这就给了我们一种不必逐项数数的比较方法。位置有无限多个时，这个办法还管用吗？']
};
export const kindLabel={p:'命题',d:'规则',t:'类型','t:=':'定义'};
const routeRevision=6;
// When the active exercise moved, follow it only if the reader was on its old page.
const previousSection=new Map(Object.entries({
  'logic-macro':[84],'logic-meta':[208,219],'first-scope':[374],
  'sets-infinite':[1719],'arith-rec':[719,720],'tt-elimination':[907],
  'tt-equality':[968,977,964,965,1110,1112,1113,1116,1117,1124,1132,1134],
  'tt-levels':[1438,1500,1507,1510,1515,1512],
  'tt-univalence':[1423],'tt-circle':[1154,1155,1367,1459,1523]
}).flatMap(([id,lines])=>lines.map(n=>[n,id])));
// Each alternative replaces one condition, never the rest of a multi-part entrance.
const alternatives=new Map([
  [2810,{tool:'dR'}],[402,{lines:[403]}],[443,{tool:'aSep'}],[505,{tool:'d{..}'}],[707,{tool:'add-mul'}],
  [120,{lines:[117],tool:'andor'}],[117,{tool:'iff'}],
  [811,{lines:[803,805]}],[1154,{tool:'tteqv'}],[1134,{tool:'ttZ'}],[1072,{lines:[1075],tool:'ttW'}],[1669,{tool:'ttList'}]
]);
// Only preserve entrances whose key moved to another exercise. An imported
// partial history need not contain the tools or proofs used to reach it.
const previousEntrances=[
  ['logic-rewrite',[139,208]],['first-scope',[82]],['sets-infinite',[559]],
  ['arith-order',[728]],['arith-experiment',[728]],['tt-winding',[1154,1655]]
];
// Section IDs are save keys. The route follows the visible chapter and section order.
// The third column records a former entrance only when it differs, for migrating old saves.
const sectionEntrances=[
  ['pro-first',[]], ['logic-macro',[37]], ['logic-neg',[82]],
  ['logic-connect',[120],[250]], ['logic-meta',[82],[139]], ['logic-rewrite',[117],[208]],
  ['first-scope',[37]], ['first-sub',[335]], ['first-eq',[363]], ['first-quant',[335],[393]],
  ['sets-ext',[402],[393]], ['sets-build',[443]], ['sets-pairs',[505],[515]],
  ['sets-int',[567],[564]], ['sets-omega',[663],[515]], ['sets-infinite',[532],[609]], ['sets-experiment',[443]],
  ['arith-rec',[402],[393]], ['arith-ind',[707]], ['arith-order',[707]], ['arith-prime',[733],[739]],
  ['arith-signed',[581,575],[575,707]], ['arith-experiment',[707]],
  ['arith-fractions',[763]], ['arith-cuts',[2810]], ['arith-limits',[2810]],
  ['tt-values',[37]], ['tt-functions',[811]], ['tt-connectives',[907],[826]],
  ['tt-elimination',[875],[826]], ['tt-equality',[857],[826]],
  ['tt-nat',[1008],[826]], ['tt-even',[1039],[1030]], ['tt-algebra',[1026],[1059]],
  ['tt-int',[1134],[1668]], ['tt-list',[1669],[1030,918]], ['tt-tree',[1072],[1588]],
  ['tt-transport',[1134],[862]], ['tt-equivalence',[1154],[1136]], ['tt-levels',[1161]],
  ['tt-univalence',[1161],[1435]], ['tt-circle',[1132],[1136]], ['tt-winding',[1154,1134],[1154,1219]],
  ['tt-trunc',[1435]], ['tt-interval',[968],[1136]], ['tt-higher',[977],[1154,1385]],
  ['tt-finite',[1008,918],[1030,1161]], ['tt-infinite',[1161]]
];
export function newBook(){
  return {section:null,question:null,layer:'fs',bookmarks:[],markedQuestions:[],recentQuestions:[],passed:[],historical:[],legacyTools:[],
    opened:[],hints:{},notes:{},positions:{},drafts:{},disclosures:{},preview:false,version:1,routeRevision};
}
export function buildLibrary(catalog,sections,fsLesson,ttLesson){
  const byId=new Map(), bySection=new Map(sections.map(s=>[s.id,[]]));
  for(const q of catalog){
    const info=(q.kind==='p'||q.kind==='d'?fsLesson:ttLesson)(q);
    if(!info||!bySection.has(info.section)||!info.steps?.length) throw Error('缺少教材或提示：'+q.id);
    const record={...q,...info};byId.set(q.id,record);bySection.get(info.section).push(record);
  }
  return indexLibrary({sections,byId,bySection});
}

// The reader may insert exercises and a chapter without editing the library
// used by the original course's progress, migration and solution replay.
export function indexLibrary({sections,byId,bySection,chapterList=chapters,extraEntrances=[],optionalPassed=()=>[]}){
  const definitions=new Map([...byId.values()].filter(q=>q.kind==='t:=').map(q=>[q.name.slice(2),q]));
  const namedInputs=new Map(),usesOfDefinition=new Map();
  for(const q of byId.values()){
    if(!q.kind.startsWith('t'))continue;
    // Optional statements can hide an original definition inside their setup.
    const words=new Set((q.checkTarget||q.statement||q.target).match(/[A-Za-z_][A-Za-z0-9_']*/g));
    const sources=[...words].map(name=>definitions.get(name)).filter(source=>source&&source!==q);
    if(sources.length)namedInputs.set(q.id,sources);
    for(const source of sources){
      if(!usesOfDefinition.has(source.id))usesOfDefinition.set(source.id,[]);
      usesOfDefinition.get(source.id).push(q);
    }
  }
  const sectionMap=new Map(sections.map(s=>[s.id,s]));
  const gates=new Map();
  for(const s of sections){
    const questions=bySection.get(s.id);
    const key=s.gate??s.gateLine;
    if(key==null)continue;
    const gate=questions.find(q=>q.id===key||q.name===key||q.sourceLine===Number(key));
    if(!gate)throw Error('小节关键题不在本节：'+s.id+' / '+key);
    gates.set(s.id,gate);
  }
  const byChapter=new Map(chapterList.map(ch=>[ch.id,sections.filter(s=>s.chapter===ch.id)]));
  const byLine=new Map([...byId.values()].map(q=>[q.sourceLine,q]));
  const proofIds=lines=>lines.map(line=>(typeof line==='number'?byLine:byId).get(line).id);
  const prerequisites=new Map([...sectionEntrances,...extraEntrances].map(([id,lines])=>[id,proofIds(lines)]));
  const routeSections=chapterList.flatMap(ch=>byChapter.get(ch.id));
  const routeKeys=new Set([...prerequisites.values()].flat());
  function retainPreviousAccess(book,savedRevision){
    if(savedRevision>=routeRevision)return;
    const completed=new Set([...book.historical,...book.passed]);
    const opened=new Set(book.opened);
    const active=byId.get(book.question);
    for(const q of byId.values()){
      const movedIn=q.sourceLine===719||q.sourceLine===720?5:q.sourceLine===219?4:3;
      if(savedRevision>=movedIn)continue;
      const old=previousSection.get(q.sourceLine);
      if(!old||old===q.section)continue;
      if(completed.has(q.id)||q===active||book.recentQuestions.includes(q.id)||book.drafts[q.id])opened.add(q.section);
      if(q===active&&book.section===old)book.section=q.section;
    }
    for(const [id,,oldLines] of sectionEntrances){
      if(!(savedRevision>=2)&&oldLines&&proofIds(oldLines).every(q=>completed.has(q)))opened.add(id);
    }
    for(const [id,line] of [['tt-list',1023],['tt-tree',1059],['tt-equivalence',941]]){
      if(completed.has(byLine.get(line).id))opened.add(id);
    }
    for(const [id,lines] of previousEntrances){
      if(lines.every(n=>completed.has(byLine.get(n).id)||n===1655&&book.legacyTools.includes('ttnat2Z')))opened.add(id);
    }
    book.opened=[...opened];
    book.routeRevision=routeRevision;
  }
  function entranceSatisfied(id,book,tools=book.legacyTools){
    if(byId.get(id).option)return optionalPassed().includes(id);
    const done=q=>book.passed.includes(q)||book.historical.includes(q);
    const option=alternatives.get(byId.get(id).sourceLine);
    return done(id)||!!(option?.lines?.some(n=>done(byLine.get(n).id))||option?.tool&&tools?.includes(option.tool));
  }
  function isOpen(section,book,tools){
    const required=prerequisites.get(section.id);
    if(!required)return false;
    if(book.opened.includes(section.id)||required.every(id=>entranceSatisfied(id,book,tools)))return true;
    // A partial old save can have a completed exercise without its entrance
    // record. This restores reading access only; it grants no tools or proofs.
    const entry=extraEntrances.find(([id])=>id===section.id);
    if(!entry)return false;
    const previous=entry[2];
    return !!previous?.every(n=>book.historical.includes(byLine.get(n).id)||book.passed.includes(byLine.get(n).id))||
      optionalPassed().some(id=>byId.get(id)?.section===section.id);
  }
  function recover(book){
    const proof=new Set([...book.historical,...book.passed]);
    const tools=new Set(book.legacyTools);
    const open=new Set(book.opened);
    const recovered=new Set();
    function openWithFoundations(id){
      if(recovered.has(id))return;
      recovered.add(id);
      open.add(id);
      for(const required of prerequisites.get(id))openWithFoundations(byId.get(required).section);
    }
    for(const s of routeSections){
      if((s.legacy||[]).some(t=>tools.has(t))||bySection.get(s.id).some(q=>proof.has(q.id)))openWithFoundations(s.id);
    }
    book.opened=[...open];
  }
  function resumeAfterImport(book){
    const completed=new Set([...book.historical,...book.passed]);
    const available=routeSections.filter(s=>isOpen(s,book));
    const toolOrder=new Map(book.legacyTools.map((id,i)=>[id,i]));
    const proofOrder=new Map(book.historical.map((id,i)=>[id,i]));
    function latest(ids,order){return Math.max(-1,...ids.map(id=>order.get(id)??-1))}
    const ranked=available.map(section=>{
      const questions=bySection.get(section.id);
      return {section,questions,tool:latest(section.legacy||[],toolOrder),proof:latest(questions.map(q=>q.id),proofOrder)};
    }).sort((a,b)=>b.tool-a.tool||b.proof-a.proof);
    for(const {section,questions} of ranked){
      const nextEntrance=questions.find(q=>routeKeys.has(q.id)&&!entranceSatisfied(q.id,book));
      if(nextEntrance)return nextEntrance;
      const key=gates.get(section.id);
      if(key&&!completed.has(key.id))return key;
      const exercise=questions.find(q=>!q.challenge&&!revisits.has(q.sourceLine)&&!completed.has(q.id));
      if(exercise)return exercise;
    }
    return byId.get('aa');
  }
  return {chapters:chapterList,byId,byLine,bySection,sectionMap,gates,byChapter,prerequisites,routeSections,routeKeys,isOpen,alternatives,entranceSatisfied,recover,retainPreviousAccess,resumeAfterImport,
    namedInputs,usesOfDefinition};
}

import assert from 'node:assert/strict';
import {metatheorems} from '../../guided/content/logic/metatheorems.mjs';
import {fsReference} from '../../guided/content/reference/reference-fs.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {initialCreativeRules} from '../../guided/engine/v2/hs/core/initial.js';
import {HilbertSystem} from '../../guided/engine/v2/hs/core/core.js';
import {HSLayer} from '../../guided/engine/v2/hs/main.js';
import {HSParser} from '../../guided/engine/v2/hs/core/parser.js';

const hs=new HilbertSystem(),parser=new HSParser();
const layer=Object.assign(Object.create(HSLayer.prototype),{hilbertSystem:hs,ruleList:[],ruleListView:{idCounter:1}});
layer.addRules(initialCreativeRules,{refresh:false});
const cards=[...metatheorems,...fsReference];
// The guided book uses the first engine's rule names and zero-based line
// numbers. Keep its examples separate from the 2.0 comparison cases below.
const guidedCases=[
  ['cdt',['h>(p>q)','h>p'],'cmp',[0,1],[],'h>q'],
  ['dt',[],'>keepH',[],['p','q'],'p>(q>p)'],
  ['idt',['p'],'<a1',[0],['q'],'q>p'],
  ['cmt',['p'],':a1,mp',[0],['q'],'q>p'],
  ['cpt',[],'leftpart',[],['p','q'],'(p&q)>p'],
  ['q',[],'va1',[],['x','x@a','x@b'],'Vx:(x@a>(x@b>x@a))'],
  ['cvt',['Vx:(x@a>x@b)','Vx:x@a'],'vmp',[0,1],[],'Vx:x@b'],
  ['vt',['y@a'],'u<a1',[0],['x','x@a'],'Vx:(x@a>y@a)'],
  ['et',['Ex:(x@a&x@b)'],'e.&1',[0],[],'Ex:x@a'],
  ['et',['Vx:(x@a>Ey:(y@x&y@b))'],'vce.&1',[0],[],'Vx:(x@a>Ey:y@x)'],
  ['.1st',['a','Vx:x@a'],'.Vcn',[1],['y'],'Vy:y@a']
];
const ast=new ASTMgr(),formal=new ASTParser(),parse=s=>formal.parse(s);
for(const [id,setup,deductionIdx,conditionIdxs,arguments_,expected] of guidedCases){
  const example=cards.find(card=>card.id===id)?.example;
  const command=['d',deductionIdx,...conditionIdxs,...arguments_].join(' ');
  assert(example?.includes(command),id+' 卡片缺少核过的示例 '+command);
  const kernel=initFormalSystem(true).fs;
  kernel.fastmetarules='c><:qvue';
  if(id==='dt'){
    kernel.addHypothese(parse('$0'));
    kernel.deduct({deductionIdx:'a1',conditionIdxs:[],replaceValues:[parse('$0'),parse('$1')]});
    kernel.deduct({deductionIdx:'mp',conditionIdxs:[1,0],replaceValues:[]});
    kernel.addMacro('keepH','录制定理*');
    kernel.removePropositions();
  }
  if(id==='cpt')kernel.metaCompleteTheorem(parse('($0&$1)>$0'),'leftpart','元规则生成*');
  for(const hyp of setup)kernel.addHypothese(parse(hyp));
  kernel.deduct({deductionIdx,conditionIdxs,replaceValues:arguments_.map(parse)});
  assert(ast.equal(kernel.propositions.at(-1).value,parse(expected)),command+' 结论不同');
}
const cases=[
  ['cdt','hyp H→(A→B);hyp H→A','cmp 1 2','H→B'],
  ['dt','hyp A','>joinand 1 B','B→(A∧B)'],
  ['idt','hyp P','<a1 1 Q','Q→P'],
  ['cmt','hyp A','mp(a1) 1 B','B→A'],
  ['cpt','','mcpt (P∧Q)→P','(P∧Q)→P'],
  ['q','','va1 x P Q','∀x:(P→(Q→P))'],
  ['cvt','hyp ∀x:(P(x)→Q(x));hyp ∀x:P(x)','vmp 1 2','∀x:Q(x)'],
  ['vt','hyp y=y','u<a1 1 x (x=x)','∀x:((x=x)→y=y)'],
  ['et','hyp ∃x:(P(x)∧Q(x))','e./\\1 1','∃x:P(x)'],
  ['ifft','hyp A↔B','msbt> 1 (A→A) {2}','(A→A)↔(A→B)'],
  ['mcnt','','mcnt (∀x:∀y:x=y) {y,x}','(∀x:∀y:x=y)↔(∀y:∀x:y=x)'],
  ['msbt>','hyp a=b','msbt> 1 (a=a) {2}','a=a↔a=b'],
  ['.1st','hyp ∀x:x=a','.\\acn 1 y','∀y:y=a'],
];
const run=commands=>hs.fromCmd(parser.parse(commands,'cmds').nodes);
run('hyp $0;hyp $1;./\\ 1 2;m joinand');
for(const [id,setup,example,expected] of cases){
  hs.loadContext(hs.createEmptyContext());
  if(setup)run(setup);
  run(example);
  assert(hs.getP('-1').ast.equal(parser.parse(expected,'wff')),id+' 例子的实际结论不同');
}
console.log('已重放 '+guidedCases.length+' 条导学版速查示例及 '+cases.length+' 条 2.0 对照命令。');

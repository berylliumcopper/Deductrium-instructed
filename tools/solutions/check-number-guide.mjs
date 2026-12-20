// Cross-reference and boundary checks, independent of the end-to-end replay.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ClassicSheets} from '../../guided/engine/classic-sheets.js';
import {context} from '../fixtures/fs-fixtures.mjs';
import {numberCorrections} from '../build/number-corrections.mjs';
import {numberMacros} from '../../guided/engine/number-macros.js';
import {numberNotes} from '../../guided/solutions/number-notes.mjs';
import {numberStages} from '../../guided/solutions/number-outline.mjs';
import {numberPassages} from '../../guided/solutions/number-reading.mjs';
import {numberLabels} from '../../guided/solutions/number-labels.mjs';
import {RuleParser} from '../../guided/engine/fs/metarule.js';

const read=async name=>JSON.parse(await readFile(new URL('../../guided/'+name+'.json',import.meta.url),'utf8'));
const [catalog,rewards,book,partials,...types]=await Promise.all([
    'data/catalog','data/rewards','content/classic-walkthroughs',
    'solutions/types/type-partials',...typeSolutionFiles.map(id=>'solutions/types/'+id)
].map(read));
const byLine=new Map(catalog.map(q=>[q.sourceLine,q]));
const lib=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const solutions=assembleSolutions(types,partials,book);
const guide=buildContinuousGuide(lib,rewards,solutions);
const parser=new ASTParser(),ruleParser=new RuleParser();
const tight=s=>parser.stringifyTight(parser.parse(s));
const used=new Map(),numbers=[];
let supplied=0,local=0;
function checkSources(sections,imports,continuous){
    const rows=numberNotes(sections,imports);
    for(const [index,part] of sections.entries()){
        const rule=part.commands.at(-1).match(/^m (b\w+Given)$/)?.[1];
        if(!rule)continue;
        const end=part.commands.findIndex(cmd=>!cmd.startsWith('hyp '));
        const close=sections.findIndex((sheet,j)=>j>index&&sheet.commands.some(cmd=>
            cmd.split(' ')[1]?.replace(/^v*>?/,'')===rule));
        assert(close>index,'缺少补齐前提的表 '+rule);
        const next=sections[close];
        const call=next.commands.find(cmd=>cmd.split(' ')[1]?.replace(/^v*>?/,'')===rule);
        const n=call.split(' ')[1].includes('>')?end-1:end;
        for(let i=0;i<end;i++){
            const note=rows[index][i];
            assert(note?.text&&!note.text.includes('undefined'),rule+' p'+i);
            if(i===n){
                assert(!note.name&&note.text.includes('局部条件'));
                if(continuous)local++;
                continue;
            }
            assert.equal(note.supply,close);
            assert.equal('d '+note.name,next.commands[i]);
            assert.equal(next.results[i],part.results[i]);
            if(note.source.index!=null){
                assert(note.source.index<index);
                assert.equal(sections[note.source.index].commands.at(-1),'m '+note.name);
            }else assert.equal(used.get(note.name),note.source.line);
            if(continuous)supplied++;
        }
    }
}
for(const line of guide.order){
    if(line<2785)continue;
    const q=byLine.get(line),plan=guide.records[line],sections=book[line];
    if(!sections)continue;
    assert(plan.complete&&guide.stepByLine.has(line));
    const stages=numberStages(plan.sections);
    if(plan.sections.length>8)assert(stages.length<=8,'长证明应有数学提纲 '+line);
    checkSources(plan.sections,plan.imports,true);
    checkSources(sections,[],false);
    assert.equal(stages[0].index,0);
    assert(stages.every((s,i)=>s.title&&s.why&&s.index<plan.sections.length&&(!i||s.index>stages[i-1].index)));
    for(const {why} of stages)for(const [name] of why.matchAll(/\bb[A-Z]\w+/g)){
        if(plan.sections.length<=8)continue;
        assert(plan.imports.some(r=>r.name===name)||plan.sections.some(p=>p.commands.at(-1)==='m '+name),
            '提纲中的引理必须能按原名查到 '+name+' @ '+line);
    }
    const end=sections.at(-1).results.at(-1).replace(/^录得 /,'');
    assert.equal(tight(end),tight(q.target),'最后一表的目标不符 '+line);
    const inspect=([name,...children])=>{
        if(children.length)return children.forEach(inspect);
        if(!/^b[A-Z]|^book/.test(name))return;
        assert(used.has(name),'缺少引理 '+name+' @ '+line);
        if(used.get(name)!==line)assert(plan.imports.some(ref=>ref.name===name&&ref.line===used.get(name)));
    };
    for(const table of plan.sections){
        assert.equal(table.results.length,table.commands.length);
        const groups=numberPassages(table)||[];
        assert(groups.every((g,i)=>g.start<table.commands.length-1&&(!i||g.start>groups[i-1].start)),table.title);
        for(const command of table.commands){
            const [cmd,name]=command.split(' ');
            assert(!command.includes('draft'),'不得引用测试占位符');
            if(cmd==='d')inspect(ruleParser.parse(name));
            if(cmd==='m'){
                assert(!used.has(name),'重复录制 '+name);
                assert(numberLabels[name],'缺少引理说明 '+name);
                used.set(name,line);
            }
        }
    }
    numbers.push({题号:line,单独表数:sections.length,单独命令:sections.flatMap(s=>s.commands).length,
        连续表数:plan.sections.length,连续命令:plan.sections.flatMap(s=>s.commands).length});
}
for(const [line,[before,after]] of numberCorrections){
    const q=byLine.get(line);
    assert.equal(q.target,after);
    assert.notEqual(tight(before),tight(after));
    assert(guide.records[line].complete&&guide.stepByLine.has(line));
    assert(guide.records[line].sections.length);
    assert(!lib.byId.get(q.id).challenge);
}
const q=byLine.get(2855);
const gui=context(q,[],undefined,true);
for(const id of ['dZ-','dQ0','dR3','dR*1','dR/1','dCauchy2R','dRising'])assert(!gui.getDeduction(id),id);
const grant=(...ids)=>context(q,ids,undefined,true);
const early=grant('dZ+','dZop','dR','dCauchy');
assert(early.getDeduction('dZ-')&&early.getDeduction('dR')&&early.getDeduction('ddkCut'));
assert(!early.getDeduction('dR<='),'分割定义不附送实数次序');
assert(grant('dR','dR<=').getDeduction('dR<='));
for(const name of numberMacros)assert(early.getDeduction(name).steps.length,name);
for(const name of ['dR*1','dR/1','dCauchy2R','dRising'])assert(!early.getDeduction(name),name);
const late=grant('dQn','dRn','dR*','dR/','dCauchy2R');
const definition=id=>parser.stringifyTight(late.getDeduction(id).conclusion);
assert.equal(definition('dR0'),tight('0r={x@Q|x<=0q&~x=0q}'));
assert.equal(definition('dR-3'),tight('-3r={x@Q|x<=-3q&~x=-3q}'));
assert.equal(definition('dR0.25'),tight('0.25r={x@Q|x<=0.25&~x=0.25}'));
assert.equal(definition('dQ0.00'),tight('0.00=Q((+0,+100))'));
assert(definition('dR*1').includes(tight(byLine.get(2836).target.split('⊢')[1].slice(0,-2))));
assert.equal(definition('dR/1'),tight('Vx:Vy:(x@R>y@R>0q@x>y/x=y*{z@Q|(z<=0q|Em:(m@Q\\x&~m<=0q&~z*m>=1q))})'));
assert(definition('dR/2').includes('~(y=0r)'));
assert.equal(definition('dRising'),tight('Vl:(Rising(l)<>(l<NXQ&Vu:Vv:Va:Vb:(((u,a)@l&(v,b)@l&u<=v)>a<=b)))'));
assert.equal(definition('dCauchy2R'),tight('Vl:((Cauchy(l)&Rising(l))>Cauchy2R(l)={q@Q|En:(n@N&Ey:(y@Q&(n,y)@l&~q>=y))})'));
// The endpoint belongs to the outer quantifier, not the comprehension.
const embed=grant(...book[2832][0].tools.flat());
const system=embed.formalSystem;
function applyRule(name,indices,...terms){
    assert(embed.getDeduction(name),name);
    return system.deduct({deductionIdx:name,conditionIdxs:indices,replaceValues:terms.map(t=>parser.parse(t))});
}
const schema=applyRule('dQ2R',[]);
const atTwo=applyRule('<a4',[schema],'2q');
assert.equal(parser.stringifyTight(system.propositions[atTwo].value),tight('2q@Q>Q2R(2q)={a@Q|a<=2q&~a=2q}'));
assert.throws(()=>applyRule('<a4',[schema],'a'),/约束/);
assert.equal(system.propositions.length,2);
// Rebuild the three witness rules in a clean notebook. A free witness
// cannot be lifted as an independent fact or escape the elimination.
for(const sheet of book[2785].filter(part=>/^m b(Open|With|Close)Witness$/.test(part.commands.at(-1)))){
    system.propositions=[];
    for(const command of sheet.commands){
        const [op,id,...args]=command.split(' ');
        if(op==='hyp')system.addHypothese(parser.parse(id));
        else if(op==='m'){
            system.addMacro(id,'录制*');
            embed.addToDeductions(id);
        }else{
            const n=embed.getDeduction(id).conditions.length;
            applyRule(id,args.splice(0,n).map(Number),...args);
        }
    }
}
system.propositions=[];
for(const fact of ['Ex:(x@N)','y@N','x@N'])system.addHypothese(parser.parse(fact));
const opened=applyRule('bOpenWitness',[0]);
const lifted=applyRule('bWithWitness',[opened,1]);
assert.throws(()=>applyRule('bWithWitness',[opened,2]));
assert.throws(()=>applyRule('bCloseWitness',[opened,0]));
const closed=applyRule('bCloseWitness',[lifted,0]);
assert.equal(parser.stringifyTight(system.propositions[closed].value),tight('y@N'));
const test=byLine.get(2849);
const workspace=context(test,book[2849][0].tools.flat(),undefined,true);
for(const cmd of book[2849][0].commands){
    const [,name,...args]=cmd.split(' '),r=workspace.getDeduction(name);
    workspace.formalSystem.deduct({deductionIdx:name,conditionIdxs:args.splice(0,r.conditions.length).map(Number),
        replaceValues:args.map(t=>parser.parse(t))});
}
workspace.cmd.astparser=parser;workspace.cmd.cmdBuffer=[];
const check=target=>ClassicSheets.prototype.check.call({gui:workspace,targets:new Map()},{...test,target});
assert(check(test.target));assert(!check(numberCorrections.get(2849)[0]));
const calls=Object.keys(book).filter(line=>+line>=2785)
    .flatMap(line=>guide.records[line].sections.flatMap(sheet=>sheet.commands));
for(const name of ['bOpenWitness','bWithWitness','bCloseWitness','bAssuming','bIn3','bIn4','bSplit3']){
    assert.equal(calls.filter(c=>c==='m '+name).length,1);
    assert(calls.filter(c=>c.split(' ')[1]?.replace(/^[vc]*/,'')===name).length>2,name);
}
assert(calls.some(c=>/^d v*\.&m1 /.test(c))&&!calls.some(c=>c.includes('bApplyJoint')));
console.log('引理与结论表核对完成，已证引理 '+supplied+' 条，局部条件 '+local+' 条。');
console.table(numbers);
const sum=key=>numbers.reduce((total,entry)=>total+entry[key],0);
console.log(numbers.length+' 道数系题，单独输入 '+sum('单独命令')+' 条，保留前题笔记后共 '+sum('连续命令')+' 条、'+sum('连续表数')+' 张表。');

// Run the published, continuous command stream without drawing the tables.
// Only the input and the expected outputs come from the course.
import assert from 'node:assert/strict';
import {guide} from '../fixtures/continuous-guide.mjs';
import {experiment} from '../../guided/engine/tools-for.mjs';
import {defineNumbers} from '../../guided/engine/number-definitions.js';

globalThis.window=globalThis;
const base=new URL('../../original/deductrium-20261212/deductrium-main/js/',import.meta.url);
const load=file=>import(new URL(file,base));
(await load('lang.js')).langMgr.lang='zh';
const {initFormalSystem}=await load('fs/initial.js');
const {ASTParser}=await load('fs/astparser.js');
const {ASTMgr}=await load('fs/astmgr.js');
const {FSGui}=await load('fs/gui.js');
const {FSCmd}=await load('fs/cmd.js');
const {Polygon}=await load('hy/tiling.js');
const {initMap,blockMap}=await load('hy/maploader.js');
initMap(new Polygon(6,4));
const parser=new ASTParser(),ast=new ASTMgr();
const course=process.argv.includes('--course-definitions');
// Register statements only. No derived rule, proof step, or implementation
// of a parser, inference rule or meta-rule is supplied by the guide.
function installDefinitions(fs,arrD){
    const definitions={},verbs=[];
    defineNumbers(definitions,verbs);
    for(const name of verbs)fs.verbs.add(name);
    definitions.dsqrt=['⊢#nf($x,q)@R>(#nf($x,q)>=0r>sqrt(#nf($x,q))={q@Q|(~0q<=q|q*q@#nf($x,q))})'];
    for(const name of ['dR0','d0r','dR1','dR2']){
        const n=name.match(/\d+/)[0];
        definitions[name]=['⊢'+n+'r={x@Q|x<='+n+'q&~x='+n+'q}'];
    }
    for(const [name,[formula]] of Object.entries(definitions)){
        delete fs.deductions[name];
        fs.addDeduction(name,parser.parse(formula),'集合符号定义');
        if(!arrD.includes(name))arrD.push(name);
    }
}
function fresh(zone){
    const {fs,arrD}=initFormalSystem(true);
    if(course)installDefinitions(fs,arrD);
    fs.fastmetarules='cvuqe><:#zZQR';
    const gui=Object.assign(Object.create(FSGui.prototype),{
        formalSystem:fs,deductions:arrD,skipRendering:true,updateDeductionList(){}
    });
    if(zone)FSCmd.prototype.addWrongDeduction.call({gui,astparser:parser},zone+'x');
    return gui;
}
function step(gui,command){
    const fs=gui.formalSystem;
    const [op,arg,...rest]=command.split(' ');
    if(op==='m'||op==='mcpt'){
        const name=op==='m'?arg:rest[0];
        assert(!fs.deductions[name],'duplicate '+name);
        if(op==='m'){
            fs.addMacro(name,'录制*');
            fs.propositions=[];
        }else fs.metaCompleteTheorem(parser.parse(arg),name,'元规则生成*');
        gui.deductions.push(name);
        return '录得 '+parser.stringifyTight(fs.deductions[name].value);
    }
    if(op==='hyp')fs.addHypothese(parser.parse(arg));
    else{
        assert.equal(op,'d');
        const rule=gui.getDeduction(arg);
        assert(rule,'missing rule '+arg);
        const n=rule.conditions.length;
        fs.deduct({deductionIdx:arg,conditionIdxs:rest.slice(0,n).map(Number),
            replaceValues:rest.slice(n).map(v=>parser.parse(v))});
    }
    return parser.stringifyTight(fs.propositions.at(-1).value);
}
// Same #d and #p tests as game.js. Compare both targets on revised exercises.
function gate(fs,kind,text){
    const target=parser.parse(text);
    return kind==='d'?Object.values(fs.deductions).some(d=>d.from.endsWith('*')&&ast.equal(d.value,target)):
        !!fs.propositions[0]?.from&&fs.propositions.some(row=>ast.equal(row.value,target));
}
const ordinary=fresh(),times=[],fail=[];
for(const {question:q} of guide.route.steps){
    if(q.kind.startsWith('t'))continue;
    const line=q.sourceLine,zone=experiment(q),gui=zone?fresh(zone):ordinary;
    const fs=gui.formalSystem,begin=performance.now();
    let rows=0,where;
    try{
        for(const [i,sheet] of guide.records[line].sections.entries()){
            fs.propositions=[];
            for(const [j,command] of sheet.commands.entries()){
                where=[i+1,j+1,command.slice(0,100)];
                const got=step(gui,command);
                assert.equal(got,sheet.results[j]);
                rows++;
            }
        }
        assert(gate(fs,q.kind,q.target),'gate');
        const tile=blockMap.get(q.hash);
        assert(tile.text.endsWith('#'+q.kind),'original tile mismatch');
        const old=tile.text.replaceAll('||','|').replace('\n#'+q.kind,'').replaceAll('\n','');
        let originalTarget;
        if(!course)try{originalTarget=gate(fs,q.kind,old)}catch{originalTarget='parse error'}
        const ms=Math.round(performance.now()-begin);
        times.push({line,rows,ms,originalTarget});
        console.log(JSON.stringify(times.at(-1)));
    }catch(error){
        fail.push(line);
        console.log(JSON.stringify({line,where,error:String(error).slice(0,300)}));
    }
}
assert.equal(times.length+fail.length,253);
const original=course?undefined:times.filter(t=>t.originalTarget!==true).map(t=>t.line);
console.log(JSON.stringify({course,pass:times.length,fail,originalTargetMismatch:original,
    originalPassed:course?undefined:times.length-original.length,rows:times.reduce((a,b)=>a+b.rows,0),
    ms:times.reduce((a,b)=>a+b.ms,0),slow:times.sort((a,b)=>b.ms-a.ms).slice(0,10)}));
if(fail.length)process.exitCode=1;

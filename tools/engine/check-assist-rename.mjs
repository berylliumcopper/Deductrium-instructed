// Run from the repository root. The local upstream snapshots are optional.
// Replay proofs in both 1.0 snapshots when available. For the classic #rp
// domain discrepancy also check the save survives a trip through 1.0.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {renameQuantifiers} from '../../guided/engine/assist-rename.js';
import {uniqueCongruence} from '../../guided/engine/assist-logic.js';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {FSGui} from '../../guided/engine/fs/gui.js';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {SavesParser} from '../../guided/engine/fs/savesparser.js';

const parser = new ASTParser();
const show = value=>parser.stringifyTight(value);
const init = (create=initFormalSystem)=>{
    const {fs}=create(true);
    fs.fastmetarules = 'vc><';
    return fs;
};
const fs = init(), serializer = new SavesParser(true);
const creative = initFormalSystem(true).arrD;
const gui = Object.assign(Object.create(FSGui.prototype),{formalSystem:fs,deductions:creative,cmd:{}});
const canUse = name=>gui.deductions.includes(name);
const liftUnique = (scope,child)=>uniqueCongruence(gui,emit,scope,child);
const systems = [{name:'guided',fs:init(),codec:serializer}];
for (const dir of ['deductrium-main','deductrium-20261212/deductrium-main']) {
    const base = new URL('../../original/'+dir+'/js/fs/',import.meta.url);
    if (!existsSync(new URL('initial.js',base))) continue;
    const {initFormalSystem:create} = await import(new URL('initial.js',base));
    const {SavesParser:Codec} = await import(new URL('savesparser.js',base));
    systems.push({name:dir,fs:init(create),codec:new Codec(true)});
}

function emit(rule,inputs,args=[]) {
    const d = gui.getDeduction(rule,fs);
    assert(d,'当前无法使用规则「'+rule+'」。');
    assert.equal(d.conditions.length,inputs.length);
    assert.equal(d.replaceNames.length,args.length);
    const indices = inputs.map(p=>fs.propositions.indexOf(p));
    assert(indices.every(i=>i>=0));
    const n = fs.deduct({deductionIdx:rule,conditionIdxs:indices,replaceValues:args});
    return fs.propositions[n];
}
function run(source,spec,row=false) {
    fs.propositions = [];
    const formula = parser.parse(source);
    if (row) fs.addHypothese(formula);
    const target = row ? fs.propositions[0] : null;
    const value = renameQuantifiers({fs,emit,target,formula,spec,canUse,liftUnique});
    assert.equal(show(formula),show(parser.parse(source)),'input was mutated');
    assert.equal(fs.propositions.at(-1),value);
    return value;
}
function replay({name,fs,codec},rows) {
    fs.propositions = [];
    for (const saved of rows) {
        const {from,value}=codec.deserializeProposition(saved);
        if (from) fs.deduct(from);
        else fs.addHypothese(value);
        assert.equal(show(fs.propositions.at(-1).value),saved[0],name+' '+saved[1]?.[0]);
    }
}
const save = (system,codec,macro)=>JSON.parse(codec.serialize({
    formalSystem:system, deductions:macro?[macro]:[], metarules:[], getProps:()=>system.propositions
}));
function restoreAndExpand(fs,codec,save,macro,expected) {
    fs.propositions=[];
    delete fs.deductions[macro];
    codec.deserializeArr(fs,save);
    const source = fs.propositions[0].value;
    fs.propositions=[];
    fs.addHypothese(source);
    fs.deduct({deductionIdx:macro,conditionIdxs:[0],replaceValues:[]},'inline');
    assert.equal(show(fs.propositions.at(-1).value),expected);
}

let passed=0, rejected=0, domainRoundTrips=0;
function check(source,spec,expected,{classicDomain=false}={}) {
    for (const row of [false,true]) {
        const result = run(source,spec,row);
        const goal = row ? expected : '('+source+')<>('+expected+')';
        assert.equal(show(result.value),show(parser.parse(goal)),source+' '+spec);
        if (row) assert.equal(result.from.deductionIdx,'<<.<>1');
        const rows = fs.propositions.map(prop=>serializer.serializeProposition(prop));
        for (const target of systems) {
            if (!classicDomain || target.name==='guided') {
                replay(target,rows);
                continue;
            }
            // Classic dE! itself omits a free x in {x|x@x}. Its concrete
            // expansion differs, but a save must retain the guided proof.
            target.fs.propositions=[];
            target.codec.deserializeArr(target.fs,save(fs,serializer));
            const returned = save(target.fs,target.codec)[6];
            assert.deepEqual(returned,rows);
            replay(systems[0],returned);
            domainRoundTrips++;
        }
        passed++;
    }
}
check('Vx:Ey:f(x)=g(y)','{m,n}','Vm:En:f(m)=g(n)');
check('Vx:Ey:x@y','{.,z}','Vx:Ez:x@z');
check('Vx:Ey:x@y','{y,x}','Vy:Ex:y@x');
check('Vx:Ey:(x@y&y@mcnt1)','{{-1,x},{y,1}}','Vy:Ex:(y@x&x@mcnt1)');
check('Vx:Ey:Vz:(x@y&y@z)','{y,z,x}','Vy:Ez:Vx:(y@z&z@x)');
check('Vx:Ex:Vy:y=x','{{},{},{z,-1}}','Vx:Ex:Vz:z=x');
check('Vx:((Ex:x@a)&x@b)','{u,v}','Vu:((Ev:v@a)&u@b)');
check('Vx:((Ex:x@a)&x@b)','{u}','Vu:((Ex:x@a)&u@b)');
check('~(Vx:x@y)<>((Ex:x@b)|(Vy:y@x))','{{2,t},{-1,s}}','~(Vx:x@y)<>((Et:t@b)|(Vs:s@x))');
check('Vx:(x@{y@a|y=x})','{t}','Vt:(t@{y@a|y=t})');
check('Vx:({x|x@x}=x)','{y}','Vy:({x|x@y}=y)');
check('Vx:({x@x|x=x}=x)','{y}','Vy:({x@y|x=x}=y)');
check('Vy:Ex:({x|x@x}=y)','{x,y}','Vx:Ey:({x|x@y}=x)');
check('Vy:(y@a>(Ex:x@b))','{.,q}','Vy:(y@a>(Eq:q@b))');
check('Vx:Vy:y@a','{z,z}','Vz:Vz:z@a');
check('E!x:x@a','{z}','E!z:z@a');
check('E!x:Vy:x@y','{.,t}','E!x:Vt:x@t');
check('Vx:E!y:x@y','{.,t}','Vx:E!t:x@t');
check('E!x:E!y:x@y','{y,x}','E!y:E!x:y@x');
check('E!x:Ex:x@a','{m,n}','E!m:En:n@a');
check('E!x:({x|x@x}=x)','{y}','E!y:({x|x@y}=y)');
check('E!x:Vy:({x|x@x}=y)','{.,z}','E!x:Vz:({x|x@x}=z)');

// Check permissions after v-prefixed rules have been generated and cached.
// A library granting one unique-existence lemma need not grant the other.
gui.deductions = creative.filter(name=>name!=='.E!cn<>' && name!=='dE!');
assert.throws(()=>run('E!x:x@a','{z}'),/\.E!cn<>/);
assert.throws(()=>run('Vx:E!y:x@y','{.,t}'),/\.E!cn<>/);
check('E!x:Vy:x@y','{.,t}','E!x:Vt:x@t');
gui.deductions = creative.filter(name=>name!=='.<>rE!');
assert.throws(()=>run('E!x:Vy:x@y','{.,t}'),/唯一存在量词内的替换/);
assert.throws(()=>run('Vw:E!x:Vy:x@y','{{-1,t}}'),/唯一存在量词内的替换/);
check('E!x:x@a','{z}','E!z:z@a');
rejected+=4;

// With only the definition, unfold both sides using ordinary 1.0 rules.
gui.deductions = creative.filter(name=>!['.E!cn<>','.<>rE!','.E!cn','.E!'].includes(name));
check('E!x:x@a','{z}','E!z:z@a');
assert.deepEqual(fs.propositions.slice(1,-1).map(p=>p.from.deductionIdx),
    ['dE!','dE!','.Ecn<>','.Vcn<>','.<>r&','.<>t','.<>s','.<>t']);
check('Vx:E!y:x@y','{.,t}','Vx:E!t:x@t');
check('Vx:E!y:x@y','{y,x}','Vy:E!x:y@x');
check('E!x:Ex:x@a','{m}','E!m:Ex:x@a');
check('E!x:x@mcnt1','{mcnt2}','E!mcnt2:mcnt2@mcnt1');
check('E!x:({x|x@a}=x)','{y}','E!y:({x|x@a}=y)');
check('E!x:({x@x|x=x}=x)','{y}','E!y:({x@y|x=x}=y)');
check('E!x:({x|x@x}=x)','{y}','E!y:({x|x@y}=y)',{classicDomain:true});
check('E!x:({x|x@f(x)}=x)','{y}','E!y:({x|x@f(y)}=y)',{classicDomain:true});
check('E!x:({x|x@x}={x@x|x=x})','{y}','E!y:({x|x@y}={x@y|x=x})',{classicDomain:true});
assert.throws(()=>run('E!x:({x|x@x}=y)','{y}'),/捕获/);
gui.enableMIFFT_RP = true;
check('E!x:Vy:x@y','{.,t}','E!x:Vt:x@t');
check('Vw:E!x:Vy:x@y','{{-1,t}}','Vw:E!x:Vt:x@t');
check('E!x:E!y:x@y','{y,x}','E!y:E!x:y@x');
check('E!x:Vy:({x|x@a}=y)','{.,z}','E!x:Vz:({x|x@a}=z)');
check('E!x:Vy:({x|x@x}=y)','{.,z}','E!x:Vz:({x|x@x}=z)',{classicDomain:true});
assert.throws(()=>run('E!x:Vy:({x|x@x}=y)','{.,x}'),/捕获/);
gui.deductions = gui.deductions.filter(name=>name!=='dE!');
assert.throws(()=>run('E!x:Vy:x@y','{.,t}'),/dE!/);
assert.throws(()=>run('E!x:x@a','{z}'),/dE!/);
rejected+=4;
gui.enableMIFFT_RP = false;
gui.deductions = creative;

// Independent two-binder oracle. In this grammar the three possible owners
// of an occurrence are the innermost binder, the outer binder, and neither.
const owner = (v,a,b)=>v===b ? 1 : v===a ? 2 : 0;
for (const a of 'xy') for (const b of 'xy') for (const v of 'xyz')
for (const c of 'xyz') for (const d of 'xyz') {
    if (a===c && b===d) continue;
    const oldOwner=owner(v,a,b), w=[v,d,c][oldOwner];
    const source='V'+a+':E'+b+':'+v+'@a', spec='{'+c+','+d+'}';
    if (owner(w,c,d)!==oldOwner) {
        assert.throws(()=>run(source,spec),/捕获/);
        rejected++;
    } else check(source,spec,'V'+c+':E'+d+':'+w+'@a');
}

for (const [source,spec] of [
    ['Vx:x@y','{y}'],['Vx:Ey:x@y','{y}'],['Vx:Ey:x@y','{z,z}'],
    ['Vx:Ey:x@y','{.,x}'],['Vx:Ex:x@y','{y,z}'],
    ['Vx:(x@{y@a|y=x})','{y}'],['Vx:(x@{y@z|y=x})','{z}'],
    ['E!x:x@y','{y}'],['E!x:Vy:x@y','{.,x}'],
    ['a=b','{x}'],['Vx:x@$0','{z}'],['V#x:#x@a','{z}'],
    ...['{}','{.}','{x}','{z,t}','{. ,t}','{{0,t}}','{{-2,t}}','{{1,t},{-1,r}}',
        '{1}','{01}','{N}','{#a}','{$foo}','{x+y}','{f(t)}','{a,}','t','{{x,y}}','{{1,2}}'].map(spec=>['Vx:x@a',spec])
]) {
    assert.throws(()=>run(source,spec),undefined,source+' '+spec);
    rejected++;
}

for (const [macro,source] of [['HswapNames','Vx:Ey:x@y'],['HswapUnique','E!x:E!y:x@y']]) {
    gui.deductions = creative.filter(name=>!['.E!cn<>','.<>rE!','.E!cn','.E!'].includes(name));
    gui.enableMIFFT_RP = true;
    const expected = show(run(source,'{y,x}',true).value);
    fs.addMacro(macro,'录制*');
    for (const system of systems) {
        const data = save(fs,serializer,macro);
        assert(!JSON.stringify(data[4]).includes('"mcnt"'));
        restoreAndExpand(system.fs,system.codec,data,macro,expected);
        const returned=save(system.fs,system.codec,macro);
        restoreAndExpand(init(),serializer,returned,macro,expected);
    }
    delete fs.deductions[macro];
}
console.log({passed,rejected,domainRoundTrips,replayed:systems.map(s=>s.name)});

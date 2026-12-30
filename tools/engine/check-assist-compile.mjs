// Run with node tools/engine/check-assist-compile.mjs.
// Every trial starts with a clean proof environment. There is no player save.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {compileAssist} from '../../guided/engine/assist-compile.js';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {FSGui} from '../../guided/engine/fs/gui.js';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {SavesParser} from '../../guided/engine/fs/savesparser.js';
import {publishRules} from '../../guided/engine/fs/proof-scope.js';

const parser = new ASTParser(), codec = new SavesParser();
const parse = s => parser.parse(s), show = x => parser.stringifyTight(x);
const access = {cond:true,var:true,msbt:true,reverse:true,iff:true,match:true,tautology:true,rename:true};
const engines = [[initFormalSystem,codec]];
for(const folder of ['deductrium-main','deductrium-20261212/deductrium-main']){
    const legacy = new URL('../../original/'+folder+'/js/fs/', import.meta.url);
    if(!existsSync(legacy))continue;
    const {initFormalSystem:init} = await import(new URL('initial.js',legacy));
    const {SavesParser:Codec} = await import(new URL('savesparser.js',legacy));
    engines.push([init,new Codec()]);
}

function workspace(hyps=[], rules, prefixes='cvu><:') {
    const {fs,arrD} = initFormalSystem(true);
    fs.fastmetarules = prefixes;
    for (const h of hyps) fs.addHypothese(parse(h));
    return Object.assign(Object.create(FSGui.prototype),{
        formalSystem:fs, deductions:rules ?? arrD, unlockedMacro:true, unlockedHyp:true, optionalEnabled:true
    });
}

// Start in an independent kernel. Replay the actual serialized macro body,
// including negative, relative references. Do not rely on a macro's saved
// statement, and verify each public proof row against the same old rules.
function replay({trial,names},kernels=engines) {
    for (const [init,reader] of kernels) {
        const {fs} = init(true);
        fs.fastmetarules = trial.fastmetarules;
        for (const name of names) {
            reader.deserializeDeduction(name,fs,codec.serializeDeduction(trial.deductions[name]));
            const rule = fs.deductions[name];
            fs.propositions = [];
            for (const h of rule.conditions) fs.addHypothese(h);
            for (const step of rule.steps) {
                const conditionIdxs = step.conditionIdxs.map(i=>i<0?fs.propositions.length+i:i);
                fs.deduct({...step,conditionIdxs});
            }
            assert.equal(show(fs.propositions.at(-1).value),show(rule.conclusion));
        }
        fs.propositions = [];
        for (const row of trial.propositions) {
            const {value,from} = reader.deserializeProposition(codec.serializeProposition(row));
            if (from) fs.deduct(from);
            else fs.addHypothese(value);
            assert.equal(show(fs.propositions.at(-1).value),show(row.value));
        }
    }
}

let accepted=0, rejected=0;

function accept(gui,source,goal,tools=access) {
    const result = compileAssist(gui,source,tools);
    assert.equal(result.conclusion,show(parse(goal)),source);
    assert(['d','match','mcpt','mcnt'].includes(result.rows.at(-1).op));
    assert.equal(show(result.trial.propositions.at(-1).value),result.conclusion);
    replay(result);
    accepted++;
    return result;
}
function reject(gui,source,reason,tools=access) {
    const fs = gui.formalSystem;
    const state = () => JSON.stringify([gui.deductions,Object.keys(fs.deductions),fs.propositions,
        fs.fastmetarules,[...fs.consts],[...fs.fns],[...fs.verbs],[...fs.parsedRules]]);
    const before = state();
    assert.throws(()=>compileAssist(gui,source,tools),reason,source);
    assert.equal(state(),before,'failed input changed the live sheet or rules');
    rejected++;
}

// The optional switch applies even when every underlying 1.0 tool is
// available. Previews must never publish a proof or a helper rule.
{
    const gui=workspace();
    gui.optionalEnabled=false;
    for(const source of ['cond A; d a1 A B; d mp 2 1','mcpt A>A','mcnt Vx:x=y {z}','d msbt> p0 p1 1']){
        reject(gui,source,/选修课与辅助工具/);
        assert.throws(()=>compileAssist(gui,source,access,{preview:true}),/选修课与辅助工具/);
    }
}

// Examples at their minimal tool sets. Cached derived rules still
// require their original prefixes and atom permissions at the next attempt.
for (const [op,prefixes,rules,hyps,source,goal] of [
    ['cond','>',['mp'],[],'cond p>q\ncond q>r\ncond p\nd mp 1 3\nd mp 2 4','(p>q)>((q>r)>(p>r))'],
    ['var','v',['a1'],[],'var x; d a1 x@a x@b','Vx:(x@a>(x@b>x@a))'],
    ['match','<',['a4','mp'],['Vx:(x@a>x@b)','t@a'],'match p0 p1','t@b'],
    ['msbt','<',['a8'],['a=b','a@a'],'d msbt> p0 p1 2','a@b'],
    ['iff','<',['.<>i','.<>r>','.<>1'],['p<>q','p>p'],'d msbt> p0 p1 2','p>q']
]) {
    const gui = workspace(hyps,rules,prefixes);
    gui.unlockedMacro = op==='var' || op==='cond';
    gui.unlockedHyp = op==='cond';
    const result = accept(gui,source,goal,{[op]:true});
    assert.equal(result.trial.propositions.length,hyps.length+(op==='iff'?3:op==='match'?2:1));
    reject(gui,source,/解锁/,{...access,[op]:false});
    publishRules(gui.formalSystem,result.trial);
    gui.deductions.push(...result.names);
    gui.formalSystem.fastmetarules = '';
    reject(gui,source,/规则/);
    gui.formalSystem.fastmetarules = prefixes;
    gui.deductions = gui.deductions.filter(n=>n!==rules[0]);
    // mp is a primitive even without a shelf entry. Check a locked axiom
    // instead when the tutorial example depends on mp alone.
    reject(gui,op==='cond'?'cond p; d a1 p q':source,/规则/);
}

const gui = workspace();
const compound='((Vx:x@a)&(a=b))>(Vx:x@a)';
const sameShape=accept(gui,'mcpt '+compound+';mcpt (p&q)>p','(p&q)>p');
assert.equal(sameShape.names.length,1);
assert.equal(show(sameShape.trial.propositions[0].value),show(parse(compound)));
accept(gui,'mcpt $1>($0>$1)','$1>($0>$1)');
accept(gui,'cond $0>$1;cond $0;d mp 1 2','($0>$1)>($0>$1)');
accept(workspace(['$A>$B','$A']),'cond T;d mp p0 p1','T>$B');
accept(workspace(['$A']),'var u;d a7 u','Vu:u=u');
reject(gui,'mcpt p>p',/解锁/,{});
reject(gui,'mcpt (a=b)>(b=a)',/a=b.*b=a/);
reject(gui,'mcpt p>p;d mp 1 99',/第 99 行/);
reject(gui,'mcpt (p&q&r&s&t&a&b&c&d&e&f)>p',/骨架过大/);
reject(gui,'cond $0;d a1 $0 x=y',/具体/);
reject(gui,'cond $$;d a1 p q',/具体|语法/);
reject(workspace(['$0>$1','$0']),'cond x=x;d mp p0 p1',/具体/);
accept(gui,'mcnt Vu:Ex:x@u {.,z}','(Vu:Ex:x@u)<>(Vu:Ez:z@u)');
reject(gui,'mcnt Vu:Ex:x@u {.,u}',/捕获/);
reject(gui,'mcnt Vu:Ex:x@u {.,z}',/解锁/,{});
accept(workspace(['a=b','f(a,a)=g(a,a)']),'d msbt> p0 p1 {1,-1}','f(b,a)=g(a,b)');
accept(workspace(['a=b']),'d msbt< p0 f(a)=g(b) 1','(f(a)=g(b))<>(f(a)=g(a))');
accept(workspace(['a=b']),'d msbt> p0 f(a)=g(a) 2','(f(a)=g(a))<>(f(a)=g(b))');
reject(workspace(['a=b'],['a8','.=s'],'<'),'d msbt> p0 f(a)=g(a) 2',/命题逻辑定理包/);
accept(workspace(['x=y','{x@x|x=x}=x']),'d msbt> p0 p1 -2','{x@y|x=x}=x');
accept(workspace(['x=y','{x|x@x}=x']),'d msbt> p0 p1 0','{x|x@y}=y');
const paired='{f(x)|x@x}={x@x|x=a}',left='{f(x)|x@y}={x@x|x=a}',right='{f(x)|x@x}={x@y|x=a}',both='{f(x)|x@y}={x@y|x=a}';
const pairs=workspace(['x=y',paired]);
accept(workspace(['x=y','{x|x@x}={x@x|x=x}']),'d msbt> p0 p1 2','{x|x@x}={x@y|x=x}');
for(const [pos,expected] of [['1',left],['2',right],['-2',left],['-1',right],['0',both],['{1,-1}',both]]){
    accept(pairs,'d msbt> p0 p1 '+pos,expected);
    accept(pairs,'d msbt> p0 '+paired+' '+pos,'('+paired+')<>('+expected+')');
}
accept(workspace(['y=x',paired]),'d msbt< p0 p1 2',right);
accept(workspace(['x=y','u@{x|x@{x@x|x=x}}']),'d msbt> p0 p1 1','u@{x|x@{x@y|x=x}}');
accept(workspace(['x=y','slot1@{x|x@{x@x|x=x}}']),'d msbt> p0 p1 1','slot1@{x|x@{x@y|x=x}}');
accept(workspace(['x=y',paired],['a4','a8'],'q<'),'d msbt> p0 p1 1',left);
accept(gui,'cond x=y;cond '+paired+';d msbt> 1 2 1','(x=y)>(('+paired+')>('+left+'))');
reject(workspace(['x=y','Vy:('+paired+')']),'d msbt> p0 p1 1',/约束|a8/);
reject(workspace(['x=y','{x|y@x}=a']),'d msbt> p0 p1 1',/约束|a8/);
accept(workspace(['x=y','{x|y@x}=a']),'d msbt> p0 p1 2','{x|y@y}=a');
// No extra rule becomes necessary just because the legacy traversal
// diverges. Both an absent prefix and a missing a4 after va8 must fall
// back to exactly the original local row, with no leaked helper lines.
for(const prefixes of ['<','q<']){
    const restricted=workspace(['x=y',paired],['a8'],prefixes);
    const result=compileAssist(restricted,'d msbt> p0 p1 1',{msbt:true});
    assert.equal(result.conclusion,show(parse(left)));
    assert.deepEqual(result.trial.propositions.slice(2).map(p=>p.from.deductionIdx),['<<a8']);
    replay(result,[engines[0]]);
}
accept(gui,'d msbt>(d&) ((p&q)>(r&s)) 0','((p&q)>(r&s))<>(~(p>~q)>~(r>~s))');
accept(gui,'d msbt>(dS) Vx:S(x)=S(b) 1','(Vx:S(x)=S(b))<>(Vx:(xU{x})=S(b))');
accept(gui,'d msbt>(dS) Vx:S(x)=S(b) 0','(Vx:S(x)=S(b))<>(Vx:(xU{x})=(bU{b}))');
accept(gui,'d msbt>(dS) Vx:S(S(x))=y 2','(Vx:S(S(x))=y)<>(Vx:S(xU{x})=y)');
accept(gui,'d msbt>(d()) (a,b)=(c,d) {1,-1}','((a,b)=(c,d))<>({{a},{a,b}}={{c},{c,d}})');
accept(workspace(['(Ex:((S(x)=S(b))>p))|q']),'d msbt>(dS) p0 1','(Ex:(((xU{x})=S(b))>p))|q');
reject(gui,'d msbt>(dS) {x@a|S(x)=S(b)}=a 1',/集合构造式/);
reject(workspace(['S(x)=xU{x}','Vx:S(x)=S(b)']),'d msbt> p0 p1 1',/没有变化/);
reject(gui,'mcpt (Vx:x)>(Vx:x)',/项和公式/);
reject(gui,'mcpt 0>0',/集合常量/);
const swap='d msbt>(mcpt) ($0&$1)<>($1&$0) ((p&q)>(r&s)) 0';
accept(gui,swap,'((p&q)>(r&s))<>((q&p)>(s&r))');
reject(gui,swap,/解锁/,{iff:true});
reject(gui,swap,/解锁/,{tautology:true});
const nn='d msbt>(mcpt) ~~$0<>$0 ';
accept(gui,nn+'Vx:~~(x=a) 1','(Vx:~~(x=a))<>(Vx:(x=a))');
accept(gui,nn+'~~(~~p&q) -1','~~(~~p&q)<>~~(p&q)');
accept(gui,nn+'~~(~~p&q) {1,-1}','~~(~~p&q)<>(~~p&q)');
accept(gui,nn+'~~~~p 2','~~~~p<>~~p');
const long='(x0&x1&x2&x3&x4&x5&x6&x7&x8&x9&x10&x11)';
const small=accept(gui,nn+'~~'+long+' 1','~~'+long+'<>'+long);
assert.equal(small.names.length,1);
assert(small.trial.deductions[small.names[0]].steps.length<20);
reject(gui,nn+'~~p {1,2}',/没有可改写/);
reject(gui,nn+'~~p {0,1}',/单独填/);
reject(gui,'d msbt>(mp) p 1',/无前提/);
reject(gui,'d msbt>(mcpt) ($0&$1)<>$1 (p&p) 1',/重言式/);
reject(gui,'d msbt>(mcpt) $1<>($1&($0>$0)) p 1',/无法确定/);
reject(gui,'d msbt>(mcpt) ~~#x<>#x ~~p 1',/局部变量/);
const back=workspace(['a=b','f(a)=g(b)'],['a8','.=s'],'<');
const reverse='d msbt< p0 p1 1';
accept(back,reverse,'f(a)=g(a)',{msbt:true,reverse:true});
reject(back,reverse,/\.=s/,{msbt:true,iff:true});
back.deductions=['a8'];
reject(back,reverse,/规则.*\.=s/);
// An unchanged quantified branch requires no rewriting under that binder.
const untouched=workspace(['p<>q','p>(E!x:p)','p>(Vx:Vx:(x@a))']);
for(const i of [1,-2])accept(untouched,'d msbt> p0 p1 '+i,'q>(E!x:p)');
accept(untouched,'d msbt> p0 p2 0','q>(Vx:Vx:(x@a))');
for(const i of [0,2,-1])accept(untouched,'d msbt> p0 p1 '+i,(i?'p':'q')+'>(E!x:q)');
const unique=workspace(['p<>q','p>(E!x:p)']);
unique.deductions=unique.deductions.filter(n=>!['.<>rE!','.E!cn<>'].includes(n));
accept(unique,'mcnt E!x:x@a {z}','(E!x:x@a)<>(E!z:z@a)');
reject(unique,'mcnt E!x:Vy:x@y {.,t}',/唯一存在量词内的替换/);
reject(unique,'d msbt> p0 p1 2',/唯一存在量词内的替换/);
accept(unique,'d msbt> p0 p1 1','q>(E!x:p)');
unique.enableMIFFT_RP=true;
accept(unique,'mcnt E!x:Vy:x@y {.,t}','(E!x:Vy:x@y)<>(E!x:Vt:x@t)');
accept(unique,'mcnt E!x:E!y:x@y {y,x}','(E!x:E!y:x@y)<>(E!y:E!x:y@x)');
accept(unique,'d msbt> p0 p1 2','p>(E!x:q)');
accept(unique,nn+'Vy:E!x:~~(x@y) 1','(Vy:E!x:~~(x@y))<>(Vy:E!x:x@y)');
accept(unique,nn+'E!y:E!x:~~(x@y) 1','(E!y:E!x:~~(x@y))<>(E!y:E!x:x@y)');
// Legacy dE! itself misses this free x. Local logic must still accept
// the valid congruence, and the saved proof must recheck on return.
const expanded=compileAssist(unique,nn+'E!x:~~({x|x@x}=x) 1',access);
assert.equal(expanded.conclusion,show(parse('(E!x:~~({x|x@x}=x))<>(E!x:({x|x@x}=x))')));
replay(expanded,[engines[0]]);
unique.deductions=unique.deductions.filter(n=>n!=='dE!');
reject(unique,'mcnt E!x:x@a {z}',/dE!/);
reject(unique,'d msbt> p0 p1 2',/dE!/);
const fixedPremise=workspace(['Vy:((Vx:x@a)>y@a>y@b)','Vx:x@a','z@a']);
accept(fixedPremise,'match p0 p1 p2','z@b');
reject(workspace(['(Vx:x@a)>p','Vx:x@b']),'match p0 p1',/量词/);
accept(gui,'cond p; d :a1:#,mp 1 q','p>(q>p)');
const position = 'var a; var b; cond a*b=b*a; d a7 (a*b)*(a*b); d msbt> 3 4 ';
accept(gui, position+'4', 'Va:Vb:(a*b=b*a>(a*b)*(a*b)=(a*b)*(b*a))');
accept(gui, position+'-2', 'Va:Vb:(a*b=b*a>(a*b)*(a*b)=(b*a)*(a*b))');
accept(gui, 'var x; var y; cond x=y; cond x*x=x; d msbt> 3 4 0',
    'Vx:Vy:(x=y>(x*x=x>y*y=y))');
accept(gui, 'var a; var b; var e; cond a*b=b*a; cond (a*b)*(b*a)=e; d msbt< 4 5 0',
    'Va:Vb:Ve:(a*b=b*a>((a*b)*(b*a)=e>(a*b)*(a*b)=e))');
accept(gui, 'cond p<>q; cond (~(p&r)<>(p|s)); d msbt> 1 2 0',
    '(p<>q)>((~(p&r)<>(p|s))>(~(q&r)<>(q|s)))');
accept(gui, 'cond p<>q; cond ((q&t)>(r|q)); d msbt< 1 2 -1',
    '(p<>q)>(((q&t)>(r|q))>((q&t)>(r|p)))');
accept(gui, 'cond p<>q; cond Vx:Ey:((x@y&p)>p); d msbt> 1 2 2',
    '(p<>q)>((Vx:Ey:((x@y&p)>p))>(Vx:Ey:((x@y&p)>q)))');
accept(gui, 'cond (x@g)<>p; cond (x@g)&(Vx:(x@g)); d msbt> 1 2 0',
    '((x@g)<>p)>(((x@g)&(Vx:(x@g)))>(p&(Vx:(x@g))))');
accept(gui, 'cond p<>(x@g); cond (Vx:p)&p; d msbt> 1 2 2',
    '(p<>(x@g))>(((Vx:p)&p)>((Vx:p)&(x@g)))');
accept(gui, 'var g;var a;cond Vx:Vy:(x@g>y@g>x*y@g);var b;cond b@g;match 3 5 5;pop;pop;cond a@g;match 4 7;match 4 8',
    'Vg:Va:((Vx:Vy:(x@g>y@g>x*y@g))>(a@g>(a*a)*(a*a)@g))');
accept(gui, 'var g;var a;var c;cond Vx:(x@g>Vy:(y@g>x*y@g));cond (a*c)@g;var b;cond b@g;match 4 5 7',
    'Vg:Va:Vc:((Vx:(x@g>Vy:(y@g>x*y@g)))>((a*c)@g>Vb:(b@g>(a*c)*b@g)))');

// Newly cited premises are imported even after local derivations. Unused
// outer facts are not generalized. Slot 1 after pop is the closed result.
const sheet = workspace(['x=y','y=x','b=t']);
const nested = accept(sheet, 'cond x=z; d .=s 1; var b; cond x=z; d .=t 2 p0; pop; pop; d <a4 3 x',
    '(x=z)>((x=z)>(z=y))');
assert.equal(nested.rows[0].explicit,false);
assert.equal(nested.rows[2].explicit,true);
assert.equal(nested.rows[3].explicit,true);
assert.equal(nested.rows[2].closed,show(parse('Vb:((x=z)>(z=y))')));
assert.equal(nested.trial.propositions.length,4);
assert.deepEqual(nested.trial.propositions.at(-1).from.conditionIdxs,[0]);
accept(sheet, 'cond x=z; d .=s 1; d .=t 2 p0; d .=t 3 p1', '(x=z)>(z=x)');
accept(sheet, 'var x; d a7 x', 'Vx:x=x');
accept(sheet, 'cond x=y; d .=s 1; pop; d mp 1 p0','y=x');
assert.equal(sheet.formalSystem.propositions.length,3);
reject(sheet, 'var b; d .=s p2', /a6/);
reject(sheet, 'cond x=z; d .=s 1; pop; d .=s 2', /第 2 行/);
reject(sheet, 'd msbt> p0 p1 1; d .=s p3', /p3/); // no implicit references to new sheet indices

const pending = compileAssist(gui,'var t; cond t@N',access,{preview:true});
assert.equal(pending.trial,null);
assert.deepEqual(pending.rows.map(r=>[r.id,r.depth,r.value]),[[1,0,'t'],[2,1,'t@N']]);
assert.throws(()=>compileAssist(gui,'cond p; d a1 p q; d mp 1 2',access,{preview:true}),
    e=>e.rows.length===2 && /第 3 行/.test(e.message));

// Ordinary, previously recorded macros are usable. This draft cannot
// refer to its own generated helpers, and a failed tail cannot leak them.
const custom = workspace(['p']);
const prior = accept(custom,'cond p;d a1 p q;d mp 2 1','p>(q>p)');
publishRules(custom.formalSystem,prior.trial);
custom.deductions.push(...prior.names);
const again = compileAssist(custom,'cond q; d Hscope1 p0; d mp 2 1',access);
assert.deepEqual(again.names,['Hscope2']);
assert.equal(again.conclusion,'q>p');
replay({...again,names:['Hscope1','Hscope2']});
reject(custom, 'cond q;d a1 q p;pop;d >Hscope2', /本次自动录制/);
reject(custom, 'cond q;d a1 q p;pop;d mp 1 42', /第 42 行/);
assert.equal(custom.formalSystem.deductions.Hscope2,undefined);

for (const [text,reason] of [
    [position+'5',/没有变化/],
    [position+'1.5',/整数/],
    [position+'9007199254740993',/整数/],
    [position+'1 extra',/改写位置/],
    ['cond p; cond q; d .& 1 2; pop; d .& 1 3',/第 3 行/],
    ['cond x=y; var x; d .=s 1', /a6/],
    ['cond x=y; cond Vy:(x=y); d msbt> 1 2 0',/a8/],
    ['cond Vx:(x@g>Vy:(x=y)); cond y@g; match 1 2',/a4/],
    ['cond Vx:(x@g>x=x); cond y@h; match 1 2',/不匹配/],
    ['cond Vx:(x=x>x@g); cond a=b; match 1 2',/不同的项/],
    ['cond Vx:(p>x=x); cond p; match 1 2',/无法从/],
    ['cond Vx:Vx:(x@g>x=x); cond y@g; match 1 2',/重名/],
    ['cond p>q; cond p; d msbt> 1 2 0',/等价式/],
    ['cond p<>(x@g); cond Vx:(p|x@g); d msbt> 1 2 0',/a6/],
    ['cond (x@g)<>p; cond Ex:p; d msbt< 1 2 1',/a6/],
    ['cond (x@g)<>p; cond Vx:(x@g); d msbt> 1 2 1',/没有可改写/],
    ['cond p<>q; cond p&p; d msbt> 1 2 -3',/没有可改写/],
    ['cond p<>q; cond Vx:Ex:p; d msbt> 1 2 1',/重名/],
    ['cond p<>(x@a); cond E!x:p; d msbt> 1 2 1',/a6/],
    ['cond p; pop',/结论/],
    ['pop; var x; d a7 x',/pop/],
    ['cond p; d a1 p q; pop extra',/pop/],
    ['var x; var x; d a7 x',/新的变量/],
    ['var 0; d a7 0',/新的变量/],
    ['var <>; d a7 x',/新的变量/],
    ['cond V; d a7 x',/语法/],
    ['var x; d .=s 1',/第 1 行/],
    ['cond p; d a1 p q extra',/代入项/],
    ['cond p); d a1 p q',/语法/],
    ['cond p; d a1 p) q',/语法/],
    ['cond p; d <a1 1 ##x',/具体/],
    ['cond $0; d a7 z',/具体/],
    ['cond p; d toString',/保留/],
    ['cond p; d',/完整的规则名/],
    ['cond p; d .',/局部推导.*d \. 重复上一条规则/],
    ['cond p; m hidden',/命令/],
    ['d a1 p q',/请使用/]
]) reject(gui,text,reason);

gui.unlockedHyp = false;
reject(gui,'cond p; d a1 p q',/假设/);
gui.unlockedMacro = false;
reject(gui,'var t; d a7 t',/录制/);
console.log('Forward input:',accepted,'proofs,',rejected,'rejections,',engines.length,'replay kernels.');

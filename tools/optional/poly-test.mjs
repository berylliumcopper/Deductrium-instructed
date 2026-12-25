// Run with node tools/optional/poly-test.mjs [--cold]. No personal save is needed.
import assert from 'node:assert/strict';
import { initFormalSystem } from '../../guided/engine/fs/initial.js';
import { ASTParser } from '../../guided/engine/fs/astparser.js';
import { SavesParser } from '../../guided/engine/fs/savesparser.js';
import { initFormalSystem as initOriginal } from '../../original/deductrium-main/js/fs/initial.js';
import { SavesParser as OriginalCodec } from '../../original/deductrium-main/js/fs/savesparser.js';
import { loadKit, kitRules } from '../../guided/engine/algebra/kit.js';
import { provePolynomial, polynomialKitRules } from '../../guided/engine/algebra/poly.js';

const parser = new ASTParser(), codec = new SavesParser(false), legacy = new OriginalCodec(false);
const parse = s => parser.stringifyTight(parser.parse(s));
const timing = [];
const cold = process.argv.includes('--cold');
const square = '(a+b)*(a+b)=a*a+2*a*b+b*b';
const triple = '(x+y+z)*(x+y+z)=x*x+y*y+z*z+2*(x*y+y*z+z*x)';
const quartic = '(a+b)*(a+b)*(a+b)*(a+b)=a*a*a*a+4*a*a*a*b+6*a*a*b*b+4*a*b*b*b+b*b*b*b';
const six = '(a+b)*(c+d)*(e+f)=a*c*e+a*d*e+b*c*e+b*d*e+a*c*f+a*d*f+b*c*f+b*d*f';
const pell = '(((a+b)+b)*((a+b)+b))+(a*a)=(((a+b)*(a+b))+((a+b)*(a+b)))+((b*b)+(b*b))';
let runs = 0, rejects = 0;

async function suite(domain, numeric, examples) {
    if (cold && examples.length > 1) {
        for (const example of examples) await suite(domain,numeric,[example]);
        return;
    }
    const fs = initFormalSystem(false).fs, old = initOriginal(false).fs;
    const flags = 'vc<>:' + (numeric ? domain === 'N' ? '#' : 'zZ' : '');
    fs.fastmetarules = old.fastmetarules = flags;
    const original = fs.propositions;
    fs.deduct({deductionIdx:'a7',conditionIdxs:[],replaceValues:[parser.parse('keep')]});
    for (const [equation,atoms,variables = atoms?.filter(x=>/^[a-z]/.test(x))] of examples) {
        const opts = {domain,equation,numeric,name:'Trial'+(++runs)};
        const start = performance.now();
        const names = polynomialKitRules(fs,opts);
        const records = await loadKit(domain,names.filter(n=>!fs.deductions[n]));
        for (const [key,body] of Object.entries(records)) {
            codec.deserializeDeduction(key,fs,body);
            legacy.deserializeDeduction(key,old,body);
        }
        const loaded = performance.now();
        const r = provePolynomial(fs,opts);
        const generated = performance.now();
        assert.equal(fs.propositions,original);
        assert.equal(fs.propositions.length,1);
        assert.deepEqual(r.atoms,atoms,equation);
        assert.deepEqual(r.variables,variables,equation);
        const expected = parse(variables.map(x=>'V'+x+':').join('')+'('+atoms.map(x=>x+'@'+domain+'>').join('')+equation+')');
        assert.equal(r.target,expected);
        const record = codec.serializeDeduction(fs.deductions[r.name]);
        assert.ok(record[2].length);
        assert.equal(record[2].length,r.steps);
        const actualKit = r.used.filter(n=>n.startsWith('k')).sort();
        assert.deepEqual(actualKit,names.sort());
        if (!numeric) assert.ok(!r.used.some(n=>/^\.[+-]?\d+[+\-*]/.test(n)));
        if (domain !== 'N') assert.ok(!r.used.some(n=>/\.=r[+*]$/.test(n)));
        if (equation==='5+7=7+5') assert.deepEqual(record[2],[['.+s',[],['5','7']]]);
        // Legacy reads the actual macro body, expands every poly step, then
        // records it anew. Underlying kit proofs are audited by the kit tests.
        legacy.deserializeDeduction(r.name,old,JSON.parse(JSON.stringify(record)));
        old.expandMacroWithDefaultValue(r.name);
        assert.equal(parser.stringifyTight(old.propositions.at(-1).value),expected);
        old.addMacro(r.name+'B','录制*');
        assert.deepEqual(legacy.serializeDeduction(old.deductions[r.name+'B']),record);
        const replay = performance.now();
        const portable = !kitRules(domain).some(k => actualKit.includes(k.name) && !k.portable);
        timing.push({domain,numeric,equation,portable,steps:r.steps,loadMs:Math.round(loaded-start),
            proofMs:Math.round(generated-loaded),oldReplayMs:Math.round(replay-generated)});
    }
}

const core = [
    ['a+b=b+a',['a','b']],
    ['5+7=7+5',['5','7']],
    ['5*7=7*5',['5','7']],
    ['1+a=a+1',['1','a']],
    ['3+0=0+3',['3','0']],
    ['0+a=a',['a']],
    ['1*a=a',['a']],
    ['2+(a+7)=a+(2+7)',['2','a','7']],
    ['x+x=2*x',['x']],
    ['5*a+7*a=(5+7)*a',['5','a','7']],
    [square,['a','b']],
    [triple,['x','y','z']]
];
await suite('N',false,[...core,[pell,['a','b']],[six,['a','b','c','d','e','f']],['1*x+0*y=x',['x','0','y']]]);
await suite('N',true,[...core,['2+(a+7)=a+9',['2','a','7']],['5*a+7*a=12*a',['5','a','7']],
    ['5*7*x=35*x',['5','7','x']],[quartic,['a','b']]]);
await suite('Z',false,[['y+x=x+y',['y','x']],['a-a=+0',['a','+0']],['x-(y-z)=x-y+z',['x','y','z']],
    ['x*(y-+0)=x*y',['x','y','+0']],['(x+y)*(x-y)=x*x-y*y',['x','y']],
    ['(x-y)*(x-y)=x*x-+2*x*y+y*y',['x','y']],
    ['(x-y)*(y-z)*(z-x)=(x-z)*(y-x)*(y-z)',['x','y','z']]]);
await suite('Z',true,[['+5*x++7*x=+12*x',['+5','x','+7']],['-2*x++2*x=+0',['-2','x','+2']],
    ['+7*x-+2*x=+5*x',['+7','x','+2']],['+2*x-+3*x=-1*x',['+2','x','+3']]]);
await suite('Q',false,[['z*(y+x)=x*z+z*y',['z','y','x']],['a*(0q-b)+b*a=0q',['a','0q','b']],
    ['(x+y)*(x+y)=x*x+2q*x*y+y*y',['x','y']]]);
await suite('R',false,[['x-(y-z)=x-y+z',['x','y','z']],
    ['(a+b)*(c+d)=(a*c+b*d)+(a*d+b*c)',['a','b','c','d']]]);

const fs = initFormalSystem(false).fs;
fs.fastmetarules = 'vc<>:';
for (const [domain,equation,numeric = false] of [
    ['N','2+(a+7)=a+9'],['N','5*a+7*a=12*a'],['N','5*a+7*a=12*a',true],
    ['N','5+7=12'],['N','a-b=b-a'],['N','x+x=3*x'],['N','(a+b)*(a+b)=a*a+a*b+b*b'],
    ['N','-a=-a'],['Q','a/a=1q'],['Q','5q*x+7q*x=12q*x',true],['Z','+5*x++7*x=+12*x',true],
    ['Z','a*a=b*b'],['R','x-y=y-x'],['R','(x+y)*(x-y)=x*x+y*y'],['R','x+0=x'],
    ['N','a@N>a=a'],['N','Va:a=a'],['N','a^2=a*a'],['N','(x+y)*'.repeat(8)+'x=x']
]) {
    assert.throws(()=>provePolynomial(fs,{domain,equation,numeric,name:'Rejected'}),undefined,equation);
    assert.equal(fs.deductions.Rejected,undefined);
    rejects++;
}
assert.throws(()=>provePolynomial(fs,{domain:'N',equation:'x+x=2*x',name:'NoKit'}));
assert.equal(fs.propositions.length,0);
assert.equal(fs.deductions.NoKit,undefined);
console.table(timing);
console.log('Replayed',runs,'poly macros with their kit rules in both kernels and checked',rejects,'rejections.');
console.log('The portable column reports compatibility of the underlying kit proofs.');

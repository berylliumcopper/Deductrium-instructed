// node tools/optional/kit-check.mjs [--guided|--survival|--creative] [N Z Q R]
// Only the DOM is skipped. For native expansion we run the legacy entr command,
// which selects its own permissions and temporarily replaces the theorem sheet.
import assert from 'node:assert/strict';
import { kitRules, loadKit } from '../../guided/engine/algebra/kit.js';
import { ASTParser } from '../../guided/engine/fs/astparser.js';
import { initFormalSystem } from '../../guided/engine/fs/initial.js';
import { SavesParser } from '../../guided/engine/fs/savesparser.js';
import { initFormalSystem as initOriginal } from '../../original/deductrium-main/js/fs/initial.js';
import { SavesParser as OriginalCodec } from '../../original/deductrium-main/js/fs/savesparser.js';
import { FSGui } from '../../original/deductrium-main/js/fs/gui.js';
import { FSCmd } from '../../original/deductrium-main/js/fs/cmd.js';

const args = process.argv.slice(2);
const selected = args.filter(x=>'NZQR'.includes(x));
const run = mode => !args.some(x=>x.startsWith('--')) || args.includes('--'+mode);
const parser = new ASTParser();
const tight = v => parser.stringifyTight(v);
const last = s => '⊢' + tight(s.propositions.at(-1).value);
const ms = since => Math.round(performance.now()-since);
const full = 'cvuqe><:#zZQR';

function claims(D) {
    const numeral = n => D==='Z' ? '+'+n : n+({N:'',Q:'q',R:'r'})[D];
    const [zero,one,two] = [0,1,2].map(numeral);
    function all(count,term) {
        const names = [...'xyz'].slice(0,count);
        const q = names.map(x=>'V'+x+':').join('');
        const assumptions = names.map(x=>x+'@'+D+'>').join('');
        return tight(parser.parse('⊢'+q+'('+assumptions+term+')'));
    }
    const double = all(1,'x+x='+two+'*x');
    if (D==='N') return {Double:double};
    return {
        Zero:all(0,zero+'@'+D), One:all(0,one+'@'+D), Double:double,
        Add:all(2,'(x+y)@'+D), Mul:all(2,'(x*y)@'+D), Sub:all(2,'(x-y)@'+D),
        AddComm:all(2,'x+y=y+x'), MulComm:all(2,'x*y=y*x'),
        AddAssoc:all(3,'(x+y)+z=x+(y+z)'), MulAssoc:all(3,'(x*y)*z=x*(y*z)'),
        Dist:all(3,'x*(y+z)=x*y+x*z'), ZeroAdd:all(1,zero+'+x=x'),
        ZeroMul:all(1,zero+'*x='+zero), OneMul:all(1,one+'*x=x'),
        Restore:all(2,'y+(x-y)=x'), Cancel:all(3,'x+y=x+z>y=z'),
        ...D==='R' ? {Neg:all(1,'x+(0r-x)=0r'),SubNeg:all(2,'x-y=x+(0r-y)'),Self:all(1,'x-x=0r')} : {}
    };
}

function checkGuided(rules,bodies) {
    const s = initFormalSystem(false).fs;
    const codec = new SavesParser(false);
    s.fastmetarules = full;
    for (const {name,formula,builtin} of rules) {
        if (builtin) {
            assert.equal(tight(s.deductions[name].value),formula);
            continue;
        }
        const body = bodies[name];
        // Re-record the complete expansion. A changed final formula, a
        // leaked lemma reference or a spurious local name fails the comparison.
        codec.deserializeDeduction(name,s,body);
        s.expandMacroWithDefaultValue(name);
        assert.equal(last(s),formula,name);
        assert.equal(s.propositions.length,body[2].length);
        s.addMacro('Recorded'+name,'录制*');
        assert.deepEqual(codec.serializeDeduction(s.deductions['Recorded'+name]),body);
        s.deductions[name].steps[0].deductionIdx = 'BrokenStep';
        assert.throws(()=>s.expandMacroWithDefaultValue(name));
        delete s.deductions[name];
        delete s.deductions['Recorded'+name];
    }
}

function checkOriginal(creative,rules,bodies) {
    const codec = new OriginalCodec(creative);
    let ok = 0, rejected = 0;
    for (const {name,formula,builtin,portable} of rules) {
        const s = initOriginal(creative).fs;
        if (builtin) {
            assert.equal(tight(s.deductions[name].value),formula);
            continue;
        }
        const body = bodies[name];
        const permissions = creative ? full : 'cvuqe><:#zZ';
        s.fastmetarules = permissions;
        codec.deserializeArr(s, [[],[],[],[],{[name]:body},[name],[]]);
        const gui = Object.assign(Object.create(FSGui.prototype), {
            formalSystem:s, deductions:[name], metarules:[], cmdBtns:[],
            hintText:{}, actionInput:{}, isMobile:true, unlockedMacro:true, skipRendering:true
        });
        const command = gui.cmd = Object.assign(Object.create(FSCmd.prototype), {gui,cmdBuffer:[],escClear:true});
        assert(gui.getDeduction(name));
        // A simple call trusts the saved signature, even if a step is bad.
        // Always check the entire expanded proof as well.
        s.deduct({deductionIdx:name,replaceValues:[],conditionIdxs:[]});
        assert.equal(last(s),formula);
        function enter() {
            command.escClear = true;
            command.cmdBuffer = ['entr',name];
            command.execCmdBuffer();
            assert.equal(s.fastmetarules,permissions);
            return command.cmdBuffer.length===3 && s.propositions.length===body[2].length && last(s)===formula;
        }
        s.deductions[name].steps[0].deductionIdx = 'BrokenStep';
        assert(!enter(),name+' accepted a damaged proof');
        s.deductions[name].steps[0].deductionIdx = body[2][0][0];
        const works = enter();
        assert.equal(works,portable,name+' '+gui.hintText.innerText);
        if (!works) {
            rejected++;
            continue;
        }
        const saved = JSON.parse(codec.serialize(gui));
        assert.deepEqual(saved[4],{[name]:body});
        assert.deepEqual(saved[6].map(row=>row[0]),[formula.slice(1)]);
        const reloaded = initOriginal(creative).fs;
        reloaded.fastmetarules = permissions;
        codec.deserializeArr(reloaded,saved);
        reloaded.deduct({deductionIdx:name,replaceValues:[],conditionIdxs:[]});
        assert.equal(last(reloaded),formula);
        assert.equal(reloaded.propositions.length,2);
        ok++;
    }
    console.log(creative?'creative':'survival',{ok,rejected});
}

for (const D of selected.length ? selected : 'NZQR') {
    const rules = kitRules(D);
    const before = performance.now();
    const bodies = await loadKit(D);
    const loadMs = ms(before);
    const generated = rules.filter(r=>!r.builtin);
    assert.deepEqual(Object.keys(bodies),generated.map(r=>r.name));
    assert.deepEqual(Object.fromEntries(generated.map(r=>[r.law,r.formula])),claims(D));
    assert.equal(rules.length-generated.length,D==='N'?23:0);
    assert.equal(generated.filter(r=>r.portable).length,D==='R'?6:generated.length);
    const one = generated.at(-1).name;
    assert.deepEqual(await loadKit(D,[one]),{[one]:bodies[one]});
    const counts = Object.values(bodies).map(body=>body[2].length);
    console.log(D,{loadMs,records:counts.length,longest:Math.max(...counts)});
    if (run('guided')) checkGuided(rules,bodies);
    if (run('survival')) checkOriginal(false,rules,bodies);
    if (run('creative')) checkOriginal(true,rules,bodies);
    console.log(D,'ok',ms(before),'ms');
}

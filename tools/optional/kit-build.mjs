// node tools/optional/kit-build.mjs [--check]
// Regenerate the proof assets, or compare them against a fresh, checked build.
import {tables} from './kit-source.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {RuleParser} from '../../guided/engine/fs/metarule.js';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {writeBundle,writeCatalog} from './kit-package.mjs';
import assert from 'node:assert/strict';

const parser = new ASTParser();
const tight = v => parser.stringifyTight(v);
const parse = v => parser.parse(v);
const ruleParser = new RuleParser();

function system() {
    const s = initFormalSystem(false).fs;
    s.fastmetarules = 'cvuqe><:#zZQR';
    return s;
}

function replay(s,lines) {
    s.removePropositions();
    for (const line of lines) {
        const [cmd,rule,...args] = line.split(' ');
        try {
            switch(cmd) {
                case 'hyp': s.addHypothese(parse(rule)); break;
                case 'm': s.addMacro(rule,'录制*'); break;
                case 'd': {
                    const d = s.generateDeduction(rule);
                    assert(d,'Unknown '+rule);
                    s.deduct({deductionIdx:rule,conditionIdxs:args.splice(0,d.conditions.length).map(Number),
                        replaceValues:args.map(parse)});
                    break;
                }
                default: throw Error(cmd);
            }
        } catch(e) {
            console.error(lines.at(-1),line,s.propositions.slice(-2).map(p=>tight(p.value)));
            throw e;
        }
    }
}
function prepare(s,roots) {
    const known = new Set(), prim = new Set();
    function visit(name) {
        if (known.has(name)) return;
        const lines = tables.get(name);
        if (!lines) { prim.add(name); return; }
        known.add(name);
        function walk([op,...rest]) { if (rest.length) rest.forEach(walk); else visit(op); }
        for(const line of lines) if (line.startsWith('d ')) walk(ruleParser.parse(line.split(' ')[1]));
        replay(s,lines);
    }
    roots.forEach(visit);
    console.log(known.size,'tables',Array.from(prim).filter(n=>/^d[QZR]|^\..*@Z|^\.Z/.test(n)));
    return known;
}


// Flatten named teaching lemmas into a DAG of native rule applications. Memoize
// only closed proofs built on the same, empty set of hypotheses.
function compact(s, roots, privateNames) {
    const pool = [], done = new Map(), inspect = new Map();
    function needsInline(name) {
        if (!inspect.has(name)) {
            const atoms = [];
            s.getAtomDeductionTokens(name,atoms);
            inspect.set(name,atoms.some(a=>privateNames.has(a)));
        }
        return inspect.get(name);
    }
    function prove(step,value) {
        const key = tight(value);
        if (done.has(key)) return done.get(key);
        if (!needsInline(step.deductionIdx)) {
            done.set(key,pool.length);
            pool.push({value,from:step});
            return pool.length-1;
        }
        const ids = step.conditionIdxs.slice();
        s.propositions = ids.map(i=>pool[i]);
        s.deduct({...step,conditionIdxs:ids.map((_,i)=>i)},'inline');
        const expanded = s.propositions;
        assert.equal(tight(expanded.at(-1).value),key);
        assert.notEqual(expanded.at(-1).from?.deductionIdx,step.deductionIdx);
        function row(i) {
            if (ids[i]!=null) return ids[i];
            const {value,from} = expanded[i];
            return ids[i] = prove({...from,conditionIdxs:from.conditionIdxs.map(row)},value);
        }
        return row(expanded.length-1);
    }
    const ends = {};
    for (const name of roots) {
        const d = s.deductions[name];
        assert.equal(d.conditions.length + d.replaceNames.length,0,name);
        ends[name] = prove({deductionIdx:name,conditionIdxs:[],replaceValues:[]},d.conclusion);
        console.log(name,ends[name],pool.length);
    }
    const steps = pool.map(({from})=>[from.deductionIdx,from.conditionIdxs,from.replaceValues.map(v=>tight(v).replaceAll('##','#local'))]);
    return {ends,steps};
}

for (const D of 'NZQR') {
    const roots = [...tables.keys()].filter(n=>n.startsWith('k'+D));
    const s = system();
    const start = performance.now();
    const privateNames = prepare(s,roots);
    const signatures = Object.fromEntries(roots.map(name=>[name,tight(s.deductions[name].value)]));
    console.log('ready',Math.round(performance.now()-start));
    const data = compact(s,roots,privateNames);
    console.log('flattened',Math.round(performance.now()-start));
    writeBundle(D,s,{signatures,...data});
}
writeCatalog();

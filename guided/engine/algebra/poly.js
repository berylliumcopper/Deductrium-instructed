import { ASTParser } from '../fs/astparser.js';
import { planPolynomial, terms } from './poly-proof.js';

const digits = {
    N: /^(0|[1-9]\d*)$/,
    Z: /^([+]0|[+-][1-9]\d*)$/,
    Q: /^[+-]?(0|[1-9]\d*)(\.\d+)?q$/,
    R: /^[+-]?(0|[1-9]\d*)(\.\d+)?r$/
};
const numericPermission = { N: '#', Z: 'Z' };
const sizeError = '式子过长。请把等式分成几段，分别证明后再使用等式传递律。';

function readEquation(fs, parser, domain, equation, variables) {
    if (!Object.hasOwn(digits,domain)) throw Error('请选择数系 N、Z、Q 或 R。');
    if (typeof equation !== 'string' || !equation.trim()) throw Error('请输入一个等式。');
    if (equation.length > 512) throw Error(sizeError);
    const ctx = terms(domain), leaves = new Set();
    const tree = parser.parse(equation.replace(/\s+/g,' '));
    if (tree.type !== 'sym' || tree.name !== '=') throw Error('请只输入等式，命令会自动补出全称量词和所属条件。');
    function read(t,depth) {
        if (depth > 32) throw Error(sizeError);
        if (t.type === 'sym' && ['+','-','*'].includes(t.name)) {
            if (t.name === '-' && domain === 'N') throw Error('自然数化简只支持加法和乘法。');
            return ctx.term(t.name,read(t.nodes[0],depth+1),read(t.nodes[1],depth+1));
        }
        if (t.type !== 'replvar') throw Error('只支持变量、数字和加减乘。平方请写成 a*a。');
        const x = t.name;
        if (!digits[domain].test(x)) {
            if (/^[+\-]?\d/.test(x)) throw Error('数字应使用本数系的写法，例如 ' + ctx.two.text + '。');
            if (/^[-+]/.test(x)) throw Error('请把相反数写成 ' + ctx.zero.text + '-a。');
            if (!/^[\p{L}_][\p{L}\p{N}_']*$/u.test(x) || fs.assert.isConst(x) || x in Object.prototype)
                throw Error('不能将 ' + x + ' 作为变量。');
        }
        const leaf = ctx.term(x);
        leaves.add(leaf);
        return leaf;
    }
    const [left,right] = tree.nodes.map(t => read(t,0));
    if (leaves.size > 10) throw Error(sizeError);
    const ordered = [...leaves];
    const vars = ordered.filter(t => !t.number).map(t => t.text);
    variables ??= vars;
    if (!Array.isArray(variables) || vars.length !== variables.length || !vars.every(x => variables.includes(x)))
        throw Error('全称变量需列出等式中出现的每个字母，数字不列入其中。');
    return { ctx, tree, left, right, leaves: ordered, variables };
}

// Lift a step under exactly the same quantifiers and implications as the
// target. Using v/c on a large user macro would recursively rebuild its
// proof. Bring closed kit theorems into scope via a6/a1 instead.
function record(fs, parser, domain, variables, atoms, result, tree, name) {
    const premises = atoms.map(t => t.text + '@' + domain);
    const v = 'v'.repeat(variables.length), prefix = v + 'c'.repeat(atoms.length);
    const context = [...variables,...premises];
    const used = new Set(), outputs = new Map(), parsed = new Map(), rows = new Map();
    function parse(s) {
        if (!parsed.has(s)) parsed.set(s,parser.parse(s));
        return parsed.get(s);
    }
    function deduct(rule, refs = [], args = []) {
        const key = JSON.stringify([rule, refs, args]);
        if (outputs.has(key)) return outputs.get(key);
        if (outputs.size >= 6000) throw Error(sizeError);
        const idx = fs.deduct({ deductionIdx: rule, conditionIdxs: refs, replaceValues: args.map(parse) });
        used.add(rule);
        outputs.set(key,idx);
        return idx;
    }
    function assumption(i) {
        const p = v + 'c'.repeat(i);
        let idx = deduct(p+'.i',[],[...variables,...premises.slice(0,i+1)]);
        for (let j = premises.length-1; j > i; j--)
            idx = deduct(p+'c<a1',[idx],[premises[j]]);
        return idx;
    }
    const lifted = new Map();
    function closed(row) {
        const rule = row.closed;
        if (!lifted.has(rule)) {
            const binders = Array.from('xyz'.slice(0,row.args.length));
            let idx = row.schema ? deduct('v'.repeat(binders.length)+rule,[],[...binders,...binders]) : deduct(rule);
            // Rename bound variables before supplying a parameter like y+z
            // in place of x in Vx:Vy:Vz:... . No capture is permitted.
            for (let i = 1; i < row.args.length; i++) {
                if (!variables.includes('xyz'[i])) continue;
                let fresh = 'poly' + i;
                while (variables.includes(fresh)) fresh += '_';
                idx = deduct('v'.repeat(i)+'.Vcn',[idx],[fresh]);
            }
            for (const x of [...variables].reverse()) idx = deduct('<a6',[idx],[x]);
            for (const h of [...premises].reverse()) idx = deduct(v+'<a1',[idx],[h]);
            lifted.set(rule,idx);
        }
        let idx = lifted.get(rule);
        for (const t of row.args) idx = deduct(prefix+'<a4',[idx],[t.text]);
        for (const h of row.refs) idx = deduct(prefix+'mp',[idx,emit(h)]);
        return idx;
    }
    function emit(row) {
        if (rows.has(row)) return rows.get(row);
        const idx = row.via ? emit(row.via) : row.hyp ? assumption(atoms.indexOf(row.hyp))
            : row.closed ? closed(row)
            : deduct(prefix+row.rule, row.refs.map(emit), row.refs.length ? row.args : [...context,...row.args]);
        rows.set(row,idx);
        return idx;
    }
    // A single natural-number law already has the desired curried form.
    // E.g. the entire certificate for 5+7=7+5 is just ".+s 5 7".
    const direct = result.schema && result.args.length === atoms.length
        && result.args.every((t,i) => atoms[i] === t);
    const idx = direct ? deduct(v+result.closed,[],[...variables,...atoms.map(t=>t.text)]) : emit(result);
    const target = parser.stringifyTight(parser.parse(variables.map(x=>'V'+x+':').join('')
        + '(' + premises.map(h=>h+'>').join('') + parser.stringifyTight(tree) + ')'));
    if (idx !== fs.propositions.length-1 || parser.stringifyTight(fs.propositions[idx].value) !== target)
        throw Error('生成的证明与输入的等式不一致，未写入工作台。');
    fs.addMacro(name,'录制*');
    return { target, steps: fs.propositions.length, used: [...used] };
}

function prepare(fs,{ domain, equation, numeric = false, variables }) {
    const parser = new ASTParser();
    const input = readEquation(fs,parser,domain,equation,variables);
    const fast = numeric && !!numericPermission[domain] && fs.fastmetarules.includes(numericPermission[domain]);
    const plan = planPolynomial(input.ctx,input.left,input.right,input.leaves,fast);
    return { parser, input, plan };
}

// Dependency discovery requires neither a stub rule nor an unverified axiom.
export function polynomialKitRules(fs, options) {
    const { plan } = prepare(fs,options);
    const rules = new Set(), seen = new Set();
    function visit(row) {
        if (seen.has(row)) return;
        seen.add(row);
        if (row.closed?.startsWith('k')) rules.add(row.closed);
        if (row.via) visit(row.via);
        else row.refs?.forEach(visit);
    }
    visit(plan.result);
    return [...rules];
}

/**
 * Record a theorem in a temporary old-kernel system containing the selected
 * kit. Leave the active table untouched. No additional named lemmas are saved.
 */
export function provePolynomial(fs,options) {
    const { domain, name } = options;
    if (typeof name !== 'string' || !name || name in fs.deductions)
        throw Error('请使用一个尚未占用的定理名。');
    const { parser, input, plan } = prepare(fs,options);
    const old = fs.propositions;
    try {
        fs.propositions = [];
        const saved = record(fs,parser,domain,input.variables,plan.atoms,plan.result,input.tree,name);
        return { name, domain, variables: input.variables, atoms: plan.atoms.map(t=>t.text), mode: plan.mode, ...saved };
    } finally {
        fs.propositions = old;
    }
}

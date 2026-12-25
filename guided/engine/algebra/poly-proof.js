// Polynomial identities are compiled to small proof DAGs. The normal form only
// guides the search. Every transformation below still needs a deduction.
const natural = {
    Add: '.+@N', Mul: '.*@N', AddComm: '.+s', MulComm: '.*s',
    AddAssoc: '.+a', MulAssoc: '.*a', Dist: '.*+d', LeftDist: '.+*d',
    Zero: 'apn1', ZeroAdd: '.0+', ZeroMul: '.0*'
};
const lawName = { '+': 'Add', '*': 'Mul', '-': 'Sub' };
const identity = x => ({ l: x, r: x });
const edge = (l, r, p) => ({ l, r, p });
const step = (rule, refs = [], args = []) => ({ rule, refs, args });
const tooLarge = () => { throw Error('展开式过大。请分组证明较小的等式，再用等式代换合并。'); };

export function terms(domain) {
    const memo = new Map();
    function term(op, l, r) {
        const text = l ? '(' + l.text + op + r.text + ')' : op;
        if (text.length > 4096 || memo.size > 16000) tooLarge();
        if (!memo.has(text)) memo.set(text, {
            text, op: l ? op : null, l, r,
            signed: op === '-' || !!(l?.signed || r?.signed),
            number: !l && /^[+\-]?\d/.test(text)
        });
        return memo.get(text);
    }
    const digit = n => term(domain === 'Z' ? (n < 0 ? '' : '+') + n :
        String(n) + ({ N: '', Q: 'q', R: 'r' }[domain]));
    return {
        domain, term, digit, zero: digit(0), one: digit(1), two: digit(2),
        plus: (x,y) => term('+',x,y), times: (x,y) => term('*',x,y)
    };
}

// Cheap preflight. Keep different numerals independent unless the selected
// proof strategy actually has a rule for combining them.
function polynomial(t, ctx, mode) {
    const { zero, one, two } = ctx;
    let degreeSum = 0;
    function expand(u) {
        if (!u.op) {
            if (u === zero) return [];
            if (u === one) return [[1n, []]];
            if (mode === 'numeric' && u.number) return [[BigInt(u.text), []]];
            return [[1n, [u.text]]];
        }
        const a = expand(u.l), b = expand(u.r);
        let out;
        if (u.op !== '*') {
            out = [...a, ...(u.op === '+' ? b : b.map(([n,f]) => [-n, f]))];
        } else if (mode === 'double' && (u.l === two || u.r === two)) {
            const rest = u.l === two ? b : a;
            out = [...rest, ...rest];
        } else {
            if (a.length * b.length > 64) tooLarge();
            out = a.flatMap(([n,f]) => b.map(([m,g]) => [n*m, [...f,...g]]));
        }
        if (out.length > 64) tooLarge();
        for (const [,f] of out) degreeSum += 1 + f.length;
        if (degreeSum > 2400) tooLarge();
        return out;
    }
    const coeffs = new Map();
    for (const [n, factors] of expand(t)) {
        const key = factors.sort().join(',');
        coeffs.set(key, (coeffs.get(key) || 0n) + n);
    }
    return [...coeffs].filter(([,v]) => v).sort().join(';');
}

export function planPolynomial(ctx, left, right, leaves, numeric) {
    const { domain, term, digit, zero, one, two, plus, times } = ctx;
    const modes = ['formal'];
    if (leaves.includes(two)) modes.push('double');
    const pureNumber = leaves.every(x => x.number);
    if (numeric && !pureNumber) modes.push('numeric');
    const mode = modes.find(m => polynomial(left, ctx, m) === polynomial(right, ctx, m));
    if (!mode) {
        if (numeric && pureNumber)
            throw Error('纯数字计算请直接使用快算命令，例如 ' + (domain === 'N' ? 'd .5+7' : 'd .+5++7') + '。');
        let why = '请检查两边的项与系数。';
        if (!numeric && leaves.some(x => x.number))
            why += domain === 'N' || domain === 'Z' ? '合并数字系数需要本数系的快算规则。'
                : '这里可以用数字代入运算律，不能做本数系的具体数值计算。';
        throw Error('当前已通过的题目不能给出这个公式。' + why);
    }
    const members = new Map(), numberSources = new Map(), reverse = new Map();
    const name = op => lawName[op];

    function law(rule, ...args) {
        if (domain === 'N' && natural[rule]) {
            const schema = natural[rule];
            if (!args.length) return step(schema);
            return { closed: schema, schema: true, args, refs: args.map(member) };
        }
        return { closed: 'k' + domain + rule, args, refs: args.map(member) };
    }
    const swapOne = row => step('<<a8', [step('.=s', [step('d1')]), row], ['0']);
    function member(t) {
        if (members.has(t)) return members.get(t);
        let row;
        if (t.op) row = law(name(t.op), t.l, t.r);
        // An input numeral used as a parameter is treated just like a
        // variable. A fixed constant in ZeroAdd, OneMul or Double is not
        // one of that rule's arguments. Internal zeros and ones introduced
        // during arithmetic are proved separately, not added to the inputs.
        else if (leaves.includes(t)) row = { hyp: t };
        else if (t === zero) row = law('Zero');
        else if (t === one) row = domain === 'N'
            ? swapOne(step('mp', [step('<a4', [step('apn2')], ['0']), law('Zero')]))
            : law('One');
        else row = { hyp: t };
        members.set(t, row);
        return row;
    }
    function proof(e) {
        return e.p ??= step('a7', [], [e.l.text]);
    }
    function sym(e) {
        if (e.l === e.r) return e;
        if (reverse.has(e)) return reverse.get(e);
        const back = edge(e.r, e.l, step('.=s', [proof(e)]));
        reverse.set(back, e);
        reverse.set(e, back);
        return back;
    }
    function chain(...es) {
        return es.reduce((a,b) => {
            if (a.r !== b.l) throw Error('多项式中间式不匹配。');
            if (a.l === b.r) return identity(a.l);
            if (a.l === a.r) return b;
            if (b.l === b.r) return a;
            return edge(a.l, b.r, step('.=t', [proof(a), proof(b)]));
        });
    }
    // The original .=r+ and .=r* arrive with the natural-number kit.
    // Other domains can also be played independently. Replace one occurrence
    // on the right of a reflexive equality to avoid needing that purchase.
    function count(t,x) {
        return t === x ? 1 : t.op ? count(t.l,x) + count(t.r,x) : 0;
    }
    function congr(op,a,b) {
        const l = term(op,a.l,b.l), r = term(op,a.r,b.r);
        if (l === r) return identity(l);
        if (domain === 'N' && op !== '-')
            return edge(l,r,step('.=r' + op, [proof(a),proof(b)]));
        let p = proof(identity(l));
        if (a.l !== a.r) p = step('<<a8', [proof(a),p], [String(2 + count(b.l,a.l))]);
        if (b.l !== b.r) p = step('<<a8', [proof(b),p], ['-1']);
        return edge(l,r,p);
    }
    const comm = (op,a,b) => edge(term(op,a,b),term(op,b,a),law(name(op)+'Comm',a,b));
    const assoc = (op,a,b,c) => edge(term(op,term(op,a,b),c),term(op,a,term(op,b,c)),
        law(name(op)+'Assoc',a,b,c));
    const dist = (x,y,z) => edge(times(x,plus(y,z)),plus(times(x,y),times(x,z)),law('Dist',x,y,z));
    function leftDist(x,y,z) {
        if (domain === 'N')
            return edge(times(plus(x,y),z),plus(times(x,z),times(y,z)),law('LeftDist',x,y,z));
        return chain(comm('*',plus(x,y),z), dist(z,x,y), congr('+',comm('*',z,x),comm('*',z,y)));
    }
    function unit(op,x,y) {
        if (x === zero) return edge(term(op,x,y), op === '+' ? y : zero, law('Zero'+name(op),y));
        if (x !== one || op !== '*') return;
        if (domain !== 'N') return edge(times(one,y),y,law('OneMul',y));
        const succ = step('<<.S*', [law('Zero'), member(y)]);
        const sub = step('<<a8', [law('ZeroMul',y),succ], ['0']);
        return edge(times(one,y),y,swapOne(step('.=t',[sub,law('ZeroAdd',y)])));
    }
    function units(op,x,y) {
        const left = unit(op,x,y);
        if (left) return left;
        const right = unit(op,y,x);
        if (right) return chain(comm(op,x,y),right);
    }

    // A merge of already sorted, right-associated tails, shared across both
    // sides of the equality. Distribution reuses the same product cache.
    function normalizer(opaque = new Set(), collect = false) {
        const cache = new Map(), merged = new Map();
        const split = (op,t) => !opaque.has(t) && t.op === op;
        const head = (op,t) => split(op,t) ? t.l : t;
        const key = (op,t) => {
            if (collect && op === '+') {
                while (t.op === '*' && t.l.number) t = t.r;
                if (t.number) return '';
            }
            return (t.number ? '0' : '1') + t.text;
        };
        function merge(op,a,b) {
            const t = term(op,a,b);
            if (merged.has(t)) return merged.get(t);
            const e = units(op,a,b) || combine(op,a,b);
            merged.set(t,e);
            return e;
        }
        function combine(op,a,b) {
            if (op === '*' && (split('+',a) || split('+',b))) {
                const d = split('+',b) ? dist(a,b.l,b.r) : leftDist(a.l,a.r,b);
                const x = d.r.l, y = d.r.r;
                const e = congr('+',merge('*',x.l,x.r),merge('*',y.l,y.r));
                return chain(d,e,merge('+',e.r.l,e.r.r));
            }
            if (key(op,head(op,a)) > key(op,head(op,b)))
                return chain(comm(op,a,b),merge(op,b,a));
            if (!split(op,a)) return identity(term(op,a,b));
            return chain(assoc(op,a.l,a.r,b),congr(op,identity(a.l),merge(op,a.r,b)));
        }
        function normalize(t) {
            if (!cache.has(t)) {
                let e = identity(t);
                if (!opaque.has(t) && (t.op === '+' || t.op === '*')) {
                    const sub = congr(t.op,normalize(t.l),normalize(t.r));
                    e = chain(sub, merge(t.op,sub.r.l,sub.r.r));
                }
                cache.set(t,e);
            }
            return cache.get(t);
        }
        return normalize;
    }
    const normalize = normalizer(new Set(),mode === 'numeric');
    function same(a,b) {
        if (a.r !== b.r) throw Error('当前已通过的题目不能给出这个公式。请检查系数和数字所属的数系。');
        return chain(a,sym(b));
    }
    function rearrange(x,y,...opaque) {
        const local = normalizer(new Set(opaque));
        return same(local(x),local(y));
    }

    // Maintain x + n = p. Both n and p are subtraction-free. Only use the
    // additive cancellation theorem at the end, never cancel a factor.
    // Do not introduce a zero just to represent an empty negative part.
    // In particular an additive calculation using only x-y can stay
    // independent of the definition of 0r in a legacy save.
    const join = (a,b) => !a ? b : !b ? a : plus(a,b);
    const together = (a,b) => !b ? a : !a ? b : congr('+',a,b);
    const balances = new Map();
    function balance(t) {
        if (!balances.has(t)) balances.set(t,computeBalance(t));
        return balances.get(t);
    }
    function computeBalance(t) {
        if (!t.signed) return { n: null, p: t, e: identity(t) };
        const {l:x,r:y} = t;
        const {n:a,p:u,e:f} = balance(x);
        const {n:b,p:v,e:g} = balance(y);
        if (t.op === '-') {
            const restore = edge(plus(y,t),x,law('Restore',x,y));
            if (!x.signed && !y.signed)
                return { n: y, p: x, e: chain(comm('+',t,y),restore) };
            const n = join(a,v);
            const expand = congr('+',identity(t),together(a && identity(a),sym(g)));
            const group = rearrange(expand.r,plus(plus(y,t),join(a,b)),t,y,a,b);
            const e = chain(expand, group, congr('+',restore,identity(join(a,b))),
                a && b ? sym(assoc('+',x,a,b)) : identity(plus(x,join(a,b))),together(f,b && identity(b)));
            return { n, p: e.r, e };
        }
        if (t.op === '+') {
            const n = join(a,b);
            const e = chain(rearrange(plus(t,n),plus(f.l,g.l),x,y,a,b),congr('+',f,g));
            return { n, p: e.r, e };
        }
        if (!y.signed) {
            const e = chain(sym(leftDist(x,a,y)),congr('*',f,identity(y)));
            return { n: times(a,y), p: e.r, e };
        }
        if (!x.signed) {
            const e = chain(sym(dist(x,y,b)),congr('*',identity(x),g));
            return { n: times(x,b), p: e.r, e };
        }
        // xy + (ub + av) = (x+a)(y+b) + ab = uv + ab
        const n = plus(times(u,b),times(a,v));
        const expand = congr('+',identity(t),congr('+',congr('*',sym(f),identity(b)),
            congr('*',identity(a),sym(g))));
        const end = congr('+',congr('*',f,g),identity(times(a,b)));
        const e = chain(expand,rearrange(expand.r,end.l,x,y,a,b),end);
        return { n, p: e.r, e };
    }
    function doubles(t) {
        if (!t.op || mode !== 'double') return identity(t);
        const sub = congr(t.op,doubles(t.l),doubles(t.r));
        const x = sub.r;
        if (x.op !== '*' || x.l !== two && x.r !== two) return sub;
        const y = x.l === two ? x.r : x.l;
        const exchange = x.l === two ? identity(x) : comm('*',y,two);
        return chain(sub,exchange,sym(edge(plus(y,y),times(two,y),law('Double',y))));
    }

    // Fold only numerals for which the original fast rules are available.
    // Keep a derivation of membership for each new coefficient.
    function calculate(op,x,y) {
        const n = BigInt(x.text), m = BigInt(y.text);
        const result = digit(op === '+' ? n+m : op === '-' ? n-m : n*m);
        const row = { closed: '.' + x.text + op + y.text, refs: [], args: [] };
        function depends(t) {
            return t === result || numberSources.get(t)?.some(depends);
        }
        if (!numberSources.has(result) && !depends(x) && !depends(y) && result !== zero && result !== one) {
            numberSources.set(result,[x,y]);
            const source = member(term(op,x,y));
            members.set(result,step('<<a8',[row,source],['1']));
        }
        return edge(term(op,x,y),result,row);
    }
    function product(t) {
        if (t.op !== '*' || !t.l.number || !t.r.number && !(t.r.op === '*' && t.r.l.number))
            return identity(t);
        if (t.r.number) return calculate('*',t.l,t.r);
        const e = chain(sym(assoc('*',t.l,t.r.l,t.r.r)),
            congr('*',calculate('*',t.l,t.r.l),identity(t.r.r)));
        return chain(e,units('*',e.r.l,e.r.r) || product(e.r));
    }
    const base = x => x.number ? null : x.op === '*' && x.l.number ? x.r : x;
    // Balancing 7x-2x=5x later proves 7x=5x+2x. Use the original
    // subtraction for the membership of 5, so 7 and 2 stay the inputs.
    function rememberDifferences(t) {
        if (!t.signed) return;
        rememberDifferences(t.l);
        rememberDifferences(t.r);
        if (t.op !== '-' || t.l.signed || t.r.signed) return;
        const x = normalize(t.l).r, y = normalize(t.r).r;
        if (base(x) !== base(y)) return;
        const coefficient = u => u.number ? u : base(u) === u ? one : u.l;
        calculate('-',coefficient(x),coefficient(y));
    }
    function collectPair(x,y) {
        const b = base(x);
        if (b !== base(y)) return;
        if (b === null) return calculate('+',x,y);
        const expose = t => t === b ? sym(unit('*',one,b)) : identity(t);
        const f = expose(x), g = expose(y);
        const m = f.r.l, n = g.r.l;
        const e = chain(congr('+',f,g),sym(leftDist(m,n,b)),congr('*',calculate('+',m,n),identity(b)));
        return chain(e,units('*',e.r.l,b) || identity(e.r));
    }
    function collect(t) {
        if (t.op !== '+') return product(t);
        const f = product(t.l), g = collect(t.r);
        const sub = congr('+',f,g);
        const x = f.r, y = g.r;
        const simple = units('+',x,y);
        if (simple) return chain(sub,simple);
        const pair = collectPair(x,y.op === '+' ? y.l : y);
        if (!pair) return sub;
        if (y.op !== '+') return chain(sub,pair);
        const e = chain(sub,sym(assoc('+',x,y.l,y.r)),congr('+',pair,identity(y.r)));
        return chain(e,units('+',pair.r,y.r) || identity(e.r));
    }
    const positive = t => {
        const sorted = normalize(t);
        return mode === 'numeric' ? chain(sorted,collect(sorted.r)) : sorted;
    };
    function compare(x,y) {
        if (x === y) return identity(x);
        if (domain === 'R' && x.op === '-' && x.l === x.r && y === zero)
            return edge(x,y,law('Self',x.l));
        if ((x.op === '+' || x.op === '*') && y.op === x.op && x.l === y.r && x.r === y.l)
            return comm(x.op,x.l,x.r);
        if (!x.signed && !y.signed) return same(positive(x),positive(y));
        const f = balance(x), g = balance(y);
        const n = f.n === g.n ? f.n : join(f.n,g.n);
        function lift(t, own, other) {
            const swap = comm('+',n,t);
            if (!own.n) return swap;
            if (own.n === n) return chain(swap,own.e);
            return chain(swap,rearrange(plus(t,n),plus(own.e.l,other.n),t,own.n,other.n),
                congr('+',own.e,identity(other.n)));
        }
        const a = lift(x,f,g), b = lift(y,g,f);
        const eq = chain(a,same(positive(a.r),positive(b.r)),sym(b));
        return edge(x,y,step('mp',[law('Cancel',n,x,y),proof(eq)]));
    }
    if (mode === 'numeric' && domain === 'Z') {
        rememberDifferences(left);
        rememberDifferences(right);
    }
    const a = doubles(left), b = doubles(right);
    const result = proof(chain(a,compare(a.r,b.r),sym(b)));
    const atoms = new Set(leaves.filter(t => t !== zero && t !== one && !numberSources.has(t)
        && (mode !== 'double' || t !== two)));
    // Keep assumptions in input order, even where the simplification
    // encountered the right side first.
    const visited = new Set();
    function visit(row) {
        if (visited.has(row)) return;
        visited.add(row);
        if (row.hyp && numberSources.has(row.hyp)) {
            row.via = member(row.hyp);
            visit(row.via);
        } else if (row.hyp) atoms.add(row.hyp);
        else row.refs.forEach(visit);
    }
    visit(result);
    return { result, mode, atoms: leaves.filter(t => atoms.has(t)) };
}

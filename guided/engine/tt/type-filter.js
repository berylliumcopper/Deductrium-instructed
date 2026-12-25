import {Core,InferTable,NatLiteral} from './core.js';

// These primitive type formers have no head reduction when fully applied.
// Do not generalize to arbitrary constants without a computation rule:
// the kernel also has built-in reductions (e.g. arithmetic and levels).
const rigidArity = new Map([['@Sum',4], ['@Trunc',2], ['@eq',4]]);

// First pass, before worker dispatch. Compare only necessary conditions
// for equality. Leave actual computations and unknown types for later.
export function typeFilter(state, goal, blockedReturn = false) {
    const {sysDefs, userDefs, sysTypes, defTypes} = state;
    function head(node, scope, term) {
        let args=0;
        for (let depth = 0; node && depth < 32; depth++) {
            const {type, name, nodes} = node;
            if (term && type === 'L') return {key:'P', nodes, name, scope, term};
            if (!term) {
                if (type === 'apply') {
                    if (nodes[0].type === 'var' && nodes[0].name === 'U' &&
                        !nodes[0].bondVarId && !scope.includes('U')) return args ? undefined : {key:'U'};
                    args++;
                    node=nodes[0];
                    continue;
                }
                if (args && type === 'L') {
                    // Forget the argument. Occurrences of this binder will
                    // be unknown, even if a global has the same spelling.
                    args--;
                    scope=[name,...scope];
                    node=nodes[1];
                    continue;
                }
                if (args && type !== 'var') return;
                // Mirror Core.desugar, including the lookup of eq. Walk
                // through the normal scope check in case a binder shadows
                // the expanded name. No argument decides the outer shape.
                if (type === '+' || type === '[[]]' || type === '=' && !state.disableSimpleEq) {
                    node = {type:'var',name:type === '+' ? '@Sum' : type === '[[]]' ? '@Trunc' : 'eq'};
                    args = type === '+' ? 4 : 2;
                    continue;
                }
                if (type === 'P' || type === 'S' || type === 'W')
                    return {key:type, nodes, name, scope};
                if (type === 'X' || type === '->' && !state.disableSimpleFn)
                    return {key:type === 'X' ? 'S' : 'P', nodes, name:'_', scope};
            }
            if (type !== 'var' || node.bondVarId || scope.includes(name) ||
                name === '_' || name.startsWith('?')) return;
            if (term) {
                // The very same registered signature checkConst will import.
                // Do not guess types from the rendered/abbreviated notebook.
                if (name === 'U') return {key:'U'};
                if (Object.hasOwn(sysTypes,name)) node = sysTypes[name];
                else if (Object.hasOwn(userDefs,name) || Object.hasOwn(sysDefs,name)) node = defTypes[name]?.[0];
                else if (NatLiteral.is(name)) node = {type:'var',name:'nat'};
                else return;
                term = false;
            } else {
                if (args === rigidArity.get(name) && Object.hasOwn(sysTypes,name) &&
                    !sysDefs[name] && !userDefs[name] && !state.computeRules[name])
                    return {key:'const:' + name};
                if (args && (state.computeRules[name] || !sysDefs[name] && !userDefs[name])) return;
                if (name === 'U') return {key:'U'};
                node = sysDefs[name] || userDefs[name];
                if (!node && Object.hasOwn(sysTypes, name) && !name.startsWith('@') && !name.endsWith(':'))
                    return {key:'const:' + name};
            }
            // A global definition is closed over its own earlier notebook.
            scope = [];
        }
    }
    function shape(node, scope, term, depth) {
        if (!depth) return;
        const h = head(node, scope, term);
        if (h?.nodes) {
            h.domain = shape(h.nodes[0], h.scope, false, depth-1);
            h.body = shape(h.nodes[1], [h.name, ...h.scope], h.term, depth-1);
        }
        return h;
    }
    const target = shape(goal, [], false, 6);
    // Only a known rigid head can clash with this neutral result. An
    // unknown result (including another eliminator) still requires equality.
    if (blockedReturn && target?.key === 'P' && !target.body)
        target.body = {key:Symbol('neutral')};
    function clash(want, node, scope, term) {
        if (!want) return false;
        const h = head(node, scope, term);
        if (!h) return false;
        if (h.key !== want.key) return true;
        return !!h.nodes && (clash(want.domain, h.nodes[0], h.scope, false) ||
            clash(want.body, h.nodes[1], [h.name, ...h.scope], h.term));
    }
    return ast => ast.type === ':' ? clash(target, ast.nodes[1], [], false)
        : clash(target, ast.type === ':=' ? ast.nodes[0] : ast, [], true);
}

// Computed types can hide a rigid constructor, e.g. a projection returning
// a sum. Do this only as we reach that candidate, in the worker when present.
// No inference state, reduced term or answer is passed to the real check.
class HeadProbe extends Core {
    fuel = 512;
    until = Date.now() + 40;
    constructor({sysTypes,sysDefs,userDefs,defTypes,computeRules,disableSimpleFn,disableSimpleEq}) {
        super();
        Object.assign(this.state,{sysTypes,sysDefs,userDefs,defTypes,computeRules,disableSimpleFn,disableSimpleEq});
        this.clearState();
    }
    whnf(...args) {
        if (--this.fuel < 0 || Date.now() > this.until) throw RangeError('probe limit');
        return super.whnf(...args);
    }
}
function concrete(node) {
    if (node.type === 'var' && (node.name === '_' || node.name[0] === '?')) return false;
    return !node.nodes || node.nodes.every(concrete);
}
// A computation suspended on the argument of a Π cannot become a rigid
// type until that argument is supplied. Check the registered patterns:
// every rule must demand a constructor in the same position, whose value
// is itself blocked. A bare failure to reduce is never enough.
function blockedOn(probe, expr, binder) {
    const [fn,...args] = probe.flattenApplyList(expr);
    if (fn.type !== 'var') return false;
    if (fn.bondVarId) return fn.bondVarId === binder;
    const {sysTypes,sysDefs,userDefs,computeRules} = probe.state;
    if (!/^@(ind_|pr[01]$)/.test(fn.name) || !Object.hasOwn(sysTypes,fn.name) ||
        sysDefs[fn.name] || userDefs[fn.name]) return false;
    const rules = computeRules[fn.name];
    if (!rules?.length) return false;
    const i = rules[0].pattern.length - 1;
    if (i < 1 || i > args.length) return false;
    const input = args[i-1];
    const [actual] = probe.flattenApplyList(input);
    for (const {pattern} of rules) {
        if (pattern.length !== i+1) return false;
        const [ctor] = probe.flattenApplyList(pattern[i]);
        if (ctor.type === ',') continue;
        if (ctor.type !== 'var' || !ctor.name || ctor.name === '_' || ctor.name[0] === '?' ||
            ctor.name === actual.name && !actual.bondVarId) return false;
    }
    return blockedOn(probe,input,binder);
}

function blockedReturnType(state,goal) {
    try {
        // Only inspect explicit goals independent of the learner's
        // definitions. In particular, no holes may determine a branch.
        if (goal.type !== 'P' || goal.nodes[1].type !== 'apply' || !concrete(goal)) return false;
        const probe = new HeadProbe(state);
        const p = probe.markBondVars(probe.desugar(Core.clone(goal),true),[]);
        for (const name of Core.getFreeVars(p))
            if (Object.hasOwn(state.userDefs,name)) return false;
        const [domain,body] = p.nodes;
        probe.whnf(body,[[p.name,domain,p.bondVarId]],false);
        return blockedOn(probe,body,p.bondVarId);
    } catch {
        return false;
    }
}

// Create this lazily in the worker (or the synchronous fallback), once
// per submission. No probe state or negative result survives an edit.
export function computedFilter(state, goal) {
    const exclude = blockedReturnType(state,goal) && typeFilter(state,goal,true);
    // A long run of computations can all reveal the same binder as the
    // goal, duplicating work in the subsequent assertions. Limit time
    // spent on unproductive probes relative to elapsed search time. A
    // costly full assertion can make probing worthwhile again. This
    // gates starting the next probe, not the cost of any one reduction.
    const start = performance.now();
    let wasted = 0;
    return ast => {
        if (exclude && exclude(ast)) return true;
        const now = performance.now();
        if (wasted > 2 + (now - start) * 0.03) return false;
        if (computedClash(state,ast,goal)) return true;
        wasted += performance.now() - now;
        return false;
    };
}

function computedClash(state, ast, goal) {
    // Only separate a binder from a concrete, irreducible type former.
    // Unknown heads or exhausted budgets always require the ordinary check.
    if (goal.type !== 'P' && goal.type !== 'S' && goal.type !== 'W' &&
        goal.type !== 'X' && !(goal.type === '->' && !state.disableSimpleFn)) return false;
    const term = ast.type === ':=' ? ast.nodes[0] : ast;
    const annotated = term.type === ':';
    if (!annotated && (term.type !== 'var' || term.bondVarId || !Object.hasOwn(state.userDefs,term.name)))
        return false;
    try {
        const signature = !annotated && state.defTypes[term.name];
        const source = annotated ? term.nodes[1] : signature?.[0];
        if (source?.type !== 'apply' || !concrete(source)) return false;
        const probe = new HeadProbe(state);
        let type;
        if (annotated) {
            type = probe.markBondVars(probe.desugar(Core.clone(source),true),[]);
            if (!concrete(type)) return false;
        } else {
            if (signature[1].defered.length || state.sysTypes[term.name] || state.sysDefs[term.name]) return false;
            // A closed type contains no inference variables to rename.
            // Import its binder IDs and equivalence classes as usual, but
            // don't materialize any of the proof's inference contexts.
            type = probe.loadConstTypeCache([],source,new InferTable(),signature[2],signature[3]);
        }
        probe.whnf(type,[],false);
        const [head,...args] = probe.flattenApplyList(type);
        if (head.type !== 'var' || head.bondVarId || !Object.hasOwn(state.sysTypes,head.name) ||
            state.sysDefs[head.name] || state.userDefs[head.name] || state.computeRules[head.name]) return false;
        return args.length === rigidArity.get(head.name) ||
            (!args.length && !head.name.startsWith('@') && !head.name.endsWith(':'));
    } catch {
        // Failed reduction, unavailable signature, or over budget. The
        // ordinary assertion remains responsible for this row.
        return false;
    }
}

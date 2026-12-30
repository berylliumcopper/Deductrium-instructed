// Translate mcnt to ordinary 1.0 proof rows. The requested formula is an
// independent check on those rows, never an assertion inserted into the table.
import {ASTMgr} from './fs/astmgr.js';
import {ASTParser} from './fs/astparser.js';

const ast = new ASTMgr(), parser = new ASTParser();
const quantifier = n => n.type === 'sym' && ['V','E','E!'].includes(n.name);
const list = n => n.type === 'fn' && n.name === '{';
const skip = n => n.type === 'replvar' && ['.','{}'].includes(n.name);
function need(ok,message) {
    if (!ok) throw Error(message);
}

// In 1.0, left-to-right #rp skips the domain of {t|x@A} when replacing
// x, even though x is bound in t only. For this shape use the converse
// renaming lemma. Its source is fresh for the body, so it cannot have the
// same name as that set binder. Both directions still need a kernel proof.
export function shadowedDomain(node,x) {
    function visit(n,domain) {
        if (n.type === 'replvar') return domain && n.name === x;
        if (quantifier(n)) return n.nodes[0].name !== x && visit(n.nodes[1],domain);
        if (n.type === 'sym' && ['{|','|}'].includes(n.name)) {
            const [binder,set,body] = n.nodes;
            const bound = binder.name === x;
            return visit(set,domain || (bound && n.name === '|}')) || (!bound && visit(body,domain));
        }
        return n.nodes?.some(term=>visit(term,domain)) ?? false;
    }
    return visit(node,false);
}

// Number the original quantifiers in preorder. A negative index counts
// backwards in that same list, even when other binders will be renamed.
function readSpec(fs,spec,count) {
    const message = '请用 {.,z} 或 {{2,z}} 指定要换名的量词。';
    let items;
    try { items = parser.parse(spec); } catch { throw Error(message); }
    need(list(items),message);
    const changes = new Map();
    const index = n => n.type === 'replvar' && /^-?[1-9]\d*$/.test(n.name);
    for (const [i,entry] of items.nodes.entries()) {
        if (skip(entry)) continue;
        let slot = i+1, variable = entry;
        if (list(entry)) {
            need(entry.nodes.length === 2,message);
            const [a,b] = entry.nodes;
            need(index(a) !== index(b),message);
            slot = Number(index(a) ? a.name : b.name);
            if (slot < 0) slot += count+1;
            variable = index(a) ? b : a;
        }
        need(slot > 0 && slot <= count,'量词位置超出范围。这个公式有 '+count+' 个量词。');
        need(!changes.has(slot),'重复指定了第 '+slot+' 个量词。');
        const {name} = variable;
        need(variable.type === 'replvar' && !skip(variable) && !/[$#\s]/.test(name) && !Number.isFinite(Number(name)) &&
            !parser.keywords.includes(name) && !fs.assert.isConst(name) && !fs.fns.has(name) && !fs.verbs.has(name),
            '请用变量换名，不能使用常数、函数或模板。');
        changes.set(slot,variable);
    }
    return changes;
}

function requested(formula,changes) {
    let index = 0;
    function visit(node,scope) {
        if (node.type === 'replvar') {
            // Every occurrence must retain the same binder (or stay free).
            // Compare binder identity, since names may be shadowed or swapped.
            const owner = scope.find(p=>p.old === node.name);
            const name = owner?.next ?? node.name;
            need(scope.find(p=>p.next === name) === owner,'换名后变量 '+name+' 会被另一层量词或集合构造式捕获。');
            return {...node,name};
        }
        if (quantifier(node) || (node.type === 'sym' && ['{|','|}'].includes(node.name))) {
            const binder = node.nodes[0];
            const next = quantifier(node) ? changes.get(++index) ?? binder : binder;
            const inner = [{old:binder.name,next:next.name},...scope];
            // In {x@A|P} and {t|x@A} the set binder does not bind A.
            const nodes = node.nodes.length === 2 ? [next,visit(node.nodes[1],inner)]
                : [next,visit(node.nodes[1],scope),visit(node.nodes[2],inner)];
            return {...node,nodes};
        }
        return node.nodes ? {...node,nodes:node.nodes.map(n=>visit(n,scope))} : node;
    }
    return visit(formula,[]);
}

export function renameQuantifiers({fs,emit,target,formula,spec,canUse,liftUnique}) {
    need(!target || ast.equal(target.value,formula),'换名依据的行与给出的公式不一致。');
    need(!/[$#]/.test(parser.stringifyTight(formula)),'请用不含模板或局部变量的具体公式换名。');
    fs.assert.checkGrammer(formula,'p');
    let count = 0;
    function collect(node) {
        if (quantifier(node)) count++;
        node.nodes?.forEach(collect);
    }
    collect(formula);
    need(count,'公式中没有量词。');
    const changes = readSpec(fs,spec,count);
    const expected = requested(formula,changes);
    need(!ast.equal(formula,expected),'没有改变变量名，请指定需要换名的量词。');

    const used = ast.getVarNames(expected,ast.getVarNames(formula,new Set()));
    let serial = 0;
    function fresh() {
        let name;
        do name = 'mcnt'+(++serial);
        while (used.has(name) || fs.assert.isConst(name) || fs.fns.has(name) || fs.verbs.has(name));
        return {type:'replvar',name};
    }

    // Under n enclosing binders, each certificate proves ∀x₁…∀xₙ(A↔B).
    // A renaming lemma checks #nf and #rp. Lift its result through the
    // unchanged connectives and binders with their congruence rules.
    function prove(a,b,scope) {
        const prefix = 'v'.repeat(scope.length);
        const combine = (rule,...args)=>emit(prefix+rule,args);
        if (ast.equal(a,b)) return emit(prefix+'.<>i',[],[...scope,a]);
        if (quantifier(a)) {
            const x = a.nodes[0], y = b.nodes[0];
            function raise(left,right,v) {
                const child = prove(left,right,[...scope,v]);
                return a.name === 'E!' ? liftUnique(scope,child) : combine('.<>r'+a.name,child);
            }
            if (x.name === y.name) return raise(a.nodes[1],b.nodes[1],x);
            function rename(node,to) {
                const lemma = prefix+'.'+a.name+'cn<>';
                const [binder,body] = node.nodes;
                if (a.name === 'E!' && !canUse('.E!cn<>')) {
                    need(canUse('dE!'),'给唯一存在量词换名需要 .E!cn<> 或唯一存在的定义 dE!。');
                    // Expand both sides with the same fresh second witness.
                    // Only the two ordinary binders in (∃x P) ∧ (∀x∀w …)
                    // now differ. Their renaming certificates prove the middle link.
                    const next = requested(node,new Map([[1,to]]));
                    const witness = fresh();
                    const before = emit(prefix+'dE!',[],[...scope,binder,witness,body]);
                    const after = emit(prefix+'dE!',[],[...scope,to,witness,next.nodes[1]]);
                    const middle = prove(renamed(before),renamed(after),scope);
                    return combine('.<>t',combine('.<>t',before,middle),combine('.<>s',after));
                }
                if (!shadowedDomain(body,binder.name))
                    return emit(lemma,[],[...scope,binder,body,to]);
                const next = requested(node,new Map([[1,to]]));
                return combine('.<>s',emit(lemma,[],[...scope,...next.nodes,binder]));
            }
            function renamed(row) {
                let value = row.value;
                for (const _ of scope) value = value.nodes[1];
                return value.nodes[1];
            }
            // E.g. ∀x∃y ↦ ∀y∃x. Compare the two bodies under one fresh
            // binder when changing x directly could capture a nested y.
            const clash = ast.getVarNames(a.nodes[1],new Set()).has(y.name);
            const pivot = clash ? fresh() : y;
            const start = rename(a,pivot);
            const left = renamed(start);
            const end = clash ? rename(b,pivot) : null;
            const right = end ? renamed(end) : b;
            let proof = start;
            if (!ast.equal(left,right))
                proof = combine('.<>t',proof,raise(left.nodes[1],right.nodes[1],pivot));
            if (end) proof = combine('.<>t',proof,combine('.<>s',end));
            return proof;
        }
        need(a.type === 'sym' && ['~','>','<>','&','|'].includes(a.name),
            '当前只能沿逻辑联结词和量词向内换名。');
        return combine('.<>r'+(a.name === '~' ? 'n' : a.name),
            ...a.nodes.map((n,i)=>prove(n,b.nodes[i],scope)));
    }
    const proof = prove(formula,expected,[]);
    need(ast.equal(proof.value,{type:'sym',name:'<>',nodes:[formula,expected]}),'换名推导与指定的公式不一致。');
    return target ? emit('<<.<>1',[proof,target]) : proof;
}

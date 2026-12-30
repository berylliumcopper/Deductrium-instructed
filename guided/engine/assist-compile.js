// A draft is translated to ordinary 1.0 proof rows and user macros. Only
// the caller may publish the returned system, after the whole draft passes.
import {ASTParser} from './fs/astparser.js';
import {ASTMgr} from './fs/astmgr.js';
import {previewSystem} from './fs/proof-scope.js';
import {proofIndex,validProofName} from './fs/proof-names.js';
import {renameQuantifiers} from './assist-rename.js';
import {propositionalProver,propositional,uniqueCongruence} from './assist-logic.js';
import {rewrite} from './assist-rewrite.js';
import {scopeSerial} from './assist-source.js';

const ast = new ASTMgr(), parser = new ASTParser();
const show = term => parser.stringifyTight(term);
function need(ok, message) {
    if (!ok) throw Error(message);
}

const concreteOnly='这里需要具体的项和公式。局部推导只有纯命题逻辑可以保留 $0 等模板变量，# 局部变量请用普通命令。';
function parse(text,schematic=false) {
    need(!text.includes('#')&&(schematic||!text.includes('$')),concreteOnly);
    try {
        const value=parser.parse(text);
        if(schematic)checkScheme(value);
        return value;
    } catch (e) {
        if (e instanceof TypeError) throw Error('语法错误，请检查「'+text+'」是否写完整。');
        throw e;
    }
}

// Propositional substitution is uniform: no binders, term arguments,
// assertion slots or local names can capture a replacement formula.
function checkScheme(term){
    need(propositional(term)&&[...ast.getVarNames(term,new Set())].every(
        n=>!n.startsWith('#')&&(!n.includes('$')||/^\$[A-Za-z0-9_]+$/.test(n))),concreteOnly);
}

// p0, p1, ... denote earlier sheet rows. Positive decimal labels belong
// to the draft. Closing a block reuses the opening label for the result.
function read(source) {
    const root = {body:[]}, stack = [root];
    let id = 0;
    for (const line of source.split(/[;\n]/).map(s => s.trim()).filter(Boolean)) {
        if (line === 'pop' && stack.length > 1) {
            stack.pop().closed = true;
            continue;
        }
        const [op, ...args] = line.split(/\s+/);
        const row = {id: ++id, depth:stack.length-1, op, args};
        stack.at(-1).body.push(row);
        if (op === 'var' || op === 'cond') {
            row.body = [];
            stack.push(row);
        }
    }
    return root;
}

// Only propose instances determined by the supplied premises. The kernel
// will still check each instantiation (<a4) and elimination (mp).
function infer(pattern, actual, params) {
    if (pattern.type === 'replvar' && params.has(pattern.name)) {
        const prior = params.get(pattern.name);
        need(!prior || ast.equal(prior, actual), '参数 '+pattern.name+' 在不同位置匹配到了不同的项。');
        params.set(pattern.name, actual);
        return;
    }
    if (pattern.type === 'sym' && ['V','E','E!','{|','|}'].includes(pattern.name)) {
        // Treat a closed subformula as one unit. If another premise fixes
        // a parameter, <a4 and mp still recheck the entire instantiated term.
        need(ast.equal(pattern,actual),'暂不在量词或集合构造式内部推断参数，请先手动实例化。');
        return;
    }
    need(pattern.type === actual.type && pattern.name === actual.name &&
        (pattern.nodes?.length ?? 0) === (actual.nodes?.length ?? 0),
        '前提不匹配，期待 '+show(pattern)+'，得到 '+show(actual)+'。');
    pattern.nodes?.forEach((part,i) => infer(part, actual.nodes[i], params));
}

function applyPremises(emit, theorem, facts) {
    need(facts.length, '请依次给出要使用的前提行号。');
    while (facts.length) {
        let pat = theorem.value;
        const params = new Map();
        while (pat.name === 'V' && pat.type === 'sym') {
            const x = pat.nodes[0].name;
            need(!params.has(x), '请先将重名的量词变量 '+x+' 换名。');
            params.set(x,null);
            pat = pat.nodes[1];
        }
        let n = 0;
        while (n < facts.length && pat.name === '>' && pat.type === 'sym') {
            infer(pat.nodes[0],facts[n++].value,params);
            pat = pat.nodes[1];
        }
        need(n, '没有可使用此前提的蕴含式。');
        for (const [name, arg] of params) {
            need(arg, '无法从这些前提确定 '+name+' 的代入项，请先手动实例化。');
            theorem = emit('<a4',[theorem],[arg]);
        }
        for (const fact of facts.splice(0,n)) theorem = emit('mp',[theorem,fact]);
    }
    return theorem;
}

const requiresSchema=Symbol('referenced a schematic sheet row');
export function compileAssist(gui,source,access={},options={}) {
    need(gui.optionalEnabled,'请在「存档与设置」中开启「选修课与辅助工具」。');
    const pureCommands=source.split(/[;\n]/).every(line=>
        !line.trim()||/^\s*(?:cond|pop|mcpt|d(?!\s+msbt[<>]))(?:\s|$)/.test(line));
    try{
        return compile(gui,source,access,options,pureCommands&&source.includes('$'));
    }catch(error){
        if(error!==requiresSchema)throw error;
        need(pureCommands,concreteOnly);
        // A referenced sheet row may be the only source of a template.
        // Start from an untouched preview so even earlier steps get the
        // stricter checks. Unrelated templates elsewhere do not interfere.
        return compile(gui,source,access,options,true);
    }
}

function compile(gui,source,access,{preview=false,typing=false},schematic) {
    function concrete(term){
        const text=show(term);
        if(schematic)checkScheme(term);
        else need(!/[$#]/.test(text),concreteOnly);
        return text;
    }
    const live = gui.formalSystem;
    const trial = previewSystem(live,live.propositions.slice());
    const view = Object.assign(Object.create(gui),{
        formalSystem:trial, deductions:gui.deductions.slice()
    });
    const names = [], rows = [];
    const pending = Symbol('open block');
    let serial = 0, usedSerials, current, assisted = false;
    function record(create){
        usedSerials ??= new Set(Object.values(live.deductions).map(d=>scopeSerial(d.from)).filter(Boolean));
        let key;
        do key = 'Hscope'+(++serial);
        while (trial.deductions[key] || view.deductions.includes(key) || usedSerials.has(String(serial)) ||
            gui.reservedScopeNames?.has(key));
        const badName=gui.cmd?.testBadNewName?.(key);
        need(!badName,badName);
        create(key,'局部推导 '+serial+'*');
        view.deductions.push(key);
        names.push(key);
        return key;
    }
    const tautology=propositionalProver(trial,access,record,typing);
    const liftUnique=(scope,child)=>uniqueCongruence(view,emit,scope,child);
    function note({id,depth,op},term) {
        const row = {id,depth,op,value:concrete(term)};
        rows.push(row);
        return row;
    }
    function resolve(rule) {
        const d = view.getDeduction(rule,trial);
        if(!d&&/^v+Hscope\d+$/.test(rule))throw Error('在量词下使用已证规则，需要先解锁条件概括。');
        if(!d&&/^v*\.<>r[VE]$/.test(rule))throw Error('在量词下改写还需要一阶逻辑定理包和相应的概括规则。');
        if(!d&&/^v*\.=s$/.test(rule))throw Error('当前无法使用规则「'+rule+'」。需要一阶逻辑定理包中的等号对称律，在量词下还要能做条件概括。');
        if(!d&&/^v*\.<>(t)?$/.test(rule))throw Error('把两个方向合成互推式需要命题逻辑定理包，在量词下还要能做条件概括。');
        need(d?.conditions && d?.replaceNames, '当前无法使用规则「'+rule+'」，请检查名称和解锁条件。');
        return d;
    }
    function emit(rule, inputs, args=[]) {
        const d = resolve(rule);
        need(inputs.length === d.conditions.length && args.length === d.replaceNames.length,
            '规则「'+rule+'」需要 '+d.conditions.length+' 个前提和 '+d.replaceNames.length+' 个代入项。');
        if(schematic){
            d.conditions.forEach(checkScheme);
            checkScheme(d.conclusion);
            args.forEach(checkScheme);
        }
        const index = trial.deduct({
            deductionIdx:rule, conditionIdxs:inputs.map(p=>trial.propositions.indexOf(p)), replaceValues:args
        });
        return trial.propositions[index];
    }
    function suppliedRule(rule) {
        need(rule, '请在 d 后填写完整的规则名。');
        need(rule !== '.', '局部推导中请在 d 后写出规则名。只有普通命令能用 d . 重复上一条规则。');
        const atoms = [];
        trial.getAtomDeductionTokens(rule,atoms);
        need(!atoms.some(n=>names.includes(n) || Object.hasOwn(Object.prototype,n)),
            '不能在草稿中引用本次自动录制的宏或保留名称。');
        return resolve(rule);
    }
    function ordinary(rule,args,ref) {
        const n = suppliedRule(rule).conditions.length;
        // A # in a combination rule is a legal premise slot. Only the
        // expressions submitted as replacement values must be concrete.
        return emit(rule,args.slice(0,n).map(ref),args.slice(n).map(x=>parse(x,schematic)));
    }
    function step({op,args}, ref) {
        function goal(token){
            // Reserve row notation even when the row is inaccessible. A
            // parenthesised atom is always a formula, even if also an alias.
            const isRef=/^(?:[pP]?\d+|-\d+|\.+)$/.test(token)||
                (validProofName(token)&&proofIndex(live.propositions,token)>=0);
            if(isRef){
                const target=ref(token);
                return {target,formula:target.value};
            }
            const formula=parse(token);
            trial.assert.checkGrammer(formula,'p');
            trial.assert.getReplVarsType(formula,{},false);
            return {target:null,formula};
        }
        if(op==='mcnt'){
            assisted=true;
            need(access.rename,'尚未解锁量词换名。请查看「量词换名」的取得条件。');
            need(args.length===2,'请填写行号或公式，随后用 {.,z} 指定要换名的量词。');
            return renameQuantifiers({fs:trial,emit,liftUnique,canUse:name=>view.deductions.includes(name),
                ...goal(args[0]),spec:args[1]});
        }
        if(op==='mcpt'){
            assisted=true;
            need(args.length===1,'直接推理只需一个公式。要另存为具名规则，请单独提交 mcpt 公式 规则名。');
            const formula=parse(args[0],schematic);
            const call=tautology(formula);
            const result=emit(call.name,[],call.args);
            need(ast.equal(result.value,formula),'代回命题骨架后的结论与输入不一致。');
            return result;
        }
        if (op === 'match') {
            assisted = true;
            need(access.match, '尚未解锁前提匹配。');
            need(args.length >= 2, '请给出命题的行号和至少一条前提的行号。');
            return applyPremises(emit,ref(args[0]),args.slice(1).map(ref));
        }
        need(op !== 'pop','pop 只能单独用于收束一层局部推导。');
        need(op === 'd','这段推导中不能使用命令「'+op+'」。');
        const [rule,...params] = args;
        const mode=/^msbt([<>])(?:\((.+)\))?$/.exec(rule);
        if(mode){
            assisted=true;
            const template=mode[2];
            need(params.length===(template&&template!=='mcpt'?2:3),'请依次填写改写依据、目标行号或公式和改写位置。');
            let link,source,pattern,templateCall;
            if(!template){
                source=ref(params.shift());
                link=source.value;
            }else if(template==='mcpt'){
                need(access.iff,'尚未解锁等价式改写。');
                need(access.tautology,'需要先解锁命题逻辑自动推理 mcpt。');
                const text=params.shift();
                need(!text.includes('#'),'请用不含局部变量的命题逻辑模板。');
                link=parser.parse(text);
                for(const id of ast.getVarNames(link,new Set())){
                    need(!id.includes('$')||/^\$[A-Za-z0-9_]+$/.test(id),'模板变量请写成 $0、$1 这样的形式。');
                }
                need(link.type==='sym'&&link.name==='<>','请用互推式作为命题逻辑模板。');
                // Validate the template as written, not just a coincidentally
                // true instance (e.g. substituting p for both A and B).
                templateCall=tautology(link);
            }else{
                const d=suppliedRule(template);
                need(!d.conditions.length,'模板须为无前提规则。请先证明所需的实例，再按行号改写。');
                pattern={name:template,replaceNames:d.replaceNames};
                link=d.conclusion;
            }
            return rewrite({fs:trial,emit,access,link,source,rule:pattern,liftUnique,...goal(params[0]),
                reverse:mode[1]==='<',spec:params[1],templateCall});
        }
        return ordinary(rule,params,ref);
    }

    // The root appends old-style deductions to the current sheet. In a
    // child, import only outer facts actually cited. They must come BEFORE
    // the assumptions to discharge. Keep row references, not indices,
    // because inserting a hypothesis changes all following row numbers.
    function block(scope,lookup,bound) {
        const outer = trial.propositions;
        const refs = new Map(), inputs = [], vars = [], openings = [];
        if (scope.op) trial.propositions = [];
        const visible = id => refs.get(id) ?? lookup(id);
        function ref(label) {
            const id = /^(?:p\d+|-\d+|\.+|[a-z][A-Za-z0-9_]*)$/i.test(label)
                ?'p'+proofIndex(live.propositions,label):label;
            if (refs.has(id)) return refs.get(id);
            const p = lookup(id);
            need(p, '找不到当前可用的第 '+label+' 行。已有行写 p0、p1，草稿行从 1 起。');
            if(!schematic&&show(p.value).includes('$'))throw requiresSchema;
            concrete(p.value);
            if (!scope.op) return p;
            need(gui.unlockedHyp,'引入外层前提需要先解锁假设。');
            const props = trial.propositions;
            const first = props.findIndex(p=>p.from);
            const index = trial.addHypothese(p.value);
            trial.moveProposition(first < 0 ? index : first, inputs.length);
            const copy = props[inputs.length];
            need(ast.equal(copy.value,p.value),'外层前提无法原样带入。');
            refs.set(id,copy);
            inputs.push(id);
            return copy;
        }

        // A sequence of var* cond* with a shared endpoint needs one macro.
        // A var inside a cond starts a separate proof with fresh checks.
        let last = scope;
        while (last.op) {
            current = last;
            assisted = true;
            const isVar = last.op === 'var';
            need(access[last.op], isVar ? '尚未解锁任取变量。' : '尚未解锁局部假设。');
            need(gui.unlockedMacro, '收束局部推导需要先解锁宏录制。');
            need(last.args.length && (!isVar || last.args.length===1), isVar ? '请给出一个变量。' : '请给出假设公式。');
            const term = parse(last.args.join(' '),schematic);
            if (isVar) {
                need(term.type === 'replvar' && !parser.keywords.includes(term.name) && !trial.assert.isConst(term.name) &&
                    !bound.includes(term.name) && !vars.includes(term.name),
                    '请使用新的变量名，不能使用常数或重复任取的变量。');
                vars.push(term.name);
            } else {
                need(gui.unlockedHyp,'请先解锁假设。');
                const i = trial.addHypothese(term);
                refs.set(String(last.id),trial.propositions[i]);
            }
            const row = note(last,term);
            row.explicit = !!last.closed;
            openings.push(row);
            const next = last.body[0];
            if (last.body.length !== 1 || !next?.body || (!isVar && next.op === 'var')) break;
            last = next;
        }

        for (const row of last.body) {
            current = row;
            let result;
            if (row.body) {
                const close = block(row,visible,bound.concat(vars));
                // An imported fact must survive <a6 for each newly bound
                // variable. Recompute the exact desired scope structure
                // as a cross-check on the legacy rule we actually derived.
                current = row;
                const raised = close.inputs.map(id=>close.vars.reduceRight(
                    (p,x)=>emit('<a6',[p],[parser.parse(x)]),ref(id)));
                // Discharging a schematic hypothesis can expose additional
                // parameters. Pass them through verbatim and check the entire
                // implication below, before recording any public row.
                const args=schematic?resolve(close.rule).replaceNames.map(x=>parser.parse(x)):
                    raised.length?[]:close.vars.map(x=>parser.parse(x));
                result = emit(close.rule,raised,args);
                let node = result.value;
                for (const entry of close.openings) {
                    need(node.type === 'sym' && node.name === (entry.op === 'var' ? 'V' : '>') &&
                        show(node.nodes[0]) === entry.value, '收束结果与原假设或变量不一致。');
                    entry.closed = concrete(node);
                    node = node.nodes[1];
                }
                need(ast.equal(node,close.end),'收束结果与原推导不一致。');
            } else {
                result = step(row,ref);
                note(row,result.value);
            }
            refs.set(String(row.id),result);
        }
        if (!scope.op) return;
        if (preview && !last.closed && !last.body.length) throw pending;
        const end = trial.propositions.at(-1);
        need(end?.from,'请先在这一层推导出结论。');
        const key=record((name,from)=>trial.addMacro(name,from));
        trial.propositions = outer;
        const rule = 'v'.repeat(vars.length)+'>'.repeat(openings.length-vars.length)+key;
        return {inputs,vars,rule,openings,end:end.value};
    }

    try {
        const sheet = id => /^p(0|[1-9]\d*)$/.test(id) && live.propositions[Number(id.slice(1))];
        block(read(source),sheet,[]);
        need(assisted,'请使用局部假设、任取变量、改写或前提匹配。');
        return {trial,names,rows,conclusion:concrete(trial.propositions.at(-1).value)};
    } catch (e) {
        if(e===requiresSchema)throw e;
        if (e === pending) return {trial:null,names:[],rows,conclusion:''};
        const where = current ? '草稿第 '+current.id+' 行。' : '';
        const error = Error(where+(e?.message ?? e));
        error.rows = rows;
        throw error;
    }
}

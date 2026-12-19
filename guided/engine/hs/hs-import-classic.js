import {ASTMgr} from '../fs/astmgr.js';
import {ASTParser} from '../fs/astparser.js';
import {RuleParser} from '../fs/metarule.js';
import {previewSystem} from '../fs/proof-inspector.js';
import {HilbertSystem} from '../v2/hs/core/core.js';
import {HSParser} from '../v2/hs/core/parser.js';
import {Assertion,AtomSolver,NFAssertion} from '../v2/hs/core/assert.js';
import {uniqueBridge} from './hs-unique-bridge.js';
import {uniqueCommands} from './hs-unique-support.js';

const operators={'>':'→','<>':'↔','&':'∧','|':'∨','~':'¬','V':'∀','E':'∃','E!':'∃!',
    '@':'∈','<':'⊂','U':'∪','I':'∩','X':'×','<=':'≤','>=':'≥','/|':'∣','\\':'＼'};
const names={N:'ℕ',Z:'ℤ',Q:'ℚ',R:'ℝ',omega:'ω',Pr1:'pr1',Pr2:'pr2',Pow:'pow',Union:'union'};
const ruleNames={'dE':'d\\e','d&':'d/\\','d|':'d\\/','d<':'d\\c','dU':'d\\u','dI':'d\\i',
    'dPow':'dpow','dUnion':'dunion','dX':'d\\x','.<>rn':'.<>r~','.<>r&':'.<>r/\\','.<>r|':'.<>r\\/',
    '.<>rV':'.<>r\\a','.Vcn':'.\\acn','.Vcn<>':'.\\acn<>',
    '.&':'./\\','.&1':'./\\1','.&2':'./\\2','.|1':'.\\/1','.|2':'.\\/2',
    aExt:'aext',aSep:'asep',aPair:'apair',aUnion:'aunion',aPow:'apow',aRepl:'arepl',aInf:'ainf',aReg:'areg',aChoice:'achoice'};
const relation=new Set(['=','@','<','<=','>=','/|']);
const logic=new Set(['>','<>','~','&','|']);
const ident=/^[\p{L}\p{N}_$#.'+-]+$/u;
function parse(text,kind){
    const parser=new HSParser(),ast=parser.parse(text,kind);
    if(!ast||parser.token!==undefined)throw Error('无法读完整个表达式 '+text);
    return ast;
}
function notation(ast,item,atoms,onAssertion){
    const {name,nodes:xs=[]}=ast;
    if(ast.type==='replvar'){
        if(item&&name==='{}')return '{}';
        if(!ident.test(name))throw Error('无法翻译变量 '+name);
        if(item)return Object.hasOwn(names,name)?names[name]:name;
        const translated=/^[a-z]/.test(name)?name[0].toUpperCase()+name.slice(1):name;
        if(atoms.has(translated)&&atoms.get(translated)!==name)throw Error('两个命题变量在新表中同名 '+name+'、'+atoms.get(translated));
        atoms.set(translated,name);
        return translated;
    }
    const read=(i,isItem)=>notation(xs[i],isItem,atoms,onAssertion);
    if(ast.type==='fn'){
        if(/^#v*nf$/.test(name)&&onAssertion){
            const q=name.length-3;
            const operand=read(0,item);
            const variables=xs.slice(1).map((_,i)=>{
                const v=parse(read(i+1,true),'item');v.checkVAR();return v.name;
            });
            const reduced=new NFAssertion(parse(operand,item?'item':'wff'),
                new Set(variables.slice(q)),new Set(variables.slice(0,q))).reduce();
            if(reduced.asts.length)throw Error('替换表达式的自由变量条件无法写成规则前提');
            for(const atom of reduced.atoms){
                if(!Assertion.check([],Assertion.fromAtomic(atom).reduce()).passed)onAssertion(AtomSolver.print(atom));
            }
            return operand;
        }
        if(name==='#rp'&&xs.length===3){
            return '#sb('+read(0,item)+','+read(1,true)+','+read(2,true)+')';
        }
        if(name==='{')return '{'+xs.map((_,i)=>read(i,true)).join(',')+'}';
        if(name==='(')return '('+xs.map((_,i)=>read(i,true)).join(',')+')';
        if(!ident.test(name)||name.startsWith('#'))throw Error('暂不能重放系统函数 '+name);
        const fn=Object.hasOwn(names,name)?names[name]:name;
        return fn+'('+xs.map((_,i)=>read(i,true)).join(',')+')';
    }
    if(ast.type!=='sym')throw Error('无法翻译这一步的 '+name);
    if(['V','E','E!'].includes(name))return '('+operators[name]+read(0,true)+':'+read(1,false)+')';
    if(name==='~')return '(¬'+read(0,false)+')';
    if(name==='{|'||name==='|}')return name==='{|'?'{'+read(0,true)+'∈'+read(1,true)+'|'+read(2,false)+'}':
        '{'+read(2,true)+'|'+read(0,true)+'∈'+read(1,true)+'}';
    if(!logic.has(name)&&!relation.has(name)&&!['+','-','*','/','U','I','X','\\'].includes(name))throw Error('无法翻译运算符 '+name);
    const argumentIsItem=!logic.has(name);
    return '('+read(0,argumentIsItem)+(operators[name]||name)+read(1,argumentIsItem)+')';
}
function explain(e){
    if(e instanceof Error)return e.message;
    if(typeof e==='string')return e;
    if(e?.type==='dname404')return '规则库中缺少 '+e.ruleName;
    if(e?.type==='lockedFeature')return '请先取得这条规则所需的工具。';
    if(e?.cause)return explain(e.cause);
    return e?.type?'这条规则未通过复核。':'规则参数不一致';
}

export function translateClassicFormula(ast,item=false){
    const value=typeof ast==='string'?new ASTParser().parse(ast):ast;
    return parse(notation(value,item,new Map()),item?'item':'wff').toString();
}

// A plan holds only deductions accepted in both kernels. Every generated
// user rule is reconstructed from its steps before it can be used in the sheet.
function buildPlan(gui,layer,sources,additionalRule,cached,liftedGoal){
    const classic=gui.formalSystem,modern=new HilbertSystem(),parser=new ASTMgr(),atoms=new Map();
    // Nested macros can expand into exponentially many original steps. Count
    // actual invocations including the legacy kernel's automatic expansions.
    let remaining=16000;
    const checkWork=()=>{
        if(--remaining<0)throw Error('宏展开超过一次回放的 16000 步');
    };
    const verified=new WeakMap();
    function workspace(){
        const copy=previewSystem(classic,[]);
        copy.deduct=function(step,mode){
            const rule=this.deductions[step.deductionIdx];
            if(mode||!rule?.steps?.length){checkWork();return classic.deduct.call(this,step,mode)}
            // Reusing this proof requires the very same rule, replacements and
            // premise formulae. Only line numbers differ between workspaces.
            const key=JSON.stringify([step.replaceValues,step.conditionIdxs.map(i=>this.propositions[i]?.value)]);
            let cache=verified.get(rule);
            if(!cache){cache=new Map();verified.set(rule,cache)}
            if(cache.has(key))return this.propositions.push({from:step,value:structuredClone(cache.get(key))})-1;
            checkWork();
            const index=classic.deduct.call(this,step,mode);
            cache.set(key,this.propositions[index].value);
            return index;
        };
        return copy;
    }
    const live=layer.hilbertSystem;
    modern.rules=new Map(live.rules);modern.renamedSysRule=new Map(live.renamedSysRule);
    const access=layer.survivalAccess,rules=[],visiting=new Set(),aliases=new Map(),ruleParser=new RuleParser();
    const verifiedSources=new Set(),checkingSources=new Set();
    function verifySource(name,source){
        if(verifiedSources.has(source))return;
        if(checkingSources.has(source))throw Error('宏循环引用 '+name);
        checkingSources.add(source);
        try{
            if(!source.steps?.length)throw Error('规则 '+name+' 缺少推导步骤');
            for(const step of source.steps){
                const visit=tree=>{
                    if(typeof tree==='string'){
                        const dependency=classic.deductions[tree];
                        if(dependency?.from.endsWith('*'))verifySource(tree,dependency);
                    }else if(tree.length===1)visit(tree[0]);
                    else tree.slice(1).forEach(visit);
                };
                visit(ruleParser.parse(step.deductionIdx));
            }
            const check=workspace();
            check.deductions[name]={...source,conditions:structuredClone(source.conditions)};
            check.expandMacroWithDefaultValue(name);
            if(!parser.equal(check.propositions.at(-1)?.value,source.conclusion))
                throw Error('规则 '+name+' 的旧推导末行与所录结论不一致');
            verifiedSources.add(source);
        }finally{checkingSources.delete(source)}
    }
    function importUnique(){
        access?.require('dE!','dE!');
        const name=modern.getSysRuleName('d\\e!');
        if(!modern.rules.get(name)||modern.rules.get(name).error)throw Error('尚未解锁唯一存在定义 dE!');
        const context=modern.saveContext();
        try{
            modern.loadContext(modern.createEmptyContext());
            const signature=parse(uniqueBridge.signature,'rule');
            for(const a of signature.nodes.slice(0,-1))modern.fromCmd([parse('hyp '+a,'cmd')]);
            for(const text of uniqueCommands(modern)){
                const cmd=parse(text,'cmd');
                if(cmd.name==='d'){
                    const rename=node=>{
                        if(node.nodes.length)node.nodes.forEach(rename);
                        else node.name=modern.getSysRuleName(node.name);
                    };
                    rename(cmd.nodes[0]);
                }
                modern.fromCmd([cmd]);
            }
            let alias='BookUnique',i=1;
            while(modern.rules.has(alias)){
                const existing=modern.rules.get(alias);
                if(!existing.error&&existing.step?.length&&existing.toString()===uniqueBridge.signature){
                    aliases.set('dE!',alias);return alias;
                }
                alias='BookUnique'+i++;
            }
            const d=modern.m(alias);
            if(d.toString()!==uniqueBridge.signature)throw Error('唯一存在规则的变量条件不一致');
            rules.push({name:alias,text:alias+':'+d+';'+modern.genCmd(d.step).slice(2).join(';')});
            aliases.set('dE!',alias);
            return alias;
        }finally{modern.loadContext(context)}
    }
    let constraints;
    const translate=(value,item=false)=>parse(notation(value,item,atoms,constraints&&((s)=>{
        if(constraints.has(s))return;
        const required=Assertion.fromAtomic(AtomSolver.fromAST(parse(s,'cmd').nodes[0])).reduce();
        if(!Assertion.check(modern.getAsserts(),required).passed)throw Error('证明需要额外的自由变量条件 '+s);
    })),item?'item':'wff');
    function native(name,...args){
        const cmd=parse([name,...args].join(' '),'cmd');
        if(cmd.name==='d'){
            const rename=n=>n.nodes.length?n.nodes.forEach(rename):n.name=modern.getSysRuleName(n.name);
            rename(cmd.nodes[0]);
        }
        modern.fromCmd([cmd]);return modern.getP('-1').id;
    }
    // The old set axioms spell conjunction, equivalence and existence using
    // implication and negation. Carry the change through each quantifier and
    // prove the remaining propositional equivalences in the current kernel.
    function convertAxiom(before,want){
        const equivalent=(a,b)=>{
            if(a.equal(b))return native('.<>i','('+a+')');
            if(a.name==='\\e'&&b.name==='~'){
                const [x,P]=a.nodes,definition=native('d\\e',x,'('+P+')');
                const primitive=modern.getP(String(definition)).ast.nodes[1];
                return native('.<>t',definition,equivalent(primitive,b));
            }
            if(a.name==='\\a'&&b.name==='\\a'&&a.nodes[0].equal(b.nodes[0])){
                access?.checkCommand('var');
                const parent=modern.activeProp?.id??0;
                native('var',a.nodes[0]);
                const inner=equivalent(a.nodes[1],b.nodes[1]);
                native('cd',parent);
                return native('.<>r\\a',inner);
            }
            if(a.name==='~'&&b.name==='~')return native('.<>r~',equivalent(a.nodes[0],b.nodes[0]));
            if(a.name==='>'&&b.name==='>'){
                return native('.<>r>',equivalent(a.nodes[0],b.nodes[0]),equivalent(a.nodes[1],b.nodes[1]));
            }
            access?.checkCommand('mcpt');
            access?.checkScope(modern.activeProp);
            return native('mcpt','('+a+')↔('+b+')');
        };
        const iff=equivalent(before.ast,want);
        native('<<.<>1',iff,before.id);
    }
    function importRule(name){
        if(aliases.has(name))return aliases.get(name);
        const source=classic.deductions[name];
        const saved=cached?.get(name);
        if(saved&&saved.source===source&&modern.rules.get(saved.alias)===saved.checked)return saved.alias;
        // A user macro can shadow a builtin in a historical save.
        if(!source?.from?.endsWith('*')){
            if(name==='dE!')return importUnique();
            const canonical=Object.hasOwn(ruleNames,name)?ruleNames[name]:name;
            const actual=modern.renamedSysRule.get(canonical)||canonical;
            const builtin=modern.rules.get(actual);
            if(builtin&&(!source?.steps?.length||source.conditions.length===builtin.conditions.length))return actual;
            const tree=ruleParser.parse(name);
            if(tree?.length>1){
                if(tree[0]===':')return '('+tree.slice(1).map(t=>importRule(ruleParser.stringify(t))).join(':')+')';
                if(tree.length===2 && ['v','u','c','>','<','e'].includes(tree[0]))
                    return tree[0]+'('+importRule(ruleParser.stringify(tree[1]))+')';
            }
            if(!source?.steps?.length)return actual;
        }
        if(visiting.has(name))throw Error('宏循环引用 '+name);
        if(source.from.endsWith('*')){
            access?.require('m','macro');
            verifySource(name,source);
        }
        const context=modern.saveContext(),outerConstraints=constraints;
        visiting.add(name);
        try{
            constraints=new Set();
            for(const expression of [...source.conditions,source.conclusion])
                notation(expression,false,atoms,s=>constraints.add(s));
            function begin(){
                modern.loadContext(modern.createEmptyContext());
                for(const constraint of constraints)modern.fromCmd([parse(constraint,'cmd')]);
            }
            begin();
            const conclusion=translate(source.conclusion),conditions=source.conditions.map(p=>translate(p));
            function knownProof(){
                // Long-lived saves often contain the player's own special case
                // of an earned toolkit theorem. Prove the old signature by a
                // checked application of that theorem before unfolding it.
                for(const candidate of live.rules.values()){
                    if(candidate.error||candidate.conditions.length!==conditions.length)continue;
                    let bindings;
                    try{
                        bindings=conclusion.match(candidate.conclusion);
                        conditions.forEach((p,i)=>p.match(candidate.conditions[i],bindings));
                    }catch{continue}
                    if(candidate.replaceNames.some(([v])=>!bindings[v]))continue;
                    try{
                        access?.checkRuleName(candidate.name,modern);
                        const hypotheses=conditions.map(c=>modern.hyp(c));
                        const args=Object.fromEntries(candidate.replaceNames.map(([v])=>[v,bindings[v]]));
                        modern.d(candidate,hypotheses,args);
                        if(modern.props.at(-1).ast.equal(conclusion))return true;
                    }catch{}
                    begin();
                }
                return false;
            }
            if(!knownProof()){
                const copy=workspace();
                copy.deductions[name]={...source,conditions:structuredClone(source.conditions)};
                try{
                    copy.expandMacroWithDefaultValue(name);
                    replay(copy.propositions,true);
                }catch(e){
                    if(remaining<0||conditions.length||access&&!access.rewards.has('mcpt'))throw e;
                    begin();
                    try{modern.mcpt(conclusion)}catch{throw e}
                }
            }
            let alias=name;
            const fallback='bookLemma_'+Array.from(name,ch=>ch.codePointAt(0).toString(16)).join('_');
            try{modern.checkDname(alias)}catch{alias=fallback}
            if(/[;:\r\n]/.test(alias))alias=fallback;
            const base=alias;
            let number=1;
            const conflicts=[];
            while(modern.rules.has(alias)){conflicts.push(alias);alias=base+(number++)}
            const d=modern.m(alias);
            if(!d.conclusion.equal(translate(source.conclusion))||d.conditions.length!==source.conditions.length||
                d.conditions.some((a,i)=>!a.equal(translate(source.conditions[i]))))
                throw Error('录制后的前提或结论不同');
            const existing=conflicts.find(id=>{
                const prior=modern.rules.get(id);
                return !prior.error&&prior.toString()===d.toString();
            });
            if(existing){
                modern.rules.delete(alias);
                aliases.set(name,existing);
                return existing;
            }
            const body=modern.genCmd(d.step).filter(c=>!c.startsWith('hyp '));
            rules.push({name:alias,text:alias+':'+d.toString()+';'+body.join(';')});
            aliases.set(name,alias);return alias;
        }finally{constraints=outerConstraints;visiting.delete(name);modern.loadContext(context)}
    }
    // The older a8 selects occurrences of a term. The newer a8 substitutes
    // a variable in a predicate. Reconstruct that predicate from the *two*
    // old formulae, then check both instances using the active Hilbert kernel.
    function equalityStep(from,step,rows,active,index){
        const depth=from.length-2;
        let full=rows[index].value;
        for(let i=depth-1;i>=0;i--)full={type:'sym',name:'>',nodes:[rows[step.conditionIdxs[i]].value,full]};
        const [equality,implication]=full.nodes??[];
        if(equality?.name!=='='||implication?.name!=='>')throw Error('等号替换需要等式和它的两个实例');
        const [a,b]=equality.nodes,[left,right]=implication.nodes;
        const namesInUse=parser.getVarNames(full,new Set());
        // A plain variable like zSub may occur in a later instance of $0.
        // A local name stays fresh even when a surrounding schematic term is unknown.
        let variable='#oldSub';
        while(namesInUse.has(variable))variable+='x';
        function abstract(p,q){
            if(parser.equal(p,q))return p;
            if(parser.equal(p,a)&&parser.equal(q,b))return {type:'replvar',name:variable};
            if(p.type!==q.type||p.name!==q.name||!p.nodes||p.nodes.length!==q.nodes?.length)
                throw Error('无法确定等式替换的位置');
            return {...p,nodes:p.nodes.map((node,i)=>abstract(node,q.nodes[i]))};
        }
        const get=name=>modern.getD(parse(modern.getSysRuleName(name),'dname'));
        modern.d(get('a8'),[],{'$A':translate(a,true),'$B':translate(b,true),
            '$':translate(abstract(left,right)),'$x':parse(variable,'item')});
        if(!modern.props.at(-1).ast.equal(translate(full)))throw Error('等号公理的两个实例没有对齐');
        for(const j of step.conditionIdxs)modern.d(get('mp'),[modern.props.at(-1),active[j]],{});
    }
    const inlining=new Set();
    function replay(rows,expanded=false,premises=[]){
        const old=workspace(),active=[...premises];
        for(const [i,p] of rows.entries()){
            if(i<premises.length)continue;
            checkWork();
            try{
                const want=translate(p.value);
                let n;
                if(!p.from){
                    if(!visiting.size)access?.require('hyp','hyp');
                    if(!expanded)n=old.addHypothese(structuredClone(p.value),true);
                    modern.hyp(want);
                }else{
                    const step=p.from,from=step.deductionIdx;
                    if(!expanded)n=old.deduct(structuredClone(step));
                    if(/^(?:<){0,2}a8$/.test(from)){
                        access?.checkRuleName(parse(from,'dname'),modern);
                        equalityStep(from,step,rows,active,i);
                    }else if(from==='.Eirp'||from==='<.Eirp'){
                        access?.checkRuleName(parse(from,'dname'),modern);
                        // The older rule takes P(t) and replaces the whole term t
                        // (which can be p+q) by x. In the checked result, read
                        // back P(x), then instantiate existential introduction at t.
                        const ex=from==='.Eirp'?want.nodes[1]:want;
                        if(ex?.name!=='\\e')throw Error('找不到存在量词的作用域');
                        const [x,P]=ex.nodes,t=translate(step.replaceValues.at(-1),true);
                        const run=native;
                        const universal=run('a4',x,'¬('+P+')',t),contra=run('<.a30',universal);
                        const intro=run('.ni','#sb('+P+','+x+','+t+')'),imp=run('.t',intro,contra);
                        const exists=run('d\\e',x,P),fold=run('<.<>2',exists),done=run('.t',imp,fold);
                        if(from==='<.Eirp')run('mp',done,active[step.conditionIdxs[0]].id);
                    }else if(from==='apn5'){
                        const last=p.value.nodes?.[1]?.nodes?.[1];
                        if(last?.name!=='V'||last.nodes[1].name!=='>')throw Error('无法对齐归纳公理的谓词');
                        const rule=modern.getD(parse(modern.getSysRuleName(from),'dname'));
                        modern.d(rule,[],{'$n':translate(last.nodes[0],true),'$P':translate(last.nodes[1].nodes[1])});
                    }else{
                        const original=classic.deductions[from];
                        const refs=step.conditionIdxs.map(j=>active[j]);
                        try{
                            const alias=importRule(from),dname=parse(alias,'dname');
                            access?.checkRuleName(dname,modern);
                            const rule=modern.getD(dname);
                            if(rule.replaceNames.length!==step.replaceValues.length||rule.conditions.length!==refs.length)
                                throw Error('规则 '+from+' 的前提或代入参数已改变');
                            const named=(from==='dE!'||original?.from.endsWith('*'))&&
                                rule.replaceNames.every(([v])=>original.replaceNames.includes(v));
                            const values=Object.fromEntries(rule.replaceNames.map(([v,isItem],j)=>
                                [v,translate(step.replaceValues[from==='d<'?[0,2,1][j]:named?original.replaceNames.indexOf(v):j],isItem)]));
                            const result=modern.d(rule,refs,values);
                            if(['aSep','aExt','aPair','aUnion','aPow','aRepl','aReg','aChoice','aInf'].includes(from)&&!result.ast.equal(want))
                                convertAxiom(result,want);
                        }catch(e){
                            // Some generic old macros select a position in an
                            // unknown expression. Once called on concrete terms,
                            // every affected occurrence may be fully determined.
                            if(!original?.steps?.length||remaining<0||inlining.has(from)||visiting.has(from))throw e;
                            if(original.from.endsWith('*')){
                                access?.require('m','macro');
                                verifySource(from,original);
                            }else{
                                // A computed metarule still requires its own unlock.
                                access?.checkRuleName(parse(from,'dname'),modern);
                            }
                            const copy=workspace();
                            copy.propositions=step.conditionIdxs.map(j=>({value:structuredClone(rows[j].value),from:null}));
                            inlining.add(from);
                            try{
                                copy.deduct({...structuredClone(step),conditionIdxs:refs.map((_,j)=>j)},'inline');
                                if(!parser.equal(copy.propositions.at(-1)?.value,p.value))throw e;
                                replay(copy.propositions,true,refs);
                            }finally{inlining.delete(from)}
                        }
                    }
                }
                const result=modern.props.at(-1);
                if(!expanded&&!parser.equal(old.propositions[n].value,p.value)||!result.ast.equal(want))
                    throw Error('两次重放所得公式不同');
                active.push(result);
            }catch(e){throw Error('第 '+(i+1)+' 行'+(p.from?'（'+p.from.deductionIdx+'）':'')+'：'+explain(e))}
        }
    }
    constraints=new Set();
    for(const {value} of sources)notation(value,false,atoms,s=>constraints.add(s));
    if(constraints.size)access?.require('hyp','hyp');
    for(const s of constraints)modern.fromCmd([parse(s,'cmd')]);
    replay(sources);
    const alias=additionalRule?importRule(additionalRule):null;
    const commands=modern.genCmd();
    const formulae=modern.props.map(p=>p.ast.toString());
    // An old proposition with free-variable guards now has a rule gate. Keep
    // the editable worksheet and separately record the exact checked signature.
    if(liftedGoal&&constraints.size&&!sources.some(row=>!row.from)&&(!access||access.rewards.has('macro'))){
        const target=parse(liftedGoal,'rule');
        const index=modern.props.findLastIndex(row=>row.from.type==='d'&&row.ast.equal(target.nodes.at(-1)));
        if(index>=0){
            const projection=new HilbertSystem();
            projection.rules=new Map(modern.rules);
            projection.fromCmd(commands.slice(0,index+1).map(text=>parse(text,'cmd')));
            let name='BookGuarded',i=1;
            while(projection.rules.has(name))name='BookGuarded'+i++;
            const d=projection.m(name);
            if(parse(d.toString(),'rule').equal(target)&&![...modern.rules.values()].some(r=>!r.error&&r.toString()===d.toString()))
                rules.push({name,text:name+':'+d+';'+projection.genCmd(d.step).filter(c=>!c.startsWith('hyp ')).join(';')});
        }
    }
    return {rules,alias,aliases,commands,cmds:commands.join(';'),formulae};
}

export function compileClassicRows(gui,layer,rows=gui.getProps()){
    return buildPlan(gui,layer,rows);
}

// Both rows and the imported rule bodies must survive the same command parser
// used when a player reopens a notebook. Publish only after that check passes.
function withRules(layer,plan,work){
    const hs=layer.hilbertSystem,before=layer.ruleList.length;
    try{
        if(plan.rules.length)layer.addRules(plan.rules.map(rule=>rule.text).join('\n'),{refresh:false});
        for(const rule of plan.rules){
            const d=hs.rules.get(rule.name);
            if(!d?.step?.length||d.error)throw Error('规则 '+rule.name+' 的证明未能重放，'+explain(d?.error?.cause));
        }
        return work();
    }catch(e){
        layer.ruleList.splice(before);
        for(const rule of plan.rules)hs.rules.delete(rule.name);
        throw e;
    }
}

// Import a saved macro when it is first used. Importing the entire library
// during startup would replay several hundred proofs for the supplied save.
export function createClassicMigration(gui,layer){
    const cached=new Map();
    function remember(plan){
        for(const [name,alias] of plan.aliases){
            const checked=layer.hilbertSystem.rules.get(alias);
            if(checked&&!checked.error)cached.set(name,{source:gui.formalSystem.deductions[name],alias,checked});
        }
    }
    function useRule(name){
        const classic=gui.formalSystem;
        let source=classic.deductions[name],composed=false;
        if(!source||!gui.deductions.includes(name)){
            if(classic.getDeductionTokens(name).length<=1)return null;
            source=gui.getDeduction(name);
            if(!source)return null;
            composed=true;
        }
        if(!source.steps?.length&&!composed&&!Object.hasOwn(ruleNames,name)&&name!=='dE!')return null;
        const hs=layer.hilbertSystem;
        const previous=cached.get(name);
        if(previous?.source===source&&hs.rules.get(previous.alias)===previous.checked)return previous.alias;
        const plan=buildPlan(gui,layer,[],name,cached);
        const checked=withRules(layer,plan,()=>{
            const parsed=parse(plan.alias,'dname');
            layer.survivalAccess?.checkRuleName(parsed,hs);
            const rule=hs.getD(parsed);
            if(!rule||rule.error)throw Error('找不到已验证的规则 '+name);
            return rule;
        });
        if(plan.rules.length)layer.ruleListView.refresh();
        remember(plan);
        cached.set(name,{source,alias:plan.alias,checked});
        return plan.alias;
    }
    function migrateCurrent(name,liftedGoal){
        const rows=gui.getProps();
        if(!rows.length)return {status:'empty',rows:0};
        try{
            const plan=buildPlan(gui,layer,rows,null,cached,liftedGoal);
            const context=withRules(layer,plan,()=>{
                const replay=new HilbertSystem();
                replay.rules=new Map(layer.hilbertSystem.rules);
                replay.renamedSysRule=new Map(layer.hilbertSystem.renamedSysRule);
                replay.fromCmd(plan.commands.map(command=>parse(command,'cmd')));
                if(replay.props.length!==plan.formulae.length||
                    replay.props.some((p,i)=>p.ast.toString()!==plan.formulae[i]))throw Error('保存后重放的公式不一致');
                return replay.saveContext();
            });
            const hs=layer.hilbertSystem,sheets=layer.getSheetGui();
            // Opening an old save should leave the player on their proof,
            // without a second default tab. Do preserve an occupied notebook.
            if(hs.props.length)sheets.addSheet(false);
            hs.loadContext(context);
            if(name)sheets.sheets[sheets.activeIndex].name=name;
            layer.propListView.setData(hs.props);
            sheets.saveCurrentSheet();
            sheets.render();
            if(plan.rules.length)layer.ruleListView.refresh();
            remember(plan);
            layer.onchange?.();
            return {status:'restored',rows:rows.length,rules:plan.rules.length};
        }catch(e){
            const parser=new ASTParser();
            const archive=rows.map(({value,from},index)=>({
                formula:parser.stringifyTight(value),rule:from?.deductionIdx??null,
                premises:from?.conditionIdxs.map(i=>(i<0?index+i:i)+1)??[],
                arguments:from?.replaceValues.map(v=>parser.stringifyTight(v))??[]
            }));
            return {status:'preserved',rows:rows.length,reason:explain(e),archive};
        }
    }
    return {useRule,migrateCurrent};
}

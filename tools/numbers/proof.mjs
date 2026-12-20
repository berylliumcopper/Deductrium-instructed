import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {context} from '../fixtures/fs-fixtures.mjs';
import {requiredProofTools} from '../../guided/course/proof-unlocks.mjs';
import {numberMacros} from '../../guided/engine/number-macros.js';

const parser=new ASTParser(),mgr=new ASTMgr();
const parse=value=>typeof value==='string'?parser.parse(value):value;
const text=value=>parser.stringifyTight(value);
// For lemmas that are repeatedly applied to compound terms, record a second,
// universally quantified derivation. Specialization by a4 keeps subsequent
// instantiations short even when the caller works under several quantifiers.
const generalize=new Set((
    'bZmul bZadd bZcomm bZassoc bZdist bZcancel bZnz bZtotal bZscale bZmono bZtrans bZpos bZposCancel '+
    'bZzeroMul bZoneMul bZsquarePair bZanti bZpairLe bZpairMul bZpairEq bZmiddle bZpairAdd bDenMul '+
    'bQeq bQin bQadd bQpairAdd bQpairMul bQtrans bQmono bQtotal bQanti bQaddShift bQaddComm bQaddAssoc '+
    'bOrdSquare bOrdSigns bOrdCompare bOrdRep bOrdProduct bOrdNonneg bOrdBaseMul bSumGrow bSumQ bSumZ bSumLike'
).split(' '));
const base='macro hyp neg iff andor mct mdt midt mcmt mcpt 1st a7 a8 dE dE! mcvt mvt met .prop .1st .zfc kit+* peano add-mul d<= natop ddiv dPrime aExt aSep d< aPair d{..} d{.} d{} aReg aUnion dU aPow dPow dI dsub dX d() d()pr d{@|} d{|@} dfZ dZ dZ+ dZ<= dZ* dZn dZop'.split(' ');

export class Proof {
    constructor(q,extra=[]){
        this.q=q;
        const line=q.sourceLine;
        const tools=new Set([...base,...requiredProofTools(q),...extra]);
        if(line>=2787)tools.add('dQ');
        if(line>=2790)tools.add('dQn');
        if(line>=2794&&line!==2796)tools.add('dQop1');
        if(line>2794&&line!==2796)tools.add('dQ<=');
        if(line>=2800&&line!==2802&&line!==2803)tools.add('dQ*');
        if(line>=2806)tools.add('dQ/');
        if(line>=2816)tools.add('dR');
        // These goals have no order symbol. Their proofs still convert
        // inclusion of the zero cut to nonnegativity before multiplying.
        if([2843,2844,2845,2846,2848].includes(line))tools.add('dR<=');
        if(line>=2852)tools.add('dCauchy');
        if(line===2855)tools.add('dCauchy2R');
        this.tools=[...tools];
        this.gui=context(q,this.tools,undefined,true);
        this.fs=this.gui.formalSystem;
        this.sections=[];
        this.scope=[];
        this.lifts=new Map();
        this.commands=[];
        this.results=[];
        this.recordings=new Map();
        for(const name of numberMacros)if(!this.fs.deductions[name]?.steps?.length)throw Error('缺少证明体 '+name);
    }
    line(index){
        let ast=this.fs.propositions[index].value;
        for(const {kind} of this.scope)ast=ast.nodes[kind==='c'?1:ast.nodes.length-1];
        return {index,ast,text:text(ast),scope:this.scope};
    }
    lift(ref){
        if(!ref?.scope)throw Error('无效的证明行 '+String(ref));
        if(ref.scope===this.scope)return ref;
        if(ref.scope.length>=this.scope.length||ref.scope.some((frame,i)=>frame!==this.scope[i]))throw Error('超出假设范围 '+ref.text);
        const frame=this.scope[ref.scope.length];
        if(!frame.cache.has(ref.index)){
            const saved=this.scope;
            this.scope=frame.parent;
            const lifted=this.step(frame.kind==='c'?'<a1':'<a6',[ref],frame.value);
            this.scope=frame.child;
            frame.cache.set(ref.index,this.line(lifted.index));
            this.scope=saved;
        }
        return this.lift(frame.cache.get(ref.index));
    }
    step(name,refs=[],...args){
        const inputs=refs.map(ref=>this.lift(ref).index);
        const id=this.scope.map(frame=>frame.kind).join('')+name;
        const values=[...(inputs.length?[]:this.scope.map(frame=>frame.value)),...args].map(parse);
        try{
            const rule=this.gui.getDeduction(id);
            if(!rule)throw Error('尚未取得 '+id);
            if(rule.replaceNames.length!==values.length || rule.conditions.length!==inputs.length)
                throw Error('需要 '+rule.conditions.length+' 个前提和参数 '+JSON.stringify(rule.replaceNames));
            const index=this.fs.deduct({deductionIdx:id,conditionIdxs:inputs,replaceValues:values});
            const row=this.fs.propositions[index];
            this.commands.push(['d',id,...inputs,...values.map(text)].join(' '));
            this.results.push(text(row.value));
            return this.line(index);
        }catch(error){
            throw Error(this.current+' / '+id+' '+args.map(String).join(' ')+' ['+refs.map(ref=>ref.text).join(', ')+']\n'+String(error));
        }
    }
    ax(name,...args){return this.step(name,[],...args);}
    use(name,...refs){return this.step(name,refs);}
    call(name,args,...facts){return this.mp(this.ax(name,...args),...facts);}
    mp(imp,...facts){return facts.reduce((rule,fact)=>this.use('mp',rule,fact),imp);}
    spec(universal,...terms){return terms.reduce((rule,term)=>this.step('<a4',[rule],term),universal);}
    to(iff,line){return this.use('<<.<>1',iff,line);}
    back(iff,line){return this.use('<<.<>2',iff,line);}
    iff(forward,reverse){return this.use('.<>',forward,reverse);}
    and(...refs){return refs.reduce((prev,next)=>this.use('.&',prev,next));}
    left(ref){return this.use('.&1',ref);}
    right(ref){return this.use('.&2',ref);}
    split(ref,count){return count===1?[ref]:[...this.split(this.left(ref),count-1),this.right(ref)];}
    sym(ref){return this.use('.=s',ref);}
    trans(...eqs){return eqs.reduce((left,right)=>this.use('.=t',left,right));}
    rw(eq,ref,which=0){return this.step('<<a8',[eq,ref],String(which));}
    refl(term){return this.ax('a7',term);}
    fst(a,b){return this.sym(this.ax('.Pr1',a,b));}
    snd(a,b){return this.sym(this.ax('.Pr2',b,a));}
    bind(kind,value,fn){
        const parent=this.scope;
        const frame={parent,kind,value,cache:new Map()};
        frame.child=[...parent,frame];
        let result;
        try{
            const input=kind==='c'?this.ax('.i',value):undefined;
            this.scope=frame.child;
            result=this.lift(fn(kind==='c'?this.line(input.index):undefined));
        }finally{this.scope=parent;}
        return this.line(result.index);
    }
    assume(condition,fn){return this.bind('c',condition,fn);}
    all(variable,fn){return this.bind('v',variable,fn);}
    take(exists,variable,fn){
        const named=exists.ast.nodes[0].name===variable?exists:this.step('.Ecn',[exists],variable);
        const proof=this.all(variable,()=>this.assume(text(named.ast.nodes[1]),fn));
        return this.use('.Ee',this.use('.Emp',proof,named));
    }
    exists(variable,body,term,fact){return this.call('.Erp',[body,variable,term],fact);}
    contra(formula,fn){
        const neg='~('+formula+')';
        const ifYes=this.assume(formula,hyp=>{
            const [yes,no]=fn(hyp);
            return this.step('.m',[yes,no],neg);
        });
        return this.use('.m2',ifYes,this.ax('.i',neg));
    }
    absurd(formula,fn){
        const against=this.assume('~('+formula+')',hyp=>{
            const [yes,no]=fn(hyp);
            return this.step('.m',[yes,no],formula);
        });
        return this.use('<.mn',against);
    }
    cases(formula,yes,no){return this.use('.m2',this.assume(formula,yes),this.assume('~('+formula+')',no));}
    either(disj,yes,no){
        const [left,right]=disj.ast.nodes;
        return this.mp(this.use('.|m',this.assume(text(left),yes),this.assume(text(right),no)),disj);
    }
    check(ref,target){
        if(!mgr.equal(ref.ast,parse(target)))throw Error(this.current+' 得到 '+ref.text+'，期望 '+text(parse(target)));
        return ref;
    }
    sheet(name,title,why,hyps,goal,fn){
        this.current=name||this.q.sourceLine;
        this.commands=[];this.results=[];this.scope=[];
        const fs=this.fs;
        fs.propositions=[];
        const args=hyps.map(value=>{
            const ast=parse(value);
            fs.addHypothese(ast);
            this.commands.push('hyp '+text(ast));this.results.push(text(ast));
            return this.line(fs.propositions.length-1);
        });
        let result=this.check(fn(...args),goal);
        if(result.index!==fs.propositions.length-1||result.index<hyps.length)result=this.mp(this.ax('.i',result.text),result);
        if(name){
            if(fs.deductions[name])throw Error('重名 '+name);
            const key=fs.addMacro(name,'录制*');
            const rule=fs.deductions[key];
            this.gui.addToDeductions(key);
            this.commands.push('m '+key);this.results.push('录得 '+text(rule.value));
            this.recordings.set(name,rule);
        }
        this.sections.push({title,why,commands:this.commands,results:this.results});
        return result;
    }
    lemma(name,title,why,hyps,goal,fn){
        if(!generalize.has(name))return this.sheet(name,title,why,hyps,goal,fn);
        const proof=name+'Direct',vars=[...new Set(hyps.join(' ').match(/\$\w+/g))];
        const joint=hyps.map(h=>'('+h+')').join('&');
        this.sheet(proof,title,why,[joint],goal,h=>fn(...this.split(h,hyps.length)));
        const terms=vars.join('、');
        const use='把前表的合取前提移到箭头左边，再对 '+terms+' 作全称概括。用 <a4 逐个代入，'+
            (hyps.length>1?'把本表的前提按原顺序合起来，用 mp 得到结论。':'最后用 mp 代入本表的前提。');
        return this.sheet(name,'把「'+title+'」录成通用规则',use,hyps,goal,(...facts)=>{
            const binders=vars.map((_,i)=>'#u'+i);
            const all=this.ax('v'.repeat(vars.length)+'>'+proof,...binders,...binders);
            return this.mp(this.spec(all,...vars),this.and(...facts));
        });
    }
    finish(title,why,fn){
        const target=parse(this.q.target),rule=this.q.kind==='d';
        const name=rule?'bookNumber'+this.q.sourceLine:null;
        this.sheet(name,title,why,rule?target.nodes[0].nodes:[],rule?target.nodes[1].nodes[0]:target,fn);
        if(rule&&!mgr.equal(this.fs.deductions[name].value,target))throw Error('录制结果错误 '+name);
        this.sections[0].tools=this.tools;
        return this.sections;
    }
}

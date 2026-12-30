import {ASTMgr} from './fs/astmgr.js';
import {AssertionSystem} from './fs/assertion.js';
import {SavesParser} from './fs/savesparser.js';
import {previewSystem} from './fs/proof-scope.js';
import {freshSlot,framedSubstitution,termPositions} from './assist-rewrite.js';
import {shadowedDomain} from './assist-rename.js';

const tree=new ASTMgr(),codec=new SavesParser();
const rename=/^v*\.(?:V|E!?)cn<>$/;
const substitution=/^v*(?:<?a4|<{0,2}a8|dE!)$/;
function candidate([value,step],rows){
    if(!step||!substitution.test(step[0])&&!rename.test(step[0]))return false;
    // <<a8 may replace the very last set expression in the formula.
    const texts=[value,...step[2],...step[1].map(i=>rows[i][0])];
    return texts.some(s=>s.includes('{'))&&!texts.some(s=>/[$#]/.test(s));
}

// In 1.0 getSubAstMatchTimesAndReplace calls nf(binder,src,null) on
// entering a scope. nf spreads that null stack at the first binder IN
// src, unless it first finds a free occurrence and stops. The surrounding
// expand may push #rp through quantifiers without entering this matcher
// at all. Observe the actual traversal, including its ordinal stop, on a
// detached expression. This scan never supplies a proof or a conclusion.
class NativeScopeScan extends AssertionSystem {
    constructor(before){
        super();
        this.before=before;
        this.unsafe=false;
    }
    getSubAstMatchTimesAndReplace(node,src,dst,n,scope=[],matches=[],right){
        if(scope.length&&(n===-1||n>=matches.length)&&!this.before.has(scope[0].name))this.unsafe=true;
        return super.getSubAstMatchTimesAndReplace(node,src,dst,n,scope,matches,right);
    }
}

function nativePositions(fs,body,src,dst){
    const plan=termPositions(fs,body,src);
    if(tree.equal(src,dst))return {...plan,agrees:()=>true};
    // A missing occurrence stays missing if 1.0 skips a set domain.
    if(src.type==='replvar')return {matches:plan.matches,
        agrees:n=>Math.abs(n)>plan.matches.length||plan.agrees(n)};
    const before=new Set();
    function binder(node){
        if(node.type==='sym'&&['{|','|}','V','E','E!'].includes(node.name))return true;
        if(node.type==='replvar')before.add(node.name);
        return node.nodes?.some(binder);
    }
    if(!binder(src))return plan;
    return {matches:plan.matches,agrees(n){
        const scan=new NativeScopeScan(before);
        scan.expand(tree.clone({type:'fn',name:'#rp',nodes:[body,src,dst,{type:'replvar',name:String(n)}]}),false);
        return !scan.unsafe;
    }};
}

// The second half of a 1.0 renaming macro runs the substitution backwards.
// Even when citing it works, inln can fail after dropping later rows.
function riskyRename(fs,args){
    const [x,body,to]=args.slice(-3);
    if(shadowedDomain(body,x.name))return true;
    const next=tree.clone(body);
    fs.assert.getSubAstMatchTimesAndReplace(next,x,to,-1);
    return shadowedDomain(next,to.name);
}

// Under v the axiom takes explicit outer variables. With <, the same
// variables and the first arguments are matched against the premises.
function substitutionInputs(name,values,premise,target){
    const prefix=/^v*/.exec(name)[0],rule=name.slice(prefix.length);
    const scope=premise?[]:values.slice(0,prefix.length);
    const args=premise?values:values.slice(prefix.length);
    if(premise)for(let i=0;i<prefix.length;i++){
        scope.push(premise.nodes[0]);
        premise=premise.nodes[1];
        if(target)target=target.nodes[1];
    }
    const terms=premise?[...premise.nodes,...(target?[target]:[]),...args]:args;
    return {prefix,rule,scope,args,terms};
}

// A recorded macro can outlive the worksheet on which it was proved.
// Inspect concrete instances only. A negative reference points to an
// earlier step, so recover that premise on an isolated preview if needed.
export function setMacroWarnings(system,macros){
    const warnings=[];
    for(const [id,record] of Object.entries(macros)){
        try{
            const [formula,,steps]=record;
            if(!steps?.length||!formula.includes('{')&&!steps.some(([,,args])=>args.some(s=>s.includes('{'))))continue;
            const hypotheses=system.deductions[id]?.conditions??[];
            let trial;
            function premise(ref,index){
                if(ref>=0)return hypotheses[ref];
                trial??=previewSystem(system,hypotheses.map(value=>({value})));
                const row=hypotheses.length+index+ref;
                for(let i=trial.propositions.length;i<=row;i++){
                    const step=codec.deserializeDeductionStep(steps[i-hypotheses.length]);
                    step.conditionIdxs=step.conditionIdxs.map(n=>n<0?i+n:n);
                    trial.deduct(step);
                }
                return trial.propositions[row].value;
            }
            const affected=steps.some(([name,refs,args],i)=>{
                if(!substitution.test(name)&&!rename.test(name))return false;
                const inputs=refs.map(ref=>premise(ref,i));
                const text=[...args,...inputs.map(value=>codec.serializeProposition({value})[0])];
                if(!text.some(s=>s.includes('{'))||text.some(s=>/[$#]/.test(s)))return false;
                const {replaceValues:values}=codec.deserializeDeductionStep([name,refs,args]);
                if(rename.test(name))return riskyRename(system,values);
                const {terms}=substitutionInputs(name,values,...inputs);
                if(name.endsWith('a8')){
                    const [src,dst,body,n]=terms;
                    return !nativePositions(system,body,src,dst).agrees(Number(n.name));
                }
                const [x,a,b]=terms;
                return name.endsWith('dE!')?shadowedDomain(b,x.name):!tree.equal(x,b)&&shadowedDomain(a,x.name);
            });
            if(affected)warnings.push('宏「'+id+'」');
        }catch{
            // An unfamiliar recorded step must not block exporting the save.
        }
    }
    return warnings;
}

// A hand-written command retains its original arguments and row numbers
// in the guided notebook. Only the native proof may use an alternative.
function equivalent(fs,produce,step){
    const {deductionIdx:name,replaceValues:values,conditionIdxs:refs}=step;
    const [first,second]=refs.map(i=>fs.propositions[i]);
    const {prefix,rule,scope,args,terms}=substitutionInputs(name,values,first?.value,second?.value);
    const emit=(id,inputs,terms=[])=>produce(prefix+id,inputs,inputs.length?terms:[...scope,...terms]);
    if(rule==='a4'||rule==='<a4'){
        const [x,body,dst]=terms;
        if(!shadowedDomain(body,x.name)||tree.equal(x,dst))return;
        // H = ∀x P(x). Instantiating H at x itself is safe in 1.0.
        // Use t as a placeholder in a8 to obtain P(x) → (x=z → P(z)).
        // Then H → (x=z → P(z)) has no free x except in the equality.
        // This avoids .Vcn<>: its reverse direction fails if inlined in 1.0.
        const z=freshSlot(fs,body,x,dst,...scope),t=freshSlot(fs,body,x,dst,z,...scope),fresh=tree.clone(body);
        fs.assert.getSubAstMatchTimesAndReplace(fresh,x,t,-1);
        const identity=emit('vva4',[],[z,x,x,body,x]);
        const scheme=emit('vvva8',[],[z,x,t,t,z,fresh,{type:'replvar',name:'0'}]);
        const transfer=emit('vv.cs',[emit('vv<a4',[scheme],[x])]);
        const implication=emit('vv.t',[identity,transfer]);
        // Set x := z and discharge z=z, obtaining ∀z (H → P(z)).
        const reflexive=emit('v.cs',[emit('v<a4',[implication],[z])]);
        const general=emit('vmp',[reflexive,emit('va7',[],[z,z])]);
        const instance=emit('<a4',[general],[dst]);
        return first?emit('mp',[instance,first]):instance;
    }
    const [src,dst,from,position]=terms,n=Number(position.name);
    if(!Number.isSafeInteger(n))return;
    const plan=nativePositions(fs,from,src,dst);
    if(plan.agrees(n))return;
    const selected=n?[plan.matches.at(n>0?n-1:n)].filter(Boolean):plan.matches;
    if(selected.length===1){
        const index=plan.matches.indexOf(selected[0]);
        const positions=[index+1,index-plan.matches.length];
        if(plan.matches.length===1)positions.push(0);
        const safe=positions.find(i=>i!==n&&plan.agrees(i));
        if(safe!==undefined)return emit(rule,refs.map(i=>fs.propositions[i]),
            [...args.slice(0,-1),{type:'replvar',name:String(safe)}]);
    }
    const result=framedSubstitution(fs,produce,from,src,dst,selected.map(m=>m.path),first,undefined,scope);
    return second?emit('mp',[result,second]):result;
}

// The incoming rows have already passed the local workbench. Build the
// candidate in isolation and check each replacement against its actual
// conclusion. If a required rule is absent, keep the user's original row.
export function nativeSetRows(gui,rows,issues=[]){
    if(!rows.some(record=>candidate(record,rows)))return rows;
    const fs=previewSystem(gui.formalSystem,[]),mapping=[],out=[];
    function emit(name,inputs,args=[]){
        const rule=gui.getDeduction(name,fs);
        if(!rule||inputs.length!==rule.conditions.length||args.length!==rule.replaceNames.length)
            throw Error('无法使用 '+name);
        const index=fs.deduct({deductionIdx:name,conditionIdxs:inputs.map(row=>fs.propositions.indexOf(row)),replaceValues:args});
        return fs.propositions[index];
    }
    let changed=false;
    for(const record of rows){
        const row=codec.deserializeProposition(record);
        const refs=row.from?.conditionIdxs;
        if(refs)row.from.conditionIdxs=refs.map(i=>mapping[i]);
        const start=fs.propositions.length;
        if(candidate(record,rows)){
            const name=row.from.deductionIdx;
            const warn=()=>issues.push('p'+mapping.length+'（'+name+'）'+(start===mapping.length?'':' → 原版 p'+start));
            try{
                // 1.0 can use the saved conclusion of dE!. Replacing it
                // with .E!cn<> would make inln truncate the table on error.
                let result;
                if(name.endsWith('dE!')){
                    const [x,,body]=row.from.replaceValues.slice(-3);
                    if(shadowedDomain(body,x.name))warn();
                }else if(rename.test(name)){
                    if(riskyRename(fs,row.from.replaceValues))warn();
                }else result=equivalent(fs,emit,row.from);
                if(result&&tree.equal(result.value,row.value)){
                    mapping.push(fs.propositions.length-1);
                    for(let i=start;i<fs.propositions.length;i++)out.push(codec.serializeProposition(fs.propositions[i]));
                    changed=true;
                    continue;
                }
                if(result)warn();
            }catch{
                // Some notebooks have a8 but no generalisation or a4.
                warn();
            }
            fs.propositions.length=start;
        }
        mapping.push(start);
        fs.propositions.push(row);
        out.push(refs?.some((n,i)=>n!==row.from.conditionIdxs[i])?
            [record[0],[record[1][0],row.from.conditionIdxs,record[1][2]]]:record);
    }
    return changed?out:rows;
}

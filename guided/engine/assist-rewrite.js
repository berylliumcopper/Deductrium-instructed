import {ASTMgr} from './fs/astmgr.js';
import {ASTParser} from './fs/astparser.js';
import {logical} from './assist-logic.js';

const tree=new ASTMgr(),parser=new ASTParser();
const need=(ok,text)=>{if(!ok)throw Error(text);};
const quant=t=>t.type==='sym'&&['V','E','E!'].includes(t.name);
const setBinder=t=>t.type==='sym'&&['{|','|}'].includes(t.name);
const containsSet=t=>setBinder(t)||t.nodes?.some(containsSet);
const at=(root,path)=>path.reduce((n,i)=>n.nodes[i],root);

function positions(spec){
    const set=spec.startsWith('{')&&spec.endsWith('}');
    const items=set?spec.slice(1,-1).split(','):[spec];
    need(items.every(n=>/^(0|-?[1-9]\d*)$/.test(n)&&Number.isSafeInteger(Number(n))),
        '改写位置须为整数，或用 {1,-1} 这样的列表指定多处。');
    need(!set||!items.includes('0'),'全部改写请单独填 0。');
    return items.map(Number);
}
function select(indices,count){
    need(count&&indices.every(n=>Math.abs(n)<=count),'指定位置没有可改写的公式或项。');
    if(indices[0]===0)return ()=>true;
    const unique=new Set(indices.map(n=>n>0?n:count+n+1));
    return n=>unique.has(n);
}

// Plan on the untouched tree. Each rule instance must subsequently be
// produced by deduct, including its original assertions and side conditions.
export function rewrite({fs,emit,access,link,source,rule,target,formula,reverse,spec,templateCall,liftUnique}){
    const indices=positions(spec);
    need(link.type==='sym'&&['=','<>'].includes(link.name),'改写依据必须是等式或等价式。');
    const iff=link.name==='<>';
    need(iff?access.iff:access.msbt,iff?'尚未解锁等价式改写。':'尚未解锁等式改写。');
    if(!iff&&(reverse||!target))need(access.reverse,'反向改写或证明等式代换前后的互推还需要一阶逻辑定理包中的等号对称律 .=s。');
    const side=reverse?1:0,pattern=link.nodes[side];
    function match(node){
        if(source)return tree.equal(pattern,node)?{}:null;
        const bindings=Object.create(null);
        try{fs.assert.match(node,pattern,/^\$/,!iff,bindings,{},null,[]);}
        catch{return null;}
        return bindings;
    }
    function instance(node,bindings,scope=[]){
        let proof,prefix='v'.repeat(scope.length);
        if(source){
            proof=reverse?emit(iff?'.<>s':'.=s',[source]):source;
            proof=scope.reduceRight((p,x)=>emit('<a6',[p],[x]),proof);
        }else{
            // A hypothesis-free theorem can be instantiated under binders.
            // A cited row, in contrast, needs <a6 for every binder above.
            const names=rule?.replaceNames??[...tree.getVarNames(link,new Set(),/^\$/)];
            for(const id of names)need(bindings[id],'改写的一侧无法确定 '+id+'。请先实例化规则，再引用所得行。');
            // Substitute into the proven template's slots. Expanding the
            // matched propositions into a second truth table is exponential.
            const call=rule?{name:rule.name,args:names.map(id=>bindings[id])}:
                {name:templateCall.name,args:templateCall.args.map(a=>tree.instantiate(a,bindings))};
            proof=emit(prefix+call.name,[],[...scope,...call.args]);
            if(reverse)proof=emit(prefix+(iff?'.<>s':'.=s'),[proof]);
        }
        let value=proof.value;
        for(const x of scope){
            need(value.name==='V'&&tree.equal(value.nodes[0],x),'改写的量词范围不符。');
            value=value.nodes[1];
        }
        need(value.name===link.name&&tree.equal(value.nodes[0],node),'改写规则实例与选中的位置不符。');
        return {proof,to:value.nodes[1]};
    }
    // Congruence is shared by formula replacements and pointwise term
    // identities. Each child proof has the binders above it as a prefix.
    function lift(node,scope,proofs){
        const prefix='v'.repeat(scope.length);
        if(quant(node)){
            const x=node.nodes[0],child=proofs[1];
            need(x.type==='replvar'&&!scope.some(v=>v.name===x.name),'请先将重名的量词变量 '+x.name+' 换名。');
            if(node.name==='E!')return liftUnique(scope,child);
            return emit(prefix+'.<>r'+node.name,[child]);
        }
        const inputs=node.nodes.map((n,i)=>proofs[i]??emit(prefix+'.<>i',[],[...scope,n]));
        return emit(prefix+'.<>r'+(node.name==='~'?'n':node.name),inputs);
    }
    if(iff)return rewriteIff({fs,emit,formula,target,indices,match,instance,source,lift});
    if(source&&target&&indices.length===1&&!containsSet(formula)){
        const eq=reverse?emit('.=s',[source]):source;
        const row=emit('<<a8',[eq,target],[parser.parse(String(indices[0]))]);
        need(!tree.equal(row.value,formula),'公式没有变化，请检查改写的方向和位置。');
        return row;
    }
    return rewriteTerms({fs,emit,formula,target,indices,match,instance,source,lift});
}

function rewriteIff({fs,emit,formula,target,indices,match,instance,source,lift}){
    let count=0;
    function scan(node,scope){
        const bindings=match(node);
        // A template may also match a descendant. Count every original
        // position, but stop rewriting below a selected parent.
        let hit;
        if(bindings){
            if(source)for(const x of scope){
                const free=fs.assert.nf(x,node);
                if(free===-1)return null;
                need(free===1,'无法确定变量 '+x+' 是否自由出现。');
            }
            hit={index:++count,bindings};
            if(source)return hit;
        }
        if(quant(node)){
            const [x,body]=node.nodes;
            const child=scan(body,scope.concat(x.name));
            return child?{...hit,binder:x,child}:hit;
        }
        if(!logical(node))return hit;
        const children=node.nodes.map(x=>scan(x,scope));
        return children.some(Boolean)?{...hit,children}:hit;
    }
    const plan=scan(formula,[]);
    const pick=select(indices,count);
    function prove(node,scope,part){
        if(!part)return null;
        if(part.index&&pick(part.index))return instance(node,part.bindings,scope).proof;
        if(!part.binder&&!part.children)return null;
        if(part.binder){
            const child=prove(node.nodes[1],scope.concat(part.binder),part.child);
            return child&&lift(node,scope,[null,child]);
        }
        const proofs=node.nodes.map((x,i)=>prove(x,scope,part.children[i]));
        return proofs.some(Boolean)?lift(node,scope,proofs):null;
    }
    const pair=prove(formula,[],plan);
    need(pair?.value.name==='<>'&&tree.equal(pair.value.nodes[0],formula),'改写前的公式与原目标不一致。');
    need(!tree.equal(pair.value.nodes[1],formula),'公式没有变化，请检查改写的方向和位置。');
    return target?emit('<<.<>1',[pair,target]):pair;
}

// Locate occurrences in the order used by the classic #rp. Unlike a
// fixed equality, a theorem template can apply to a bound term.
// A rewritten term can itself contain either side of another match, so the
// ordinal used in each a8 call must be counted again from the current tree.
function terms(fs,root,match,template=false){
    const found=[];
    function walk(node,item,path,bound){
        if(item){
            const bindings=match(node);
            if(bindings){
                const pointwise=bound.some(x=>fs.assert.nf(x,node)!==1);
                if(template||!pointwise)found.push({path,bindings,node,pointwise});
            }
        }
        const binder=quant(node),set=setBinder(node);
        const children=set&&node.name==='|}'?[2,1]:(node.nodes||[]).map((_,i)=>i);
        for(const i of children){
            if((binder||set)&&i===0)continue;
            const inside=binder||set&&i===2;
            walk(node.nodes[i],fs.assert.getSubAstType(node,i,item),path.concat(i),
                inside?bound.concat(node.nodes[0].name):bound);
        }
    }
    walk(root,false,[],[]);
    return found;
}

// The guided kernel determines which terms are free. In 1.0, #rp skips
// a same-named set domain when visiting the body first, and counts even
// bound names inside a compound source against enclosing binders.
export function termPositions(fs,expr,item){
    const matches=terms(fs,expr,n=>tree.equal(n,item));
    const names=tree.getVarNames(item,new Set());
    function skipped(entry,orientation){
        let node=expr;
        for(const i of entry.path){
            if(setBinder(node)&&i===1&&node.name===orientation&&tree.equal(node.nodes[0],item))return true;
            if((quant(node)||setBinder(node)&&i===2)&&names.has(node.nodes[0].name))return true;
            node=node.nodes[i];
        }
        return false;
    }
    function agrees(n){
        if(n<0)return !matches.some((m,i)=>i>=matches.length+n&&skipped(m,'{|'));
        return !matches.some((m,i)=>(n===0||i<n)&&skipped(m,'|}'));
    }
    function locate(index){
        if(agrees(index+1))return {position:parser.parse(String(index+1))};
        if(agrees(index-matches.length))return {position:parser.parse(String(index-matches.length))};
        return {position:parser.parse(String(index+1)),conflict:true};
    }
    return {matches,agrees,locate};
}

export function freshSlot(fs,...expressions){
    const used=new Set();
    for(const term of expressions)tree.getVarNames(term,used);
    let n=0,name;
    do name='slot'+(++n);
    while(used.has(name)||fs.assert.isConst(name)||fs.fns.has(name)||fs.verbs.has(name));
    return parser.parse(name);
}

// ∀z (z=dst → (C[z] → C[dst])) instantiated at src. Only the marked
// occurrences contain z, so both kernels agree on the all-positions step.
export function framedSubstitution(fs,emit,from,src,dst,paths,eq,target,scope=[]){
    const z=freshSlot(fs,from,src,dst,...scope),context=tree.clone(from);
    for(const path of paths)tree.assign(at(context,path),z);
    const prefix='v'.repeat(scope.length);
    const general=emit(prefix+'va8',[],[...scope,z,z,dst,context,parser.parse('0')]);
    const applied=emit(prefix+'<a4',[general],[src]);
    if(!eq)return applied;
    const implication=emit(prefix+'mp',[applied,eq]);
    return target?emit('mp',[implication,target]):implication;
}

function rewriteTerms({fs,emit,formula,target,indices,match,instance,source,lift}){
    const all=terms(fs,formula,match,!source),pick=select(indices,all.length);
    const selected=[];
    for(const [i,entry] of all.entries()){
        if(!pick(i+1))continue;
        const parent=selected.at(-1)?.path;
        if(!parent||!parent.every((j,k)=>entry.path[k]===j))selected.push(entry);
    }
    let row=target,pair,current=formula;
    function substitute(eq,from,src,dst,path,scope,target){
        const plan=termPositions(fs,from,src);
        const index=plan.matches.findIndex(m=>m.path.length===path.length&&path.every((j,k)=>m.path[k]===j));
        need(index>=0,'所选位置不再是自由出现的项。请检查是否会被量词约束。');
        const {position,conflict}=plan.locate(index);
        const prefix='v'.repeat(scope.length);
        // First run the requested substitution, including the kernel's
        // capture checks. No compatibility attempt can make it pass or fail.
        const direct=target?emit('<<a8',[eq,target],[position]):
            emit(prefix+'<a8',[eq],[from,position]);
        if(!conflict)return direct;

        // Neither direction numbers this occurrence consistently in 1.0.
        // With a fresh z marking just that occurrence, prove
        // ∀z (z=dst → (C[z] → C[dst])) and instantiate z := src.
        // All of z's occurrences are free, so neither step depends on the
        // old traversal order. Keep the original step if a4 or the required
        // generalisation is unavailable, or if the proofs differ.
        const start=fs.propositions.length-1;
        fs.propositions.pop();
        try{
            const result=framedSubstitution(fs,emit,from,src,dst,[path],eq,target,scope);
            if(tree.equal(result.value,direct.value))return result;
        }catch{
            // Only the alternative proof can fail here.
        }
        fs.propositions.length=start;
        fs.propositions.push(direct);
        return direct;
    }
    for(const {node,path,bindings,pointwise} of selected){
        // For an identity such as S(x)=x∪{x} inside ∀x, prove the
        // equivalence at x, then lift it out through every enclosing
        // quantifier. Never instantiate an open sheet premise this way.
        let base=current,scope=[],depth=0;
        const parents=[];
        while(pointwise&&(quant(base)||logical(base))){
            const i=path[depth++];
            parents.push({base,scope,i});
            if(quant(base))scope=scope.concat(base.nodes[0]);
            base=base.nodes[i];
        }
        if(pointwise)need(scope.length,'无法直接替换集合构造式绑定的项。请先证明对应的集合等式。');
        const {proof,to}=instance(node,bindings,scope);
        if(tree.equal(node,to))continue;
        const next=tree.clone(current);
        tree.assign(at(next,path),to);
        const local=path.slice(depth);
        if(row&&!pointwise){
            row=substitute(proof,base,node,to,local,scope,row);
        }else{
            const after=at(next,path.slice(0,depth)),prefix='v'.repeat(scope.length);
            const forward=substitute(proof,base,node,to,local,scope);
            const backward=substitute(emit(prefix+'.=s',[proof]),after,to,node,local,scope);
            let link=emit(prefix+'.<>',[forward,backward]);
            for(const parent of parents.reverse()){
                link=lift(parent.base,parent.scope,{[parent.i]:link});
            }
            need(tree.equal(link.value.nodes[0],current)&&tree.equal(link.value.nodes[1],next),
                '等号代换前后的公式不符。');
            if(row)row=emit('<<.<>1',[link,row]);
            else pair=pair?emit('.<>t',[pair,link]):link;
        }
        need(tree.equal(row?.value??pair.value.nodes[1],next),'等号代换没有命中所选位置。');
        current=next;
    }
    if(pair)need(tree.equal(pair.value.nodes[0],formula),'改写前的公式与原目标不一致。');
    need(!tree.equal(current,formula),'公式没有变化，请检查改写的方向和位置。');
    return row||pair;
}

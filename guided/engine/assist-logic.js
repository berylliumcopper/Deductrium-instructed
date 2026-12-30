import {ASTMgr} from './fs/astmgr.js';
import {ASTParser} from './fs/astparser.js';

const tree=new ASTMgr(), parser=new ASTParser();
const connectives=new Set(['~','>','<>','&','|']);
export const logical=node=>node.type==='sym'&&connectives.has(node.name);
export const propositional=node=>node.type==='replvar'||(logical(node)&&node.nodes.every(propositional));

// Given ∀x(P ↔ Q), replace P in both the existence and uniqueness clauses
// of dE!. In survival, ifft-EU enables the operation in mifft but does
// not put .<>rE! on the shelf. Use ordinary, replayable steps throughout.
export function uniqueCongruence(view,emit,scope,child){
    const prefix='v'.repeat(scope.length);
    if(view.deductions.includes('.<>rE!'))return emit(prefix+'.<>rE!',[child]);
    if(!view.enableMIFFT_RP)throw Error('请先取得「唯一存在量词内的替换」，才能在 ∃! 里面改写。');
    if(!view.deductions.includes('dE!'))throw Error('在唯一存在量词内改写需要定义 dE!。');
    let pointwise=child.value;
    for(const _ of scope)pointwise=pointwise.nodes[1];
    if(pointwise.name!=='V'||pointwise.nodes[1].name!=='<>')throw Error('请先证明逐点互推式。');
    const [x,link]=pointwise.nodes,[a,b]=link.nodes;
    const used=tree.getVarNames(child.value,new Set());
    const fs=view.formalSystem;
    let n=0,name;
    do name='u'+(++n);
    while(used.has(name)||fs.assert.isConst(name)||fs.fns.has(name)||fs.verbs.has(name));
    const y=parser.parse(name),eq={type:'sym',name:'=',nodes:[x,y]};
    const apply=(rule,...rows)=>emit(prefix+rule,rows);
    const definition=body=>emit(prefix+'dE!',[],[...scope,x,y,body]);
    const start=definition(a);
    // ∀x∀y(P(y)↔Q(y)) and ∀x∀y(P(x)↔Q(x)), with fresh y.
    const allY=emit(prefix+'<a6',[child],[y]);
    const both=emit(prefix+'<a6',[allY],[x]);
    const atY=emit(prefix+'vv<a4',[both],[y]);
    const atX=emit(prefix+'v<a6',[child],[y]);
    const premises=apply('vv.<>r&',atX,atY);
    const unchanged=emit(prefix+'vv.<>i',[],[...scope,x,y,eq]);
    const implies=apply('vv.<>r>',premises,unchanged);
    const exists=apply('.<>rE',child);
    const unique=apply('.<>rV',apply('v.<>rV',implies));
    const clauses=apply('.<>r&',exists,unique);
    return apply('.<>t',apply('.<>t',start,clauses),apply('.<>s',definition(b)));
}

// The old prover enumerates all valuations and saves the entire proof.
// Use a budget on the actual skeleton, before allocating a truth table.
// Unlike 2.0 we cannot leave a lazy certificate in a 1.0 save.
export function propositionalProver(fs,access,record,typing=false){
    const proofs=[];
    let remaining=typing?1024:32768;
    return formula=>{
        if(!access.tautology)throw Error('需要先解锁命题逻辑自动推理 mcpt。');
        fs.assert.checkGrammer(formula,'p');
        fs.assert.getReplVarsType(formula,{},false);
        const atoms=[];
        let size=0;
        function skeleton(node){
            ++size;
            if(logical(node))return {type:'sym',name:node.name,nodes:node.nodes.map(skeleton)};
            let i=atoms.findIndex(a=>tree.equal(a,node));
            if(i<0)i=atoms.push(node)-1;
            return {type:'replvar',name:'$'+i};
        }
        const shape=skeleton(formula);
        let proof=proofs.find(p=>tree.equal(p.shape,shape));
        if(!proof){
            remaining-=size*2**atoms.length;
            if(remaining<0)throw Error('命题骨架过大，生成完整证明需要枚举 '+atoms.length+' 个原子命题的取值。请先拆出较短的引理。');
            let name;
            try{
                name=record((key,source)=>fs.metaCompleteTheorem(shape,key,source));
            }catch(e){
                const labels=atoms.map((atom,i)=>'$'+i+' 对应 '+parser.stringifyTight(atom));
                throw Error((e?.message||e)+'。'+labels.join('，'));
            }
            proof={shape,name};
            proofs.push(proof);
        }
        const rule=fs.deductions[proof.name];
        if(rule.conditions.length||!tree.equal(rule.conclusion,shape))throw Error('命题骨架证明与输入不符。');
        return {name:proof.name,args:rule.replaceNames.map(n=>atoms[Number(n.slice(1))])};
    };
}

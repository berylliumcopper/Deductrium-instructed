import {fsReference} from '../content/reference/reference-fs.mjs';
import {extraReference} from '../content/reference/reference-extra.mjs';
import {typeAbbreviations as types} from '../engine/tt/abbreviations.js';
import {questionStatement} from '../content/statements/statements.mjs';
import {notation,readings} from '../optional/notation.mjs';
import {symmetrySymbols} from '../optional/symmetry-reference.mjs';

// A printed abbreviation belongs to the paragraph that introduces it. Only
// actual names in the statement link to a rule, a notebook or a definition task.
const formal={
    omega:['domega','omega　最小的归纳集 ω'],
    Pr1:['d()pr','Pr1((x,y))　有序对的第一项 x'],
    Pr2:['d()pr','Pr2((x,y))　有序对的第二项 y'],
    Equiv:['dEquiv','Equiv(a,b)　a 和 b 之间存在一一对应'],
    Pow:['dPow','Pow(a)　由 a 的所有子集组成的幂集'],
    WellOrder:['dOrder','WellOrder(x,r)　r 是 x 上的全序，x 的每个非空子集都有最小元'],
    Prime:['dPrime','Prime(n)　自然数 n 没有 1 和自身以外的自然数因子。这里允许 n=1。'],
    Z:['dfZ','Z((a,b))　用自然数对 (a,b) 表示整数 a−b。'],
    Q:['dfQ','Q((a,b))　用整数对 (a,b) 表示有理数 a/b，分母 b 不能为零。'],
    Q2R:['dQ2R','Q2R(q)　把有理数 q 看成实数，取所有严格小于 q 的有理数'],
    Union:['dU','Union(a)　把 a 的所有成员取并集'],
    sqrt:['dsqrt','sqrt(x)　非负实数 x 的非负平方根'],
    Qsqrt2:['dQsqrt2','Qsqrt2　所有能写成 a+b√2 的实数，其中 a、b 是有理数'],
    Cauchy:['dCauchy','Cauchy(l)　l 是有理柯西列。任给正有理数 e，从某一项起，任意两项之差的平方都不超过 e。'],
    Rising:['dCauchy2R','Rising(l)　l 是 ℕ×ℚ 的子集。若 (u,a)、(v,b) 都在 l 中且 u≤v，就有 a≤b。'],
    Cauchy2R:['dCauchy2R','Cauchy2R(l)　所有严格小于 l 中某一项的有理数']
};
const rules=new Map(fsReference.map(card=>[card.id,card]));
const typeRules=new Map(extraReference.map(card=>[card.id,card]));
const local={
    45:'把纸上的 A、B 换成 $0、$1。同一个参数无论出现几次，都要填同一句公式。',
    682:'$a1、$a2 表示替换前后的前件，$b1、$b2 表示替换前后的后件。',
    618:'把归纳的性质写作 P(t)。题面用 $0 表示性质公式，用 $1 标出要替换的变量。三种代入分别得到 P(∅)、P(x) 和 P(x∪{x})。',
    2853:'第 n 项写作 Q((+1,Z((n+1,0))))。分子是整数 +1，分母是自然数 n+1 对应的整数，合起来就是 1/(n+1)。'
};
// Keep the displayed formula intact. In the formal language omegaU{omega}
// is a union, and Q in x@Q has a different role from Q in Q((a,b)).
const pieces=text=>text.split(/(omega(?=U\{)|[A-Za-z_][A-Za-z0-9_']*)/g);
const applied=(name,next)=>!['Z','Q'].includes(name)||/^\s*\(/.test(next);
export function statementSymbols(q,library){
    const result=new Map();
    const own=library.namedInputs.get(q.id)??[];
    const given=notation(q);
    const tt=q.kind.startsWith('t');
    const parts=pieces(questionStatement(q));
    for(let i=1;i<parts.length;i+=2){
        const name=parts[i];
        if(result.has(name))continue;
        if(!tt){
            if(q.fsSetup&&symmetrySymbols.has(name)){
                const card=symmetrySymbols.get(name);
                result.set(name,{line:card.line,card,formal:true});
            }else if(Object.hasOwn(formal,name)&&applied(name,parts[i+1])){
                const [id,line]=formal[name];
                result.set(name,{line,card:rules.get(id),formal:true});
            }
            continue;
        }
        const source=own.find(s=>s.name===':='+name);
        if(source){
            result.set(name,{source,line:name+'　沿用你在「'+source.title+'」中写的定义'});
        }else if(given?.direct.includes(name)){
            const entry=readings[name];
            result.set(name,{entry,line:entry.signature+'　'+(entry.meaning??entry.title)});
        }else if(Object.hasOwn(types,name)){
            result.set(name,{line:types[name],card:typeRules.get(name)});
        }
    }
    return result;
}

export function statementExample(q,symbols){
    const lines=[];
    if(local[q.sourceLine])lines.push(local[q.sourceLine]);
    if(q.kind==='p'||q.kind==='d'){
        if(q.target.includes('#nf('))lines.push('#nf(P,x)　要求 x 在 P 中不自由出现。');
        if(q.target.includes('#rp('))lines.push('#rp(P,x,t)　把 P 中自由出现的 x 换成 t。');
    }
    if([576,2791,2796].includes(q.sourceLine))lines.push(
        '(x1a,x2a) 和 (x1b,x2b)　同一个 x 的两份代表。数字区分坐标，末尾的 a、b 区分两份代表。y 同理。');
    if(q.id==='opt.rb.chain'||q.id==='opt.rb.chainBack'){
        const fromWin=q.id==='opt.rb.chain';
        lines.push(fromWin?'前提　从接根后的胜法读出九格表的结果。':'前提　从九格表的结果构造接根后的胜法。',
            '从 Pn:nat 开始读整条链的目标。p、q 是两串标记，最多读 n 格。',
            'hold (stalkR n p) (stalkR n q)　蓝方在左链减右链的差局里后走能赢。',
            'lexR n p q　左链的字典序不小于右链。',
            fromWin?'已知有胜法，证明字典序的比较成立。':'已知字典序的比较成立，构造胜法。');
        return lines.join('\n');
    }
    if(q.id==='opt.rb.table'||q.id==='opt.rb.tableBack'){
        // Reading the two axes is more useful here than a list of nested type names.
        lines.push('compareR a i j　按左边的 i 选行，右边的 j 选列。“原”表示继续比较两棵树冠，即命题 a。',readings.compareR.equations,
            q.id==='opt.rb.table'?'给定 hold x y → a。从接根后的胜法推出表中的命题。':
                '给定 a → hold x y。从表中的命题构造接根后的胜法。');
        return lines.join('\n');
    }
    for(const [name,{line,entry}] of symbols){
        // The counting methods and the detector have their own worked examples.
        if(q.claim&&entry)continue;
        if(q.sourceLine===2853&&['Z','Q'].includes(name))continue;
        if(name==='not'&&q.section!=='tt-functions'&&q.section!=='tt-connectives'&&q.section!=='tt-equality')continue;
        lines.push(line);
    }
    return lines.join('\n');
}

export function linkSymbols(formula,symbols,actions){
    if(!symbols.size)return;
    const parts=pieces(formula.textContent);
    formula.replaceChildren(...parts.map((name,i)=>{
        const symbol=symbols.get(name);
        if(!symbol||symbol.entry&&!actions.available||symbol.formal&&!applied(name,parts[i+1]))return name;
        const {card,source,entry,line,formal}=symbol;
        const link=document.createElement('button');
        link.className='notation-link';
        link.type='button';
        link.textContent=name;
        link.title=entry?.definition??line;
        link.setAttribute('aria-label',source?'回看定义题「'+source.title+'」':'查看 '+name+' 的定义');
        link.onclick=source?()=>actions.source(source):
            formal?()=>actions.reference(card):()=>actions.definition(name,card);
        return link;
    }));
}

import {lessons} from './lessons.mjs';
import {allTolls} from '../course/economy.mjs';
import {requiredProofTools,hasProofTool} from '../course/proof-unlocks.mjs';

export const domains={N:'自然数',Z:'整数',Q:'有理数',R:'实数'};
export const naturalGate=allTolls.find(g=>g.sourceLine===758);
// On the course route, 763 already uses the multiplication unlocked by 581,
// and 2848 uses addition, subtraction and multiplication of cuts. Keep the
// representative exercises even if their definitions were bought separately.
export const offers=[
    {id:'kitN',price:naturalGate.cost,any:[722,757,763]},
    {id:'polyN',price:5000,requires:[715,719,720,721,722,735]},
    {id:'kitZ',price:5000,requires:[576,763]},
    {id:'polyZ',price:5000,requires:['opt.test.z']},
    {id:'kitQ',price:8000,requires:[2791,2796,2794]},
    {id:'polyQ',price:10000,requires:['opt.test.q']},
    {id:'kitR',price:10000,requires:[2848]},
    {id:'polyR',price:10000,any:[2844,2845,2846]}
].map(item=>{
    const domain=item.id.at(-1),poly=item.id.startsWith('poly');
    return {...item,domain,poly,requires:[...(poly?['kit'+domain]:[]),...item.requires||[]],
        title:domains[domain]+(poly?'多项式化简':'运算律包')};
});

const trials=[
    {id:'opt.test.z',sourceLine:-901,anchor:763,title:'整数的平方差',requires:['kitZ'],
        target:'Vi:Vj:(i@Z>j@Z>(i+j)*(i-j)=i*i-j*j)',
        intro:'平方差公式把 i²−j² 写成两个数的乘积 (i+j)(i−j)。例如 i=2、j=5 时，两边都是 −21。现在要证明它对任意整数 i、j 都成立。可以直接引用整数运算律包里的定理。\n公式里的 Vi:Vj: 表示对所有 i、j，i@Z 和 j@Z 是它们属于整数的条件。平方用同一个数乘以自己表示。通过后可购买整数多项式化简器。',
        ask:'如果要检验一个整数 u 是不是 i*i 减去 j*j 的差，给 u 加上什么，结果应该恰好是 i*i？'},
    {id:'opt.test.q',sourceLine:-902,anchor:2794,title:'两点间的插值',requires:['kitQ'],
        target:'Vi:Vj:Vk:(i@Q>j@Q>k@Q>i+k*(j-i)=(1q-k)*i+k*j)',
        intro:'从有理数 i 走向 j，位移是 j−i。走完全程的 k 倍，到达 i+k(j−i)。另一种算法给起点和终点分别赋予权重 1−k 和 k，算出 (1−k)i+kj。取 k=0 得到起点，取 k=1 得到终点，取 k=1/2 则是中点。\n证明两式对所有有理数 i、j、k 都相等。可以直接引用有理数运算律包里的定理。k 小于 0 或大于 1 时，点可以落在线段外。1q 是有理数 1 的写法。通过后可购买有理数多项式化简器。',
        ask:'若 k=1/3，从 k*i 到 k*j 的位移该怎样用 j−i 表示？当 j 比 i 小时呢？'}
];
// Check the actual statement and the definitions inserted with it. The
// expanded target repeats some definitions thousands of times. Tools used
// only by a particular solution belong in the walkthrough, not in this list.
function statementTools(q){
    const tools=new Set(requiredProofTools(q));
    if(q.fsSetup)for(const id of ['dX','d<','dE!','d()','andor','iff','1st'])tools.add(id);
    if(q.id==='opt.symmetry.ext')tools.add('d()pr');
    if(q.kind==='t'){
        for(const row of q.setup){
            const target=row.split(' := ')[1];
            for(const tool of requiredProofTools({...q,target}))tools.add(tool);
        }
        const text=[q.target,...q.setup].join('\n');
        if(text.includes('->'))tools.add('ttsimplFn');
        if(tools.has('ttsimplEq'))tools.add('ttEq');
        if(text.includes('ind_True'))tools.add('ttindTrue');
        if(text.includes('ind_False'))tools.add('ttindFalse');
        if(/\bind_eq\b/.test(text))tools.add('ttindeq');
        if(/\bind_Prod\b/.test(text))tools.add('ttindProd');
        if(tools.has('ttrecS1')){
            tools.add('ttap2');
            tools.add('ttransC');
        }
    }
    return [...tools];
}
export const electives=[...lessons.map(q=>({...q,option:'courses',statementTools:statementTools(q)})),
    ...trials.map(q=>({...q,option:'algebra',kind:'p',reward:0,hints:[]}))];
export const electiveById=new Map(electives.map(q=>[q.id,q]));
// Only the two follow-up verifications have a paid alternative. The
// purchase has the very same prerequisites as doing that exercise.
export const lessonShortcuts=[
    ['opt.symmetry.unit','右单位律',500],['opt.symmetry.existence','左逆的唯一存在性',500]
].map(([lesson,title,price])=>{
    const {requires,statementTools}=electiveById.get(lesson);
    return {id:'shortcut.'+lesson,lesson,title,price,requires,statementTools};
});
// Access to a lemma is separate from proving it. Use this only when
// checking prerequisites, never for progress, verification or rewards.
export function hasLessonAccess(id,state){
    return !!state.creative||state.passed.includes(id)||
        !!(state.shortcuts?.includes(id)&&lessonShortcuts.some(o=>o.lesson===id));
}
export function missing(item,state){
    if(state.creative||item.id==='kitN'&&state.naturalClaim)return [];
    const has=id=>typeof id==='number'?state.lines.includes(id):
        hasLessonAccess(id,state)||state.owned.includes(id);
    const mandatory=item.requires.filter(id=>!has(id));
    for(const id of item.statementTools||[]){
        if(!hasProofTool(id,t=>state.tools.includes(t)))mandatory.push(id);
    }
    return item.any&&!item.any.some(has)?mandatory.concat(item.any):mandatory;
}

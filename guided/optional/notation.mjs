import {symbolReadings} from './symbol-readings.mjs';
import {stairNotes} from './stair-counting.mjs';
import {playHelpers} from './lessons.mjs';
import {treeHelpers,weightHelpers} from './red-blue-lessons.mjs';

// The reading order follows the mathematical definitions. The formal rows
// and their dependencies are always taken from the actual notebook setup.
export const readings={...stairNotes,...symbolReadings};
const tokens=text=>text.match(/[A-Za-z_][A-Za-z0-9_']*/g)??[];
const cache=new WeakMap();
export function notation(q){
    if(!q.setup?.length)return;
    if(cache.has(q))return cache.get(q);
    const rows=new Map(q.setup.map(row=>[row.split(' := ')[0],row]));
    const direct=[...new Set(tokens(q.target))].filter(name=>rows.has(name));
    // Walk backwards through the lesson's ordered, non-recursive definitions.
    function dependencies(name){
        const used=new Set(tokens(rows.get(name).split(' := ')[1]));
        const result=[];
        for(const [key,row] of [...rows].reverse()){
            if(!used.has(key))continue;
            result.push(row);
            for(const symbol of tokens(row))used.add(symbol);
        }
        return result.reverse();
    }
    // A notation can already occur in the explanation of a move or in
    // another definition before it occurs directly in a target.
    const used=new Set([...direct,...tokens(q.intro)]);
    for(const name of direct)for(const row of dependencies(name))used.add(row.split(' := ')[0]);
    // The implementation can hide a mathematical dependency. For instance,
    // hold and lead are projections of one recursion. Follow their readings
    // too. A Set handles mutually defined notions such as firstB and lastB.
    for(const name of used){
        if(!rows.has(name)||!Object.hasOwn(readings,name))continue;
        const {definition,equations,example}=readings[name];
        for(const ref of tokens([definition,equations,example].join(' ')))used.add(ref);
    }
    const names=Object.keys(readings).filter(name=>rows.has(name)&&used.has(name));
    const result={rows,direct,dependencies,names};
    cache.set(q,result);
    return result;
}

function element(tag,text){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    return el;
}

const helpers={...playHelpers,...treeHelpers,...weightHelpers,
    'opt.probe':'把整列灯记作 s:streamD，s i 是 i 号灯的读数。prefixD s 在 s 的开头添一个 0b，因此亮灯的位置向后挪一格。pulseD 就从只亮 0 号的灯列开始，每轮挪一格。\n节点标记 l 的类型是 labelD，fanD l 给出分支的编号类型。叶子没有后续分支，编号类型为 False。询问节点有两个分支，编号类型为 Bool。\n用 W 归纳定义 runD 时，每个分支已经给出了从灯列到读数的函数。这个函数的类型叫 outputD。branchLamp 根据标记选择 leafD 或 askD。以 2 号灯为例，askD 2 f s 先看 s 2，再把原来那整列灯交给 f (s 2)。'
};

export function appendHelpers(host,q){
    const notes=notation(q),text=helpers[q.id];
    if(!text&&!notes?.rows.has('Menu'))return;
    const details=element('details');
    details.className='lesson-helpers';
    details.append(element('summary','工作台写法与用例'));
    if(notes?.rows.has('Menu')){
        details.append(element('p','走法表 m:Menu 的两列分别给蓝方、红方的走法编号。去处函数 f 接收 inl i 或 inr j，给出走完这一步的局面。比如 f (inl i) 就是蓝方走第 i 手后的余局。'));
        if(notes.rows.has('Node'))details.append(element('p','node m f 把表和去处合成一份记录 x:Node。用 menu x 和 walk x 分别取回 m 和 f，写 draw x 就把记录还原为一棵游戏树。'));
        if(notes.rows.has('bm'))details.append(element('p','bl x 和 re x 分别是两列的编号类型。蓝方走 i 后留下 bm x i，红方走 j 后留下 rm x j。'));
    }
    if(text)for(const line of text.split('\n'))details.append(element('p',line));
    host.append(details);
}

// A bookmark may land in the middle of a chapter. Keep the definitions
// available in dependency order without repeating several screens of notes.
export function appendNotation(host,q){
    const notes=notation(q);
    if(!notes?.names.length)return;
    for(const [title,text] of q.methods??[]){
        const method=element('div');
        method.className='count-method';
        method.append(element('h4',title),element('p',text));
        host.append(method);
    }
    const box=element('details');
    box.className='lesson-notation';
    const names=notes.direct.length?notes.direct:notes.names;
    const label=names.slice(0,3).join('、')+(names.length>3?' 等':'');
    box.append(element('summary','回顾 '+label+' 的定义与用例'));
    for(const name of notes.names){
        const {title,signature,definition,equations,example,implementation,recursion}=readings[name];
        const entry=element('div'),label=element('div');
        entry.dataset.symbol=name;
        label.className='notation-heading';
        if(title)label.append(element('div',title));
        label.append(element('code',signature??name));
        entry.append(label,element('p',definition));
        if(equations)entry.append(element('pre',equations));
        if(example)entry.append(element('p',example));
        if(implementation)entry.append(element('p',implementation));
        if(recursion)entry.append(element('pre',recursion));
        box.append(entry);
        const details=element('details');
        details.append(element('summary','查看 '+name+' 的工作台定义'));
        const prior=notes.dependencies(name);
        if(prior.length&&implementation){
            details.append(element('pre',[...prior,notes.rows.get(name)].join('\n')));
        }else{
            details.append(element('pre',notes.rows.get(name)));
            if(prior.length){
                const uses=element('details');
                uses.append(element('summary','这行用到的定义 · '+prior.length+' 行'));
                uses.ontoggle=()=>{
                    if(uses.open&&uses.childElementCount===1)uses.append(element('pre',prior.join('\n')));
                };
                details.append(uses);
            }
        }
        entry.append(details);
    }
    host.append(box);
}

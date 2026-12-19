import {theoremPacks as definitions} from '../content/logic/theorem-packs.mjs';
import {proofUnlocks} from './proof-unlocks.mjs';
import {tolls,shortcuts} from './economy.mjs';

// Keep the first exercise as the guide's preferred route. Each other
// exercise is an independent way to qualify, never another required step.
export const theoremPacks=definitions.map(pack=>{
    const fee=tolls.find(gate=>gate.grants.includes(pack.id));
    const shortcut=shortcuts.find(gate=>gate.grants.includes(pack.id));
    const sources=proofUnlocks.filter(route=>route.tools.includes(pack.id));
    if(sources.some(r=>r.lines.length!==1)||fee&&fee.after?.length!==1)throw Error('无法识别定理包的解锁条件 '+pack.id);
    const lines=fee?[...fee.after,...(fee.afterAny||[])]:sources.flatMap(route=>route.lines);
    if(!lines.length)throw Error('缺少定理包入口 '+pack.id);
    return {...pack,fee,shortcut,lines,line:lines[0]};
});
export const packById=new Map(theoremPacks.map(pack=>[pack.id,pack]));
export const packsFor=q=>theoremPacks.filter(pack=>pack.lines.includes(q.sourceLine));
export const packTerms=pack=>[pack.title,pack.id,pack.questionAlias,...pack.rules];

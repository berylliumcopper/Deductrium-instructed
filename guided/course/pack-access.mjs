import {theoremPacks as definitions} from '../content/logic/theorem-packs.mjs';
import {proofSources} from './proof-unlocks.mjs';
import {tolls,shortcuts} from './economy.mjs';

// The flat list indexes book pages. Eligibility uses the complete proof
// condition or the purchase gate, never an arbitrary entry in the index.
export const theoremPacks=definitions.map(pack=>{
    const fee=tolls.find(gate=>gate.grants.includes(pack.id));
    const shortcut=shortcuts.find(gate=>gate.grants.includes(pack.id));
    const sources=proofSources.filter(route=>route.tools.includes(pack.id));
    const route=sources.find(r=>r.requirements);
    if(route&&sources.length!==1||fee&&fee.after?.length!==1)throw Error('无法识别定理包的解锁条件 '+pack.id);
    const lines=fee?[...fee.after,...(fee.afterAny||[])]:sources.flatMap(route=>route.lines);
    if(!lines.length)throw Error('缺少定理包入口 '+pack.id);
    return {...pack,fee,shortcut,route,lines,line:route?.requirements.at(-1).lines[0]??lines[0]};
});
export const packById=new Map(theoremPacks.map(pack=>[pack.id,pack]));
export const packsFor=q=>theoremPacks.filter(pack=>pack.lines.includes(q.sourceLine));
export const packTerms=pack=>[pack.title,pack.id,pack.questionAlias,...pack.rules];

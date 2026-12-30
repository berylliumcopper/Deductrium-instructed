import {groupCards} from './symmetry-cards.mjs';
import {symmetryGrants} from './symmetry-grants.mjs';
import {groupRecords} from '../engine/group-records.js';

// Display the statements the student actually receives. In particular the
// function-definition rules dfAt and dfGinv have an existence premise.
const records=new Map(Object.values(groupRecords).flat());
const batchesByName=new Map(Object.entries(groupRecords).flatMap(([key,rows])=>rows.map(([name])=>[name,key])));
export const symmetrySymbols=new Map();
export const symmetryCards=groupCards.map(({key,title,description,example,pitfall,items})=>{
    const grant=symmetryGrants.get(key);
    const rules=items.map(([name,meaning,symbol])=>{
        if(symbol&&!symmetrySymbols.has(symbol))symmetrySymbols.set(symbol,{id:name,line:meaning});
        return {name,meaning,symbol,formula:records.get(name)[0]};
    });
    const names=rules.map(r=>r.name);
    const aliases=rules.flatMap(r=>[r.name,r.symbol,r.meaning]).filter(Boolean);
    // Status describes this card, not every earlier grant in its proof.
    const batches=[...new Set(names.map(n=>batchesByName.get(n)))];
    return {grant,title,description,example,pitfall,rules,names,aliases,batches};
});

export const symmetryCardByKey=new Map(symmetryCards.map(c=>[c.grant.key,c]));
// Match the actual statement so a different definition with the same
// symbol in an imported notebook never acquires the textbook description.
export const symmetryRuleMeanings=new Map(symmetryCards.flatMap(c=>c.rules.map(r=>[r.formula,r.meaning])));
export function cardsFor(section){
    const ids=new Set(section.questions.map(q=>q.id));
    return symmetryCards.filter(({grant})=>ids.has(grant.anchor.id));
}

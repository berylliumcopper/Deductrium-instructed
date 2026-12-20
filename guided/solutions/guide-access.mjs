import {cardForTool,gateTitle} from '../course/unlock-cards.mjs';
import {packById} from '../course/pack-access.mjs';
import {visibleTools,hasProofTool,proofSources,requiredProofTools} from '../course/proof-unlocks.mjs';
import {allTolls,tollsFor} from '../course/economy.mjs';
import {unlockItems} from '../content/unlock-items.mjs';

// A candidate proof or entrance is not an award. Only the changes to the
// simulated notebook establish when to explain a purchase or a free tool.
export function guideAccess(guide){
    const events=new Map(),origins=new Map(),entrances=new Map(),presented=new Map();
    const fees=new Map(allTolls.map(g=>[g.id,g]));
    const feesFor=id=>allTolls.filter(g=>g.grants.includes(id));
    for(const step of guide.route.steps){
        const line=step.sourceLine,at=[];
        function record(ids,purchase){
            const gate=purchase&&fees.get(purchase.id);
            const pack=packById.get(ids[0]),card=cardForTool.get(ids[0]);
            const title=pack?.title||(gate?gateTitle(gate):card?.title);
            if(!title)throw Error('Missing tool title for '+ids);
            const exercise=card?.exercise;
            const names=exercise?[]:unlockItems(ids);
            const items=names.filter(name=>!presented.has(name));
            // An extension can contain a previously introduced command,
            // or even consist entirely of commands already available.
            if(names.length&&!items.length&&!gate){
                for(const id of ids)origins.set(id,presented.get(unlockItems([id])[0]));
                return;
            }
            const entry={line,index:at.length,title,ids,items,exercise,pack,gate,purchase,
                routes:proofSources.filter(r=>r.tools.includes(ids[0])),
                gates:gate?[gate]:feesFor(ids[0])};
            for(const name of items)presented.set(name,entry);
            for(const id of ids)origins.set(id,entry);
            if(gate)entrances.set(gate.id,entry);
            at.push(entry);
        }
        for(const paid of step.purchases)record(visibleTools(paid.grants),paid);
        const groups=new Map();
        for(const id of visibleTools(step.grants)){
            const key=cardForTool.get(id)??id;
            if(!groups.has(key))groups.set(key,[]);
            groups.get(key).push(id);
        }
        for(const ids of groups.values())record(ids);
        if(at.length)events.set(line,at);
    }
    function earlier(q,recipe){
        const found=new Set();
        function include(entry){
            if(entry&&guide.positions.get(entry.line)<guide.positions.get(q.sourceLine))found.add(entry);
        }
        const ids=visibleTools([...new Set([...requiredProofTools(q),...(recipe.tools||[]).flat(Infinity)])]);
        for(const id of ids){
            const entry=origins.get(id);
            if(entry&&guide.positions.get(entry.line)<=guide.positions.get(q.sourceLine))include(entry);
            else for(const [other,origin] of origins)if(hasProofTool(id,k=>k===other))include(origin);
        }
        for(const gate of tollsFor(q))include(entrances.get(gate.id));
        return [...found].sort((a,b)=>guide.positions.get(a.line)-guide.positions.get(b.line));
    }
    return {events,origins,earlier};
}

// Each group is a choice. Distinct groups must all be satisfied, even
// when a proof occurs in more than one group. Keep storage linear in the
// number of choices. Only the route planner needs concrete proof sets.
export const groups=(...choices)=>choices.map(choice=>({lines:[choice].flat()}));
export function grouped(tools,...choices){
    const requirements=groups(...choices);
    return {tools:tools.split(' '),requirements,lines:[...new Set(requirements.flatMap(p=>p.lines))]};
}
export function meetsGroups(requirements,passed,hasLegacy=()=>false){
    return requirements.every(part=>part.lines.some(n=>passed.has(n))||
        Boolean(part.legacyFlag&&hasLegacy(part.legacyFlag)));
}
export function proofPaths({lines,requirements}){
    if(!requirements)return [lines];
    let paths=[[]];
    for(const group of requirements){
        const next=[];
        for(const path of paths){
            const choices=group.lines.some(n=>path.includes(n))?[path]:group.lines.map(n=>[...path,n]);
            for(const candidate of choices){
                if(next.some(p=>p.every(n=>candidate.includes(n))))continue;
                for(let i=next.length-1;i>=0;i--)if(candidate.every(n=>next[i].includes(n)))next.splice(i,1);
                next.push(candidate);
            }
        }
        paths=next;
    }
    return paths;
}

// The catalogue and the budget must mark the same route as the primary
// one. Alternative witnesses remain valid without becoming compulsory.
export function preferredSources(routes,order,excluded,returning){
  const ranked=routes.filter(route=>route.lines.every(line=>!excluded(line)))
    .map(route=>({
      route,
      revisit:route.lines.some(returning),
      position:Math.max(...route.lines.map(line=>order.get(line)??Infinity))
    }));
  // Prefer the mainline over a return, then the first route the reader can finish.
  ranked.sort((a,b)=>Number(a.revisit)-Number(b.revisit)||a.position-b.position);
  const sources=new Map();
  for(const {route} of ranked)for(const tool of route.tools)if(!sources.has(tool))sources.set(tool,route);
  return sources;
}

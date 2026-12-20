// Each group is a choice. Distinct groups must all be satisfied, even
// when a proof occurs in more than one group. Keep storage linear in the
// number of choices. The planner and the display may derive proof sets.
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

// Compose only the display. For instance, all pairs A_i or B_j mean
// "all A" or "all B". Keep independent choices and historical receipts apart.
// All returned parts are required. An ordinary part needs any one of its
// lines. For a part with paths, finish every line of any one path.
export function displayProofGroups(requirements){
  const choices=requirements.filter(p=>p.lines.length>1&&!p.legacyFlag);
  const columns=new Map();
  for(const part of choices)for(const n of part.lines){
    if(!columns.has(n))columns.set(n,[]);
    columns.get(n).push(part);
  }
  const common=[...columns.values()].sort((a,b)=>b.length-a.length)[0];
  if(!common||common.length<2)return requirements;
  // The function extensionality route also has a separate choice of two
  // proofs. Factor the repeated clauses alone if the whole list grows.
  for(const bundle of [choices,common]){
    const paths=proofPaths({requirements:bundle});
    if(paths.length>3||paths.flat().length>=bundle.reduce((sum,p)=>sum+p.lines.length,0))continue;
    const combined={paths,lines:[...new Set(paths.flat())]};
    return requirements.flatMap(p=>p===bundle[0]?[combined]:bundle.includes(p)?[]:[p]);
  }
  return requirements;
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

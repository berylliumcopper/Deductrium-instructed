import {chapters} from '../course/library.mjs';
import {groupSpecs} from '../content/curriculum.mjs';
import {planGuideRoute} from './proof-route.mjs';
import {continuousClassic} from './continuous-classic.mjs';
import {continuousTypes} from './continuous-type.mjs';

export function buildContinuousGuide(library,rewards,solutions){
    const editorial=chapters.flatMap(ch=>library.byChapter.get(ch.id)
        .flatMap(section=>groupSpecs[section.id].flatMap(group=>group.lines)));
    const route=planGuideRoute({library,rewards,solutions,order:editorial});
    const stepByLine=new Map(route.steps.map((step,i)=>[step.sourceLine,{...step,number:i+1}]));
    const partials=[...route.partials].sort((a,b)=>a.sourceLine-b.sourceLine);
    const appendix=[...route.refuted,...route.explorations,...partials,...route.blocked.map(item=>item.question)];
    const ordered=[...route.steps.map(step=>step.question),...appendix]
        .map(q=>({line:q.sourceLine,q,recipe:solutions[q.sourceLine]||{}}));
    const formal=ordered.filter(({q})=>q.kind==='p'||q.kind==='d');
    const types=ordered.filter(({q})=>q.kind.startsWith('t'));
    const plans=new Map([...continuousClassic(formal),...continuousTypes(types)]);
    const records={},order=ordered.map(entry=>entry.line);
    for(const {line,recipe} of ordered){
        records[line]={...recipe,...plans.get(line),complete:Boolean(recipe.sections?.length)};
    }
    return {library,rewards,chapters,records,route,stepByLine,...guideReferences(order,records),
        order,appendix:appendix.map(q=>q.sourceLine)};
}

// Rebuild both directions in reading order, including after a reader
// changes the set of exercises displayed between two existing proofs.
export function guideReferences(order,records){
    const positions=new Map(),consumers=new Map();
    for(const [i,line] of order.entries()){
        positions.set(line,i);
        for(const source of records[line].imports||[]){
            if(source.line===line)continue;
            if(!positions.has(source.line))throw Error('攻略引用了后面才会定义的 '+source.name+'（题目 '+line+'）');
            if(!consumers.has(source.line))consumers.set(source.line,new Map());
            const names=consumers.get(source.line);
            if(!names.has(source.name))names.set(source.name,[]);
            names.get(source.name).push(line);
        }
    }
    return {positions,consumers};
}

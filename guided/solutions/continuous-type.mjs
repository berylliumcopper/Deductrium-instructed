import {ASTParser} from '../engine/tt/astparser.js';
import {experiment} from '../engine/tools-for.mjs';

const parser=new ASTParser();
const binders=new Set(['L','P','S','W']);

// Compare parsed terms modulo bound-variable names. Resolve free names in
// the notebook context, so matching text alone never certifies reuse.
export function normalTypeTerm(term,resolve=name=>name,scope=[]){
    if(term.type==='var'){
        const index=scope.lastIndexOf(term.name);
        return index<0?['free',resolve(term.name)]:['bound',scope.length-1-index];
    }
    if(binders.has(term.type)){
        const [domain,body]=term.nodes;
        return [term.type,normalTypeTerm(domain,resolve,scope),normalTypeTerm(body,resolve,[...scope,term.name])];
    }
    return [term.type,term.name,...(term.nodes||[]).map(node=>normalTypeTerm(node,resolve,scope))];
}

export const typeDefinitionName=term=>term.type===':='&&term.nodes[0]?.type==='var'?term.nodes[0].name:null;

function freeNames(term,found=new Set(),scope=[]){
    if(term.type==='var'){
        if(!scope.includes(term.name))found.add(term.name);
    }else if(binders.has(term.type)){
        freeNames(term.nodes[0],found,scope);
        freeNames(term.nodes[1],found,[...scope,term.name]);
    }else{
        for(const node of term.nodes||[])freeNames(node,found,scope);
    }
    return found;
}

// For a proof we need every free reference, even if an unrelated binder
// elsewhere in the same term prevents making a safe textual link.
export function typeDependencies(command){
    const term=parser.parse(command);
    return freeNames(typeDefinitionName(term)===null?term:term.nodes[1]);
}

// Links in the reader must respect the same scope as the proof. A name
// used both freely and as a binder is left plain to avoid linking a local
// variable to a different definition with the same spelling.
export function typeReferences(command){
    const term=parser.parse(command);
    const body=typeDefinitionName(term)===null?term:term.nodes[1];
    const names=freeNames(body);
    function removeBinders(node){
        if(binders.has(node.type))names.delete(node.name);
        node.nodes?.forEach(removeBinders);
    }
    removeBinders(body);
    return names;
}

function namedGoal(q){
    return q.kind==='t:='?q.name?.slice(2):null;
}

function targetNames(q,recipe){
    if(recipe.lemmaTarget)return freeNames(parser.parse(recipe.lemmaTarget));
    if(q.kind==='t')return freeNames(parser.parse(q.target));
    return [];
}

function copySection(section,kept){
    const copy={...section,commands:kept.map(index=>section.commands[index])};
    if(section.results?.length===section.commands.length)copy.results=kept.map(index=>section.results[index]);
    return copy;
}

const citation=({name,line})=>({name,line});

// Input is the full type recipes in the guide's teaching order. An
// exercise's additions become available only to later ordinary notebook
// exercises, never to or from an isolated extensionality experiment.
export function continuousTypes(ordered){
    const output=new Map(),available=new Map();
    const byLine=new Map(ordered.map(entry=>[entry.line,entry.q]));
    let identity=0;
    function recordReuse(imports){
        for(const imported of imports.values()){
            const origin=output.get(imported.line);
            if(!origin.exports.some(record=>record.name===imported.name))origin.exports.push(citation(imported));
        }
    }
    function planRecipe(line,q,recipe,sourceSections,{partial=false}={}){
        if(experiment(q))return {sections:sourceSections,imports:new Map(),additions:new Map()};
        const additions=new Map(),imports=new Map(),sections=[];
        const find=name=>additions.get(name)??available.get(name);
        const reference=name=>{
            const entry=find(name);
            if(entry&&!additions.has(name))imports.set(name,entry);
        };
        for(const section of sourceSections){
            const kept=[];
            for(const [index,command] of section.commands.entries()){
                const term=parser.parse(command);
                const name=typeDefinitionName(term);
                if(name!==null){
                    const body=term.nodes[1];
                    const normal=JSON.stringify(normalTypeTerm(body,key=>{
                        const declaration=find(key);
                        return declaration?['definition',declaration.identity]:key;
                    }));
                    const previous=find(name);
                    if(previous){
                        if(previous.normal===normal)continue;
                        throw Error('Incompatible type-guide declaration '+name+' in '+previous.line+' and '+line);
                    }
                    for(const key of freeNames(body))reference(key);
                    additions.set(name,{name,line,identity:identity++,normal});
                }else{
                    for(const key of freeNames(term))reference(key);
                }
                kept.push(index);
            }
            if(kept.length)sections.push(copySection(section,kept));
        }
        for(const name of targetNames(q,recipe))reference(name);
        const goal=partial?null:namedGoal(q);
        if(!sections.length&&!(goal&&available.has(goal)))throw Error('Continuous type guide lost gate evidence for '+line);
        if(goal)reference(goal);
        // A named prerequisite can be part of a definition puzzle's gate
        // checks even when its body uses an unfolded expression.
        for(const required of recipe.requires||[]){
            const dependency=byLine.get(required);
            const name=dependency&&namedGoal(dependency);
            if(name)reference(name);
        }
        return {sections,imports,additions};
    }
    for(const {line,q,recipe} of ordered){
        if(!q?.kind?.startsWith('t')||!recipe)continue;
        if(recipe.sections?.length){
            const {sections,imports,additions}=planRecipe(line,q,recipe,recipe.sections);
            output.set(line,{sections,imports:[...imports.values()].map(citation),exports:[]});
            recordReuse(imports);
            for(const [name,entry] of additions)available.set(name,entry);
            continue;
        }
        if(!recipe.partialSections?.length)continue;
        // Optional lemmas run consecutively after the completed recipes.
        // Their declarations cannot become prerequisites of the main route.
        const imports=new Map();
        const fork=lemma=>{
            const plan=planRecipe(line,q,lemma,lemma.partialSections,{partial:true});
            for(const [name,entry] of plan.imports)imports.set(name,entry);
            for(const [name,entry] of plan.additions)available.set(name,entry);
            return {...lemma,partialSections:plan.sections,imports:[...plan.imports.values()].map(citation)};
        };
        const first=fork(recipe);
        const alsoProved=(recipe.alsoProved||[]).map(fork);
        output.set(line,{partialSections:first.partialSections,partialImports:first.imports,alsoProved,imports:[...imports.values()].map(citation),exports:[]});
        recordReuse(imports);
    }
    return output;
}

import {RuleParser} from '../engine/fs/metarule.js';
import {typeDependencies} from './continuous-type.mjs';

const parser=new RuleParser();
function* leaves([name,...args]){
    if(!args.length)yield name;
    for(const child of args)yield* leaves(child);
}

// Keep the entry's own source context while descending into its prerequisites.
// A formal derivation ends at m, even if the author used the rule immediately
// afterwards. A named type is introduced by one declaration, not the entire
// section surrounding it. Only actual references enter the independent proof.
export function lemmaDerivation(ref,sections,resolve){
    const proof=new Map(),visiting=new Set();
    function include(source){
        const {line,i,j,name,formal}=source;
        if(proof.has(source))return;
        if(visiting.has(source))throw Error('引理循环引用 '+name);
        visiting.add(source);
        const part=sections(line)[i];
        let start=j;
        if(formal&&part.commands[j].startsWith('m ')){
            start=0;
            for(let k=j-1;k>=0;k--)if(part.commands[k].startsWith('m ')){start=k+1;break;}
        }
        const commands=part.commands.slice(start,j+1);
        const deps=new Set();
        for(const cmd of commands){
            const names=formal
                ?cmd.startsWith('d ')?leaves(parser.parse(cmd.split(' ',2)[1])):[]
                :typeDependencies(cmd);
            for(const key of names){
                const previous=resolve(key,line);
                if(previous)deps.add(previous);
            }
        }
        for(const dep of deps)include(dep);
        visiting.delete(source);
        proof.set(source,{source,part,start,commands,deps:[...deps]});
    }
    include(ref);
    return [...proof.values()];
}

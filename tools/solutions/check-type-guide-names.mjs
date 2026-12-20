import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {ASTParser} from '../../guided/engine/tt/astparser.js';
import {continuousTypes,normalTypeTerm,typeDefinitionName} from '../../guided/solutions/continuous-type.mjs';
import {experiment,extensionalityTools} from '../../guided/engine/tools-for.mjs';

const directory=new URL('../../guided/solutions/types/',import.meta.url);
const parser=new ASTParser();
const publicDefinitions=new Map([['Fin',1569],['lenList',1602],['joinList',1628]]);
const recipeFiles=readdirSync(directory).filter(name=>/^type-.*\.json$/.test(name)).sort();
const readRecipeFile=name=>JSON.parse(readFileSync(new URL(name,directory),'utf8'));
const parseCommand=source=>parser.parse(source);
const definitionName=typeDefinitionName;

function* recipes(files){
    for(const [file,data] of files)for(const [line,item] of Object.entries(data)){
        for(const [variant,recipe] of [item,...item.alsoProved||[]].entries()){
            const sections=recipe.sections??recipe.partialSections;
            if(sections)yield {file,line:Number(line),variant,recipe,sections};
        }
    }
}

function definitions(files){
    const entries=[];
    for(const record of recipes(files)){
        const local=new Map();
        for(const [section,part] of record.sections.entries()){
            for(const [index,command] of part.commands.entries()){
                const ast=parseCommand(command),name=definitionName(ast);
                if(name===null)continue;
                assert(!local.has(name),'Repeated definition in a recipe: '+record.line+' '+name);
                // Resolve a name to the exact definition this recipe has loaded.
                const resolve=key=>local.has(key)?['definition',key,local.get(key)]:key;
                const normal=JSON.stringify(normalTypeTerm(ast.nodes[1],resolve));
                const digest=createHash('sha256').update(normal).digest('hex');
                local.set(name,digest);
                entries.push({...record,section,index,command,name,digest});
            }
        }
    }
    return entries;
}

function checkTypes(files){
    const groups=new Map(),rows=definitions(files);
    const catalog=JSON.parse(readFileSync(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
    const questions=new Map(catalog.map(q=>[q.sourceLine,q]));
    const sources=new Map();
    for(const [file,entries] of files)for(const id of Object.keys(entries)){
        assert(!sources.has(id),id+' appears in '+sources.get(id)+' and '+file);
        sources.set(id,file);
    }
    for(const entry of rows){
        if(!groups.has(entry.name))groups.set(entry.name,new Map());
        const group=groups.get(entry.name);
        if(!group.has(entry.digest))group.set(entry.digest,[]);
        group.get(entry.digest).push(entry.line);
    }
    const conflicts=[...groups].filter(([,group])=>group.size>1).map(([name,group])=>
        name+': '+[...group.values()].map(lines=>lines.join(', ')).join(' / '));
    assert.equal(conflicts.length,0,'Incompatible notebook definitions\n'+conflicts.join('\n'));
    for(const [name,line] of publicDefinitions){
        const canonical=rows.find(row=>row.name===name&&row.line===line);
        assert(canonical,'Missing defining exercise '+line+' for '+name);
        for(const row of rows.filter(row=>row.name===name)){
            assert.equal(row.command,canonical.command,'Noncanonical '+name+' definition in '+row.line);
        }
    }
    for(const {line,sections,recipe} of recipes(files)){
        const q=questions.get(line);
        if(experiment(q)==='extensionality'){
            const allowed=extensionalityTools(recipe.route||'I');
            assert.deepEqual(recipe.tools.filter(tool=>!allowed.has(tool)),[],line+' 声明了实验室禁用的工具');
        }
        const loaded=new Set();
        for(const part of sections)for(const command of part.commands){
            const term=parseCommand(command),name=definitionName(term);
            normalTypeTerm(name===null?term:term.nodes[1],reference=>{
                assert(!groups.has(reference)||loaded.has(reference),
                    'Guide term uses '+reference+' before its definition in '+line);
                return reference;
            });
            if(name!==null)loaded.add(name);
        }
        // An independent recipe must end in its own evidence. A declaration
        // used only in a later exercise belongs in that later recipe.
        if(!recipe.sections)continue;
        const terms=sections.flatMap(s=>s.commands).map(parseCommand);
        const needed=new Set();
        const collect=term=>normalTypeTerm(term,key=>{needed.add(key);return key;});
        if(q.kind==='t')collect(parseCommand(q.target));
        for(let i=terms.length-1;i>=0;i--){
            const term=terms[i],name=definitionName(term);
            if(i<terms.length-1)assert(name&&needed.has(name),
                line+' 第 '+(i+1)+' 行没有用于验题或后续引理 '+(name||''));
            collect(name?term.nodes[1]:term);
        }
    }
    return {recipes:[...recipes(files)].length,definitions:rows.length,names:groups.size};
}

async function checkSharedNotebook(files){
    const {verifyTypeSolutions}=await import('./verify-type-solutions.mjs');
    const entries=Object.assign({},...files.values());
    const catalog=JSON.parse(readFileSync(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
    const exercises=[997,989,1117,1124,1194,1423,1456,993,809,807].map(line=>({
        line,q:catalog.find(q=>q.sourceLine===line),recipe:entries[line]
    }));
    const plans=continuousTypes(exercises);
    for(const [line,name,origin] of [
        [1124,'guidePredPath',1117],[1456,'guideAbsurd',997],
        [1423,'guideLeft',1194],[1423,'guideBoth',1194],
        [993,'guideEMtoDNE',989],[993,'guideNoDNE',1456],
        [809,'guideReject',993],[807,'guideNoDNE',1456]
    ]){
        assert.deepEqual(plans.get(line).imports.find(row=>row.name===name),{name,line:origin});
    }
    const continuousOrder=exercises.map(({line,recipe})=>({
        line,entry:{...recipe,sections:plans.get(line).sections}
    }));
    const errors=await verifyTypeSolutions({},{continuousOrder});
    assert.deepEqual(errors,{});
    console.log('Verified shared notebook for '+exercises.map(({line})=>line).join(', '));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
    const files=new Map(recipeFiles.map(filename=>[filename,readRecipeFile(filename)]));
    const counts=checkTypes(files);
    console.log('Verified '+counts.definitions+' definitions across '+counts.recipes+' recipes ('+counts.names+' names)');
    if(process.argv.includes('--notebook'))await checkSharedNotebook(files);
}

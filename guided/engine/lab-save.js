import {SavesParser} from './fs/savesparser.js';
import {RuleParser} from './fs/metarule.js';
import {filterShelf} from './library/rule-tree.mjs';
import {macroDependencies,propagate} from './macro-dependencies.js';
import {draftRules} from './assist-source.js';
import {LegacyCodec} from './legacy-codec.js';
import {readSavedTable} from './proof-table.js';
import {isDecimalName} from './number-definitions.js';

const rooms=['apn5','asep','extensionality:I','extensionality:ua'];
export const wrongRoom=key=>key==='apn5'||key==='asep';
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const strings=v=>Array.isArray(v)&&v.every(s=>typeof s==='string');
function requireRecord(ok){
    if(!ok)throw Error('实验室或推理工作区存档损坏。');
}

// Never put the campaign, its settings or another extension inside a room.
// The one editable native workspace is stored only in the native sections.
function notebook({fs,tt,ttFolders,hsTable,hy}){
    return {fs,tt,ttFolders,hsTable,hy};
}
export const escapeJson=json=>json.replaceAll('`','\\u0060').replaceAll('-(=)','-(\\u003d)');

// The original client re-stringifies the notebook and loses JSON escapes.
// Only undo a token collision if the proposed text reproduces the *entire*
// native code byte for byte, including edits elsewhere in the notebook.
export function decodeWorkspace(code,decode){
    let state,failure;
    try{
        state=decode(code);
        if(!state.hsTable?.literalTypes)return state;
    }catch(error){failure=error}
    const raw=String(code).replace(/^\uFEFF/,'').replace(/^[\r\n]+|[\r\n]+$/g,'');
    const sep='-(=)-';
    for(const mode of state?[state.mode]:['survival','creative']){
        try{
            const codec=new LegacyCodec(mode);
            const [global,hy,fs,...tail]=codec.deserializeStr(raw).split(sep);
            if(!tail.length)continue;
            const literals=readSavedTable(JSON.parse(global)[0])?.literalTypes??[];
            if(!strings(literals))continue;
            let tt=tail.join(sep);
            for(const row of literals){
                const original=JSON.stringify(row);
                const expanded=codec.deserializeStr(codec.serializeStr(original));
                if(expanded!==original&&expanded.length>=2&&expanded.endsWith('"'))
                    tt=tt.replaceAll(expanded,()=>original);
            }
            if(tt===tail[0]||codec.serializeStr([global,hy,fs,tt].join(sep))!==raw)continue;
            return decode(codec.serializeStr([global,hy,fs,escapeJson(tt)].join(sep)));
        }catch{ /* Never accept a partial reconstruction. */ }
    }
    if(failure)throw failure;
    return state;
}

// 1.0 renames rules in its active proof and in every visible macro, but
// cannot edit other sheets or macros held back for the guided real numbers.
// Fingerprint the complete proof (including its source, arguments, relative
// references and temporary variables). Use a dependency's fingerprint in
// place of its name so renaming two levels of a proof at once still works.
// A digest identifies a possible rename only. It never authorises a rule.
async function nativeProofIds(system,literal){
    const parser=new RuleParser(),cache=new Map(),visiting=new Set(),encoder=new TextEncoder();
    const shelf=new Set(system[5]);
    const bodies=new Map(Object.entries(system[4]).filter(([name,body])=>
        !/^[mad.]/.test(name)&&body[2]?.length));
    function identify(name){
        if(cache.has(name))return cache.get(name);
        if(visiting.has(name))throw Error('宏循环引用');
        const [formula,source,steps,...extra]=bodies.get(name);
        // On a local HTTP server without SubtleCrypto, exact body matching
        // still supports direct renames without relying on a weak checksum.
        if(literal)return Promise.resolve(JSON.stringify(bodies.get(name)));
        visiting.add(name);
        try{
            const waiting=[];
            const normal=steps.map(step=>{
                const tree=parser.parse(step[0]),count=waiting.length;
                parser.forEachAtom(tree,node=>{
                    if(bodies.has(node[0]))waiting.push(identify(node[0]).then(id=>{node[0]={id}}));
                });
                return waiting.length===count?step:[tree,...step.slice(1)];
            });
            const result=Promise.all(waiting).then(async()=>{
                const bytes=encoder.encode(JSON.stringify([formula,source,normal,...extra]));
                const hash=await crypto.subtle.digest('SHA-256',bytes);
                return btoa(String.fromCharCode(...new Uint8Array(hash)));
            });
            cache.set(name,result);
            return result;
        }finally{visiting.delete(name)}
    }
    const pairs=await Promise.all([...bodies.keys()].map(async name=>{
        // 1.0 preserves shelf membership on rename. A private alias can
        // coexist with the identical hidden proof needed by the calculator.
        try{return [(shelf.has(name)?'visible:':'hidden:')+await identify(name),name]}
        catch{return null} // A broken legacy proof cannot identify a rename.
    }));
    return pairs.filter(Boolean);
}

function byProof(pairs){
    const index=new Map();
    for(const [id,name] of pairs){
        if(!index.has(id))index.set(id,new Set());
        index.get(id).add(name);
    }
    return index;
}

// The 1.0 command box and its macro expander try Q/R in opposite orders.
// Spell out the domain in the exported copy. Keep only the original rule
// references, so a deliberate dR3.2 can coexist with a shorthand d3.2.
function decimalNames(table){
    const names=new Map();
    for(const [name,kind] of table.classic?.decimals??[]){
        if(isDecimalName(name)&&(kind==='Q'||kind==='R'))
            names.set(name,'d'+kind+name.slice(1));
    }
    return names;
}
function qualifyDecimals(table,records){
    const names=decimalNames(table),changed=[];
    if(!names.size)return changed;
    const parser=new RuleParser(),tools=new Set(table.algebra?.shelf?.exported);
    for(const [name,body] of Object.entries(records)){
        if(!body[2]||/^[mad.]/.test(name)||tools.has(name))continue;
        body[2].forEach((step,i)=>{
            if(!step[0].includes('.'))return;
            const original=step[0];
            try{step[0]=parser.rename(original,names)}catch{return}
            if(step[0]!==original)changed.push([name,i,original]);
        });
    }
    return changed;
}

export async function rememberNativeProofs(table,system){
    // An unopened lab may still contain the original notebook references.
    if(table.nativeProofs)return;
    const shorthand=qualifyDecimals(table,system[4]);
    const literal=!globalThis.crypto?.subtle;
    const entries=await nativeProofIds(system,literal);
    if(entries.length)table.nativeProofs={literal,entries,...(shorthand.length?{shorthand}:{})};
}

export async function readNativeRenames(state){
    const table=state.hsTable;
    if(!table)return;
    // An alias list belongs to the current import only. Never take it from
    // the native file without rebuilding the identities from its macros.
    delete table.nativeRenames;
    if(!table.nativeProofs)return;
    const {literal,entries}=table.nativeProofs;
    requireRecord(typeof literal==='boolean'&&Array.isArray(entries)&&entries.every(p=>strings(p)&&p.length===2&&p[0]&&p[1])&&
        new Set(entries.map(([,name])=>name)).size===entries.length);
    const system=JSON.parse(state.fs);
    // A local HTTP export may later be read on HTTPS. Compare like with
    // like. Never compare a saved literal proof against a digest.
    const canCompare=literal||!!globalThis.crypto?.subtle;
    const current=byProof(canCompare?await nativeProofIds(system,literal):[]);
    const moves=new Map(),ambiguous=new Set();
    for(const [id,before] of byProof(entries)){
        const after=current.get(id)??new Set();
        if(before.size===after.size&&[...before].every(name=>after.has(name)))continue;
        // For identical A and B, a resulting B and C might mean A→C,
        // or B→C followed by A→B. Never guess which comment goes where.
        if(before.size===1&&after.size===1)moves.set([...before][0],[...after][0]);
        else for(const name of before)ambiguous.add(name);
    }
    if(ambiguous.size&&table.ruleComments){
        const parser=new RuleParser();
        table.ruleComments=table.ruleComments.filter(pair=>{
            try{if(!parser.atoms(pair[0]).some(n=>ambiguous.has(n)))return true}catch{return true}
            (table.unmatchedComments??=[]).push(pair);
            return false;
        });
    }
    // Restore only the spelling of an unchanged recording. A different
    // macro entered in 1.0 keeps every reference exactly as the user wrote it.
    if(table.nativeProofs.shorthand?.length){
        const names=decimalNames(table),parser=new RuleParser();
        const proofs=new Map(entries.map(([id,name])=>[name,id]));
        for(const [old,index,source] of table.nativeProofs.shorthand){
            requireRecord(typeof old==='string'&&Number.isSafeInteger(index)&&index>=0&&typeof source==='string');
            const name=moves.get(old)??old;
            if(ambiguous.has(old)||!current.get(proofs.get(old))?.has(name))continue;
            const step=system[4][name][2][index];
            const original=parser.rename(source,moves);
            if(step&&parser.rename(original,names)===step[0])step[0]=original;
        }
        state.fs=JSON.stringify(system);
    }
    if(!moves.size)return;
    table.nativeRenames=[...moves];
}

export function restoreNativeNames(gui,table){
    if(!table?.nativeRenames)return table;
    const {nativeRenames,...saved}=table;
    requireRecord(Array.isArray(nativeRenames)&&nativeRenames.every(p=>strings(p)&&p.length===2));
    const fs=gui.formalSystem;
    const parser=new RuleParser(),moves=new Map(nativeRenames);
    function rename(name){
        // Preserve incomplete input and invalid rows for normal replay.
        try{return parser.rename(name,moves)}catch{return name}
    }
    // 1.0 also keeps the user metarules in the notebook, not its native list.
    for(const [name,macro] of Object.entries(fs.metaMacro)){
        if(parser.replaceNames(macro.output,moves))fs.metaRules[name].conclusions[0].name=parser.stringify(macro.output);
    }
    if(saved.ruleComments)saved.ruleComments=saved.ruleComments.map(([name,note])=>[rename(name),note]);
    saved.classic=structuredClone(saved.classic);
    for(const sheet of saved.classic?.sheets??[]){
        for(const [,step] of sheet.rows)if(step)step[0]=rename(step[0]);
        for(const entry of Array.isArray(sheet.inline)?sheet.inline:[]){
            const step=entry?.[1]?.[1];
            if(Array.isArray(step))step[0]=rename(step[0]);
        }
        for(const [owner,slot] of draftRules(gui,sheet,rename)){
            const next=rename(owner[slot]);
            if(owner.canRename(next))owner[slot]=next;
        }
        if(sheet.lastDeduction)sheet.lastDeduction=rename(sheet.lastDeduction);
        for(const slot of gui.cmd.promptRuleSlots(sheet.pending))sheet.pending[slot]=rename(sheet.pending[slot]);
    }
    return saved;
}

export function packWorkspaces(normal,labs,primary){
    const current=primary?labs[primary]:normal;
    const table={...current.hsTable,active:true};
    const literals=JSON.parse(current.tt).filter(row=>row.includes('`'));
    if(literals.length)table.literalTypes=[...new Set(literals)];
    const others={};
    for(const [key,record] of Object.entries(labs)){
        if(key!==primary)others[key]=notebook(record);
    }
    if(primary)others.ordinary=notebook(normal);
    if(Object.keys(others).length)table.workspaces={version:1,primary,others};
    // The original client writes only seven system slots and four sections.
    // Carry unknown trailing data through saves made by that client too.
    if(normal.fsTail?.length||normal.extra?.length)
        table.legacyTail={fs:normal.fsTail??[],extra:normal.extra??[]};

    // The original renderer looks up every name but does not load user
    // metarules. Retain their positions separately from the editable list.
    const system=JSON.parse(current.fs);
    if(system.length===5)system.splice(2,0,[],[]);
    const [defs,...names]=system[3];
    if(defs?.length){
        const custom=new Map(defs.map(def=>[def[0],def]));
        table.metaMacros=names.flatMap((name,i)=>custom.has(name)?[[i,custom.get(name)]]:[]);
        system[3]=[[],...names.filter(name=>!custom.has(name))];
    }
    return {current,table,system};
}

function restoreMeta(state,records){
    requireRecord(Array.isArray(records));
    const system=JSON.parse(state.fs);
    if(system.length===5)system.splice(2,0,[],[]);
    const meta=system[3];
    if(!meta.length)meta.push([]);
    let last=-1;
    for(const entry of records){
        requireRecord(Array.isArray(entry)&&entry.length===2);
        const [index,def]=entry;
        requireRecord(Number.isSafeInteger(index)&&index>last&&Array.isArray(def)&&!meta.includes(def[0]));
        last=index;
        meta[0].push(def);
        meta.splice(index+1,0,def[0]);
    }
    state.fs=JSON.stringify(system);
}

// Convert the old parallel maps at the boundary. Older exports did not have
// a type notebook for each room, or sometimes even a paired rule library.
export function unpackWorkspaces(state,blank){
    const {workspaces,labTables,labSystems,metaMacros,legacyTail,literalTypes,...table}=state.hsTable||{};
    if(literalTypes!==undefined)requireRecord(strings(literalTypes));
    if(state.hsTable)state.hsTable=table;
    if(metaMacros!==undefined)restoreMeta(state,metaMacros);
    if(legacyTail!==undefined){
        requireRecord(Array.isArray(legacyTail?.fs)&&strings(legacyTail.extra));
        if(!state.fsTail.length)state.fsTail=legacyTail.fs;
        if(!state.extra.length)state.extra=legacyTail.extra;
    }
    const labs={};
    if(workspaces===undefined){
        if(labTables!==undefined||labSystems!==undefined){
            requireRecord(object(labTables)&&object(labSystems??{})&&
                Object.keys(labSystems??{}).every(key=>Object.hasOwn(labTables,key)));
            for(const [key,hsTable] of Object.entries(labTables)){
                requireRecord(rooms.includes(key)&&object(hsTable));
                if(labSystems?.[key]!==undefined)requireRecord(typeof labSystems[key]==='string');
                labs[key]={...blank(),hsTable,fs:labSystems?.[key]??null};
            }
        }
        return {normal:state,labs};
    }
    requireRecord(labTables===undefined&&labSystems===undefined&&workspaces?.version===1);
    const {primary,others,temporaryFlag}=workspaces;
    requireRecord(object(others)&&(primary===''||wrongRoom(primary))&&
        Object.hasOwn(others,'ordinary')===!!primary&&
        (temporaryFlag===undefined||primary&&temporaryFlag===true));
    for(const [key,record] of Object.entries(others)){
        requireRecord((rooms.includes(key)||key==='ordinary')&&key!==primary&&object(record)&&
            (typeof record.fs==='string'||key!=='ordinary'&&record.fs===null&&record.hsTable)&&
            typeof record.tt==='string');
        if(key!=='ordinary')labs[key]={...blank(),...notebook(record)};
    }
    if(!primary)return {normal:state,labs};
    // Native edits belong to the exported room, even after the player
    // clears the proof or deletes the temporary axiom in the original game.
    labs[primary]={...blank(),...notebook(state),nativeRoom:primary};
    const normal={...state,...notebook(others.ordinary),nativeLab:primary};
    if(temporaryFlag)normal.global[0]=normal.global[0].filter(id=>id!==primary+'-err-out');
    return {normal,labs,primary};
}

// Legacy native saves can mix ordinary proofs and one or both experimental
// axioms. Split the incoming records before installing any workspace. There
// is no dependency on the previous game's live rules or currently open lab.
export function separateLegacyLabs(saved){
    if(saved.primary)return;
    const state=saved.normal,system=JSON.parse(state.fs);
    if(system.length===5)system.splice(2,0,[],[]);
    const wrong=['apn5x','asepx'].filter(key=>Object.hasOwn(system[4],key));
    if(!wrong.length)return;
    for(const key of wrong){
        const room=key.slice(0,-1),record=structuredClone(state);
        if(wrong.length>1)removeExperimentalRules(record,structuredClone(system),wrong.filter(n=>n!==key));
        // The native notebook can be newer than the old parallel lab tables.
        if(saved.labs[room])record.hsTable=saved.labs[room].hsTable;
        saved.labs[room]={...record,nativeRoom:room};
    }
    removeExperimentalRules(state,system,wrong);
    state.nativeLab=wrong[0].slice(0,-1);
}

function removeExperimentalRules(state,system,wrong){
    const [,,,,macros,order,props]=system;
    const {references,users}=macroDependencies(macros);
    const bad=propagate(new Set(wrong),users);
    const tainted=name=>bad.has(name)||references(name).some(atom=>bad.has(atom));
    for(const key of bad)delete macros[key];
    system[5]=filterShelf(order,name=>!tainted(name));
    function ordinaryRows(rows,sheet){
        const remap=new Map(),safe=[];
        function remapRow([formula,step],index){
            if(!step)return [formula,null];
            const deps=step[1].map(i=>remap.get(i<0?index+i:i));
            if(tainted(step[0])||deps.includes(undefined))return null;
            return [formula,[step[0],deps,step[2]]];
        }
        for(const [i,row] of rows.entries()){
            const kept=remapRow(row,i);
            if(kept){remap.set(i,safe.length);safe.push(kept)}
        }
        if(sheet?.rowNames)sheet.rowNames=sheet.rowNames.flatMap(([i,name])=>remap.has(i)?[[remap.get(i),name]]:[]);
        if(sheet?.inline)sheet.inline=sheet.inline.flatMap(([i,call])=>{
            const kept=remap.has(i)&&remapRow(call,i);
            return kept?[[remap.get(i),kept]]:[];
        });
        return safe;
    }
    system[6]=ordinaryRows(props);
    for(const sheet of state.hsTable?.classic?.sheets??[])sheet.rows=ordinaryRows(sheet.rows,sheet);
    state.fs=JSON.stringify(system);
}

export function validateWorkspace(record,key,validate,inactive=false){
    requireRecord(key===''||rooms.includes(key));
    validate(record);
    const table=record.hsTable;
    if(table)requireRecord(!['workspaces','labTables','labSystems','metaMacros','legacyTail','literalTypes'].some(k=>Object.hasOwn(table,k)));
    if(key.startsWith('extensionality:'))requireRecord(record.mode==='survival');
    if(record.ttFolders!=null){
        const {folders,rows,ranks,expanded,comments}=record.ttFolders;
        requireRecord(Array.isArray(folders)&&folders.every(f=>f&&strings([f.id,f.name,f.parent]))&&
            (expanded===undefined||strings(expanded))&&
            Array.isArray(rows)&&rows.length===JSON.parse(record.tt).length&&rows.every(v=>v===null||typeof v==='string')&&
            (comments===undefined||Array.isArray(comments)&&comments.length===rows.length&&comments.every(v=>v===null||typeof v==='string'))&&
            (ranks===undefined||Array.isArray(ranks)&&ranks.length===rows.length&&ranks.every(v=>v===null||Number.isSafeInteger(v))));
    }
    if(record.fs==null){
        requireRecord(key===''||record.fs===null&&table);
        return;
    }
    requireRecord(typeof record.fs==='string');
    const arr=JSON.parse(record.fs);
    if(arr.length===5)arr.splice(2,0,[],[]);
    const [constants,functions,verbs,meta,macros,order,props]=arr;
    requireRecord([constants,functions,verbs,order].every(strings)&&object(macros)&&Array.isArray(props)&&
        Array.isArray(meta)&&(!meta.length||Array.isArray(meta[0])&&strings(meta.slice(1))));
    for(const rule of Object.values(macros)){
        requireRecord(Array.isArray(rule)&&strings([rule[0],rule[1]])&&
            (rule[2]==null||Array.isArray(rule[2]))&&(rule[3]==null||strings(rule[3])));
    }
    for(const room of ['apn5','asep']){
        if(key!==room)requireRecord(!Object.hasOwn(macros,room+'x')&&!order.includes(room+'x'));
    }
    if(inactive)new SavesParser(record.mode==='creative').readSystem(record.fs);
}

export function validateLabs(labs,validate){
    requireRecord(object(labs));
    for(const [key,record] of Object.entries(labs)){
        requireRecord(rooms.includes(key));
        validateWorkspace(record,key,validate,true);
    }
}

import {SavesParser} from './fs/savesparser.js';
import {LegacyCodec} from './legacy-codec.js';
import {readSavedTable} from './proof-table.js';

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

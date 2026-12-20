// The original game keeps unknown settings with its global progress. Its
// editable type table stays an ordinary array of expressions in proof order.
const prefix='[set]learning-tt-folders:';
function occurrences(rows){
    const index=new Map();
    rows.forEach((text,i)=>{
        if(!index.has(text))index.set(text,[]);
        index.get(text).push(i);
    });
    return index;
}
export function writeTypeFolders(global,saved,tt){
    const comments=Array.isArray(saved?.comments)&&saved.comments.length===saved.rows.length
        ?saved.comments.map(text=>typeof text==='string'?text.trim()||null:null):null;
    if(!saved?.folders?.length&&!saved?.ranks?.some(Number.isSafeInteger)&&!comments?.some(Boolean)&&saved?.viewFolder!==null)return global;
    const lines=[];
    for(const [text,indices] of occurrences(JSON.parse(tt))){
        const assigned=indices.map(i=>saved.rows[i]||null);
        const ranks=indices.map(i=>saved.ranks?.[i]??null);
        // Keep the first three fields readable by earlier folder saves.
        const notes=comments&&indices.map(i=>comments[i]??null);
        if(notes?.some(Boolean))lines.push([text,assigned,ranks.some(Number.isSafeInteger)?ranks:null,notes]);
        else if(ranks.some(Number.isSafeInteger))lines.push([text,assigned,ranks]);
        else if(assigned.some(Boolean))lines.push([text,assigned]);
    }
    const bytes=new TextEncoder().encode(JSON.stringify({folders:saved.folders,destination:saved.destination,viewFolder:saved.viewFolder,expanded:saved.expanded,lines}));
    let binary='';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return [[...global[0].filter(s=>!s.startsWith(prefix)),prefix+btoa(binary)],...global.slice(1)];
}
export function readTypeFolders(entries,tt){
    const i=entries.findIndex(s=>s.startsWith(prefix));
    if(i<0)return;
    const payload=entries.splice(i,1)[0].slice(prefix.length);
    const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0));
    const {folders,destination,viewFolder,expanded,lines}=JSON.parse(new TextDecoder().decode(bytes));
    if(!Array.isArray(folders)||!Array.isArray(lines))throw Error('类型证明目录损坏。');
    const terms=JSON.parse(tt),index=occurrences(terms);
    const rows=terms.map(()=>null);
    const ranks=terms.map(()=>null);
    const comments=terms.map(()=>null);
    for(const [text,assigned,order,notes] of lines){
        const indices=index.get(text);
        // A renamed expression or a changed number of identical rows no
        // longer identifies the original member. Keep those rows unfiled.
        if(!Array.isArray(assigned)||indices?.length!==assigned.length)continue;
        const hasNotes=Array.isArray(notes)&&notes.length===indices.length;
        assigned.forEach((id,n)=>{
            if(typeof id==='string')rows[indices[n]]=id;
            if(Number.isSafeInteger(order?.[n]))ranks[indices[n]]=order[n];
            if(hasNotes&&typeof notes[n]==='string')comments[indices[n]]=notes[n].trim()||null;
        });
    }
    const metadata={folders,rows};
    if(Array.isArray(expanded)){
        const ids=new Set(folders.map(f=>f?.id));
        const open=[...new Set(expanded.filter(id=>typeof id==='string'&&ids.has(id)))];
        if(open.length)metadata.expanded=open;
    }
    if(viewFolder===null||(typeof viewFolder==='string'&&folders.some(f=>f?.id===viewFolder)))metadata.viewFolder=viewFolder;
    if(typeof destination==='string'&&folders.some(f=>f?.id===destination))metadata.destination=destination;
    if(ranks.some(Number.isSafeInteger))metadata.ranks=ranks;
    if(comments.some(Boolean))metadata.comments=comments;
    return metadata;
}

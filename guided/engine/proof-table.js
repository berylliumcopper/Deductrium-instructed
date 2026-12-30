import {validProofNames} from './fs/proof-names.js';

// Old clients retain unknown settings when they save. Keep sheets there on a classic round trip.
const marker='[set]learning-hs2:';
export function readSavedTable(entries){
  const index=entries.findIndex(entry=>entry.startsWith(marker));
  if(index<0)return null;
  if(entries.some((entry,i)=>i!==index&&entry.startsWith(marker)))throw Error('推理表存档包含重复记录。');
  const value=entries[index];
  const bytes=Uint8Array.from(atob(value.slice(marker.length)),c=>c.charCodeAt(0));
  const saved=JSON.parse(new TextDecoder().decode(bytes));
  validateTable(saved);
  entries.splice(index,1);
  return saved;
}
export function writeSavedTable(global,saved){
  if(!saved?.notebook&&!saved?.classic&&!saved?.labTables&&!saved?.workspaces&&!saved?.metaMacros&&!saved?.legacyTail)return global;
  const bytes=new TextEncoder().encode(JSON.stringify(saved));
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return [[...global[0].filter(s=>!s.startsWith(marker)),marker+btoa(binary)],...global.slice(1)];
}
export function validateTable(saved){
  if(saved==null)return;
  for(const notes of [saved.ruleComments,saved.unmatchedComments]){
    if(notes!==undefined&&(!Array.isArray(notes)||!notes.every(pair=>Array.isArray(pair)&&pair.length===2&&
      pair.every(text=>typeof text==='string'&&text.trim()))||
      notes===saved.ruleComments&&new Set(notes.map(([name])=>name)).size!==notes.length))
      throw Error('推理规则注释格式错误。');
  }
  if(saved.reconciledPacks!==undefined && (!Array.isArray(saved.reconciledPacks)||!saved.reconciledPacks.every(id=>typeof id==='string')))throw Error('定理包记录格式错误。');
  if(saved.courseGrants!==undefined && (!Array.isArray(saved.courseGrants)||!saved.courseGrants.every(id=>typeof id==='string')))throw Error('课程规则记录格式错误。');
  if(saved.classic){
    const {sheets,index}=saved.classic;
    if(!Array.isArray(sheets)||!Number.isInteger(index)||!sheets[index]||
      !sheets.every(s=>typeof s?.id==='string'&&typeof s.name==='string'&&typeof s.input==='string'&&
        (s.originalCommands===undefined||typeof s.originalCommands==='string')&&
        Array.isArray(s.rows)&&validProofNames(s.rows,s.rowNames)&&s.rows.every(r=>Array.isArray(r)&&typeof r[0]==='string'&&(r[1]===null||
          Array.isArray(r[1])&&typeof r[1][0]==='string'&&Array.isArray(r[1][1])&&Array.isArray(r[1][2])))))
      throw Error('推理表存档格式错误。');
  }
  const n=saved.notebook;
  if(typeof saved.active!=='boolean'||n!=null&&(typeof n.r!=='string'||!Array.isArray(n.s?.sheets)||!n.s.sheets.length||
    !n.s.sheets.every(s=>typeof s.name==='string'&&typeof s.cmds==='string')||!Number.isInteger(n.s.activeIndex)||!n.s.sheets[n.s.activeIndex]))
    throw Error('推理表存档格式错误。');
}

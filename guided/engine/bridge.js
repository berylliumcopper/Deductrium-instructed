import {lessonDefinitions} from '../optional/type-families.mjs';
import {addCourseRules,checkCourseProof,courseBatches} from './course-rules.js';
import {symmetryGrants,grantedSetup,grantAfter} from '../optional/symmetry-grants.mjs';
import {electiveById,offers,missing,lessonShortcuts} from '../optional/model.mjs';
import {credit,ledger,buyExtra,checkAccess,transact,keepHistory,restoreHistory,readOptions} from '../optional/ledger.mjs';
import {prepareAlgebra,installAlgebra,addKit,generate,nativeAlgebra,cancelAlgebra} from './algebra/library.js';
import {mode as sessionMode,creative as creativeSession,savedMode,assertMode} from '../mode.mjs';
import {hasQuestionWork,questionProof,sameQuestionWork} from './question-drafts.js';
import {createClassicGUI,attachClassicEditor} from './classic-editor.js';
import {upgradeCreativeShelf} from './library/rule-tree.mjs';
import {ClassicSheets} from './classic-sheets.js';
import {reasoningAccess} from '../course/reasoning.mjs';
import {attachForwardInput} from './forward-input.js';
import {nativeSetRows,setMacroWarnings} from './native-set-rows.js';
import {attachDeskLayout} from './desk-layout.js';
import {readSavedTable,writeSavedTable,validateTable} from './proof-table.js';
import {decodeWorkspace,escapeJson,packWorkspaces,unpackWorkspaces,separateLegacyLabs,
    rememberNativeProofs,readNativeRenames,restoreNativeNames,validateWorkspace,validateLabs,wrongRoom} from './lab-save.js';
import {explicitMacroCalls} from './assist-source.js';
import {TTGui} from './tt/gui.js';
import {setExpressionHighlight} from './tt/editor-highlight.js';
import {NotebookReplay} from './tt/notebook-replay.js';
import {searchNotebook,checkNamedInput} from './tt/type-search.js';
import {definitionType} from './tt/definition-checks.js';
import {ASTParser as TypeParser} from './tt/astparser.js';
import {Core} from './tt/core.js';
import {Assist} from './tt/assist.js';
import {initFormalSystem} from './fs/initial.js';
import {SavesParser as FsSave} from './fs/savesparser.js';
import {SavesParser as TtSave} from './tt/savesparser.js';
import {readTypeFolders,writeTypeFolders} from './tt/folder-save.js';
import {LegacyCodec} from './legacy-codec.js';
import {separateOldSymbols} from './legacy-symbols.js';
import {reviewReturnedMacros} from './returned-macros.js';
import {Unlocks} from './unlocks.js';
import {experiment,extensionalityTools} from './tools-for.mjs';
import {account,buyHintStep,buyToll,canEnter,collectReward,recognizeLegacyAccess,allTolls,tollsFor} from '../course/economy.mjs';
import {hasProofTool,initialTools,proofSources,requiredProofTools,unlocksAfter} from '../course/proof-unlocks.mjs';
import {earnedAchievements,legacyAchievementEntries,mathematicalRewardsAfter,recordAchievement,recordZFC,recoverAchievements} from '../course/achievements.mjs';
import {theoremPacks} from '../content/logic/theorem-packs.mjs';
import {metatheorems} from '../content/logic/metatheorems.mjs';
import {mathReference} from '../content/reference/math-reference.mjs';
import {extraReference} from '../content/reference/reference-extra.mjs';
import {fsReference} from '../content/reference/reference-fs.mjs';
import {strategyReference} from '../content/reference/strategy-reference.mjs';
import {mulZAssistance,previousCancelOpp,workedRowsForNotebook} from '../content/types/mulz-assistance.mjs';

const [catalog,rewardList]=await Promise.all(['catalog','rewards'].map(async name=>{
    const response=await fetch(new URL('../data/'+name+'.json',import.meta.url));
    if(!response.ok)throw new Error('无法读取 '+name);
    return response.json();
}));
const indexed=rows=>new Map(rows.flatMap(row=>[[row.id,row],[row.hash,row],[row.name??row.id,row]]));
const tasks=indexed(catalog), rewards=indexed(rewardList);
const task=id=>tasks.get(id)??electiveById.get(id);
let options=readOptions(),algebra=null;
const extras=()=>ledger(doc.global,options,creativeSession,rewards,tasks);
function plainWorkspace(){
    if(zone)throw Error('请先离开公理实验，回到普通题目再使用数系工具。');
}
async function activateKit(domain){
    plainWorkspace();
    algebra=await addKit(fs,algebra,domain);
    editor.refresh();changed();
}
async function purchaseExtra({id,step}){
    const state=extras();
    plainWorkspace();
    if(step!==undefined&&id!==selected?.id)throw Error('请先选择这道题。');
    const offer=offers.find(o=>o.id===id);
    const copy=structuredClone(doc.global);
    const paid=transact(copy,creativeSession,rewards,tasks,wallet=>buyExtra(wallet,state,rewards,tasks,id,step),true);
    if(offer&&!offer.poly)await activateKit(offer.domain);
    const shortcut=paid&&lessonShortcuts.find(o=>o.id===id);
    if(shortcut){
        // Stage the entire batch, including new symbols, before committing payment.
        // A conflicting personal definition must leave both ledgers unchanged.
        const grant=grantAfter(shortcut.lesson);
        try{issueCourseRules([grant])}
        catch(error){throw Error('没有扣款。'+(error.message??error))}
    }
    if(paid){
        doc.global=copy;unlock.rewards=copy[0];
        if(shortcut)editor.refresh();
    }
    // buyToll also succeeds without charging when the native entrance
    // has already been paid. Record the pickup in either case.
    if(id==='kitN'&&!creativeSession)grantAll(['kit+*']);
    if(paid&&step===undefined)syncCourseRules();
    changed();return status();
}
async function polynomial({domain,equation}){
    plainWorkspace();
    const state=extras();
    if(!options.enabled||!state.owned.includes('poly'+domain))throw Error('请先开启「选修课与辅助工具」，并取得对应数系的化简器。');
    if(typeof equation!=='string'||!equation.trim())throw Error('请输入要证明的等式。');
    const start=performance.now();
    if(!algebra?.kits[domain])await activateKit(domain);
    const {data,record}=await generate(fs,algebra,domain,equation.trim());
    algebra=data;
    editor.refresh();
    setLayer('fs');
    changed();
    return {record,ms:Math.round(performance.now()-start),status:status()};
}
// A standalone command shares the RPC queue with purchases, switching
// workspaces and saves. Never append a row to a different proof table.
function connectPolynomialCommand(gui,sheets){
    const input=gui.actionInput,cmd=gui.cmd,ordinary=cmd.actionInputKeydown.bind(cmd);
    let running=false;
    cmd.actionInputKeydown=e=>{
        if(running){
            if(e.key==='Escape')cancelAlgebra();
            e.preventDefault?.();return;
        }
        const text=input.value.trim();
        if(e.key!=='Enter'||e.shiftKey||e.isComposing||cmd.cmdBuffer.length||
            !/^poly\s/.test(text)||text.includes('\n'))return ordinary(e);
        e.preventDefault?.();
        if(!options.enabled){gui.hintText.textContent='poly 已停用。请在「存档与设置」中开启「选修课与辅助工具」。';return}
        const match=/^poly\s+([NZQR])\s+(.+)$/.exec(text);
        if(!match){gui.hintText.textContent='单独输入一条等式，如 poly N (a+b)*c=a*c+b*c';return}
        const sheet=sheets.sheets[sheets.current];
        running=input.readOnly=true;
        gui.hintText.textContent='正在生成推导，按 Esc 可停止。';
        queue=queue.then(async()=>{
            try{
                if(gui!==fs)return;
                const {record,ms,status}=await polynomial({domain:match[1],equation:match[2]});
                emit('polynomial',{status,domain:record.domain});
                if(sheet!==sheets.sheets[sheets.current]||input.value.trim()!==text||cmd.cmdBuffer.length)return;
                input.value='';
                if(cmd.runProofLine('d '+record.name)){
                    gui.updatePropositionList(true);
                    gui.hintText.textContent=record.name+' 已加入规则库，生成用时 '+ms+' ms。';
                }
                changed();
            }catch(error){gui.hintText.textContent=String(error?.message||error)}
            finally{running=input.readOnly=false}
        });
    };
}
async function toggle({enabled}){
    if(typeof enabled!=='boolean')throw Error('未知设置。');
    if(enabled&&!zone&&!creativeSession&&!algebra?.kits?.N&&extras().owned.includes('kitN'))await activateKit('N');
    if(enabled&&!fs.optionalEnabled&&!fs.parkedAssist){
        const input=fs.actionInput,prior=input.value;
        const text=explicitMacroCalls(fs);
        if(text!==prior){
            input.value=text;
            if(fs.cmd.batchRemainder===prior)fs.cmd.batchRemainder=text;
        }
    }
    options={enabled};
    fs.optionalEnabled=enabled;
    setExpressionHighlight(enabled);
    fs.refreshForwardInput();
    fs.proofInspector?.refresh();
    if(enabled)syncCourseRules();
    const outgoing=!enabled&&selected?.option?draft():null;
    if(outgoing){selected=null;showTarget()}
    showLessonDefinitions();
    changed();return {...status(),outgoing};
}
async function prepareExtras(normal){
    if(!normal?.global)return;
    restoreHistory(normal.hsTable,normal.global[0],tasks,rewards);
    if(normal.hsTable?.algebra)
        return prepareAlgebra(normal,ledger(normal.global,{},creativeSession,rewards,tasks));
}
const toolCards=[...metatheorems,...mathReference,...fsReference,...extraReference,...strategyReference];
function missingToolsMessage(ids){
    const names=ids.map(id=>id==='1st'?'一阶逻辑的量词与公理':
        theoremPacks.find(pack=>pack.id===id)?.title??toolCards.find(card=>card.unlock===id)?.name).filter(Boolean);
    const known=[...new Set(names)].map(name=>'「'+name+'」').join('、');
    if(!known)return '请先在教材中查看所需工具的解锁条件。';
    return '请先取得'+known+'。'+(names.length<ids.length?'其他所需工具的解锁条件见教材。':'');
}
// These rewards put entries on the rule shelf. Literal permissions dQn and
// dRn are restored via fastmetarules before the shelf is deserialized.
const numberRulePacks=['dZ+','dZop',...rewardList
    .filter(r=>r.sourceLine>=2782&&r.sourceLine<=2856&&r.name&&!['dQn','dRn'].includes(r.id))
    .map(r=>r.id)];
const integerConstruction=catalog.find(q=>q.sourceLine===mulZAssistance.line);
const workedRows=mulZAssistance.levels.at(-1).rows;
const slowWorkedRows=new Set(workedRows.filter(row=>/^mz_(?:cancelOpp|mulZ_def_[12])\s*:=/.test(row)));
slowWorkedRows.add(workedRows.at(-1));
slowWorkedRows.add(previousCancelOpp);
const zfcAxioms=Object.values(theoremPacks.find(pack=>pack.id==='.zfc').requires);
const byId=id=>document.getElementById(id);
const layout=byId('panel').cloneNode(true);
const parser=new TypeParser();
const definitionNames=new Set(catalog.filter(q=>q.kind==='t:=').map(q=>q.name.slice(2)));
// Only free occurrences in the requested type count. A student's binder
// or an unrelated helper with the same name must not add a requirement.
function definitionInputs(q){
    const type=q.kind==='t:='?definitionType(q.name.slice(2)):q.checkTarget??q.target;
    if(!type)return [];
    return [...Core.getFreeVars(parser.parse(type))].filter(name=>definitionNames.has(name));
}
const delimiter='-(=)-';
const verified=new Set();
const allowedTool=id=>id && rewardList.some(r=>r.name===id) && !id.endsWith('-err-out') && !/^(?:enable|disable)/.test(id);
const blank=()=>({version:1,mode:'survival',global:[[...initialTools],0,0,0,1,[],15],hy:':1.000,0.000,0.000,0.000:',tt:'[]',layer:'fs',favorites:[]});
const defaultTimeout=Core.timeout;
const rowLimits=new Set([10000,60000,300000,1e13]);
function setRowLimit(ms){
    if(!rowLimits.has(ms))throw Error('请选择有效的单行验算时限。');
    doc.retryBudget=Core.timeout=ms;
    if(baseState)baseState.retryBudget=ms;
    changed();
    return ms;
}
window.addEventListener('guided-edit-timeout',()=>emit('editTimeout'));
let cheating=false;
let doc,fs,tt,unlock,favorites,proofTable,editor,selected=null,layer='fs',silent=false;
let courseGrants=new Set(),courseWarnings={};
let baseState=null,zone='',labs={},route='I',notebookReplay,rowObserver,renderedTypes=false,notifyTimer;
function emit(action,data={}){
    if(parent!==window)parent.postMessage({source:'guided-engine',action,...data},location.origin);
}
function changed(){
    if(silent)return;
    proofTable?.refreshActions();
    clearTimeout(notifyTimer);
    notifyTimer=setTimeout(()=>emit('changed',options.enabled&&!zone&&courseGrants.size?
        {shelf:{batches:courseBatches(fs),projections:fs.deductions.includes('.X')}}:{}),0);
}
function getRaw(){
    const ttDraft=tt.mode?.[0]?.theorem ? {
        goal:parser.stringify(tt.mode[0].theorem),
        steps:tt.mode.slice(1).filter(s=>typeof s==='string'),
        input:byId('tactic-input').value
    }:null;
    const hsTable=proofTable?.save();
    const comments=editor?.ruleComments;
    if(hsTable&&comments?.length)hsTable.ruleComments=comments;
    if(hsTable&&creativeSession&&!zone.startsWith('extensionality'))hsTable.creativeLibrary=2;
    if(hsTable && !zone){
        if(algebra)hsTable.algebra=algebra;
        if(courseGrants.size)hsTable.courseGrants=[...courseGrants];
        const packs=theoremPacks.filter(pack=>unlock.hasReward(pack.id)).map(pack=>pack.id);
        for(const id of numberRulePacks)if(unlock.hasReward(id))packs.push(id);
        if(packs.length)hsTable.reconciledPacks=packs;
    }
    return {...doc,version:1,layer,id:selected?.id ?? null,fs:new FsSave().serialize(fs),tt:new TtSave().serialize(tt),
        favorites:[...favorites],hsTable,
        ttDraft:ttDraft??doc.ttDraft??null,ttFolders:tt.folders.snapshot(),
        ttEditor:tt.captureRowDraft()};
}
function snapshot(){
    return {version:1,current:getRaw(),options:{...options},...(cheating?{cheat:true}:{}),base:baseState,labs,zone,route};
}
function proofDrafts(){
    const proofs=[];
    window.frameElement?.dispatchEvent(new CustomEvent('guided-proof-drafts',{detail:{zone,proofs}}));
    return proofs;
}
// The parent cannot await a message round-trip during pagehide. Use the
// same serializer and return a detached value to the same-origin reader.
window.addEventListener('guided-exit-snapshot',event=>{
    if(!silent&&doc)event.detail.state=structuredClone(completionBaseline??snapshot());
});
// A browser can reload just the workbench while the book stays open.
// Let the book capture this editor synchronously, before its replacement
// can announce a fresh default shelf. A cached frame keeps its editor.
window.addEventListener('pagehide',event=>{
    if(!event.persisted)window.frameElement?.dispatchEvent(new CustomEvent('guided-engine-closing'));
});
const nativeMode=()=>baseState?.mode??doc.mode;
// Creative access follows the notebook, independent of the opt-in
// walkthrough button. Never issue survival receipts just to open tools.
const creativeTools=[...new Set([...initialTools,...proofSources.flatMap(r=>r.tools),
    ...allTolls.flatMap(g=>g.grants),'renameD','mkdir'])].filter(allowedTool);
function hasWorkedProof(){
    return nativeMode()==='creative'||account(doc.global,rewards,tasks).hintLevels[integerConstruction.id]>=mulZAssistance.levels.length;
}
function status(){
    const entries=doc.global[0];
    const owned=creativeSession?creativeTools:[...new Set(entries.map(id=>rewards.get(id)?.name).filter(Boolean))];
    const permitted=zone.startsWith('extensionality')?extensionalityTools(route):null;
    return {
        mode:nativeMode(),cheat:cheating,optional:{...extras(),library:algebra,inLab:!!zone,
            batches:options.enabled&&!zone?courseBatches(fs):[],projections:fs.deductions.includes('.X'),courseWarnings},retryBudget:Core.timeout,
        achievements:earnedAchievements(entries),
        passed:[...new Set(entries.map(id=>tasks.get(id)?.id).filter(Boolean))],
        verified:[...verified],
        metarules:[...fs.metarules],
        tools:owned,restrictedTools:permitted?owned.filter(id=>!permitted.has(id)):[],
        ...account(doc.global,rewards,tasks),rules:fs.deductions.length,typeLines:tt.getInhabitatArray().filter(e=>e.value.trim()).length
    };
}
function validate(state){
    if(!state||state.version!==1||!['survival','creative'].includes(state.mode))throw new Error('导学工作台存档格式错误');
    validateTable(state.hsTable);
    if(!Array.isArray(state.global)||!Array.isArray(state.global[0])||!state.global[0].every(x=>typeof x==='string')||state.global.length<7)throw new Error('无效的全局数据');
    if(![1,2,3,4,6].every(i=>Number.isFinite(state.global[i]))||!Array.isArray(state.global[5]))throw new Error('进度计数无效');
    if(typeof state.hy!=='string'||!/^([\d,-]*):([^:]+):([\d,-]*)$/.test(state.hy)||state.hy.split(':')[1].split(',').length!==4||!state.hy.split(':')[1].split(',').every(x=>Number.isFinite(Number(x))))throw new Error('存档中的位置数据无效');
    const rows=JSON.parse(state.tt);
    if(!Array.isArray(rows)||!rows.every(x=>typeof x==='string'))throw new Error('类型工作区损坏');
    if(state.fs!=null){
        const arr=JSON.parse(state.fs);
        const order=Array.isArray(arr)?arr[arr.length>=7?5:3]:null;
        if(arr?.length<5||!Array.isArray(order)||!order.every(n=>typeof n==='string'))throw new Error('推理工作区损坏');
    }
    return state;
}
function decode(code){
    code=String(code).replace(/^\uFEFF/,'');
    // Spaces can belong to a shuffled save. Only try stripping surrounding
    // whitespace after trying the bytes as supplied, with and without EOL.
    for(const candidate of new Set([code,code.replace(/^[\r\n]+|[\r\n]+$/g,''),code.trim()])){
        const state=decodeExact(candidate);
        if(state)return state;
    }
    throw new Error('不能识别此存档，原有工作区已保留。');
}
function decodeExact(code){
    for(const mode of ['survival','creative']){
        try{
            const parts=new LegacyCodec(mode).deserializeStr(code).split(delimiter);
            if(parts.length<4)continue;
            const global=JSON.parse(parts[0]),hsTable=readSavedTable(global[0]),fsData=JSON.parse(parts[2]);
            const ttFolders=readTypeFolders(global[0],parts[3]);
            return validate({...blank(),mode,global,hsTable,ttFolders,hy:parts[1],fs:JSON.stringify(fsData),fsTail:fsData.slice(7),tt:parts[3],extra:parts.slice(4)});
        }catch{}
    }
}
async function encode(withDetails=false){
    const live=getRaw(),normal=baseState??live;
    const records=zone?{...labs,[zone]:live}:labs;
    // A direct re-export of an imported room should reopen it in the map.
    // Once an ordinary problem is selected, export the ordinary proof.
    const reopen=!zone&&!live.id&&wrongRoom(live.nativeLab)&&live.initialFs===live.fs&&records[live.nativeLab];
    const primary=wrongRoom(zone)?zone:reopen?live.nativeLab:'';
    const {current,table,system}=packWorkspaces(normal,records,primary);
    const report=nativeAlgebra(table,system);
    const setIssues=[];
    // Use the active shelf only for the worksheet it belongs to. Never
    // change a parked proof or the original rows saved with the textbook.
    if(current===live&&table.classic&&system[6].length){
        const rows=nativeSetRows(fs,system[6],setIssues);
        if(rows!==system[6]){
            table.classic.setSubstitution=true;
            system[6]=rows;
        }
    }
    if(withDetails&&current===live)setIssues.push(...setMacroWarnings(fs.formalSystem,system[4]));
    keepHistory(table,live.global[0],tasks,rewards);
    const legacy=[legacyAchievementEntries(live.global[0]),...live.global.slice(1)];
    let hy=current.hy;
    if(primary){
        const id=primary+'-err-out';
        if(!legacy[0].includes(id)){
            legacy[0].push(id);
            table.workspaces.temporaryFlag=true;
        }
        if(current.nativeRoom!==primary)hy=rewards.get(id).hash+':1.000,0.000,0.000,0.000:';
    }
    await rememberNativeProofs(table,system);
    const global=writeTypeFolders(writeSavedTable(legacy,table),current.ttFolders,current.tt);
    // The native codec splits before parsing JSON and expands backtick
    // tokens without checking whether they came from the player's text.
    const fsText=JSON.stringify([...system.slice(0,7),...(normal.fsTail||[])]);
    const text=new LegacyCodec(nativeMode()).serializeStr([escapeJson(JSON.stringify(global)),hy,
        escapeJson(fsText),escapeJson(current.tt),...(normal.extra||[])].join(delimiter));
    const note=(table.algebra?.parked?'当前表使用了导学版实数定义。原版会打开一张空表。':
        '已将当前表的 '+system[6].length+' 行写入原版证明区。其他推理表随存档保留。')+report+
        (setIssues.length?'导学版的 '+setIssues.slice(0,3).join('、')+(setIssues.length>3?' 等':'')+
            ' 已按原结论写入，可以在原版继续引用。原版 1.0 重算集合代换时可能漏换同名变量或报错，展开相关宏（inln）还可能丢失后续行。请在导学版重算或展开。':'');
    return withDetails?{text,note}:text;
}
function markPending(start=0){
    notebookReplay.invalidate(start);
}
function renderTypes(){
    if(renderedTypes)return;
    const previousSignature=tt.signatureGeneration;
    tt.updateTypeList(tt.unlockedTypes);
    renderedTypes=true;
    showLessonDefinitions();
    if(previousSignature!==tt.signatureGeneration && (notebookReplay?.run ||
        tt.getInhabitatArray().some(input=>input.verifiedAst ||
            input.parentElement.matches('.error,.infering')))){
        markPending();
    }
}
const notebookPending=()=>tt.getInhabitatArray().some(e=>e.parentElement.classList.contains('pending'));
function restoreTactic(){
    const saved=doc.ttDraft;
    if(!saved||layer!=='tt'||notebookPending())return false;
    // Leave the saved transcript intact until *every* step has replayed.
    // A transcript never contains qed, which would append a notebook row.
    try{
        tt.executeTactic(saved.goal);
        if(!Array.isArray(tt.mode))throw Error();
        for(const [i,step] of saved.steps.entries()){
            if(typeof step!=='string'||/^qed(?:\s|$)/.test(step.trim()))throw Error();
            byId('tactic-input').value=step;tt.addTactic(false);
            if(tt.mode?.length!==i+2)throw Error();
        }
        byId('tactic-input').value=saved.input||'';
        doc.ttDraft=null;
        return true;
    }catch{
        if(Array.isArray(tt.mode))byId('tactic-clear').click();
        byId('tactic-errmsg').textContent='策略所依赖的环境已发生变化。已保留原草稿，请先检查前面的定义。';
        return false;
    }
}
function setLayer(value){
    layer=value==='tt'?'tt':'fs';
    if(layer==='tt')editor?.closeOrganizer();
    if(layer!=='tt'){
        tt.folders.dialog?.close();
        tt.setRowEditorActive(false);
    }
    byId('panel-1').classList.toggle('show',layer==='fs');
    byId('panel-2').classList.toggle('show',layer==='tt');
    if(layer==='tt'){renderTypes();restoreTactic();tt.setRowEditorActive(true);}
    showLessonDefinitions();
    notebookReplay.setActive(layer==='tt');
}
let sheetReader;
async function prepareSheetReader(records){
    if(sheetReader||!records.some(record=>{
        const saved=record?.hsTable;
        return !saved?.classic?.notebookImported && saved?.notebook?.s?.sheets?.some(s=>s.cmds?.replace(/[;\s]/g,''));
    }))return;
    ({sheetReader}=await import('./hs/restore-sheets.js'));
}
let detachDeskLayout;
function boot(raw){
    validate(raw);notebookReplay?.stop();rowObserver?.disconnect();clearTimeout(notifyTimer);
    silent=true;
    try{
        doc=structuredClone(raw);
        // Entitlements are inferred when reading old data, never from the
        // tool bundle installed here. Rebooting a rollback must be neutral.
        if(!creativeSession&&!doc.allTools)recognizeLegacyAccess(doc.global[0],tasks,rewards);
        if(nativeMode()==='survival')recoverAchievements(doc.global,tasks,rewards);
        selected=task(raw.id)??null;
        algebra=zone?null:raw.hsTable?.algebra??null;
        courseGrants=new Set(!zone&&raw.fs?raw.hsTable?.courseGrants:[]);
        courseWarnings={};
        editor?.dispose();proofTable=null;editor=null;
        detachDeskLayout?.();
        tt?.disposePresentation();
        byId('panel').replaceWith(layout.cloneNode(true));
        const creative=creativeSession&&!zone.startsWith('extensionality');
        Assist.disableDestructEq=Assist.disableDestructConds=Assist.disableMultipleApply=true;
        fs=createClassicGUI(creative);
        fs.optionalEnabled=options.enabled;
        setExpressionHighlight(options.enabled);
        tt=new TTGui(creative,true);
        tt.checkBudgetForRow=text=>slowWorkedRows.has(text.trim())&&hasWorkedProof()?300000:
            completion&&cheating?10000:0;
        const limit=baseState?.retryBudget??doc.retryBudget;
        Core.timeout=rowLimits.has(limit)?limit:defaultTimeout;
        tt.invalidateAfter=input=>markPending(tt.getInhabitatArray().indexOf(input));
        favorites=new Set(raw.favorites||[]);
        unlock=new Unlocks(()=>initFormalSystem(false).fs.deductions);
        Object.assign(unlock,{fsGui:fs,ttGui:tt,rewards:doc.global[0],rewardTiles:rewards});
        const permitted=zone.startsWith('extensionality')?extensionalityTools(route):null;
        for(const id of doc.global[0]){
            const name=rewards.get(id)?.name;
            // Experimental axioms are installed only inside their isolated session.
            if(name && !name.endsWith('-err-out')&&!creative && (!permitted||permitted.has(name)))unlock.grant(name);
        }
        if(permitted){
            // This isolated exercise deliberately excludes function
            // extensionality and one of the two construction principles.
            if(creativeSession)for(const id of permitted)unlock.grant(id);
            tt.unlock('eq.happly');
        }
        if(raw.fs){
            const earnedMeta=[...fs.metarules];
            new FsSave(creative).deserialize(fs,raw.fs);
            const version=raw.hsTable?.creativeLibrary;
            if(creative&&version!==2)fs.deductions=upgradeCreativeShelf(fs.deductions,version,JSON.parse(raw.fs));
            for(const rule of earnedMeta)if(!fs.metarules.includes(rule))fs.metarules.push(rule);
        }
        // Restore a collected pack even when an old notebook omitted some of
        // its rules. Only append missing entries so existing folders stay intact.
        installAlgebra(fs,algebra);
        if(!creative && !permitted){
            // An older notebook replaces the visible shelf after earned tools were granted.
            // Restore just the missing mathematical entries once, preserving any later edits.
            for(const id of numberRulePacks){
                if(!raw.hsTable?.reconciledPacks?.includes(id)&&unlock.hasReward(id))unlock.grant(id);
            }
            for(const pack of theoremPacks){
                if(!doc.global[0].includes(pack.id)&&!doc.global[0].includes(rewards.get(pack.id).hash))continue;
                // Once migrated, the saved shelf includes the player's own removals.
                if(raw.hsTable?.reconciledPacks?.includes(pack.id))continue;
                for(const rule of pack.rules){
                    const axiom=pack.requires[rule];
                    if(axiom&&!fs.deductions.includes(axiom)){
                        if(!unlock.hasReward(axiom))continue;
                        unlock.addRule(axiom);
                    }
                    unlock.addRule(rule);
                }
            }
        }
        if(!creative&&doc.allTools&&!permitted){
            tt.unlockBuiltinTypes();
            if(zone&&!raw.labTools){
                installBuiltinRules();
                doc.labTools=true;
            }
        }
        if(zone==='apn5'||zone==='asep')fs.cmd.addWrongDeduction(zone==='apn5'?'apn5x':'asepx');
        new TtSave().deserialize(tt,raw.tt);
        tt.folders.restore(raw.ttFolders);
        tt.restoreRowDraft(raw.ttEditor);
        tt.skipRendering=false;
        tt.onStateChange=changed;
        renderedTypes=false;
        tt.displayPi=!doc.global[0].includes('[set]NotDisplayPi');
        byId('displayPi').checked=!tt.displayPi;
        byId('displayPi').onchange=()=>{
            tt.displayPi=!byId('displayPi').checked;
            doc.global[0]=doc.global[0].filter(x=>x!=='[set]NotDisplayPi');
            if(!tt.displayPi)doc.global[0].push('[set]NotDisplayPi');
            unlock.rewards=doc.global[0];renderedTypes=false;renderTypes();changed();
        };
        byId('retry').onclick=()=>notebookReplay.retryErrors();
        notebookReplay=new NotebookReplay(tt,byId('tt-status'),byId('retry'),restoreTactic);
        tt.deferNotebookEdit=input=>{
            const pending=tt.inhabitList.querySelector('.wrapper.pending');
            const expensive=tt.puzzleDefs.has('Combin')&&/^\s*Combin\s*:=/.test(input.value);
            if(!expensive&&(!pending||!(pending===input.parentElement||pending.compareDocumentPosition(input)&Node.DOCUMENT_POSITION_FOLLOWING)))return false;
            markPending(tt.getInhabitatArray().indexOf(input));
            return true;
        };
        rowObserver=new MutationObserver(()=>{
            const run=notebookReplay.run;
            if(!run)return;
            const rows=tt.getInhabitatArray(),end=Math.min(rows.length,run.rows.length);
            let i=0;
            while(i<end&&rows[i]===run.rows[i])i++;
            if(i<end||rows.length!==run.rows.length)markPending(i);
        });
        rowObserver.observe(tt.inhabitList,{childList:true});
        markPending();
        setLayer(raw.layer);
        const sheetData=restoreNativeNames(fs,raw.hsTable);
        editor=attachClassicEditor(fs,{favorites,ruleComments:sheetData?.ruleComments,fsData:raw.fs,creative,changed,proofDrafts,
            inactiveSheets:()=>proofTable.sheets.filter((_,i)=>i!==proofTable.current),onRuleUsed:()=>{
                if(narrowWorkbench.matches){byId('panel-1').classList.remove('mobile-reference');refreshReferenceButtons();}
            }});
        proofTable=new ClassicSheets(fs,sheetData,changed,sheetReader);
        syncCourseRules();
        attachForwardInput(fs,()=>reasoningAccess(id=>
            (!permitted||permitted.has(id))&&(creativeSession||unlock.hasReward(id))));
        connectPolynomialCommand(fs,proofTable);
        detachDeskLayout=attachDeskLayout();
        if(!raw.hsTable?.classic && raw.commandText)fs.actionInput.value=[...(raw.command||[]),raw.commandText].join(' ');
        proofTable.refreshActions();
        refreshReferenceButtons();
        showTarget();
    }finally{silent=false;}
}
// Reconcile the ordinary notebook once per newly earned group, like the
// original packs. The saved keys prevent a later reload from undoing a
// deliberate removal. Only current mathematical access can grant rules.
function issuedBatches(){
    return new Set([...symmetryGrants.values()].filter(g=>courseGrants.has(g.key)).flatMap(grantedSetup));
}
function issueCourseRules(grants,newChapter=!courseGrants.size,issued=issuedBatches()){
    const fsSetup=[...new Set(grants.flatMap(grantedSetup))];
    addCourseRules({fsSetup},fs,{creative:creativeSession,newChapter,issued});
    for(const {key} of grants){
        courseGrants.add(key);
        delete courseWarnings[key];
    }
}
function syncCourseRules(){
    if(!options.enabled||zone)return;
    const state=extras();
    // If a conflict forces a batch-by-batch retry, it is still the same
    // first installation. Create the remaining sections in that pass.
    const newChapter=!courseGrants.size;
    const pending=[...symmetryGrants.values()].filter(g=>
        !courseGrants.has(g.key)&&!missing(g.exercise,state).length);
    const before=fs.deductions.length;
    if(pending.length){
        const issued=issuedBatches();
        const issue=grants=>issueCourseRules(grants,newChapter,issued);
        // Stage the full batch first. A conflict with a personal definition
        // must not overwrite it, block the save or prevent unrelated grants.
        try{issue(pending)}
        catch{
            for(const grant of pending){
                try{issue([grant])}
                catch(error){courseWarnings[grant.key]=String(error.message??error)}
            }
        }
    }
    if(!creativeSession&&!courseGrants.has('projections')&&!missing(electiveById.get('opt.symmetry.ext'),state).length){
        restoreProductLemmas(new Set(state.lines));
        if(fs.deductions.includes('.X'))courseGrants.add('projections');
    }
    if(before!==fs.deductions.length){editor.refresh();changed()}
}
function installCourseRules(fsSetup,projections=false){
    const result=addCourseRules({fsSetup},fs,{creative:creativeSession});
    for(const {key} of symmetryGrants.values())if(fsSetup.includes(key)){
        courseGrants.add(key);
        delete courseWarnings[key];
    }
    // If the player removed .X or its prerequisite definitions, only
    // an explicit reclaim may put those entries back on the shelf.
    if(projections&&!fs.deductions.includes('.X')){
        const before=fs.deductions.length;
        if(creativeSession)unlock.addRule('.X');
        else{
            for(const name of ['dX','d()pr'])if(unlock.hasReward(name))unlock.addRule(name);
            restoreProductLemmas(new Set(extras().lines));
        }
        result.added+=fs.deductions.length-before;
    }
    if(result.added){editor.refresh();changed()}
    return result;
}
function claimCourseRules(key){
    if(zone)throw Error('请先离开公理实验，回到普通工作区再加入推理规则。');
    const grant=symmetryGrants.get(key);
    if(!grant)throw Error('没有这组推理规则。');
    requireAccess(grant.exercise);
    return installCourseRules(grantedSetup(grant));
}
function addLessonDefinitions(id){
    const q=electiveById.get(id);
    if(!(q?.setup?.length||q?.fsSetup?.length)||selected?.id!==id||zone)throw Error('请先选择这道选修题。');
    requireAccess(q);
    if(q.fsSetup)return installCourseRules(q.fsSetup,q.id==='opt.symmetry.ext');
    if(tt.editingRow)throw Error('请先结束正在编辑的公式。');
    const inputs=tt.getInhabitatArray();
    return insertRows(inputs,inputs.map(e=>e.value.trim()),q.setup);
}
function showLessonDefinitions(){
    if(!renderedTypes)return;
    const q=selected?.setup?.length&&options.enabled&&!zone&&!missing(selected,extras()).length?selected:null;
    if(tt.ruleShelf.lesson===q)return;
    tt.ruleShelf.setLesson(q,q?lessonDefinitions(q):[],ast=>tt.ast2HTML('',ast),()=>addLessonDefinitions(q.id));
}
function showTarget(){
    // Both layers share the book's current question. Drop stale copy
    // buttons without touching a running tactic or either notebook.
    const q=selected?.option&&!options.enabled?null:selected;
    if((q?.kind==='p'||q?.kind==='d')&&(doc.mode==='creative'||unlock.hasReward('copygateD'))){
        fs.showWaitingAst(fs.cmd.astparser.parse(q.target));
    }else byId('copygateD').replaceChildren();
    if(q?.kind==='t'&&(tt.unlockedTactics?.has('intro')||doc.mode==='creative')){
        tt.setLastGateTarget(q.target,q.checkTarget??q.target);
    }else byId('copygate').replaceChildren();
}
function onTool(id){
    if(!allowedTool(id)||doc.global[0].includes(id)||doc.global[0].includes(rewards.get(id).hash))return false;
    doc.global[0].push(id==='dQ2R'?rewards.get(id).hash:id);
    // Collecting these original rewards also dismantles a separate map gate.
    if(['mnt','delAl','del-pn'].includes(id))doc.global[3]++;
    const trackAchievements=nativeMode()==='survival';
    if(trackAchievements)recordAchievement(doc.global[0],id);
    if(doc.mode!=='creative'&&(!zone.startsWith('extensionality')||extensionalityTools(route).has(id)))unlock.grant(id);
    if(trackAchievements&&zfcAxioms.includes(id))recordZFC(doc.global[0],axiom=>fs.deductions.includes(axiom));
    return true;
}
function grantAll(ids){
    tt.skipRendering=true;
    const added=[];
    try{for(const id of ids)if(onTool(id))added.push({id,title:rewards.get(id).title});}
    finally{tt.skipRendering=false;}
    if(added.length){
        editor?.refresh();
        if(added.some(r=>/^(tt|ttrans|LEM|succ_pred|pred_succ)/.test(r.id))){
            renderedTypes=false;
            if(layer==='tt')renderTypes();
        }
    }
    return added;
}
// These four built-in derivations are saved by name in the native rule list.
// Make each available only after its product or projection exercises.
function restoreProductLemmas(passed){
    if(fs.deductions.includes('dX')&&passed.has(555))unlock.addRule('.Xi');
    if(!fs.deductions.includes('d()pr'))return;
    if(passed.has(564))unlock.addRule('.Pr1');
    if(passed.has(565))unlock.addRule('.Pr2');
    if(fs.deductions.includes('.Xi')&&[559,564,565].every(line=>passed.has(line)))unlock.addRule('.X');
}
function closeExperiment(){
    if(!zone)return;
    labs[zone]=getRaw();
    const flags=structuredClone(doc.global);
    zone='';const base=baseState;baseState=null;
    boot({...base,global:flags});
    // The ordinary notebook keeps its own rows and folders. Add any rules
    // earned during the experiment that its earlier FS snapshot did not have.
    const previous=new Set(base.global[0].map(id=>rewards.get(id)?.name));
    for(const id of flags[0]){
        const name=rewards.get(id)?.name;
        if(allowedTool(name)&&!previous.has(name))unlock.grant(name);
    }
    syncCourseRules();
}
function setExperiment(q,nextRoute){
    const name=experiment(q);
    const key=name==='extensionality'?name+':'+nextRoute:name;
    if(zone===key)return;
    closeExperiment();
    if(!key)return;
    baseState=getRaw();
    zone=key;
    // A new experiment begins without imported lemmas or tactics. The normal notebook stays intact.
    const record=labs[key]||{...blank(),mode:name==='extensionality'?'survival':sessionMode,global:structuredClone(doc.global),tt:'[]',layer:q.kind==='d'?'fs':'tt'};
    boot({...record,global:structuredClone(baseState.global),allTools:baseState.allTools,retryBudget:baseState.retryBudget});
    if(name!=='apn5'&&name!=='asep'){
        tt.skipRendering=true;
        unlock.grant('disablefnext');
        unlock.grant(nextRoute==='I'?'disableua':'disableI');
        tt.skipRendering=false;
        renderedTypes=false;
    }
}
function requireAccess(q){
    if(q?.option)return checkAccess(q,extras());
    if(nativeMode()==='creative')return;
    const gate=tollsFor(q).find(toll=>!canEnter(doc.global,nativeMode(),toll,tasks));
    if(gate)throw new Error('请先开通「'+gate.title+'」练习，所需推理素为 '+gate.cost+' µg。');
    const missing=requiredProofTools(q).filter(id=>!hasProofTool(id,tool=>unlock.hasReward(tool)));
    if(missing.length)throw new Error(missingToolsMessage(missing));
}
function select(q,preview=false){
    if(!q)throw new Error('题目不存在');
    if(q.option&&!options.enabled)throw Error('请先在「存档与设置」中开启「选修课与辅助工具」。');
    if(preview){
        // A preview never opens a lab. Keep a restored experiment only
        // while its own exercise is on screen, with its warning visible.
        if(zone&&experiment(q)!==zone.split(':')[0])closeExperiment();
    }else{
        requireAccess(q);
        setExperiment(q,route);
    }
    selected=q;
    showExperiment(q);
    setLayer(q.kind==='t'||q.kind==='t:='?'tt':'fs');
    showTarget();
    changed();
    return {...status(),layer};
}
function showExperiment(q){
    byId('workspace-context')?.remove();
    const active=experiment(q);
    if(active&&zone.startsWith(active)){
        const div=document.createElement('div');div.id='workspace-context';
        div.textContent=active==='extensionality'?'函数外延实验 · 当前路线 ':'错误公理实验 · 推导与普通定理库隔离';
        if(active==='extensionality'){
            const picker=document.createElement('select');
            picker.append(new Option('从区间 I 构造','I'),new Option('从泛等 ua 构造','ua'));
            picker.value=route;
            picker.onchange=()=>{closeExperiment();route=picker.value;select(q);changed();};
            div.append(picker);
        }
        byId('panel').prepend(div);
    }
}
function recheckLibrary(){
    verified.clear();
    if(zone)return;
    // An imported completion remains historical unless the active checker can
    // find its proof in the notebook. Rechecking never issues rewards.
    const completed=new Set(doc.global[0].map(id=>tasks.get(id)).filter(Boolean));
    for(const q of completed){
        if((q.kind==='d'||q.kind==='p')&&!experiment(q)&&proofTable.check(q))verified.add(q.id);
    }
    for(const id of extras().passed){
        const q=electiveById.get(id);
        if(!q?.fsSetup)continue;
        // A missing definition does not erase historical credit.
        try{if(checkCourseProof(q,proofTable))verified.add(id)}catch{}
    }
}
function collectProofUnlock(q){
    if(creativeSession)return [];
    const passed=new Set(doc.global[0].map(id=>tasks.get(id)?.id).filter(Boolean));
    if(!q||!passed.has(q.id))throw new Error('存档中还没有这道练习的通过记录。');
    const passedLines=new Set([...passed].map(id=>tasks.get(id).sourceLine));
    const newTools=grantAll([...unlocksAfter(q,passedLines,flag=>flag&&unlock.hasReward(flag.id)),...mathematicalRewardsAfter(q,passed)]);
    restoreProductLemmas(passedLines);
    syncCourseRules();
    return newTools;
}
function appendWorkedProof(q){
    if(!q||q.id!==selected?.id||q.sourceLine!==mulZAssistance.line)throw new Error('请先选择整数乘法的构造题。');
    if(zone)throw new Error('请先从题卡进入这道练习的工作台。');
    requireAccess(q);
    if(nativeMode()!=='creative'){
        if(!hasWorkedProof())throw new Error('请先解锁完整示范。');
        const missing=mulZAssistance.requiredTools.filter(id=>!hasProofTool(id,tool=>unlock.hasReward(tool)));
        if(missing.length)throw new Error(missingToolsMessage(missing));
    }
    if(tt.editingRow)throw new Error('请先结束正在编辑的公式，再添加示范。');
    const inputs=tt.getInhabitatArray(),current=inputs.map(e=>e.value.trim());
    const rows=workedRowsForNotebook(current);
    return insertRows(inputs,current,rows);
}
function insertRows(inputs,current,rows){
    const definition=s=>/^\s*([^\s:=()]+)\s*:=/.exec(s)?.[1];
    const names=current.map(definition),helpers=new Set(rows.map(definition).filter(Boolean));
    const additions=[];
    for(const row of rows){
        const name=definition(row);
        if(name&&names.some((n,i)=>n===name&&current[i]!==row.trim())){
            throw new Error('已有另一条同名定义 '+name+'。请先为它换个名字，再加入笔记。');
        }
        const existing=current.indexOf(row.trim());
        if(existing<0){additions.push(row);continue;}
        for(const dependency of row.match(/[A-Za-z_][A-Za-z0-9_']*/g)||[]){
            if(dependency!==name&&helpers.has(dependency)&&!names.slice(0,existing).includes(dependency)){
                throw new Error('已有定义位于依赖 '+dependency+' 之前。请先调整这行的位置。');
            }
        }
    }
    if(additions.length){
        const previous=tt.skipRendering;
        tt.skipRendering=true;
        try{
            for(const row of additions){
                tt.updateInhabitList(undefined,tt.folderView.newRowFolder);
                tt.getInhabitatArray().at(-1).value=row;
            }
        }catch(error){
            for(const input of tt.getInhabitatArray().slice(current.length))input.parentElement.remove();
            throw error;
        }finally{tt.skipRendering=previous;}
        markPending(current.length);changed();
    }
    return {added:additions.length,existing:rows.length-additions.length};
}
let typeSearch;
// A historical pass opens the lesson. The submitted proof concerns the
// definitions in the current notebook, including in creative mode.
async function verifyTypes(q,signal){
    async function verifyDefinition(name){
        const timer=setTimeout(()=>emit('typeSearchProgress',{id:q.id,definition:name}),900);
        try{return await checkNamedInput(tt,name,signal)}
        finally{clearTimeout(timer)}
    }
    for(const name of definitionInputs(q)){
        const result=await verifyDefinition(name);
        if(!result.passed)return {passed:false,invalid:name,reason:'先核对当前笔记中的 '+name+'。'+result.reason};
    }
    if(q.kind==='t:=')return verifyDefinition(q.name.slice(2));
    let passed;
    if(q.option){
        const query=tt.typeQuery(q.checkTarget,{
            preferLast:true,constructive:q.id==='opt.poly.give',recheck:true
        });
        passed=await searchNotebook(tt,query,signal,
            (done,total)=>emit('typeSearchProgress',{id:q.id,done,total}));
    }else passed=tt.queryType(q.target,true);
    return {passed,reason:tt.lastQueryReason};
}
async function checkNotebook(q){
    const panel=byId('panel'),inert=panel.inert;
    const controller=typeSearch=new AbortController();
    const {signal}=controller;
    panel.inert=true;
    try{
        // The editor is inert while we search. Also reject a result for a
        // superseded signature or row if a replay completed asynchronously.
        const signature=tt.signatureGeneration;
        const rows=tt.getInhabitatArray().map(row=>[row,row.value,row.verifiedAst]);
        const found=await verifyTypes(q,signal);
        signal.throwIfAborted();
        const current=tt.getInhabitatArray();
        if(signature!==tt.signatureGeneration || current.length!==rows.length ||
            rows.some(([row,value,ast],i)=>row!==current[i] || row.value!==value || row.verifiedAst!==ast))
            throw Error('笔记已变动，请等复核结束后重新提交。');
        return found;
    }catch(e){
        if(signal.aborted)throw Error('已停止验题，笔记和进度保持不变。');
        throw e;
    }finally{typeSearch=null;panel.inert=inert;}
}
async function check(q,explain=false){
    if(!q||q.id!==selected?.id)throw new Error('请先在电子书中选择此题');
    requireAccess(q);
    if(experiment(q)!==zone.split(':')[0])throw new Error('请先从题卡进入本题专用的公理环境');
    let valid=false;
    if(q.kind==='p'||q.kind==='d'){
        try{
            valid=q.fsSetup?checkCourseProof(q,proofTable):proofTable.check(q);
        }catch(error){
            if(!explain||!q.fsSetup)throw error;
            return {passed:false,reason:String(error.message??error)};
        }finally{
            if(!valid)verified.delete(q.id);
        }
    }else{
        renderTypes();
        if(tt.editingRow?.isConnected)throw new Error('请先应用或取消正在展开编辑的公式，再提交证明。');
        const focused=document.activeElement;
        if(focused?.matches('#inhabit-list :is(.type-source,input)'))focused.blur();
        if(tt.getInhabitatArray().some(e=>e.parentElement.classList.contains('pending'))){
            notebookReplay.schedule();throw new Error('工作台正在按顺序复核之前的定义，请待检查完成后再提交。');
        }
        const result=await checkNotebook(q);
        valid=result.passed;
        if(!valid){
            verified.delete(q.id);
            if(result.invalid)verified.delete(tasks.get(':='+result.invalid).id);
            if(explain&&result.reason)return {passed:false,reason:result.reason};
        }
    }
    if(valid){
        verified.add(q.id);
        if(q.option){credit(doc.global,q,creativeSession);syncCourseRules();changed();return true;}
        if(!doc.global[0].includes(q.name??q.id)&&!doc.global[0].includes(q.hash)){
            doc.global[0].push(q.name??q.id);
            if(!creativeSession)doc.global[3]++;
        }
        const trackAchievements=nativeMode()==='survival';
        if(trackAchievements)recordAchievement(doc.global[0],q.id,q.sourceLine);
        if(!creativeSession)collectReward(doc.global,q,trackAchievements);
        const newTools=collectProofUnlock(q);
        if(newTools.length)emit('unlocked',{newTools});
        changed();
    }
    return valid;
}
function restore(state){
    if(!state?.current||state.version!==1)throw new Error('不支持的教学存档版本');
    const key=state.zone??'';
    if(typeof key!=='string'||!!key!==!!state.base||key.startsWith('extensionality:')&&key!=='extensionality:'+state.route)
        throw Error('实验室与存档中的工作区不一致。');
    validateWorkspace(state.current,key,validate);
    if(state.base)validateWorkspace(state.base,'',validate,true);
    validateLabs(state.labs??{},validate);
    assertMode(savedMode(state));
    options=readOptions(state.options);
    // Legacy survival backups may have enabled the old cheat switch. Keep the
    // earned library and notes but never reactivate it in survival.
    cheating=creativeSession&&state.cheat===true;
    route=state.route==='ua'?'ua':'I';zone=state.zone||'';labs=state.labs||{};baseState=state.base||null;
    boot(state.current);
    if(zone.startsWith('extensionality')){
        unlock.grant('disablefnext');unlock.grant(route==='I'?'disableua':'disableI');
    }
    showExperiment(selected);
}
async function replaceAtomically(replacement){
    const backup=snapshot();
    try{
        replacement();
        recheckLibrary();return status();
    }catch(error){
        restore(backup);
        recheckLibrary();throw error;
    }
}
function draft(){
    if(!selected)return null;
    const mode=Array.isArray(tt.mode)&&tt.mode[0]?.theorem?{
        goal:parser.stringify(tt.mode[0].theorem),
        steps:tt.mode.slice(1),input:byId('tactic-input').value
    }:doc.ttDraft??null;
    return {version:1,id:selected.id,zone,
        ...(['p','d'].includes(selected.kind)?{proof:proofTable.captureDraft()}:{}),ttDraft:mode};
}
function resumeDraft(saved,protect=false,skipUnchanged=false){
    if(!saved||saved.version!==1||saved.id!==selected?.id||saved.zone!==zone)throw new Error('草稿属于其他题目或公理环境。');
    if(!hasQuestionWork(saved,selected.kind))return {skipped:true};
    if(skipUnchanged&&!Array.isArray(saved.props)&&sameQuestionWork(saved,draft(),selected.kind))
        return {skipped:true};
    if(['p','d'].includes(selected.kind)){
        const rebound=proofTable.resumeDraft(questionProof(saved),protect);
        if(!saved.proof)return {proof:proofTable.captureDraft()};
        if(rebound)return rebound;
    }else{
        if(saved.ttDraft&&(layer!=='tt'||notebookPending()))
            throw Error('请等类型笔记复核结束后，重新打开这道题。');
        const previous=draft().ttDraft;
        if(protect&&previous&&JSON.stringify(previous)!==JSON.stringify(saved.ttDraft))
            throw Error('证明助手里还有另一道题的步骤。请先完成那份证明，再重新打开这道题。');
        try{
            if(Array.isArray(tt.mode))byId('tactic-clear').click();
            doc.ttDraft=saved.ttDraft||null;
            if(doc.ttDraft&&!restoreTactic())throw Error('策略所依赖的环境已发生变化。');
        }catch(error){
            if(Array.isArray(tt.mode))byId('tactic-clear').click();
            doc.ttDraft=previous;restoreTactic();throw error;
        }
    }
    changed();return true;
}
// The creative shelf also contains a few theorems without a reward tile.
let builtinRules;
function installBuiltinRules(){
    builtinRules??=initFormalSystem(true).arrD.filter(id=>!id.startsWith('< f >'));
    for(const id of builtinRules)if(fs.formalSystem.deductions[id])unlock.addRule(id);
}

function setCheat(enabled){
    if(!creativeSession)throw Error('一键完成仅在创造模式中提供。');
    cheating=enabled;
    changed();
    return status();
}

let completion,completionBaseline;
async function complete(q,title){
    if(!creativeSession||!cheating||!q||q.id!==selected?.id)throw Error('请在作弊模式中选中本题。');
    if(experiment(q)!==zone.split(':')[0])throw Error('请先进入本题的公理环境。');
    requireAccess(q);
    if(zone==='extensionality:ua')throw Error('这份证明用到了区间 I。请在工作台上方选择「从区间 I 构造」。');
    const formal=!q.kind.startsWith('t');
    if(!formal&&tt.editingRow)throw Error('请先应用或取消正在编辑的公式。');
    if(!formal&&tt.mode?.[0]?.theorem)throw Error('证明助手仍有未结束的证明，请先完成或退出。');
    completion=new AbortController();
    const {signal}=completion;
    const priorChecks=new Set(verified);
    let previous;
    let message;
    const report=text=>{
        if(text!==message)emit('completionProgress',{text});
        message=text;
    };
    try{
        const {prepareSolution,waitForNotebook,installRows,installSheets}=await import('./auto-complete.js');
        if(!formal)await waitForNotebook(tt,notebookReplay,signal,report);
        if(signal.aborted)throw Error('已取消。');
        report('正在读取攻略，查找需要补证的引理…');
        const {tools,restrictedTools}=status();
        const available=tools.filter(id=>!restrictedTools.includes(id));
        // In creative mode the algebra kits are available but their rules
        // are installed on first use. Include that operation in the same
        // rollback as recording the proof, including any renamed rules.
        const kit=q.option==='algebra' && offers.find(o=>!o.poly&&q.requires.includes(o.id));
        if(q.fsSetup){
            previous=completionBaseline=structuredClone(snapshot());
            addLessonDefinitions(q.id);
            if(signal.aborted)throw Error('已取消。');
        }
        if(kit&&!algebra?.kits?.[kit.domain]){
            previous=completionBaseline=structuredClone(snapshot());
            await activateKit(kit.domain);
            if(signal.aborted)throw Error('已取消。');
        }
        const names=kit?algebra.kits[kit.domain]:undefined;
        const result=await prepareSolution(q,fs,tt,signal,report,available,names);
        if(result.missing)throw Error(missingToolsMessage(result.missing));
        if(!previous){
            previous=completionBaseline=snapshot();
            // A successful check writes its receipt to the live wallet.
            // Do not let a later cancellation alter the rollback copy.
            previous.current.global=structuredClone(previous.current.global);
        }
        report('正在将证明写入工作区…');
        const added=formal?await installSheets(result,title,fs,proofTable,editor,signal,q.fsSetup):
            await installRows(result,tt,notebookReplay,signal,report);
        if(signal.aborted)throw Error('已取消。');
        const verdict=await check(q,true);
        if(signal.aborted)throw Error('已取消。');
        if(verdict!==true)throw Error(verdict?.reason||'当前工作台未能验证这份证明。');
        return {added,formal,status:status()};
    }catch(error){
        if(previous){
            restore(previous);
            verified.clear();
            for(const id of priorChecks)verified.add(id);
        }
        throw error;
    }finally{completion=null;completionBaseline=null;}
}

async function handle(message){
    switch(message.action){
        case 'setOption':return toggle(message);
        case 'buyExtra':return purchaseExtra(message);
        case 'polynomial':return polynomial(message);
        case 'extraRule':{
            plainWorkspace();
            const {name}=message;
            if(!options.enabled||typeof name!=='string'||!fs.lookupRule(name))throw Error('请先取得这条规则。');
            setLayer('fs');proofTable.fillLine('d '+name);return true;
        }
        case 'setupLesson':return addLessonDefinitions(message.id);
        case 'claimCourseRules':return claimCourseRules(message.key);
        case 'showDefinition':{
            if(!selected?.kind.startsWith('t')||message.id!==selected.id||zone) return false;
            requireAccess(selected);
            setLayer('tt');
            const builtin=!selected.setup?.some(line=>line.startsWith(message.name+' := '));
            const row=tt.ruleShelf.definitionRow(message.name,builtin);
            if(!row)return false;
            const panel=byId('panel-2');
            panel.classList.remove('solo');
            if(narrowWorkbench.matches)panel.classList.add('mobile-reference');
            refreshReferenceButtons();
            return tt.ruleShelf.revealDefinition(row);
        }
        case 'setTypeTimeout':return setRowLimit(message.ms);
        case 'setCheat':return setCheat(message.enabled===true);
        case 'complete':return complete(task(message.id),message.title);
        case 'select':return select(task(message.id),message.preview===true);
        case 'fillProofLine':{
            const q=tasks.get(message.id);
            if(!q||q.id!==selected?.id||!['p','d'].includes(q.kind))throw Error('请先在书中进入这道推理题。');
            requireAccess(q);
            if(experiment(q)!==zone.split(':')[0])throw Error('请先进入本题的公理环境。');
            setLayer('fs');proofTable.fillLine(message.text);return true;
        }
        case 'check':return check(task(message.id),message.explain===true);
        case 'appendWorkedProof':return appendWorkedProof(tasks.get(message.id));
        case 'collectProofUnlock':{
            const newTools=collectProofUnlock(tasks.get(message.id));
            changed();return {...status(),newTools};
        }
        case 'purchaseHint':{
            const q=tasks.get(message.id);
            if(!q||q.id!==selected?.id)throw new Error('请先在书中选择这道题。');
            transact(doc.global,creativeSession,rewards,tasks,w=>buyHintStep(w,nativeMode(),q,message.level),options.enabled);
            changed();return status();
        }
        case 'purchase':{
            const gate=allTolls.find(t=>t.id===message.gateId);
            if(!gate)throw new Error('找不到这项购买。请从教材重新选择。');
            if(options.enabled&&!zone&&gate.sourceLine===758&&!creativeSession){
                const previous=extras().owned.includes('kitN');
                const result=await purchaseExtra({id:'kitN'});
                return {...result,newTools:previous?[]:[{id:'kit+*',title:rewards.get('kit+*').title}]};
            }
            try{transact(doc.global,creativeSession,rewards,tasks,w=>buyToll(w,nativeMode(),gate.id,rewards,tasks),options.enabled);}
            catch(error){
                if(gate.requires&&error.message==='请先取得 '+gate.requires+'，再开通「'+gate.title+'」。')
                    throw new Error(missingToolsMessage([gate.requires]));
                throw error;
            }
            const newTools=nativeMode()==='creative'?[]:grantAll(gate.grants);
            syncCourseRules();
            changed();return {...status(),newTools};
        }
        case 'layer':setLayer(message.layer);changed();return layer;
        case 'status':return status();
        case 'snapshot':return snapshot();
        case 'draft':return draft();
        case 'resumeDraft':return resumeDraft(message.draft,message.protect===true,message.skipUnchanged===true);
        case 'export':return encode();
        case 'exportDetails':return encode(true);
        case 'import':{
            const state=decodeWorkspace(message.code,decode);
            assertMode(state.mode);
            await readNativeRenames(state);
            restoreHistory(state.hsTable,state.global[0],tasks,rewards);
            const saved=unpackWorkspaces(state,blank);
            // Reunite the native proof with any macros and active rows
            // parked for real-number compatibility before resolving names.
            const returned=await prepareExtras(saved.normal);
            const migration=separateOldSymbols([['',saved.normal],...Object.entries(saved.labs)]);
            migration.renamedMacros=returned?.renamed;
            migration.isolatedMacros.push(...reviewReturnedMacros(saved.normal,returned,rewards));
            separateLegacyLabs(saved);
            await prepareSheetReader([saved.normal,...Object.values(saved.labs||{})]);
            const restored=await replaceAtomically(()=>{
                cheating=false;zone='';route='I';baseState=null;labs=saved.labs;
                const normal=saved.normal;
                validateWorkspace(normal,'',validate);
                validateLabs(labs,validate);
                boot(normal);
                if(doc.nativeLab)doc.initialFs=new FsSave().serialize(fs);
            });
            changed();return {...restored,...migration};
        }
        case 'restore':{
            const state=message.state;
            if(message.importing)state.options={...options};
            assertMode(savedMode(state));
            await prepareExtras(state.base??state.current);
            const migration=separateOldSymbols([[state.zone||'',state.current],['',state.base],
                ...Object.entries(state.labs??{})],message.drafts);
            await prepareSheetReader([state?.current,state?.base,...Object.values(state?.labs||{})]);
            const restored=await replaceAtomically(()=>restore(state));
            return migration.symbolChanges.length?{...restored,...migration,convertedDrafts:message.drafts}:restored;
        }
        default:throw new Error('未知工作台操作');
    }
}
let queue=Promise.resolve();
window.addEventListener('message',ev=>{
    if(ev.origin!==location.origin||ev.source!==parent||ev.data?.source!=='guided-book')return;
    const msg=ev.data;
    if(msg.action==='cancelTypeSearch'){typeSearch?.abort();return;}
    if(msg.action==='cancelAlgebra'){cancelAlgebra();return;}
    if(msg.action==='cancelCompletion'){
        if(completion){
            completion.abort();
            typeSearch?.abort();
        }
        return;
    }
    queue=queue.then(async()=>{
        try{emit('result',{requestId:msg.requestId,ok:true,value:await handle(msg)});}
        catch(error){emit('result',{requestId:msg.requestId,ok:false,error:String(error?.message||error)});}
    });
});
const narrowWorkbench=matchMedia('(max-width:650px)');
function refreshReferenceButtons(){
    for(const area of document.querySelectorAll('.work-area')){
        const narrow=narrowWorkbench.matches;
        const open=narrow?area.classList.contains('mobile-reference'):!area.classList.contains('solo');
        const table=area.id==='panel-1'?'规则库':'公理表';
        const toggle=area.querySelector('.toggle-reference');
        toggle.textContent=narrow?(open?'返回证明':'查看'+table):(open?'收起':'显示')+table;
        toggle.setAttribute('aria-expanded',String(open));
    }
}
narrowWorkbench.addEventListener('change',refreshReferenceButtons);
document.addEventListener('click',event=>{
    const el=event.target;
    const area=el.closest('.work-area');
    if(!area)return;
    if(el.closest('.toggle-reference')){
        area.classList.toggle(narrowWorkbench.matches?'mobile-reference':'solo');
        refreshReferenceButtons();
    }
    const tab=el.closest('[data-shelf]');
    if(tab){
        for(const item of area.querySelectorAll('[data-shelf]'))item.setAttribute('aria-pressed',String(item===tab));
        for(const panel of area.querySelectorAll('[data-shelf-page]'))panel.hidden=panel.dataset.shelfPage!==tab.dataset.shelf;
    }
    const help=el.closest('.meta-help');
    if(help)emit('reference',{id:help.dataset.meta});

});
document.addEventListener('input',changed);
document.addEventListener('click',ev=>{if(ev.target.closest('#tactic-div,.cmd-btns,.footer'))changed();});
boot(creativeSession?{...blank(),mode:sessionMode,global:[[],0,0,0,1,[],15]}:blank());
emit('ready');


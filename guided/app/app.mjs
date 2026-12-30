import {optionalReader} from './electives.mjs';
import {reasoningRequirements,reasoningAccess} from '../course/reasoning.mjs';
import {reasoningNotes as allReasoningNotes,reasoningSetupHelp,reasoningLimit} from '../content/logic/reasoning-notes.mjs';
import {electives,electiveById,hasLessonAccess} from '../optional/model.mjs';
import {purposes as extraPurposes,sectionDomain,unitFor,chapterGroupFor} from '../optional/reading-order.mjs';
import {previousGameSection,gameSections,gameSectionFor,gameEntrance} from '../optional/game-chapter.mjs';
import {creative,suffix,modeName,otherName,assertMode,savedMode} from '../mode.mjs';
import {hasQuestionWork,migrateQuestionDrafts} from '../engine/question-drafts.js';
import {unlockItems} from '../content/unlock-items.mjs';
import {cardsByLine,cardForTool,individualTitle,proofCards,inCardSection,gateTitle} from '../course/unlock-cards.mjs';
import {displayProofGroups} from '../course/conditions.mjs';
import {lessonFlow} from '../course/lesson-flow.mjs';
import {symmetryCards,symmetryCardByKey,cardsFor} from '../optional/symmetry-reference.mjs';
import {revisits} from '../course/revisits.mjs';
import {sections as fsSections,lessonFor as fsLesson} from '../content/logic/fs.mjs';
import {sections as ttSections,lessonFor as ttLesson} from '../content/types/tt.mjs';
import {buildReadingLibrary} from '../course/reading-library.mjs';
import {chapters,chapterIntros,kindLabel,newBook,buildLibrary} from '../course/library.mjs';
import {loadBook,storeBook,saveOnExit,lastSavedText} from './storage.mjs';
import {appendHelpers,notation} from '../optional/notation.mjs';
import {statementSymbols,statementExample,linkSymbols} from '../course/notation.mjs';
import {pageIllustration} from '../optional/illustrations.mjs';
import {figure} from './figures.mjs';
import {mathReference,terminology} from '../content/reference/math-reference.mjs';
import {extraReference} from '../content/reference/reference-extra.mjs';
import {strategyReference} from '../content/reference/strategy-reference.mjs';
import {fsReference} from '../content/reference/reference-fs.mjs';
import {courseReadings,readingDetails} from '../course/readings.mjs';
import {metatheorems,prefixHelp} from '../content/logic/metatheorems.mjs';
import {groupSpecs,purposes} from '../content/curriculum.mjs';
import {reflectionQuestions} from '../content/questions/reflection-questions.mjs';
import {explorationFor} from '../content/explorations.mjs';
import {theoremPacks,packById,packTerms} from '../course/pack-access.mjs';
import {mass,paymentGap} from './mass.mjs';
import {classicLemmaReading} from '../solutions/classic-lemma-readings.mjs';
import {achievementRows,unlistedAchievements} from '../course/achievements.mjs';
import {gateProgress,gateReady,hasGateTool,allTolls as tolls,tolls as regularTolls,tollsFor,directRewardsFor,rewardFor,hintStepsFor,compareFunding} from '../course/economy.mjs';
import {nativeRewardGroups} from '../data/economy-map.mjs';
import {courseRequirements,hasProofTool,proofSources,meetsProof,requiredProofTools,visibleTools} from '../course/proof-unlocks.mjs';
import {mulZAssistance,mulZMilestones} from '../content/types/mulz-assistance.mjs';
import {constructions,constructionKinds,constructionsByLine,namesAfterProof,sourceLines} from '../content/constructions.mjs';
import {questionStatement} from '../content/statements/statements.mjs';

const $=id=>document.getElementById(id), sections=[...fsSections,...ttSections];
$('guide-link').href='guide.html'+suffix;
const proofTarget=q=>q&&(q.kind==='p'||q.kind==='d')?q.target:'';
let baseLibrary, expandedLibrary, library, requiredSources, book=newBook(), workState=null, timer, toastTimer, currentFilter='toc', searchLimit=40;
let engineStatus={tools:[]},examples,examplesRequest,recentTools=[],reasoningNotes=[];
const byLine=new Map();
let routeScope=null,routeMode='all';
let onlyMissing=false,pendingKind='all',indexScope=null,activeSheet=null,sheetOpener=null,referenceIds=[];
let referenceCategory='all';
const chapterFolders=new Set(),sectionFolders=new Set();
let ready=false, active=false, working=false, engineDirty=false, changes=0, saveQueue=Promise.resolve(), feedback='', staged=null;
const pending=new Map();let sequence=0;
function make(tag,content,cls){const el=document.createElement(tag);if(content!=null)el.textContent=content;if(cls)el.className=cls;return el}
function button(text,action,cls){const el=make('button',text,cls);el.onclick=action;return el}
function append(el,...children){el.append(...children.filter(Boolean));return el}
function clear(id){const el=$(id);el.replaceChildren();return el}
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4300)}
function showDialog(id){if(!$(id).open)$(id).showModal()}
const smallScreen=matchMedia('(max-width:740px)');
function mobilePane(desk){
  document.body.classList.toggle('mobile-desk',desk);
  $('mobile-pane').textContent=desk?'教材':'证明台';
}
function focusDesk(value){
  document.body.classList.toggle('focus-desk',value);
  $('focus-desk').setAttribute('aria-pressed',String(value));
  $('focus-desk').textContent=value?'显示书页':'收起书页';
}
function showSheet(id){
  const hintChanged=(activeSheet==='hint-sheet')!==(id==='hint-sheet');
  if(!activeSheet)sheetOpener=document.activeElement;
  for(const sheet of document.querySelectorAll('.side-sheet'))sheet.hidden=sheet.id!==id;
  activeSheet=id;$('book').inert=!!id;
  if(hintChanged&&current()){
    hintsState(current()).open=id==='hint-sheet';
    renderTarget();queueSave();
  }
  for(const key of ['open-index','chapter-link','open-favorites'])$(key).setAttribute('aria-expanded',String(id==='library-dialog'));
  $('search').setAttribute('aria-expanded',String(id==='search-dialog'));
  if(id){
    focusDesk(false);mobilePane(false);
    $(id).scrollTop=0;
    if(id!=='search-dialog'||document.activeElement!==$('search'))$(id).querySelector('.close').focus({preventScroll:true});
  }
}
function closeSheet(restoreFocus=true){
  showSheet(null);
  if(restoreFocus&&sheetOpener?.isConnected)sheetOpener.focus({preventScroll:true});
  sheetOpener=null;
}
function counts(questions){
  const pending=questions.filter(q=>!hasPassed(q)).length;
  return {pending,total:questions.length};
}
function progressTally({pending,total}){
  const done=total-pending;
  const tally=make('small',null,'progress-tally');
  tally.dataset.stage=pending===0?'complete':done?'partial':'empty';
  tally.title='已通过 '+done+' / '+total+' 题';
  const ring=make('span',null,'tally-ring');
  ring.setAttribute('aria-hidden','true');
  ring.style.setProperty('--complete',((total?done/total:0)*100)+'%');
  return append(tally,ring,make('span',total+' 题 · 未通过 '+pending));
}
function pendingButton(pending,action){
  const b=button('未通过 '+pending,action,'pending-count');
  b.dataset.stage=pending?'remaining':'complete';
  return b;
}
function applyReaderWidth(value){
  const width=Math.min(46,Math.max(22,Math.round(value)));
  if(value==null)document.documentElement.style.removeProperty('--reader-width');
  else document.documentElement.style.setProperty('--reader-width','max(250px,'+width+'%)');
  book.readerWidth=value==null?null:width;
  $('splitter').setAttribute('aria-valuenow',String(book.readerWidth??33));
}
function unitsFor(section){
  const rows=sectionQuestions(section),byLine=new Map(rows.map(q=>[q.sourceLine,q]));
  return (section.groups??groupSpecs[section.id]).map((g,i)=>({
    ...g,id:'group-'+section.id+'-'+i,questions:g.lines.map(line=>byLine.get(line))
  }));
}
function rpc(action,payload={}){
  if(!ready)return Promise.reject(Error('证明工作台尚未就绪'));
  const requestId=++sequence;
  return new Promise((resolve,reject)=>{
    // Completion can be cancelled, and its many rows have separate time
    // limits. A three-minute RPC timer must not abandon an active proof.
    const longCheck=action==='check'&&((engineStatus.retryBudget||0)>180000||electiveById.get(payload.id)?.kind==='t');
    const timeout=['complete','restore','import'].includes(action)||longCheck?null:setTimeout(()=>{pending.delete(requestId);reject(Error('工作台仍在计算。可保留当前输入并重试。'))},180000);
    pending.set(requestId,{resolve,reject,timeout});
    $('engine').contentWindow.postMessage({source:'guided-book',action,requestId,...payload},location.origin);
  });
}
// The engine boots an empty workbench before it can receive a restore. Keep
// its layout dimensions, but never show or edit that temporary rule library.
let frameVersion=0,leaving=false,pausedBackup=null,initialRecord;
const interrupted=new Error('工作台已重新载入，请重试刚才的操作。');
function pauseWorkbench(){
  active=ready=false;
  clearTimeout(timer);
  const frame=$('engine');
  frame.classList.remove('organizing');
  frame.style.visibility='hidden';
  frame.inert=true;
  $('open-save').disabled=true;
  $('sync').textContent='正在恢复工作台…';
  document.querySelector('main').inert=true;
}
function activateWorkbench(){
  active=true;
  pausedBackup=initialRecord=null;
  $('engine').style.visibility='';
  $('engine').inert=false;
  document.querySelector('main').inert=false;
  $('open-save').disabled=false;
}
function exitSnapshot(){
  const detail={};
  $('engine').contentWindow.dispatchEvent(new CustomEvent('guided-exit-snapshot',{detail}));
  return detail.state;
}
// Reloading just the frame keeps the parent page alive. Capture even the last
// keystroke synchronously, before its change notification or autosave can run.
$('engine').addEventListener('guided-engine-closing',()=>{
  if(leaving)return;
  if(active){
    workState=exitSnapshot()??workState;
    if(workState)pausedBackup=backup(workState);
  }
  frameVersion++;
  pauseWorkbench();
  for(const {timeout,reject} of pending.values()){clearTimeout(timeout);reject(interrupted)}
  pending.clear();
});
// A rename and its possible command-line rollback are synchronous. Only lend
// the stored proof records in this workspace, never notes or other labs.
$('engine').addEventListener('guided-proof-drafts',({detail:{zone,proofs}})=>{
  if(!active)return;
  for(const draft of Object.values(book.drafts)){
    if(!draft||draft.zone!==zone)continue;
    if(Array.isArray(draft.proof?.rows))proofs.push(draft.proof);
    else if(Array.isArray(draft.props))proofs.push({rows:draft.props});
  }
});
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==$('engine').contentWindow||e.data?.source!=='guided-engine')return;
  const m=e.data;
  if(m.action==='typeSearchProgress'){
    if(m.id!==checkingType||$('type-search-stop').disabled)return;
    $('type-search-count').textContent=m.definition?'正在核对 '+m.definition+' 的定义。':'已检查 '+m.done+' / '+m.total+' 行。';
    if(!$('type-search-progress').open)$('type-search-progress').showModal();
    return;
  }
  if(m.action==='completionProgress'){if(!$('completion-cancel').disabled)$('completion-progress').textContent=m.text;return}
  if(m.action==='ready'){
    if(ready||leaving)return;
    ready=true;
    const version=frameVersion;
    openWorkbench().catch(error=>{if(version===frameVersion)startupError(error)});
    return;
  }
  if(m.action==='changed'){
    if(active){
      engineDirty=true;queueSave();
      if(m.shelf&&engineStatus.optional?.enabled&&
        (m.shelf.batches.join()!==engineStatus.optional.batches.join()||m.shelf.projections!==engineStatus.optional.projections)){
        Object.assign(engineStatus.optional,m.shelf);
        if(sec()?.chapter==='symmetry')renderPage(true);
        if(current()?.fsSetup)renderTarget();
        if(activeSheet==='search-dialog')refreshStudyView();
      }
    }
    return;
  }
  if(m.action==='polynomial'&&active){
    engineStatus=m.status;engineDirty=true;queueSave();
    if(activeSheet==='optional-sheet')extra.open(m.domain);
    if(activeSheet==='search-dialog')refreshStudyView();
    return;
  }
  if(m.action==='editTimeout'){openSettings(true);return}
  if(m.action==='reference'){openTools(m.id||'',[],'meta');return}
  if(m.action==='unlocked'&&active){
    rpc('status').then(status=>introduce(m.newTools,status)).catch(e=>toast(e.message));
    return;
  }
  const entry=pending.get(m.requestId);
  if(m.action==='result'&&entry){clearTimeout(entry.timeout);pending.delete(m.requestId);if(m.ok)entry.resolve(m.value);else entry.reject(Error(m.error||'工作台操作失败'))}
});
function queueSave(immediate=false){
  if(!active)return;
  changes++;$('sync').textContent='正在保存…';clearTimeout(timer);
  if(immediate===true)return save();
  timer=setTimeout(save,350);
}
const backup=engine=>({format:'deductrium-guided',version:1,
  book:gameSectionFor.has(book.question)?{...book,gameChapter:2}:book,engine});
function save(){
  clearTimeout(timer);
  saveQueue=saveQueue.catch(()=>{}).then(async()=>{
    if(!active)return;
    const rev=changes;
    if(engineDirty){
      engineDirty=false;
      try{workState=await rpc('snapshot')}catch(e){engineDirty=true;throw e}
    }
    await storeBook(backup(workState));
    if(active&&rev===changes)$('sync').textContent='已保存到本机';
    return true;
  }).catch(e=>{if(e!==interrupted){$('sync').textContent='本地保存失败';toast('保存失败：'+e.message)}return false});
  return saveQueue;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)save()});
window.addEventListener('pagehide',event=>{
  if(event.persisted)return;
  leaving=true;
  if(working&&!completing)return;
  if(!active){if(pausedBackup)saveOnExit(pausedBackup);return}
  const state=exitSnapshot();
  if(state)saveOnExit(backup(state));
});
const lookup=id=>library.byId.get(id)??electiveById.get(id);
const readingFigures=new Map();
function clearReadingViews(){
  readingFigures.clear();extra.demos.clear();
  clear('full-statement');clear('optional-content');clear('pack-content');
}
function setReadingLibrary(){
  library=extra.enabled()?expandedLibrary:baseLibrary;
  // The same cards feed the lesson, first-use notices and both search panels.
  reasoningNotes=extra.enabled()?allReasoningNotes:[];
  if(!extra.enabled()){
    recentTools=recentTools.filter(card=>!allReasoningNotes.includes(card));
    referenceIds=referenceIds.filter(id=>!allReasoningNotes.some(card=>card.id===id));
    clear('search-overview');clear('tool-results');clear('unlock-routes');
  }
  const chaptersFilter=$('route-chapter');
  const optional=chaptersFilter.querySelector('option[value="symmetry"]');
  if(!extra.enabled())optional?.remove();
  else if(!optional){
    const ch=library.chapters.find(c=>c.id==='symmetry');
    chaptersFilter.add(new Option(ch.label+' · '+ch.title,ch.id));
  }
  if(!extra.enabled()||creative)return;
  // A paid hint may now be in a different section. Preserve reading access
  // without adding the exercise to the list of completed proofs.
  for(const [id,count] of Object.entries(engineStatus.optional.hints)){
    const q=electiveById.get(id);
    if(count&&q?.fsSetup&&!book.opened.includes(q.section))book.opened.push(q.section);
  }
}
const readingChapters=()=>library.chapters;
const chapterSections=ch=>library.byChapter.get(ch.id);
const readingSection=id=>library.sectionMap.get(id);
const sectionQuestions=s=>library.bySection.get(s.id);
const sec=()=>readingSection(book.section), current=()=>lookup(book.question);
const extra=optionalReader({$,make,button,append,clear,showDialog,showSheet,closeSheet,busy,toast,
  rpc,last:()=>book.lastOptional,status:()=>engineStatus,select:chooseFromIndex,
  afterEnable:()=>{if(!working&&electiveById.has(location.hash.slice(1)))return followGuide()},
  byLine,current,mobilePane,download,presentLayer,toolLink,
  list:root=>renderContents(root,true),card:indexQuestion,conditionBlock,conditionLine,proofLink,unlockCard,
  update:async status=>{
    const previous=engineStatus.optional,q=current();
    if(previous.enabled!==status.optional.enabled){
      // Statements and pack details can contain examples of optional
      // tools even when the selected question belongs to the base course.
      if(['optional-sheet','statement-sheet','pack-sheet'].includes(activeSheet)||
          (q?.option&&['hint-sheet','challenge-sheet'].includes(activeSheet)))closeSheet(false);
      onlyMissing=false;
      if(!status.optional.enabled)clearReadingViews();
    }
    engineStatus=status;engineDirty=true;
    setReadingLibrary();
    if(q?.option&&!extra.enabled()){
      await restoreLocation(status.outgoing);
      engineStatus=await rpc('select',{id:book.question,preview:true});
      if(book.layer!=='progress')await presentLayer(current().kind.startsWith('t')?'tt':'fs');
      feedback='';clearGuideLink();
    }
    if(!readingSection(book.section))book.section=current().section;
    if(indexScope&&!library.byChapter.has(indexScope))indexScope=null;
    if(activeSheet==='search-dialog')searchBook(searchScope);
    if(activeSheet==='library-dialog')renderIndex();
    renderPage(true);renderTarget();
    if(book.layer==='progress')renderProgress();
    if(!await queueSave(true))throw Error('本地保存失败，请在关闭前下载完整备份。');
  }});

const isOpen=s=>creative||library.isOpen(s,book,engineStatus.tools);
const statusLabels={verified:'已验证',historical:'已通过（存档）',pending:'未通过'};
function proofStatus(q){
  const recorded=q.option?engineStatus.optional.passed.includes(q.id):
    book.passed.includes(q.id)||book.historical.includes(q.id)||engineStatus.passed?.includes(q.id);
  if(!recorded)return 'pending';
  return engineStatus.verified.includes(q.id)?'verified':'historical';
}
const hasPassed=q=>proofStatus(q)!=='pending';
function purposeFor(q){
  return purposes[q.sourceLine]??extraPurposes.get(q.id)??q.intro?.split('\n')[0];
}
function formulaLegend(q,symbols=statementSymbols(q,library)){
  const text=q.legend??((q.option||symbols.size)&&purposeFor(q));
  return text&&make('small',text,'formula-legend');
}
function conceptBlock(item){
  const prose=make('div',null,'prose');
  prose.append(make('h2',item.title));
  for(const {text,example} of [item,...(item.continuation??[])]){
    if(text)prose.append(make('p',text));
    if(example)prose.append(make('pre',example,'example'));
  }
  return prose;
}
function qTitle(q){return q.title}
function notePosition(){if(sec())book.positions[book.section]=$('book').scrollTop}
function blocked(section){
  const seen=new Set(), required=new Set(),chain=[];
  function need(q){
    if(required.has(q.id))return;
    required.add(q.id);
    visit(readingSection(q.section));
    if(q.option)for(const id of q.requires){
      const prev=typeof id==='number'?byLine.get(id):library.byId.get(id);
      if(prev&&!(prev.option?hasLessonAccess(prev.id,engineStatus.optional):hasPassed(prev)))need(prev);
    }
    chain.push(q);
  }
  function visit(s){
    if(!s||isOpen(s)||seen.has(s.id))return;
    seen.add(s.id);
    for(const id of library.prerequisites.get(s.id)||[]){
      const q=library.byId.get(id);if(!q||library.entranceSatisfied(id,book,engineStatus.tools))continue;
      need(q);
    }
  }
  visit(section);
  openIndex();
  const root=clear('index-results');
  $('index-title').textContent='进入条件';
  append(root,make('h3',section.title,'section-title'));
  root.append(make('p','从当前进度出发，可以按下面的顺序进入本节。'));
  for(const q of chain){
    const alternative=library.alternatives.get(q.sourceLine);
    const row=questionRow(q,()=>chooseFromIndex(q));
    if(!alternative){root.append(row);continue}
    const options=make('div',null,'entrance-options');
    append(options,make('small',alternative.tool?'以下方式任选一种':'通过其中任意一题'),row);
    for(const n of alternative.lines||[])options.append(proofLink(n));
    if(alternative.tool)options.append(button('或取得「'+toolName(alternative.tool)+'」 ›',()=>openUnlocks({tool:alternative.tool}),'route-link'));
    root.append(options);
  }
  root.append(button('返回目录',()=>openIndex('toc'),'anchor-btn'));
}
function readSection(id,remember=true){
  const s=readingSection(id);if(!s)return;
  if(!isOpen(s)){blocked(s);return}
  if(remember)notePosition();
  if(activeSheet)closeSheet(false);
  book.section=id;renderPage();$('book').scrollTop=book.positions[id]||0;queueSave();
}
async function busy(task){
  if(working){toast('请等当前工作台操作完成。');return}
  working=true;document.body.setAttribute('aria-busy','true');
  try{return await task()}catch(e){feedback=e.message;renderTarget();toast(e.message)}
  finally{working=false;document.body.removeAttribute('aria-busy');resumeGuide()}
}
function clearGuideLink(){
  pendingGuide='';
  if(/^#(?:q-\d+|opt\.)/.test(location.hash))history.replaceState(history.state,'',location.pathname+location.search);
}
// Previewing an exercise leaves the previous work on the desk. Switching
// off electives must treat that work just like a normal question change.
function rememberDraft(q,draft){
  if(book.preview||book.drafts[q.id]?.restoreFailed||draft?.id!==q.id)return;
  if(hasQuestionWork(draft,q.kind))book.drafts[q.id]=draft;
  else delete book.drafts[q.id];
}
async function resumeQuestionDraft(draft,protect){
  const result=await rpc('resumeDraft',{draft,protect,skipUnchanged:true});
  if(result?.skipped)return;
  if(result?.proof){
    draft.proof=result.proof;
    delete draft.props;delete draft.commandText;
  }
  if(result?.id&&draft.proof)Object.assign(draft.proof,{id:result.id,name:result.name});
  delete draft.restoreFailed;
}
// A chapter may be readable while a particular exercise still needs a
// symbol, a proof, or a paid entrance. Use the same test on every list.
function readyToPractice(q){
  if(!isOpen(readingSection(q.section)))return false;
  return q.option?extra.ready(q):!tollsFor(q).some(tollDue)&&requiredProofTools(q).every(canUseTool);
}
async function selectQuestion(id,follow=false,forceLayer=true,pay=false){
  const q=lookup(id);if(!q||q.option&&!extra.enabled())return;
  const s=readingSection(q.section);if(!isOpen(s)){blocked(s);return}
  return busy(async()=>{
    const changedQuestion=book.question!==id;
    const guideHash=location.hash;
    const previous=engineStatus;
    if(changedQuestion&&['hint-sheet','statement-sheet','challenge-sheet'].includes(activeSheet))showSheet(null);
    const wasPreview=book.preview;
    // Do not overwrite a draft that could not be replayed with the unrelated
    // proof that was still on screen.
    let outgoing;
    if(changedQuestion&&current()&&!wasPreview&&!book.drafts[book.question]?.restoreFailed){
      outgoing=await rpc('draft');
      rememberDraft(current(),outgoing);
    }
    const toll=tollsFor(q).find(tollDue);
    let receipt='';
    let boughtTools=[];
    if(pay&&tollDue(toll)){
      const balance=engineStatus.amount;
      engineStatus=await rpc('purchase',{gateId:toll.id});
      boughtTools=engineStatus.newTools||[];
      engineDirty=true;
      if(!await queueSave(true))throw Error('入口已在工作台开放，本地保存失败。请在关闭前导出存档。');
      if(balance>engineStatus.amount)receipt='已支付 '+mass(balance-engineStatus.amount)+'，已开通「'+gateTitle(toll)+'」。';
    }
    const preview=!readyToPractice(q);
    const result=await rpc('select',{id,preview});
    // The reader may be showing a different section from the selected
    // problem. Render its tools in the workspace we have just entered.
    engineStatus=result;
    // Only clear the old link. A newer one may have arrived during selection.
    if(location.hash===guideHash&&guideHash!=='#q-'+q.sourceLine&&guideHash!=='#'+id)clearGuideLink();
    book.preview=preview;
    book.question=id;if(forceLayer)book.layer=(q.kind==='t'||q.kind==='t:=')?'tt':'fs';
    if(!preview)book.recentQuestions=[id,...book.recentQuestions.filter(other=>other!==id)].slice(0,24);
    feedback=receipt+achievementNotice(previous,result);
    if(!preview&&(changedQuestion||wasPreview)&&hasQuestionWork(book.drafts[id],q.kind)){
      try{
        const draft=book.drafts[id];
        // An edit on the other workbench, or during a preview, need not
        // have a corresponding copy in the question we just left.
        const protectedDraft=outgoing?.zone!==draft.zone ||
          (draft.proof ? outgoing?.proof?.id!==draft.proof.id : !outgoing||!!outgoing.proof);
        await resumeQuestionDraft(draft,protectedDraft);
      }
      catch(e){book.drafts[id].restoreFailed=true;feedback+='草稿已保留。工作台提示 '+e.message}
    }
    if(follow&&hasPassed(q))onlyMissing=false;
    if(follow&&sec()?.id!==s.id)readSection(s.id);else renderPage(true);
    await presentLayer(book.layer);
    mobilePane(true);
    if(!introduce([...boughtTools,...(result?.newTools||[])],result)&&
       (pay||previous.optional.inLab!==result.optional.inLab))refreshStudyView();
    renderTarget();engineDirty=true;queueSave();
  });
}
function badge(type,label,icon){
  const chip=make('span',null,'question-badge');
  chip.dataset.badge=type;
  if(icon){
    const mark=make('span',icon,'badge-icon');
    mark.setAttribute('aria-hidden','true');chip.append(mark);
  }
  chip.append(label);
  return chip;
}
function questionBadges(q,host){
  const status=proofStatus(q),tags=make('span',null,'question-badges');
  host.dataset.status=status;
  if(q.option)tags.append(badge('optional',q.option==='algebra'?'资格练习':'选修'));
  if(!creative&&isKeyQuestion(q))tags.append(badge('key','关键题','◆'));
  else if(!creative&&earnedHere(q).length)tags.append(badge('unlock','解锁题'));
  if(q.challenge){
    const tag=badge('challenge','探索题','✧');
    const meaning='查看本题要探究的问题，以及判断它能否成立的依据。';
    if(host.id==='target'){
      const link=button('',()=>openChallenge(q),'challenge-link');
      link.title=meaning;link.setAttribute('aria-label','探索题说明');append(tags,append(link,tag));
    }else{tag.title=meaning;tags.append(tag)}
  }
  if(!readyToPractice(q))tags.append(badge('locked','待解锁'));
  tags.append(badge(status,statusLabels[status],status==='pending'?'○':'✓'));
  return tags;
}
function questionRow(q,action,...description){
  const selected=book.question===q.id;
  const row=button('',action,'question-row'+(selected?' selected':''));
  if(selected)row.setAttribute('aria-current','true');
  const title=append(make('span',null,'question-heading'),make('span',proofTarget(q).includes('⊢')?'规则':kindLabel[q.kind],'kind-chip'),make('span',qTitle(q),'qname'));
  append(row,title,questionBadges(q,row),...description);
  const rewards=rewardSummary(q);
  if(rewards){
    const amount=make('span',rewards,'reward-summary');
    if(hasSharedReward(q))amount.title=sharedRewards(q).map(sharedText).join('\n');
    row.append(amount);
  }
  row.classList.toggle('saved-question',book.markedQuestions.includes(q.id));
  if(q.option)row.dataset.elective=q.id;
  row.dataset.questionId=q.id;row.title=questionStatement(q);return row;
}
function openChallenge(q){
  const entry=explorationFor(q);if(!entry)return;
  const host=clear('challenge-content');
  append(host,make('h3',qTitle(q)),make('p','这是一道探索题。后续小节不要求通过这道题。'),
    make('pre',questionStatement(q),'example'),make('p',reflectionQuestions[q.sourceLine],'reflection-question'));
  const answer=make('details',null,'ref-card');
  append(host,append(answer,make('summary','查看本题的判断与理由'),make('strong',entry.assessment),make('p',entry.basis),make('p',entry.reason)));
  for(const line of entry.related||[]){
    const other=[...library.byId.values()].find(item=>item.sourceLine===line);
    if(other)answer.append(button(qTitle(other),()=>chooseFromIndex(other),'route-link'));
  }
  showSheet('challenge-sheet');
}
// A nearby purchase is discoverable from the exercise, without using it as proof.
const packLocations=pack=>[...pack.lines,...(pack.shortcut?.near||[])];
const packsFor=q=>theoremPacks.filter(pack=>packLocations(pack).includes(q.sourceLine));
function packOwned(pack){return engineStatus.tools?.includes(pack.id)||engineStatus.mode==='creative'}
const routesByLine=new Map();
for(const route of proofSources){
  for(const line of route.lines){
    if(!routesByLine.has(line))routesByLine.set(line,[]);
    routesByLine.get(line).push(route);
  }
}
function earnedHere(q){return visibleTools((routesByLine.get(q.sourceLine)||[]).flatMap(r=>r.tools))}
const sourcesFor=id=>proofSources.filter(route=>route.tools.includes(id));
const pricesFor=id=>tolls.filter(gate=>gate.grants.includes(id));
const multipleSources=id=>sourcesFor(id).length+pricesFor(id).length>1;
const hasChoices=id=>multipleSources(id)||
  sourcesFor(id).some(route=>route.requirements?.some(part=>part.lines.length>1));
function isKeyQuestion(q){return !revisits.has(q.sourceLine)&&(library.routeKeys.has(q.id)||library.usesOfDefinition.has(q.id)||requiredSources.has(q.sourceLine))}
function replacedKey(q){
  if(q.option)return engineStatus.optional.shortcuts.includes(q.id);
  if(library.usesOfDefinition.has(q.id))return false;
  if(library.routeKeys.has(q.id)&&!library.entranceSatisfied(q.id,book,engineStatus.tools))return false;
  if(regularTolls.some(g=>g.after?.includes(q.sourceLine)&&tollDue(g)&&!gateReady(g,passedLines(),ownsEntry)))return false;
  return earnedHere(q).every(canUseTool);
}
// A book card, a detail panel and a search result use the same condition layout.
const withStatus=(label,state)=>state?label+' · '+state:label;
function conditionBlock(...rows){
  const block=make('div',null,'unlock-condition');
  const content=make('div',null,'condition-body');
  append(content,...rows);
  return append(block,make('span',creative?'生存模式解锁条件':'解锁条件','condition-label'),content);
}
function conditionLine(...items){
  const line=make('div',null,'condition-line');
  for(const item of items)if(item)line.append(item);
  return line;
}
function subjectLink(q,subject){
  return q===subject?make('span',qTitle(q),'pack-source'):
    button(qTitle(q),()=>goToPackQuestion(q),'pack-source route-link');
}
function questionCondition(lines,{any=false,prefix='',suffix='',subject}={}){
  const links=[];
  for(const n of lines){
    const q=byLine.get(n);
    if(links.length)links.push(lines.length===2?(any?'或':'和'):'、');
    links.push('「',subjectLink(q,subject),'」');
  }
  if(!any&&lines.length>1)return conditionLine(...links,lines.length===2?'都要通过':'须全部通过',suffix);
  return conditionLine(prefix||'通过',...links,lines.length>2?'中的任意一题':'',suffix);
}
function toolLink(id){
  return button(toolName(id),()=>openUnlocks({tool:id}),'pack-source route-link');
}
function exerciseProgress(lines,passed){
  const n=lines.filter(n=>passed.has(n)).length;
  return lines.length===1?(n?'已通过':'未通过'):n===lines.length?'已全部通过':'已通过 '+n+' / '+lines.length+' 题';
}
function exerciseList(label,rows,fold){
  return fold?[append(make('details',null,'gate-exercises'),make('summary',label),...rows)]:
    [conditionLine(label),...rows];
}
function allExercises(lines,subject,fold=false){
  if(lines.length===1)return [questionCondition(lines,{subject})];
  const passed=passedLines();
  const label=lines.every(n=>passed.has(n))?'已通过全部 '+lines.length+' 题':'以下练习须全部通过 · '+exerciseProgress(lines,passed);
  return exerciseList(label,lines.map(n=>proofLink(n,subject)),fold&&lines.length>3);
}
function groupedConditions(route,subject,fold=false){
  const group=route.rewardGroup??route;
  const parts=displayProofGroups(group.requirements);
  const passed=passedLines(),done=groupProgress(group);
  if(parts.every(p=>!p.paths&&p.lines.length===1)){
    const lines=parts.map(p=>p.lines[0]);
    if(recorded(group.legacyFlag))return exerciseList('存档已满足这 '+lines.length+' 题的要求',lines.map(n=>proofLink(n,subject)),fold);
    return allExercises(lines,subject,fold);
  }
  if(parts.length===1&&!parts[0].paths){
    return [questionCondition(parts[0].lines,{any:true,subject,suffix:done.length?' · 已满足':''})];
  }
  const met=p=>p.paths?p.paths.some(path=>path.every(n=>passed.has(n))):done.includes(p);
  const lines=parts.flatMap(p=>p.lines);
  const rows=parts.map((part,i)=>{
    const {paths,lines}=part;
    const row=make('div',null,'proof-choices');
    row.dataset.done=String(met(part));
    const header=make('div',null,'choice-heading');
    const choice=paths?'任选一条路线':lines.length>1?'任选一题':'必做';
    const state=!met(part)?'待完成':lines.some(n=>passed.has(n))?'已完成':'已完成（存档）';
    if(parts.length>1)row.append(append(header,make('span','第 '+(i+1)+' 组 · '+choice),make('span',state)));
    if(paths){
      for(const [index,path] of paths.entries()){
        const all=path.length>1&&!path.every(n=>passed.has(n));
        const label='路线 '+(index+1)+(all?'（须全部通过）':'')+' · '+exerciseProgress(path,passed);
        const branch=make('div',null,'proof-path');
        row.append(append(branch,make('strong',label),...path.map(n=>proofLink(n,subject))));
      }
    }else for(const n of lines)row.append(proofLink(n,subject));
    return row;
  });
  if(new Set(lines).size<lines.length)rows.unshift(conditionLine('重复列出的题只需通过一次。'));
  const label=parts.length===1?'任选一条路线'+(met(parts[0])?' · 已满足':''):
    '已完成 '+parts.filter(met).length+' / '+parts.length+' 组'+(parts.every(met)?'':' · 每组都要满足');
  const list=exerciseList(label,rows,fold&&lines.length>3);
  list[0].classList.add('group-total');
  return list;
}
// Cite a shared proof list within this page only. Each tool keeps its own
// price, purchase prerequisites and link to the source or the rule shelf.
function proofListKey(route,lines,any){
  return JSON.stringify(route?.requirements?.map(p=>p.lines)??(any?[lines]:lines.map(n=>[n])));
}
function proofListLink(node,title){
  return button(title,()=>{
    if(node.matches('details'))node.open=true;
    node.scrollIntoView({block:'start'});
    node.tabIndex=-1;node.focus({preventScroll:true});
  },'pack-source route-link');
}
function proofRows(route,lines,any,title,subject,lists,fold=!subject){
  const key=proofListKey(route,lines,any);
  const prior=lists?.get(key);
  if(prior)return [conditionLine('所需练习与「',proofListLink(prior.node,prior.title),'」相同。')];
  const rows=route?.requirements?groupedConditions(route,subject,fold):
    any?[questionCondition(lines,{any,subject})]:allExercises(lines,subject,fold);
  if(lines.length>1)lists?.set(key,{title,node:rows[0]});
  return rows;
}
function packConditions(pack,subject,fold=false,lists){
  const rows=[];
  if(pack.route)rows.push(...proofRows(pack.route,pack.lines,false,pack.title,subject,lists,fold));
  if(pack.fee||pack.shortcut)rows.push(...purchaseConditions(pack.fee||pack.shortcut,{subject,route:pack.route,list:rows[0]}));
  const block=conditionBlock(...rows);
  block.classList.add('pack-condition');
  return block;
}
function unlockRuleNames(names,bundled=false){
  if(!names.length)return null;
  const body=make('span',null,'unlock-items');
  for(const [i,name] of names.entries()){
    const part=make('span',null,'unlock-item');
    const suffix=i===names.length-1?(bundled?'）':''):bundled&&i===0?'（含 ':'、';
    append(part,make(/[一-龥]/.test(name)?'span':'code',name),suffix);
    body.append(part);
  }
  return unlockRow(body);
}
function unlockRow(body){
  return append(make('div',null,'unlock-contents'),make('span','解锁内容','contents-label'),body);
}
function unlockContents(ids,pack,entrance){
  const body=make('span',null,'unlock-items');
  const exercise=cardForTool.get(ids[0])?.exercise;
  if(entrance&&!ids.length){
    const first='「'+qTitle(byLine.get(entrance.lines[0]))+'」';
    body.textContent=entrance.lines.length===1?first:first+'等 '+entrance.lines.length+' 道练习';
  }else if(exercise)body.textContent='「'+qTitle(byLine.get(exercise))+'」';
  else if(pack){
    const count=pack.rules.length;
    if(pack.rules.some(rule=>pack.requires?.[rule])){
      const ready=pack.rules.filter(rule=>!pack.requires[rule]||canUseTool(pack.requires[rule])).length;
      const availability=packOwned(pack)?'，当前可用 '+ready+' 条':ready?'，已取得 '+ready+' 条对应公理':'';
      body.textContent='共 '+count+' 条简写'+availability;
    }else body.textContent=count+' 条定理';
  }else{
    const bundled=ids.length===1&&['mcpt','met','mvt'].includes(ids[0]);
    return unlockRuleNames(unlockItems(ids),bundled);
  }
  return unlockRow(body);
}
function unlockCard(title,state,open,conditions,contents){
  const card=make('section',null,'unlock-card');
  const heading=make('div',null,'unlock-heading');
  const name=open?button(title,open,'pack-name'):make('strong',title,'pack-name');
  append(heading,name,make('span',' · ','status-divider'),make('span',state,'pack-status'));
  return append(card,heading,contents,creative?null:conditions);
}
function reasoningReady(card,status,applyRestrictions=true){
  if(!card.feature)return true;
  return reasoningAccess(id=>
    (status.mode==='creative'||status.tools.includes(id))&&
    (!applyRestrictions||!status.restrictedTools?.includes(id)))[card.feature];
}
function reasoningConditions(card){
  if(!card.feature)return conditionBlock(conditionLine('从第一张推理表起即可使用，无需另付费。'));
  const rows=reasoningRequirements[card.feature].map(group=>{
    if(group[0]==='mnt')return conditionLine('通过',subjectLink(byLine.get(403)),ownsTool('mnt')?' · 已通过':'');
    const tools=group.flatMap((id,i)=>[i?'或':'',toolLink(id)]);
    return conditionLine(...tools,group.some(ownsTool)?' · 已取得':'');
  });
  const label=card.feature==='msbt'?'取得以下各项即可正向改写，无需另付费。':'以下各项都取得后即可使用，无需另付费。';
  if(card.feature==='msbt')rows.push(conditionLine('反向改写另需',toolLink('.1st'),'中的 .=s。'));
  if(card.setup)rows.push(conditionLine('本例用 hyp 录入假设，还要有',toolLink('macro'),'和',toolLink('hyp'),'。已有前提行时可直接引用。'));
  if(card.feature==='var')rows.push(conditionLine('引用外层前提时还需',toolLink('hyp'),'、',toolLink('1st'),'以及',toolLink('midt'),'或',toolLink('mcpt'),'，才能使用 <a6。'));
  return conditionBlock(conditionLine(label),...rows);
}
function reasoningLabel(card){
  if(!reasoningReady(card,engineStatus))return reasoningReady(card,engineStatus,false)?'本题受限':'未解锁';
  if(card.feature==='msbt'&&!reasoningReady({feature:'reverse'},engineStatus))return '正向已解锁';
  return '已解锁';
}
function reasoningPlace(card){
  const section=readingSection(byLine.get(card.line).section);
  return button('回到正文 · '+section.title,()=>{
    if(!isOpen(section))return blocked(section);
    openSectionFromIndex(section);
    const note=$('page').querySelector('[data-reasoning="'+card.id+'"]');
    note?.querySelector('.pack-name')?.focus({preventScroll:true});
    note?.scrollIntoView({block:'center'});
  },'route-link');
}
function reasoningPreview(card){
  const contents=append(make('div',null,'unlock-contents'),make('span','解锁内容','contents-label'),
    append(make('span',null,'unlock-items'),!card.feature?'推理表里的 ':['cond','var'].includes(card.feature)?'「局部推导」里的 ':'「普通命令」和「局部推导」均可用 ',make('code',card.commands)));
  const note=unlockCard(card.name,reasoningLabel(card),()=>openTools(card.name,[],'rules'),reasoningConditions(card),contents);
  note.dataset.reasoning=card.id;
  note.append(make('small',card.purpose,'unlock-purpose'),make('small',card.usage,'unlock-purpose'));
  return note;
}
function reasoningExample(card){
  const body=[make('p',card.purpose),make('p',card.usage)];
  if(card.setup)body.push(make('p',reasoningSetupHelp),make('pre',card.setup,'example'));
  return [...body,make('p',card.when),make('pre',card.example,'example'),
    ...card.result.map(text=>make('p',text)),make('p',card.pitfall,'pitfall'),
    ...(['cond','tautology','iff'].includes(card.feature)?[make('p',reasoningLimit,'pitfall')]:[])];
}
function packPreview(pack,subject,lists){
  const card=unlockCard(pack.title,packState(pack),()=>openPacks(pack.id),packConditions(pack,subject,!subject,lists),unlockContents([],pack));
  card.classList.add('pack-offer');card.dataset.pack=pack.id;
  card.append(make('small',pack.purpose,'unlock-purpose'));
  if(pack.id==='kit+*'&&extra.enabled()){
    const link=button('自然数运算律包',()=>extra.open('N'),'pack-source route-link');
    card.append(append(make('small',null,'unlock-purpose'),'取得本包后，可在「',link,'」中补入 x+x=2*x，无需另付费。'));
  }
  return card;
}
// The automatic prover has two independent prerequisites. Keep the
// long list folded on the book page, with the same links in search.
function branchConditions(gate,subject,showPrice){
  const paid=!tollDue(gate),passed=passedLines();
  const {pending,paths,reached}=gateProgress(gate,passed,ownsEntry);
  const list=(name,lines,missing)=>{
    const status=missing.length?'已完成 '+(lines.length-missing.length)+' / '+lines.length+' 题':'已满足';
    return append(make('details',null,'gate-exercises'),make('summary',name+' · '+status),
      ...lines.map(n=>proofLink(n,subject)));
  };
  const rows=[list('逆否与分类讨论，全部通过',gate.after,pending)];
  if(ownsTool(gate.proofKey)&&gate.keyLines.some(n=>!passed.has(n)))rows.push(conditionLine('存档已满足前 '+gate.keyLines.length+' 题的要求。'));
  const stored=(paid||reached)&&paths.every(path=>path.length);
  rows.push(conditionLine('再任选一条路线，通过其中的全部练习'+(stored?' · 已满足（存档）':reached?' · 已满足':'')));
  gate.approaches.forEach((path,i)=>rows.push(list('路线 '+(i+1),path,paths[i])));
  if(paid)rows.push(conditionLine('无需再付费。'));
  else if(showPrice)rows.push(conditionLine('两项都完成后支付 '+mass(gate.cost,3)+'。'));
  return rows;
}
// A purchase may require only the first few groups of the proof above.
// Reference them only on the card that actually contains those groups.
function commonPurchaseGroups(route,list,required,passed){
  if(!route?.requirements||!list?.matches('.group-total')||required.length<2)return;
  const parts=displayProofGroups(route.requirements);
  if(parts.every(p=>p.lines.length===1)||required.length>=parts.length)return;
  if(!required.every((p,i)=>!parts[i].paths&&!parts[i].legacyFlag&&!p.legacyFlag&&
    p.lines.length===parts[i].lines.length&&p.lines.every(n=>parts[i].lines.includes(n))))return;
  const done=required.every(p=>p.lines.some(n=>passed.has(n)));
  return conditionLine(done?'已完成':'完成',proofListLink(list,'前 '+required.length+' 组练习'));
}
function purchaseConditions(rawGate,{subject,route,list,showPrice=true}={}){
  const gate=quoted(rawGate);
  if(gate.approaches)return branchConditions(gate,subject,showPrice);
  const rows=[],passed=passedLines(),paid=!tollDue(gate),alternative=!!route;
  if(gate.requires)rows.push(conditionLine(hasGateTool(gate,ownsTool)?'已取得「':'先取得「',toolLink(gate.requires),'」'));
  const after=gate.after||[],other=gate.afterAny||[];
  const choice=gate.instead||gate.insteadToll||after.length>1&&other.length;
  const includeAfter=!choice&&!other.length;
  const required=[...(includeAfter?after.map(n=>({lines:[n]})):[]),...(gate.requirements||[])];
  const shared=commonPurchaseGroups(route,list,required,passed);
  if(shared)rows.push(shared);
  const met=lines=>lines.some(n=>passed.has(n))?' · 已满足':'';
  if(choice)rows.push(conditionLine(gate.requires?'另需满足以下任一条件':'以下条件任选其一'));
  if(after.length===1&&other.length){
    const lines=[...after,...other];
    rows.push(questionCondition(lines,{subject,any:true,suffix:met(lines)}));
  }else if(!shared||!includeAfter){
    if(after.length)rows.push(questionCondition(after,{subject,suffix:after.every(n=>passed.has(n))?' · 已满足':''}));
    if(other.length)rows.push(questionCondition(other,{subject,any:true,prefix:'或通过',suffix:met(other)}));
  }
  if(gate.instead)rows.push(conditionLine('或取得「',toolLink(gate.instead),'」',canUseTool(gate.instead)?' · 已满足':''));
  if(gate.insteadToll){
    const entry=entranceFor(gate);
    rows.push(conditionLine('或开通「',button(entry.title,()=>openUnlocks({gate:entry.id}),'pack-source route-link'),'」',tollDue(entry)?'':' · 已满足'));
  }
  if(gate.requirements&&!shared)rows.push(...groupedConditions(gate,subject));
  if(showPrice){
    const price='支付 '+mass(gate.cost,3);
    const prefix=alternative?'或':'';
    if(!paid&&rows.length===1&&!choice&&!gate.requirements&&(gate.requires||after.length===1)){
      const row=gate.requires?conditionLine(prefix+'取得「',toolLink(gate.requires),'」后'+price):
        questionCondition([...after,...other],{subject,any:true,prefix:prefix+'通过',suffix:'后'+price});
      if(alternative)row.classList.add('purchase-option');
      return [row];
    }
    const label=paid?'购买条件（无需再付费）':
      prefix+(rows.length?'满足以下条件后':'')+price;
    const heading=conditionLine(label);
    if(alternative)heading.classList.add('purchase-option');
    rows.unshift(heading);
  }
  return rows;
}
function proofConditions({route,lines,any,gates,title,entrance},subject,lists){
  const rows=[];
  if(lines.length)rows.push(...proofRows(route,lines,any,title,subject,lists));
  for(const gate of gates)rows.push(...purchaseConditions(gate,{subject,route,list:rows[0]}));
  if(entrance?.bypass)rows.push(questionCondition([entrance.bypass],{subject,prefix:'也可通过',suffix:'免付入口费'}));
  return conditionBlock(...rows);
}
// The book, the notation index and both search tabs show the same grant.
// Earned rules arrive on the shelf automatically. Show a reclaim action
// only for missing entries, e.g. after a manual deletion or a name clash.
function courseCards(section){
  return extra.enabled()&&section.chapter==='symmetry'?cardsFor(section):[];
}
function courseAnchor(card){return card.grant.anchor}
function hasBatches(keys){return keys.every(key=>engineStatus.optional.batches.includes(key))}
function courseState(card){
  if(!extra.ready(card.grant.exercise))return '未解锁';
  if(engineStatus.optional.inLab)return '普通工作区已解锁';
  return hasBatches(card.batches)?'已解锁':'待补领';
}
function courseMatches(card,query){
  return !query||[card.title,...card.aliases,card.description,card.example,
    ...card.rules.map(r=>r.formula),courseAnchor(card).title].join(' ').toLowerCase().includes(query);
}
function matchingCourseRule(card,query){
  if(query)return card.rules.find(r=>[r.symbol,r.name,r.meaning.replace(/。$/,'')].some(n=>n?.toLowerCase()===query));
}
function courseExact(card,query){
  return !!query&&(card.title.toLowerCase()===query||!!matchingCourseRule(card,query));
}
function courseConditions(card){
  return conditionBlock(...extra.conditionRows(card.grant.exercise));
}
function courseClaim(card){
  if(courseState(card)!=='待补领')return null;
  const claim=button('补领推理规则',()=>busy(async()=>{
    const {added}=await rpc('claimCourseRules',{key:card.grant.key});
    engineStatus=await rpc('status');
    engineDirty=true;
    if(!await queueSave(true))return;
    renderPage(true);renderTarget();
    if(activeSheet==='search-dialog')searchBook(searchScope);
    toast(added?'已加入这组规则及所需的前置规则。':'这些规则已在推理规则列表中。');
  }),'anchor-btn');
  claim.dataset.claimRules=card.grant.key;
  const warning=engineStatus.optional.courseWarnings[card.grant.key];
  return warning?append(make('div'),make('small',warning,'unlock-purpose'),claim):claim;
}
function courseNotice(card){
  // Put the new notation first. The ordinary reference reached from the
  // title lists each inference, its premises and a worked use.
  const definitions=card.rules.filter(r=>r.symbol).map(r=>r.name);
  const names=definitions.length&&card.names.length>3?
    [...definitions,(card.names.length-definitions.length)+' 条推理规则']:card.names;
  const note=unlockCard(card.title,courseState(card),()=>openTools(card.title,[],'rules'),
    courseConditions(card),unlockRuleNames(names));
  note.dataset.course=card.grant.key;
  return append(note,make('small',card.description,'unlock-purpose'),courseClaim(card));
}
function courseReference(card,query,{expanded=false,route=false}={}){
  const body=make('details',null,'ref-card unlock-route');
  body.dataset.course=card.grant.key;
  body.open=!!(expanded||courseExact(card,query));
  const q=courseAnchor(card);
  const section=readingSection(byLine.get(q.sourceLine).section);
  const exact=matchingCourseRule(card,query);
  const title=exact?card.title+' · '+exact.name:card.title;
  body.append(make('summary',withStatus(title,courseState(card))));
  const read=button('读「'+section.title+'」',()=>{
    openSectionFromIndex(section);
    if(sec()===section)$('page').querySelector('[data-course="'+card.grant.key+'"]')?.scrollIntoView({block:'center'});
  },'route-link');
  if(route)return append(body,courseConditions(card),courseClaim(card),read,
    button('查看用例',()=>openTools(exact?.name??card.title,[],'rules'),'route-link'));
  body.append(make('p',card.description));
  if(exact)append(body,make('strong',exact.name+'　'+exact.meaning),make('pre',exact.formula,'example'));
  append(body,make('pre',card.example,'example'),make('p',card.pitfall,'pitfall'));
  for(const r of card.rules){
    if(r===exact)continue;
    const detail=make('details',null,'rule-statements');
    append(detail,make('summary',r.name+'　'+r.meaning),make('pre',r.formula,'example'));
    body.append(detail);
  }
  return append(body,courseConditions(card),courseClaim(card),read);
}
function searchCourse(host,query,limit,category,priority=false){
  if(!extra.enabled()||!['all','rules','routes'].includes(category))return 0;
  // Put direct name hits first. Merely containing a letter or a common
  // symbol must not crowd the original book out of the overview.
  const matches=symmetryCards.filter(c=>courseExact(c,query)===priority&&courseMatches(c,query));
  if(priority)matches.sort((a,b)=>Number(extra.ready(b.grant.exercise))-Number(extra.ready(a.grant.exercise)));
  for(const card of matches.slice(0,Math.max(0,limit)))host.append(courseReference(card,query,{route:category==='routes'}));
  return matches.length;
}
function unlockNotes(q,seen=new Set(),subject,lists,before=false){
  const notes=[];
  const filtered=!subject&&onlyMissing&&hasPassed(q);
  if(!filtered&&extra.enabled()&&q.fsSetup){
    for(const card of symmetryCards){
      if(courseAnchor(card).id!==q.id||seen.has(card)||!subject&&before===!!card.grant.after)continue;
      seen.add(card);
      notes.push(courseNotice(card));
    }
  }
  const uses=library.usesOfDefinition.get(q.id);
  if(uses&&!before&&!filtered)notes.push(make('small','在类型层定义 '+q.name.slice(2)+'，后面有 '+uses.length+' 道练习会用到它。','pack-label'));
  for(const entry of cardsByLine.get(q.sourceLine)||[]){
    if(seen.has(entry)||!subject&&(!!entry.entrance!==before||!inCardSection(entry,q.section)))continue;
    const {ids,title,purpose,route,any,lines,gates,entrance}=entry;
    const owned=ids.length?ids.every(canUseTool):!tollDue(entrance),passed=passedLines();
    // Passing the exercise can be the very event that makes a purchase
    // possible. Keep that offer even when its exercise row is filtered out.
    if(filtered&&(route||entrance||owned||gates.every(g=>missingRequirement(g,passed))))continue;
    seen.add(entry);
    const eligible=route&&lines.some(n=>passed.has(n))&&(any||meetsProof(route,passed,recorded));
    const state=owned?'已解锁':eligible?'可领取':purchaseState(gates,passed);
    const refs=theoremCards.filter(c=>ids.includes(c.unlock));
    const id=ids.find(t=>!canUseTool(t))||ids[0];
    const open=!owned&&entrance?()=>openUnlocks({gate:entrance.id}):
      !owned&&(gates.length||eligible||lines.length>1)?()=>openUnlocks({tool:id}):
      refs.length?()=>openTools('',refs.map(c=>c.id)):null;
    const card=unlockCard(title,state,open,proofConditions(entry,subject,lists),unlockContents(ids,null,entrance));
    card.append(make('small',purpose,'unlock-purpose'));
    notes.push(card);
  }
  // Parallel chapters share a receipt. Link to it where the reader can
  // enter without having visited the page with the full introduction.
  if(before)for(const gate of tollsFor(q)){
    const entry=cardForTool.get(gate.grants[0]);
    if(entry?.entrance!==gate||seen.has(entry)||!tollDue(gate))continue;
    seen.add(entry);
    const link=button(entry.title,()=>openUnlocks({gate:gate.id}),'pack-source route-link');
    notes.push(append(make('small',null,'pack-label'),'本题需要「',link,'」 · '+mass(gate.cost,3)));
  }
  if(!filtered)for(const card of reasoningNotes){
    if(card.line===q.sourceLine&&(subject||!!card.before===before))notes.push(reasoningPreview(card));
  }
  return notes;
}
function purchaseState(gates,passed){
  let gap=Infinity;
  for(const gate of gates){
    if(missingRequirement(gate,passed))continue;
    if(!tollDue(gate))return '可领取';
    gap=Math.min(gap,paymentGap(engineStatus,quoted(gate).cost,gate));
  }
  return gap===Infinity?'未解锁':gap>0?'还差 '+mass(gap):'可购买';
}
function packProof(pack,passed){
  if(pack.route&&meetsProof(pack.route,passed,recorded))return pack.lines.find(n=>passed.has(n));
}
function packState(pack){
  if(packOwned(pack))return '已解锁';
  const passed=passedLines();
  if(packProof(pack,passed))return '可领取';
  return purchaseState([pack.fee||pack.shortcut],passed);
}
function packLabel(pack){return withStatus(pack.title,packState(pack))}
function goToPackQuestion(q){
  if(isOpen(library.sectionMap.get(q.section))&&hasPassed(q))onlyMissing=false;
  chooseFromIndex(q);
}
function openPacks(id,justEarned=false){
  renderPacks(id,justEarned);
  showSheet('pack-sheet');
}
function renderPacks(id,justEarned){
  const host=clear('pack-content');
  if(extra.enabled())host.append(button('查看四个数系的运算律与化简',()=>extra.open('N')));
  const packs=id?theoremPacks.filter(pack=>pack.id===id):theoremPacks;
  host.append(make('p','取得定理包后，在推理层的规则库搜索规则名，就能在证明里引用它。'));
  for(const pack of packs){
    const card=make('details',null,'ref-card pack-card');
    card.open=!!id;card.dataset.pack=pack.id;
    const fee=pack.fee,eligible=packProof(pack,passedLines());
    const summary=make('summary',packLabel(pack));
    append(card,summary,unlockContents([],pack),packConditions(pack));
    if(packOwned(pack))card.append(make('small','可在推理层的规则库中查找包内规则。','pack-condition'));
    else if(!fee&&eligible)card.append(collectProofButton(eligible));
    else if(fee||pack.shortcut){
      const gate=fee||pack.shortcut;
      appendTollActions(card,quoted(gate),passedLines(),!!id);
    }
    append(card,make('p',pack.purpose),make('pre',pack.example,'example'));
    const contents=make('details',null,'pack-rules');
    contents.append(make('summary','包内规则 · '+pack.rules.length));
    for(const rule of pack.rules){
      const needs=pack.requires?.[rule];
      const token=make('code',rule);
      if(needs){
        const source=toolLink(needs);
        source.append(' '+needs);
        token.append(canUseTool(needs)?'（已取得':'（需先取得',source,'）');
      }
      contents.append(token);
    }
    append(card,contents);host.append(card);
  }
  if(id)host.append(button('看全部定理包',()=>openPacks(),'anchor-btn'));
  if(justEarned){
    host.prepend(make('p',packLabel(packs[0]),'earned-pack'));
    for(const card of recentTools)host.append(button(card.name+' · 查看用例',()=>openTools('',[card.id]),'route-link'));
  }
}
function quoted(gate){
  return gate.shortcut?{...gate,cost:engineStatus.shortcutPrices?.[gate.id]??gate.cost}:gate;
}
function tollDue(toll){
  if(toll&&!toll.lines.length&&toll.grants.length&&toll.grants.every(canUseTool))return false;
  return !!toll&&engineStatus.mode!=='creative'&&!engineStatus.paidTolls?.includes(toll.id)&&!engineStatus.waivedTolls?.includes(toll.id);
}
const hintTollsFor=q=>tolls.filter(gate=>gate.hintFor?.includes(q.sourceLine));
function hintPricing(q){
  const levels=q.option?q.hints.map(h=>({cost:h.price,title:'解题提示',text:h.text})):hintStepsFor(q);
  const gates=hintTollsFor(q);
  const owned=q.option?engineStatus.optional.hints:engineStatus.hintLevels;
  const read=creative?levels.length:owned?.[q.id]||0;
  const levelCost=entries=>entries.reduce((sum,entry)=>sum+entry.cost,0);
  return {levels,gates,read,total:levelCost(levels),remaining:levelCost(levels.slice(read))+levelCost(gates.filter(tollDue))};
}
const sharedRewards=q=>directRewardsFor(q).filter(c=>c.lines.length>1);
const hasSharedReward=q=>sharedRewards(q).length>0;
function sharedText(coin){
  const titles=coin.lines.map(n=>'「'+qTitle(byLine.get(n))+'」');
  const choice=titles.length===2?titles.join('或'):titles.join('、')+'中的任意一题';
  return rewardAmount([coin])+'。通过'+choice+'即可领取，限领一次。';
}
function sharedRewardNotes(q){
  return sharedRewards(q).map(coin=>{
    const details=make('details',null,'income-options');
    const label='共享奖励：'+rewardAmount([coin]);
    details.append(make('summary',label,'reward-summary'),make('small','通过其中任意一题即可领取，限领一次。'));
    for(const n of coin.lines)details.append(proofLink(n,q));
    return details;
  });
}
// Group amounts by eligibility, never by the exercise that happened
// to claim the receipt. A shared reward can have several independent parts.
function rewardAmount(items){
  const total=items.reduce((sum,c)=>sum+c.amount,0);
  if(!total)return '';
  if(creative)return mass(total);
  const paid=items.reduce((sum,c)=>sum+(engineStatus.claimedRewards?.includes(c.id)?c.amount:0),0);
  return withStatus(mass(total),!paid?'未领':paid<total?'已领 '+mass(paid):'已领');
}
const individualCoins=q=>directRewardsFor(q).filter(c=>c.lines.length===1);
function proofRewardLabel(q){
  if(!q.option)return rewardAmount(individualCoins(q));
  if(!q.reward)return '';
  return creative?mass(q.reward):withStatus(mass(q.reward),hasPassed(q)?'已领':'未领');
}
// Only add individual awards. Shared or joint awards can span sections.
function sectionRewards(qs){
  let total=0,unpaid=0;
  for(const q of qs){
    if(q.option){
      total+=q.reward;
      if(!hasPassed(q))unpaid+=q.reward;
    }else for(const coin of individualCoins(q)){
      total+=coin.amount;
      if(!engineStatus.claimedRewards?.includes(coin.id))unpaid+=coin.amount;
    }
  }
  if(!total)return '';
  const amount=mass(Math.round(total*10)/10);
  if(creative)return '本节单题奖励共 '+amount;
  return '本节单题奖励共 '+amount+(unpaid?'，未领 '+mass(Math.round(unpaid*10)/10):'，已领完');
}
const rewardGroupsFor=q=>nativeRewardGroups.filter(g=>g.lines.includes(q.sourceLine));
function rewardSummary(q,groups=rewardGroupsFor(q)){
  const parts=[];
  const individual=proofRewardLabel(q),shared=rewardAmount(sharedRewards(q)),joint=rewardAmount(groups);
  if(individual)parts.push('奖励：'+individual);
  if(shared)parts.push('共享奖励：'+shared);
  if(joint)parts.push('合证奖励：'+joint);
  return parts.join('，');
}
function groupRewardLabel(group,showProgress=false){
  const label='合证奖励：'+rewardAmount([group]);
  if(!showProgress||engineStatus.claimedRewards?.includes(group.id))return label;
  if(recorded(group.legacyFlag))return label+' · 已满足条件（存档）';
  const unit=group.requirements.every(p=>p.lines.length===1)?' 题':' 组';
  return label+' · 已完成 '+groupProgress(group).length+' / '+group.requirements.length+unit;
}
function tollLabel(toll){
  if(engineStatus.paidTolls?.includes(toll.id))return '已解锁';
  if(engineStatus.mode==='creative')return '创造模式可进入';
  if(engineStatus.waivedTolls?.includes(toll.id))return '沿用已有进度';
  if(!tollDue(toll))return '已解锁';
  return '一次支付 '+mass(quoted(toll).cost);
}
const relatedLines=gate=>[...gate.lines,...(gate.requirements?.flatMap(p=>p.lines)||[]),...(gate.near||[]),...(gate.after||[]),...(gate.afterAny||[]),...(gate.approaches?.flat()||[]),...(gate.hintFor||[])];
const ownsTool=id=>engineStatus.mode==='creative'||engineStatus.tools?.includes(id);
const canUseTool=id=>hasProofTool(id,ownsTool);
const entranceFor=gate=>regularTolls.find(t=>t.sourceLine===gate.insteadToll);
// account() normalizes native hashes, paid receipts and waivers to toll IDs.
const ownsEntry=id=>canUseTool(id)||engineStatus.paidTolls?.includes(id)||engineStatus.waivedTolls?.includes(id);
const recorded=flag=>!!flag&&engineStatus.tools?.includes(flag.id);
function groupProgress(group){
  const passed=passedLines();
  return group.requirements.filter(part=>recorded(group.legacyFlag)||recorded(part.legacyFlag)||part.lines.some(n=>passed.has(n)));
}

function incomeOptions(shortfall,sectionId,exclude=[]){
  if(!(shortfall>0))return null;
  const chapter=library.sectionMap.get(sectionId)?.chapter;
  const choices=[];
  const bonuses=new Map();
  for(const group of nativeRewardGroups){
    if(engineStatus.claimedRewards?.includes(group.id))continue;
    const done=groupProgress(group);
    for(const line of group.lines){
      if(group.requirements.every(part=>part.lines.includes(line)||done.includes(part)))bonuses.set(line,(bonuses.get(line)||0)+group.amount);
    }
  }
  for(const q of library.byId.values()){
    const section=library.sectionMap.get(q.section);
    const amount=q.option?(!hasPassed(q)&&extra.ready(q)?q.reward:0):
      (rewardFor(q,engineStatus.claimedRewards)?.amount||0)+(bonuses.get(q.sourceLine)||0);
    if(!amount||exclude.includes(q.sourceLine)||q.challenge||q.section.includes('experiment')||!isOpen(section)||tollsFor(q).some(tollDue)||(!q.option&&!requiredProofTools(q).every(canUseTool))||
      !hasPassed(q)&&!(library.namedInputs.get(q.id)||[]).every(hasPassed))continue;
    choices.push({q,amount,sameChapter:section.chapter===chapter});
  }
  choices.sort((a,b)=>Number(hasPassed(b.q))-Number(hasPassed(a.q))||compareFunding(a,b,shortfall));
  if(!choices.length)return null;
  const details=make('details',null,'income-options');details.append(make('summary','可赚推理素的练习'));
  for(const {q} of choices.slice(0,3))details.append(questionRow(q,()=>chooseFromIndex(q)));
  return details;
}
// Receipt names are for saved data. Only names students can actually use
// as commands appear alongside the reference title.
const toolTitles={
  hyp:'引入假设',sysrule:'系统函数的化简规则',copygateD:'自动抄写推理目标',
  ttsimplFn:'函数箭头简写',ttsimplEq:'等式简写',
  type:'类型层', 'ifft-EU':'唯一存在量词内的替换',macro:'录制推理宏',
  'dE!':'唯一存在量词',
  'italic-item':'用斜体区分项与公式','omit-fn':'折叠系统函数'
};
function toolName(id){
  const pack=packById.get(id);
  if(pack)return pack.title;
  if(id==='1st')return pricesFor(id)[0].title;
  if(id==='dE!')return toolTitles[id];
  const card=theoremCards.find(c=>c.unlock===id);
  if(metatheorems.includes(card))return card.name+'（m'+card.id+'）';
  const entry=cardForTool.get(id);
  if(entry?.ids.length===1)return entry.title;
  if(individualTitle(id))return individualTitle(id);
  if(card)return card.name;
  return toolTitles[id]||pricesFor(id)[0]?.title||'前置工具';
}
function packKeywords(tool){const pack=packById.get(tool);return pack?packTerms(pack):[]}
function proofLink(line,subject){
  const q=byLine.get(line);
  const link=q===subject?make('div',null,'proof-link current-proof'):button('',()=>goToPackQuestion(q),'route-link proof-link');
  link.append(make('span',qTitle(q)),make('span',' · '+statusLabels[proofStatus(q)],'proof-state'));
  return link;
}
function passedLines(){return new Set((engineStatus.passed||[]).map(id=>library.byId.get(id)?.sourceLine))}
function missingRequirement(gate,passed){
  const paid=!tollDue(gate);
  // With L already open only K and the four exercises beyond K remain.
  if(paid&&(!gate.approaches||canUseTool('mcpt')))return '';
  if(!hasGateTool(gate,ownsTool))return '先取得「'+toolName(gate.requires)+'」。';
  if(gateReady(gate,passed,ownsEntry))return '';
  const {ready,pending}=gateProgress(gate,passed,ownsEntry);
  if(gate.approaches){
    if(!ready)return '请先完成逆否与分类讨论中剩下的 '+pending.length+' 道练习。';
    return paid?'':'请选一条路线，完成这条路上的全部练习。';
  }
  const title=n=>'「'+qTitle(byLine.get(n))+'」';
  const done=gate.requirements&&groupProgress(gate);
  const missing=gate.requirements?.filter(part=>!done.includes(part));
  if(missing?.length)return '请先通过'+missing.map(p=>p.lines.map(title).join('或')).join('，并通过')+'。';
  const paths=[];
  if(gate.instead)paths.push('取得'+toolName(gate.instead));
  if(gate.insteadToll)paths.push('开通「'+entranceFor(gate).title+'」');
  if(pending.length)paths.push('通过'+pending.map(title).join('、'));
  for(const line of gate.afterAny||[])paths.push('通过'+title(line));
  return '先'+paths.join('，或')+'。';
}
function configureRoutes(scope,mode){
  routeMode=mode;routeScope=scope;
  $('route-chapter').value=scope?.section?library.sectionMap.get(scope.section).chapter:'';
  $('route-chapter-label').hidden=mode==='all';
  $('route-kind-label').hidden=mode!=='constructions';$('route-kind').value='';
  for(const tab of $('route-tabs').querySelectorAll('button'))tab.setAttribute('aria-pressed',String(tab.dataset.mode===mode));
}
function openUnlocks(scope=null,mode='all'){
  $('search').value='';configureRoutes(scope,mode);searchBook('routes');
}
async function purchaseRoute(gate){
  await busy(async()=>{
    const balance=engineStatus.amount;
    engineStatus=await rpc('purchase',{gateId:gate.id});
    const received=engineStatus.newTools||[];
    engineDirty=true;const stored=await queueSave(true);renderPage(true);renderTarget();refreshRoutes();
    if(!stored)throw Error('这次购买已在工作台生效，本地保存失败。请在关闭前导出存档。');
    if(gate.hint){
      const pane=$(activeSheet==='hint-sheet'?'hint-pane':'unlock-routes');
      const card=pane.querySelector('[data-gate="'+gate.sourceLine+'"]');
      if(card)card.open=true;
    }
    const paid=balance-engineStatus.amount;
    const summary=paid?'已支付 '+mass(paid)+'，已开通「'+gateTitle(gate)+'」。':'已开通「'+gateTitle(gate)+'」。';
    toast(summary);
    const packId=gate.grants.find(id=>packById.has(id));
    const shown=received.length&&introduce(received,engineStatus);
    if(!shown&&activeSheet==='pack-sheet'&&packId)openPacks(packId);
  });
}
function showToll(host,gate,passed,expanded,alternative=false){
  const pack=theoremPacks.find(p=>p.fee===gate||p.shortcut===gate);
  const owned=gate.approaches?canUseTool('mcpt'):gate.grants.length&&gate.grants.every(canUseTool),open=!tollDue(gate)||owned;
  gate=quoted(gate);
  const embedded=host.classList?.contains('unlock-route');
  const card=make('details',null,embedded?'purchase-route':'ref-card unlock-route');card.open=expanded;
  card.dataset.gate=gate.shortcut?gate.id:String(gate.sourceLine);
  const price=mass(gate.cost,3);
  const title=alternative?'直接购买':gateTitle(gate);
  card.append(make('summary',title+' · '+(alternative?'':gate.hint?'仅提示 · ':gate.shortcut?'直接取得 · ':'')+
    (open?(owned?'已解锁':gate.approaches&&engineStatus.paidTolls?.includes(gate.id)?'已付费':tollLabel(gate)):price)));
  const tools=visibleTools(gate.grants);
  if(!embedded)append(card,unlockContents(tools,pack,!gate.hint&&gate.lines.length?gate:null),pack?packConditions(pack):null);
  if(gate.description)card.append(make('p',gate.description));
  if(!pack){
    const rows=purchaseConditions(gate,{showPrice:false});
    if(rows.length)card.append(conditionBlock(...rows));
  }
  if(gate.shortcut&&!open&&gate.cost<gate.nativeCost)card.append(make('p','原价 '+mass(gate.nativeCost)+'，已抵扣 '+mass(gate.nativeCost-gate.cost)+'，只需补差价。'));
  if(!open&&tools.some(t=>sourcesFor(t).some(r=>r.rewardGroup)))card.append(make('small','购买只解锁工具。满足全部证明条件后仍能领取合证奖励。'));
  if(!creative&&gate.bypass)append(card,make('small','也可通过下题免付入口费'),proofLink(gate.bypass));
  if(gate.hint&&open)for(const paragraph of gate.hint.split('\n\n'))card.append(make('p',paragraph,'detail'));
  if(!owned)appendTollActions(card,gate,passed,expanded);
  host.append(card);
}
function appendTollActions(card,gate,passed,expanded){
  const open=!tollDue(gate);
  if(!open||gate.grants.some(tool=>!ownsTool(tool))){
    const required=missingRequirement(gate,passed);
    const shortage=open?0:paymentGap(engineStatus,gate.cost,gate);
    if(shortage&&!required){
      card.append(make('p',shortageText(gate,shortage),'economy-note'));
      const offerExercises=()=>{
        if(!card.open)return;
        card.removeEventListener('toggle',offerExercises);
        append(card,incomeOptions(shortage,byLine.get(relatedLines(gate)[0])?.section,gate.hintFor));
      };
      if(expanded)offerExercises();else card.addEventListener('toggle',offerExercises);
    }
    const purchase=button(open?'取得已解锁内容':'支付 '+mass(gate.cost,3)+' 开通',()=>purchaseRoute(gate),'primary');
    if(required)purchase.title=required;
    purchase.disabled=!!required||shortage;card.append(purchase);
  }
}
function shortageText(gate,gap){
  const keep=engineStatus.optional.reserveAfter[gate.id]??engineStatus.optional.reserve;
  return (keep?'为其他入口留出 '+mass(keep)+' 后，':'')+'还差 '+mass(gap)+'。';
}
function renderConstructionIndex(host,query){
  const filter=$('route-chapter').value;
  const includeSection=query?null:routeScope?.section;
  const matches=(...words)=>!query||words.flat().join(' ').toLowerCase().includes(query);
  const grouped=new Map();
  function add(lines,draw){
    const locations=[...new Set(lines.map(n=>byLine.get(n).section))];
    const section=locations.find(id=>(!includeSection||includeSection===id)&&(!filter||library.sectionMap.get(id).chapter===filter));
    if(!section)return;
    if(!grouped.has(section))grouped.set(section,[]);
    grouped.get(section).push(draw);
  }
  const selectedKind=$('route-kind').value;
  for(const entry of constructions){
    const lines=sourceLines(entry),kind=constructionKinds[entry.kind];
    if(selectedKind==='named'&&!namesAfterProof(entry))continue;
    if(selectedKind&&selectedKind!=='named'&&selectedKind!==entry.kind)continue;
    if(!query&&routeScope?.line&&!lines.includes(routeScope.line))continue;
    if(!matches(entry.symbol,kind,entry.reason,entry.tools,lines.map(n=>qTitle(byLine.get(n)))))continue;
    add(lines,host=>{
      const card=make('details',null,'ref-card unlock-route');card.dataset.construction=String(entry.line);
      card.open=!!query||!!routeScope?.line;
      append(card,make('summary',entry.symbol+' · '+kind),make('p',entry.reason),...lines.map(proofLink));
      const linked=new Set();
      for(const id of entry.tools){
        if(!pricesFor(id).length&&!sourcesFor(id).some(r=>r.requirements))continue;
        const title=cardForTool.get(id)?.title||toolName(id);
        if(linked.has(title))continue;
        linked.add(title);
        card.append(button('查看「'+title+'」的取得条件',()=>openUnlocks({tool:id}),'route-link'));
      }
      host.append(card);
    });
  }
  if(extra.enabled())for(const card of symmetryCards){
    const line=courseAnchor(card).sourceLine,kind=card.grant.key==='inverse'?'unique':card.grant.after?'lemma':'definition';
    if(selectedKind&&selectedKind!==kind&&!(selectedKind==='named'&&kind==='unique'))continue;
    if(!query&&routeScope?.line&&routeScope.line!==line)continue;
    if(courseMatches(card,query))add([line],host=>host.append(courseReference(card,query,{expanded:!!query||!!routeScope?.line})));
  }
  if(includeSection||routeScope?.line)host.append(button('查看全书',()=>openUnlocks(null,routeMode),'anchor-btn'));
  for(const section of library.routeSections){
    const rows=grouped.get(section.id);if(!rows)continue;
    const chapter=library.chapters.find(ch=>ch.id===section.chapter);
    host.append(make('h3',chapter.label+' · '+section.title,'route-section'));
    for(const draw of rows)draw(host);
  }
  if(!grouped.size)host.append(make('p','这一范围里没有匹配的条目。'));
}
function collectProofButton(line){
  return button('从已通过的练习取得',()=>busy(async()=>{
    engineStatus=await rpc('collectProofUnlock',{id:byLine.get(line).id});
    engineDirty=true;queueSave();refreshRoutes();renderTarget();renderPage(true);
    const added=engineStatus.newTools||[];
    const shown=added.length&&introduce(added,engineStatus);
    if(!shown&&activeSheet==='pack-sheet')openPacks(packsFor(byLine.get(line))[0]?.id);
  }),'primary');
}
function refreshRoutes(){
  if(activeSheet!=='search-dialog')return;
  if(searchScope==='all')searchBook(searchScope);else renderUnlocks();
}
function renderUnlocks(limit=Infinity){
  const host=clear('unlock-routes'),passed=passedLines(),query=$('search').value.trim().toLowerCase();
  if(routeMode!=='all'){renderConstructionIndex(host,query);return}
  const scope=query?null:routeScope;
  if(scope)host.append(button('查看全部解锁路线',()=>openUnlocks(),'anchor-btn'));
  // A direct tool lookup should show its alternatives together. A broad
  // keyword search keeps the other results folded for browsing.
  const focusTool=scope?.tool&&hasChoices(scope.tool)?scope.tool:(query&&searchScope==='routes'&&visibleTools(proofSources.flatMap(r=>r.tools))
    .find(id=>!packById.has(id)&&[id,toolName(id),toolName(id).split('（')[0],cardForTool.get(id)?.title||''].some(name=>name.toLowerCase()===query)&&hasChoices(id)));
  const others=document.createDocumentFragment();
  const destination=ids=>focusTool&&!ids.includes(focusTool)?others:host;
  if(focusTool){
    const shared=cardForTool.get(focusTool);
    const title=shared?.ids.length>1?shared.title:toolName(focusTool);
    const routes=sourcesFor(focusTool);
    const either=routes.length>1&&routes.every(r=>r.lines.length===1)&&!pricesFor(focusTool).length;
    const intro=either?title:
      multipleSources(focusTool)?'解锁「'+title+'」时，以下方式任选一种。':'「'+title+'」的解锁条件';
    host.append(make('p',canUseTool(focusTool)?withStatus(title,'已解锁'):intro,'progress-intro'));
  }
  let count=!scope&&query?searchCourse(host,query,limit,'routes',true):0;
  const match=(title,tools,lines)=>!query||[title,...tools,...tools.map(toolName),...tools.map(id=>cardForTool.get(id)?.title),...tools.flatMap(packKeywords),...unlockItems(tools),...lines.map(line=>qTitle(byLine.get(line)))].join(' ').toLowerCase().includes(query);
  if(!scope?.gate)for(const pack of theoremPacks){
    if(scope&&(scope.tool&&pack.id!==scope.tool||scope.line&&!packLocations(pack).includes(scope.line)))continue;
    if(!match(pack.title,[pack.id],packLocations(pack)))continue;
    if(++count>limit)continue;
    const card=make('details',null,'ref-card unlock-route');card.open=!!scope;
    const summary=make('summary',packLabel(pack));
    append(card,summary,unlockContents([],pack),packConditions(pack),button('查看定理包与取得方式 ›',()=>openPacks(pack.id),'route-link'));
    destination([pack.id]).append(card);
  }
  const shownOffers=new Set();
  for(const {ids:tools,lines,route,any,title,purpose,gates} of proofCards){
    if(scope&&(scope.gate||scope.tool&&!tools.includes(scope.tool)||scope.line&&!lines.includes(scope.line)))continue;
    if(!match(title,tools,lines))continue;
    if(++count>limit)continue;
    const card=make('details',null,'ref-card unlock-route');card.open=!!scope||tools.includes(focusTool);
    const eligible=(any||meetsProof(route,passed,recorded))&&lines.find(n=>passed.has(n));
    const label=tools.every(canUseTool)?'已解锁':eligible?'可领取':'凭证明解锁';
    const single=tools.includes(focusTool);
    append(card,make('summary',single?label:withStatus(title,label)),unlockContents(tools),
      !creative&&route.rewardGroup?make('p',groupRewardLabel(route.rewardGroup),'reward-summary'):null,
      conditionBlock(...proofRows(route,lines,any,title,null,null,false)));
    if(tools.length>1)card.append(make('p',purpose));
    else for(const entry of constructionsByLine.get(route.lines[0])||[]){
      if(entry.tools.includes(tools[0]))card.append(make('p',entry.reason));
    }
    if(!tools.every(canUseTool)&&eligible){
      card.append(collectProofButton(eligible));
    }
    // Keep the proof and any purchase of exactly the same tools together.
    // A standalone offer (including a direct link to a fee) keeps its actions.
    for(const gate of gates){
      const grants=visibleTools(gate.grants);
      if(grants.length!==tools.length||!grants.every(id=>tools.includes(id)))continue;
      showToll(card,gate,passed,card.open,true);
      shownOffers.add(gate.id);
    }
    destination(tools).append(card);
  }
  for(const gate of tolls){
    if(shownOffers.has(gate.id))continue;
    if(!scope?.gate&&gate.grants.some(id=>packById.has(id)))continue;
    if(scope&&(scope.gate&&gate.id!==scope.gate||scope.line&&!relatedLines(gate).includes(scope.line)||scope.tool&&!gate.grants.includes(scope.tool)))continue;
    if(!match(gate.title,gate.grants,relatedLines(gate)))continue;
    const alternative=gate.grants.includes(focusTool)&&sourcesFor(focusTool).length>0;
    if(++count<=limit)showToll(destination(gate.grants),gate,passed,!!scope||alternative,alternative);
  }
  for(const [id,uses] of library.usesOfDefinition){
    const q=library.byId.get(id),name=q.name.slice(2);
    if(scope&&(scope.gate||scope.tool&&scope.tool!==name||scope.line&&scope.line!==q.sourceLine))continue;
    if(!match(name,[],[q.sourceLine]))continue;
    if(++count>limit)continue;
    const card=make('details',null,'ref-card unlock-route');card.open=!!scope;
    append(card,make('summary',name+' · 自己构造的定义'),creative?proofLink(q.sourceLine):conditionBlock(proofLink(q.sourceLine)),
      make('p','在类型层保存的定义会随存档保留。下面的题面会直接引用 '+name+'。'),
      ...uses.map(other=>proofLink(other.sourceLine)));
    destination([]).append(card);
  }
  for(const card of reasoningNotes){
    if(scope&&(scope.gate||scope.tool||scope.line!==card.line))continue;
    if(query&&![card.name,card.commands,card.purpose,...card.aliases,'推理辅助命令','局部推导'].join(' ').toLowerCase().includes(query))continue;
    if(++count>limit)continue;
    const entry=make('details',null,'ref-card unlock-route');
    entry.open=!!scope||!!query;
    append(entry,make('summary',withStatus(card.name+' · '+card.commands,reasoningLabel(card))),
      reasoningConditions(card),reasoningPlace(card),button('查看用例',()=>openTools(card.name,[],'rules'),'route-link'));
    host.append(entry);
  }
  if(!scope)count+=searchCourse(host,query,limit-count,'routes');
  if(!scope&&searchScope==='routes')count+=extra.search(host,query,limit-count,'routes');
  if(others.childElementCount)host.append(make('h3','其他匹配结果','route-section'),others);
  if(!count)host.append(make('p','没有找到匹配的解锁路线。'));
  return count;
}
function updateWallet(){
  if(!Number.isFinite(engineStatus.amount))return;
  const value=creative?'创造模式 · 推理素 ∞':'推理素 '+mass(engineStatus.amount);
  if($('wallet').textContent!==value)$('wallet').textContent=value;
  for(const note of $('page').querySelectorAll('.pack-offer')){
    note.querySelector('.pack-status').textContent=packState(packById.get(note.dataset.pack));
  }
}
function achievementNotice(previous,status){
  if(status.mode==='creative')return '';
  const known=new Set(previous.achievements||[]);
  const fresh=(status.achievements||[]).filter(name=>!known.has(name));
  if(!fresh.length)return '';
  const names=fresh.slice(0,2).map(name=>'「'+name+'」').join('、');
  return '获得成就'+names+(fresh.length>2?'等 '+fresh.length+' 项':'')+'。';
}
function sectionEntrances(section){
  // Several sections may share the same entrance. A section that needs
  // proofs from two lessons must show both requirements in either lesson.
  const entrances=new Map();
  for(const target of library.routeSections){
    const ids=library.prerequisites.get(target.id)||[];
    const questions=ids.map(id=>library.byId.get(id));
    if(!questions.some(q=>q.section===section.id||
      library.alternatives.get(q.sourceLine)?.lines?.some(n=>byLine.get(n).section===section.id)))continue;
    const key=JSON.stringify(ids);
    if(!entrances.has(key))entrances.set(key,{questions,targets:[]});
    entrances.get(key).targets.push(target);
  }
  if(!entrances.size)return [];
  const rows=[make('small','后续小节的进入条件')];
  for(const {questions,targets} of entrances.values()){
    const row=make('div',null,'entrance-row');
    const names=make('div',null,'entrance-destinations');
    for(const target of targets){
      if(names.childElementCount)names.append('、');
      const link=button(target.title,()=>readSection(target.id),'anchor-btn');
      link.dataset.section=target.id;
      names.append('「',link,'」');
    }
    row.append(names);
    if(questions.every(q=>!library.alternatives.has(q.sourceLine))){
      row.append(questionCondition(questions.map(q=>q.sourceLine)));
    }else{
      if(questions.length>1)row.append(make('small','以下各项都要满足'));
      for(const q of questions){
        const option=library.alternatives.get(q.sourceLine);
        const part=questionCondition([q.sourceLine,...(option?.lines||[])],{any:true});
        if(option?.tool)part.append('，或取得「',toolLink(option.tool),'」');
        if(questions.length>1&&library.entranceSatisfied(q.id,book,engineStatus.tools))part.append(' · 已满足');
        row.append(part);
      }
    }
    rows.push(row);
  }
  return rows;
}
function showIllustration(section,example){
  focusDesk(false);mobilePane(false);
  if(activeSheet)closeSheet(false);
  if(onlyMissing||sec()?.id!==section){
    onlyMissing=false;
    readSection(section);
  }
  const selector=example?'[data-illustration="'+example.id+'"]':'figure.visual';
  const view=$('page').querySelector(selector);
  if(!view)return;
  view.tabIndex=-1;
  view.scrollIntoView({block:'start'});
  view.focus({preventScroll:true});
}
function renderPage(preserve=false){
  const s=sec();if(!s)return;
  const scroll=$('book').scrollTop,page=clear('page'),ch=readingChapters().find(c=>c.id===s.chapter);
  const siblings=chapterSections(ch),number=siblings.indexOf(s)+1;
  $('crumb').textContent=ch.label+' · '+ch.title;
  const disclosure=(element,key)=>{
    const id=s.id+'/'+key;element.open=!!book.disclosures[id];
    element.ontoggle=()=>{if(element.isConnected&&element.open!==!!book.disclosures[id]){book.disclosures[id]=element.open;queueSave()}};
  };
  append(page,make('div',ch.label+'  /  第 '+number+' 节','folio'),make('h1',s.title),make('p',s.lead,'lead'));
  const groups=unitsFor(s),qs=groups.flatMap(g=>g.questions),summary=counts(qs);
  function jumpToExercises(missingOnly){
    onlyMissing=missingOnly;renderPage(true);
    ($('page').querySelector('.exercise-group > h3')||$('page').querySelector('.practice-head'))?.scrollIntoView({block:'start'});
  }
  const keys=qs.filter(q=>isKeyQuestion(q)&&!hasPassed(q)&&!replacedKey(q));
  const key=keys.find(readyToPractice)||keys[0];
  if(number===1){
    const [title,intro]=ch.intro??chapterIntros[ch.id];
    const opening=make('details',null,'toolbox reading');
    disclosure(opening,'chapter-intro');
    append(page,append(opening,make('summary','本章导读 · '+title),make('p',intro)));
  }
  const flow=lessonFlow(s,s.readings??courseReadings);
  function explainBefore(host,line){
    if(onlyMissing)return;
    for(const {kind,item} of flow.get(line)||[]){
      if(kind==='figure'){
        if(!readingFigures.has(item))readingFigures.set(item,figure(item));
        host.append(readingFigures.get(item));
      }else if(kind==='reading'){
        const details=readingDetails(item);
        disclosure(details,item.title);host.append(details);
      }else{
        host.append(conceptBlock(item));
        const card=symmetryCardByKey.get(item.rules);
        if(card&&extra.enabled()){
          host.append(courseNotice(card));
          shownUnlocks.add(card);
        }
      }
    }
  }
  function references(){
    const referenceNav=make('nav',null,'section-shortcuts');referenceNav.setAttribute('aria-label','本节查阅');
    const constructionCount=new Set(qs.flatMap(q=>constructionsByLine.get(q.sourceLine)||[])).size+courseCards(s).length;
    if(constructionCount)referenceNav.append(button('本节构造与记号 · '+constructionCount,()=>openUnlocks({section:s.id},'constructions'),'anchor-btn'));
    extra.sectionTools(referenceNav,s.id);
    if(referenceNav.childElementCount)page.append(referenceNav);
    if(s.tools?.length){
      const d=make('details',null,'toolbox');disclosure(d,'tools');d.append(make('summary','本节工具与用法 · '+s.tools.length));
      const list=make('ul');for(const t of s.tools){const li=make('li');append(li,make('strong',t.name+'　'),document.createTextNode(t.text||''));if(t.example)li.append(make('div',t.example,'example'));list.append(li)}
      append(page,append(d,list));
    }
    const related=s.related??{ 'first-sub':['first-scope'],'sets-ext':['first-sub','first-quant'],'sets-pairs':['sets-build','sets-int'],
      'sets-int':['sets-pairs','arith-rec'],'arith-prime':['arith-order','arith-ind'],'arith-signed':['sets-int','arith-rec'],
      'arith-experiment':['arith-ind'],'arith-fractions':['arith-signed','arith-prime'],
      'arith-cuts':['arith-fractions'],'arith-limits':['arith-cuts','arith-fractions'],
      'tt-winding':['tt-circle','tt-int','tt-levels'],'tt-interval':['tt-transport','tt-univalence'],
      'tt-higher':['tt-transport','tt-circle','tt-winding'],'tt-tree':['tt-list'],'tt-infinite':['tt-equivalence','sets-infinite'] }[s.id];
    if(related){
      const nav=make('nav',null,'related');nav.setAttribute('aria-label','相关小节');nav.append(make('small','关联阅读'));
      for(const id of related){
        const linked=readingSection(id);
        if(linked)nav.append(button(linked.title,()=>readSection(id),'anchor-btn'));
      }
      page.append(nav);
    }
  }
  const practice=make('div',null,'practice-head');
  const filter=button(onlyMissing?'显示全部':'只看未通过',()=>{
    onlyMissing=!onlyMissing;renderPage(true);
    document.querySelector('.practice-head button[aria-pressed]')?.focus({preventScroll:true});
  });
  filter.setAttribute('aria-pressed',String(onlyMissing));
  practice.setAttribute('aria-label','本节题目');
  append(practice,progressTally(summary),filter,button('跳到练习',()=>jumpToExercises(onlyMissing)));
  if(s.visual)practice.append(button('本节图解',()=>showIllustration(s.id)));
  for(const q of qs){
    const example=q.option&&pageIllustration(q.id);
    if(example?.id===q.id)practice.append(button(example.title,()=>showIllustration(s.id,example)));
  }
  if(key)practice.append(button('下一道关键题',()=>selectQuestion(key.id,true)));
  page.append(practice);
  const award=sectionRewards(qs);
  if(award)page.append(make('small',award,'section-awards'));
  const shownUnlocks=new Set(),shownPacks=new Set(),lists=new Map();
  function afterExercise(host,q,shown){
    for(const pack of packsFor(q)){
      if(!inCardSection(pack,s.id)||shownPacks.has(pack)||!shown&&packOwned(pack))continue;
      host.append(packPreview(pack,null,lists));
      shownPacks.add(pack);
    }
    append(host,...unlockNotes(q,shownUnlocks,null,lists),...extra.offerNotes(q,!shown));
  }
  for(const g of groups){
    if(onlyMissing&&g.questions.every(hasPassed)){
      for(const q of g.questions)afterExercise(page,q,false);
      continue;
    }
    const part=make('section',null,'exercise-group');part.id=g.id;part.tabIndex=-1;
    const heading=[make('h3',g.title),progressTally(counts(g.questions)),...g.intro.split('\n').map(text=>make('p',text))];
    // When a group opens with a question, let the reader see it before
    // introducing the notation, examples and figures that address it.
    if(g.introFirst)append(part,...heading);
    explainBefore(part,g.lines[0]);
    if(!g.introFirst)append(part,...heading);
    const list=make('div',null,'question-list');
    for(const q of g.questions){
      if(q.sourceLine!==g.lines[0])explainBefore(list,q.sourceLine);
      const shown=!onlyMissing||!hasPassed(q);
      if(shown){
        append(list,...unlockNotes(q,shownUnlocks,null,lists,true));
        if(q.claim&&!onlyMissing)list.append(make('pre',q.target,'example'));
        if(q.option&&!onlyMissing)extra.demos.append(list,q.id,'page');
        const purpose=purposeFor(q);
        const row=questionRow(q,()=>selectQuestion(q.id),
          purpose?make('small',purpose,'question-purpose'):null);
        list.append(row);
      }
      afterExercise(list,q,shown);
    }
    append(page,append(part,list));
  }
  explainBefore(page,0);
  references();
  if(onlyMissing&&!summary.pending)page.append(make('p','本节所有题目都已通过。'));
  const end=make('div',null,'page-end'),next=siblings[number];
  append(end,...sectionEntrances(s));
  const unfinished=qs.filter(q=>q.id!==book.question&&!hasPassed(q)&&readyToPractice(q));
  const missing=unfinished.find(q=>!q.challenge)||unfinished[0];
  if(missing)end.append(button(missing.challenge?'查看本节探索题':'继续本节未通过题',()=>selectQuestion(missing.id,true)));
  end.append(next?button('下一节　›',()=>readSection(next.id)):button('查看全书目录',()=>openIndex('toc')));page.append(end);
  if(preserve)$('book').scrollTop=scroll;
}
function hintsState(q){return book.hints[q.id]??={open:false,steps:[],details:[]}}
function toggleIndex(arr,n,on){if(on&&!arr.includes(n))arr.push(n);if(!on&&arr.includes(n))arr.splice(arr.indexOf(n),1)}
const hasFormalExample=q=>!q.option&&!q.challenge&&(q.kind==='p'||q.kind==='d');
function referenceStep(q,state){
  if(!hasFormalExample(q))return null;
  if(!examples){
    const wait=make('p','正在读取这道题的证明表…','progress-intro');
    wait.setAttribute('role','status');
    examplesRequest??=Promise.all([
      fetch('content/classic-walkthroughs.json'),
      import('../solutions/passages/hints.mjs')
    ]).then(async ([response,{hintSheets,hintReferences}])=>{
      if(!response.ok)throw Error('无法读取证明表');
      const raw=await response.json(),cache=new Map();
      examples=line=>{
        if(!cache.has(line)){
          const sheets=hintSheets(line,raw[line]||[]);
          cache.set(line,{sheets,...hintReferences(sheets)});
        }
        return cache.get(line);
      };
    }).catch(error=>{examplesRequest=null;throw error;});
    examplesRequest.then(()=>{
      if(wait.isConnected)wait.replaceWith(referenceStep(q,state)||'');
    },()=>{
      if(wait.isConnected)wait.replaceChildren('读取证明表失败。',button('重新读取',()=>wait.replaceWith(referenceStep(q,state))));
    });
    return wait;
  }
  const {sheets,titles,parts}=examples(q.sourceLine);
  if(!sheets?.length)return null;
  const d=make('details',null,'step');d.open=!!state.walkthrough;
  d.append(make('summary','逐步推演这道题'));
  const tools=sheets.flatMap(sheet=>sheet.tools||[]);
  const usedPacks=theoremPacks.filter(pack=>tools.some(group=>group.includes(pack.id))).map(pack=>pack.id);
  if(usedPacks.length){
    const note=make('div',null,'pack-preview');
    note.append(make('small','这份示范引用了下面的定理包。点包名可以查看对应的解锁练习。'));
    for(const id of usedPacks){
      const pack=theoremPacks.find(p=>p.id===id);
      note.append(button(packLabel(pack),()=>openPacks(pack.id),'pack-name'));
      if(!packOwned(pack))note.append(packConditions(pack));
    }
    d.append(note);
  }
  const prerequisites=[...new Set(sheets.flatMap(sheet=>sheet.requires||[]))];
  if(prerequisites.length){
    const note=make('div',null,'pack-preview');
    note.append(make('small','这份证明会调用下列练习里得到的引理。'));
    for(const line of prerequisites)note.append(proofLink(line));
    d.append(note);
  }
  const missing=tools.filter(group=>!group.some(id=>canUseTool(id)||usedPacks.includes(id)));
  if(missing.length){
    const note=make('div',null,'pack-preview');
    note.append(make('small','这份证法还用到了以下工具。点名称可以查到解锁它的练习。'));
    for(const group of missing){
      const row=make('div');
      group.forEach((id,i)=>{if(i)row.append(' 或 ');row.append(button(toolName(id),()=>openUnlocks({tool:id}),'pack-name'))});
      note.append(row);
    }
    d.append(note);
  }
  d.append(make('p',sheets.length===1?'从一张空表起步。每次输入一行，再和下方的结果对照。':'按下拉菜单的顺序逐表推演。换表时点表签旁的加号开一张空表。同一表内换到下一段说明时，保留已经写下的行。命令 m 会把引理记入规则库，下一张表可以直接用。'));
  let sheetIndex=Math.min(Math.max(0,state.demoSheet||0),sheets.length-1);
  const picker=make('select');picker.setAttribute('aria-label','选择示范中的引理或主证明');
  titles.forEach((title,i)=>{
    const o=make('option',(i+1)+'. '+title);o.value=String(i);picker.append(o);
  });
  picker.value=String(sheetIndex);
  const statement=make('p',null,'progress-intro');
  const history=[];
  const back=button('',()=>{
    const previous=history.pop();
    selectTable(previous.index,previous.step);
  },'pack-name');
  if(sheets.length>1)append(d,picker,back,statement);
  const explanation=make('p',null,'detail'),meaning=make('div',null,'progress-intro');
  d.append(explanation,meaning);
  const count=make('small'),command=make('pre',null,'example'),result=make('p'),actions=make('div',null,'target-actions');
  const previous=button('上一步',()=>show(step-1)),next=button('下一步',()=>{
    if(step<sheets[sheetIndex].commands.length-1)show(step+1);
    else {picker.value=String(sheetIndex+1);picker.onchange()}
  });
  const copy=button('复制这一步',async()=>{
    try{await navigator.clipboard.writeText(command.textContent);toast('已复制，可粘贴到推理台的输入栏。')}
    catch{const range=document.createRange();range.selectNodeContents(command);getSelection().removeAllRanges();getSelection().addRange(range);toast('已选中命令，可按 Ctrl+C 复制。')}
  });
  const fillStatus=make('p',null,'progress-intro');fillStatus.setAttribute('role','status');
  const canFill=()=>active&&!book.preview&&book.question===q.id&&book.layer==='fs'&&['p','d'].includes(q.kind);
  const fill=button('填入推理栏',()=>busy(async()=>{
    if(!canFill()||step<0)return;
    try{await rpc('fillProofLine',{id:q.id,text:command.textContent})}
    catch(error){fillStatus.hidden=false;fillStatus.textContent=error.message;return}
    engineDirty=true;queueSave();
    if(activeSheet==='hint-sheet'){closeSheet(false);mobilePane(true)}
    toast('已填入推理栏。核对后按回车或点「执行」。');
  }));
  append(actions,previous,next,copy,fill);append(d,count,command,result,actions,fillStatus);
  let step=state.demoStep??-1;
  function selectTable(index,position){
    picker.value=String(index);sheetIndex=state.demoSheet=index;
    show(position);picker.focus();
  }
  picker.onchange=()=>{history.length=0;selectTable(Number(picker.value),-1)};
  function citation(index,text){
    if(index===sheetIndex)return text;
    const ref=button(text,()=>{
      history.push({index:sheetIndex,step});
      selectTable(index,-1);
    },'pack-name');
    ref.title='查看表 '+(index+1)+'「'+titles[index]+'」';
    return ref;
  }
  function explain(element,text){
    element.replaceChildren(...parts(text).map(part=>typeof part==='string'?part:
      citation(part.index,'「'+part.title+'」')));
    element.hidden=!element.textContent;
  }
  function show(index){
    const sheet=sheets[sheetIndex],{commands,results}=sheet;
    picker.title=titles[sheetIndex];
    back.hidden=!history.length;
    if(history.length)back.textContent='返回表 '+(history.at(-1).index+1);
    statement.hidden=!sheet.statement;
    statement.textContent=sheet.statement?'本表要证　'+sheet.statement:'';
    step=Math.max(-1,Math.min(commands.length-1,index));state.demoStep=step;
    const stage=sheet.groups?.findLast(g=>g.start<=Math.max(0,step));
    explain(explanation,stage?stage.title+'。'+stage.why:sheet.why||classicLemmaReading(sheet.statement)?.[1]||'');
    const note=sheet.rowNotes?.[step];
    explain(meaning,note?.text||'');
    if(note?.source)meaning.append('（',citation(note.source.index,'见表 '+(note.source.index+1)),'）');
    if(note?.supply!=null)meaning.append('　由',citation(note.supply,'表 '+(note.supply+1)),' 的 p'+step+' 提供。');
    previous.disabled=step<0;copy.disabled=step<0;
    fill.disabled=step<0||!canFill();
    fillStatus.hidden=step<0||canFill();
    fillStatus.textContent=canFill()?'':'进入本题的推理工作台后，就可以把这一步填入输入栏。';
    const last=step===commands.length-1;
    next.disabled=last&&sheetIndex===sheets.length-1;
    next.textContent=last&&sheetIndex<sheets.length-1?'去下一张表':step<0?'看第一步':'下一步';
    count.textContent=step<0?'共 '+commands.length+' 步':'第 '+(step+1)+' / '+commands.length+' 步';
    command.hidden=result.hidden=step<0;
    command.textContent=step<0?'':commands[step];result.textContent=step<0?'':results[step];
    if(d.isConnected)queueSave();
  }
  d.ontoggle=()=>{if(d.isConnected&&!!state.walkthrough!==d.open){state.walkthrough=d.open;queueSave()}};
  show(step);return d;
}
function hintAccess(q){
  if(q.option)return creative||(q.hints.length?(engineStatus.optional.hints[q.id]||0)>=q.hints.length:extra.ready(q));
  const levels=hintStepsFor(q),gates=hintTollsFor(q);
  return engineStatus.mode==='creative'||engineStatus.legacyHintLessons?.includes(q.id)||
    (levels.length>0&&(engineStatus.hintLevels?.[q.id]||0)>=levels.length)||
    (gates.length>0&&gates.every(g=>!tollDue(g)))||(!levels.length&&!gates.length);
}
function renderHints(){
  const q=current(),host=clear('hint-pane');if(!q)return;
  const state=hintsState(q);host.hidden=!state.open||!Number.isFinite(engineStatus.amount);
  if(host.hidden)return;
  append(host,make('h3',qTitle(q)),append(make('section',null,'reflection'),
    append(make('h4','先想一想'),make('small','免费')),make('p',q.ask||reflectionQuestions[q.sourceLine],'reflection-question')),
    formulaLegend(q),make('pre',questionStatement(q),'example'));
  const localOpen=hintAccess(q);
  const pricing=hintPricing(q);
  if(q.challenge)host.append(button('查看探索题说明',()=>openChallenge(q),'anchor-btn'));
  const rewardNote=rewardSummary(q);
  if(rewardNote)host.append(make('p',rewardNote,'reward-summary'));
  if(pricing.remaining)host.append(make('p','未开放的提示共 '+mass(pricing.remaining)+' · 当前推理素 '+mass(engineStatus.amount),'economy-note'));
  for(const gate of pricing.gates)showToll(host,gate,passedLines(),false);
  if(q.option&&!extra.ready(q)){
    if(pricing.read)renderPaidHints(host,q,{...pricing,levels:pricing.levels.slice(0,pricing.read)});
    host.append(make('p',pricing.read?'已购提示可继续阅读。补齐前置条件后可做题。':'满足前置条件后可阅读本题的讲解。'));
    extra.links(host,q);
  }else if(pricing.levels.length){
    if(pricing.remaining&&engineStatus.optional.reserve)host.append(make('p','原课入口需预留 '+mass(engineStatus.optional.reserve)+'。','economy-note'));
    renderPaidHints(host,q,pricing);
  }
  if(!q.challenge&&localOpen&&q.reading&&!q.steps.some(step=>step.title===q.reading||step.hint===q.reading))host.append(make('p',q.reading,'progress-intro'));
  if(!q.challenge&&localOpen)q.steps?.forEach((step,i)=>{
    const d=make('details',null,'step');d.open=state.steps.includes(i);
    const deeper=make('details');deeper.open=state.details.includes(i);
    append(deeper,make('summary','展开这一步的做法'),make('p',step.detail,'detail'));
    append(d,make('summary',String(i+1)+'. '+step.title),make('p',step.hint),deeper);
    d.ontoggle=()=>{if(!d.isConnected||state.steps.includes(i)===d.open)return;toggleIndex(state.steps,i,d.open);queueSave()};
    deeper.ontoggle=()=>{if(!deeper.isConnected||state.details.includes(i)===deeper.open)return;toggleIndex(state.details,i,deeper.open);queueSave()};host.append(d);
  });
  if(localOpen){
    append(host,referenceStep(q,state));
    for(const reading of courseReadings.filter(r=>r.exercise===q.sourceLine))host.append(readingDetails(reading));
    const guideLink=make('a','打开本题的逐题攻略','solution-link');
    guideLink.href=$('guide-link').href;guideLink.target='_blank';guideLink.rel='opener';host.append(guideLink);
  }
  const note=make('textarea');note.value=book.notes[q.id]||'';note.rows=2;note.placeholder='记下已证引理或卡住的子目标…';note.setAttribute('aria-label','本题证明笔记');
  note.oninput=()=>{book.notes[q.id]=note.value;queueSave()};host.append(note);
}
function renderPaidHints(host,q,{levels,read:available}){
  const integer=q.sourceLine===mulZAssistance.line;
  const box=make('section',null,'construction-help');
  const tiered=levels.length>1;
  box.append(make('h3',integer?'整数乘法 · 逐级提示':tiered?'逐级提示':'选读讲解'));
  if(tiered&&available<levels.length)box.append(make('p','每次只支付当前这一档的费用。读到能继续证明就可以停下。'));
  levels.forEach((level,i)=>{
    const card=make('details',null,'ref-card');
    const unlocked=i<available,price=level.cost;
    card.dataset.hintLevel=String(i+1);
    card.append(make('summary',(tiered?(i+1)+' · ':'')+(unlocked?level.title:level.preview||level.title)+' · '+(unlocked?'已开放':mass(price))));
    if(!unlocked&&!tiered&&!q.option){
      const contents=['本题的 '+q.steps.length+' 个推导要点'];
      if(level.paragraphs)contents.push('难点详解');
      if(hasFormalExample(q))contents.push('可逐行输入的推理示范');
      card.append(make('p','购买后可读'+contents.join('、')+'。'));
    }
    if(!unlocked&&level.part&&i===levels.length-1)card.append(make('p','买到这一级，也会开放下方的全题推导要点。'));
    if(unlocked){
      for(const paragraph of level.paragraphs??(level.text?[level.text]:[]))card.append(make('p',paragraph));
      if(level.local)card.append(make('p','下方已展开本题的讲解目录。'));
      if(integer&&i===0){
        card.append(make('pre','固定 x=3\n第二个参数 y     −2    −1     0     1     2\nf(3,y)          −6    −3     0     3     6','example'),
          make('p','往右一格，结果加 3。往左一格，结果加 −3。题目要你给出一个满足两条递推式的函数，所以可以自己选 f(x,0)=0 作为起点。'));
      }
      if(level.rows?.length){
        card.append(make('small','完整证明有 '+level.rows.length+' 行。类型层会逐行核对，其中两行可能需要一两分钟。已有草稿会保留。'));
        const missing=mulZAssistance.requiredTools.filter(tool=>!canUseTool(tool));
        if(missing.length){
          card.append(make('small','这份解答会用到以下尚未取得的工具'));
          for(const id of missing)card.append(button(toolName(id),()=>openUnlocks({tool:id}),'route-link'));
        }else{
          card.append(button('把完整解答添加到类型层草稿',()=>busy(async()=>{
            await rpc('appendWorkedProof',{id:q.id});engineDirty=true;queueSave();
            feedback='解答已在类型层草稿中。各行复核完毕后，点击“验证证明”提交。';
            await presentLayer('tt');closeSheet(false);mobilePane(true);renderTarget();toast(feedback);
          }),'primary'));
        }
      }
      for(const [index,row] of (level.rows||[]).entries()){
        const name=row.includes(':=')?row.split(':=')[0].trim():'提交的证明项';
        const milestone=mulZMilestones.find(group=>group.start===name);
        if(milestone)card.append(make('h4',milestone.title),make('p',milestone.text));
        const code=make('pre',row,'example'),part=make('details',null,'solution-row');
        const copy=button('复制这一行',async()=>{
          try{await navigator.clipboard.writeText(row);toast('已复制。请粘贴到类型层的新行中。')}
          catch{const r=document.createRange();r.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(r);toast('已选中，可按 Ctrl+C 复制。')}
        });
        append(card,append(part,make('summary',(index+1)+' · '+name),code,copy));
      }
    }else if(i===available){
      const buy=button('支付 '+mass(price)+' 阅读',()=>busy(async()=>{
        engineStatus=q.option?await rpc('buyExtra',{id:q.id,step:i}):await rpc('purchaseHint',{id:q.id,level:i+1});
        engineDirty=true;
        const stored=await queueSave(true);
        renderPage(true);
        renderTarget();const opened=$('hint-pane').querySelector('[data-hint-level="'+(i+1)+'"]');
        if(!stored)throw Error('提示已在工作台开放，本地保存失败。请在关闭前导出存档。');
        if(opened)opened.open=true;toast(tiered?'这一级提示已开放。':'已购买讲解，可以随时回来读。');
      }),'primary');
      const shortfall=paymentGap(engineStatus,price);
      buy.disabled=shortfall>0;
      if(buy.disabled)append(card,make('p','还差 '+mass(shortfall)+'。也可以直接尝试这道题。'),incomeOptions(shortfall,q.section,[q.sourceLine]));
      card.append(buy);
    }else card.append(make('p','读过上一级后即可打开。'));
    box.append(card);
  });
  host.append(box);
}
function showStatement(q,groups,statement,showHints){
  const body=clear('full-statement');
  body.append(make('h3',qTitle(q)));
  if(q.option){
    for(const line of q.intro.split('\n'))body.append(make('p',line,'target-purpose'));
    if(q.claim)for(const block of unitFor.get(q.id).blocks)body.append(conceptBlock(block));
    if(q.claim)body.append(make('p',q.claim));
  }else body.append(make('p',purposeFor(q),'target-purpose'));
  const symbols=statementSymbols(q,library);
  const reading=statementExample(q,symbols);
  if(reading)body.append(make('p',reading,'statement-reading'));
  body.append(make('pre',statement,'example statement-goal'));
  if(q.setup?.length)body.append(make('small','进入本题后，在类型工作区的公理表点「加入本题定义」，即可在笔记里使用这些写法。'));
  if(q.option){
    appendHelpers(body,q);
    extra.lesson(body,q);
  }
  const reward=creative?rewardSummary(q):proofRewardLabel(q);
  if(reward)body.append(make('p',creative?reward:'奖励：'+reward,'reward-summary'));
  for(const details of creative?[]:sharedRewardNotes(q)){
    details.open=true;
    body.append(details);
  }
  const lists=new Map();
  for(const group of groups){
    // The tool card shows these same proof groups, including their completion.
    if(cardsByLine.get(q.sourceLine)?.some(entry=>entry.route?.rewardGroup===group)){
      body.append(make('p',groupRewardLabel(group),'reward-summary'));
      continue;
    }
    const details=make('details',null,'income-options');
    details.open=true;
    details.append(make('summary',groupRewardLabel(group,true),'reward-summary'));
    if(group.requirements.some(part=>part.lines.length>1))details.append(...groupedConditions(group,q));
    else details.append(make('small','以下练习全部通过后发放。'),...group.lines.map(n=>proofLink(n,q)));
    body.append(details);
    lists.set(proofListKey(group),{node:details,title:'合证奖励'});
  }
  const notes=unlockNotes(q,new Set(),q,lists);
  append(body,...notes,...packsFor(q).map(pack=>packPreview(pack,q,lists)));
  if(constructionsByLine.has(q.sourceLine)||q.fsSetup&&symmetryCards.some(card=>courseAnchor(card).id===q.id))
    body.append(button('本题与记号的关系',()=>openUnlocks({line:q.sourceLine},'constructions'),'anchor-btn'));
  body.append(button('分步提示',showHints));
}
function updateFavoriteButton(mark,q){
  const saved=book.markedQuestions.includes(q.id);
  mark.textContent=saved?'★ 已收藏':'☆ 收藏';
  mark.title=saved?'取消收藏此题':'收藏此题';
  mark.setAttribute('aria-pressed',String(saved));
}
function setFavorite(q,saved){
  book.markedQuestions=book.markedQuestions.filter(id=>id!==q.id);
  if(saved)book.markedQuestions.unshift(q.id);
  const mark=$('bookmark');
  if(mark&&q.id===book.question)updateFavoriteButton(mark,q);
  for(const row of document.querySelectorAll('.question-row')){
    if(row.dataset.questionId===q.id)row.classList.toggle('saved-question',saved);
  }
  if(activeSheet==='library-dialog')renderIndex();
  queueSave();
}
function favoriteButton(q){
  const mark=button('',()=>setFavorite(q,!book.markedQuestions.includes(q.id)));
  mark.id='bookmark';updateFavoriteButton(mark,q);
  return mark;
}
function renderTarget(){
  const root=clear('target'),q=current();if(!q)return;
  $('guide-link').href='guide.html'+suffix+'#'+(q.option?q.id:'q-'+q.sourceLine);
  updateWallet();
  const translated=proofTarget(q);
  const top=make('div',null,'target-top');
  const groups=creative?[]:rewardGroupsFor(q);
  const rewards=rewardSummary(q);
  const statement=questionStatement(q);
  function openStatement(){
    showSheet('statement-sheet');
    showStatement(q,groups,statement,showHints);
  }
  const heading=button((translated?.includes('⊢')?'规则':kindLabel[q.kind])+' / '+qTitle(q)+' ›',openStatement,'target-heading');
  heading.setAttribute('aria-label','读完整题面');
  heading.title=qTitle(q)+' · 查看完整题面与解锁条件';
  append(top,heading,questionBadges(q,root));
  if(rewards){
    const summary=button(rewards,openStatement,'target-reward reward-summary');
    summary.title=creative?'查看奖励金额':'查看奖励条件和领取记录';
    top.append(summary);
  }
  if(activeSheet==='statement-sheet')showStatement(q,groups,statement,showHints);
  const actions=make('div',null,'target-actions');
  const toll=tollsFor(q).find(tollDue);
  const entryGap=toll&&paymentGap(engineStatus,toll.cost,toll);
  const missing=!q.option&&requiredProofTools(q).find(id=>!canUseTool(id)&&!toll?.grants.includes(id));
  let submit,canSubmit=true;
  const notice=make('div',null,'economy-note');
  if(q.option&&!extra.ready(q)){
    extra.links(notice,q);
    submit=button('查看前置条件',openStatement,'primary');
  }else if(missing){
    const source=sourcesFor(missing)[0],choices=hasChoices(missing);
    const prerequisite=!choices&&source?.lines.map(line=>byLine.get(line)).find(other=>!hasPassed(other));
    if(cardForTool.get(missing)?.exercise===q.sourceLine)notice.append('还未满足「',toolLink(missing),'」的进入条件。');
    else notice.append('本题需要「',toolLink(missing),'」。');
    if(prerequisite)notice.append('先通过「',subjectLink(prerequisite,q),'」。');
    submit=button(prerequisite?'去做前置题':multipleSources(missing)?'选择解锁方式':'查看解锁条件',()=>prerequisite?chooseFromIndex(prerequisite):openUnlocks({tool:missing}),'primary');
  }else if(toll){
    const requirement=missingRequirement(toll,passedLines());
    if(requirement){
      const rows=purchaseConditions(toll,{subject:q,showPrice:false});
      if(rows.length)notice.append(...rows);
      else notice.append(requirement);
      submit=button('查看前置条件',()=>openUnlocks({gate:toll.id}),'primary');
    }else if(entryGap){
      notice.append('「'+gateTitle(toll)+'」需支付 '+mass(toll.cost,3)+'。'+shortageText(toll,entryGap));
      submit=make('button','推理素不足','primary');
      canSubmit=false;
    }else{
      notice.append('「'+gateTitle(toll)+'」只需付费一次。当前余额 '+mass(engineStatus.amount)+'。');
      submit=button('支付 '+mass(toll.cost)+' 并进入',()=>selectQuestion(q.id,false,true,true),'primary');
    }
    if(toll.bypass)notice.append('也可通过「',subjectLink(byLine.get(toll.bypass),q),'」免付入口费。');
  }else submit=book.preview?button('进入本题',()=>selectQuestion(q.id,false),'primary'):button(q.kind==='t:='?'检查定义':'验证证明',()=>busy(check),'primary');
  submit.disabled=!active||!canSubmit;
  function showHints(){
    if(activeSheet==='hint-sheet'){closeSheet();return}
    showSheet('hint-sheet');
  }
  const hintButton=button(activeSheet==='hint-sheet'?'收起提示':'分步提示',showHints);
  hintButton.title='先看本题的免费设问';
  append(actions,submit,engineStatus.cheat&&button('一键完成',()=>busy(completeQuestion),'complete-question'),
    hintButton,button('回到题目',()=>goToQuestion(q)));
  const example=q.option&&pageIllustration(q.id);
  if(example)actions.append(button(example.title,()=>showIllustration(q.section,example)));
  if(q.fsSetup?.length){
    if(!book.preview&&extra.ready(q)&&(!hasBatches(q.fsSetup)||q.id==='opt.symmetry.ext'&&!engineStatus.optional.projections))
      actions.append(extra.setupButton(q));
  }else if(extra.enabled()&&q.kind[0]!=='t'&&!engineStatus.optional.inLab){
    actions.append(button('数系工具',()=>extra.open(sectionDomain[q.section]??'N')));
  }
  for(const pack of packsFor(q))actions.append(button(packLabel(pack),()=>openPacks(pack.id),'pack-name'));
  actions.append(favoriteButton(q));
  const typeSymbols={'->':' → ','~=':' ≃ ','===':' ≡ '};
  const math=q.kind==='t'?statement.replace(/===|->|~=/g,t=>typeSymbols[t]):statement;
  const formula=make('div',math,'formula');formula.title=statement;
  const symbols=statementSymbols(q,library);
  linkSymbols(formula,symbols,{
    available:!q.option||extra.ready(q),
    source:source=>chooseFromIndex(source),
    reference:card=>openTools(card.id,[],q.kind.startsWith('t')?'types':'rules'),
    definition:(name,card)=>busy(async()=>{
      if(card&&(book.preview||!canUseTool(card.unlock)))return openTools(card.id,[],'types');
      if(book.layer!=='tt')await presentLayer('tt');
      if(await rpc('showDefinition',{id:q.id,name}))mobilePane(true);
      else if(card)openTools(card.id,[],'types');
    })
  });
  if(q.kind==='t:='||math.length>100||math.includes('\n')){
    formula.classList.add('long-formula');formula.tabIndex=0;
  }
  const caption=formulaLegend(q,symbols);
  append(root,top,caption,formula,notice.hasChildNodes()?notice:null,actions,
    feedback?make('p',feedback,'feedback'):null);
  if(q.name===':=Combin')root.append(make('small','阶乘公式用于 k≤n。k>n 时，Combin n k 应算得 0。','economy-note'));
  if(q.kind.startsWith('t')&&/类型推断超时|本次验算超时/.test(feedback)){
    root.querySelector('.feedback').append(button('修改超时',()=>openSettings(true),'edit-timeout'));
  }
  const namedInputs=library.namedInputs.get(q.id);
  if(namedInputs){
    const prior=make('div',null,'target-actions');prior.append(make('small','本题用到你在类型层写的定义'));
    for(const source of namedInputs)prior.append(button(qTitle(source)+' · 查看定义题',()=>chooseFromIndex(source),'anchor-btn'));
    root.append(prior);
  }
  if(entryGap&&!missing)append(root,incomeOptions(entryGap,q.section));
  if(recentTools.length)root.append(button(recentTools.map(t=>t.name).slice(0,2).join('、')+' · 查看用例',()=>openTools('',recentTools.map(t=>t.id)),'recent-link'));
  if(hasPassed(q)){
    const peers=unitsFor(library.sectionMap.get(q.section)).flatMap(g=>g.questions);
    const index=peers.indexOf(q);
    const remaining=[...peers.slice(index+1),...peers.slice(0,index)].filter(other=>!hasPassed(other)&&readyToPractice(other));
    const next=remaining.find(other=>!other.challenge)||remaining[0];
    if(next)actions.append(button(next.challenge?'查看下一道探索题':'下一道未通过题',()=>selectQuestion(next.id,true)));
    if(remaining.length&&remaining.every(other=>revisits.has(other.sourceLine))){
      const following=library.routeSections[library.routeSections.indexOf(library.sectionMap.get(q.section))+1];
      if(following&&isOpen(following))actions.append(button('继续读下一节',()=>{focusDesk(false);mobilePane(false);openSectionFromIndex(following)}));
    }
  }
  renderHints();
}
function goToQuestion(q){
  focusDesk(false);mobilePane(false);
  if(onlyMissing&&hasPassed(q))onlyMissing=false;
  readSection(q.section);
  const row=$('page').querySelector('.question-row.selected');
  row?.scrollIntoView({block:'center'});row?.focus({preventScroll:true});
}
const theoremCards=[...metatheorems,...mathReference,...fsReference,...extraReference,...strategyReference,...terminology];
const assistantCards=[...mathReference.filter(card=>card.category==='assistant'),...strategyReference];
const referenceCards={
  all:theoremCards,
  assistant:assistantCards,
  types:[...mathReference.filter(card=>card.category==='types'),...extraReference,...assistantCards,...terminology.filter(card=>card.category==='types')],
  rules:[...mathReference.filter(card=>card.category==='rules'),...fsReference.filter(card=>!packById.has(card.id))],
  meta:metatheorems,
  packs:fsReference.filter(card=>packById.has(card.id)),
  terms:terminology
};
// A strategy can be upgraded before the assistant or its base tactic is available.
// Point to the missing tool, even if the upgrade itself has already been earned.
function missingCardTool(card,status){
  const owns=id=>status.tools?.includes(id);
  if(card.unlock&&![card.unlock,...(card.alsoUnlocksWith||[])].some(owns))return card.unlock;
  if(assistantCards.includes(card)&&!owns('ttactic1'))return 'ttactic1';
  return card.prerequisites?.find(id=>!owns(id));
}
function cardAvailable(card,status){
  if(metatheorems.includes(card))return status.metarules?.includes(card.id)||status.mode==='creative';
  return status.mode==='creative'||!missingCardTool(card,status);
}
function introduce(added,status){
  const newlyOwned=new Set(added.map(t=>t.id));
  const fresh=theoremCards.filter(c=>{
    if(book.disclosures['introduced/'+c.id])return false;
    if(metatheorems.includes(c)){
      return status?.metarules?.includes(c.id)&&
        [c.unlock,...(c.alsoUnlocksWith||[])].some(reward=>newlyOwned.has(reward));
    }
    if(!c.unlock||!cardAvailable(c,status||engineStatus))return false;
    return [c.unlock,...(c.alsoUnlocksWith||[]),...(c.prerequisites||[])].some(id=>newlyOwned.has(id))||
      (newlyOwned.has('ttactic1')&&assistantCards.includes(c));
  });
  if(status)engineStatus=status;
  for(const card of reasoningNotes){
    if(!card.feature||book.disclosures['introduced/'+card.id]||!reasoningReady(card,engineStatus))continue;
    if(reasoningRequirements[card.feature].some(group=>group.some(id=>newlyOwned.has(id))&&
       !group.some(id=>ownsTool(id)&&!newlyOwned.has(id))))fresh.push(card);
  }
  // A purchase can include earlier metarules. Open the example for the tool
  // the reader chose first, even if a prerequisite has an earlier card.
  fresh.sort((a,b)=>Number(newlyOwned.has(b.unlock))-Number(newlyOwned.has(a.unlock)));
  recentTools=fresh;
  const pack=theoremPacks.find(p=>newlyOwned.has(p.id)&&!book.disclosures['introduced/pack/'+p.id]);
  if(!fresh.length&&!pack)return;
  for(const card of fresh)book.disclosures['introduced/'+card.id]=true;
  if(pack){book.disclosures['introduced/pack/'+pack.id]=true;openPacks(pack.id,true)}
  else openTools('',fresh.map(c=>c.id));
  queueSave();return true;
}
function renderTools(limit=Infinity){
  const host=clear('tool-results'),query=$('search').value.trim().toLowerCase();
  const cards=['all','rules'].includes(referenceCategory)
    ?[...referenceCards[referenceCategory],...reasoningNotes]:referenceCards[referenceCategory];
  for(const filter of $('tool-categories').children)filter.setAttribute('aria-pressed',String(filter.dataset.category===referenceCategory));
  if(referenceIds.length&&!query){
    const title=referenceIds.every(id=>reasoningNotes.some(c=>c.id===id))?'推理辅助命令':'新解锁的数学工具';
    host.append(make('p',title,'toc-title'),button('查看全部条目',()=>selectReferenceCategory('all')));
  }
  let matches=query?searchCourse(host,query,limit,referenceCategory,true):0;
  const matchesName=c=>[c.id,c.name,...(metatheorems.includes(c)?['m'+c.id]:[]),...c.aliases].some(k=>k.toLowerCase()===query);
  const exact=query&&(cards.find(c=>c.term&&matchesName(c))||cards.find(c=>c.id.toLowerCase()===query)||cards.find(matchesName));
  if(exact?.prefix||(!query&&(referenceCategory==='meta'||metatheorems.some(c=>c.prefix&&referenceIds.includes(c.id))))){
    host.append(make('p',prefixHelp,'prefix-help'));
  }
  const ordered=exact?[exact,...cards.filter(c=>c!==exact)]:cards;
  for(const card of ordered){
    if(!query&&referenceIds.length&&!referenceIds.includes(card.id))continue;
    const pack=packById.get(card.id);
    const reasoning=reasoningNotes.includes(card);
    const searchable=[card.name,card.id,card.unlock,...(metatheorems.includes(card)?['m'+card.id,'元规则 元定理']:[]),card.prefix&&'规则名前缀 '+card.prefix,...card.aliases,card.when,card.example,card.pitfall,
      ...(reasoning?[card.commands,card.purpose,card.setup,...card.result,'推理辅助命令','局部推导']:[]),
      ...(pack?[...packTerms(pack),pack.purpose,...packLocations(pack).map(n=>qTitle(byLine.get(n))),'定理包 大礼包']:[])].join(' ').toLowerCase();
    if(query&&!searchable.includes(query))continue;
    if(++matches>limit)continue;
    const d=make('details',null,'ref-card');
    d.dataset.card=card.id;
    const badge=reasoning?reasoningLabel(card):pack?packState(pack):[card.unlock,...(card.prerequisites||[])].some(id=>engineStatus.restrictedTools?.includes(id))?'本题受限':cardAvailable(card,engineStatus)?'可用':'可预读';
    const identifier=reasoning?card.commands:pack?'':metatheorems.includes(card)?'m'+card.id:card.id;
    const shortcut=card.prefix?' · 前缀 '+card.prefix:'';
    const heading=card.term?card.name:withStatus((pack?.title||card.name)+(identifier&&!card.name.includes(identifier)?' · '+identifier:'')+shortcut,badge);
    d.append(make('summary',heading));
    if(reasoning)d.append(...reasoningExample(card));
    else d.append(make('p',card.when),make(card.term?'p':'pre',card.example,'example'),make('p',card.pitfall,'pitfall'));
    if(reasoning)d.append(reasoningConditions(card),reasoningPlace(card));
    else if(pack)d.append(packConditions(pack),button('查看包内规则与取得条件',()=>openPacks(pack.id),'route-link'));
    else if(card.unlock&&!cardAvailable(card,engineStatus))d.append(button('查看解锁条件',()=>openUnlocks({tool:missingCardTool(card,engineStatus)||card.unlock}),'anchor-btn'));
    d.open=exact===card||(!query&&referenceIds[0]===card.id);
    host.append(d);
  }
  if(!referenceIds.length||query){
    for(const section of library.routeSections){
      const typeSection=sectionQuestions(section).some(q=>q.kind.startsWith('t'));
      for(const item of section.tools??[]){
        if(['录制宏','类型断言'].includes(item.name))continue;
        const categories=item.referenceCategory?.split(' ')??(typeSection?[]:['rules']);
        if(referenceCategory!=='all'&&!(typeSection&&referenceCategory==='types')&&!categories.includes(referenceCategory))continue;
        if(query&&![section.title,item.name,item.text,item.example].join(' ').toLowerCase().includes(query))continue;
        if(++matches>limit)continue;
        const d=make('details',null,'ref-card');
        append(d,make('summary',item.name+' · '+section.title),make('p',item.text),item.example?make('pre',item.example,'example'):null,
          button('读这一节',()=>openSectionFromIndex(section),'anchor-btn'));
        host.append(d);
      }
    }
  }
  if(query||!referenceIds.length)matches+=searchCourse(host,query,limit-matches,referenceCategory);
  if(query||!referenceIds.length)matches+=extra.search(host,query,limit-matches,referenceCategory);
  $('tool-count').textContent='共 '+matches+' 条';
  if(!matches){
    host.append(make('p','没有找到匹配的条目。'));
    if(query&&referenceCategory!=='all')host.append(button('在全部分类中搜索',()=>selectReferenceCategory('all'),'anchor-btn'));
  }
  return matches;
}
function selectReferenceCategory(category){
  referenceCategory=category;referenceIds=[];renderTools();
}
function openTools(query='',ids=[],category=ids.length||query?'all':referenceCategory){
  if(!library)return;
  referenceCategory=category;referenceIds=ids;$('search').value=query;searchBook('tools');
}
let checkingType=null;
function stopTypeSearch(){
  $('type-search-stop').disabled=true;
  $('type-search-count').textContent='正在停止验题…';
  $('engine').contentWindow.postMessage({source:'guided-book',action:'cancelTypeSearch'},location.origin);
}
$('type-search-stop').onclick=stopTypeSearch;
$('type-search-progress').oncancel=e=>{e.preventDefault();stopTypeSearch()};
async function check(){
  const q=current();
  const previous=engineStatus;
  feedback=q.kind==='t:='?'正在检查定义…':'正在验证证明…';renderTarget();
  let ok;
  if(q.kind.startsWith('t')){
    checkingType=q.id;
    $('type-search-stop').disabled=false;
  }
  try{ok=await rpc('check',{id:q.id,explain:true})}
  finally{checkingType=null;$('type-search-progress').close()}
  if(ok===true||ok?.passed===true){
    const before=new Set(library.routeSections.filter(isOpen).map(s=>s.id));
    engineStatus=await rpc('status');
    if(!q.option&&!book.passed.includes(q.id))book.passed.push(q.id);
    const unlocked=library.routeSections.filter(s=>isOpen(s)&&!before.has(s.id));
    const earned=engineStatus.amount-previous.amount;
    feedback=(q.kind==='t:='?'定义已通过本题的计算检查。':'证明已验证。')+(earned>0?'本次已领 '+mass(earned)+'。':'')+achievementNotice(previous,engineStatus)+(unlocked.length?'已解锁 '+unlocked.map(s=>s.title).join('、')+'。':'');
    toast(feedback);engineDirty=true;queueSave();renderPage(true);
  }else{
    if(hasPassed(q)||library.namedInputs.has(q.id)){
      engineStatus=await rpc('status');renderPage(true);
    }
    feedback=ok?.reason||{p:'尚未找到此次目标的无假设推导。请检查推理表中的结论和假设行。',d:'尚未找到结论和条件都匹配的自录规则。检查前提次序，并把推演录成宏。',t:'暂未找到具有该类型的完整证据。检查类型、尚未解决的目标及依赖行。','t:=':'定义尚未通过本题的计算检查。核对定义名称、输入顺序与边界例子。'}[q.kind];
  }
  if(engineStatus!==previous)refreshStudyView();
  renderTarget();
  $('target').querySelector('.feedback')?.scrollIntoView({block:'nearest'});
}
async function presentLayer(layer){
  if(!['fs','tt','progress'].includes(layer))layer='fs';
  book.layer=layer;
  document.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layer===layer)));
  const progress=layer==='progress';
  if(progress){
    if(activeSheet==='hint-sheet')closeSheet(false);
    hintsState(current()).open=false;
  }
  $('target').hidden=progress;$('engine-host').hidden=progress;$('progress').hidden=!progress;
  renderHints();if(progress){await rpc('layer',{layer:'fs'});engineStatus=await rpc('status');renderProgress()}else await rpc('layer',{layer});queueSave();
}
function renderProgress(){
  const host=clear('progress'),done=[...library.byId.values()].filter(hasPassed);
  const earned=new Set(engineStatus.achievements||[]);
  const chapterPanel=make('section'),achievementPanel=make('section'),nav=make('nav',null,'progress-tabs');
  chapterPanel.id='chapter-progress';achievementPanel.id='achievement-progress';
  nav.setAttribute('aria-label','进度视图');
  const chapterTab=button('章节进度',()=>show(false));
  const achievementTab=button('成就',()=>show(true));
  chapterTab.setAttribute('aria-controls',chapterPanel.id);
  achievementTab.setAttribute('aria-controls',achievementPanel.id);
  achievementTab.hidden=engineStatus.mode==='creative';
  function show(achievements,remember=true){
    chapterPanel.hidden=achievements;achievementPanel.hidden=!achievements;
    chapterTab.setAttribute('aria-pressed',String(!achievements));
    achievementTab.setAttribute('aria-pressed',String(achievements));
    if(remember){book.disclosures['progress/achievements']=achievements;queueSave()}
  }
  append(host,append(nav,chapterTab,achievementTab),chapterPanel,achievementPanel);
  show(!achievementTab.hidden&&book.disclosures['progress/achievements']===true,false);
  const wall=achievementRows.flat(),earnedCount=wall.filter(name=>earned.has(name)).length;
  append(achievementPanel,make('h3','成就墙 · 已获得 '+earnedCount+' / '+wall.length),
    make('p','取得一项成就，就能看见同一排还有哪些成就。','progress-intro'));
  const rows=make('div',null,'achievement-wall');
  achievementRows.forEach((row,index)=>{
    const revealed=index===0||row.some(name=>earned.has(name));
    const group=make('ul',null,'achievement-row');
    group.setAttribute('aria-label','第 '+(index+1)+' 排');
    for(const name of row){
      const state=earned.has(name)?'earned':revealed?'available':'hidden';
      const cell=make('li',null,'achievement-cell');cell.dataset.state=state;
      const stateText=make('span',state==='earned'?'已获得':revealed?'未获得':'尚未揭晓','achievement-state');
      append(group,append(cell,stateText,document.createTextNode(revealed?name:'?')));
    }
    rows.append(group);
  });
  achievementPanel.append(rows);
  const extras=unlistedAchievements.filter(name=>earned.has(name));
  if(extras.length)achievementPanel.append(make('p','其他已获成就 · '+extras.join('、'),'progress-intro'));
  const metrics=make('div',null,'metrics');
  for(const [n,title,tone] of [[done.length,'已通过','done'],[library.byId.size-done.length,'未通过','pending'],[library.routeSections.filter(isOpen).length+' / '+library.routeSections.length,'已开放小节','active']]){
    const tile=make('div');
    tile.dataset.tone=tone;
    metrics.append(append(tile,make('strong',n),make('small',title)));
  }
  if(extra.enabled())chapterPanel.append(make('p','统计含原课 '+baseLibrary.byId.size+' 题、选修与资格练习 '+electives.length+' 题。关闭选修后仍保留进度。','progress-intro'));
  chapterPanel.append(metrics);
  const imported=done.filter(q=>proofStatus(q)==='historical').length;
  if(imported)chapterPanel.append(make('p','已通过的题目中，有 '+imported+' 题沿用存档中的通过记录。','progress-intro'));
  if(current()){
    const q=current(),unit=readingSection(q.section);
    const continuation=make('div',null,'continuation');
    append(continuation,make('small','可从这里继续'),make('h3',unit.title),make('p',qTitle(q)),button('进入这道练习',()=>selectQuestion(q.id,true),'primary'));
    chapterPanel.append(continuation);
  }
  for(const chapter of readingChapters()){
    const units=chapterSections(chapter);
    const questions=units.flatMap(sectionQuestions);
    const gates=questions.filter(isKeyQuestion);
    const passedGates=gates.filter(hasPassed).length;
    const remaining=questions.filter(q=>!hasPassed(q));
    const passedQuestions=questions.length-remaining.length;
    const explorations=remaining.filter(q=>q.challenge).length;
    const row=make('div',null,'progress-line'),bar=make('progress');
    row.dataset.chapter=chapter.id;
    bar.max=questions.length;bar.value=passedQuestions;
    row.dataset.stage=remaining.length===0?'complete':passedQuestions?'partial':'empty';
    bar.setAttribute('aria-label',chapter.title+'全部题目');
    const figures=make('div',null,'chapter-counts');
    const pending=pendingButton(remaining.length,()=>openIndex('pending',chapter.id));
    const exploreLabel='其中探索题 '+explorations;
    append(figures,make('span','已通过 '+passedQuestions+' / '+questions.length,'chapter-passed'),pending,
        explorations?button(exploreLabel,()=>openIndex('pending',chapter.id,'explore'),'explore-count'):make('span',exploreLabel,'explore-count'));
    append(row,make('strong',chapter.label+'　'+chapter.title),make('span','关键题 '+passedGates+' / '+gates.length),bar,figures);
    chapterPanel.append(row);
  }
  append(chapterPanel,button('查看全书未通过题',()=>openIndex('pending')),button('定理包 · 已解锁 '+theoremPacks.filter(packOwned).length+' / '+theoremPacks.length,()=>openPacks()));
}
const previewLimit=3;
let searchScope='all';
// The desk can update progress, prices and unlocks while the reader
// keeps a reference open. Keep the current query, page and disclosures.
function refreshStudyView(){
  if(activeSheet==='library-dialog')return renderIndex();
  if(activeSheet==='optional-sheet')return extra.refresh();
  if(activeSheet!=='search-dialog'&&activeSheet!=='pack-sheet')return;
  const pane=$(activeSheet),top=pane.scrollTop;
  const details=()=>Array.from(pane.querySelectorAll('details'));
  const title=d=>d.querySelector(':scope > summary')?.textContent.split(' · ')[0];
  const previous=details().map(d=>({title:title(d),open:d.open}));
  if(activeSheet==='search-dialog')searchBook(searchScope,true);
  else{
    const cards=pane.querySelectorAll('[data-pack]');
    renderPacks(cards.length===1?cards[0].dataset.pack:null,!!pane.querySelector('.earned-pack'));
  }
  details().forEach((d,i)=>{if(previous[i]&&previous[i].title===title(d))d.open=previous[i].open});
  pane.scrollTop=top;
}
function searchBook(scope,refresh=false){
  if(!library)return;
  searchScope=scope;
  if(!refresh)searchLimit=40;
  const term=$('search').value.trim().toLowerCase();
  const overview=clear('search-overview'),questions=clear('question-results');
  for(const tab of $('search-tabs').children)tab.setAttribute('aria-pressed',String(scope===tab.dataset.search));
  overview.hidden=scope!=='all';questions.hidden=!['questions','hints'].includes(scope);
  $('tools-dialog').hidden=scope!=='tools';$('unlock-sheet').hidden=scope!=='routes';
  if(scope==='tools')renderTools();
  else if(scope==='routes')renderUnlocks();
  else if(scope!=='all')renderQuestions(questions,scope,term);
  else if(!term){
    for(const [key,label,detail] of [
      ['questions','题目','用题名、原式或记号找练习'],
      ['tools','定理与术语','查规则的用法、定理包和证明助手命令'],
      ['routes','解锁方式','查前置题、可选捷径和推理素价格'],
      ['hints','难点','查免费设问和已开放的讲解']
    ]){
      const item=button('',()=>switchSearch(key),'search-jump');
      append(item,make('strong',label+' ›'),make('small',detail));overview.append(item);
    }
  }else{
    const group=(key,label,count,items)=>{
      if(!count)return;
      const heading=button(label+' · '+count+'　查看全部 ›',()=>switchSearch(key),'anchor-btn');
      overview.append(heading,...Array.from(items.children).slice(0,previewLimit));
    };
    group('tools','定理与术语',renderTools(previewLimit),$('tool-results'));
    group('questions','题目',renderQuestions(questions,'questions',term,previewLimit),questions);
    group('routes','解锁方式',renderUnlocks(previewLimit),$('unlock-routes'));
    const prompts=make('div');
    group('hints','难点',renderQuestions(prompts,'hints',term,previewLimit),prompts);
    if(!overview.children.length)overview.append(make('p','没找到匹配的内容。可以试试题名、公式的一部分或规则名。'));
  }
  if(activeSheet!=='search-dialog')showSheet('search-dialog');
  else $('search-dialog').scrollTop=0;
}
function switchSearch(scope){
  referenceCategory='all';referenceIds=[];configureRoutes(null,'all');
  searchBook(scope);
}
function searchInput(){
  if(activeSheet!=='search-dialog')return switchSearch('all');
  referenceIds=[];routeScope=null;
  searchBook(searchScope);
}
function openIndex(filter,scope=null,kind='all'){
  if(!library)return;
  if(filter==='pending')pendingKind=kind;
  if(filter){currentFilter=filter;indexScope=scope;searchLimit=40}
  chapterFolders.add(sec().chapter);sectionFolders.add(sec().id);
  renderIndex();showSheet('library-dialog');
}
function setFilter(f){currentFilter=f;indexScope=null;searchLimit=40;renderIndex()}
function chooseFromIndex(q){if(!isOpen(library.sectionMap.get(q.section)))return blocked(library.sectionMap.get(q.section));closeSheet(false);selectQuestion(q.id,true).then(()=>goToQuestionIfDesktop(q))}
async function openQuestionHints(q){
  const s=library.sectionMap.get(q.section);
  if(!isOpen(s))return blocked(s);
  closeSheet(false);
  await selectQuestion(q.id,true);
  if(current()?.id!==q.id)return;
  showSheet('hint-sheet');
}
function goToQuestionIfDesktop(q){
  if(smallScreen.matches||activeSheet)return;
  if(book.question===q.id)$('page').querySelector('.question-row.selected')?.scrollIntoView({block:'center'});
}
function openSectionFromIndex(s,group){
  if(!isOpen(s))return blocked(s);
  onlyMissing=false;
  closeSheet(false);readSection(s.id);
  if(!group){$('book').scrollTop=0;$('page').focus({preventScroll:true})}
  if(group){
    const anchor=$(group);anchor?.scrollIntoView({block:'start'});anchor?.focus({preventScroll:true});
  }
}
function treeBranch(title,id,opened,totals,section,group){
  const details=make('details',null,'tree-branch');details.open=opened.has(id);
  const heading=make('summary');
  const locked=!isOpen(section);
  const jump=button(title,()=>openSectionFromIndex(section,group),'branch-title');
  jump.title=locked?'查看解锁条件':group?'从本组开始阅读':'从节首阅读';
  heading.title='展开或收起子目录';
  heading.append(jump,' ',progressTally(totals));
  if(locked)heading.append(' ',make('small','待解锁','branch-lock'));
  details.append(heading);
  details.ontoggle=()=>{if(details.isConnected){if(details.open)opened.add(id);else opened.delete(id)}};
  return details;
}
function indexQuestion(q){return questionRow(q,()=>chooseFromIndex(q))}
// The settings shortcut is a filtered view of the same sections. Keep
// its disclosure state independent of the full table of contents.
const electiveFolders=new Set();
function renderContents(root,electivesOnly=false){
  const chapters=electivesOnly?electiveFolders:chapterFolders;
  const sections=electivesOnly?electiveFolders:sectionFolders;
  for(const ch of readingChapters()){
    const items=[];
    for(const s of chapterSections(ch)){
      const qs=sectionQuestions(s);
      const questions=electivesOnly?qs.filter(q=>q.option):qs;
      if(!questions.length)continue;
      const groups=unitsFor(s).filter(g=>!electivesOnly||g.questions.some(q=>q.option));
      // A filtered section may start with several pages of the original
      // course. Open its first visible group, retaining the real group ID.
      const start=questions.length<qs.length?groups[0].id:undefined;
      if(electivesOnly&&questions.includes(current())){
        chapters.add(ch.id);sections.add(s.id);
      }
      items.push({s,questions,groups,start});
    }
    if(!items.length)continue;
    const total=counts(items.flatMap(item=>item.questions));
    const first=items.find(item=>isOpen(item.s))??items[0];
    const chapter=treeBranch(ch.label+'　'+ch.title,ch.id,chapters,total,first.s,first.start);
    for(const {s,questions,groups,start} of items){
      const entry=treeBranch(s.title,s.id,sections,counts(questions),s,start);
      for(const g of groups){
        const row=button('',()=>openSectionFromIndex(s,g.id),'toc-entry');
        append(row,make('span',g.title),progressTally(counts(g.questions)));
        entry.append(row);
        if(electivesOnly)entry.append(append(make('div',null,'question-list'),...g.questions.map(indexQuestion)));
      }
      chapter.append(entry);
    }
    root.append(chapter);
  }
}
function renderIndex(){
  const root=clear('index-results');
  $('index-title').textContent=currentFilter==='saved'?'收藏夹':'目录';
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===currentFilter)));
  if(currentFilter==='saved'){
    const saved=book.markedQuestions.map(id=>library.byId.get(id)).filter(Boolean);
    if(!saved.length){
      root.append(make('p','收藏夹还是空的。在题目下方点「☆ 收藏」，就能从这里回到这道题。','progress-intro'));
      return;
    }
    root.append(make('p','共 '+saved.length+' 题，未通过 '+saved.filter(q=>!hasPassed(q)).length+' 题','progress-intro'));
    for(const [i,q] of saved.entries()){
      const section=readingSection(q.section),chapter=readingChapters().find(c=>c.id===section.chapter);
      const entry=make('div',null,'saved-entry');
      const jump=button('',()=>chooseFromIndex(q),'saved-jump');
      jump.dataset.questionId=q.id;
      if(book.question===q.id)jump.setAttribute('aria-current','true');
      append(jump,make('strong',qTitle(q)),make('small',chapter.label+' · '+section.title+' · '+statusLabels[proofStatus(q)]));
      const remove=button('移除',()=>{
        const offset=$('library-dialog').scrollTop;
        setFavorite(q,false);
        const buttons=root.querySelectorAll('.saved-remove');
        (buttons[Math.min(i,buttons.length-1)]||document.querySelector('[data-filter=saved]')).focus({preventScroll:true});
        $('library-dialog').scrollTop=offset;
      },'saved-remove');
      remove.setAttribute('aria-label','取消收藏「'+qTitle(q)+'」');
      root.append(append(entry,jump,remove));
    }
    return;
  }
  if(currentFilter==='recent'){
    for(const id of book.recentQuestions){
      const q=library.byId.get(id);
      if(q)root.append(indexQuestion(q));
    }
    if(!root.childNodes.length)root.append(make('p','这里按进入练习的时间排列，最近的一题在最前面。'));
    return;
  }
  if(currentFilter==='toc'){
    renderContents(root);
    extra.navigation(root);
    return;
  }
  renderQuestions(root,currentFilter);
}
function renderQuestions(root,filter,term='',limit=searchLimit){
  const hintIndex=filter==='hints',directory=!hintIndex&&filter!=='questions';
  if(filter==='pending'){
    const options=make('div',null,'filters pending-kinds');
    options.setAttribute('role','group');options.setAttribute('aria-label','未通过的题目类型');
    for(const [kind,label] of [['all','全部'],['regular','常规题'],['explore','探索题']]){
      const toggle=button(label,()=>{pendingKind=kind;searchLimit=40;renderIndex();root.querySelector('[data-kind="'+kind+'"]').focus()});
      toggle.dataset.kind=kind;toggle.setAttribute('aria-pressed',String(pendingKind===kind));options.append(toggle);
    }
    root.append(options);
  }
  if(hintIndex&&limit!==previewLimit)root.append(make('p','可以搜题名，也可以搜设问里的词。点开先看设问，需要具体做法时再选讲解。','progress-intro'));
  if(directory&&indexScope)root.append(button((readingChapters().find(c=>c.id===indexScope)?.title||'本章')+'　× 移除范围',()=>{indexScope=null;renderIndex()},'anchor-btn'));
  let matches=0;for(const s of library.routeSections){
    if(directory&&indexScope&&s.chapter!==indexScope)continue;
    if(filter==='open'&&!isOpen(s))continue;
    let firstMatch=true;
    for(const q of unitsFor(s).flatMap(g=>g.questions)){
      if(filter==='pending'&&(hasPassed(q)||pendingKind==='regular'&&q.challenge||pendingKind==='explore'&&!q.challenge))continue;
      if(filter==='open'&&!readyToPractice(q))continue;
      const {levels,gates,read}=hintIndex?hintPricing(q):{levels:[],gates:[],read:0};
      const prompt=hintIndex?(q.ask||reflectionQuestions[q.sourceLine]):'';
      const showSteps=hintIndex&&!q.challenge&&hintAccess(q);
      const localSteps=[...(showSteps&&q.steps?q.steps.map(step=>step.title):[]),
        ...levels.map((level,i)=>(i<read?level.title:level.preview||level.title)+' · '+(i<read?'已开放':mass(level.cost))),
        ...gates.map(gate=>gateTitle(gate)+' · '+(tollDue(gate)?mass(gate.cost):'已开放'))];
      const boughtText=term?levels.slice(0,read).flatMap(level=>level.paragraphs??level.text??[]):[];
      if(hintIndex&&term&&limit===previewLimit&&![prompt,...localSteps,...boughtText].join(' ').toLowerCase().includes(term))continue;
      if(term&&![s.title,qTitle(q),q.target,q.statement,q.name||'',...packsFor(q).flatMap(packTerms),purposeFor(q),q.intro,...(notation(q)?.rows.keys()??[]),unitFor.get(q.id)?.title,chapterGroupFor.get(q.id)?.title,prompt,...(s.tools||[]).map(t=>t.name),...localSteps,...boughtText,...(showSteps&&q.steps?q.steps.flatMap(step=>[step.hint,step.detail]):[])].join(' ').toLowerCase().includes(term))continue;
      if(++matches>limit)continue;
      if(hintIndex&&firstMatch&&limit!==previewLimit){root.append(make('div',s.title,'toc-title'));firstMatch=false}
      const row=questionRow(q,()=>hintIndex?openQuestionHints(q):chooseFromIndex(q),
        hintIndex?make('span',prompt,'index-question'):null,
        hintIndex&&localSteps.length?make('small',localSteps.join('　·　'),'index-steps'):null);
      if(hintIndex)row.classList.add('hint-index-row');
      root.append(row);
    }
  }
  if(limit===previewLimit)return matches;
  if(!matches)root.append(make('p','没有符合条件的题目。'));
  if(matches>searchLimit)root.append(button('继续显示（共 '+matches+' 题）',()=>{searchLimit+=40;if(directory)renderIndex();else{root.replaceChildren();renderQuestions(root,filter,term)}}));
}
function cleanBook(raw,engine){
  if(!raw||typeof raw!=='object')throw Error('缺少教材记录');
  const result=newBook();
  for(const [key,label] of Object.entries({passed:'已通过题目',historical:'历史通过记录',legacyTools:'原版工具',opened:'已开放的小节',bookmarks:'书签'})){
    if(!Array.isArray(raw[key])||!raw[key].every(x=>typeof x==='string'))throw Error('备份中的「'+label+'」记录无效。');
    result[key]=[...new Set(raw[key])];
  }
  if(Number.isFinite(raw.readerWidth))result.readerWidth=raw.readerWidth;
  for(const key of ['markedQuestions','recentQuestions']){
    if(Array.isArray(raw[key]))result[key]=[...new Set(raw[key].filter(x=>typeof x==='string'))];
  }
  for(const key of ['positions','hints','notes','drafts','disclosures']){if(raw[key]&&typeof raw[key]==='object'&&!Array.isArray(raw[key]))result[key]=raw[key]}
  for(const [id,h] of Object.entries(result.hints)){
    if(!h||!Array.isArray(h.steps)||!Array.isArray(h.details)){
      const question=expandedLibrary.byId.get(id);
      throw Error('备份中'+(question?'「'+qTitle(question)+'」的':'的')+'提示记录无效。');
    }
  }
  result.section=raw.section;result.question=raw.question;
  // Older backups kept the selected game on the W-types page. Keep a
  // deliberately separate reading position in backups made after the move.
  const moved=gameSectionFor.get(raw.question);
  if(moved&&!raw.gameChapter&&raw.section===byLine.get(gameEntrance).section)result.section=moved.id;
  const previous=gameSections.find(s=>s.previous.includes(raw.section));
  if(previous)result.section=previous.id;
  if(moved&&raw.gameChapter===true&&previousGameSection(raw.question)===raw.section&&raw.section!==moved.id){
    result.section=moved.id;
    delete result.positions[moved.id];
  }
  if(electiveById.has(raw.lastOptional))result.lastOptional=raw.lastOptional;
  baseLibrary.retainPreviousAccess(result,raw.routeRevision);
  migrateQuestionDrafts(result,engine,expandedLibrary.byId);
  result.layer=raw.layer;result.preview=raw.preview===true;return result;
}
async function restoreLocation(outgoing){
  let q=lookup(book.question)||library.byId.get('aa')||library.byId.values().next().value;
  if(q.option&&!extra.enabled()){
    // Import uses this device's setting. The restored desk can still hold
    // an elective proof, just as when the switch was turned off by hand.
    if(!book.preview)rememberDraft(q,outgoing??await rpc('draft'));
    book.lastOptional=q.id;
    q=byLine.get(q.anchor);
    book.preview=true;
    if(outgoing)book.section=q.section;
  }
  if(!isOpen(readingSection(q.section)))q=library.byId.get('aa');
  book.question=q.id;
  if(!sec()||!isOpen(sec()))book.section=q.section;
  if(!['progress','fs','tt'].includes(book.layer))book.layer=q.kind.startsWith('t')?'tt':'fs';
}
let importVersion=0;
function clearImport(){
  staged=null;clear('import-preview').hidden=true;$('save-result').textContent='';
  return ++importVersion;
}
function stageImport(text,name){
  clearImport();
  try{
    text=text.replace(/^\uFEFF/,'');if(!text.trim())throw Error('存档内容为空');
    let data=null;
    if(text.trimStart().startsWith('{')){
      try{data=JSON.parse(text)}catch{ /* 原版打乱的文本也可能以左花括号开头。 */ }
      if(data){if(data.format!=='deductrium-guided'||data.version!==1||!data.engine)throw Error('无法识别这份工作区备份的格式');data.book=cleanBook(data.book,data.engine)}
    }
    if(data)assertMode(savedMode(data.engine));
    staged={text,data};
    const preview=clear('import-preview');preview.hidden=false;
    append(preview,make('p',(name||'粘贴文本')+' · '+(data?'完整备份':'Deductrium 存档')+'。载入后将替换本机的'+modeName+'进度。'),button('确认载入',()=>busy(importStaged),'primary'));
    $('save-result').textContent='';
  }catch(e){staged=null;$('import-preview').hidden=true;$('save-result').textContent=e.message}
}
function importedSymbols(status,book){
  if(status.convertedDrafts)book.drafts=status.convertedDrafts;
  const changes=pairs=>pairs.map(([from,to])=>from+' → '+to).join('、');
  const isolated=status.isolatedMacros?.length;
  return (status.symbolChanges?.length?'旧档中有记号与教材的用法不同，已在原有公式中区分名称。'+changes(status.symbolChanges)+'。':'')+
    (status.renamedMacros?.length?'原版中的宏沿用原名，导学版中重名的规则已改名。'+changes(status.renamedMacros)+'。':'')+
    (isolated?'有 '+isolated+' 条旧宏无法用当前定义和引理重新推出原结论。原命令保留在「未通过复核的旧宏」表中，不能直接调用。':'');
}
async function importStaged(){
  const candidate=staged;
  if(!candidate)return;
  if(active&&!await save()){$('save-result').textContent='未载入。请先导出当前进度，再刷新页面。';return}
  if(candidate!==staged)return;
  const {data,text}=candidate, next=data?data.book:newBook();
  $('save-result').textContent='正在校验和恢复存档…';
  let status;
  try{status=data?await rpc('restore',{state:data.engine,drafts:next.drafts,importing:true}):await rpc('import',{code:text})}
  catch(e){$('save-result').textContent='未载入。'+e.message;return}
  if(!data){next.historical=(status.passed||[]).filter(id=>baseLibrary.byId.has(id));next.passed=(status.verified||[]).filter(id=>baseLibrary.byId.has(id));next.legacyTools=status.tools||[];baseLibrary.recover(next);
    if(status.mode==='creative')next.opened=sections.map(s=>s.id);
    const resume=baseLibrary.resumeAfterImport(next);
    next.section=resume.section;next.question=resume.id;
    next.layer='progress';next.preview=true;
  }
  if(activeSheet)closeSheet(false);
  clearGuideLink();clearReadingViews();
  const renameNote=importedSymbols(status,next);
  engineStatus=status;book=next;setReadingLibrary();recentTools=[];onlyMissing=false;indexScope=null;
  await restoreLocation();
  feedback=renameNote;workState=await rpc('snapshot');
  applyReaderWidth(book.readerWidth);
  engineStatus=await rpc('select',{id:book.question,preview:true});await presentLayer(book.layer);
  if(!active){activateWorkbench();await attachGuide()}
  renderPage();renderTarget();$('book').scrollTop=book.positions[book.section]||0;
  if(hintsState(current()).open)showSheet('hint-sheet');
  staged=null;$('import-preview').hidden=true;$('import-file').value='';$('import-text').value='';
  $('save-dialog').close();toast('存档已载入。'+renameNote);engineDirty=true;queueSave();
}
async function download(full){
  if(active)notePosition();
  let result;
  try{
    if(!active){
      const text=pausedBackup?JSON.stringify(pausedBackup):lastSavedText();
      if(!full||!text)throw Error('工作台尚未恢复。只能下载已读取的完整备份。');
      result={text};
    }else result=full?{text:JSON.stringify(backup(await rpc('snapshot')))}:await rpc('exportDetails');
  }
  catch(error){
    $('save-result').textContent=error.message;
    throw error;
  }
  const {text,note}=result;
  const blob=new Blob([text],{type:full?'application/json;charset=utf-8':'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download='deductrium-'+(creative?'creative-':'')+(full?'guided-':'original-')+new Date().toISOString().slice(0,10)+(full?'.json':'.txt');
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);$('save-result').textContent='已生成下载文件。'+(note||'');
}
async function init(){
  pauseWorkbench();
  const response=await fetch('data/catalog.json');if(!response.ok)throw Error('题库读取失败');
  baseLibrary=buildLibrary(await response.json(),sections,fsLesson,ttLesson);
  expandedLibrary=buildReadingLibrary(baseLibrary,()=>engineStatus.optional?.passed??[]);
  requiredSources=courseRequirements([...baseLibrary.byId.values()].filter(q=>!q.challenge).flatMap(requiredProofTools),regularTolls).proofs;
  for(const [line,q] of expandedLibrary.byLine)byLine.set(line,q);
  try{initialRecord=await loadBook()}catch(e){toast('未能读取本机进度，当前工作区仅供临时使用。请用文件备份。')}
  $('engine').src='workbench.html'+suffix;
}
let guideAttached=false,pendingGuide='';
async function openWorkbench(){
  if(initialRecord){
    if(!initialRecord.engine)throw Error('存档缺少工作台记录。');
    book=cleanBook(initialRecord.book,initialRecord.engine);
    workState=initialRecord.engine;
    initialRecord=null;
  }
  applyReaderWidth(book.readerWidth);
  // Restore the actual balance, purchased gates and tools before building
  // any exercise actions. A paid exercise can be the first page on reload.
  engineStatus=workState?await rpc('restore',{state:workState,drafts:book.drafts}):await rpc('status');
  const renameNote=importedSymbols(engineStatus,book);
  if(renameNote){feedback=renameNote;toast(renameNote)}
  setReadingLibrary();await restoreLocation();
  engineStatus=await rpc('select',{id:book.question,preview:!!workState});await presentLayer(book.layer);
  activateWorkbench();
  engineDirty=true;queueSave();
  if(guideAttached){renderTarget();await resumeGuide();return}
  renderPage();renderTarget();$('book').scrollTop=book.positions[book.section]||0;
  if(!workState)introduce(engineStatus.newTools||[],engineStatus);
  if(workState&&hintsState(current()).open&&book.layer!=='progress')showSheet('hint-sheet');
  await attachGuide();
}
// Another tab can send a link while a selection or frame reload is in
// progress. Keep just the latest URL. Never replay a button action or fee.
function followGuide(hash=location.hash){
  if(hash!==location.hash)return;
  pendingGuide=hash;
  return resumeGuide();
}
async function resumeGuide(){
  if(!pendingGuide||working||!active||leaving)return;
  const hash=pendingGuide;
  pendingGuide='';
  if(hash!==location.hash)return;
  const elective=electiveById.get(hash.slice(1));
  if(elective&&!extra.enabled()){toast('请先在「存档与设置」中开启「选修课与辅助工具」。');return}
  const line=/^#q-(\d+)$/.exec(hash);
  const q=elective??(line&&byLine.get(Number(line[1])));
  if(!q)return;
  if(activeSheet)closeSheet(false);
  await selectQuestion(q.id,true);
  goToQuestionIfDesktop(q);
}
async function attachGuide(){
  if(guideAttached)return;
  guideAttached=true;
  window.addEventListener('hashchange',event=>followGuide(new URL(event.newURL).hash));
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.data?.source!=='deductrium-guide'||event.source?.opener!==window)return;
    const {line,id}=event.data;
    const hash=electiveById.has(id)?'#'+id:byLine.has(line)?'#q-'+line:null;
    if(!hash)return;
    if(location.hash!==hash)location.hash=hash;else followGuide();
  });
  await followGuide();
}
$('open-index').onclick=$('chapter-link').onclick=()=>activeSheet==='library-dialog'?closeSheet():openIndex('toc');


for(const ch of chapters)$('route-chapter').add(new Option(ch.label+' · '+ch.title,ch.id));
for(const [key,title] of Object.entries(constructionKinds))$('route-kind').add(new Option(title,key));
$('route-kind').onchange=()=>renderUnlocks();
for(const tab of $('route-tabs').querySelectorAll('button'))tab.onclick=()=>{configureRoutes(null,tab.dataset.mode);renderUnlocks()};
$('route-chapter').onchange=()=>{routeScope=null;renderUnlocks()};

$('focus-desk').onclick=()=>{if(activeSheet)closeSheet(false);focusDesk(!document.body.classList.contains('focus-desk'))};
const splitter=$('splitter');
splitter.onpointerdown=e=>{
  if(e.button!==0)return;
  splitter.setPointerCapture(e.pointerId);document.body.classList.add('resizing');
};
splitter.onpointermove=e=>{
  if(splitter.hasPointerCapture(e.pointerId))applyReaderWidth(100*e.clientX/innerWidth);
};
splitter.onlostpointercapture=()=>{document.body.classList.remove('resizing');queueSave()};
splitter.ondblclick=()=>{applyReaderWidth(null);queueSave()};
splitter.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
  e.preventDefault();
  applyReaderWidth(e.key==='Home'?null:(book.readerWidth??33)+(e.key==='ArrowLeft'?-2:2));queueSave();
};
$('mobile-pane').onclick=()=>mobilePane(!document.body.classList.contains('mobile-desk'));
document.querySelectorAll('.side-sheet .close').forEach(b=>b.onclick=()=>closeSheet());
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!e.isComposing&&activeSheet&&!$('save-dialog').open){e.preventDefault();closeSheet()}
});
$('current-mode').textContent=modeName;
$('switch-mode').textContent='切换到'+otherName;
$('mode-description').textContent=creative?
  '全书和内置工具已开放，推理素无限。两种模式的进度和工作台分别保存。':
  '创造模式有独立存档，全书和内置工具开放，推理素无限。切换时会先保存当前进度。';
$('creative-options').hidden=!creative;
if(creative)document.title='创造模式 · '+document.title;
$('switch-mode').onclick=()=>busy(async()=>{
  notePosition();
  engineDirty=true;
  if(!await queueSave(true)){
    $('save-result').textContent='本地保存失败。请先导出完整备份，再刷新页面。';
    return;
  }
  location.assign(location.pathname+(creative?'':'?creative'));
});
async function changeCheat(enabled){
  if(!creative)return;
  engineStatus=await rpc('setCheat',{enabled});
  if($('cheat-warning').open)$('cheat-warning').close();
  $('save-dialog').close();
  renderTarget();
  engineDirty=true;
  if(await queueSave(true))toast(enabled?'一键完成已开启。':'一键完成已关闭。');
}

let completing=false;
async function completeQuestion(){
  const q=current();
  if(!engineStatus.cheat||!q)return;
  const modal=$('proof-progress');
  $('completion-progress').textContent='正在检查本题的定义和工具…';
  $('completion-cancel').disabled=false;
  completing=true;
  try{
    // Flush even if the workbench change notification is still queued.
    engineDirty=true;
    if(!await queueSave(true))throw Error('草稿未能保存，请先导出完整备份。');
    modal.showModal();
    // A restored preview may still have another question's lab active.
    if(book.preview){
      engineStatus=await rpc('select',{id:q.id});
      book.preview=false;
    }
    const layer=q.kind.startsWith('t')?'tt':'fs';
    if(book.layer!==layer)await presentLayer(layer);
    if($('completion-cancel').disabled)return;
    const {added,formal,status}=await rpc('complete',{id:q.id,title:qTitle(q)});
    engineStatus=status;
    if(!q.option&&!book.passed.includes(q.id))book.passed.push(q.id);
    if(formal)book.drafts[q.id]=await rpc('draft');
    feedback='已通过工作台验证。'+(formal?'推导已放入推理表。'+(added?'新增 '+added+' 条规则。':''):
      added?'已在类型笔记中补入 '+added+' 行。':'已使用笔记中现有的证明。');
    engineDirty=true;
    refreshStudyView();
    renderPage(true);renderTarget();
    await queueSave(true);
  }finally{completing=false;modal.close()}
}
function cancelCompletion(){
  $('completion-cancel').disabled=true;
  $('completion-progress').textContent='正在取消…';
  $('engine').contentWindow.postMessage({source:'guided-book',action:'cancelCompletion'},location.origin);
}
$('completion-cancel').onclick=cancelCompletion;
$('proof-progress').oncancel=e=>{e.preventDefault();cancelCompletion()};
$('cheat-switch').onclick=()=>{
  if(engineStatus.cheat)busy(()=>changeCheat(false));
  else{$('cheat-note').textContent='';showDialog('cheat-warning')}
};
$('cheat-backup').onclick=()=>busy(async()=>{
  await download(true);
  $('cheat-note').textContent='已生成开启前的完整备份。';
});
$('cheat-cancel').onclick=()=>$('cheat-warning').close();
$('cheat-confirm').onclick=()=>busy(async()=>{
  try{await changeCheat(true)}catch(e){$('cheat-note').textContent=e.message}
});
function openSettings(focusTime=false){
  // A close event is queued. Invalidate the previous file read even if
  // the reader has already reopened the dialog before that event arrives.
  if(!$('save-dialog').open)clearImport();
  extra.settings();
  const limit=$('timeSelect');
  limit.value=String((engineStatus.retryBudget??10000)/1000);
  $('cheat-switch').setAttribute('aria-checked',String(!!engineStatus.cheat));
  showDialog('save-dialog');
  if(focusTime){
    limit.focus();
    limit.scrollIntoView({block:'center'});
  }
}
$('open-save').onclick=()=>openSettings();
$('timeSelect').onchange=async event=>{
  const limit=event.currentTarget;
  limit.disabled=true;
  try{
    engineStatus.retryBudget=await rpc('setTypeTimeout',{ms:Number(limit.value)*1000});
    engineDirty=true;
    if(!await queueSave(true))$('save-result').textContent='时限已变更，本地保存失败。';
  }catch(error){
    limit.value=String((engineStatus.retryBudget??10000)/1000);
    $('save-result').textContent=error.message;
  }finally{limit.disabled=false}
};
document.querySelectorAll('dialog .close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d&&d.id!=='proof-progress'){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
$('open-favorites').onclick=()=>openIndex('saved');
document.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>busy(()=>{clearGuideLink();return presentLayer(b.dataset.layer)}));
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>setFilter(b.dataset.filter));
for(const tab of $('search-tabs').children)tab.onclick=()=>switchSearch(tab.dataset.search);
$('search').onclick=()=>{if(activeSheet!=='search-dialog')switchSearch('all')};
$('search').oninput=searchInput;
$('search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)searchInput()};
for(const filter of $('tool-categories').children)filter.onclick=()=>selectReferenceCategory(filter.dataset.category);
$('book').addEventListener('scroll',()=>{if(active){notePosition();queueSave()}},{passive:true});
$('import-file').onchange=async e=>{
  const file=e.target.files[0],version=clearImport();
  if(!file)return;
  e.target.value='';
  try{
    const text=await file.text();
    if(version===importVersion)stageImport(text,file.name);
  }catch{if(version===importVersion)$('save-result').textContent='文件读取失败，请重新选择存档。'}
};
$('import-text').oninput=clearImport;
$('save-dialog').addEventListener('close',event=>{if(!event.target.open)clearImport()});
$('import-paste').onclick=()=>stageImport($('import-text').value);
$('export-full').onclick=()=>busy(()=>download(true));$('export-old').onclick=()=>busy(()=>download(false));
// Settings read and modify workbench state. Wait for restoration, but keep
// backup and recovery controls accessible if initialization fails.
function startupError(e){
  $('sync').textContent='工作台未恢复';
  $('open-save').disabled=false;
  document.querySelector('main').inert=false;
  const page=clear('page');
  append(page,make('h1','未能打开研习手册'),make('p',e.message),make('p',pausedBackup||lastSavedText()?
    '已保留原进度。可在「存档与设置」中导出完整备份，或重新载入存档。':'请使用项目的启动脚本打开本地网页。'));
  console.error(e);
}
init().catch(startupError);

// Replay guides in survival, either as standalone recipes or consecutive checkpoints.
import {createRequire} from 'node:module';
import {installProfiler,referenceSource} from '../engine/profile-core.mjs';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {proofSources,meetsProof,requiredProofTools} from '../../guided/course/proof-unlocks.mjs';
import {extensionalityTools,experiment} from '../../guided/engine/tools-for.mjs';
import {explorationFor} from '../../guided/content/explorations.mjs';
import {typeSolutionFiles} from '../../guided/solutions/catalog.mjs';

const guided=new URL('../../guided/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('data/catalog.json',guided)));
// An isolated replay knows the requested tools, but has no route history.
// Reject tools for which every proof source needs this very gate. In a
// continuous replay the route check can also supply the actual earlier gates.
export function selfGatedTools(q,tools,passed){
 const line=q.sourceLine,required=requiredProofTools(q);
 return tools.filter(tool=>{
  if(required.includes(tool))return false;
  const sources=proofSources.filter(source=>source.tools.includes(tool));
  return sources.some(source=>source.lines.includes(line))&&
   !sources.some(source=>meetsProof(source,passed??new Set(source.lines.filter(n=>n!==line))));
 });
}
const markup=(await readFile(new URL('workbench.html',guided),'utf8')).replace('<script type="module" src="engine/bridge.js"></script>','');
export async function verifyTypeSolutions(entries,{report=()=>{},budget,only,lemmaTargets,continuousOrder,profile=false,reference=false}={}){
 if((profile||reference)&&(!only?.size||continuousOrder))throw Error('内核对照需要指定单独验算的题号');
 if(continuousOrder&&only)throw Error('连续工作台需要依次验证所有前置表');
 const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
 const browser=await chromium.launch({args:['--js-flags=--max-old-space-size=7168']}), errors={};
 try{
  const page=await browser.newPage();
  const crashed=new Promise((_,reject)=>page.once('crash',()=>reject(Error('类型工作台页面崩溃'))));
  await page.route('http://localhost/**',async route=>{
   const name=new URL(route.request().url()).pathname.slice(1);
   if(!name)return route.fulfill({body:markup,contentType:'text/html;charset=utf-8'});
   if(!name.endsWith('.js')&&!name.endsWith('.mjs'))return route.fulfill({status:404,body:''});
   const body=reference&&await referenceSource(name);
   if(body)return route.fulfill({body,contentType:'text/javascript;charset=utf-8'});
   return route.fulfill({path:fileURLToPath(new URL(name,guided)),contentType:'text/javascript;charset=utf-8'});
  });
  await page.goto('http://localhost/');
  const timing=profile||reference||process.argv.includes('--timing');
  if(profile||reference){
    console.log('CORE '+(reference?'reference':'guided'));
    await page.evaluate(installProfiler);
  }
  if(timing)page.on('console',msg=>{if(msg.text().startsWith('TIMING '))console.log(msg.text());});
  await page.evaluate(async timing=>{
    const {TTGui}=await import('/engine/tt/gui.js'),{Unlocks}=await import('/engine/unlocks.js'),{Core}=await import('/engine/tt/core.js');
    const template=document.body.cloneNode(true);
    let notebook;
    window.replay=({q,entry,budget,permitted,keepNotebook})=>{
      if(!keepNotebook||!notebook){
        document.body.replaceWith(template.cloneNode(true));
        const gui=new TTGui(false,true),gate=new Unlocks();
        gate.ttGui=gui;gate.rewards=[];
        notebook={gui,gate};
      }
      const {gui,gate}=notebook;
      const isTT=id=>/^(tt|ttrans|pred_succ|succ_pred|LEM|disable)/.test(id);
      const listed=[...new Set([...entry.priorTools||[],...entry.tools||[]])];
      if(permitted){
        const blocked=listed.filter(id=>!permitted.includes(id));
        if(blocked.length)return '外延实验未开放 '+blocked.join(' ');
      }
      const grants=listed.filter(id=>!gate.rewards.includes(id));
      gate.rewards=[...new Set([...gate.rewards,...listed])];
      for(const id of grants)if(isTT(id))gate.grant(id);
      if(permitted){gui.unlock('eq.happly');gate.grant('disablefnext');gate.grant(entry.route==='ua'?'disableI':'disableua');}
      gui.updateTypeList(gui.unlockedTypes);
      const rows=entry.sections.flatMap(s=>s.commands);
      Core.timeout=budget??entry.budget??10000;
      const measured=window.profileCore?.(gui.core,['checkType','registConstType']);
      const times=[],begin=performance.now();
      for(let i=0;i<rows.length;i++){
        gui.updateInhabitList();
        const input=gui.getInhabitatArray().at(-1);
        input.value=rows[i];
        const start=performance.now();
        input.onblur({batch:true});
        if(timing){
          const ms=performance.now()-start;
          times.push(ms);
          if(ms>1000)console.log('TIMING ROW '+JSON.stringify({line:q.sourceLine,index:i,ms,cmd:rows[i].slice(0,60)}));
        }
        if(!input.verifiedAst||input.dataset.schematic||input.parentElement.classList.contains('infering'))return '第 '+(i+1)+' 行 '+input.parentElement.textContent.slice(-420);
      }
      // Even a solved gate can leave an earlier definition with pending
      // constraints. It then forces rechecking the notebook at every gate.
      const pending=gui.firstDeferredRow();
      if(pending>=0)return '笔记第 '+(pending+1)+' 行仍有待解的类型约束';
      const target=entry.refutation?'not ('+q.target+')':q.target;
      const checkAt=performance.now();
      const pass=q.kind==='t:='?gui.queryDefPuzzle(q.name.slice(2)):gui.queryType(target,true);
      if(timing){
        const end=performance.now(),slow=Math.max(0,...times),worst=times.indexOf(slow);
        console.log('TIMING '+JSON.stringify({line:q.sourceLine,pass,...measured?.(),total:end-begin,gate:end-checkAt,slow,worst,cmd:rows[worst]?.slice(0,100),rows:rows.length}));
      }
      if(pass)return '';
      return '题目验关失败';
    };
  },timing);
  const stages=continuousOrder?continuousOrder.map(stage=>typeof stage==='number'?{line:stage,entry:entries[stage]}:stage):
    Object.entries(entries).map(([line,entry])=>({line:Number(line),entry}));
  for(const {line,entry,lemmaTarget,resetNotebook} of stages){
    if((!continuousOrder&&!entry.sections?.length)||only&&!only.has(line))continue;
    const q=catalog.find(q=>q.sourceLine===line);
    if(entry.refutation&&!(q?.kind==='t'&&explorationFor(q)))throw Error('反证只适用于另行标出的类型探索题 '+line);
    const forbidden=selfGatedTools(q,entry.tools||[]);
    const permitted=experiment(q)==='extensionality'?[...extensionalityTools(entry.route||'I')]:null;
    const keepNotebook=Boolean(continuousOrder)&&!resetNotebook;
    if(keepNotebook&&permitted)throw Error('隔离实验不能共用普通工作台 '+line);
    const lemma=lemmaTarget??lemmaTargets?.get(line);
    const goal=lemma?{...q,kind:'t',target:lemma}:q;
    const err=forbidden.length?'使用本题尚未获得的奖励 '+forbidden.join(' '):await Promise.race([crashed,page.evaluate(input=>window.replay(input),{q:goal,entry,budget,permitted,keepNotebook})]);
    if(err)errors[line]=err;
    report(line,err);
    if(err&&keepNotebook)break;
  }
 }finally{await browser.close();}
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const profile=process.argv.includes('--profile-core'),reference=process.argv.includes('--reference-core');
 const budget=process.argv.includes('--default-budget')?10000:undefined;
 const [source,...ids]=process.argv.slice(2).filter(arg=>!['--timing','--profile-core','--reference-core','--default-budget'].includes(arg));
 const files=source==='--all'||!source?typeSolutionFiles.map(name=>new URL('solutions/types/'+name+'.json',guided)):[source];
 const entries=Object.assign({},...await Promise.all(files.map(async file=>JSON.parse(await readFile(file,'utf8')))));
 for(const id of ids)if(!entries[id]?.sections?.length)throw Error('没有完整类型攻略 '+id);
 const errors=await verifyTypeSolutions(entries,{profile,reference,budget,only:ids.length?new Set(ids.map(Number)):null,report:(n,err)=>console.log(err?'FAIL '+n+' '+err:'PASS '+n)});
 process.exitCode=Object.keys(errors).length?1:0;
}

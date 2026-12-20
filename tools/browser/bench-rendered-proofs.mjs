import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {courseSyntax} from '../../guided/engine/tt/notebook-judge.js';
import {guide} from '../fixtures/continuous-guide.mjs';
import {proofPlans} from '../../guided/solutions/proof-plan.mjs';

// Run from the repository root, with a fresh creative page per proof.
// The all-types sweep reuses the page but restores the empty notebook.
const plans=proofPlans(guide);
const [which,...args]=process.argv.slice(2);
const guided=which==='guided',click=args.includes('--click'),all=args.includes('--all-types');
const selected=args.filter(a=>!a.startsWith('--')).map(Number);
if(!['guided','original'].includes(which)||!guided&&(click||all)||(!all&&!selected.length)||selected.some(line=>!plans.has(line)))
    throw Error('Expected guided [--click] lines..., guided --all-types or original lines...');
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const url='http://proof.test/';
const root=new URL('../../'+(guided?'guided/':'original/deductrium-20261212/deductrium-main/'),import.meta.url);
const browser=await chromium.launch();
const emit=data=>console.log(JSON.stringify(data));
async function open(){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.on('pageerror',e=>{process.exitCode=1;emit({err:e.message.slice(0,130)})});
 page.on('dialog',async d=>{emit({dialog:d.message().slice(0,90)});await d.dismiss()});
 await page.route(url+'**',r=>{
  const path=new URL(r.request().url()).pathname.slice(1);
  const file=fileURLToPath(new URL(path,root));
  const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[path.split('.').at(-1)];
  if(!mime)return r.abort();
  // Observe job duration inside the worker, excluding transport and display.
  if(path==='engine/tt/notebook-worker.js'){
    const code=readFileSync(file,'utf8').replace('Core.timeout=data.budget;', 'Core.timeout=data.budget;const then=performance.now();')
      .replace('self.postMessage({result,definition,','self.postMessage({spent:performance.now()-then,source:data.source,budget:data.budget,result,definition,');
    return r.fulfill({body:code,contentType:mime});
  }
  // Only expose the live GUI instances in the test pages.
  if(path==='js/game.js'||path==='engine/bridge.js'){
   const source=readFileSync(file,'utf8').replace('new Game;', 'window.game=new Game;')
        .replace('fs=createClassicGUI(creative);','window.f=fs=createClassicGUI(creative);')
        .replace('tt=new TTGui(creative,true);','window.t=tt=new TTGui(creative,true);');
   return r.fulfill({body:source,contentType:mime});
  }
  return r.fulfill({path:file,contentType:mime}).catch(()=>r.abort());
 });
 await page.goto(url+'index.html?creative');
 if(guided)await page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
 if(guided)await page.evaluate(()=>window.sendToEngine=msg=>document.getElementById('engine').contentWindow.postMessage(msg,location.origin));
 const frame=guided?page.frames()[1]:page.mainFrame();
 await frame.evaluate(guided=>{
    const el=id=>document.getElementById(id);
    window.times=[];
    const WorkerBase=window.Worker;
    window.Worker=class extends WorkerBase{
       constructor(...a){super(...a);this.addEventListener('message',({data})=>{if(data?.spent!=null)times.push([Math.round(data.spent),data.source.slice(0,34),data.budget])})}
    };
    window.g=guided;window.el=el;
    window.paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()))));
    window.enter=(a,v)=>{a.value=v;a.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));};
    if(!guided){window.f=game.fsGui;window.t=game.ttGui;document.querySelectorAll('#panel>button')[1].click()}
    window.modeTT=async()=>{
        if(guided)await window.rpc('layer',{layer:'tt'});
        else document.querySelectorAll('#panel>button')[2].click()
    };
    window.rpc=(action,args={})=>new Promise((resolve,reject)=>{
        const requestId='test'+Math.random(),host=parent;
        function receive({data}){
          if(data?.requestId!==requestId)return;
          host.removeEventListener('message',receive);
          data.ok?resolve(data.value):reject(Error(data.error));
        }
        host.addEventListener('message',receive);
        host.sendToEngine({source:'guided-book',requestId,action,...args});
    });
 },guided);
 return {page,frame};
}
// Load identical rows, recheck in order, then test the goal. Both panels
// are visible during checking. Paint is a pair of animation frames.
async function runTypes(frame,q,rows){
 return frame.evaluate(async({q,rows,seconds})=>{
   if(!g&&seconds){
     el('timeSelect').value=String(seconds);el('timeSelect').dispatchEvent(new Event('change'));
   }
   const parser=await import(g?'/engine/tt/savesparser.js':'/js/tt/savesparser.js');
   const raw=g?await rpc('snapshot'):null;
   const payload=JSON.stringify(rows);
   if(g)Object.assign(raw.current,{tt:payload,id:q.id,layer:'tt',ttFolders:undefined});
   await paint();
   const start=performance.now();
   if(g)await rpc('restore',{state:raw});
   else{
      new parser.SavesParser().deserialize(t,payload);
      await modeTT();
      const r=t.getInhabitatArray();
      if(r.length!==rows.length)throw Error('got '+r.length+' rows');
      r[0].onblur({updateDefs:true});
   }
   const flush=async()=>{
     while(t.inhabitList.querySelector('.wrapper.pending'))await new Promise(r=>setTimeout(r,15));
     return paint();
   };
   const ready=await flush();
   const all=t.getInhabitatArray();
   const bad=all.filter(m=>m.parentElement.matches('.error,.infering,.timed-out'));
   const error=bad.length?[all.indexOf(bad[0])+1,bad[0].parentElement.textContent.slice(-105)]:null;
   const query=()=>q.kind==='t'?t.queryType(q.target,true):t.queryDefPuzzle(q.name.slice(2));
   const checked=!bad.length&&(g?await rpc('check',{id:q.id}):query());
   const done=await paint();
   const data={limit:g?(await rpc('status')).retryBudget/1000:Number(el('timeSelect').value),slow:times.sort((a,b)=>b[0]-a[0]).slice(0,2),n:all.length,renderMs:Math.round(ready-start),totalMs:Math.round(done-start),error,errors:bad.length,checked,
     visible:el('inhabit-list').offsetHeight>0};
   if(!bad.length&&checked&&g){
     const edit=performance.now();
     all[0].value+=' ';
     all[0].onblur({updateDefs:true});
     const end=await flush();
     data.prefixEditMs=Math.round(end-edit);
     data.rechecked=await rpc('check',{id:q.id});
   }
   return data;
 },{q,rows,seconds:Number(process.env.BUDGET)});
}
// Enter each command on its own. A new table starts with no premises.
// Do not charge human typing delays or a separate frame for each keystroke.
async function runFormal(frame,q,units){
 const sheets=units.map(u=>({commands:u.sheet.commands,from:u.line,expected:u.sheet.results.at(-1).replace(/^录得 /,'')}));
 return frame.evaluate(async({q,sheets})=>{
    const a=el('action-input'),fs=f.formalSystem;
    if(g)await rpc('select',{id:q.id});
    const total=sheets.reduce((s,x)=>s+x.commands.length,0);
    const title=d=>f.cmd.astparser.stringifyTight(d.value);
    let commands=0,fromMs=null,last=0,painted=0;
    const start=await paint();
    for(const s of sheets){
       if(fromMs===null&&s.from===q.sourceLine)fromMs=performance.now()-start;
       if(fs.propositions.length)enter(a,'clear');
       for(const command of s.commands){
          enter(a,command);
          if(f.cmd.cmdBuffer[0]==='hyp'&&command.startsWith('hyp '))a.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
          if(f.cmd.cmdBuffer.length)throw Error('pending at '+(commands+1)+' '+command+' '+el('hint').innerText.slice(0,90));
          commands++;
       }
       const end=s.commands.at(-1);
       const obj=/^(m |mcpt )/.test(end)?fs.deductions[end.split(' ').at(-1)]:fs.propositions.at(-1);
       if(!obj||title(obj)!==s.expected)throw Error('Unexpected end at '+commands+'/'+total+' '+end+' '+el('hint').innerText.slice(0,85));
       if(performance.now()-last>=160){
          await paint();last=performance.now();painted++;
       }
    }
    const done=await paint();
    const target=f.cmd.astparser.stringifyTight(f.cmd.astparser.parse(q.target));
    const checked=g?await rpc('check',{id:q.id}):q.kind==='d'?Object.values(fs.deductions).some(d=>d.from.endsWith('*')&&title(d)===target):fs.propositions.some(p=>title(p)===target);
    const data={total,sheets:sheets.length,painted,checked,visible:el('action-input').offsetHeight>0,totalMs:Math.round(done-start),ownMs:Math.round(done-start-fromMs)};
    return data;
 },{q,sheets});
}
async function allTypes(){
 const {page,frame}=await open();
 try{
   const clean=await frame.evaluate(async()=>{await rpc('setCheat',{enabled:true});return rpc('snapshot')});
   const results=[],fail=[];
   for(const [line,{q,formal}] of plans){
     if(formal)continue;
     try{
       const r=await frame.evaluate(async({q,clean})=>{
         await rpc('restore',{state:clean});await rpc('select',{id:q.id});
         times.length=0;
         const t=performance.now();
         const {status}=await rpc('complete',{id:q.id,title:q.title});
         const ms=Math.round(await paint()-t);
         if(!status.verified.includes(q.id))throw Error('gate rejected the proof');
         return {line:q.sourceLine,ms,n:times.length,max:times.sort((a,b)=>b[0]-a[0])[0]||[0],special:times.filter(t=>t[2]>10000).length};
       },{q,clean});
       results.push(r);if(results.length%50===0)emit({n:results.length})
     }catch(error){fail.push([line,String(error).slice(0,130)])}
   }
   if(fail.length)process.exitCode=1;
   emit({count:results.length,errors:fail,rows:results.reduce((n,a)=>n+a.n,0),special:results.reduce((n,a)=>n+a.special,0),slowest:results.sort((a,b)=>b.max[0]-a.max[0]).slice(0,5),longest:results.sort((a,b)=>b.ms-a.ms).slice(0,3)});
 }finally{await page.close()}
}
// Count direct and nested references in recorded proofs. Rename the
// most-used macro in both directions and recheck after every change.
async function runClick(page,frame,q){
 await page.evaluate(line=>location.hash='#q-'+line,q.sourceLine);
 await page.waitForFunction(line=>document.querySelector('#guide-link').hash==='#q-'+line&&!document.body.hasAttribute('aria-busy'),q.sourceLine);
 await page.locator('#open-save').click();await page.locator('#cheat-switch').click();await page.locator('#cheat-confirm').click();
 await page.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
 const measured=await page.evaluate(async()=>{
   const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(performance.now()))));
   const start=await paint(); document.querySelector('.complete-question').click();
   while(document.body.hasAttribute('aria-busy'))await new Promise(r=>setTimeout(r,10));
   const end=await paint(),msg=document.querySelector('#target .feedback')?.innerText;
   return {clickMs:Math.round(end-start),msg};
 });
 if(!measured.msg?.includes('已通过工作台验证'))throw Error(measured.msg);
 if(q.kind.startsWith('t'))return measured;
 const rename=await frame.evaluate(async q=>{
   const sys=f.formalSystem;
   const macros=()=>Object.entries(sys.deductions).filter(([key,r])=>r.from==='录制*'&&f.deductions.includes(key)&&!sys.renameError(key));
   const tally=()=>{
     const count={};
     for(const [,m] of macros())for(const step of m.steps||[]){
        const atoms=[];sys.getAtomDeductionTokens(step.deductionIdx,atoms);
        for(const name of atoms)count[name]=(count[name]||0)+1;
     }
     return count;
   };
   const counts=tally(),rules=macros().sort(([a],[b])=>(counts[b]||0)-(counts[a]||0)),number=rules.length;
   if(!number)return {};
   const name=rules[0][0],refs=counts[name],alt='BenchRenamed99';
   const elapsed=[];
   for(const [old,updated] of [[name,alt],[alt,name],[name,alt],[alt,name]]){
      const start=await paint();
      enter(el('action-input'),'rename '+old+' '+updated);
      const finished=performance.now(),end=await paint();
      if(!sys.deductions[updated]||sys.deductions[old]||tally()[updated]!==refs||tally()[old])throw Error('rename did not persist '+el('hint').textContent.slice(0,80));
      if(!await rpc('check',{id:q.id}))throw Error('check failed after rename');
      elapsed.push([Math.round(finished-start),Math.round(end-start)]);
   }
   return {name,refs,number,elapsed};
 },q);
 return {...measured,rename};
}

try{
 if(all)await allTypes();
 else for(const line of selected){
   const {page,frame}=await open();
   const {q,units,formal}=plans.get(line);
   const start=Date.now();
   try{
     const r=await Promise.race([click?runClick(page,frame,q):formal?runFormal(frame,q,units):runTypes(frame,q,units.map(u=>courseSyntax(u.command))),
         new Promise((_,reject)=>setTimeout(()=>reject(Error('exceeded deadline')),Number(process.env.MAX_MS||90000)).unref())]);
     if(r.checked===false||r.visible===false||r.rechecked===false)process.exitCode=1;
     emit({which,line,title:q.title,...r});
   }catch(e){process.exitCode=1;emit({which,line,elapsed:Date.now()-start,err:e.message.slice(0,390)})}
   finally{await page.close()}
 }
}finally{await browser.close()}

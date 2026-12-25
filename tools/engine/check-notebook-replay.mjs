import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json'};
const server=createServer(async(req,res)=>{
  try{
    if(req.url==='/'){
      res.setHeader('Content-Type','text/html');
      res.end('<style>body{margin:0}iframe{width:100vw;height:100vh;border:0}</style><iframe src="/workbench.html"></iframe>');
      return;
    }
    const file=new URL('.'+req.url,new URL('../../guided/',import.meta.url));
    res.setHeader('Content-Type',mime[file.pathname.match(/\.[^.]+$/)?.[0]]||'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    if(window===parent)return;
    const NativeWorker=window.Worker;
    const held=[];
    window.replayTest={hold:true,held,sources:[],replacement:null,release(){
      this.hold=false;
      for(const deliver of held.splice(0))deliver();
    }};
    window.Worker=class extends NativeWorker{
      postMessage(data){
        const replay=window.replayTest;
        if(data.source)replay.sources.push(data.source);
        if(replay.replacement && data.source===replay.replacement.source){
          data={...data,source:replay.replacement.with};
          replay.replacement=null;
        }
        super.postMessage(data);
      }
      set onmessage(callback){
        super.onmessage=event=>{
          const deliver=()=>callback(event);
          if(window.replayTest.hold)held.push(deliver);
          else deliver();
        };
      }
    };
  });
  await page.goto('http://127.0.0.1:'+server.address().port);
  const frame=page.frameLocator('iframe');
  const rpc=(action,params={})=>page.evaluate(({action,params})=>new Promise((resolve,reject)=>{
    const target=document.querySelector('iframe').contentWindow,requestId=crypto.randomUUID();
    function receive({data}){
      if(data?.requestId!==requestId)return;
      removeEventListener('message',receive);
      if(data.ok)resolve(data.value);else reject(new Error(data.error));
    }
    addEventListener('message',receive);
    target.postMessage({source:'guided-book',requestId,action,...params},location.origin);
  }),{action,params});
  await frame.locator('#panel-1.show').waitFor();
  const initial=await rpc('snapshot');
  const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
  const {toolsFor}=await import('../fixtures/proof-fixture-tools.mjs');
  const fin=catalog.find(question=>question.id===':=Fin');
  const global=structuredClone(initial.current.global);
  global[0]=[...new Set([...global[0],...toolsFor(fin)])];
  const restore=tt=>rpc('restore',{state:{...initial,current:{...initial.current,global,layer:'tt',tt:JSON.stringify(tt)}}});
  const notebook=page.frames()[1];
  const rows=frame.locator('#inhabit-list > .wrapper');
  const settle=()=>notebook.waitForFunction(()=>!document.querySelector('#inhabit-list > .wrapper.pending') &&
    !document.querySelector('#tt-status').textContent.startsWith('正在复核'));
  const statuses=()=>rows.evaluateAll(elements=>elements.map(el=>
    el.classList.contains('error')?'error':el.classList.contains('infering')?'incomplete':'ok'));
  const pendingResult=()=>notebook.waitForFunction(()=>window.replayTest.held.length);
  const release=()=>notebook.evaluate(()=>window.replayTest.release());
  const sent=()=>notebook.evaluate(()=>window.replayTest.sources);
  const retry=async()=>{
    const retryButton=frame.locator('#retry');
    await notebook.evaluate(()=>window.replayTest.sources.length=0);
    await retryButton.click();
    await notebook.waitForFunction(()=>window.replayTest.sources.length>0);
    await settle();
  };
  const edit=async(index,source)=>{
    const row=rows.nth(index);
    await row.locator('.inhabitat-div').click();
    const input=row.locator('textarea');
    await input.fill(source);
    await input.press('Enter');
  };
  const validFin='Fin := ind_nat (Lx:nat.U) False (Ln:nat.La:U.a+True)';
  const invalidFin='Fin := Ln:nat.True';

  await restore([invalidFin,'Fin 0 === False','missing := ?p : False','missing : False','true : False','true : True']);
  await pendingResult();
  await release();
  await settle();
  assert.deepEqual(await statuses(),['error','error','incomplete','incomplete','error','ok']);

  await notebook.evaluate(()=>window.replayTest.hold=true);
  await restore([invalidFin,'Fin 0 === False']);
  await pendingResult();
  await edit(0,validFin);
  await release();
  await settle();
  assert.deepEqual(await statuses(),['ok','ok'],await frame.locator('#inhabit-list').innerText());

  // A new worker must load the checked prefix when only a later pending row changes.
  await notebook.evaluate(()=>window.replayTest.hold=true);
  await restore([validFin,'Fin 0 === True','Fin 0 === False']);
  await pendingResult();
  await notebook.evaluate(()=>window.replayTest.held.shift()());
  await pendingResult();
  await edit(1,'Fin 0 === False');
  await release();
  await settle();
  assert.deepEqual(await statuses(),['ok','ok','ok']);

  // While the first result is held, changing the suffix must keep its check alive.
  await notebook.evaluate(()=>{
    window.replayTest.hold=true;
    window.replayTest.sources.length=0;
  });
  await restore([validFin,'Fin 0 === True','false : False']);
  await pendingResult();
  await edit(1,'Fin 0 === False');
  await frame.locator('#add-btn').click();
  const appended=rows.last().locator('textarea');
  await appended.fill('true : True');
  await appended.press('Enter');
  await edit(2,'');
  assert.equal(await rows.count(),3);
  assert.match(await frame.locator('#tt-status').textContent(),/^正在复核/);
  await release();
  await settle();
  assert.deepEqual(await statuses(),['ok','ok','ok']);
  const sentDuringEdit=await sent();
  for(const source of [validFin,'Fin 0 === False','true : True']){
    assert.equal(sentDuringEdit.filter(text=>text===source).length,1,source);
  }

  await notebook.evaluate(()=>window.replayTest.hold=true);
  await restore([validFin,'Fin 0 === False']);
  await pendingResult();
  await restore(['Fin 0 === False','true : True']);
  await release();
  await settle();
  assert.deepEqual(await statuses(),['error','ok']);

  await restore(['true : False','true : True']);
  await settle();
  assert.deepEqual(await statuses(),['error','ok']);
  await retry();
  assert.deepEqual(await statuses(),['error','ok']);
  assert.deepEqual(await sent(),['true : False']);

  // Simulate a definition that fails the first check but is valid on retry.
  // The worker still obtains both results through the old kernel.
  await notebook.evaluate(({source,withSource})=>{
    window.replayTest.replacement={source,with:withSource};
  },{source:validFin,withSource:invalidFin});
  await restore([validFin,'Fin 0 === False','true : True']);
  await settle();
  assert.deepEqual(await statuses(),['error','error','ok']);
  await retry();
  assert.deepEqual(await statuses(),['ok','ok','ok']);
  assert.deepEqual(await sent(),[validFin,'Fin 0 === False','true : True']);

  const summary=frame.locator('#tt-status'),retryButton=frame.locator('#retry');
  // A synchronous edit of the last row does not start another worker.
  await restore(['a := true','a : True']);
  await settle();
  await edit(0,'a := 0');
  await settle();
  assert.deepEqual(await statuses(),['ok','error']);
  assert.match(await summary.textContent(),/1 行有误/);
  assert(await retryButton.isVisible());
  await edit(1,'a : nat');
  assert.deepEqual(await statuses(),['ok','ok']);
  assert.match(await summary.textContent(),/^全部通过。$/);
  assert(await retryButton.isHidden());

  // Advance only the editor clock during blur. The real checker times out,
  // then the worker checks the same unmodified definition at the new limit.
  await frame.locator('#add-btn').click();
  await appended.fill(validFin);
  await appended.evaluate(input=>{
    const now=Date.now;
    let time=now();
    try{
      Date.now=()=>time+=11000;
      input.blur();
    }finally{Date.now=now;}
  });
  assert(await rows.last().evaluate(row=>row.matches('.error.timed-out')));
  assert.match(await summary.textContent(),/1 行超时/);
  assert(await retryButton.isVisible());
  assert.equal((await rpc('status')).retryBudget,10000);
  const request=page.evaluate(()=>new Promise(resolve=>window.addEventListener('message',function listen(e){
    if(e.data?.action!=='editTimeout')return;
    window.removeEventListener('message',listen);resolve(true);
  })));
  await rows.last().getByRole('button',{name:'修改超时'}).click();
  assert(await request);
  await assert.rejects(rpc('setTypeTimeout',{ms:-1}),/有效/);
  await rpc('setTypeTimeout',{ms:60000});
  await retry();
  assert.deepEqual(await sent(),[validFin]);
  assert.deepEqual(await statuses(),['ok','ok','ok']);
  assert.match(await summary.textContent(),/本轮复核 1 行.*全部通过/);
  assert(await retryButton.isHidden());
  assert.equal((await rpc('status')).retryBudget,60000);
  assert.equal(await frame.getByRole('button',{name:'修改超时'}).count(),0);

  // Removing a suffix in the organizer leaves no later rows to replay.
  await restore(['true : True','true : False','missing := ?p : False','missing : False']);
  await settle();
  assert.match(await summary.textContent(),/1 行有误，2 行待补全/);
  await frame.getByRole('button',{name:'整理证明',exact:true}).click();
  const entries=frame.locator('.type-folder-files [role=option]');
  await entries.nth(1).click();
  await entries.last().click({modifiers:['Shift']});
  await summary.evaluate(output=>{
    window.replayTest.updates=0;
    new MutationObserver(records=>window.replayTest.updates+=records.length).observe(output,{childList:true});
  });
  page.once('dialog',dialog=>dialog.accept());
  await frame.getByRole('button',{name:'删除所选证明行'}).click();
  assert.deepEqual(await statuses(),['ok']);
  assert.equal(await notebook.evaluate(()=>window.replayTest.updates),1);
  assert.equal(await summary.textContent(),'全部通过。');
  assert(await retryButton.isHidden());

  // Creative notebooks allow arbitrary local definitions. The two commands
  // below are well typed even for a constant code_nat, but the course goal
  // refers to the natural-number comparison defined in the preceding lesson.
  await notebook.goto(new URL('/workbench.html?creative',page.url()).href);
  await frame.locator('#panel-1.show').waitFor();
  await release();
  const creative=await rpc('snapshot');
  assert.equal(creative.current.mode,'creative');
  const proofs=JSON.parse(await readFile(new URL('../../guided/data/tt-proofs.json',import.meta.url),'utf8'));
  const comparison=catalog.find(q=>q.sourceLine===1438);
  const encoding=catalog.find(q=>q.sourceLine===1440);
  const submit=async({id})=>{
    await rpc('select',{id});
    return rpc('check',{id,explain:true});
  };
  const loadComparison=async(state,lines)=>{
    await rpc('restore',{state:{...state,current:{...state.current,layer:'tt',tt:JSON.stringify(lines)}}});
    await settle();
    assert.deepEqual(await statuses(),lines.map(()=>'ok'));
  };
  await loadComparison(creative,[
    proofs[1438],
    'natDiag := ind_nat (Ln:nat.code_nat n n) true (Ln:nat.Lh:code_nat n n.h)',
    '(Lx:nat.Ly:nat.Lp:x=y.trans (Lk:nat.code_nat x k) p (natDiag x)) : ('+encoding.target+')'
  ]);
  assert.equal(await submit(comparison),true);
  assert.equal(await submit(encoding),true);
  const accepted=await rpc('status');
  assert(accepted.verified.includes(encoding.id));
  const historical=await rpc('snapshot');
  await loadComparison(historical,[
    'code_nat := Lx:nat.Ly:nat.True',
    '(Lx:nat.Ly:nat.Lp:x=y.true) : ('+encoding.target+')'
  ]);
  const invalid=await submit(encoding);
  assert.equal(invalid.passed,false);
  assert.match(invalid.reason,/code_nat 0 1.*False/);
  const rechecked=await rpc('status');
  for(const {id} of [comparison,encoding]){
    assert(rechecked.passed.includes(id));
    assert(!rechecked.verified.includes(id));
  }

  // In creative mode a row can typecheck without a puzzle check. The
  // actual submission must still run the calculations in a fresh worker.
  const choose=catalog.find(q=>q.sourceLine===1678);
  await loadComparison(creative,['Combin := Ln:nat.Lk:nat.1']);
  const badChoice=await submit(choose);
  assert.equal(badChoice.passed,false);
  assert.match(badChoice.reason,/Combin 0 1.*0/);
  await loadComparison(creative,[proofs[1678].replace('Combin','byRow'),'Combin := byRow']);
  await rpc('select',{id:choose.id});
  await notebook.evaluate(()=>window.replayTest.hold=true);
  const late=rpc('check',{id:choose.id,explain:true});
  await pendingResult();
  const denied=assert.rejects(late,/笔记已变动/);
  await notebook.evaluate(()=>{
    document.querySelector('#inhabit-list .type-source').value='byRow := Ln:nat.Lk:nat.0';
  });
  await release();
  await denied;
  assert(!(await rpc('status')).passed.includes(choose.id));
  await loadComparison(creative,[proofs[1678].replace('Combin','byRow'),'Combin := byRow']);
  assert.equal(await submit(choose),true);

  assert.deepEqual(errors,[]);
  console.log('Notebook replay passed dependency checks, pending edits, snapshot replacement, direct edits, timeout retries and named prerequisite rechecks');
}finally{
  await browser.close();server.close();
}

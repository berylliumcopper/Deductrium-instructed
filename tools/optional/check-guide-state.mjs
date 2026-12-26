import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
const base=new URL('../../guided/',import.meta.url);
try{
  const context=await browser.newContext();
  const errors=[];
  context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
  await context.route('http://guide.test/**',route=>{
    const path=new URL(route.request().url()).pathname.slice(1);
    if(!path)return route.fulfill({body:'<!doctype html>',contentType:'text/html'});
    return route.fulfill({path:fileURLToPath(new URL(path,base)),contentType:'text/javascript'});
  });
  async function open(creative=false){
    const p=await context.newPage();
    await p.goto('http://guide.test/'+(creative?'?creative':''));
    await p.evaluate(async()=>{
      window.storage=await import('/app/storage.mjs');
      const {watchGuideOptions}=await import('/app/guide-options.mjs');
      window.events=[];
      window.watch=()=>watchGuideOptions(enabled=>events.push(enabled));
      window.inspect=()=>new Promise((resolve,reject)=>{
        const request=indexedDB.open('deductrium-guide',1);
        request.onsuccess=()=>{
          const db=request.result,tx=db.transaction('data'),s=tx.objectStore('data');
          const keys=s.getAllKeys(),values=s.getAll();
          tx.oncomplete=()=>resolve(Object.fromEntries(keys.result.map((k,i)=>[k,values.result[i]])));
          tx.onabort=()=>reject(tx.error);
          db.close();
        };
        request.onerror=()=>reject(request.error);
      });
    });
    return p;
  }
  const normal=await open(),creative=await open(true);
  const enabled=p=>p.evaluate(()=>storage.readGuideOptions());
  const inspect=p=>p.evaluate(()=>window.inspect());
  assert.equal(await enabled(normal),false);
  assert.deepEqual(await normal.evaluate(()=>indexedDB.databases()),[]);

  // A pre-split notebook. Its newest exit save belongs to a creative session,
  // despite having a survival lab open. A later stale exit must be ignored.
  const legacy={engine:{base:{mode:'creative'},current:{mode:'survival'},options:{courses:true}}};
  const data={
    current:{engine:{current:{mode:'survival'}}},revision:'pending',
    'exit/a':{base:0,writing:'pending',id:'a',record:legacy},
    'exit/b':{base:'pending',id:'b',record:{engine:{options:{enabled:false}}}}
  };
  await normal.evaluate(data=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('deductrium-guide',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('data');
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('data','readwrite'),s=tx.objectStore('data');
      for(const [key,value] of Object.entries(data))s.put(value,key);
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
      db.close();
    };
    request.onerror=()=>reject(request.error);
  }),data);
  assert.equal(await normal.evaluate(()=>watch()),false);
  assert.equal(await creative.evaluate(()=>watch()),true);
  assert.deepEqual(await inspect(normal),data);
  const writer=await open(true),stale=await open(true);
  assert.deepEqual(await writer.evaluate(()=>storage.loadBook()),legacy);
  assert.deepEqual(await stale.evaluate(()=>storage.loadBook()),legacy);
  assert.deepEqual(await inspect(normal),{originalMode:'creative',current:legacy,revision:'a'});

  // Race a newly opened guide against the first and only switch in this slot.
  // It must either read the new value or receive a change without a second save.
  const opening=await open();
  await normal.evaluate(()=>storage.loadBook());
  await Promise.all([
    opening.evaluate(async()=>{window.initial=await watch()}),
    normal.evaluate(()=>storage.storeBook({engine:{current:{mode:'survival'},options:{algebra:true}}}))
  ]);
  await opening.waitForFunction(()=>(events.at(-1)??initial)===true);
  await normal.waitForFunction(()=>events.length===1);
  const off={engine:{current:{mode:'creative'},options:{enabled:false,courses:true}}};
  await writer.evaluate(book=>storage.storeBook(book),off);
  await creative.waitForFunction(()=>events.length===1);
  const latest=await inspect(normal);
  await assert.rejects(stale.evaluate(()=>storage.storeBook({
    engine:{current:{mode:'creative'},options:{enabled:true}}
  })),/另一个页面已保存/);
  assert.equal(await enabled(creative),false);
  assert.equal(await enabled(normal),true);
  assert.deepEqual(await inspect(normal),latest);

  // A guide opened during the next page load sees the exit update, but leaves
  // recovery, the original mode and conflict detection to the textbook.
  await writer.evaluate(book=>storage.saveOnExit(book),legacy);
  await creative.waitForFunction(()=>events.length===2);
  const pending=await inspect(normal);
  assert.ok(Object.keys(pending).some(key=>key.startsWith('exit/')));
  assert.equal(await enabled(creative),true);
  assert.deepEqual(await inspect(normal),pending);
  assert.deepEqual(await writer.evaluate(()=>storage.loadBook()),legacy);
  assert.deepEqual(await normal.evaluate(()=>events),[true]);
  assert.deepEqual(await creative.evaluate(()=>events),[false,true]);
  assert.deepEqual(errors,[]);
  console.log('Guide options: read-only legacy preview, mode isolation, conflict and exit recovery passed.');
}finally{await browser.close()}

import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,readdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {ruleManager} from './check-rule-manager.mjs';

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
  const results=[];
  const fixtureDirectory=new URL('../../saves/',import.meta.url);
  const filename=(await readdir(fixtureDirectory)).find(name=>name.endsWith('.txt'));
  assert(filename,'A long legacy save is required for the virtualized rule shelf');
  const longSave=await readFile(new URL(filename,fixtureDirectory),'utf8');
  for(const [width,height] of [[1000,650],[1000,225],[320,280]]){
    const page=await browser.newPage({viewport:{width,height}});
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
    const state=await rpc('snapshot');
    await rpc('restore',{state:{...state,current:{...state.current,tt:JSON.stringify(Array(50).fill('true : True'))}}});
    await frame.locator('#panel-1.show').waitFor();
    if(width<=650)await frame.locator('#panel-1 .toggle-reference').click();
    async function measure(label,selector,entries){
      const scroller=frame.locator(selector);
      await scroller.evaluate(async el=>{
        // Resizing the reference pane also reflows type-check feedback.
        // Finish the resize before navigating to the end of the list.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const height=el.scrollHeight;
        el.scrollTop=height;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        // Offscreen type rows use content-visibility:auto. On first reveal
        // their measured height can replace the initial estimate.
        if(el.id==='type-notes-scroll'&&el.scrollHeight!==height){
          el.scrollTop=el.scrollHeight;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        }
      });
      const row=scroller.locator(entries).last();
      await row.waitFor();
      const metric=await scroller.evaluate(async(lane,entries)=>{
        const el=[...lane.querySelectorAll(entries.replace(':visible',''))].filter(row=>row.getClientRects().length).at(-1);
        const box=lane.getBoundingClientRect();
        const entry=el.getBoundingClientRect();
        const hit=y=>el.contains(document.elementFromPoint((Math.max(0,entry.left)+Math.min(innerWidth,entry.right))/2,y));
        const atEnd=Math.abs(lane.scrollHeight-lane.clientHeight-lane.scrollTop)<=1;
        const uncoveredBottom=hit(entry.bottom-2);
        if(entry.top<box.top){
          lane.scrollTop+=entry.top-box.top-2;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        }
        return {
          laneHeight:lane.clientHeight,
          top:Math.round(entry.top),
          upperLimit:Math.round(Math.max(0,box.top)),
          atEnd,
          uncovered:uncoveredBottom&&hit(el.getBoundingClientRect().top+2),
          bottom:Math.round(entry.bottom),
          limit:Math.round(Math.min(innerHeight,box.bottom)),
          clipped:Math.max(0,Math.round(entry.bottom-Math.min(innerHeight,box.bottom))),
        };
      },entries);
      results.push({width,height,label,...metric});
    }
    const manager=ruleManager(frame);
    const shelf=frame.locator('[data-shelf-page=rules]');
    const ruleScroller='[data-shelf-page=rules] > .lane-scroll';
    const controls=shelf.locator('.library-controls');
    const bulk=shelf.locator('#bulk');
    async function measureRules(label,entries){
      const initial=await controls.boundingBox();
      const actions=await bulk.boundingBox();
      await measure(label,ruleScroller,entries);
      assert.deepEqual(await controls.boundingBox(),initial,'The rule toolbar moved with the list');
      assert.deepEqual(await bulk.boundingBox(),actions,'Organizer actions moved with the list');
      const shelfBottom=await frame.locator(ruleScroller).evaluate(el=>el.getBoundingClientRect().top);
      assert(initial.y>=0&&initial.y+initial.height<=shelfBottom+1,'The rule toolbar must be visible above the list');
      if(actions)assert(actions.y>=initial.y+initial.height-1&&actions.y+actions.height<=shelfBottom+1,'Organizer actions overlap the header or list');
    }
    await measureRules('FS rules','#deduct-list .rule-row');
    if(height===650){
      const input=frame.locator('#action-input');
      const lane=frame.locator('#panel-1 .lane-divider'), command=frame.locator('#panel-1 .input-divider');
      const proof=frame.locator('#panel-1 .proof-lane');
      const toggle=frame.locator('#panel-1 .toggle-layout');
      const side=await proof.boundingBox();
      assert.equal(await lane.getAttribute('aria-orientation'),'vertical');
      assert(side.width>width*.60&&side.width<width*.70&&side.height>height*.72);
      assert((await frame.locator(ruleScroller).boundingBox()).height>height*.5);
      await toggle.click();
      const before=await proof.boundingBox();
      assert(before.width>width*.97 && before.height>height*.50);
      assert.equal(await lane.getAttribute('aria-orientation'),'horizontal');
      await lane.press('ArrowDown');
      assert.equal(Math.round((await proof.boundingBox()).height),Math.round(before.height)-12);
      await lane.press('Home');
      await toggle.click();
      assert.equal(await lane.getAttribute('aria-orientation'),'vertical');
      assert.deepEqual(await proof.boundingBox(),side);
      assert(side.width<before.width*.8&&side.height>before.height);
      const drag=await lane.boundingBox();
      await page.mouse.move(drag.x+4,drag.y+50);
      await page.mouse.down();
      await page.mouse.move(drag.x+54,drag.y+50,{steps:4});
      await page.mouse.up();
      assert.equal(Math.round((await proof.boundingBox()).width),Math.round(side.width)-50);
      await toggle.click();
      await frame.locator('#panel-1 .toggle-reference').click();
      assert.equal((await proof.boundingBox()).height,side.height);
      await frame.locator('#panel-1 .toggle-reference').click();
      const oldInput=await input.boundingBox();
      await command.press('ArrowUp');
      assert.equal(Math.round((await input.boundingBox()).height),Math.round(oldInput.height)+12);
      await command.press('Home');
      assert(await frame.locator('#classic-tools').isVisible());
      const restored=await proof.boundingBox();
      assert.equal(restored.y+restored.height,before.y+before.height);
      assert((await frame.locator('#classic-tools').boundingBox()).y>=restored.y+restored.height);
      await input.fill('a');
      const suggestions=await frame.locator('#autocomplete-list').boundingBox();
      const shrunk=await proof.boundingBox();
      assert(suggestions&&suggestions.y>=shrunk.y+shrunk.height);
      await input.press('Escape');
      await input.fill(Array(160).fill('d a1 a b').join('\n'));
      await input.press('Enter');
      await frame.locator('#prop-list[total="160"]').waitFor();
      await measure('FS proof rows','#panel-1 .proof-lane .lane-scroll','#prop-list > .val');
      await frame.locator('#prop-list > .val').last().locator('span').first().waitFor();
      assert(await frame.locator('#prop-list > .val:has(span)').count()<160,'Offscreen proof formulas should use their text preview');
    }
    await manager.open();
    await measureRules('FS organizer','#deduct-list .rule-row');
    await manager.close();
    await rpc('layer',{layer:'tt'});
    await frame.locator('#inhabit-list .pending').first().waitFor({state:'hidden'});
    await measure('TT proofs','#panel-2 .proof-lane .lane-scroll','#inhabit-list .wrapper');
    if(width<=650)await frame.locator('#panel-2 .toggle-reference').click();
    await measure('TT axioms','#panel-2 .reference-lane .lane-scroll','#type-list > :not([hidden]):visible');
    await rpc('import',{code:longSave.trim()});
    await rpc('layer',{layer:'fs'});
    const count=Number.parseInt(await frame.locator('#pages').innerText(),10);
    const rendered=await frame.locator('#deduct-list .rule-row').count();
    assert(count>100&&rendered<count,'The long save must exercise rule virtualization');
    const lastRule='#deduct-list [data-index="'+(count-1)+'"]';
    if(width<=650&&await frame.locator('#deduct-list').isHidden())await frame.locator('#panel-1 .toggle-reference').click();
    const search=frame.locator('#rule-search');
    await search.fill('>');
    const lane=frame.locator(ruleScroller);
    await lane.evaluate(async el=>{
      el.scrollTop=el.scrollHeight/3;
      for(let i=0;i<4;i++){
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const top=el.getBoundingClientRect().top;
        const row=[...el.querySelectorAll('.rule-row')].find(row=>row.getBoundingClientRect().bottom>top);
        if(row) el.scrollTop+=row.getBoundingClientRect().top-top+6;
      }
    });
    const visibleRule=()=>lane.evaluate(async el=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const top=el.getBoundingClientRect().top;
      const row=[...el.querySelectorAll('.rule-row')].find(row=>row.getBoundingClientRect().bottom>top);
      return row && {key:row.dataset.key, offset:row.getBoundingClientRect().top-top};
    });
    const before=await visibleRule();
    assert(before,'The filtered rule list must have a scroll anchor');
    const context=shelf.locator('.rule-context-menu');
    const rule=frame.locator('#deduct-list [data-key='+JSON.stringify(before.key)+']');
    await rule.click({button:'right',position:{x:10,y:Math.ceil(-before.offset)+4}});
    await context.getByRole('button',{name:'删除规则'}).waitFor();
    const rename=context.getByRole('button',{name:'重命名'});
    if(/^[mad.vuc<>#e:]/.test(before.key)){
      assert(await rename.isDisabled(),before.key);
      await context.press('Escape');
    }else{
      const renamePrompt=page.waitForEvent('dialog').then(async dialog=>{
        assert.equal(dialog.type(),'prompt');
        assert.equal(dialog.defaultValue(),before.key);
        await dialog.dismiss();
      });
      await rename.click();
      await renamePrompt;
    }
    const original=await shelf.evaluateHandle(el=>({shelf:el,toggle:el.querySelector('#organize'),list:el.querySelector('#deduct-list')}));
    const sameShelf=async()=>assert(await shelf.evaluate((el,old)=>
      el===old.shelf&&el.querySelector('#organize')===old.toggle&&el.querySelector('#deduct-list')===old.list,
      original),'Opening or closing replaced the live rule shelf');
    await manager.open();
    await sameShelf();
    assert.equal(await search.inputValue(),'>');
    assert(await controls.evaluate(header=>{
      const close=header.querySelector('#organize').getBoundingClientRect();
      const search=header.querySelector('#rule-search').getBoundingClientRect();
      return close.left>=search.right&&close.top<search.bottom&&close.bottom>search.top&&close.right<=innerWidth;
    }),'Close must be visible to the right of the search field in the dialog header');
    assert.equal(await manager.toolbar.getAttribute('popover'),null);
    assert.equal(await manager.dialog.getByRole('button',{name:/更多操作/}).count(),0);
    const missing=await manager.toolbar.evaluate(bar=>{
      const ids=['new-folder','cut-rules','paste-rules','delete-rules','select-rules','rename-item','destination','move'];
      // A flat directory has no search result or nested row to locate.
      if(!bar.querySelector('#locate-item')?.hidden)ids.push('locate-item');
      const bounds=bar.getBoundingClientRect();
      return ids.filter(id=>{
        const item=bar.querySelector('#'+id);
        if(!item)return true;
        const box=item.getBoundingClientRect();
        return box.left<bounds.left-1||box.right>bounds.right+1||box.top<bounds.top-1||box.bottom>bounds.bottom+1||
          !item.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
      });
    });
    assert.deepEqual(missing,[],`Toolbar actions must be directly visible at ${width}x${height}`);
    assert(await manager.dialog.locator('.rule-navigation').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'The path and selection controls should fit');
    const during=await visibleRule();
    assert.equal(during?.key,before.key,'Entering the organizer changed the visible rule');
    assert(Math.abs(during.offset-before.offset)<=3,`Entering the organizer changed the rule offset (${before.offset} to ${during.offset})`);
    await manager.close();
    await sameShelf();
    await original.dispose();
    assert.equal(await search.inputValue(),'>');
    const after=await visibleRule();
    assert.equal(after?.key,before.key,`Leaving the organizer changed the visible rule ${JSON.stringify({width,height,before,during,after})}`);
    assert(Math.abs(after.offset-before.offset)<=3,`Leaving the organizer changed the rule offset ${JSON.stringify({width,height,before,during,after})}`);
    await manager.open();
    const list=manager.dialog.locator('#deduct-list');
    await list.press('ArrowDown');
    await list.press('Shift+ArrowDown');
    await list.press('Shift+F10');
    await context.getByRole('button',{name:'删除所选规则'}).waitFor();
    const selected=manager.dialog.locator('#selection-count');
    assert.equal(await selected.innerText(),'已选 2 项');
    await context.press('Escape');
    await context.waitFor({state:'hidden'});
    assert.equal(await selected.innerText(),'已选 2 项');
    await list.press('Escape');
    assert(await manager.dialog.isVisible(),'Escape must clear the selection before closing');
    assert.equal(await selected.innerText(),'已选 0 项');
    await list.press('Escape');
    await manager.assertClosed();
    await search.clear();
    await measureRules('FS virtual rules',lastRule);
    await manager.open();
    const organizedCount=Number.parseInt(await frame.locator('#pages').innerText(),10);
    await measureRules('FS virtual organizer','#deduct-list [data-index="'+(organizedCount-1)+'"]');
    await search.fill('missing-rule-for-scroll-test');
    await frame.locator('#deduct-list .rule-empty').waitFor();
    await search.clear();
    assert.equal(await frame.locator('#pinned,#favorite').count(),0);
    if(height===650){
      const createFolder=page.waitForEvent('dialog').then(dialog=>dialog.accept('菜单测试'));
      await manager.toolbar.locator('#new-folder').click();
      await createFolder;
      const folder=frame.locator('#deduct-list [data-name="菜单测试"]');
      await folder.click({button:'right'});
      const dissolve=page.waitForEvent('dialog').then(async dialog=>{
        assert.match(dialog.message(),/解散所选 1 个文件夹/);
        await dialog.accept();
      });
      await context.getByRole('button',{name:'解散文件夹'}).click();
      await dissolve;
      await folder.waitFor({state:'detached'});
    }
    await manager.close();
    await page.close();
  }
  console.table(results);
  assert(results.every(row=>row.atEnd&&row.clipped===0&&row.uncovered),'An end row cannot be fully reached by scrolling');
}finally{
  await browser.close();server.close();
}

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
try{
  for(const creative of [false,true]){
    const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(15000);
    await page.route('http://localhost/**',route=>{
      const path=new URL(route.request().url()).pathname.slice(1);
      const types={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json'};
      return route.fulfill({path:fileURLToPath(new URL('../../guided/'+path,import.meta.url)),
        contentType:types[path.split('.').at(-1)]+';charset=utf-8'});
    });
    const desk=page.frameLocator('#engine');
    const saved=()=>page.waitForFunction(()=>document.querySelector('#sync').textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
    const stored=()=>page.evaluate(async()=>(await (await import('/app/storage.mjs')).loadBook()).engine.current);
    const reloadFrame=async draft=>{
      const navigation=page.waitForEvent('framenavigated',f=>f.parentFrame()===page.mainFrame());
      await page.locator('#engine').evaluate((frame,draft)=>{
        // Reload in the same task, before either the engine's change
        // notification or the book's delayed autosave can run.
        if(draft){
          const input=frame.contentDocument.querySelector('#action-input');
          input.value=draft;input.dispatchEvent(new Event('input',{bubbles:true}));
        }
        frame.contentWindow.location.reload();
      },draft);
      await (await navigation).waitForLoadState('load');
    };
    await page.goto('http://localhost/index.html'+(creative?'?creative':''));
    await saved();
    // An old queued close must neither preserve the old confirmation
    // nor clear a new one staged immediately after reopening.
    assert.deepEqual(await page.evaluate(async()=>{
      const dialog=document.getElementById('save-dialog'),open=document.getElementById('open-save');
      const paste=value=>{
        document.getElementById('import-text').value=value;
        document.getElementById('import-paste').click();
      };
      const pending=()=>!!document.querySelector('#import-preview button');
      const closed=new Promise(resolve=>dialog.addEventListener('close',()=>resolve(),{once:true}));
      open.click();paste('first');dialog.close();open.click();
      const old=pending();
      paste('second');await closed;
      const next=dialog.open&&pending();
      dialog.close();
      return [old,next];
    }),[false,true]);
    const expected=JSON.parse((await stored()).fs)[5];
    const layout=arr=>arr.map(n=>n.startsWith('< f >')?n.replace(/::[^:]+::([+-])$/,'::::$1'):n);
    assert.deepEqual(layout(expected),layout(initFormalSystem(creative).arrD));
    if(creative){
      assert.deepEqual(await desk.locator('#deduct-list button.folder').allTextContents(),[
        '▸ #命题逻辑 (79)','▸ #一阶逻辑 (57)','▸ #皮亚诺算术 (50)','▸ #ZFC集合论 (59)','▸ #数系 (64)'
      ]);
      assert.equal(await desk.locator('#deduct-list [data-name="mp"]').count(),0);
    }else{
      assert.equal(await desk.locator('#deduct-list button.folder').count(),0);
      await desk.locator('#deduct-list [data-name="mp"]').waitFor();
    }
    const name='我的常用规则',folder=desk.locator('#deduct-list [data-name="'+name+'"]');
    const toggle=desk.locator('#organize');
    await toggle.click();
    if(creative){
      await desk.locator('#select-rules').click();
      await desk.locator('#cut-rules').click();
    }
    page.once('dialog',d=>d.accept(name));
    await desk.locator('#new-folder').click();
    if(creative){
      await folder.locator('.folder').dblclick();
      await desk.locator('#paste-rules').click();
    }else await desk.locator('#deduct-list [data-name="mp"]').dragTo(folder);
    await toggle.click();
    await folder.waitFor();
    const draft='d a1 A B',input=desk.locator('#action-input');
    await reloadFrame(draft);
    await folder.waitFor();
    assert.equal(await input.inputValue(),draft);
    // A subsequent write used to replace the user's entire notebook with
    // the empty workbench, even though the book was still on the same page.
    await input.press('Enter');
    await desk.locator('#prop-list').getByText('A',{exact:true}).first().waitFor();
    await saved();
    const shelf=JSON.parse((await stored()).fs)[5];
    const index=shelf.findIndex(row=>row.startsWith('< f >'+name+'::'));
    assert(index>=0);
    if(creative)assert.deepEqual(shelf.slice(1),expected);
    else assert.equal(shelf[index+1],'mp');
    // The fullscreen organiser belongs to the old document, not the save.
    await toggle.click();
    await page.locator('#engine.organizing').waitFor();
    await reloadFrame();
    await saved();await folder.waitFor();
    assert.equal(await page.locator('#engine.organizing').count(),0);
    assert.equal(await desk.locator('#rule-manager[open]').count(),0);
    // Navigate the whole page while the replacement frame is still
    // waiting for its engine. It cannot provide a new exit snapshot.
    await page.route('**/engine/bridge.js',route=>route.fulfill({contentType:'text/javascript',body:''}),{times:1});
    const interrupted='d a2 X Y Z';
    await reloadFrame(interrupted);
    await page.locator('#engine[inert]').waitFor({state:'attached'});
    assert(!await page.locator('#engine').isVisible());
    await page.reload();await saved();
    await folder.waitFor();
    assert.equal(await input.inputValue(),interrupted);
    assert.deepEqual(JSON.parse((await stored()).fs)[5],shelf);
    if(!creative){
      // Hold the actual first restore on page load. While the frame contains
      // only the default rules the user must not see it or be able to edit it.
      await page.addInitScript(()=>{
        if(window===top)return;
        window.addEventListener('message',event=>{
          if(window.resumeRestore||event.data?.source!=='guided-book'||event.data.action!=='restore')return;
          event.stopImmediatePropagation();
          window.resumeRestore=fail=>{
            const {data,origin,source}=event;
            if(fail)data.state.version=-1; // Only damage the message, never the database.
            window.dispatchEvent(new MessageEvent('message',{data,origin,source}));
          };
        },true);
      });
      const reload=async fail=>{
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!!document.querySelector('#engine')?.contentWindow?.resumeRestore);
        assert(!await page.locator('#engine').isVisible());
        assert(await page.locator('#engine').evaluate(frame=>frame.inert));
        assert.equal(await folder.count(),0);
        await page.locator('#engine').evaluate((frame,fail)=>frame.contentWindow.resumeRestore(fail),fail);
      };
      await reload(false);
      await saved();await folder.waitFor();
      assert.equal(await input.inputValue(),interrupted);
      const before=await stored();
      await reload(true);
      await page.locator('#sync').filter({hasText:'工作台未恢复'}).waitFor();
      assert(!await page.locator('#engine').isVisible());
      await page.locator('#open-save').click();
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export-full').click()]);
      const text=await readFile(await download.path(),'utf8');
      assert.deepEqual(JSON.parse(text).engine.current,JSON.parse(JSON.stringify(before)));
      assert.deepEqual(await stored(),before);
      await page.locator('#save-dialog summary').click();
      await page.locator('#import-text').fill(text);
      await page.locator('#import-paste').click();
      await page.locator('#import-preview button').click();
      await saved();await folder.waitFor();
      assert.equal(await input.inputValue(),interrupted);
      console.log('PASS  首次恢复期间隐藏临时分类，恢复失败时可导出原档并重新载入。');
    }
    if(creative){
      await page.locator('[data-layer=tt]').click();
      await desk.locator('#type-add').click();
      const row=desk.locator('#inhabit-list .type-source').first();
      await row.fill('unitProof := true');await row.press('Enter');
      await desk.getByRole('button',{name:'整理证明',exact:true}).click();
      const modal=desk.locator('dialog.type-folders');
      await modal.getByLabel('文件夹名称').fill('我的类型证明');
      await modal.getByRole('button',{name:'新建文件夹'}).click();
      await modal.getByRole('option').filter({hasText:'unitProof'}).click();
      await modal.getByLabel('目标文件夹').selectOption({label:'我的类型证明'});
      await modal.getByRole('button',{name:'移动所选'}).click();
      await modal.getByRole('button',{name:'关闭'}).click();
      const branch=desk.locator('#inhabit-list [data-folder-id]').filter({hasText:'我的类型证明'});
      await branch.click();
      await reloadFrame();
      await branch.waitFor();
      await desk.locator('#inhabit-list .tt-row-feedback.ok').first().waitFor();
      assert.equal(await branch.getAttribute('aria-expanded'),'true');
      assert.equal(await row.inputValue(),'unitProof := true');
      await saved();
      const state=await stored();
      assert.equal(state.ttFolders.folders[0].name,'我的类型证明');
      assert.equal(state.ttFolders.rows[0],state.ttFolders.folders[0].id);
      assert.deepEqual(JSON.parse(state.fs)[5],shelf);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('PASS  单独刷新工作台后保留两种模式的自定义分类、未保存命令、类型证明与目录归属。');
}finally{await browser.close()}

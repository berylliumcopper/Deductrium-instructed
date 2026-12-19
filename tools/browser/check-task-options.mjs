import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=fileURLToPath(new URL('../../guided/',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+pathname);
    const relative=path.relative(root,file);
    if(relative.startsWith('..')||path.isAbsolute(relative))throw Error();
    const body=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'}).end(body);
  }catch{res.writeHead(404).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const catalog=JSON.parse(await readFile(path.join(root,'data/catalog.json'),'utf8'));
const exercise=catalog.find(q=>q.sourceLine===829);
let browser;
try{
  browser=await chromium.launch();
  for(const theme of ['light','dark']){
    const context=await browser.newContext({colorScheme:theme,viewport:{width:1440,height:900}});
    try{
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin+'/index.html');
      const ready=()=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
      await ready();
      const target=page.locator('#target');
      const frame=page.frameLocator('#engine');
      const input=frame.locator('#action-input');
      const submit=target.getByRole('button',{name:'验证证明',exact:true});
      const verified=target.locator('.feedback').filter({hasText:'证明已验证'});
      const selectQuestion=line=>page.evaluate(line=>{location.hash='q-'+line},line);
      for(const command of ['d a1 a a>a','d a1 a a','d a2 a a>a a','d mp 2 0','d mp 3 1']){
        await input.fill(command);
        await frame.locator('#classic-execute').click();
      }
      await submit.click();
      await verified.waitFor();
      await ready();
      const mark=page.locator('#bookmark'),folder=page.locator('#open-favorites');
      await folder.click();
      await page.locator('#index-results').getByText(/收藏夹还是空的/).waitFor();
      assert.equal(await page.locator('#index-title').textContent(),'收藏夹');
      for(const width of [1920,1440]){
        await page.setViewportSize({width,height:900});
        assert(await folder.evaluate(button=>{
          const shelf=document.querySelector('#library-dialog').getBoundingClientRect();
          const entry=button.getBoundingClientRect();
          return shelf.right>=entry.right && shelf.right<=document.querySelector('#engine').getBoundingClientRect().left;
        }),'收藏夹应覆盖书页中的原入口，且不遮挡工作台');
      }
      await page.locator('#library-dialog .close').click();
      await mark.click();
      assert.equal(await mark.getAttribute('aria-pressed'),'true');
      assert(await page.locator('#page .question-row.selected.saved-question').isVisible());
      await selectQuestion(811);
      await target.locator('.formula').filter({hasText:/^True$/}).waitFor();
      await ready();
      await frame.locator('#type-add').click();
      await frame.locator('.type-expand').first().click();
      await frame.locator('#type-editor-text').fill('true');
      await frame.locator('#type-editor-apply').click();
      await submit.click();
      await verified.waitFor();
      await ready();
      await selectQuestion(exercise.sourceLine);
      await page.locator('#page .question-row.selected[data-question-id="'+exercise.id+'"]').waitFor();
      await ready();
      assert.equal(await target.locator('.task-options').count(),0);
      assert.doesNotMatch(await target.innerText(),/复制原式|标记此题|更多操作/);
      assert.equal(await mark.getAttribute('aria-pressed'),'false');
      const top=()=>page.locator('#engine-host').evaluate(e=>e.getBoundingClientRect().top);
      const before=await top();
      await mark.click();
      assert.equal(await top(),before);
      await ready();
      await page.reload();await ready();
      assert.equal(await mark.getAttribute('aria-pressed'),'true');
      const list=page.locator('#index-results'),jumps=list.locator('.saved-jump');
      await folder.click();
      assert.deepEqual(await jumps.evaluateAll(rows=>rows.map(el=>el.dataset.questionId)),[exercise.id,'aa']);
      assert.match(await jumps.first().innerText(),/第六章/);
      assert.equal(await list.locator('.tree-branch').count(),0);
      await jumps.last().click();
      await target.locator('.formula').filter({hasText:'a>a'}).waitFor();await ready();
      await page.setViewportSize({width:320,height:640});
      const switchPanel=page.locator('#mobile-pane');
      if(!await folder.isVisible())await switchPanel.click();
      assert(await folder.isVisible());
      assert(await folder.evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
      await folder.click();
      assert(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await list.locator('.saved-remove').last().click();
      assert.equal(await jumps.count(),1);
      assert.equal(await mark.getAttribute('aria-pressed'),'false');
      await jumps.first().click();
      await mark.waitFor();
      await ready();
      assert.equal(await mark.getAttribute('aria-pressed'),'true');
      assert(await target.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await mark.click();await ready();
      await page.locator('#open-index').click();
      await page.locator('[data-filter=saved]').click();
      await list.getByText(/收藏夹还是空的/).waitFor();
      await page.locator('#library-dialog .close').click();
      if(!await target.isVisible())await switchPanel.click();
      await target.locator('.target-heading').click();
      await page.locator('#full-statement').getByText('本题与记号的关系',{exact:true}).click();
      await page.locator('#unlock-sheet').waitFor();
      assert.equal(await page.locator('#route-tabs [data-mode=constructions]').getAttribute('aria-pressed'),'true');
      assert.deepEqual(errors,[]);
      console.log(theme+' · 1440×900、320×640，题目收藏、取消、刷新、入口、记号关联检查通过');
    }finally{await context.close()}
  }
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}

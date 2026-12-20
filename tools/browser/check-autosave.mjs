import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=fileURLToPath(new URL('../../guided/',import.meta.url));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
const server=createServer(async(req,res)=>{
  try{
    const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!file.startsWith(root))throw Error();
    const content=await readFile(file);
    res.writeHead(200,{'Content-Type':(mime[path.extname(file)]||'text/plain')+';charset=utf-8'}).end(content);
  }catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
  browser=await chromium.launch();
  const context=await browser.newContext({viewport:{width:1420,height:850}});
  const errors=[];
  const saved=page=>page.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
  const open=async()=>{
    const p=await context.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    await saved(p);
    return p;
  };
  const input=p=>p.frameLocator('#engine').locator('#action-input');
  const write=async(p,text)=>{
    await input(p).fill(text);
    await p.waitForFunction(()=>document.getElementById('sync').textContent==='正在保存…');
    await saved(p);
  };
  const first=await open();
  await write(first,'a1 A B');
  await first.locator('#open-save').click();
  const [download]=await Promise.all([first.waitForEvent('download'),first.locator('#export-full').click()]);
  const backup=await readFile(await download.path(),'utf8');
  await first.locator('#save-dialog .close').click();
  const second=await open();
  await write(first,'a1 C D');
  await second.locator('#bookmark').click();
  await second.waitForFunction(()=>document.getElementById('sync').textContent!=='正在保存…');
  const third=await open();
  assert.equal(await input(third).inputValue(),'a1 C D','旧页面覆盖了新进度');
  assert.match(await second.locator('#sync').innerText(),/保存失败|冲突/);
  await second.close();
  await first.close();
  for(const text of ['a1 E F','d a1 X Y']){
    await input(third).fill(text);
    await third.reload();await saved(third);
    assert.equal(await input(third).inputValue(),text,'刷新丢失末次输入');
  }
  await third.locator('#open-save').click();
  await third.locator('#save-dialog summary').click();
  const paste=async value=>{
    await third.locator('#import-text').fill(value);
    await third.locator('#import-paste').click();
    await third.locator('#import-preview button').waitFor();
  };
  await paste(backup);
  await third.locator('#import-text').fill('已修改');
  assert(!await third.locator('#import-preview button').isVisible());
  const damaged=JSON.parse(backup);
  damaged.engine.current.tt='invalid';
  await paste(JSON.stringify(damaged));
  await third.locator('#import-preview button').click();
  await third.locator('#save-result').filter({hasText:'未载入'}).waitFor();
  assert.equal(await input(third).inputValue(),'d a1 X Y');
  await paste(backup);
  await third.locator('#import-preview button').click();
  await third.locator('#save-dialog').waitFor({state:'hidden'});
  await saved(third);
  assert.equal(await input(third).inputValue(),'a1 A B');
  await third.reload();await saved(third);
  assert.equal(await input(third).inputValue(),'a1 A B');
  const run=async text=>{await input(third).fill(text);await input(third).press('Enter')};
  for(const line of ['d a1 a a>a','d a1 a a','d a2 a a>a a','d mp 2 0','d mp 3 1'])await run(line);
  await third.locator('#target .primary').click();
  await third.locator('#target .feedback').filter({hasText:'证明已验证'}).waitFor();
  const jump=async(line,target)=>{
    await third.evaluate(line=>location.hash='q-'+line,line);
    await third.waitForFunction(t=>document.querySelector('#target .formula')?.textContent.trim()===t,target);
    await saved(third);
  };
  await write(third,'d a1 m');
  await jump(803,'U');
  await third.locator('[data-layer=fs]').click();
  await run('d a1 w k');await write(third,'d a2 w');
  await jump(37,'a>a');
  assert.equal(await input(third).inputValue(),'d a1 m');
  await third.locator('#target').getByText('分步提示',{exact:true}).click();
  const draftControls=third.locator('#hint-pane button').filter({hasText:/暂存本题|恢复本题/});
  assert.equal(await draftControls.count(),0);
  await third.locator('#hint-sheet .close').click();
  await third.locator('#page [data-question-id="2,2,4,4"]').click();
  await third.locator('[data-layer=tt]').click();await saved(third);
  await third.reload();await saved(third);
  assert.equal(await third.locator('#target .formula').textContent(),'b>b');
  assert.equal(await third.locator('[data-layer=tt]').getAttribute('aria-pressed'),'true');
  const sheets=await third.evaluate(async()=>{
    const {loadBook}=await import('/app/storage.mjs');
    return (await loadBook()).engine.current.hsTable.classic.sheets;
  });
  assert(sheets.some(s=>s.input==='d a2 w'&&s.rows.some(([value])=>value==='w>(k>w)')));
  const hints=()=>third.locator('#target').getByText('分步提示',{exact:true}).click();
  await hints();
  await third.locator('#hint-pane textarea').fill('读到这里');
  await third.locator('#open-index').click();
  await third.locator('#library-dialog .close').click();
  await saved(third);await third.reload();await saved(third);
  assert(!await third.locator('#hint-sheet').isVisible());
  await hints();
  assert.equal(await third.locator('#hint-pane textarea').inputValue(),'读到这里');
  await third.locator('[data-layer=progress]').click();await saved(third);
  await third.reload();await saved(third);
  await third.locator('[data-layer=fs]').click();await saved(third);
  await third.reload();await saved(third);
  assert(!await third.locator('#hint-sheet').isVisible());
  // The first microgram comes from b>b. Keep the preceding draft intact
  // and pay for the macro exercise out of this verified reward.
  for(const cmd of ['clear','d a1 b b>b','d a1 b b','d a2 b b>b b','d mp 2 0','d mp 3 1'])await run(cmd);
  await third.locator('#target .primary').click();
  await third.locator('#target .feedback').filter({hasText:'证明已验证'}).waitFor();
  await saved(third);
  assert.equal(await third.locator('#wallet').textContent(),'推理素 1 µg');
  await write(third,'d a1 SearchDraft');
  const search=third.locator('#search'), results=third.locator('#search-dialog');
  await search.click();
  await search.fill('恒等推理宏');
  await results.locator('#search-tabs [data-search="questions"]').click();
  assert.equal(await search.inputValue(),'恒等推理宏');
  assert.equal(await input(third).inputValue(),'d a1 SearchDraft');
  assert(await third.locator('#library-dialog').isHidden());
  await results.locator('#question-results [data-question-id=".i"]').click();
  assert(await results.isHidden());
  const action=third.locator('#target .primary');
  await action.filter({hasText:'支付'}).waitFor();
  await saved(third);await third.reload();await saved(third);
  assert.match(await action.textContent(),/支付 1/);
  await action.click();await action.filter({hasText:'验证证明'}).waitFor();
  await saved(third);await third.reload();await saved(third);
  assert.equal(await action.textContent(),'验证证明');
  assert.equal(await third.locator('#wallet').textContent(),'推理素 0 µg');
  // Keep a separate question draft, then rename its rule in the normal
  // survival-mode library. Neither arguments nor the learner's text are IDs.
  const desk=third.frameLocator('#engine');
  const stored=()=>third.evaluate(async()=>(await import('/app/storage.mjs')).loadBook());
  await third.locator('[data-layer=fs]').click();
  for(const line of ['clear','d a1 $0 $1','m Seed','d Seed $0 $1','m SeedCopy','d Seed Seed b'])await run(line);
  await hints();
  await third.locator('#hint-pane textarea').fill('Seed');
  await third.locator('#hint-sheet .close').click();
  await jump(38,'b>b');
  const recorded=(await stored()).book.drafts['.i'].proof;
  assert.equal(recorded.rows[0][1][0],'Seed');
  await run('clear');
  const nav=desk.locator('#classic-sheets'),tabs=nav.getByRole('tab');
  const copy=nav.getByRole('button',{name:'复制表'});
  await run('entr');
  await saved(third);
  assert(await copy.isHidden(),'空表查看推导时没有可复制的内容');
  await input(third).press('Escape');
  await desk.locator('#organize').click();
  const rename=desk.locator('#rename-item');
  assert(await rename.isVisible() && await rename.isDisabled());
  await desk.getByRole('checkbox',{name:'选择 Seed',exact:true}).check();
  third.once('dialog',d=>d.accept('Lemma'));
  await rename.click();
  await desk.locator('#rule-status').filter({hasText:'已重命名'}).waitFor();
  await desk.locator('#organize').click();
  await third.reload();await saved(third);
  const result=await stored(), proof=result.book.drafts['.i'].proof;
  assert.equal(proof.rows[0][1][0],'Lemma');
  assert.equal(proof.lastDeduction,'Lemma');
  assert.equal(proof.rows[0][0],recorded.rows[0][0]);
  assert.equal(result.book.notes['.i'],'Seed');
  assert.equal(JSON.parse(result.engine.current.fs)[4].SeedCopy[2][0][0],'Lemma');
  // Reuse the old name for an unrelated rule before replaying the draft.
  await run('d a1 X Y');await run('m Seed');
  await third.evaluate(()=>location.hash='q-82');
  await third.locator('#page .question-row.selected[data-question-id=".i"]').waitFor();
  await saved(third);
  const tables=(await stored()).engine.current.hsTable.classic;
  assert.deepEqual(tables.sheets[tables.index].rows,proof.rows);
  // Simulate a pre-sheet question draft, including the extra blank tab
  // older versions created on each visit. No personal save is involved.
  async function loadDraftFixture(data){
    await third.locator('#open-save').click();
    await third.locator('#import-text').evaluate(el=>el.closest('details').open=true);
    await paste(JSON.stringify(data));
    await third.locator('#import-preview button').click();
    await third.locator('#save-dialog').waitFor({state:'hidden'});
    await saved(third);
  }
  const fixture=JSON.parse(backup),classic=fixture.engine.current.hsTable.classic;
  const blank={name:'恢复的草稿',id:'old-recovery',rows:[],input:''};
  const old={version:1,id:'2,2,4,4',zone:'',props:[],commandText:'   '};
  classic.sheets[0].input='';
  classic.sheets.push(blank);
  classic.index=1;
  fixture.book.drafts[old.id]=old;
  await loadDraftFixture(fixture);
  assert.deepEqual(await tabs.allTextContents(),['推理表 1']);
  assert(await copy.isHidden());
  await hints();
  assert.equal(await draftControls.count(),0);
  await third.locator('#hint-sheet .close').click();
  for(let i=0;i<2;i++){
    await jump(38,'b>b');await jump(37,'a>a');
    assert.equal(await tabs.count(),1);
    assert.doesNotMatch(await third.locator('#target').innerText(),/草稿/);
  }
  assert(!(await stored()).book.drafts[old.id]);
  await write(third,'d a1 Unfinished');
  assert(await copy.isVisible());
  await write(third,'');
  assert(await copy.isHidden());
  await nav.getByRole('button',{name:'新建推理表'}).click();
  await third.reload();await saved(third);
  assert.equal(await tabs.count(),2,'手动新建的空表应保留');
  // An old draft containing only an unfinished input must be rebound once.
  old.commandText='d a1 A';
  classic.index=0;
  classic.sheets[1].input='d a1 keep';
  await loadDraftFixture(fixture);
  await jump(38,'b>b');
  assert.equal(await input(third).inputValue(),old.commandText);
  const once=await tabs.count();
  assert.equal(once,3);
  assert.equal((await stored()).book.drafts[old.id].proof.input,old.commandText);
  await jump(37,'a>a');await jump(38,'b>b');
  await third.reload();await saved(third);
  assert.equal(await tabs.count(),once);
  assert((await stored()).engine.current.hsTable.classic.sheets.some(s=>s.input==='d a1 keep'));
  assert.deepEqual(errors,[]);
  // The row limit is available before an error. A genuine timeout also
  // provides a shortcut to the same setting, including on a phone.
  await third.goto('http://127.0.0.1:'+server.address().port+'/index.html?creative#q-803');
  await saved(third);
  const limit=third.locator('#timeSelect'),closeSettings=third.locator('#save-dialog .close');
  await third.locator('#open-save').click();
  assert.equal(await limit.inputValue(),'10');
  await closeSettings.click();
  const types=third.frameLocator('#engine');
  await third.locator('[data-layer=tt]').click();
  await types.locator('#type-add').click();
  const addedRow=types.locator('#inhabit-list .type-source').last();
  await addedRow.fill('true : True');
  await addedRow.evaluate(input=>{
    const now=Date.now;
    let time=now();
    try{Date.now=()=>time+=11000;input.blur()}finally{Date.now=now}
  });
  await third.setViewportSize({width:360,height:800});
  const shortcut=types.getByRole('button',{name:'修改超时'});
  await shortcut.click({timeout:5000});
  await third.locator('#timeSelect:focus').waitFor({timeout:5000});
  assert(await limit.evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().bottom<innerHeight));
  await limit.selectOption('60');
  await third.locator('#timeSelect:enabled').waitFor();
  await closeSettings.click();
  await types.locator('#retry').click();
  await types.locator('#inhabit-list .wrapper.pending').waitFor({state:'hidden'});
  assert.equal(await shortcut.count(),0);
  assert.equal(await types.locator('#inhabit-list .wrapper.error').count(),0);
  await saved(third);
  await third.reload();await saved(third);
  await third.locator('#open-save').click();
  assert.equal(await limit.inputValue(),'60');
  assert.deepEqual(errors,[]);
  console.log('类型层时限设置、超时跳转、重试、窄屏与重载通过');
  console.log('空草稿、旧档空标签、手动新建表、未完成输入和重复切题通过');
  console.log('多页面、即时刷新、导入回滚、跨层草稿、攻略跳转、侧栏和收费题恢复通过');
}finally{await browser?.close();server.close()}

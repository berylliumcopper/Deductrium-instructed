import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {gameSections, gameQuestions, gameSectionFor} from '../../guided/optional/game-chapter.mjs';
import {answers} from '../../guided/optional/answers.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('data/catalog.json',root),'utf8'));
const base='http://localhost/guided/';
const proofs=['opt.game.clash','opt.game.mirror','opt.rb.mirror'].map(id=>gameQuestions.find(q=>q.id===id));
const first=proofs[0];
const total=qs=>qs.reduce((n,q)=>n+q.reward,0);
const amount=n=>n>=1000&&n%100===0 ? (n/1000)+' mg' : n.toLocaleString('zh-CN')+' µg';
assert.equal(new Set(gameQuestions.map(q=>q.id)).size,gameQuestions.length);
assert(proofs.every(Boolean));
assert.equal(first.reward,200);

async function check(browser,creative){
  const page=await browser.newPage({viewport:{width:1420,height:850}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.route('**/*',route=>{
    const url=route.request().url();
    if(!url.startsWith(base))return route.abort();
    const file=new URL(url).pathname.slice('/guided/'.length);
    return route.fulfill({path:fileURLToPath(new URL(file,root)),...(/\.m?js$/.test(file)?{contentType:'text/javascript'}:{})});
  });
  const loc=s=>page.locator(s);
  const ready=()=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
  const row=q=>loc('#page .question-row[data-elective="'+q.id+'"]');
  const passed=new Set();
  const label=q=>'奖励：'+amount(q.reward)+(creative?'':passed.has(q.id)?' · 已领':' · 未领');
  const wallet=()=>creative?'创造模式 · 推理素 ∞':'推理素 '+amount(2000+total(gameQuestions.filter(q=>passed.has(q.id))));
  async function visibleText(el,expected){
    assert.equal(await el.count(),1,expected);
    assert(await el.isVisible(),expected);
    assert.equal(await el.innerText(),expected);
  }
  async function overview(section){
    const sum=total(section.questions);
    const remaining=total(section.questions.filter(q=>!passed.has(q.id)));
    const status=creative?'':remaining?'，未领 '+amount(remaining):'，已领完';
    await visibleText(loc('#page .section-awards'),'本节单题奖励共 '+amount(sum)+status);
    await visibleText(loc('#wallet'),wallet());
  }
  async function read(section){
    await loc('#open-index').click();
    const chapter=loc('#index-results > details.tree-branch').filter({hasText:'组合游戏理论'});
    if(!await chapter.evaluate(el=>el.open))await chapter.locator(':scope > summary').click({position:{x:10,y:10}});
    await chapter.locator(':scope > details > summary .branch-title').filter({hasText:section.title}).click();
    await loc('#library-dialog').waitFor({state:'hidden'});
    await visibleText(loc('#page h1'),section.title);
    await overview(section);
    assert.equal(await loc('#page .question-row[data-elective]').count(),section.questions.length);
    for(const q of section.questions)await visibleText(row(q).locator(':scope > .reward-summary'),label(q));
  }
  async function selection(section,q){
    await overview(section);
    await visibleText(row(q).locator(':scope > .reward-summary'),label(q));
    await visibleText(loc('#target .target-reward'),label(q));
    if(creative)assert.doesNotMatch(await loc('#target .target-reward').getAttribute('title'),/生存模式|领取|已领|未领/);
    await loc('#target .target-reward').click();
    await visibleText(loc('#full-statement > .reward-summary'),label(q));
    await loc('#full-statement').getByRole('button',{name:'分步提示'}).click();
    await visibleText(loc('#hint-pane > .reward-summary'),label(q));
    await loc('#hint-sheet .close').click();
    await visibleText(loc('#target .primary'),'验证证明');
  }
  async function submit(section,q){
    const paid=!creative&&!passed.has(q.id);
    await loc('#target .primary').click();
    await ready();
    const feedback=await loc('#target .feedback').innerText();
    assert.match(feedback,/证明已验证/);
    if(paid)assert(feedback.includes('本次已领 '+amount(q.reward)),feedback);
    else assert.doesNotMatch(feedback,/已领|未领/);
    passed.add(q.id);
    await selection(section,q);
  }
  try{
    await page.goto(base+'index.html'+(creative?'?creative':''));
    await ready();
    await loc('#open-save').click();
    await loc('#optional-switch').click();
    await loc('#optional-confirm').click();
    await loc('#optional-switch[aria-checked=true]').waitFor();
    await ready();
    // Import an ordinary notebook with the original W lesson complete. The
    // game chapter has no receipts. Only the three submit buttons can earn any.
    const download=page.waitForEvent('download');
    await loc('#export-full').click();
    const save=JSON.parse(await readFile(await (await download).path(),'utf8'));
    const prerequisites=[1075,1083].map(n=>catalog.find(q=>q.sourceLine===n).id);
    const state=save.engine.current;
    state.global[0]=[...new Set([...state.global[0],...prerequisites,...proofs.flatMap(q=>answers[q.id].tools)])];
    state.global[1]=2000;
    state.tt=JSON.stringify([...new Set(proofs.flatMap(q=>[...q.setup,...answers[q.id].blocks.flat()]))]);
    save.book.historical=prerequisites;
    await loc('#import-file').setInputFiles({name:'games.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(save))});
    await loc('#import-preview button').click();
    await loc('#save-dialog').waitFor({state:'hidden'});
    await ready();
    // Unlock by proof dependencies, independent of how the book groups or
    // orders the exercises. Then check every section, including earlier ones.
    for(const q of proofs){
      const section=gameSectionFor.get(q.id);
      await read(section);
      await row(q).click();
      await ready();
      await selection(section,q);
      await submit(section,q);
      if(q===first){
        await page.reload();
        await ready();
        await selection(section,q);
        await submit(section,q);
      }
    }
    for(const section of gameSections)await read(section);
    assert.deepEqual(errors,[]);
    assert.equal(passed.size,proofs.length);
    console.log(creative?'Creative':'Survival',gameSections.length,'sections,',gameQuestions.length,
      'reward labels, real proofs, reload and resubmission OK');
  }finally{await page.close()}
}

const browser=await chromium.launch();
try{
  await check(browser,false);
  await check(browser,true);
}finally{await browser.close()}

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {sectionForLine} from '../../guided/content/curriculum.mjs';
import {allTolls} from '../../guided/course/economy.mjs';
import {gateTitle} from '../../guided/course/unlock-cards.mjs';
import {toggleExtras} from '../optional/settings-ui.mjs';
import {nativeRewards,nativeRewardGroups} from '../../guided/data/economy-map.mjs';
import {stages} from '../../guided/optional/budget.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const json=async file=>JSON.parse(await readFile(new URL(file+'.json',root),'utf8'));
const catalog=await json('data/catalog');
const commands=(await json('content/classic-walkthroughs'))[117][0].commands;
const item=n=>catalog.find(q=>q.sourceLine===n);
const gate=n=>allTolls.find(t=>t.sourceLine===n&&!t.hint);
const base='http://book.test/';
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1410,height:875}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'};
  await page.route(base+'**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1),contentType=mime[file.split('.').at(-1)];
    return contentType?route.fulfill({path:fileURLToPath(new URL(file,root)),contentType}):route.abort();
  });
  page.setDefaultTimeout(12000);
  const loc=s=>page.locator(s),click=s=>loc(s).first().click();
  const ready=()=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
  await page.goto(base+'index.html');
  await ready();
  async function snapshot(){
    await click('#open-save');
    const download=page.waitForEvent('download');
    await click('#export-full');
    const save=JSON.parse(await readFile(await (await download).path(),'utf8'));
    await click('#save-dialog .close');
    return save;
  }
  const seed=await snapshot();
  async function load(line,flags=[],balance=2000,passed=[]){
    const save=structuredClone(seed),section=sectionForLine.get(line);
    Object.assign(save.book,{section,question:item(line).id,layer:section.startsWith('tt-')?'tt':'fs',preview:true});
    save.book.opened.push(section);
    save.engine.current.global[0].push(...passed.map(n=>item(n).hash),...flags);
    save.engine.current.global[1]=balance;
    await click('#open-save');
    await loc('#import-text').evaluate((el,text)=>{el.closest('details').open=true;el.value=text},JSON.stringify(save));
    await click('#import-paste');
    await click('#import-preview button');
    await loc('#save-dialog').waitFor({state:'hidden'});
    await ready();
  }
  const card=n=>loc('#page .unlock-card').filter({has:page.getByText(gateTitle(gate(n)),{exact:true}).and(loc('.pack-name'))});
  const status=n=>card(n).locator('.pack-status').innerText();
  async function checkBook(n,line,before=false){
    assert.equal(await loc('#search-dialog').isVisible(),false);
    assert.equal(await card(n).count(),1,'正文解锁卡 '+n);
    const row=loc('#page .question-row[data-question-id="'+item(line).id+'"]');
    await row.waitFor();
    await card(n).waitFor();
    const precedes=await row.evaluate((row,card)=>!!(row.compareDocumentPosition(card)&Node.DOCUMENT_POSITION_PRECEDING),await card(n).elementHandle());
    assert.equal(precedes,before,'解锁卡 '+n+' 与题目 '+line+' 的先后顺序');
  }
  async function openOffer(n,enabled){
    await card(n).locator('button.pack-name').click();
    const id=gate(n).shortcut?gate(n).id:n;
    const buy=loc('#unlock-routes [data-gate="'+id+'"] button.primary');
    await buy.waitFor();
    assert.equal(await loc('#search').inputValue(),'');
    assert.equal(await buy.isEnabled(),enabled,'支付条件 '+n);
    return buy;
  }
  const closeRoutes=()=>click('#search-dialog .close');
  const frame=page.frameLocator('#engine');
  async function run(lines){
    await frame.locator('#action-input').fill(lines.join('\n'));
    await frame.locator('#classic-execute').click();
    await ready();
  }

  // 有命题逻辑完备性元定理和足额推理素，仍要先取得「互推」。
  const priorTools=['neg','macro','hyp','.prop',gate(74).id,'mcpt'];
  await load(117,priorTools);
  await checkBook(308,117);
  assert.equal(gateTitle(gate(308)),'逆演绎与规则组合');
  const text=await card(308).innerText();
  for(const word of ['midt','mcmt','互推','49 µg'])assert.ok(text.includes(word),text);
  assert.equal(await status(308),'未解锁');
  await card(308).locator('.condition-body .pack-source').click();
  assert.match(await loc('#unlock-routes').innerText(),/给蕴含找反例/);
  await closeRoutes();
  await openOffer(308,false);
  await closeRoutes();
  await loc('#search').fill('给蕴含找反例');
  await click('[data-search=routes]');
  assert.equal(await loc('#unlock-routes [data-gate="308"]').count(),1);
  await closeRoutes();
  const composition='d :a1,mp 0 q';
  await run(['hyp p']);
  await frame.locator('#prop-list > .val').first().waitFor();
  await run([composition]);
  assert.match(await frame.locator('#hint').innerText(),/未找到推理规则/);
  assert.equal(await frame.locator('#prop-list > .val').count(),1);
  await load(117,['iff','midt'],48,[117]);
  assert.equal(await status(308),'还差 1 µg');
  await openOffer(308,false);
  await closeRoutes();

  // 在工作台实际证明前置题，再通过正文卡片购买。
  await load(117,priorTools,49);
  if((await loc('#target .primary').innerText()).includes('进入本题'))await click('#target .primary');
  await click('#page .practice-head button[aria-pressed=false]');
  await run(commands);
  await click('#target .primary');
  await loc('#target .feedback').filter({hasText:'证明已验证'}).waitFor();
  await ready();
  await closeRoutes(); // 自动弹出的「互推」介绍
  assert.equal(await loc('#page .question-row[data-question-id="'+item(117).id+'"]').count(),0);
  assert.equal(await status(308),'可购买');
  await click('#page .practice-head button[aria-pressed=true]');
  const before=(await snapshot()).engine.current.global;
  assert.ok(before[0].includes('iff')&&!before[0].includes('mcmt'));
  const buy=await openOffer(308,true);
  assert.equal(await buy.innerText(),'支付 49 µg 开通');
  await buy.click();
  await ready();
  await closeRoutes();
  assert.equal(await status(308),'已解锁');
  await page.reload();
  await ready();
  assert.equal(await status(308),'已解锁');
  const after=(await snapshot()).engine.current.global;
  for(const flag of ['midt','mcmt',gate(308).id])assert.equal(after[0].filter(v=>v===flag).length,1,flag);
  assert.equal(after[1],before[1]-49);
  assert.equal(after[2],before[2]+49);
  await card(308).locator('button.pack-name').click();
  assert.match(await loc('#tool-results [data-card="cmt"] summary').innerText(),/可用/);
  await closeRoutes();
  await run(['clear','hyp p',composition]);
  const result=frame.locator('#prop-list > .val').nth(1);
  assert.match((await result.textContent()).replace(/\s/g,''),/q[→>]p/);

  for(const [n,line,flags,passed] of [
    [303,374,['1st']],[499,470,['dE!']],[495,494,['dE!'],[494]],[1125,1124,['type'],[1124]],
    [297,326],[406,443,[],[402]],[489,470],[1087,1089,['type'],[1082]],[1269,1271,['type']]
  ]){
    await load(line,flags,gate(n).cost,passed);
    await checkBook(n,line,[297,406,489,1087,1269].includes(n));
    if(n===1269)assert.match(await card(n).innerText(),/也可通过.*两圈能否回到平凡环.*免付入口费/);
    await openOffer(n,true);
    await closeRoutes();
  }
  // 先走算术、先走集合论，均能找到共用的购买入口。
  for(const [n,line] of [[406,707],[489,491]]){
    await load(line,[],gate(n).cost,[402]);
    await loc('#page .pack-label .pack-source').filter({hasText:gate(n).title}).click();
    assert.ok(await loc('#unlock-routes [data-gate="'+n+'"] button.primary').isEnabled());
    await closeRoutes();
  }
  // 同一收费格的提示已经买过时，书页和实际购买按钮都应只报差额。
  for(const [n,line,flag] of [[495,494,'dE!'],[1125,1124,'type']]){
    const hint=allTolls.find(t=>t.sourceLine===n&&t.hint);
    const due=gate(n).cost-hint.cost;
    await load(line,[flag,'[set]book-hint:'+n],due,[line]);
    assert.ok((await card(n).locator('.unlock-condition').innerText()).includes(due+' µg'));
    const buy=await openOffer(n,true);
    assert.equal(await buy.innerText(),'支付 '+due+' µg 开通');
    await closeRoutes();
  }
  await load(1271,['type'],0,[1152]);
  assert.equal(await status(1269),'已解锁');
  await load(210);
  const lesson=await loc('#page').innerText();
  for(const word of ['给蕴含找反例','逆演绎与规则组合','midt','mcmt'])assert.ok(lesson.includes(word),'第一章第 4 节缺少 '+word);

  // Remaining funds cover the first gate, but not an unrelated hint
  // or an early purchase of the gate beyond it.
  await toggleExtras(page,true);
  const coins=new Map([...[...nativeRewards.values()].flat(),...nativeRewardGroups].map(c=>[c.sourceLine,c.id]));
  const claimed=stages[0][1].map(n=>coins.get(n));
  const floor=gate(272).cost;
  await load(38,claimed,floor);
  const hint=loc('#hint-pane [data-hint-level="1"]');
  await loc('#target button').filter({hasText:'分步提示'}).click();
  await hint.locator('summary').click();
  assert.match(await loc('#hint-pane').innerText(),/预留 101 µg/);
  assert.match(await hint.innerText(),/还差 1 µg/);
  assert(await hint.locator('button.primary').isDisabled());
  await load(117,[...claimed,'iff'],floor+gate(308).cost-1,[117]);
  assert.equal(await status(308),'还差 1 µg');
  await openOffer(308,false);
  await closeRoutes();
  await load(117,[...claimed,'iff'],floor+gate(308).cost,[117]);
  await (await openOffer(308,true)).click();
  await ready();
  assert.equal((await snapshot()).engine.current.global[1],floor);
  // Paying the first gate itself uses the reserve. Do not count it twice.
  await load(117,[...claimed,...stages[1][1].map(n=>coins.get(n)),'iff'],floor+gate(308).cost,[117]);
  await (await openOffer(308,true)).click();
  await ready();
  assert.equal((await snapshot()).engine.current.global[1],floor);
  assert.deepEqual(errors,[]);
  console.log('正文付费解锁卡通过。已验证互推前置、支付、重载后规则组合与另九处入口。');
}finally{await browser.close()}

import assert from 'node:assert/strict';
import {sections as formal} from '../../guided/content/logic/fs.mjs';
import {sections as types} from '../../guided/content/types/tt.mjs';
import {lessonFlow} from '../../guided/course/lesson-flow.mjs';
import {courseReadings} from '../../guided/course/readings.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {readFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {cardForTool} from '../../guided/course/unlock-cards.mjs';
import {packById} from '../../guided/course/pack-access.mjs';
import {directRewardsFor,allTolls} from '../../guided/course/economy.mjs';
import {visibleTools,proofSources} from '../../guided/course/proof-unlocks.mjs';
import {unlockItems} from '../../guided/content/unlock-items.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const shots=process.argv.includes('--screenshots');
const output=new URL('../../tmp/unlocks/',import.meta.url);
if(shots)await mkdir(output,{recursive:true});
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',root),'utf8'));
const catalog=await json('data/catalog');
const steps=(await json('content/classic-walkthroughs'))[689][0].commands;
const item=n=>catalog.find(q=>q.sourceLine===n);
const base='http://book.test/';
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1410,height:875},colorScheme:'dark'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'};
  await page.route(base+'**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    const contentType=mime[file.split('.').at(-1)];
    return contentType?route.fulfill({path:fileURLToPath(new URL(file,root)),contentType}):route.abort();
  });
  page.setDefaultTimeout(12000);
  const loc=s=>page.locator(s),click=s=>loc(s).first().click();
  const ready=()=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
  const amount=loc('#target .target-reward'),wallet=loc('#wallet');
  async function capture(name,node=page){
    if(!shots)return;
    await page.mouse.move(1,1);
    await loc('#toast').waitFor({state:'hidden'});
    await node.screenshot({path:fileURLToPath(new URL(name+'.png',output))});
  }
  await page.goto(base+'index.html');
  await ready();
  await click('#open-save');
  const download=page.waitForEvent('download');
  await click('#export-full');
  const seed=JSON.parse(await readFile(await (await download).path(),'utf8'));
  await click('#save-dialog .close');
  // Fixtures describe the progress immediately before the tested action.
  // Only the workbench can supply the last proof and its new receipts.
  async function load(line,section,passed,flags,balance=2000,opened=[section]){
    const save=structuredClone(seed);
    Object.assign(save.book,{section,question:item(line).id,layer:'fs',preview:true});
    save.book.opened.push(...opened);
    save.engine.current.global[0].push(...passed.map(n=>item(n).hash),...flags);
    save.engine.current.global[1]=balance;
    await click('#open-save');
    await loc('#import-text').evaluate((el,text)=>{el.closest('details').open=true;el.value=text},JSON.stringify(save));
    await click('#import-paste');
    await click('#import-preview button');
    await loc('#save-dialog').waitFor({state:'hidden'});
    await ready();
  }
  async function verifyRewardText(){
    const result=await page.evaluate(()=>{
      const row=document.querySelector('#page .question-row.selected');
      const left=row.querySelector(':scope > .reward-summary');
      const right=document.querySelector('#target .target-reward');
      const purpose=row.querySelector('.question-purpose');
      const style=el=>{
        const css=getComputedStyle(el);
        return [el.textContent,css.fontFamily,css.fontSize,css.fontWeight,css.fontVariantNumeric,css.lineHeight,css.color];
      };
      return {left:style(left),right:style(right),
        inBadges:!!row.querySelector('.question-badges .reward-summary,[data-badge=reward]'),
        ordered:!purpose||purpose.nextElementSibling===left,
        below:!purpose||left.getBoundingClientRect().top>=purpose.getBoundingClientRect().bottom-1};
    });
    assert.deepEqual(result.left,result.right);
    assert(!result.inBadges&&result.ordered&&result.below,JSON.stringify(result));
  }
  async function inspect(){
    await verifyRewardText();
    const workspace=loc('#engine');
    const before=await workspace.boundingBox();
    await amount.click();
    await loc('#statement-sheet').waitFor();
    assert.deepEqual(await workspace.boundingBox(),before,'奖励详情不能挤压工作台');
    assert.equal(await loc('#target .income-options').count(),0);
    assert(!(await loc('#target').innerText()).includes('奖励：0 µg'));
  }
  async function routes(id){
    await loc('#search').fill(id);
    await click('[data-search=routes]');
    await loc('#unlock-routes .progress-intro').waitFor();
  }
  const tools=['1st','dE','iff','neg','andor','.prop','macro','hyp','mct','mdt'];
  await load(689,'logic-rewrite',[326,371,418,682,686],tools);
  await routes('mifft');
  const replacement=loc('#unlock-routes .unlock-route').filter({has:loc('.reward-summary')});
  assert.equal(await replacement.locator('.proof-choices[data-done=true]').count(),5);
  assert.equal(await replacement.locator('.proof-choices[data-done=false] .proof-link').count(),2);
  assert.match(await loc('#unlock-routes').innerText(),/还差 4 mg/);
  await capture('options',loc('#search-dialog'));
  await click('#search-dialog .close');
  await click('#target .primary');
  await ready();
  const frame=page.frameLocator('#engine');
  async function run(commands){
    await frame.locator('#action-input').fill(commands.join('\n'));
    await frame.locator('#classic-execute').click();
    await ready();
  }
  await run(steps.slice(0,-1));
  await inspect();
  const panel=loc('#full-statement');
  assert.match(await panel.innerText(),/已完成 5 \/ 6 组/);
  assert.equal(await amount.innerText(),'奖励：29 µg · 未领，合证奖励：1 mg · 未领');
  assert.match(await wallet.innerText(),/2 mg/);
  assert.equal(await panel.locator('.proof-choices').count(),6);
  assert.equal(await panel.locator('.current-proof').count(),1);
  assert.equal(await panel.locator('button.proof-link').count(),8);
  assert.equal(await panel.getByText('存在量词分配到析取',{exact:true}).count(),1);
  await capture('before');
  await capture('before-details',loc('#statement-sheet'));
  await run(steps.slice(-1));
  await click('#target .primary');
  await ready();
  assert.match(await loc('#target .feedback').innerText(),/本次已领 1,029 µg/);
  assert.match(await wallet.innerText(),/3,029 µg/);
  assert.equal(await amount.innerText(),'奖励：29 µg · 已领，合证奖励：1 mg · 已领');
  await inspect();
  assert.equal(await panel.locator('.proof-choices[data-done=true]').count(),6);
  assert.match(await panel.innerText(),/互推替换元定理 · 已解锁/);
  await capture('after');
  await capture('after-details',loc('#statement-sheet'));
  await click('#target .primary');
  await ready();
  assert.match(await wallet.innerText(),/3,029 µg/);
  assert.doesNotMatch(await loc('#target .feedback').innerText(),/本次已领/);
  await capture('repeat');
  console.log('PASS  5 / 6 → 6 / 6，工作台通过 689，增加 29 + 1000 µg，重验余额不变。');
  await click('#statement-sheet .close');

  await page.emulateMedia({colorScheme:'light'});
  const coin=directRewardsFor(757)[0];
  for(const paid of [false,true]){
    await load(757,'arith-order',paid?[733]:[],['peano','1st','neg','add-mul',...(paid?[coin.id]:[])]);
    await inspect();
    const state=paid?'已领':'未领';
    assert.equal(await amount.innerText(),'共享奖励：5.1 mg · '+state);
    assert.equal(await panel.locator(':scope > .income-options .proof-link').count(),2);
    assert((await panel.innerText()).includes('5.1 mg · '+state));
    await capture(paid?'shared-claimed':'shared-unclaimed');
    await click('#statement-sheet .close');
  }
  await load(111,'logic-macro',[],['macro','hyp']);
  assert.equal(await amount.innerText(),'奖励：5 µg · 未领，共享奖励：8 µg · 未领');
  if(shots){
    await loc('#target').getByRole('button',{name:'回到题目',exact:true}).click();
    const row=loc('#page .question-row.selected');
    await row.scrollIntoViewIfNeeded();
    await capture('sides');
    await capture('card',row);
  }
  await inspect();
  await capture('mixed');
  await click('#statement-sheet .close');
  const coins=directRewardsFor(594);
  for(const [count,state,file] of [[0,'未领','none'],[1,'已领 5 mg','partial'],[2,'已领','all']]){
    const receipts=coins.slice(0,count);
    const passed=receipts.map(coin=>coin.lines.find(line=>line!==594));
    await load(594,'sets-int',passed,['aExt','peano','iff','dfZ','d()','add-mul',...receipts.map(c=>c.id)]);
    assert.equal(await amount.innerText(),'共享奖励：10 mg · '+state);
    await page.mouse.move(1,1);
    if(shots)await loc('#target').screenshot({path:fileURLToPath(new URL('total-'+file+'.png',output))});
    await verifyRewardText();
    if(shots&&count===1)await capture('partial-card',loc('#page .question-row.selected'));
    await inspect();
    assert.equal(await panel.locator('summary').filter({hasText:' · 已领'}).count(),count);
    if(count===1)await capture('partial');
    await click('#statement-sheet .close');
  }
  console.log('PASS  独立、共享、部分领取和零额隐藏。');

  await page.setViewportSize({width:1410,height:1000});
  await load(689,'logic-rewrite',[2806],tools,1090000);
  await routes('dR');
  const free=loc('#unlock-routes > details').first(),paid=loc('#unlock-routes [data-gate="2811"]');
  assert.equal(await free.locator('.proof-choices').count(),10);
  assert.equal(await free.locator('.proof-link').count(),11);
  assert.equal(await paid.locator('.pack-source').count(),4);
  assert(await paid.locator('button.primary').isDisabled(),'只有 2806 不能从支路内部购买');
  await click('#search-dialog .close');
  await load(689,'logic-rewrite',[2804,2803,2806],tools,1090000);
  await routes('dR');
  assert(await paid.locator('button.primary').isEnabled());
  assert(await free.locator('.proof-link').evaluateAll(links=>links.every((el,i)=>
    !i||el.getBoundingClientRect().top>=links[i-1].getBoundingClientRect().bottom-1)),
    '各条前置命题应分行显示');
  assert.match(await paid.innerText(),/全部通过.*或通过/s);
  await capture('real',loc('#search-dialog'));
  await click('#search-dialog .close');
  for(const width of [375,320]){
    await page.setViewportSize({width,height:710});
    for(const [line,section] of [[689,'logic-rewrite'],[555,'sets-pairs']]){
      await load(line,section,[],tools);
      if(!await loc('#target').isVisible())await click('#mobile-pane');
      await loc('#target').waitFor();
      await page.evaluate(()=>document.fonts.ready.then(()=>{}));
      const size=await loc('#target').evaluate(t=>({width:t.scrollWidth,client:t.clientWidth,height:t.offsetHeight}));
      assert(size.client>0 && size.width<=size.client+1 && size.height<290,JSON.stringify({width,line,size}));
    }
  }
  await page.setViewportSize({width:1360,height:850});
  await load(505,'sets-build',[371,418],tools);
  if(!await loc('#book').isVisible())await click('#mobile-pane');
  const row=loc('#page .question-row.selected');
  await row.evaluate(e=>e.scrollIntoView({block:'center'}));
  await page.mouse.move(1,1);
  for(const colorScheme of ['dark','light']){
    await page.emulateMedia({colorScheme});
    const colours=await row.evaluate(e=>{
      const rgb=el=>getComputedStyle(el).backgroundColor.match(/\d+/g).map(Number);
      const card=e.nextElementSibling;
      const label=card.querySelector('.condition-label'),body=card.querySelector('.condition-body');
      return {current:rgb(e),unlock:rgb(card),label:label.textContent,
        aligned:label.getBoundingClientRect().right<body.getBoundingClientRect().left};
    });
    const {current:[r,g,b],unlock:[ur,ug,ub]}=colours;
    assert(r>g&&r>b&&ub>ur&&ub>ug,JSON.stringify(colours));
    assert(colours.aligned&&colours.label==='解锁条件');
    await capture('card-'+colorScheme,loc('#book'));
  }
  await click('#target .target-heading');
  const title=await row.locator('.qname').innerText();
  assert.equal(await panel.getByRole('button',{name:title,exact:true}).count(),0);
  assert((await panel.locator('.condition-body span.pack-source').count())>0);
  await click('#statement-sheet .close');
  // Navigate through the same deep links used by the guide. Opening sections
  // in a test fixture does not grant their tools or mark any questions passed.
  // Extensions may be collected before the base tactic. The reference must
  // point at the missing tool instead of advertising an unusable command.
  for(const [flags,expected] of [
    [['ttelimeq'],'可预读'],[['ttdestruct'],'可预读'],
    [['ttelimeq','ttdestruct'],'可用']
  ]){
    await load(51,'pro-first',[],['type','ttactic1',...flags]);
    await loc('#search').fill('destruct p');
    await click('[data-search=tools]');
    const ref=loc('#search-dialog [data-card="destruct p"]');
    assert((await ref.locator('summary').innerText()).includes(expected),flags.join(','));
    if(flags.length===1&&flags[0]==='ttelimeq'){
      await ref.evaluate(el=>el.open=true);
      await ref.locator('button').filter({hasText:'查看解锁条件'}).click();
      assert((await loc('#search-dialog').innerText()).includes('分类与化简'));
      assert(!(await loc('#search-dialog').innerText()).includes('列表、分类与化简'));
    }
    await click('#search-dialog .close');
  }
  // The same exercise must stay discoverable without advertising when to try it.
  const earlier=[326,328,373,335,342,341];
  const targetQuestion='[data-question-id="'+item(344).id+'"]';
  for(const [region,name] of [['#page .page-end','继续本节未通过题'],['#target','下一道未通过题']]){
    await load(341,'first-scope',earlier,['1st'],0);
    await loc(region).getByRole('button',{name,exact:true}).click();
    await loc('#page .question-row.selected'+targetQuestion).waitFor();
    await ready();
  }
  await click('#search');await loc('#search').fill('');await click('[data-search=routes]');
  await click('#route-tabs [data-mode=all]');
  await click('#unlock-routes [data-gate="303"] > summary');
  await loc('#unlock-routes [data-gate="303"] .income-options '+targetQuestion).waitFor({state:'attached'});
  await click('#search-dialog .close');
  await load(344,'first-scope',[],[]);
  const optional=loc('#page .question-row.selected');
  const beforeTools=await optional.innerText();
  assert.doesNotMatch(beforeTools,/回访|分离公理|稍后|留到|选做/);
  const laterTools=['aSep','.filter','d{@|}'];
  await load(344,'first-scope',[1732],laterTools);
  assert.equal(await optional.innerText(),beforeTools);
  await load(1732,'sets-ext',[1732],laterTools);
  assert.doesNotMatch(await loc('#page, #target').evaluateAll(nodes=>nodes.map(n=>n.innerText).join(' ')),/回访|能把关于 y 的断言推广/);
  console.log('PASS  取得相关工具前后，量词练习留在原处，无额外提醒。');
  await load(51,'pro-first',[],[],0,Object.keys(groupSpecs));
  let cards=0,frames=0;
  const contents=new Map();
  const sections=[...formal,...types];
  for(const [section,groups] of Object.entries(groupSpecs)){
    const lines=groups.flatMap(g=>g.lines);
    await page.evaluate(n=>{location.hash='q-'+n},lines[0]);
    await page.waitForFunction(id=>document.querySelector('#page .question-row.selected')?.dataset.questionId===id,item(lines[0]).id);
    const data=await loc('#page').evaluate(root=>{
      const cards=[...root.querySelectorAll('.unlock-card')];
      const names=cards.map(e=>[e.querySelector('.pack-name')?.textContent,e.querySelector('.unlock-items')?.textContent]);
      const broken=cards.filter(e=>e.querySelector('.contents-label')?.textContent!=='解锁内容'||
        !e.querySelector('.unlock-items')?.textContent||!e.querySelector('.condition-label')||!e.querySelector('.unlock-purpose')?.textContent||
        !e.querySelector('.pack-name')?.textContent||e.scrollWidth>e.clientWidth+1);
      const lesson=[],diagram=root.querySelector('figure.visual');
      for(const el of root.querySelectorAll('.prose h2, .reading > summary, figure.visual, .question-row')){
        if(el===diagram)lesson.push('figure');
        else if(el.matches('.question-row'))lesson.push(el.dataset.questionId);
        else if(el.matches('h2'))lesson.push(el.textContent);
        else if(el.textContent.startsWith('推导讲义 · '))lesson.push(el.textContent.slice('推导讲义 · '.length));
      }
      const svg=diagram.querySelector('svg'),button=diagram.querySelector('button');
      const states=new Set();
      while(!states.has(svg.getAttribute('aria-label'))){
        const state=svg.getAttribute('aria-label'),text=diagram.querySelector('figcaption').textContent;
        const {x,y,width,height}=svg.getBBox();
        if(!state||!text||text==='undefined'||states.size>=10||x< -1||y< -1||x+width>381||y+height>120)
          throw Error('图解显示异常 '+state+' '+text);
        states.add(state);
        button.click();
      }
      return {lesson,states:states.size,count:cards.length,names,
        broken:broken.map(e=>e.textContent.slice(0,65)),
        hidden:root.textContent.match(/(?:第\s*\d+\s*题|\btt[a-z]{3,}\b|book\d+L\d+|本组练习|已开通|钥匙|回访|可留到|已有相关工具|后再回来)/g)};
    });
    const flow=lessonFlow(sections.find(s=>s.id===section),courseReadings);
    const expected=[...lines,0].flatMap(n=>{
      const before=(flow.get(n)||[]).map(({kind,item})=>kind==='figure'?'figure':item.title);
      return n?[...before,item(n).id]:before;
    });
    assert.deepEqual(data.lesson,expected,section);
    assert(data.states>=2,section);
    frames+=data.states;
    assert.deepEqual(data.broken,[],section);
    assert.equal(data.hidden,null,section);
    for(const [title,names] of data.names){
      assert(!contents.has(title),'教材正文重复出现同一张解锁卡 '+title+' / '+section);
      contents.set(title,names);
    }
    cards+=data.count;
  }
  const purchases=allTolls.filter(g=>!g.hint);
  const ids=visibleTools([...proofSources.flatMap(r=>r.tools),...purchases.flatMap(g=>g.grants)]);
  for(const id of new Set(ids)){
    const pack=packById.get(id),card=pack||cardForTool.get(id);
    assert(card&&contents.has(card.title),'正文缺少解锁卡 '+id);
    if(!pack&&!card.exercise)for(const name of unlockItems([id])){
      assert(contents.get(card.title).includes(name),'正文未列出解锁内容 '+card.title+' / '+name);
    }
  }
  for(const gate of purchases)if(!visibleTools(gate.grants).length)assert(contents.has(gate.title),'正文缺少练习入口 '+gate.title);
  assert.equal(contents.get('逆演绎与规则组合'),'midt、mcmt');
  assert.equal(contents.get('分离公理模式与子集记号'),'aSep、d<');
  assert.equal(contents.get('有序对、二元关系与集合等势'),'d()、dRel、dEquiv');
  assert.equal(contents.get('合取与析取'),'d&、d|');
  assert.equal(contents.get('命题逻辑自动推理'),'mcpt（含 mcdt、midt）');
  assert.equal(contents.get('从数对取出分量'),'pr0、pr1、prd1');
  assert.equal(contents.get('命题逻辑定理包'),'62 条定理');
  assert.match(contents.get('ZFC 公理简写包'),/共 9 条简写/);
  for(const [name,title] of [['d&','合取与析取'],['pr0','从数对取出分量']]){
    await loc('#search').fill(name);
    await click('[data-search=routes]');
    const result=loc('#unlock-routes .unlock-route').filter({hasText:title}).first();
    assert(await result.count(),name+' 应当能按工作台中的名称检索');
    assert((await result.locator('.unlock-items').textContent()).includes(name));
    await click('#search-dialog .close');
  }
  console.log('PASS  '+Object.keys(groupSpecs).length+' 节的讲解及练习顺序，'+frames+' 个交互图状态，'+cards+' 处解锁卡片。');
  assert.deepEqual(errors,[]);
  console.log('PASS  实数解锁条件、窄屏和长题面。');
}finally{await browser.close()}

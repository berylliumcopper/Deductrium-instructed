// Focused book/bridge integration checks. Use a blank browser profile and the
// normal import flow so native keys, receipts and current proof records coexist.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {displayProofGroups,meetsGroups} from '../../guided/course/conditions.mjs';
import {proofSources} from '../../guided/course/proof-unlocks.mjs';
import {nativeRewardGroups} from '../../guided/data/economy-map.mjs';
import {allTolls} from '../../guided/course/economy.mjs';
import {sectionForLine} from '../../guided/content/curriculum.mjs';
import {lessonFor as formalLesson} from '../../guided/content/logic/fs.mjs';
import {lessonFor as typeLesson} from '../../guided/content/types/tt.mjs';

// Interpret the displayed choices and check them against actual eligibility,
// including partial proof sets and imported receipts for earlier routes.
let combinations=0;
for(const {requirements} of [...proofSources,...allTolls,...nativeRewardGroups]){
  if(!requirements)continue;
  const shown=displayProofGroups(requirements);
  const lines=[...new Set(requirements.flatMap(group=>group.lines))];
  const flags=[...new Set(requirements.flatMap(group=>group.legacyFlag?[group.legacyFlag.id]:[]))];
  const passed=new Set();
  for(let receipt=0;receipt<2**flags.length;receipt++){
    const has=flag=>Boolean(receipt&(1<<flags.indexOf(flag.id)));
    for(let mask=0;mask<2**lines.length;mask++){
      passed.clear();
      for(const [i,n] of lines.entries())if(mask&(1<<i))passed.add(n);
      const displayed=shown.every(part=>part.paths?part.paths.some(path=>path.every(n=>passed.has(n))):
        part.lines.some(n=>passed.has(n))||Boolean(part.legacyFlag&&has(part.legacyFlag)));
      assert.equal(displayed,meetsGroups(requirements,passed,has),'显示的解锁条件与实际判定不符');
      combinations++;
    }
  }
}
console.log('已核对 '+combinations+' 种练习与存档状态下的解锁条件。');

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url),base='http://book.test/';
const catalog=JSON.parse(await readFile(new URL('data/catalog.json',root)));
const question=n=>catalog.find(q=>q.sourceLine===n);
const title=n=>(question(n).kind.startsWith('t')?typeLesson:formalLesson)(question(n)).title;
const toll=n=>allTolls.find(g=>g.sourceLine===n&&!g.hint);
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1320,height:840}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'};
  await page.route(base+'**',route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    const contentType=mime[file.split('.').at(-1)];
    return contentType?route.fulfill({path:fileURLToPath(new URL(file,root)),contentType}):route.abort();
  });
  page.setDefaultTimeout(10000);
  const loc=s=>page.locator(s);
  const ready=()=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
  const saved=()=>page.evaluate(async()=> (await import('./app/storage.mjs')).loadBook());
  await page.goto(base+'index.html');
  await ready();
  await loc('#open-save').click();
  const download=page.waitForEvent('download');
  await loc('#export-full').click();
  const seed=JSON.parse(await readFile(await (await download).path(),'utf8'));
  await loc('#save-dialog .close').click();
  async function load(passed,flags=[],amount=10000,line=208,history=[]){
    const open=loc('.side-sheet:not([hidden]) .close');
    if(await open.count())await open.first().click();
    const save=structuredClone(seed),section=sectionForLine.get(line);
    Object.assign(save.book,{section,question:question(line).id,layer:'fs',preview:true});
    save.book.opened.push(section);
    save.book.historical.push(...history.map(n=>question(n).id));
    save.engine.current.global[0].push(...passed.map(n=>question(n).hash),...flags);
    save.engine.current.global[1]=amount;
    await loc('#open-save').click();
    await loc('#import-text').evaluate((el,text)=>{el.closest('details').open=true;el.value=text},JSON.stringify(save));
    await loc('#import-paste').click();
    await loc('#import-preview button').click();
    await loc('#save-dialog').waitFor({state:'hidden'});
    await ready();
    assert.deepEqual(errors,[]);
  }
  async function find(term){
    await loc('#search').fill(term);
    await loc('[data-search=routes]').click();
    assert.deepEqual(errors,[]);
  }
  async function gate(n,disabled){
    await find(toll(n).title);
    const row=loc('#unlock-routes [data-gate="'+(toll(n).shortcut?toll(n).id:n)+'"]');
    if(!await row.evaluate(el=>el.open))await row.locator(':scope > summary').click();
    assert.equal(await row.locator('.primary').isDisabled(),disabled,'购买按钮 '+n+' '+await row.innerText());
    return row;
  }
  const pack=loc('#pack-content .pack-card');
  async function showPack(id,state){
    const offer=loc('#page .pack-offer[data-pack="'+id+'"]');
    assert.equal(await offer.locator('.pack-status').innerText(),state);
    await offer.locator('.pack-name').click();
    assert((await pack.locator(':scope > summary').innerText()).endsWith(state));
  }
  async function buy(card,tool,balance){
    await card.locator('.primary').click();
    await ready();
    const [ids,cash]=(await saved()).engine.current.global;
    assert(ids.includes(tool),'缺少 '+tool);
    assert.equal(cash,balance);
  }
  const entrance=id=>loc('#page .entrance-row').filter({has:loc('.entrance-destinations [data-section="'+id+'"]')});
  await load([],[],0,120);
  assert.equal(await loc('#page .entrance-row').count(),2);
  const connect=entrance('logic-connect'),rewrite=entrance('logic-rewrite');
  assert.match(await connect.innerText(),/并且、或者、当且仅当/);
  assert.deepEqual(await connect.locator('button.pack-source').allTextContents(),[title(120),title(117),'合取与析取']);
  assert.deepEqual(await rewrite.locator('button.pack-source').allTextContents(),[title(117),'互推']);
  await connect.locator('.entrance-destinations button').click();
  assert.equal(await loc('#index-results > h3').first().innerText(),'并且、或者、当且仅当');
  await loc('#library-dialog .close').click();
  await load([],[],0,581);
  const signed=entrance('arith-signed');
  assert.deepEqual(await signed.locator('button.pack-source').allTextContents(),[title(581),title(575)]);
  assert.match(await signed.innerText(),/都要通过/);
  await load([],[],0,1134);
  const winding=entrance('tt-winding');
  assert.equal(await winding.locator('.condition-line').count(),2);
  assert.match(await winding.innerText(),/各项都要满足/);
  assert.equal(await entrance('tt-int').locator('.entrance-destinations button').count(),2);
  // Section entrances read book history or the alternative tool. An engine
  // receipt alone does not populate the book history in a full backup.
  for(const [history,tools] of [[[1134],[]],[[],['ttZ']]]){
    await load(history,tools,0,1154,history);
    assert.equal(await winding.locator('.condition-line').count(),2);
    assert.doesNotMatch(await winding.locator('.condition-line').first().innerText(),/已满足/);
    assert.match(await winding.locator('.condition-line').last().innerText(),/已满足/);
  }
  await load([402],['aExt'],166,443);
  const separation=loc('#page .unlock-card').filter({hasText:'分离公理模式与子集记号'});
  assert.equal(await separation.count(),1);
  assert.equal(await separation.locator('.unlock-items').textContent(),'aSep、d<');
  assert.equal((await separation.innerText()).match(/166 µg/g)?.length,1,'共用的购买费用只列一次');
  for(const name of ['aSep','子集记号']){
    await find(name);
    const route=loc('#unlock-routes .unlock-items').filter({hasText:'aSep'});
    assert.equal(await route.count(),1);
    assert.equal(await route.textContent(),'aSep、d<');
    await loc('#search-dialog .close').click();
  }
  await buy(await gate(411,false),'aSep',0);
  assert((await saved()).engine.current.global[0].includes('d<'));
  await load([208],[],100);
  await showPack('.prop','还差 1 µg');
  assert(await pack.locator('.primary').isDisabled());
  assert.equal(await pack.locator('.proof-choices').count(),6);
  await load([208],[],101);
  await showPack('.prop','可购买');
  await buy(pack,'.prop',0);
  assert.match(await pack.locator(':scope > summary').innerText(),/已解锁/);
  await load([363],['1st'],5000,385);
  await showPack('.1st','未解锁');
  assert.equal(await pack.locator('.proof-choices').count(),5);
  await pack.getByRole('button',{name:'前 2 组练习',exact:true}).click();
  assert(await pack.locator('.group-total').evaluate(node=>document.activeElement===node));
  assert(await pack.locator('.primary').isDisabled());
  await load([363,385],['1st'],5000,385);
  await showPack('.1st','可购买');
  assert(await pack.locator('.primary').isEnabled());
  await load([363,385,391,392,397],['1st'],0,392);
  await showPack('.1st','可领取');
  await buy(pack,'.1st',0);
  console.log('定理包的证明、购买和领取已核对。');

  await load([326,371,678,682,687],['iff'],10000,689);
  await loc('#target .target-heading').click();
  assert.equal(await loc('#full-statement .proof-choices').count(),6,'同一份合证条件只列一次');
  await loc('#statement-sheet .close').click();
  await find('mifft');
  const groups=loc('#unlock-routes .unlock-route').filter({has:loc('.reward-summary')});
  assert.equal(await groups.locator('.proof-choices[data-done=true]').count(),5);
  assert.equal(await groups.locator('.proof-choices[data-done=false]').count(),1);
  const replace=loc('#unlock-routes [data-gate="shortcut:694"]');
  await buy(replace,'mifft',4000);
  assert(!(await saved()).engine.current.global[0].includes('.prop'));
  const first=[229,237,242,243,287,288,289,290];
  await load([...first,120,193]);
  const partial=await gate(198,true);
  assert.equal(await partial.locator('.gate-exercises').count(),4);
  assert.match(await partial.innerText(),/任选一条路线/);
  await load([...first,120,153],[],130);
  await buy(await gate(198,false),'mcpt',0);
  await load([287,288,289],['delK','delL'],0);
  await gate(198,true);
  await load([287,288,289,290],['delK','delL'],0);
  await buy(await gate(198,false),'mcpt',0);
  console.log('互推替换与奖金分离，自动推理的两把钥匙和旧档补领已核对。');

  await load([1124,1154,1161,1162],['tteqv']);
  const payment=await gate(1174,true);
  assert.equal(await payment.locator('button.pack-source').count(),7,'独立购买页仍列出工具与六道题');
  await load([1124,1154,1161,1162,1422],['tteqv']);
  await gate(1174,false);
  await load([],['ttS1']);
  await gate(1275,true);
  await load([],['ttS1',toll(1269).hash]);
  await buy(await gate(1275,false),'ttcode_S1',9000);
  await load([2804],[],100000000);
  await gate(2811,true);
  await load([2804,2803,2806],[],100000000);
  await gate(2811,false);
  await load([2802],[],100000000);
  await gate(2811,false);
  await loc('#search').fill('');
  assert.equal(await loc('#unlock-routes [data-gate]').count(),allTolls.filter(g=>!['.prop','.1st','.zfc','kit+*'].some(id=>g.grants.includes(id))).length);
  for(const [name,line] of [['空集 ∅',494],['列表类型 List',1669]]){
    await loc('#route-tabs [data-mode=constructions]').click();
    await loc('#search').fill(name);
    const construction=loc('#unlock-routes [data-construction="'+line+'"]');
    await construction.getByRole('button',{name:/的取得条件$/}).click();
    if(line===494){
      const fee=loc('#unlock-routes [data-gate="shortcut:495"]');
      assert.match(await fee.innerText(),/501 µg/);
      assert(await fee.locator('.primary').isDisabled());
    }else{
      assert.equal(await loc('#unlock-routes .proof-choices').count(),2);
      assert.deepEqual(await loc('#unlock-routes .proof-path').evaluateAll(paths=>paths.map(p=>p.querySelectorAll('button.proof-link').length)),[1,6]);
      assert.match(await loc('#unlock-routes').innerText(),/左乘一/);
    }
  }
  const firstRoute=loc('#unlock-routes .unlock-route').first();
  for(const [id,lines] of [['mct',[208,210]],['sysrule',[359,356]],['ttelimeq',[964,965]]]){
    await find(id);
    assert.doesNotMatch(await loc('#unlock-routes .progress-intro').innerText(),/任选|任意|通过其中/);
    assert.deepEqual((await firstRoute.locator('.condition-body button.pack-source').allTextContents()).sort(),lines.map(title).sort());
    assert.match(await firstRoute.innerText(),/通过「.*」或「.*」/s);
  }
  for(const [id,groups,paths] of [['ttpow',2,[3,4]],['ttI',4,[4,3]],['ttfnext',6,[1,4,12]],['ttW',1,[1,7]]]){
    await find(id);
    assert.equal(await firstRoute.locator('.proof-choices').count(),groups,id);
    assert.deepEqual(await firstRoute.locator('.proof-path').evaluateAll(rows=>rows.map(row=>row.querySelectorAll('.proof-link').length)),paths,id);
    assert.doesNotMatch(await firstRoute.innerText(),/\/ 1 组/);
    if(groups===1)assert.equal(await firstRoute.locator('.choice-heading').count(),0);
  }
  await find('ttranseq');
  assert.equal(await firstRoute.locator('.proof-choices').count(),0);
  assert.equal(await firstRoute.locator('button.pack-source').count(),2);
  assert.match(await firstRoute.innerText(),/通过.*或/s);
  await find('ddiv');
  assert.equal(await firstRoute.locator('.proof-choices').count(),0);
  assert.match(await firstRoute.textContent(),/全部通过.*\/ 8 题/);
  await load([1668,1669,1672]);
  await find('ttpow');
  assert.match(await firstRoute.innerText(),/已完成 1 \/ 2 组/);
  assert.match(await firstRoute.locator('.proof-path').first().innerText(),/已通过 2 \/ 3 题/);
  await load([1124,1154,1161,1162,1422],['tteqv'],0,1163);
  const ext=loc('#page .unlock-card').filter({hasText:'函数外延公理'}).filter({has:loc('.proof-path')}).first();
  const common=ext.getByRole('button',{name:'前 5 组练习',exact:true});
  assert.match(await ext.textContent(),/已完成前 5 组练习/);
  await common.click();
  assert(await ext.locator('.group-total').evaluate(node=>node.open&&document.activeElement===node));
  await load([542,609,613],[],0,618);
  await loc('#target .target-heading').click();
  const panel=loc('#full-statement');
  assert.match(await panel.innerText(),/已完成 3 \/ 5 题/);
  assert.equal(await panel.locator('.proof-link').count(),5);
  const list=panel.locator('.income-options').filter({hasText:'合证奖励'});
  await list.locator('summary').click();
  await panel.getByRole('button',{name:'合证奖励',exact:true}).first().click();
  assert(await list.evaluate(node=>node.open&&document.activeElement===node));
  await loc('#statement-sheet .close').click();
  await load([],[],0,45);
  const waiver=loc('#target .economy-note button.pack-source');
  assert.equal(await waiver.textContent(),title(49));
  await waiver.click();await ready();
  assert.equal((await saved()).book.question,question(49).id);
  await load([],[],0,460);
  await loc('#target .pack-name').filter({hasText:'ZFC'}).click();
  await pack.locator('.pack-rules summary').click();
  const axioms=pack.locator('.pack-rules button.pack-source');
  assert.equal(await axioms.count(),9);
  await axioms.filter({hasText:'aExt'}).click();
  assert.equal(await loc('#unlock-routes [data-gate="406"]').count(),1);
  await loc('#search-dialog .close').click();
  await page.setViewportSize({width:380,height:760});
  await load([371],['I1','I2','I3'],0);
  await showPack('.prop','可领取');
  assert.equal(await pack.locator('.proof-choices[data-done=true]').count(),6);
  assert(await pack.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1));
  await buy(pack,'.prop',0);
  assert.deepEqual(errors,[]);
  console.log('类型层组合条件、替代收据和实数入口已核对。');
}finally{await browser.close()}

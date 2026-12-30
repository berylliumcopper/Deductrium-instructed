import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {RuleTree} from '../../guided/engine/library/rule-tree.mjs';
import {kitRules} from '../../guided/engine/algebra/kit.js';
import {allTolls,hintStepsFor} from '../../guided/course/economy.mjs';
import {measure,measureGamePage} from './game-render.mjs';
import {toggleExtras} from './settings-ui.mjs';
import {buildLibrary,newBook} from '../../guided/course/library.mjs';
import {buildReadingLibrary} from '../../guided/course/reading-library.mjs';
import {reasoningNotes} from '../../guided/content/logic/reasoning-notes.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {mass} from '../../guided/app/mass.mjs';
import {sections as logicSections,lessonFor as logicLesson} from '../../guided/content/logic/fs.mjs';
import {sections as typeSections,lessonFor} from '../../guided/content/types/tt.mjs';
const root=new URL('../../',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('guided/data/catalog.json',root),'utf8'));
const q=n=>catalog.find(t=>t.sourceLine===n);
const questionTitle=n=>(logicLesson(q(n))??lessonFor(q(n))).title;
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
let errors=[];
const unexpectedDialog=d=>{errors.push(d.message());return d.dismiss()};

async function open(){
 const page=await browser.newPage({viewport:{width:1420,height:850}});
 page.setDefaultTimeout(30000);
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack)});
 page.on('dialog',unexpectedDialog);
 await page.context().route('**/*',route=>{
  const path=new URL(route.request().url()).pathname;
  if(!/^\/(guided|original)\//.test(path))return route.abort();
  return route.fulfill({path:fileURLToPath(new URL(path.slice(1),root)),...(/\.m?js$/.test(path)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
 });
 return page;
}
const codec=new LegacyCodec('survival');
const fields=code=>codec.deserializeStr(code).split('-(=)-');
async function native(code,edit,creative=false,version='deductrium-main'){
 const n=await open();
 try{
  if(code)await n.addInitScript(([key,s])=>localStorage.setItem(key,s),[creative?'deductrium-creative-save':'deductrium-save',code]);
  await n.goto('http://localhost/original/'+version+'/index.html'+(creative?'?creative':''));
  await n.waitForSelector('#loading.hide',{state:'attached'});
  if(edit){await n.locator('#deduct-btn').click();const box=n.locator('#action-input');await box.fill('d CarrySwap');await box.press('Enter')}
  await n.locator('#progress-btn').click();
  await n.locator('.progress-btns button').first().click();
  assert.deepEqual(errors,[]);
  return await n.locator('#progress-txtarea').inputValue();
 }finally{await n.close()}
}
const frame=p=>p.frames().find(f=>f.url().includes('workbench.html'));
async function guided(creative=false,baseline=false){
 const p=await open();
 if(baseline){
    const source=await readFile(new URL('guided/engine/tt/gui.js',root),'utf8');
    assert(source.includes('filter = true'));
    await p.route('**/engine/tt/gui.js',route=>route.fulfill({
        body:source.replace('filter = true','filter = false'),contentType:'text/javascript'
    }));
 }
 await p.goto('http://localhost/guided/index.html'+(creative?'?creative':''));
 await p.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
 return p;
}
const rpc=(p,action,data={})=>p.evaluate(message=>new Promise((resolve,reject)=>{
 const requestId=crypto.randomUUID();
 function receive({data}){if(data?.requestId!==requestId)return;removeEventListener('message',receive);if(data.ok)resolve(data.value);else reject(Error(data.error))}
 addEventListener('message',receive);
 document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
}),{action,...data});
async function enter(p,text){
 if(!await p.locator('#engine').isVisible())await p.locator('button[data-layer=fs]').click();
 await rpc(p,'layer',{layer:'fs'});
 const box=frame(p).locator('#action-input');
 await box.fill(text);await box.press('Enter');
 if(await box.inputValue())throw Error('failed '+text+' '+(await box.inputValue()));
}

import {electives,offers} from '../../guided/optional/model.mjs';
import {gameSections,gameSectionFor,gameQuestions} from '../../guided/optional/game-chapter.mjs';
import {symmetrySections} from '../../guided/optional/symmetry-chapter.mjs';
import {symmetryCards} from '../../guided/optional/symmetry-reference.mjs';
import {trials} from '../../guided/optional/trials.mjs';
import {answers,borrowedNotes} from '../../guided/optional/answers.mjs';

const exercise=id=>electives.find(e=>e.id===id);
const idle=(p)=>p.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
const set=(p,enabled)=>rpc(p,'setOption',{enabled});
const buy=(p,id)=>rpc(p,'buyExtra',{id});
const gameTitles=gameSections.map(s=>s.title);
const symmetryQuestions=symmetrySections.flatMap(s=>s.questions);
const gameIndex=id=>gameSections.indexOf(gameSectionFor.get(id));
const pageRow=id=>'#page .question-row[data-question-id="'+id+'"]';
const electiveRow=id=>'#page .question-row[data-elective="'+id+'"]';
async function checkTarget(p,item){
    await p.locator(pageRow(item.id)+'.selected[aria-current=true]').waitFor({state:'attached'});
    assert.equal(await p.locator(electiveRow(item.id)+'.selected').count(),1);
    assert((await p.locator('#target .target-heading').innerText()).includes(item.title));
    assert.equal((await rpc(p,'snapshot')).current.id,item.id);
    assert.equal(await p.locator('#target .primary').innerText(),'验证证明');
    assert.equal(await p.locator('#target #bookmark').count(),1);
    assert((await p.locator('#target .formula-legend').innerText()).trim(),item.id+' lacks a goal in words');
    assert.equal(await p.locator('#page #elective,#target #elective').count(),0);
}
async function statement(p){
    await p.locator('#target .target-heading').click();
    const body=p.locator('#full-statement');
    await body.waitFor();
    return body;
}
async function closeStatement(p){
    if(await p.locator('#statement-sheet').isVisible())await p.locator('#statement-sheet .close').click();
}
async function reloadSaved(p){
    await p.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机');
    await p.reload();await p.locator('#target .target-heading').waitFor();await idle(p);
}
async function fresh(p,lines,tools,amount=100000){
    const s=await rpc(p,'snapshot');
    const {global}=s.current;
    global[0]=[...new Set([...global[0],...lines.map(n=>q(n).id),...tools])];
    global[1]=amount;
    delete s.current.fs;
    delete s.current.hsTable;
    return rpc(p,'restore',{state:s});
}
async function readerNavigation(){
    const p=await guided(true);
    try{
        await toggleExtras(p,true);
        const gap=exercise('opt.gap');
        await p.evaluate(id=>location.hash=id,gap.id);
        await p.waitForFunction(id=>document.querySelector('#guide-link').hash==='#'+id,gap.id);
        await idle(p);
        const [guide]=await Promise.all([p.waitForEvent('popup'),p.locator('#guide-link').click()]);
        guide.on('pageerror',e=>errors.push(e.message));
        await guide.locator('#index a[href="#opt.gap"][aria-current=true]').waitFor();
        assert.equal(guide.url(),'http://localhost/guided/guide.html?creative#opt.gap');
        assert.equal(await guide.locator('article h1').textContent(),gap.title);
        const prior=guide.locator('.notebook a[href="#q-775"]').filter({hasText:questionTitle(775)}).first();
        await prior.click();
        await guide.locator('#index a[href="#q-775"][aria-current=true]').waitFor();
        await guide.locator('.return').click();
        await p.waitForFunction(title=>document.querySelector('#target .target-heading').innerText.includes(title),questionTitle(775));
        await idle(p);
        await guide.goBack();
        await guide.locator('#index a[href="#opt.gap"][aria-current=true]').waitFor();
        await guide.locator('.return').click();
        await p.waitForFunction(title=>document.querySelector('#target .target-heading').innerText.includes(title),gap.title);
        await idle(p);
        assert.equal(p.context().pages().length,2);
        for(const item of electives){
            await guide.evaluate(id=>location.hash=id,item.id);
            await guide.waitForFunction(title=>document.querySelector('article h1').textContent===title,item.title);
            const anchors=await guide.locator('.notebook a').evaluateAll(list=>list.map(a=>[a.hash,a.textContent]));
            assert.ok(anchors.some(([hash,text])=>hash==='#q-'+item.anchor&&text.includes(questionTitle(item.anchor))),item.id);
            for(const id of item.requires){
                const native=typeof id==='number';
                if(!native&&!exercise(id))continue;
                const title=native?questionTitle(id):exercise(id).title;
                assert.ok(anchors.some(([hash,text])=>hash===(native?'#q-':'#')+id&&text===title),item.id+' '+title);
            }
        }
        await guide.close();
        for(const [scope,host] of [['all','#search-overview'],['tools','#tool-results'],['routes','#unlock-routes']]){
            await p.locator('#search').fill('kZAddComm');
            await p.locator('[data-search='+scope+']').click();
            await p.locator(host).getByRole('button',{name:'加法交换律 · kZAddComm'}).click();
            const law=p.locator('#optional-content [data-entry=kZAddComm]');
            await law.waitFor();
            assert.ok(await law.evaluate(el=>el===document.activeElement&&el.closest('details').open));
            await p.locator('#optional-sheet .close').click();
        }
        await p.locator('#search').fill('poly Q');
        await p.locator('[data-search=tools]').click();
        await p.locator('#tool-results').getByRole('button',{name:'打开有理数多项式化简'}).click();
        await p.locator('#optional-content [data-offer=polyQ] form input').waitFor();
        await p.locator('#optional-content [data-domain=N]').click();
        const side=Array(17).fill('a').join('+'),equation=side+'='+side;
        const form=p.locator('#optional-content form');
        await form.locator('input').fill(equation);
        await form.locator('button[type=submit]').click();await idle(p);
        await p.locator('#optional-sheet .close').click();
        await p.setViewportSize({width:320,height:740});
        await p.locator('#search').fill(side);
        for(const scope of ['all','tools','routes']){
            await p.locator('[data-search='+scope+']').click();
            const dialog=p.locator('#search-dialog');
            assert.ok((await dialog.innerText()).includes(equation),scope);
            assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),scope+' polynomial overflow');
        }
        await p.locator('#unlock-routes [data-search-offer] button').filter({hasText:equation}).click();
        await p.locator('#optional-content .extra-result:focus').waitFor();
        await p.locator('#optional-sheet .close').click();
        await p.setViewportSize({width:1420,height:850});
        await toggleExtras(p,false);
        await p.locator('#search').fill('kZAddComm');
        await p.locator('[data-search=tools]').click();
        assert.equal(await p.locator('#tool-results [data-search-offer]').count(),0);
        console.log('Reader navigation: '+electives.length+' guide pages, original links, return to the same workspace and all search tabs OK');
    }finally{await p.close()}
}
async function mobile(){
    const p=await guided();
    await p.setViewportSize({width:390,height:844});
    const lines=[715,719,720,721,722,735];
    await fresh(p,lines,['macro','1st','peano','add-mul','mcvt','mct','midt','mdt','mcmt'],15000);
    await p.locator('#open-save').click();
    await p.locator('#optional-switch').click();await p.locator('#optional-confirm').click();
    await p.locator('#optional-switch[aria-checked=true]').waitFor();await idle(p);
    await p.locator('#open-extras').click();
    const menu=p.locator('#optional-content');
    await menu.locator('[data-domain=N]').click();
    for(const id of ['kitN','polyN']){
        await menu.locator('[data-offer='+id+'] button.primary').click();
        await idle(p);
    }
    assert.equal((await rpc(p,'status')).amount,5000);
    const form=menu.locator('form');
    await form.locator('input').fill('5+7=7+5');
    await form.locator('button[type=submit]').click();
    await menu.locator('[data-rule=PolyN]').waitFor();await idle(p);
    assert.match(await menu.locator('.extra-result').innerText(),/5@N.*7@N/);
    assert.match(await form.locator('output').innerText(),/PolyN 已在规则库/);
    assert(await menu.locator('[data-rule=PolyN]').evaluate(b=>{
        const area=b.closest('.side-sheet').getBoundingClientRect(),rect=b.getBoundingClientRect();
        return rect.top>=area.top&&rect.bottom<=area.bottom+1;
    }),'the generated theorem should be on screen without manual scrolling');
    assert(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await menu.locator('[data-rule=PolyN]').click();await idle(p);
    await frame(p).locator('#action-input').waitFor();
    await p.close();
    console.log('narrow screen, survival purchases and membership guards OK');
}
async function teachingExamples(){
    for(const d of 'NZQR'){
        const p=await guided(true);
        try{
            await toggleExtras(p,true);
            const menu=p.locator('#optional-content');
            await p.locator('#open-index').click();
            await p.locator('#index-results').getByText('运算律与化简',{exact:true}).click();
            await menu.locator('[data-domain="'+d+'"]').click();
            const kit=menu.locator('[data-offer="kit'+d+'"]'),poly=menu.locator('[data-offer="poly'+d+'"]');
            const rules=kit.locator('details').filter({hasText:'条规则'});
            for(const {name} of kitRules(d)){
                const label=await rules.locator('small').filter({hasText:' · '+name}).first().textContent();
                assert.match(label,/^[\u4e00-\u9fff].* · /,name);
            }
            const example=kit.locator('details').filter({hasText:'怎样用加法交换律'});
            await example.locator('summary').click();
            const commands=await example.locator('code').innerText();
            const demo=poly.locator('details').filter({hasText:'生成的定理有哪些前提'});
            await demo.locator('summary').click();
            const input=(await demo.locator('p').first().innerText()).match(/输入 (\S+?)。/)[1];
            const expected=await demo.locator('code').innerText();
            const theorem=await rpc(p,'polynomial',{domain:d,equation:input});
            const plain=t=>t.replace(/[()\s]/g,'');
            assert.equal(plain(theorem.record.target),plain(expected));
            await p.locator('#optional-sheet .close').click();
            await enter(p,commands);
            const rows=JSON.parse((await rpc(p,'snapshot')).current.fs)[6];
            const [a,b]=d==='N'?['5','7']:['i','j'];
            assert.equal(plain(rows.at(-1)[0]),a+'@'+d+'>'+b+'@'+d+'>'+a+'+'+b+'='+b+'+'+a);
        }finally{await p.close()}
    }
    console.log('Kit substitution commands and polynomial examples in all four number systems OK');
}
async function startup(){
    const p=await open();
    let resume;
    const stalled=new Promise(resolve=>resume=resolve);
    await p.route('**/guided/workbench.html*',async route=>{
        await stalled;
        await route.fallback();
    });
    try{
        const starting=p.waitForRequest('**/guided/workbench.html*');
        await p.goto('http://localhost/guided/index.html?creative',{waitUntil:'domcontentloaded'});
        await starting;
        const settings=p.locator('#open-save');
        assert(await settings.isDisabled(),'settings must wait for the workbench and saved options');
        resume();
        await settings.click();
        await p.locator('#optional-switch').click();
        await p.locator('#optional-confirm').click();
        await p.locator('#optional-switch[aria-checked=true]').waitFor();
        assert.equal(await p.locator('#optional-note').textContent(),'');
        console.log('Settings open with a restored workbench after a slow first load.');
    }finally{resume();await p.close()}
}
async function ui(){
    const p=await guided(true);
    await p.locator('#open-save').click();
    const button=p.locator('#optional-switch');
    assert.equal(await p.locator('#courses-switch,#algebra-switch').count(),0);
    assert.equal(await button.getAttribute('aria-checked'),'false');
    const appearance=el=>el.evaluate(b=>{
        const track=getComputedStyle(b,'::before'),thumb=getComputedStyle(b,'::after');
        return [b.offsetWidth,b.offsetHeight,track.backgroundColor,thumb.width,thumb.transform];
    });
    const off=await appearance(button);
    assert.deepEqual(off,await appearance(p.locator('#cheat-switch')));
    assert(parseFloat(off[3])>0,'visible thumb');
    const help=await p.locator('#optional-help').innerText();
    assert(help.length<70);
    assert.match(help,/2\.0.*推理辅助.*高亮.*关闭.*仍可引用/);
    await button.press('Space');
    const warning=await p.locator('#optional-warning').innerText();
    assert(warning.length<150);
    assert.match(warning,/重算.*展开.*丢失后续行/);
    await p.locator('#optional-cancel').click();
    assert.equal(await button.getAttribute('aria-checked'),'false');
    await button.click();await p.locator('#optional-confirm').click();
    await p.locator('#optional-switch[aria-checked=true]').waitFor();await idle(p);
    await p.waitForFunction(()=>getComputedStyle(document.getElementById('optional-switch'),'::after').transform!=='none');
    assert.notEqual((await appearance(button))[2],off[2]);
    await p.locator('#open-extras').click();
    const menu=p.locator('#optional-content');
    assert.equal(await menu.locator('[data-elective]').count(),electives.length);
    assert.equal(await menu.locator('[data-domain]').count(),4);
    const games=menu.locator(':scope > .tree-branch').filter({hasText:'组合游戏理论'});
    await games.locator(':scope > summary').click({position:{x:8,y:10}});
    await games.locator(':scope > details > summary').first().click({position:{x:8,y:10}});
    await menu.locator('[data-elective="opt.game.book"]').click();await idle(p);
    const prerequisites=(await statement(p)).locator('details').filter({hasText:'回看前置'});
    await prerequisites.locator('summary').click();
    assert.equal(await prerequisites.locator('.condition-label').innerText(),'生存模式解锁条件');
    const mirror=exercise('opt.game.mirror');
    assert.equal(await prerequisites.locator('.proof-link').textContent(),mirror.title+' · 未通过');
    await prerequisites.locator('.proof-link').click();await idle(p);
    await checkTarget(p,mirror);
    await p.locator(electiveRow('opt.game.clash')).click();await idle(p);
    await checkTarget(p,exercise('opt.game.clash'));
    const workbench=frame(p);
    await workbench.getByRole('button',{name:'加入本题定义'}).click();
    await workbench.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    const s=await rpc(p,'snapshot');
    assert.equal(s.current.id,'opt.game.clash');
    assert(JSON.parse(s.current.tt).some(row=>row.startsWith('Board :=')));
    await p.locator('#open-index').click();
    assert.match(await p.locator('#index-results > :first-child > summary .branch-title').innerText(),/^序章/);
    await p.locator('#index-results').getByText('运算律与化简',{exact:true}).click();
    await menu.locator('form button[type=submit]').click();
    await menu.locator('[data-rule=PolyN]').waitFor();
    await menu.locator('[data-rule=PolyN]').click();await idle(p);
    const box=frame(p).locator('#action-input');
    if(await box.inputValue())await box.press('Enter');
    const after=await rpc(p,'snapshot');
    assert.equal(JSON.parse(after.current.fs)[6].at(-1)[1][0],'PolyN');
    await reloadSaved(p);
    await checkTarget(p,exercise('opt.game.clash'));
    assert.equal((await rpc(p,'status')).optional.library.polys.length,1);
    await p.locator('#open-save').click();
    await button.click();await idle(p);
    const status=await rpc(p,'status');
    assert.equal(status.optional.enabled,false);
    assert.equal(status.optional.library.polys.length,1);
    assert.equal((await rpc(p,'snapshot')).current.id,q(1083).id);
    await assert.rejects(rpc(p,'select',{id:'opt.game.clash'}));
    await assert.rejects(rpc(p,'polynomial',{domain:'N',equation:'a+b=b+a'}));
    await p.close();
    console.log('settings, cancellation, anchored lesson, definitions, generation, reload OK');
}
// The last line of an existing group determines the insertion point.
// A prerequisite or the fallback question when switching off may be elsewhere.
const extraGroups={
    'arith-order':[733,'opt.pell'],
    'arith-prime':[775,'opt.gap'],
    'arith-signed':[763,'opt.test.z'],
    'arith-fractions':[2800,'opt.test.q'],
    'tt-algebra':[1680,'opt.stairs'],
    'tt-tree':[1106,'opt.probe'],
    'tt-winding':[1523,'opt.circle'],
    'tt-trunc':[1383,'opt.poly.give','opt.poly.get'],
    'tt-infinite':[1558,'opt.fixed']
};
const sectionTools={
    'arith-ind':'N','arith-order':'N','arith-prime':'N',
    'sets-int':'Z','arith-signed':'Z','arith-fractions':'Q','arith-cuts':'R','arith-limits':'R'
};
const offerPositions={
    'arith-ind':[[735,'polyN']],
    'arith-signed':[[763,'kitZ'],['opt.test.z','polyZ']],
    'arith-fractions':[[2794,'kitQ'],['opt.test.q','polyQ']],
    'arith-cuts':[[2848,'kitR'],[2846,'polyR']]
};
const bookOffer=id=>'#page .unlock-card[data-offer="'+id+'"]';
const contents='#index-results > .tree-branch > .tree-branch';
async function readFromContents(p,sectionIndex,groupIndex){
    await p.locator('#open-index').click();
    const section=p.locator(contents).nth(sectionIndex);
    const expand=async branch=>{
        if(!await branch.evaluate(el=>el.open))await branch.locator(':scope > summary').click({position:{x:10,y:10}});
    };
    await expand(section.locator('xpath=..'));
    if(groupIndex==null)await section.locator(':scope > summary .branch-title').click();
    else{
        await expand(section);
        await section.locator('.toc-entry').nth(groupIndex).click();
    }
    await p.locator('#library-dialog').waitFor({state:'hidden'});
}
async function checkDefinitionsBeforeQuestions(root){
    // Like the earlier chapters, the lesson introduces the notation in
    // the explanation and examples before the exercise that uses it.
    assert.equal(await root.locator('.lesson-notation,.count-method').count(),0);
    const events=await root.locator('.prose,.question-row[data-elective]').evaluateAll(nodes=>nodes.map(el=>({
        id:el.dataset.elective,visible:!!el.getClientRects().length,definition:el.innerText
    })));
    const given=new Set();
    for(const {id,visible,definition} of events){
        if(!id){
            assert(visible&&definition?.trim());
            for(const name of definition.match(/[A-Za-z_][A-Za-z0-9_']*/g)??[])given.add(name);
            continue;
        }
        const item=exercise(id);
        const local=new Set((item.setup??[]).map(row=>row.split(' := ')[0]));
        for(const token of item.target.match(/[A-Za-z_][A-Za-z0-9_']*/g)??[]){
            if(local.has(token))assert(given.has(token),id+' uses '+token+' before defining it');
        }
        for(const key of ({
            'opt.symmetry.graph':['Fn','At'],'opt.symmetry.right':['Group','At'],
            'opt.symmetry.equation':['Ginv'],'opt.symmetry.coset':['Classes'],
            'opt.symmetry.subgroup':['Subgroup'],
            'opt.symmetry.need':['Subgroup','Normal','RightStable'],
            'opt.symmetry.cross':['Normal','Subgroup'],
            'opt.symmetry.homUnit':['Hom'],'opt.symmetry.injective':['OneToOne'],
            'opt.symmetry.samePoint':['Action'],
            'opt.game.piles':['firstB','lastB','sumB'],'opt.rb.mirror':['lead'],'opt.rb.lower':['blank']
        })[id]??[])
            assert(given.has(key),id+' uses '+key+' in the reading');
    }
}
// Search uses the catalogue. It can find an exercise or a rule even when
// the reader accidentally drops the entire block which should contain it.
async function visibleChapters(){
    const p=await guided(true);
    const base=buildLibrary(catalog,[...logicSections,...typeSections],logicLesson,lessonFor);
    const originalCards=new Map();
    try{
        for(const enabled of [true,false]){
            await toggleExtras(p,enabled);
            const library=enabled?buildReadingLibrary(base):base;
            for(const section of library.routeSections){
                const qs=library.bySection.get(section.id);
                // The original catalogue follows map order. The textbook
                // groups, including the prologue, follow teaching order.
                const byLine=new Map(qs.map(q=>[q.sourceLine,q]));
                const order=(section.groups??groupSpecs[section.id]).flatMap(g=>g.lines.map(n=>byLine.get(n).id));
                const first=library.byId.get(order[0]);
                const hash=first.option?first.id:'q-'+first.sourceLine;
                await p.evaluate(id=>location.hash=id,hash);
                await p.locator(pageRow(first.id)+'.selected').waitFor({state:'attached'});
                await idle(p);
                const page=await p.locator('#page').evaluate(el=>{
                    const entries=(selector,key)=>[...el.querySelectorAll(selector)].map(item=>item.dataset[key]);
                    const original=[...el.querySelectorAll('.unlock-card:not([data-offer],[data-reasoning],[data-course],[data-shortcut])')];
                    return {title:el.querySelector('h1').innerText,
                        original:original.map(node=>[node.querySelector('.pack-name').textContent,node.querySelector('.unlock-items').textContent]),
                        rows:entries('.question-row[data-question-id]','questionId'),
                        commands:entries('[data-reasoning]','reasoning'),grants:entries('[data-course]','course'),
                        internal:el.innerText.match(/\b(?:opt\.\w+|undefined|NaN|null|#q-\d+|ifft-EU)\b/g),
                        overflow:el.scrollWidth-el.clientWidth};
                });
                assert.equal(page.title,section.title);
                assert.deepEqual(page.rows,order,section.title);
                assert.deepEqual([...page.rows].sort(),qs.map(q=>q.id).sort(),section.title);
                if(enabled)originalCards.set(section.id,page.original);
                else assert.deepEqual(page.original,originalCards.get(section.id),'original unlocks in '+section.title);
                assert.equal(page.internal,null,section.title);
                assert(page.overflow<5,section.title+' overflow: '+page.overflow);
                const here=line=>enabled&&qs.some(q=>q.sourceLine===line);
                assert.deepEqual(page.commands.sort(),reasoningNotes.filter(c=>here(c.line)).map(c=>c.id).sort(),section.title);
                assert.deepEqual(page.grants.sort(),symmetryCards.filter(c=>here(c.grant.anchor.sourceLine)).map(c=>c.grant.key).sort(),section.title);
            }
            console.log('Reader sections, exercises, command and rule locations',enabled,library.routeSections.length,library.byId.size);
        }
        assert.equal(new Map([...originalCards.values()].flat()).get('逆演绎与规则组合'),'midt、mcmt');
    }finally{await p.close()}
}
async function integratedRows(){
    const p=await guided(true);
    const base=buildLibrary(catalog,[...logicSections,...typeSections],logicLesson,lessonFor);
    const sections=base.routeSections;
    const courses=Object.values(extraGroups).flatMap(([, ...ids])=>ids);
    const chapters=[...symmetrySections,...gameSections];
    const expected=[...courses,...symmetryQuestions.map(item=>item.id),...gameQuestions.map(item=>item.id)];
    assert.equal(sections.length,48);
    assert.equal(new Set(expected).size,expected.length);
    assert.deepEqual(new Set(expected),new Set(electives.map(q=>q.id)));
    const layout=async enabled=>{
        const extraTitles=[];
        await p.locator('#open-index').click();
        const toc=await p.locator(contents).evaluateAll(sections=>sections.map(s=>({
            section:s.querySelector(':scope > summary .branch-title').textContent,
            titles:[...s.querySelectorAll('.toc-entry > span:first-child')].map(el=>el.textContent),
            counts:[...s.querySelectorAll('.toc-entry .progress-tally')].map(el=>el.title)
        })));
        await p.locator('#library-dialog .close').click();
        assert.deepEqual(toc.map(s=>s.section),[...sections,...(enabled?chapters:[])].map(s=>s.title));
        for(const [i,s] of sections.entries()){
            const original=s.groups??groupSpecs[s.id];
            const ids=original.map(g=>g.lines.map(n=>q(n).id));
            const titles=original.map(g=>g.title);
            const [after,...extras]=enabled&&extraGroups[s.id]||[];
            let index;
            if(after){
                index=original.findIndex(g=>g.lines.at(-1)===after)+1;
                assert(index>0,s.id);
                ids.splice(index,0,extras);
                const title=toc[i].titles[index];
                assert(title?.trim()&&!titles.includes(title),s.id);
                extraTitles.push(title);
                titles.splice(index,0,title);
            }
            assert.deepEqual(toc[i].titles,titles,s.id);
            assert.deepEqual(toc[i].counts,ids.map(group=>'已通过 0 / '+group.length+' 题'),s.id);
            if(!extraGroups[s.id]&&!sectionTools[s.id])continue;
            await readFromContents(p,i,index);
            assert.equal(await p.locator('#page h1').innerText(),s.title);
            const groups=p.locator('#page .exercise-group');
            await checkDefinitionsBeforeQuestions(p.locator('#page'));
            assert.deepEqual(await groups.locator(':scope > h3').allTextContents(),titles);
            const actual=await groups.evaluateAll(groups=>groups.map(g=>
                [...g.querySelectorAll('.question-list > .question-row')].map(row=>row.dataset.questionId)));
            assert.deepEqual(actual,ids,s.id);
            if(after)assert(await groups.nth(index).evaluate(el=>{
                const bounds=el.getBoundingClientRect(),reader=el.closest('#book').getBoundingClientRect();
                return bounds.top<reader.bottom&&bounds.bottom>reader.top;
            }),s.id);
            const shortcuts=p.locator('#page .section-shortcuts [data-domain]');
            const domains=await shortcuts.evaluateAll(nodes=>nodes.map(n=>n.dataset.domain));
            assert.deepEqual(domains,enabled&&sectionTools[s.id]?[sectionTools[s.id]]:[],s.id);
            const placed=await p.locator('#page .unlock-card[data-offer]').evaluateAll(nodes=>nodes.map(el=>{
                let row=el.previousElementSibling;
                while(row&&!row.matches('.question-row'))row=row.previousElementSibling;
                return [row?.dataset.questionId,el.dataset.offer];
            }));
            const expectedOffers=enabled?offerPositions[s.id]??[]:[];
            assert.deepEqual(placed,expectedOffers.map(([anchor,id])=>[typeof anchor==='number'?q(anchor).id:anchor,id]),s.id);
            for(const [,id] of expectedOffers){
                const note=p.locator(bookOffer(id));
                assert.equal(await note.locator('.pack-status').innerText(),'已解锁');
                assert.equal(await note.locator('.unlock-condition').count(),0);
                await note.locator('button.pack-name').click();
                await p.locator('#optional-content [data-offer="'+id+'"]:focus').waitFor();
                await p.locator('#optional-sheet .close').click();
            }
            if(s.id==='arith-ind'){
                const pack=p.locator('#page .unlock-card[data-pack="kit+*"]');
                assert.equal(await pack.count(),1);
                assert.equal(await pack.getByRole('button',{name:'自然数运算律包',exact:true}).count(),enabled?1:0);
            }
            assert.equal(await p.locator('#page .question-list .extra-item').count(),0);
            if(domains.length){
                await shortcuts.click();
                assert.equal(await p.locator('#optional-content [data-domain][aria-pressed=true]').getAttribute('data-domain'),domains[0]);
                await p.locator('#optional-sheet .close').click();
            }
            if(!enabled){
                assert.equal(await p.locator('#page [data-elective],#page .stair-example,#page .red-blue-board').count(),0);
                continue;
            }
            if(!after)continue;
            const group=groups.nth(index);
            assert((await group.locator(':scope > p').first().innerText()).trim());
            assert.equal(await group.locator(':scope > .progress-tally').getAttribute('title'),'已通过 0 / '+extras.length+' 题');
            for(const id of extras){
                const item=exercise(id),row=p.locator(electiveRow(id));
                assert.equal(await row.locator('.qname').innerText(),item.title);
                assert((await row.locator('.question-purpose').innerText()).trim());
                await row.click();await idle(p);
                await checkTarget(p,item);
                await p.locator('#target .target-heading').click();
                const sheet=p.locator('#full-statement');
                await sheet.waitFor();
                assert.deepEqual((await sheet.locator(':scope > p').allTextContents()).slice(0,item.intro.split('\n').length),item.intro.split('\n'));
                if(item.id==='opt.probe'){
                    const body=await sheet.innerText();
                    assert(body.indexOf('2 号灯')<body.indexOf('probeD'));
                    assert(body.indexOf('pulseD 5')<body.indexOf(item.target));
                    const help=sheet.locator('.lesson-helpers');
                    assert(!await help.evaluate(el=>el.open));
                    await help.locator('summary').click();
                    assert.match(await help.innerText(),/askD 2 f s/);
                }
                await closeStatement(p);
            }
            // Scope by the full section title to compare catalogue and textbook order.
            await p.locator('#search').fill(s.title);
            await p.locator('[data-search=questions]').click();
            const result=await p.locator('#question-results .question-row').evaluateAll(rows=>rows.map(r=>r.dataset.questionId));
            const ordered=ids.flat();
            assert.deepEqual(result.filter(id=>ordered.includes(id)),ordered,s.id);
            await p.locator('#search-dialog .close').click();
        }
        return extraTitles;
    };
    try{
        await toggleExtras(p,true);
        const extraTitles=await layout(true);
        await p.locator('#open-save').click();
        await p.locator('#open-extras').click();
        const menu=p.locator('#optional-content');
        const menuTitles=await menu.locator('.tree-branch .tree-branch > summary .branch-title').allTextContents();
        assert.equal(menuTitles.length,extraTitles.length+chapters.length);
        const descriptions=await menu.locator('.toc-entry > span').allTextContents();
        assert.deepEqual(descriptions,[...extraTitles,...chapters.flatMap(s=>s.groups.map(g=>g.title))]);
        assert.equal(await menu.locator('.tree-branch .tree-branch > summary .progress-tally').count(),menuTitles.length);
        assert.equal(await menu.locator(':scope > .tree-branch > summary').count(),7);
        assert.deepEqual(await menu.locator('.question-row[data-elective]').evaluateAll(rows=>rows.map(r=>r.dataset.elective)),expected);
        assert.equal(await menu.locator('.question-row [data-badge=optional]').count(),expected.length);
        assert.equal(await menu.locator('.question-row [data-badge=optional]').filter({hasText:'资格练习'}).count(),2);
        assert.equal(await menu.locator('.question-row .reward-summary').count(),electives.filter(q=>q.reward).length);
        await p.locator('#optional-sheet .close').click();
        // Reuse this book's saved settings, as a second tab in the same browser does.
        const [guide]=await Promise.all([p.waitForEvent('popup'),p.locator('#guide-link').click()]);
        guide.on('pageerror',e=>errors.push(e.message));
        try{
            await guide.waitForURL('http://localhost/guided/guide.html?creative*');
            await guide.locator('#coverage').selectOption('optional');
            assert.deepEqual(await guide.locator('#index details > summary').allTextContents(),menuTitles);
            assert.deepEqual(await guide.locator('#index a').evaluateAll(rows=>rows.map(a=>a.hash.slice(1))),expected);
        }finally{await guide.close()}
        // Save a normal exercise, then its optional continuation, with no guide fragment.
        await readFromContents(p,sections.findIndex(s=>s.id==='tt-algebra'));
        const anchor=q(1678).id,stairs=exercise('opt.stairs');
        await p.locator(pageRow(anchor)).click();await idle(p);await reloadSaved(p);
        assert.equal((await rpc(p,'snapshot')).current.id,anchor);
        assert.equal(await p.locator(pageRow(anchor)+'.selected').count(),1);
        await p.locator(electiveRow(stairs.id)).click();await idle(p);
        await reloadSaved(p);await checkTarget(p,stairs);
        await toggleExtras(p,false);
        assert.equal((await rpc(p,'snapshot')).current.id,anchor);
        assert.equal(await p.locator(pageRow(anchor)+'.selected').count(),1);
        await layout(false);
        await toggleExtras(p,true);
        await readFromContents(p,sections.findIndex(s=>s.id==='tt-algebra'));
        assert.equal(await p.locator(electiveRow(stairs.id)).count(),1);
        console.log('48 original sections, 9 separate groups, 10 exercises, section tools, search, quick menu, guide, reload and switch OK');
    }finally{await p.close()}
}
async function offerCards(){
    assert.deepEqual(new Set(Object.values(offerPositions).flat().map(([,id])=>id)),
        new Set(offers.filter(o=>o.id!=='kitN').map(o=>o.id)),'每个新增工具都应有正文入口');
    const p=await guided();
    try{
        await toggleExtras(p,true);
        const blank=await rpc(p,'snapshot');
        const tools=['macro','1st','peano','add-mul','mcvt','mct','midt','mdt','mcmt','dZn','dZ+','dZ*','dZop','dQn','dQop1','dQ*','dQ/','dRn','dR+','dR-','dR*'];
        async function load(section,lines,amount=100000){
            const engine=structuredClone(blank),historical=lines.map(n=>q(n).id);
            engine.current.global[0].push(...historical,...tools);
            engine.current.global[1]=amount;
            const book={...newBook(),historical,section,opened:[section],question:historical.at(-1),preview:true};
            const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
            await p.locator('#open-save').click();
            await p.locator('#import-file').setInputFiles({name:'offers.json',mimeType:'application/json',buffer:Buffer.from(data)});
            await p.locator('#import-preview button').click();await idle(p);
        }
        const status=id=>p.locator(bookOffer(id)+' .pack-status').innerText();
        for(const [section,positions] of Object.entries(offerPositions)){
            await load(section,[positions[0][0]]);
            for(const [,id] of positions){
                const o=offers.find(o=>o.id===id),note=p.locator(bookOffer(id));
                assert.equal(await note.locator('.pack-name').innerText(),o.title);
                assert.equal(await status(id),id==='kitR'?'可购买':'未解锁');
                assert((await note.innerText()).includes(mass(o.price)));
                const requires=o.requires.filter(key=>typeof key==='number'||exercise(key));
                const proofs=await note.locator('.proof-link > span:first-child').allTextContents();
                assert.deepEqual(proofs,[...requires,...o.any??[]].map(key=>typeof key==='number'?questionTitle(key):exercise(key).title),id);
                if(o.poly){
                    const kit=offers.find(t=>t.id==='kit'+o.domain);
                    await note.getByRole('button',{name:kit.title,exact:true}).click();
                    await p.locator('#optional-content [data-offer="'+kit.id+'"]:focus').waitFor();
                    await p.locator('#optional-sheet .close').click();
                }
            }
        }
        const o=offers.find(o=>o.id==='kitZ');
        await load('arith-signed',[576,763],o.price-1);
        const gap=1+(await rpc(p,'status')).optional.reserve;
        assert.equal(await status('kitZ'),'还差 '+mass(gap));
        const openKit=()=>p.locator(bookOffer('kitZ')+' .pack-name').click();
        const buyKit=p.locator('#optional-content [data-offer=kitZ] .primary');
        await openKit();
        assert(await buyKit.isDisabled());
        await p.locator('#optional-sheet .close').click();
        await load('arith-signed',[576,763]);
        assert.equal(await status('kitZ'),'可购买');
        await p.locator('#page .practice-head button').filter({hasText:'只看未通过'}).click();
        assert.equal(await p.locator('#page [data-question-id="'+q(763).id+'"]').count(),0);
        assert.equal(await status('kitZ'),'可购买');
        await p.locator('#page .practice-head button').filter({hasText:'显示全部'}).click();
        await openKit();await buyKit.click();await idle(p);
        await p.locator('#optional-sheet .close').click();
        assert.equal(await status('kitZ'),'已解锁');
        assert.equal(await status('polyZ'),'未解锁');
        assert.equal((await rpc(p,'status')).amount,100000-o.price);
        await toggleExtras(p,false);
        assert.equal(await p.locator('#page .unlock-card[data-offer]').count(),0);
        await toggleExtras(p,true);
        assert.equal(await status('kitZ'),'已解锁');
        assert.equal((await rpc(p,'status')).amount,100000-o.price);
        console.log('Survival offer cards: all seven prices and prerequisites, wallet, purchase and toggle OK');
    }finally{await p.close()}
}
const toRedBlue=async p=>{
    assert.equal(await p.locator('#page h1').innerText(),gameTitles[0]);
    const trees=gameSectionFor.get('opt.rb.mirror');
    await p.locator('#page .related').getByRole('button',{name:trees.title,exact:true}).click();
    assert.equal(await p.locator('#page h1').innerText(),trees.title);
};
async function lessonInteractions(){
    const p=await guided(true);
    const base=buildLibrary(catalog,[...logicSections,...typeSections],logicLesson,lessonFor);
    const algebra=base.routeSections.findIndex(s=>s.id==='tt-algebra');
    const gameStart=base.routeSections.length+symmetrySections.length;
    const trees=gameStart+gameIndex('opt.rb.lower'),halves=gameStart+gameIndex('opt.rb.gain');
    const stairs=p.locator('#page .stair-example');
    const board=p.locator('#page .red-blue-board');
    const choose=async id=>{await p.locator(pageRow(id)).click();await idle(p)};
    const jump=async(from,title,demo)=>{
        await p.locator(from).getByRole('button',{name:title,exact:true}).click();
        assert(await demo.evaluate(el=>{
            const book=el.closest('#book'),r=el.getBoundingClientRect();
            return r.width>0&&r.top>=book.querySelector('.page-bar').getBoundingClientRect().bottom-1&&
                r.top<book.getBoundingClientRect().bottom-20&&document.activeElement===el;
        }),title+' should be visible beneath the sticky header');
    };
    const checkIllustration=async (demo,question)=>{
        const viewport=p.viewportSize();
        try{
            for(const width of [320,390,viewport.width]){
                await p.setViewportSize({width,height:viewport.height});
                assert(await demo.evaluate((el,question)=>{
                    const host=el.closest('#page,#full-statement');
                    if(host.id==='page'&&el.nextElementSibling?.dataset.elective!==question)return false;
                    const drawing=el.shadowRoot?.querySelector('section')??el.querySelector('table');
                    const bounds=drawing.getBoundingClientRect(),clip=host.getBoundingClientRect();
                    return [host,el,drawing].every(n=>n.clientWidth>0&&n.scrollWidth<=n.clientWidth+1)&&
                        bounds.left>=clip.left-1&&bounds.right<=clip.right+1;
                },question),question+' at '+width);
            }
        }finally{await p.setViewportSize(viewport)}
    };
    const position=element=>element.evaluate(el=>{
        const root=el.shadowRoot;
        const pressed=key=>root.querySelector('[data-'+key+'][aria-pressed=true]').dataset[key];
        return {
            mode:pressed('mode'),n:pressed('index'),start:pressed('start'),
            turn:root.querySelector('[data-current]').dataset.side,
            trees:[...root.querySelectorAll('[data-tree] .formula')].map(el=>el.textContent),
            undo:!root.querySelector('[data-undo]').disabled
        };
    });
    const statementBoard=async()=>{
        const body=await statement(p),demo=body.locator('.red-blue-board');
        if(!await demo.isVisible())await body.locator('summary').filter({hasText:'试着砍'}).click();
        return demo;
    };
    try{
        await toggleExtras(p,true);
        const original=(await rpc(p,'snapshot')).current.global;
        const practice='#page .practice-head';
        const visual=p.locator('#page figure.visual');
        for(const [index,section] of gameSections.entries()){
            const group=section.groups.findIndex(g=>g.lines.includes(section.figureBefore));
            assert.ok(group>=0,section.title);
            await readFromContents(p,gameStart+index,group);
            const unit=p.locator('#page .exercise-group').nth(group);
            assert.equal(await unit.locator('figure.visual').count(),1);
            await jump(practice,'本节图解',visual);
            const states=new Set(),svg=visual.locator('svg');
            const first=await svg.getAttribute('aria-label');
            do{
                const label=await svg.getAttribute('aria-label');
                assert.ok(label&&!states.has(label),section.title);
                states.add(label);
                assert((await visual.locator('figcaption').innerText()).trim());
                await visual.locator('button').click();
            }while(await svg.getAttribute('aria-label')!==first);
            assert(states.size>=2,section.title);
            if(section.visual==='gameChain')assert.equal(states.size,3);
            await visual.locator('button').click();
            const state=await svg.getAttribute('aria-label');
            await p.locator(practice).getByText('只看未通过').click();
            assert.equal(await visual.count(),0);
            await jump(practice,'本节图解',visual);
            assert.equal(await svg.getAttribute('aria-label'),state);
        }
        await readFromContents(p,algebra);
        await jump(practice,'试算楼梯',stairs);
        assert.equal(await stairs.count(),1);
        assert(await stairs.locator('select').isVisible());
        await checkIllustration(stairs,'opt.stairs');
        await stairs.locator('select').selectOption('6');
        assert.equal(await stairs.locator('.on-slant').count(),7);
        assert.match(await stairs.locator('output').innerText(),/= 13 种走法/);
        await choose('opt.stairs');
        await p.locator(practice).getByText('只看未通过').click();
        assert.equal(await stairs.count(),0);
        const normal=p.viewportSize();
        await p.setViewportSize({width:390,height:780});
        await jump('#target','试算楼梯',stairs);
        await p.setViewportSize(normal);
        assert.equal(await stairs.locator('select').inputValue(),'6');
        const sheet=(await statement(p)).locator('.stair-example');
        await sheet.locator('summary').click();
        await checkIllustration(sheet,'opt.stairs');
        await sheet.locator('select').selectOption('2');
        await closeStatement(p);
        await choose(q(1678).id);
        assert.equal(await stairs.locator('select').inputValue(),'6');
        await readFromContents(p,gameStart);
        assert.equal(await p.locator('#page .stair-example,#page .red-blue-board').count(),0);
        const games=[
            {section:trees,question:'opt.rb.lower',mode:'forward',alternate:'back',n:'2',cut:'S-root'},
            {section:halves,question:'opt.rb.gain',mode:'gain',alternate:'gainBack',n:'4',cut:'Snext-root'}
        ];
        for(const test of games){
            await readFromContents(p,test.section);
            await jump(practice,'试砍红蓝树',board);
            assert.equal(await board.count(),1);
            assert(await board.locator('[data-current]').isVisible());
            await checkIllustration(board,test.question);
            const initial=await position(board);
            assert.equal(initial.mode,test.mode);
            assert.equal(initial.undo,false);
            // The diagram can be taller than the reader. Scroll the controls
            // away from its sticky header before stepping through a position.
            await board.locator('[data-current]').evaluate(el=>el.scrollIntoView({block:'center'}));
            await board.locator('[data-mode="'+test.alternate+'"]').click();
            await board.locator('[data-index="'+test.n+'"]').click();
            const before=test.before=await position(board);
            assert.equal(before.mode,test.alternate);
            assert.equal(before.n,test.n);
            await board.locator('button[data-cut="'+test.cut+'"]').click();
            const moved=test.moved=await position(board);
            assert(moved.undo&&before.turn!==moved.turn);
            assert.notDeepEqual(moved.trees,before.trees);
            await choose(test.question);
            await jump('#target','试砍红蓝树',board);
            assert.deepEqual(await position(board),moved);
            const detail=await statementBoard();
            await checkIllustration(detail,test.question);
            assert.deepEqual(await position(detail),initial);
            await detail.locator('[data-start=b]').click();
            await detail.locator('button[data-cut]').first().click();
            test.detail=await position(detail);
            assert.equal(test.detail.start,'b');
            assert(test.detail.undo);
            await closeStatement(p);
            assert.deepEqual(await position(board),moved);
            if(test.section===trees){
                await choose('opt.rb.upper');
                await jump('#target','试砍红蓝树',board);
                assert.equal((await position(await statementBoard())).mode,'back');
                await closeStatement(p);
                assert.deepEqual(await position(board),moved);
            }
        }
        for(const test of games){
            await readFromContents(p,test.section);
            assert.deepEqual(await position(board),test.moved);
            await choose(test.question);
            assert.deepEqual(await position(await statementBoard()),test.detail);
            await closeStatement(p);
            await board.locator('[data-undo]').evaluate(el=>el.scrollIntoView({block:'center'}));
            await board.locator('[data-undo]').click();
            assert.deepEqual(await position(board),test.before);
        }
        await readFromContents(p,algebra);
        assert.equal(await stairs.locator('select').inputValue(),'6');
        await choose('opt.stairs');await statement(p);
        assert.equal(await sheet.locator('select').inputValue(),'2');
        await closeStatement(p);
        assert.deepEqual((await rpc(p,'snapshot')).current.global,original);
        await toggleExtras(p,false);
        assert.equal(await p.locator('#page .stair-example,#page .red-blue-board,#page [data-elective]').count(),0);
        await toggleExtras(p,true);
        assert.equal(await stairs.locator('select').inputValue(),'5');
        await readFromContents(p,trees);
        assert.equal((await position(board)).mode,'forward');
        assert.equal((await position(board)).undo,false);
        console.log('interactive pages: stair counts, lesson-specific boards, separate positions, navigation, undo and reset OK');
    }finally{await p.close()}
}
async function symmetryChapter(){
    const p=await guided(true);
    try{
        const original=(await rpc(p,'snapshot')).current.id;
        const start=logicSections.length+typeSections.length;
        const page=p.locator('#page');
        await toggleExtras(p,true);
        assert.deepEqual(symmetrySections.map(s=>[s.id,s.visual,s.entrance]),[
            ['symmetry-maps','symmetryMapping',[559]],
            ['symmetry-actions','symmetryOrder',[559]],
            ['symmetry-equations','symmetryEquation',['opt.symmetry.unique']],
            ['symmetry-classes','symmetryCosets',['opt.symmetry.unique']],
            ['symmetry-product','symmetryProducts',['opt.symmetry.unique']],
            ['symmetry-hom','symmetryKernel',['opt.symmetry.unique']],
            ['symmetry-orbits','symmetryMarkers',['opt.symmetry.unique']]
        ]);
        assert(symmetryQuestions.every(q=>q.kind==='d'&&q.fsSetup.length&&q.anchor===559));
        for(const [i,s] of symmetrySections.entries()){
            await readFromContents(p,start+i);
            assert.match(await p.locator('#crumb').innerText(),/第十章\s*·\s*对称性和群论/);
            assert.equal(await page.locator('h1').innerText(),s.title);
            assert.deepEqual(await page.locator('.exercise-group > h3').allTextContents(),s.groups.map(g=>g.title));
            assert.equal(await page.locator('.question-purpose').count(),s.questions.length);
            assert.deepEqual(await page.locator('[data-elective]').evaluateAll(rows=>rows.map(r=>r.dataset.elective)),s.questions.map(q=>q.id));
            await checkDefinitionsBeforeQuestions(page);
            const figure=page.locator('figure.visual');
            assert.equal(await figure.count(),1,s.id+' needs its interactive example');
            const old=await figure.innerText();
            if(s.visual==='symmetryMarkers'){
                await figure.locator('select').nth(1).selectOption('C');
                assert.match(await figure.locator('figcaption').innerText(),/C 在 A 的对角/);
            }else await figure.locator('button').first().click();
            assert.notEqual(await figure.innerText(),old,s.title);
        }
        assert.equal((await rpc(p,'snapshot')).current.id,original,'reading does not replace a proof');
        await toggleExtras(p,false);
        assert.doesNotMatch(await p.locator('#crumb').innerText(),/第十章/);
        await toggleExtras(p,true);
        await p.locator('#search').fill('对称性和群论');
        await p.locator('[data-search=questions]').click();
        const rows=p.locator('#question-results [data-elective]');
        assert.deepEqual(await rows.evaluateAll(items=>items.map(x=>x.dataset.elective)),symmetryQuestions.map(q=>q.id));
        await rows.first().click();await idle(p);
        await checkTarget(p,symmetryQuestions[0]);
        await reloadSaved(p);
        await checkTarget(p,symmetryQuestions[0]);
        await p.locator('[data-layer=progress]').click();await idle(p);
        const progress=p.locator('#chapter-progress [data-chapter="symmetry"] progress');
        assert.deepEqual(await progress.evaluate(el=>[el.value,el.max]),[0,symmetryQuestions.length]);
        await toggleExtras(p,false);
        assert.equal(await progress.count(),0);
        assert.equal((await rpc(p,'snapshot')).current.id,q(559).id);
        await toggleExtras(p,true);
        const destinations=page.locator('.entrance-destinations [data-section^="symmetry-"]');
        assert.deepEqual(await destinations.evaluateAll(rows=>rows.map(n=>n.dataset.section)),['symmetry-maps','symmetry-actions']);
        await page.locator('.entrance-destinations [data-section="symmetry-maps"]').click();
        assert.equal(await page.locator('h1').innerText(),'映射与函数值');
        await page.locator('.related').getByRole('button',{name:'群的公理与逆元',exact:true}).click();
        assert.equal(await page.locator('h1').innerText(),'群的公理与逆元');
        assert.equal((await rpc(p,'snapshot')).current.id,q(559).id,'reading the mapping section should not require either exercise');
        assert.deepEqual(await destinations.evaluateAll(rows=>rows.map(n=>n.dataset.section)),[
            'symmetry-equations','symmetry-classes','symmetry-product','symmetry-hom','symmetry-orbits'
        ]);
        await page.locator('.entrance-destinations [data-section="symmetry-orbits"]').click();
        assert.equal(await page.locator('h1').innerText(),'群作用与稳定子');
        await readFromContents(p,start+1);
        await page.locator('.entrance-destinations [data-section="symmetry-product"]').click();
        assert.equal(await page.locator('h1').innerText(),symmetrySections.find(s=>s.id==='symmetry-product').title);
        await page.locator('.related').getByRole('button',{name:'子群与陪集',exact:true}).click();
        await page.locator('.related').getByRole('button',{name:'正规子群与陪集乘法',exact:true}).click();
        assert(await p.locator(electiveRow('opt.symmetry.cross')).isVisible());
        console.log('Symmetry: integrated course, definitions, diagrams, search, reload, progress and section links OK');
    }finally{await p.close()}
}
async function gameChapter(){
    const p=await guided(true);
    const name='组合游戏理论',first=exercise('opt.game.clash');
    const chapter=p.locator('#index-results > details.tree-branch').filter({hasText:/第十一章\s*组合游戏理论/});
    const heading=chapter.locator(':scope > summary');
    const sections=chapter.locator(':scope > details > summary .branch-title');
    const progress=p.locator('#chapter-progress .progress-line[data-chapter="game-theory"] progress');
    const openIndex=async()=>{
        await p.locator('#open-index').click();
        await p.locator('#library-dialog').waitFor();
    };
    const checkTotal=async expected=>{
        const total=await p.locator('#chapter-progress .progress-line:not([data-chapter="game-theory"]) progress')
            .evaluateAll(bars=>bars.reduce((n,bar)=>n+bar.max,0));
        assert.equal(total,expected);
    };
    const toggle=async enabled=>{
        await toggleExtras(p,enabled);
        await checkTotal(enabled?604+symmetryQuestions.length:594);
    };
    const showProgress=async()=>{
        await p.locator('[data-layer=progress]').click();await idle(p);
        await p.locator('#chapter-progress').waitFor();
    };
    const read=async(index,viaGroup=false)=>{
        await openIndex();
        assert.match(await heading.locator('.branch-title').innerText(),/第十一章\s*组合游戏理论/);
        if(!await chapter.evaluate(el=>el.open))await heading.click({position:{x:10,y:10}});
        assert.deepEqual(await sections.allInnerTexts(),gameTitles);
        const branch=chapter.locator(':scope > details').nth(index);
        const entries=branch.locator('.toc-entry'),names=await entries.allTextContents();
        assert(names.length>0);
        assert.equal(await branch.locator('[data-elective]').count(),0);
        if(viaGroup){
            if(!await branch.evaluate(el=>el.open))await branch.locator(':scope > summary').click({position:{x:10,y:10}});
            await entries.first().click();
        }else await sections.nth(index).click();
        await p.locator('#library-dialog').waitFor({state:'hidden'});
        assert((await p.locator('#crumb').innerText()).includes(name));
        assert.equal(await p.locator('#page h1').innerText(),gameTitles[index]);
        const groups=p.locator('#page .exercise-group');
        const titles=await groups.locator(':scope > h3').allTextContents();
        assert.equal(titles.length,names.length);
        titles.forEach((title,i)=>assert(title.trim()&&names[i].includes(title),names[i]));
        if(viaGroup)assert(await groups.first().evaluate(el=>{
            const group=el.getBoundingClientRect(),book=el.closest('#book').getBoundingClientRect();
            return group.top<book.bottom&&group.bottom>book.top;
        }));
    };
    const checkLesson=async index=>{
        const page=p.locator('#page');
        const intro=page.locator('details.toolbox').filter({has: p.locator('summary').filter({hasText:'本章导读'})});
        assert.equal(await intro.count(),index===0?1:0);
        if(!index){
            assert(!await intro.evaluate(el=>el.open));
            await intro.locator('summary').click();
            assert((await intro.locator('p').first().innerText()).trim());
            await intro.locator('summary').click();
        }
        const visual=page.locator('figure.visual');
        assert.equal(await visual.count(),1);
        assert(await visual.locator('button:enabled,input:enabled,select:enabled,[role=button]').count()>0);
        assert(await page.locator('.prose p').evaluateAll(ps=>ps.some(el=>el.textContent.trim())));
        const tools=page.locator('details.toolbox').filter({has:p.locator('summary').filter({hasText:'工具'})});
        assert.equal(await tools.count(),1);
        await tools.locator('summary').click();
        assert((await tools.locator('li').first().innerText()).trim());
        await tools.locator('summary').click();
        for(const group of await page.locator('.exercise-group').all()){
            assert((await group.locator(':scope > p').first().innerText()).trim());
            const cards=group.locator('.question-row[data-elective]'),n=await cards.count();
            assert(n>0);
            assert.equal(await group.locator(':scope > .progress-tally').getAttribute('title'),'已通过 0 / '+n+' 题');
            assert(await cards.evaluateAll(rows=>rows.every(r=>r.querySelector('.question-purpose')?.textContent.trim())));
        }
        await checkDefinitionsBeforeQuestions(page);
        const ids=await page.locator('.exercise-group .question-row[data-elective]').evaluateAll(rows=>rows.map(r=>r.dataset.elective));
        assert.deepEqual(ids,gameSections[index].questions.map(q=>q.id));
        return ids;
    };
    try{
        await showProgress();
        await checkTotal(594);
        assert.equal(await progress.count(),0);
        await openIndex();assert.equal(await chapter.count(),0);
        await p.locator('#library-dialog .close').click();
        const original=(await rpc(p,'snapshot')).current.id;
        await toggle(true);
        assert.deepEqual(await progress.evaluate(el=>[el.value,el.max]),[0,33]);
        const ids=[];
        for(let i=0;i<gameTitles.length;i++){
            await read(i);
            ids.push(...await checkLesson(i));
        }
        assert.deepEqual(ids,gameQuestions.map(q=>q.id));
        assert.deepEqual(new Set(ids),new Set(electives.filter(q=>/^opt\.(game|rb)\./.test(q.id)).map(q=>q.id)));
        for(let i=0;i<gameTitles.length;i++)await read(i,true);
        // Browsing alone must not replace the original exercise on the right.
        assert.equal((await rpc(p,'snapshot')).current.id,original);
        await toggle(false);
        assert.equal((await rpc(p,'snapshot')).current.id,original);
        assert.equal(await progress.count(),0);
        assert(!(await p.locator('#crumb').innerText()).includes(name));
        await openIndex();assert.equal(await chapter.count(),0);
        await p.locator('#library-dialog .close').click();

        await toggle(true);
        await p.setViewportSize({width:390,height:844});
        const long=exercise('opt.rb.shift');
        await read(gameIndex(long.id));
        await p.locator(electiveRow(long.id)).click();await idle(p);
        await checkTarget(p,long);
        for(const [width,height] of [[320,600],[390,844]]){
            await p.setViewportSize({width,height});
            const bounds=await p.locator('#target .target-heading').evaluate(el=>{
                const desk=document.querySelector('#engine').getBoundingClientRect();
                return {
                    fits:el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1,
                    lines:Math.round(el.clientHeight/parseFloat(getComputedStyle(el).lineHeight)),
                    desk:Math.min(desk.bottom,innerHeight)-desk.top
                };
            });
            assert.ok(bounds.fits&&bounds.lines>=1&&bounds.lines<=2&&bounds.desk>=180,JSON.stringify(bounds));
        }
        const formula=p.locator('#target .formula.long-formula');
        const compact=value=>value.replace(/\s+/g,' ').trim();
        assert.equal(compact(await formula.getAttribute('title')),compact(long.target));
        const symbol='pairK';
        const link=formula.getByRole('button',{name:'查看 '+symbol+' 的定义'}).first();
        assert.match(await link.getAttribute('title'),/换色/);
        const initial=(await rpc(p,'snapshot')).current.tt;
        await link.click();
        const def=frame(p).locator('#type-list [data-symbol="'+symbol+'"]');
        await def.waitFor();
        assert.equal(await def.getAttribute('title'),long.setup.find(row=>row.startsWith('pairK := ')));
        assert.equal(await frame(p).locator('#type-list [data-symbol=bothR]').count(),1);
        assert(!await p.locator('#statement-sheet').isVisible());
        await frame(p).locator('#panel-2 .toggle-reference').click();
        assert.equal((await rpc(p,'snapshot')).current.tt,initial);
        if(!await formula.isVisible())await p.locator('#mobile-pane').click();
        assert.equal(await formula.getAttribute('tabindex'),'0');
        assert(await p.locator('#target').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        const details=await statement(p);
        assert(compact(await details.innerText()).includes(compact(long.target)));
        assert(await details.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await closeStatement(p);
        await read(0);
        assert(await p.locator('#page').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await p.locator(electiveRow(first.id)).click();await idle(p);
        await checkTarget(p,first);
        await p.setViewportSize({width:1420,height:850});
        await reloadSaved(p);
        assert((await p.locator('#crumb').innerText()).includes(name));
        await checkTarget(p,first);

        // Verify a real answer, then compare the two independent progress totals.
        const state=await rpc(p,'snapshot');
        state.current.tt=JSON.stringify([...first.setup,...answers[first.id].blocks.flat()]);
        await rpc(p,'restore',{state});
        await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
        await p.locator('#open-save').click();
        await p.locator('#open-extras').click();
        const currentRow=p.locator('#optional-content .question-row[aria-current=true]');
        assert.equal(await currentRow.getAttribute('data-status'),'pending');
        await p.locator('#target .primary').click();await idle(p);
        assert.equal(await currentRow.getAttribute('data-status'),'verified');
        await p.locator('#optional-sheet .close').click();
        await p.locator('#bookmark').click();
        const rows=p.locator('#page .question-row[data-elective]');
        const filter=p.locator('#page .practice-head button');
        await filter.filter({hasText:'只看未通过'}).click();
        const firstSize=gameSectionFor.get(first.id).questions.length;
        assert.equal(await rows.count(),firstSize-1);
        assert.equal(await p.locator(electiveRow(first.id)).count(),0);
        await filter.filter({hasText:'显示全部'}).click();
        assert.equal(await rows.count(),firstSize);
        assert.equal(await p.locator(electiveRow(first.id)).count(),1);
        assert.equal(await p.locator('#page .practice-head .progress-tally').getAttribute('title'),'已通过 1 / '+firstSize+' 题');
        await showProgress();
        await checkTotal(604+symmetryQuestions.length);
        assert.deepEqual(await progress.evaluate(el=>[el.value,el.max]),[1,33]);
        await p.locator('[data-chapter="game-theory"] .pending-count').click();
        assert.equal(await p.locator('#index-results [data-elective]').count(),32);
        assert.equal(await p.locator('#index-results [data-elective="'+first.id+'"]').count(),0);
        await p.locator('#library-dialog .close').click();
        await p.locator('#search').fill(exercise('opt.rb.lower').title);
        await p.locator('[data-search=questions]').click();
        assert.equal(await p.locator('#question-results .question-row[data-elective]').count(),1);
        await p.locator('#question-results [data-elective="opt.rb.lower"]').click();await idle(p);
        assert.equal(await p.locator('#page h1').innerText(),gameSectionFor.get('opt.rb.lower').title);
        await p.locator('#open-favorites').click();
        await p.locator('#index-results .saved-jump').click();await idle(p);
        await checkTarget(p,first);
        await showProgress();
        await toggle(false);
        assert.equal((await rpc(p,'snapshot')).current.id,q(1083).id);
        assert(!(await p.locator('#crumb').innerText()).includes(name));
        assert.equal(await progress.count(),0);
        await p.locator('#open-favorites').click();
        assert.equal(await p.locator('#index-results .saved-jump').count(),0);
        await p.locator('#library-dialog .close').click();
        await toggle(true);
        assert.deepEqual(await progress.evaluate(el=>[el.value,el.max]),[1,33]);
        const bridge=p.locator('#page .entrance-destinations [data-section="games-play"]');
        assert.equal(await bridge.count(),1);
        assert.equal(await p.locator('#page [data-elective^="opt.game."],#page [data-elective^="opt.rb."]').count(),0);
        await bridge.click();
        await toRedBlue(p);
        await p.locator('#open-favorites').click();
        assert.equal(await p.locator('#index-results .saved-jump').count(),1);
        console.log('game chapter: '+gameSections.length+' sections, 33 exercises in order, group navigation, filters, mobile, reload, progress, search, bookmarks and both exit paths OK');
    }finally{await p.close()}
}
async function gameEntrance(){
    const p=await guided();
    try{
        await toggleExtras(p,true);
        const original=await rpc(p,'snapshot'),current=original.current.id;
        const chapter=p.locator('#index-results > details.tree-branch').filter({hasText:'组合游戏理论'});
        const heading=chapter.locator(':scope > summary');
        const sections=chapter.locator(':scope > details > summary');
        const history=async(lines,passed=[],position={},expected=passed)=>{
            const engine=structuredClone(original);
            const historical=lines.map(n=>q(n).id);
            engine.current.global[0].push(...historical,...passed.map(id=>'[set]learning-opt:1:'+id));
            const book={...newBook(),historical,question:current,...position};
            if(position.question)Object.assign(engine.current,{id:position.question,layer:position.layer});
            const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
            await p.locator('#open-save').click();
            await p.locator('#import-file').setInputFiles({name:'entrance.json',mimeType:'application/json',buffer:Buffer.from(data)});
            await p.locator('#import-preview button').click();await idle(p);
            const state=await rpc(p,'status');
            assert.deepEqual(state.optional.passed,expected);
            for(const id of expected)assert(!state.verified.includes(id),id+' historical record claimed verification');
        };
        const index=async(...ids)=>{
            const open=gameSections.map(s=>ids.includes(s.id));
            await p.locator('#open-index').click();
            assert.equal(await heading.locator('.branch-lock').count(),open.some(Boolean)?0:1);
            if(!await chapter.evaluate(el=>el.open))await heading.click({position:{x:10,y:10}});
            assert.deepEqual(await sections.locator('.branch-title').allInnerTexts(),gameTitles);
            assert.deepEqual(await sections.evaluateAll(nodes=>nodes.map(node=>!node.querySelector('.branch-lock'))),open);
        };
        const blocked=async(from,prerequisite)=>{
            await from.locator('.branch-title').click();
            assert.equal(await p.locator('#index-title').innerText(),'进入条件');
            const rows=p.locator('#index-results .question-row');
            assert.equal(await rows.last().getAttribute('data-question-id'),prerequisite);
            if(prerequisite==='opt.game.mirror'){
                const sequence=await rows.evaluateAll(items=>items.map(row=>row.dataset.questionId));
                assert(!sequence.includes('opt.game.clash'),'mirror is independent of clash');
                assert.equal(new Set(sequence).size,sequence.length);
            }
            assert.equal((await rpc(p,'snapshot')).current.id,current);
            await p.locator('#library-dialog .close').click();
        };
        const fair=['games-play','games-equivalence'];
        const withTrees=[...fair,'games-trees'];
        const chains=gameSectionFor.get('opt.rb.chain');
        const branch=id=>sections.nth(gameSections.findIndex(s=>s.id===id));
        const symmetry=p.locator('#index-results > details.tree-branch').filter({hasText:'对称性和群论'});
        const symmetryOpen=()=>symmetry.locator(':scope > details > summary').evaluateAll(rows=>rows.map(el=>!el.querySelector('.branch-lock')));
        await index();
        const symmetryClosed=symmetrySections.map(()=>false);
        const throughUnique=['opt.symmetry.right','opt.symmetry.unit','opt.symmetry.unique'];
        assert.deepEqual(await symmetryOpen(),symmetryClosed);
        await blocked(symmetry.locator(':scope > summary'),q(559).id);
        await history([559]);
        await index();
        assert.deepEqual(await symmetryOpen(),[true,true,false,false,false,false,false]);
        if(!await symmetry.evaluate(el=>el.open))await symmetry.locator(':scope > summary').click({position:{x:10,y:10}});
        await blocked(symmetry.locator(':scope > details > summary').last(),'opt.symmetry.unique');
        await history([559],throughUnique);
        await index();
        assert.deepEqual(await symmetryOpen(),[true,true,true,true,true,true,true]);
        await blocked(heading,q(1083).id);
        await history([1075]);
        for(const id of fair){
            await index();
            await blocked(branch(id),q(1083).id);
        }
        await history([1092]);
        await index(...fair);
        assert.deepEqual(await symmetryOpen(),symmetryClosed,'an old game entrance must not open the new chapter');
        await p.locator('#library-dialog .close').click();
        await history([1075,1083]);
        await index(...fair);
        await blocked(branch('games-trees'),'opt.game.mirror');
        await index(...fair);
        await heading.locator('.branch-title').click();
        assert.equal(await p.locator('#page h1').innerText(),gameTitles[0]);
        assert.equal((await rpc(p,'snapshot')).current.id,current);
        // Seeing a section cannot supply the missing tools or prerequisites.
        const id='opt.game.clash';
        await p.locator(electiveRow(id)).click();await idle(p);
        assert.equal(await p.locator('#target .primary').innerText(),'查看前置条件');
        await assert.rejects(rpc(p,'setupLesson',{id}));
        assert.deepEqual((await rpc(p,'status')).optional.passed,[]);
        const passed=['opt.game.clash','opt.game.mirror'];
        await history([1075,1083],passed);
        for(const id of ['games-comparison','games-halves','games-chains']){
            await index(...withTrees);
            await blocked(branch(id),'opt.rb.mirror');
        }
        await history([1075,1083],[...passed,'opt.rb.mirror']);
        await index(...gameSections.map(s=>s.id));
        await branch(chains.id).locator('.branch-title').click();
        assert.equal(await p.locator('#page h1').innerText(),chains.title);
        assert.equal(await p.locator(electiveRow('opt.rb.preserve')).count(),1);
        assert.equal((await rpc(p,'snapshot')).current.id,current);
        // A former page follows the selected exercise when the section split.
        // If the reader had browsed away, preserve that distinct reading position.
        const migrated=['opt.game.mirror','opt.rb.mirror'];
        for(const [question,section] of [['opt.game.cancel','games-play'],['opt.rb.commute','games-trees'],
            ['opt.rb.associate','games-halves'],['opt.rb.shift','games-halves'],['opt.rb.chain','games-halves']]){
            const position={question,section,gameChapter:true,layer:'tt',preview:true};
            await history([1075,1083],migrated,position);
            assert.equal(await p.locator('#page h1').innerText(),gameSectionFor.get(question).title);
            assert.equal(await p.locator(electiveRow(question)+'.selected').count(),1);
            assert.equal((await rpc(p,'snapshot')).current.id,question);
        }
        for(const [gameChapter,section] of [[true,'games-trees'],[2,'games-halves']]){
            const question='opt.rb.chain';
            await history([1075,1083],migrated,{question,section,gameChapter,layer:'tt',preview:true});
            const title=gameSections.find(s=>s.id===section).title;
            assert.equal(await p.locator('#page h1').innerText(),title);
            assert.equal((await rpc(p,'snapshot')).current.id,question);
            await reloadSaved(p);
            assert.equal(await p.locator('#page h1').innerText(),title);
            assert.equal((await rpc(p,'snapshot')).current.id,question);
        }
        // A partially recovered old record reopens only the section it belongs to.
        await history([],['opt.rb.chain'],{},['opt.rb.chain','opt.rb.chainBack']);
        await index(chains.id);
        await heading.locator('.branch-title').click();
        assert.equal(await p.locator('#page h1').innerText(),chains.title);
        await p.locator('#open-save').click();
        await p.locator('#open-extras').click();
        await p.locator('#optional-content > .tree-branch > summary .branch-title').filter({hasText:'第十一章'}).click();
        assert.equal(await p.locator('#library-dialog:visible,#optional-sheet:visible').count(),0);
        assert.equal(await p.locator('#page h1').innerText(),chains.title);
        await p.locator(electiveRow('opt.rb.preserve')).click();await idle(p);
        assert.equal(await p.locator('#target .primary').innerText(),'查看前置条件');
        await assert.rejects(rpc(p,'setupLesson',{id:'opt.rb.preserve'}));
        // Searching for a completed question must also show its row on the page.
        const old=exercise('opt.rb.chain');
        await p.locator('#page .practice-head button').filter({hasText:'只看未通过'}).click();
        assert.equal(await p.locator(electiveRow(old.id)).count(),0);
        await p.locator('#search').fill(old.title);
        await p.locator('[data-search=questions]').click();
        await p.locator('#question-results [data-elective="'+old.id+'"]').click();await idle(p);
        assert.equal(await p.locator(electiveRow(old.id)+'.selected').count(),1);
        assert.equal((await rpc(p,'snapshot')).current.id,old.id);
        // The W-types anchor itself is locked in this partial history.
        await statement(p);
        await toggleExtras(p,false);
        assert.equal(await p.locator('#statement-sheet:visible,#hint-sheet:visible').count(),0);
        assert.equal(await p.locator('#page [data-elective],#page .red-blue-board').count(),0);
        assert.equal((await rpc(p,'snapshot')).current.id,current);
        assert.equal(await p.locator(pageRow(current)+'.selected').count(),1);
        await reloadSaved(p);
        assert.equal((await rpc(p,'snapshot')).current.id,current);
        assert.equal(await p.locator(pageRow(current)+'.selected').count(),1);
        console.log('game chapter: locked chapter, all '+gameSections.length+' sections, old partial history and individual exercise guards OK');
    }finally{await p.close()}
}
async function shortRoutes(){
    const p=await guided();
    try{
        await toggleExtras(p,true);
        const blank=await rpc(p,'snapshot');
        async function load(id,section,lines,tools){
            const engine=structuredClone(blank);
            const historical=lines.map(n=>q(n).id);
            engine.current.global[0].push(...historical,...tools);
            const layer=exercise(id).kind==='t'?'tt':'fs';
            const book={...newBook(),historical,question:id,section,layer,preview:true};
            const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
            await p.locator('#open-save').click();
            await p.locator('#import-file').setInputFiles({name:'route.json',mimeType:'application/json',buffer:Buffer.from(data)});
            await p.locator('#import-preview button').click();await idle(p);
            assert.equal((await rpc(p,'snapshot')).current.id,id);
        }
        const gap=exercise('opt.gap');
        await load(gap.id,'arith-prime',[733],gap.statementTools);
        const target=p.locator('#target');
        assert.ok((await target.innerText()).includes(questionTitle(775)));
        assert.ok(!(await target.innerText()).includes(questionTitle(780)));
        assert.doesNotMatch(await target.innerText(),/775|780/);
        await assert.rejects(rpc(p,'buyExtra',{id:gap.id,step:0}),/前置/);
        await load(gap.id,'arith-prime',[733,775],gap.statementTools);
        await target.getByRole('button',{name:'进入本题'}).click();await idle(p);
        await checkTarget(p,gap);
        await reloadSaved(p);
        await checkTarget(p,gap);
        await toggleExtras(p,false);
        assert.equal((await rpc(p,'snapshot')).current.id,q(775).id);
        await toggleExtras(p,true);

        // A shortcut to W does not imply a list encoding or an NW payment.
        const probe=exercise('opt.probe');
        await load(probe.id,'tt-tree',[],probe.statementTools.filter(t=>t!=='ttadd'));
        assert.equal(await target.locator('.primary').innerText(),'查看前置条件');
        assert.equal(await target.locator('.route-link').count(),1);
        assert.doesNotMatch(await target.innerText(),/1106|1672/);
        for(const n of [1106,1672])assert.ok(!(await target.innerText()).includes(questionTitle(n)));
        await assert.rejects(rpc(p,'setupLesson',{id:probe.id}),/前置/);
        await load(probe.id,'tt-tree',[],probe.statementTools);
        await target.getByRole('button',{name:'进入本题'}).click();await idle(p);
        await checkTarget(p,probe);
        await rpc(p,'setupLesson',{id:probe.id});

        // Display both the kit requirement and the choice of qualifying task.
        await p.locator('#open-save').click();
        await p.locator('#open-extras').click();
        const menu=p.locator('#optional-content');
        await menu.locator('[data-domain=R]').click();
        const panel=menu.locator('[data-offer=polyR]');
        assert.match(await panel.innerText(),/实数运算律包[\s\S]*通过任一项/);
        assert.deepEqual(await panel.locator('.unlock-condition .proof-link').allTextContents(),
            [2844,2845,2846].map(n=>questionTitle(n)+' · 未通过'));
        console.log('short routes: gap at 775, W shortcut, missing tool guard, both real requirements');
    }finally{await p.close()}
}
async function notationLinks(){
    const p=await guided(true);
    try{
        const f=frame(p),target=p.locator('#target .formula');
        const before=(await rpc(p,'snapshot')).current.tt;
        async function visit(line){
            const hash=typeof line==='number'?'q-'+line:line;
            await p.evaluate(id=>location.hash=id,hash);
            await p.waitForFunction(id=>document.querySelector('#guide-link').hash==='#'+id,hash);
            await idle(p);
        }
        const lookup=async name=>{
            const button=target.getByRole('button',{name:'查看 '+name+' 的定义',exact:true}).first();
            await button.click();await idle(p);
        };
        for(const [n,name] of [[911,'not'],[1092,'NW'],[1229,'leZ'],[1193,'naiveqv'],
            [1435,'isProp'],[1436,'isSet'],[1500,'isContr'],[1260,'loop_pow'],[1278,'code_S1'],
            [1346,'Join'],[1348,'Wedge'],[1359,'S3'],[1561,'Aleph']]){
            await visit(n);
            const text=await target.textContent();
            if(n===1092)await f.locator('.type-rule-filter input').fill('isProp');
            await lookup(name);
            assert.equal(await f.evaluate(()=>document.activeElement.dataset.builtin),name,'not on shelf '+name);
            assert.equal(await target.textContent(),text);
            assert.equal(await f.locator('.type-lesson-actions').count(),0);
        }
        for(const [n,name,id] of [[657,'WellOrder','dOrder'],[772,'Prime','dPrime'],[2855,'Rising','dCauchy2R']]){
            await visit(n);await lookup(name);
            await p.locator('#tool-results .ref-card[open][data-card="'+id+'"]').waitFor();
            await p.locator('#search-dialog .close').click();
        }
        await visit(2814);
        assert.deepEqual(await target.locator('.notation-link').allTextContents(),['Prime','Q','Z']);
        await visit(649);
        assert.deepEqual(await target.locator('.notation-link').allTextContents(),['Equiv','omega','omega','omega']);
        await visit(1570);
        await target.getByRole('button',{name:'回看定义题「'+questionTitle(1569)+'」'}).first().click();await idle(p);
        assert.equal((await rpc(p,'snapshot')).current.id,q(1569).id);
        await toggleExtras(p,true);
        for(const id of ['opt.rb.chain','opt.rb.chainBack']){
            await visit(id);
            const sheet=await statement(p);
            const explanation=await sheet.locator('.statement-reading').innerText();
            assert(explanation.includes('从 Pn:nat 开始'));
            assert(explanation.includes(id.endsWith('Back')?'构造胜法':'已知有胜法'));
            await closeStatement(p);
            await lookup('lexR');
            assert.equal(await f.evaluate(()=>document.activeElement.dataset.symbol),'lexR');
        }
        for(const id of ['opt.rb.tableBack','opt.rb.table']){
            await visit(id);
            const sheet=await statement(p);
            const explanation=await sheet.locator('.statement-reading').innerText();
            assert.match(explanation,/原\s+假\s+假/);
            assert(explanation.includes(id.endsWith('Back')?'a → hold x y':'hold x y → a'));
            await closeStatement(p);
        }
        await lookup('compareR');
        assert.equal(await f.evaluate(()=>document.activeElement.dataset.symbol),'compareR');
        assert.equal((await rpc(p,'snapshot')).current.tt,before);
        console.log('Notation: 13 built-ins, set and number rules, own Fin and provided comparison table on a clean notebook OK');
    }finally{await p.close()}
}
async function liveReading(){
    const p=await guided(true);
    try{
        await toggleExtras(p,true);
        const jump=async id=>{
            await p.evaluate(id=>location.hash=id,id);
            await p.waitForFunction(id=>document.querySelector('#guide-link').hash==='#'+id,id);
            await idle(p);
        };
        await jump('q-38');
        await p.locator('#search').fill(questionTitle(38));
        await p.locator('[data-search=questions]').click();
        const row=p.locator('#question-results .question-row').first();
        assert.match(await row.innerText(),/未通过/);
        await enter(p,'mcpt b>b');
        await p.locator('#target .primary').click();
        await idle(p);
        assert.match(await row.innerText(),/已验证/);
        await enter(p,'clear');
        await p.locator('#target .primary').click();
        await idle(p);
        assert.match(await row.innerText(),/已通过（存档）/);
        assert.match(await p.locator('#target').innerText(),/已通过（存档）/);
        assert.match(await p.locator('#target .feedback').innerText(),/尚未找到/);
        await enter(p,'mcpt b>b');
        await p.locator('#target .primary').click();
        await idle(p);
        assert.match(await row.innerText(),/已验证/);
        await p.locator('#search-dialog .close').click();
        const menu=p.locator('#optional-content');
        for(const line of [790,794,1410]){
            await jump('q-'+line);
            assert((await rpc(p,'status')).optional.inLab);
            assert.equal(await p.locator('#target button').filter({hasText:'数系工具'}).count(),0);
            await p.locator('#open-index').click();
            await p.locator('#library-dialog button').filter({hasText:'运算律与化简'}).click();
            assert.match(await menu.innerText(),/公理实验/);
            assert.doesNotMatch(await menu.textContent(),/可直接使用|上面的「放入规则库」/);
            assert.equal(await menu.locator('form,[data-offer] button').count(),0);
            assert(await menu.locator('[data-entry]').count());
            await p.locator('#optional-sheet .close').click();
        }
        await jump('q-38');
        await p.locator('#target button').filter({hasText:'数系工具'}).click();
        assert(await menu.locator('[data-offer=polyN] form').isVisible());
        // Reusing an earlier theorem must select its domain, even if the
        // most recently created theorem belongs to a different number system.
        const input=frame(p).locator('#action-input');
        for(const domain of ['N','Z','N']){
            await input.fill('poly '+domain+' x+y=y+x');
            await input.press('Enter');
            await frame(p).waitForFunction(()=>!document.querySelector('#action-input').readOnly);
            await menu.locator('[data-domain="'+domain+'"][aria-pressed=true]').waitFor();
            assert.equal(await input.inputValue(),'');
            assert.equal(await menu.locator('.extra-result strong').innerText(),'Poly'+domain);
        }
        await p.locator('#optional-sheet .close').click();
        const before=(await rpc(p,'snapshot')).current.tt;
        let count=0;
        for(const q of electives.filter(q=>q.setup?.length)){
            await jump(q.id);
            const target=new Set(q.target.split(/[^\p{L}\d_]+/u));
            for(const line of q.setup){
                const name=line.split(' := ')[0];
                if(!target.has(name))continue;
                const link=p.locator('#target .notation-link').filter({hasText:new RegExp('^'+name+'$')}).first();
                await link.click();
                await idle(p);
                assert.equal(await frame(p).evaluate(()=>document.activeElement.dataset.symbol),name,q.id);
                count++;
            }
        }
        assert.equal((await rpc(p,'snapshot')).current.tt,before,'links must not install definitions');
        console.log('Search follows verified work, algebra respects isolated labs, type definitions reached from the goal:',count);
    }finally{await p.close()}
}
async function definitionShelf(){
    const p=await guided(true);
    try{
        const f=frame(p),shelf=f.locator('#type-list');
        const source=()=>shelf.locator('.type-rule-family [data-symbol]').evaluateAll(nodes=>nodes.map(n=>
            n.parentElement.querySelector('[data-definition="'+n.dataset.symbol+'"] code')?.textContent??n.title));
        const families=()=>shelf.locator(':scope > details').evaluateAll(nodes=>nodes.map(el=>({
            name:el.querySelector('summary').textContent.split(' · ')[0],
            symbols:[...el.querySelectorAll('[data-symbol]')].map(n=>n.dataset.symbol),
            open:el.open
        })));
        const before=(await rpc(p,'snapshot')).current.tt;
        await set(p,true);
        await rpc(p,'select',{id:q(1083).id});
        const original=await families();
        assert(original.some(group=>group.name==='W'));
        const lessons=electives.filter(q=>q.setup?.length);
        for(const q of lessons){
            await rpc(p,'select',{id:q.id});
            const items=await source();
            assert.deepEqual(items.sort(),[...q.setup].sort(),q.id);
            assert.equal(await shelf.locator('.type-lesson-actions').count(),1);
            const folders=await families();
            assert.deepEqual(folders.slice(0,original.length),original,q.id);
            const suffix=folders.slice(original.length),names=q.setup.map(s=>s.split(' := ')[0]);
            assert(suffix.length);
            const positions=suffix.map(({name,symbols,open})=>{
                assert(symbols.includes(name),q.id+' missing family symbol '+name);
                assert.deepEqual(symbols,names.filter(id=>symbols.includes(id)),name);
                assert(!open,q.id+' changed default expansion for '+name);
                return names.indexOf(symbols[0]);
            });
            assert.deepEqual(positions,[...positions].sort((a,b)=>a-b),q.id);
        }
        assert.equal((await rpc(p,'snapshot')).current.tt,before,'reading a definition cannot edit the notebook');
        const id='opt.game.clash';
        await rpc(p,'select',{id});
        const family=name=>shelf.locator('details').filter({has:f.locator('[data-symbol="'+name+'"]')});
        const isOpen=name=>family(name).evaluate(el=>el.open);
        await family('Board').locator('summary').click();
        await rpc(p,'select',{id:'opt.game.mirror'});
        assert(await isOpen('Board'));
        assert(!await isOpen('sumB'));
        const search=f.locator('.type-rule-filter input');
        await search.fill('公平游戏的并和');
        assert(await family('sumB').isVisible()&&await isOpen('sumB'));
        await rpc(p,'select',{id:'opt.game.book'});
        await search.fill('');
        assert(await isOpen('Board'));
        assert(!await isOpen('sumB'));
        await family('Board').locator('summary').click();
        for(const [width,height] of [[1420,850],[390,844],[320,600]]){
            await p.setViewportSize({width,height});
            if(!await p.locator('#engine').isVisible())await p.locator('#mobile-pane').click();
            await f.waitForFunction(narrow=>matchMedia('(max-width:650px)').matches===narrow,width<740);
            assert(await rpc(p,'showDefinition',{id:'opt.game.book',name:'sumB'}));
            await f.waitForFunction(()=>document.querySelector('#type-list [data-symbol=sumB]').childElementCount>0);
            const result=await shelf.locator('[data-symbol=sumB]').evaluate(el=>{
                const lane=el.closest('.lane-scroll'),box=lane.getBoundingClientRect(),row=el.getBoundingClientRect();
                return {focused:document.activeElement===el,visible:row.height>0&&row.top>=box.top-1&&row.bottom<=box.bottom+1,
                    fits:lane.clientWidth>0&&lane.scrollWidth<=lane.clientWidth+1};
            });
            assert.deepEqual(result,{focused:true,visible:true,fits:true},'definition lookup at '+width);
        }
        await p.setViewportSize({width:1420,height:850});
        await rpc(p,'select',{id});
        assert(!await isOpen('Board'));
        const state=await rpc(p,'snapshot');
        state.current.tt=JSON.stringify(['Board := Bool']);
        await rpc(p,'restore',{state});
        await f.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
        const button=shelf.getByRole('button',{name:'加入本题定义'});
        await button.click();
        assert.match(await shelf.locator('output').innerText(),/同名定义 Board/);
        assert.equal((await rpc(p,'snapshot')).current.tt,state.current.tt);
        await rpc(p,'select',{id:q(1083).id});
        assert.deepEqual(await source(),[]);
        assert.equal(await button.count(),0);
        await rpc(p,'select',{id});
        await set(p,false);
        assert.deepEqual(await source(),[]);
        assert.equal(await button.count(),0);
        assert.equal((await rpc(p,'snapshot')).current.tt,state.current.tt);
        console.log(lessons.length,'lessons share the type shelf. No insertion on selection, name collision or toggle.');
    }finally{await p.close()}
}
async function groupReferences(){
    const p=await guided(true);
    p.setDefaultTimeout(6500);
    const snapshot=async()=>(await rpc(p,'snapshot')).current;
    const shelf=async()=>JSON.parse((await snapshot()).fs);
    const close=()=>p.locator('#search-dialog .close').click();
    const first=logicSections.length+typeSections.length;
    const read=i=>readFromContents(p,first+i);
    try{
        const unopened=await snapshot();
        await assert.rejects(rpc(p,'claimCourseRules',{key:'mapping'}),/开启/);
        await toggleExtras(p,true);
        await read(0);
        assert.equal(await p.locator('#page [data-course=mapping]').count(),1);
        const mapping=p.locator('#page [data-course=mapping]');
        assert.deepEqual(await mapping.locator('.unlock-item code').allTextContents(),['dvFn','dfAt']);
        assert.match(await mapping.innerText(),/5 条推理规则/);
        assert.equal(await p.locator('#page [data-claim-rules]').count(),0);
        const mapped=await shelf();
        assert(mapped[4].dvFn&&mapped[4]['m.MapClose']&&mapped[4].dvGroup);
        const folders=frame(p).locator('#deduct-list button.folder');
        assert.equal(await folders.count(),6);
        const chapter=folders.filter({hasText:'#对称性和群论'});
        assert.equal(await chapter.innerText(),'▸ #对称性和群论 ('+new Set(symmetryCards.flatMap(card=>card.names)).size+')');
        await chapter.click();
        const titles=(await folders.allTextContents()).slice(6).map(title=>title.replace(/ \(\d+\)$/,''));
        assert.deepEqual(titles,symmetrySections.map(s=>'▸ #'+s.title));
        await chapter.click();await idle(p);
        assert.equal((await snapshot()).id,unopened.id);
        await read(1);
        const group=p.locator('#page [data-course=base]');
        assert.equal(await group.count(),1);
        assert.deepEqual(await group.locator('.unlock-item code').allTextContents(),['dvGroup']);
        assert.match(await group.innerText(),/6 条推理规则/);
        assert.equal(await group.locator('[data-claim-rules]').count(),0);
        await group.locator('.pack-name').click();
        const reference=p.locator('#tool-results [data-course=base][open]');
        assert.match(await reference.textContent(),/dvGroup[\s\S]*Fn\(m,gXg,g\)[\s\S]*m\.GunitL[\s\S]*m\.GinvL/);
        await close();
        assert.equal((await snapshot()).id,unopened.id);
        const supplied=await shelf();
        assert(supplied[4]['m.GinvL']&&supplied[4]['m.GinvR']&&supplied[4]['m.GunitR']&&supplied[4].dfGinv);
        await reloadSaved(p);
        assert.deepEqual((await shelf())[5],supplied[5]);
        const search=frame(p).locator('#rule-search');
        await search.fill('m.');
        await frame(p).locator('#deduct-list [data-name="m.Gassoc"]').waitFor();
        for(const [keyword,name] of [['结合律','m.Gassoc'],['左逆存在性','m.GinvL'],['乘法封闭性','m.Gclosed'],['函数值属于陪域','m.MapClose']]){
            await search.fill(keyword);
            const row=frame(p).locator('#deduct-list [data-name="'+name+'"]');
            await row.waitFor();
            assert.equal(await row.locator('.rule-source').innerText(),'内置宏');
            assert((await row.locator('.rule-source').getAttribute('title')).includes(keyword));
        }
        await search.fill('dvGroup');
        assert.equal(await frame(p).locator('[data-name="dvGroup"] .rule-source').innerText(),'集合符号定义');
        // Use the ordinary menu. Reclaim should appear on the affected
        // card without reselecting the exercise or reloading the page.
        await read(2);
        await search.fill('m.Gproduct');
        const product=frame(p).locator('#deduct-list [data-name="m.Gproduct"] .rule-name');
        await product.click({button:'right'});
        p.off('dialog',unexpectedDialog);
        p.once('dialog',dialog=>dialog.message().includes('删除规则「m.Gproduct」')?dialog.accept():unexpectedDialog(dialog));
        await frame(p).getByRole('button',{name:'删除规则',exact:true}).click();
        p.on('dialog',unexpectedDialog);
        const reclaim=p.locator('#page [data-claim-rules=reverse]');
        await reclaim.waitFor({state:'attached'});
        assert.equal(await p.locator('#page [data-claim-rules]').count(),1);
        assert(!(await shelf())[4]['m.Gproduct']);
        await reclaim.click();await idle(p);
        assert.equal(await reclaim.count(),0);
        await product.waitFor();
        assert.deepEqual((await shelf())[5],supplied[5]);
        await search.fill('');
        for(const [i,s] of symmetrySections.entries()){
            await read(i);
            const grants=await p.locator('#page [data-course]').evaluateAll(nodes=>nodes.map(n=>n.dataset.course));
            const expected=symmetryCards.filter(c=>s.questions.some(q=>q.id===c.grant.anchor.id));
            assert.deepEqual(grants,expected.map(c=>c.grant.key));
            await p.locator('#page .section-shortcuts button').filter({hasText:'本节构造与记号'}).click();
            assert.equal(await p.locator('#route-chapter').inputValue(),'symmetry');
            assert.deepEqual(await p.locator('#unlock-routes [data-course]').evaluateAll(nodes=>nodes.map(n=>n.dataset.course)),grants);
            await close();
        }
        const graph='opt.symmetry.graph';
        await p.evaluate(id=>location.hash=id,graph);await checkTarget(p,exercise(graph));
        const terms=await p.locator('#target .notation-link').allTextContents();
        assert(terms.includes('Fn')&&terms.includes('At'));
        await p.locator('#target .notation-link').filter({hasText:/^At$/}).first().click();
        assert.match(await p.locator('#tool-results [data-course=mapping][open]').innerText(),/dfAt.*At\(f,x\)/);
        await close();
        for(const [name,key] of [['映射与函数值','mapping'],['m.GinvL','base'],['dvGroup','base'],['群的定义','base'],
            ['右单位律','unit'],['Ginv','inverse'],['m.HomMul','hom'],['m.KerSubset','kernelSubset'],
            ['m.SubDef','subgroupDefinition'],['m.NormalDef','normal'],['dvNormal','normal'],
            ['dvAction','action'],['m.ActSame','samePoint']]){
            await p.locator('#search').fill(name);
            const selector='[data-course="'+key+'"]';
            assert(await p.locator('#search-overview '+selector).count(),name);
            for(const [tab,id] of [['tools','tool-results'],['routes','unlock-routes']]){
                await p.locator('[data-search='+tab+']').click();
                const item=p.locator('#'+id+' '+selector);
                assert.equal(await item.count(),1,name);
                if(!await item.evaluate(el=>el.open))await item.locator(':scope>summary').click();
                assert(await item.locator('.unlock-condition').isVisible(),name);
                if(tab==='routes'&&name==='m.GinvL'){
                    assert.equal(await item.locator('[data-claim-rules]').count(),0);
                    assert.equal(await item.locator('pre').count(),0);
                    await item.getByRole('button',{name:'查看用例'}).click();
                    const example=p.locator('#tool-results '+selector+'[open]');
                    assert.match(await example.innerText(),/m\.GinvL/);
                    assert(await example.locator('pre').first().isVisible());
                    assert.deepEqual((await shelf())[5],supplied[5]);
                }
            }
            await close();
        }
        await toggleExtras(p,false);
        await p.locator('#search').fill('m.GinvL');
        assert.equal(await p.locator('#search-overview [data-course],#route-chapter option[value=symmetry]').count(),0);
        assert((await shelf())[4]['m.GinvL'],'turning off the course lost a recorded proof');
        await assert.rejects(rpc(p,'claimCourseRules',{key:'right'}),/开启/);
        await close();
        await p.evaluate(()=>location.hash='opt.symmetry.right');
        await idle(p);
        assert.notEqual((await snapshot()).id,'opt.symmetry.right');
        await toggleExtras(p,true);
        await idle(p);
        assert.equal((await snapshot()).id,'opt.symmetry.right','resume a link opened with electives disabled');
        assert.equal(await p.locator('#page h1').innerText(),symmetrySections[1].title);
    }finally{await p.close()}
    const s=await guided();
    try{
        await toggleExtras(s,true);
        await s.locator('#search').fill('m.GunitL');
        const card=s.locator('#search-overview [data-course=base]').first();
        assert.match(await card.innerText(),/未解锁/);
        assert((await card.innerText()).includes(questionTitle(559)));
        assert.equal(await card.locator('[data-claim-rules]').count(),0);
        await assert.rejects(rpc(s,'claimCourseRules',{key:'base'}),/前置/);
    }finally{await s.close()}
    console.log('Chapter 10 references: ordinary book, contents, links, search, stages, reload, disabled and locked OK');
}
async function groupShelf(){
    const first=exercise('opt.symmetry.right'),later=exercise('opt.symmetry.kernel');
    const table=async p=>JSON.parse((await rpc(p,'snapshot')).current.fs);
    function folder(records,name){
        const tree=new RuleTree(records),entry=tree.nodes.get(name);
        assert(entry,'missing rule '+name);
        return tree.path(entry).slice(1,-1).map(n=>n.title);
    }
    const p=await guided();
    try{
        await fresh(p,[559],[...first.statementTools,...answers[first.id].tools]);
        await set(p,true);
        await assert.rejects(rpc(p,'select',{id:later.id}),/前置/);
        await rpc(p,'select',{id:later.id,preview:true});
        await assert.rejects(rpc(p,'setupLesson',{id:later.id}),/前置/);
        const {layer}=await rpc(p,'select',{id:first.id});
        assert.equal(layer,'fs');
        const [,,verbs,,rules,shelf]=await table(p);
        assert.equal((await rpc(p,'setupLesson',{id:first.id})).added,0);
        assert(verbs.includes('Group')&&verbs.includes('Fn'));
        for(const name of ['dvGroup','m.Gassoc','m.GunitL','m.GinvL','m.Gclosed','m.MapClose']){
            assert(rules[name],name);
            assert.deepEqual(folder(shelf,name),[]);
        }
        for(const name of ['FixedGinvR','m.GinvR','m.GunitR','Glr','dfGinv','dvHom','m.HomUnit','m.Fiber',
            'dvSubgroup','m.SubDef','dvNormal','m.NormalDef',
            'dvAction','m.ActClosed','m.ActUnit','m.ActMul','m.ActSame'])
            assert(!rules[name],'too early for '+name);
        assert.equal(await rpc(p,'check',{id:first.id}),false);
        const rows=answers[first.id].blocks.flat();
        assert.match(rows.at(-1),/^m /);
        await enter(p,rows.slice(0,-1).join('\n'));
        assert.equal(await rpc(p,'check',{id:first.id}),false,'an unrecorded conclusion is not a rule');
        await enter(p,'m MyRightInverse');
        assert.equal(await rpc(p,'check',{id:first.id}),true,'recording the required rule under a new name');
        const earned=(await table(p))[4];
        assert(earned['m.GinvR']&&!earned['m.GunitR']&&!earned.dfGinv);
        await enter(p,['hyp Group(g,m,e) $','hyp a@g $','hyp b@g $',
            'd m.Gclosed 0 1 2','d m.Gassoc 0 1 2 1','d m.GunitL 0 1','d m.GinvL 0 1 t'].join('\n'));
        assert.deepEqual((await table(p))[6].slice(-4).map(row=>row[0]),[
            'At(m,(a,b))@g',
            'At(m,(At(m,(a,b)),a))=At(m,(a,At(m,(b,a))))',
            'At(m,(e,a))=a',
            '(Et:((t@g)&(At(m,(t,a))=e)))'
        ]);
    }finally{await p.close()}
    const c=await guided(true);
    try{
        await enter(c,'d a7 a');
        const before=await table(c);
        assert(!before[4]['m.HomMul']);
        await toggleExtras(c,true);
        const data=await table(c),rules=data[4];
        assert.deepEqual(data[6],before[6],'installing prerequisites changed the proof');
        for(const name of ['dvHom','m.HomMul','m.HomUnit','m.HomInv','m.Fiber']){
            assert(rules[name],name);
            assert.deepEqual(folder(data[5],name),['#对称性和群论','#同态与核']);
        }
        for(const name of ['dvAction','m.ActClosed','m.ActUnit','m.ActMul','m.ActSame']){
            assert(rules[name],name);
            assert.deepEqual(folder(data[5],name),['#对称性和群论','#群作用与稳定子']);
        }
        assert(rules.dvClasses&&rules['m.Ccriterion']&&rules.dvOneToOne);
        for(const name of ['KerNormal','KernelAll'])assert(!rules[name],'not a library rule: '+name);
        await c.evaluate(id=>location.hash=id,later.id);
        await checkTarget(c,later);
        assert.equal(await c.locator('#target .setup-lesson').count(),0);
        assert.equal(await rpc(c,'check',{id:later.id}),false);
        const search=frame(c).locator('#rule-search');
        await search.fill('m.HomMul');
        await frame(c).locator('#deduct-list [data-name="m.HomMul"]').waitFor();
        await search.fill('');
        const current=await table(c);
        assert.equal((await rpc(c,'setupLesson',{id:later.id})).added,0);
        assert.deepEqual(await table(c),current,'adding the same definitions twice changed the workbench');
        await enter(c,'hyp Hom(g,m,k,n,f) $\nhyp a@g $\nhyp b@g $\nd m.HomMul 0 1 2');
        const last=(await table(c))[6].at(-1);
        assert.equal(last[1][0],'m.HomMul');
        assert.equal(last[0],'At(f,At(m,(a,b)))=At(n,(At(f,a),At(f,b)))');
        console.log('Group shelf: first exercise, gated lemmas, kernel prerequisites, search and reuse OK');
    }finally{await c.close()}
}
async function course(){
    const p=await guided();
    const q=exercise('opt.game.clash'),id=q.id;
    await assert.rejects(rpc(p,'select',{id}));
    await fresh(p,q.requires,answers[id].tools);
    await set(p,true);
    await rpc(p,'select',{id});
    const before=await rpc(p,'status');
    const price=q.hints[0].price;
    const paid=await rpc(p,'buyExtra',{id,step:0});
    assert.equal(paid.amount,before.amount-price);
    await assert.rejects(rpc(p,'buyExtra',{id,step:0}));
    await rpc(p,'setupLesson',{id});
    await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    assert.equal(await rpc(p,'check',{id}),false);
    const fixture=await rpc(p,'snapshot');
    fixture.current.tt=JSON.stringify([...q.setup,...answers[id].blocks.flat()]);
    await rpc(p,'restore',{state:fixture});
    await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    assert.equal(await rpc(p,'check',{id}),true);
    assert.equal(await rpc(p,'check',{id}),true);
    const legacy=await rpc(p,'snapshot');
    for(const courses of [true,false]){
        legacy.options={courses,algebra:!courses};
        const migrated=await rpc(p,'restore',{state:legacy});
        assert.equal(migrated.optional.enabled,true);
        assert.equal(migrated.amount,before.amount-price+q.reward);
        assert(migrated.optional.passed.includes(id));
        assert.equal(migrated.optional.hints[id],1);
        await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
        const normalized=await rpc(p,'snapshot');
        assert.deepEqual(normalized.options,{enabled:true});
        assert.equal(normalized.current.id,id);
        assert.equal(await rpc(p,'check',{id}),true);
    }
    const status=await set(p,false);
    assert.equal(status.amount,before.amount-price+q.reward);
    assert.equal(status.passed.length,before.passed.length);
    assert(status.optional.passed.includes(id));
    assert.equal(status.optional.hints[id],1);
    const code=await rpc(p,'export');
    const nativeCode=await native(code,false);
    assert.deepEqual(JSON.parse(fields(nativeCode)[3]),JSON.parse(fields(code)[3]));
    const again=await rpc(p,'import',{code:nativeCode});
    assert.equal(again.amount,status.amount);
    assert.deepEqual(again.optional.passed,[id]);
    assert.equal(again.optional.hints[id],1);
    await set(p,true);
    await rpc(p,'select',{id});
    await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    assert.equal(await rpc(p,'check',{id}),true);
    await p.close();
    console.log('type check, paid hint, first completion, settings and receipts OK');
}
async function splitComparisons(){
    const p=await guided();
    try{
        const ids=['opt.rb.table','opt.rb.chain'];
        const receipt='[set]learning-opt:1:';
        await fresh(p,[1083],[...answers['opt.rb.chainBack'].tools,receipt+'opt.game.mirror',receipt+'opt.rb.mirror']);
        await set(p,true);
        const blank=await rpc(p,'snapshot');
        const waitRows=()=>frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
        for(const stem of ids){
            for(const reverse of [false,true]){
                const id=reverse?stem+'Back':stem,other=reverse?stem:stem+'Back';
                const state=structuredClone(blank),answer=answers[id];
                const earlier=['iffR := La:U.Lb:U.(a->b) X (b->a)'];
                state.current.tt=JSON.stringify([...earlier,...exercise(id).setup,
                    ...borrowedNotes(answer).flatMap(note=>note.rows),...answer.blocks.flat()]);
                const section=gameSectionFor.get(other).id;
                const book={...newBook(),question:other,section,opened:[section],layer:'tt'};
                Object.assign(state.current,{id:other,layer:'tt'});
                const data=JSON.stringify({format:'deductrium-guided',version:1,engine:state,book});
                await p.locator('#open-save').click();
                await p.locator('#import-file').setInputFiles({name:'chains.json',mimeType:'application/json',buffer:Buffer.from(data)});
                await p.locator('#import-preview button').click();await idle(p);
                await waitRows();
                const start=await rpc(p,'status');
                await rpc(p,'setupLesson',{id:other});
                await waitRows();
                console.log('Only the proof of',id,'is in the notebook');
                const submit=()=>p.locator('#target .primary').click();
                await measure(p,'absent '+other,submit);
                assert.match(await p.locator('#target .feedback').innerText(),/暂未找到/);
                await p.locator(electiveRow(id)).click();await idle(p);
                assert.equal((await rpc(p,'status')).amount,start.amount);
                await measure(p,'present '+id,submit);
                assert.match(await p.locator('#target .feedback').innerText(),/已验证.*本次已领/);
                const after=await rpc(p,'status');
                assert.equal(after.amount,start.amount+exercise(id).reward);
                assert(after.optional.passed.includes(id)&&!after.optional.passed.includes(other));
                const notebook=JSON.parse((await rpc(p,'snapshot')).current.tt);
                assert.deepEqual(notebook.slice(0,1),earlier);
                const proof=answer.blocks.at(-1).at(-1);
                if(notebook.at(-1)!==proof){
                    // The opposite direction added definitions after the proof.
                    // Compare a fresh assertion of the same term at the end.
                    const f=frame(p);
                    await f.locator('#add-btn').click();
                    const box=f.locator('#inhabit-list .type-source').last();
                    await box.fill(proof.split(' := ')[0]);
                    await measure(p,'row',()=>box.press('Enter'));
                    await measure(p,'alias '+id,submit);
                    assert.match(await p.locator('#target .feedback').innerText(),/已验证/);
                    assert.equal((await rpc(p,'status')).amount,after.amount);
                }
            }
        }
        console.log('Four independent comparison proofs, opposite directions rejected, older notation preserved');
    }finally{await p.close()}
}
async function redBlue(){
    const p=await guided(),f=frame(p);
    const tree=id=>exercise('opt.rb.'+id);
    const quiz=['mirror','lower','upper'].map(tree);
    const one=quiz[0],tools=quiz.flatMap(q=>answers[q.id].tools);
    await fresh(p,[1083],tools);
    await set(p,true);
    const engine=await rpc(p,'snapshot');
    engine.current.global[0].push('[set]learning-opt:1:opt.game.mirror');
    const section=lessonFor(q(one.anchor)).section;
    const book={...newBook(),question:one.id,section,opened:[section],layer:'tt'};
    Object.assign(engine.current,{id:one.id,layer:'tt'});
    const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
    await p.locator('#open-save').click();
    await p.locator('#import-file').setInputFiles({name:'trees.json',mimeType:'application/json',buffer:Buffer.from(data)});
    await p.locator('#import-preview button').click();await idle(p);
    const wallet=(await rpc(p,'status')).amount;
    const trees=gameSectionFor.get(one.id);
    assert.equal(await p.locator('#page h1').innerText(),trees.title);
    assert.equal(await p.locator('#page .question-row[data-elective]').count(),trees.questions.length);
    const shelf=f.locator('#type-list'),add=f.getByRole('button',{name:'加入本题定义'});
    const samples=[];
    let total=0;
    for(const item of quiz){
        const id=item.id;
        if(item!==one){await p.locator(electiveRow(id)).click();await idle(p)}
        await checkTarget(p,item);
        const lesson=await statement(p);
        if(item!==one){
            const demo=lesson.locator('.red-blue-board');
            if(!await demo.isVisible())await lesson.locator('summary').filter({hasText:'试着砍'}).click();
            const was=await rpc(p,'snapshot');
            await demo.locator('[data-mode="'+(item===quiz[1]?'forward':'back')+'"]').click();
            await demo.locator('button[data-cut]').first().click();
            await demo.locator('[data-undo]').click();
            assert.deepEqual((await rpc(p,'snapshot')).current.global,was.current.global);
        }
        assert.equal((await rpc(p,'snapshot')).current.id,id);
        await closeStatement(p);
        // The shelf groups entries by topic. The notebook must instead retain
        // dependency order and reuse earlier entries without duplicating them.
        const displayed=await shelf.locator('[data-symbol]').evaluateAll(rows=>rows.map(el=>el.title));
        assert.deepEqual(displayed.sort(),[...item.setup].sort());
        const previous=JSON.parse((await rpc(p,'snapshot')).current.tt);
        await add.click();await idle(p);
        await f.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
        const setup=(await rpc(p,'snapshot')).current.tt;
        assert.deepEqual(JSON.parse(setup),[...previous,...item.setup.filter(line=>!previous.includes(line))]);
        await add.click();await idle(p);
        assert.match(await shelf.locator('output').innerText(),/已有全部定义/);
        assert.equal((await rpc(p,'snapshot')).current.tt,setup);
        const submit=async(kind,pattern)=>{
            const b=p.locator('#target .primary');
            await b.waitFor();
            await measure(p,kind,()=>b.click());
            assert.match(await p.locator('#target .feedback').innerText(),pattern);
        };
        const lines=answers[id].blocks.flat();
        for(const [i,row] of lines.entries()){
            if(i===lines.length-1)await submit('absent',/暂未找到/);
            await f.locator('#add-btn').click();
            const input=f.locator('#inhabit-list .type-source').last();
            await input.fill(row);
            samples.push(await measure(p,'row',()=>input.press('Enter')));
        }
        await submit('last',/已验证.*本次已领/);
        total+=item.reward;
        assert.equal((await rpc(p,'status')).amount,wallet+total);
        assert.equal(await f.locator('#inhabit-list .error,#inhabit-list .pending').count(),0);
    }
    const saved=await rpc(p,'snapshot');
    await p.locator('#open-save').click();
    await p.locator('#optional-switch[aria-checked=true]').click();await idle(p);
    assert.equal((await rpc(p,'snapshot')).current.id,q(one.anchor).id);
    const back=await native(await rpc(p,'export'),false);
    assert.deepEqual(JSON.parse(fields(back)[3]),JSON.parse(saved.current.tt));
    const other=await guided();
    const loaded=await rpc(other,'import',{code:back});
    assert.equal(loaded.amount,wallet+total);
    await set(other,true);
    await rpc(other,'select',{id:quiz[2].id});
    await frame(other).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'),null,{timeout:90000});
    assert.equal(await rpc(other,'check',{id:quiz[2].id}),true);
    assert.equal((await rpc(other,'status')).amount,wallet+total);
    console.log('red-blue main',samples.length,'proof inputs, max',Math.max(...samples.map(s=>s.ms)),'ms,',total,'µg, native round trip');
    await other.close();await p.close();
}
async function alternatingHints(){
    const p=await guided();
    const item=exercise('opt.stairs'),answer=answers[item.id],anchor=q(item.anchor);
    const [standard]=hintStepsFor(anchor),[first,second]=item.hints;
    const sheet=p.locator('#hint-sheet'),body=sheet.locator('#hint-pane');
    const price=async()=> (await rpc(p,'status')).amount;
    const close=()=>sheet.locator('.close').click();
    const show=async()=>{
        await p.locator('#target button').filter({hasText:'分步提示'}).click();
        await sheet.waitFor();
    };
    const buyNext=async cost=>{
        const before=await price();
        const buy=body.locator('button').filter({hasText:/支付.*阅读/});
        assert.equal(await buy.count(),1,await body.textContent());
        const level=body.locator('[data-hint-level]').filter({hasText:/支付.*阅读/});
        if(!await buy.isVisible())await level.locator('summary').first().click();
        await buy.click();await idle(p);
        assert.equal(await price(),before-cost);
    };
    const search=async(question,term,found)=>{
        await p.locator('#search').fill(term);
        const row='.hint-index-row[data-question-id="'+question.id+'"]';
        assert.equal(await p.locator('#search-overview '+row).count(),found?1:0);
        await p.locator('[data-search=hints]').click();
        const result=p.locator('#question-results '+row);
        assert.equal(await result.count(),found?1:0);
        if(!found){await p.locator('#search-dialog .close').click();return}
        await result.click();await idle(p);await sheet.waitFor();
        assert.equal((await rpc(p,'snapshot')).current.id,question.id);
        assert((await body.textContent()).includes(term));
    };
    try{
        await fresh(p,item.requires,answer.tools);
        await set(p,true);
        const engine=await rpc(p,'snapshot'),section=lessonFor(anchor).section;
        const book={...newBook(),question:anchor.id,section,opened:[section],layer:'tt'};
        Object.assign(engine.current,{id:anchor.id,layer:'tt',tt:JSON.stringify(answer.prior.flatMap(s=>s.blocks.flat()))});
        const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
        await p.locator('#open-save').click();
        await p.locator('#import-file').setInputFiles({name:'hints.json',mimeType:'application/json',buffer:Buffer.from(data)});
        await p.locator('#import-preview button').click();await idle(p);
        const wallet=await price(),original=standard.paragraphs[0];
        await search(anchor,original,false);
        await search(item,first.text,false);
        await search(item,item.ask,true);
        assert(!(await body.textContent()).includes(first.text));
        await buyNext(first.price);
        assert((await body.innerText()).includes(first.text));
        assert(!(await body.textContent()).includes(second.text));
        await close();
        await p.locator('#target .anchor-btn').filter({hasText:'Combin'}).click();await idle(p);
        await show();
        assert(!(await body.textContent()).includes(original));
        assert(!(await body.textContent()).includes(first.text));
        await buyNext(standard.cost);
        assert((await body.innerText()).includes(original));
        await close();await show();
        assert((await body.textContent()).includes(original));
        await close();
        await search(item,second.text,false);
        await search(item,first.text,true);
        await buyNext(second.price);
        await close();await show();
        assert((await body.textContent()).includes(first.text));
        assert((await body.textContent()).includes(second.text));
        await reloadSaved(p);await sheet.waitFor();
        assert((await body.textContent()).includes(second.text));
        assert(!(await body.textContent()).includes(item.hints[2].text));
        await close();
        await search(anchor,original,true);
        assert(!(await body.textContent()).includes(first.text));
        await close();
        await search(item,item.hints[2].text,false);
        await search(item,second.text,true);
        const after=await rpc(p,'status');
        assert.equal(after.hintLevels[anchor.id],1);
        assert.equal(after.optional.hints[item.id],2);
        assert.equal(after.amount,wallet-standard.cost-first.price-second.price);
        console.log('alternating hints: free questions, search before and after purchase, separate levels, reopening and reload OK');
    }finally{await p.close()}
}
async function stairs(){
    const p=await guided(),f=frame(p),id='opt.stairs',item=exercise(id),a=answers[id];
    const section=lessonFor(q(item.anchor)).section;
    const book={...newBook(),question:id,section,opened:[section],layer:'tt'};
    async function loadBook(engine,question){
        Object.assign(engine.current,{id:question,layer:'tt'});
        const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book:{...book,question}});
        await p.locator('#open-save').click();
        await p.locator('#import-file').setInputFiles({name:'stairs.json',mimeType:'application/json',buffer:Buffer.from(data)});
        const load=p.locator('#import-preview button');
        await load.waitFor();
        if(question===id)await measure(p,'import',()=>load.click());
        else {await load.click();await idle(p)}
    }
    await fresh(p,item.requires.filter(n=>n!==item.anchor),a.tools);
    await set(p,true);
    await assert.rejects(rpc(p,'select',{id}),/前置/);
    await assert.rejects(rpc(p,'setupLesson',{id}),/请先选择/);
    await assert.rejects(rpc(p,'buyExtra',{id,step:0}),/请先选择/);
    await loadBook(await rpc(p,'snapshot'),q(1662).id);
    const row=p.locator(electiveRow(id));
    await row.click();await idle(p);
    assert.equal(await p.locator('#target .primary').innerText(),'查看前置条件');
    const preview=await statement(p);
    assert.doesNotMatch(await preview.textContent(),/stairMatch|rowRules :=|将记号加入|读第 1 条/);
    assert.equal(item.setup.length,4);
    assert.doesNotMatch(item.target,/ind_nat/);
    assert.match(item.checkTarget,/ind_nat/);
    assert.equal(await preview.locator('.statement-goal').innerText(),item.target);
    for(const area of [preview,p.locator('#page'),p.locator('#target')]){
        assert.doesNotMatch(await area.innerText(),/\b(?:slant|steps|stepsPair|stairMatch)\b/);
    }
    for(const area of [preview,p.locator(electiveRow(id)).locator('xpath=ancestor::section[1]')]){
        const text=await area.innerText();
        let offset=-1;
        for(const part of ['按最后一步分','按跨两级的次数分','fib 0 = 0','fib (i+2) = fib i + fib (i+1)','diagSum f 2 = f 2 0 + f 1 1 + f 0 2','D(i+1,t) = D(i,t+1) + f t (i+1)',item.target]){
            const found=text.indexOf(part);
            assert(found>offset,'missing or misplaced: '+part);
            offset=found;
        }
        assert.doesNotMatch(text,/ind_nat/);
    }
    assert.match(await p.locator('#page').innerText(),/同一段楼梯，两种数法/);
    assert.equal(await preview.locator('.stair-example').count(),1);
    await closeStatement(p);
    await p.locator('#target button').filter({hasText:'分步提示'}).click();
    assert.equal(await p.locator('#hint-sheet button').filter({hasText:/支付.*阅读/}).count(),0);
    await p.locator('#hint-sheet .close').click();
    // Actually complete the prerequisite instead of giving it a receipt.
    const prior=a.prior.flatMap(s=>s.blocks.flat());
    await p.locator(pageRow(q(item.anchor).id)).click();await idle(p);
    await f.locator('#add-btn').click();
    const definition=f.locator('#inhabit-list .type-source').last();
    await definition.fill('Combin := Ln:nat.Lk:nat.1');
    await definition.press('Enter');
    await f.locator('#inhabit-list .wrapper.error').waitFor();
    await p.locator('#target .primary').click();await idle(p);
    assert.match(await p.locator('#target .feedback').innerText(),/Combin 0 1.*0/);
    assert(!(await rpc(p,'status')).passed.includes(q(item.anchor).id));
    await f.locator('#inhabit-list .wrapper.error .inhabitat-div').click();
    await definition.fill(prior.find(row=>row.startsWith('Combin := ')));
    await measure(p,'row',()=>definition.press('Enter'));
    await measure(p,'last',()=>p.locator('#target .primary').click());
    assert((await rpc(p,'status')).passed.includes(q(item.anchor).id));
    await rpc(p,'select',{id});
    const engine=await rpc(p,'snapshot');
    engine.current.tt=JSON.stringify(prior);
    await loadBook(engine,id);
    await checkTarget(p,item);
    const lesson=await statement(p);
    const example=lesson.locator('.stair-example');
    await example.locator('summary').click();
    const totals=[1,1,2,3,5,8,13];
    for(const [n,total] of totals.entries()){
        await example.locator('select').selectOption(String(n));
        const counts=await example.locator('.on-slant').allTextContents();
        assert.equal(counts.length,n+1);
        assert.equal(counts.reduce((s,v)=>s+Number(v),0),total);
        assert.equal(await example.locator('output').innerText(),counts.reverse().join(' + ')+' = '+total+' 种走法');
        assert.deepEqual(await example.locator('.stair-comparison code').allTextContents(),
            ['diagSum Combin '+n+' = '+total,'fib '+(n+1)+' = '+total]);
    }
    await p.setViewportSize({width:390,height:844});
    assert(await example.evaluate(el=>el.clientWidth>0 && el.scrollWidth<=el.clientWidth+1));
    await p.setViewportSize({width:1420,height:850});
    await closeStatement(p);
    const add=f.getByRole('button',{name:'加入本题定义'});
    const shelf=f.locator('#type-list');
    assert.deepEqual(await shelf.locator('[data-symbol]').evaluateAll(rows=>rows.map(el=>el.title)),item.setup);
    await f.locator('.type-rule-filter select').selectOption('定义');
    await f.locator('.type-rule-filter input').fill('斐波那契');
    assert.equal(await shelf.locator('[data-symbol]:visible').count(),2);
    await f.locator('.type-rule-filter input').fill('');
    await f.locator('.type-rule-filter select').selectOption('');
    assert.equal(await p.locator('#target .formula').innerText(),item.target);
    assert.deepEqual(await p.locator('#target .notation-link').allTextContents(),['diagSum','Combin','fib']);
    assert.match(await p.locator('#target .formula-legend').innerText(),/斜线.*斐波那契/);
    await add.click();await idle(p);
    await add.click();await idle(p);
    assert.match(await shelf.locator('output').innerText(),/已有全部定义/);
    for(const name of ['fib','diagSum']){
        await p.locator('#target').getByRole('button',{name:'查看 '+name+' 的定义'}).click();
        const block=shelf.locator('[data-symbol="'+name+'"]');
        await block.waitFor();
        assert.equal(await block.getAttribute('title'),item.setup.find(row=>row.startsWith(name+' := ')));
        assert(!await p.locator('#statement-sheet').isVisible());
    }
    await f.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    assert.deepEqual(JSON.parse((await rpc(p,'snapshot')).current.tt),[...prior,...item.setup]);
    const before=await rpc(p,'status'),price=item.hints[0].price;
    await p.locator('#target button').filter({hasText:'分步提示'}).click();
    const hints=p.locator('#hint-sheet');
    await hints.waitFor();
    assert((await hints.innerText()).includes(item.ask));
    assert(!(await hints.textContent()).includes(item.hints[0].text));
    assert.equal((await rpc(p,'status')).amount,before.amount);
    const purchase=hints.locator('button').filter({hasText:/支付.*阅读/}).first();
    if(!await purchase.isVisible())await hints.locator('details summary').first().click();
    await purchase.click();await idle(p);
    assert.equal((await rpc(p,'status')).amount,before.amount-price);
    assert((await hints.textContent()).includes(item.hints[0].text));
    assert(!(await hints.textContent()).includes(item.hints[1].text));
    await hints.locator('.close').click();
    const submit=async(kind,pattern)=>{
        const button=p.locator('#target .primary');
        await button.waitFor();
        await measure(p,kind,()=>button.click());
        assert.match(await p.locator('#target .feedback').innerText(),pattern);
    };
    const samples=[],rows=a.blocks.flat();
    for(const [i,line] of rows.entries()){
        if(i===rows.length-1)await submit('absent',/暂未找到/);
        await f.locator('#add-btn').click();
        const input=f.locator('#inhabit-list .type-source').last();
        await input.fill(line);
        samples.push(await measure(p,'row',()=>input.press('Enter')));
    }
    assert.equal(await f.locator('#inhabit-list .tt-row-feedback.ok').count(),prior.length+item.setup.length+rows.length);
    await submit('last',/已验证.*本次已领/);
    const expected=before.amount-price+item.reward;
    await p.locator('#open-save').click();
    await p.locator('#optional-switch[aria-checked=true]').click();
    await idle(p);
    const off=await rpc(p,'status');
    assert.equal(off.optional.enabled,false);
    assert.equal(off.amount,expected);
    assert.equal((await rpc(p,'snapshot')).current.id,q(item.anchor).id);
    const code=await rpc(p,'export'),out=await native(code,false);
    assert.deepEqual(JSON.parse(fields(out)[3]),[...prior,...item.setup,...rows]);
    const other=await guided();
    const back=await rpc(other,'import',{code:out});
    assert.equal(back.optional.hints[id],1);
    assert.deepEqual(back.optional.passed,[id]);
    assert.equal(back.amount,expected);
    await set(other,true);await rpc(other,'select',{id});
    await frame(other).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    assert.equal(await rpc(other,'check',{id}),true);
    assert.equal((await rpc(other,'status')).amount,expected);
    assert.equal((await rpc(other,'status')).passed.length,before.passed.length);
    await p.close();await other.close();
    const times=samples.map(s=>s.ms).sort((a,b)=>a-b);
    console.log('stairs: '+times.length+' inputs, median '+times[Math.floor(times.length/2)]+' ms, max '+times.at(-1)+' ms, original round trip OK');
}
async function gameVariants(){
    const p=await guided(true);
    await set(p,true);
    const q=exercise('opt.game.clash'),id=q.id;
    await rpc(p,'select',{id});
    const state=await rpc(p,'snapshot');
    const f=frame(p);
    async function load(rows){
        state.current.tt=JSON.stringify(rows);
        await rpc(p,'restore',{state});
        await f.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    }
    const check=()=>rpc(p,'check',{id});
    const dummy=['Board := True','firstB := Lx:Board.False','lastB := Lx:Board.False',
        'dummy := Lx:Board.Lp:firstB x.Lq:lastB x.q'];
    await load(dummy);
    assert(!await check());
    // The + button must start the stated problem even with conflicting names.
    await f.locator('#copygate button').click();
    const draft=(await rpc(p,'snapshot')).current.ttDraft;
    assert(draft?.goal&&!/Board|firstB|lastB/.test(draft.goal));
    await f.locator('#tactic-clear').click();
    // Give a single anonymous induction term, rename the game and all
    // binders in the motive, and omit the unused textbook examples.
    const renamed=row=>row.replace(/\bBoard\b/g,'arena').replace(/\bfirstB\b/g,'canOpen')
        .replace(/\blastB\b/g,'canReply').replace(/\bturnB\b/g,'turnChoice');
    const setup=q.setup.slice(0,7).map(renamed);
    const proof='ind_W slotsB (Lt:arena.canOpen t->canReply t->False) '+
        '(La:U.Lg:a->arena.Lr:Pi:a,canOpen (g i)->canReply (g i)->False.'+
        'Lu:canOpen (treeB a g).Lv:canReply (treeB a g).r (pr0 u) (v (pr0 u)) (prd1 u))';
    const independent=[...dummy,...setup,proof];
    await load(independent);
    assert.deepEqual(await f.locator('#inhabit-list .error,#inhabit-list .infering').allTextContents(),[]);
    assert(await check());
    assert(await check());
    // An edited, invalid dependency and a term with a hole must both fail.
    for(const rows of [
        independent.map(row=>row.startsWith('arena :=')?'arena := True':row),
        [...setup,'fake := _ : '+renamed(q.target),'viaFake := fake'],
        [...setup,proof.replace('(prd1 u)','(v (pr0 u))')]
    ]){
        await load(rows);
        assert(!await check());
    }
    await p.close();
    console.log('game targets: alternate proof, missing helpers, shadowing, tactics, edited premise and holes OK');
}
async function cancelSearch(){
    const p=await guided(true);
    await toggleExtras(p,true);
    const item=exercise('opt.game.ticket'),id=item.id;
    await p.locator('#open-index').click();
    await p.locator('#index-results .branch-title').filter({hasText:'组合游戏理论'}).click();
    await p.locator(electiveRow(id)).click();await idle(p);
    await checkTarget(p,item);
    const state=await rpc(p,'snapshot');
    // Keep enough plausible (nat -> ...) candidates for the progress
    // dialog to be actionable even after rejecting unrelated types.
    const notebook=[...item.setup,...Array(48).fill('Ln:nat.n'),...answers[id].blocks.flat()];
    state.current.tt=JSON.stringify(notebook.slice(0,-1));
    await rpc(p,'restore',{state});
    await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    const submit=p.locator('#target .primary');
    await submit.click();
    await p.locator('#type-search-stop').click();
    await idle(p);
    assert.match(await p.locator('#target').innerText(),/已停止验题/);
    assert(!(await rpc(p,'status')).optional.passed.includes(id));
    const after=await rpc(p,'snapshot');
    assert.deepEqual(JSON.parse(after.current.tt),notebook.slice(0,-1));
    state.current.tt=JSON.stringify(notebook);
    await rpc(p,'restore',{state});
    await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    await submit.click();await idle(p);
    assert((await rpc(p,'status')).optional.passed.includes(id));
    assert(!await p.locator('#type-search-progress').isVisible());
    await p.close();
    console.log('interruptible full-goal search, no credit on cancellation, retry accepted');
}
function gameNotebook(){
    const games=electives.filter(q=>q.id.startsWith('opt.game.'));
    const rows=new Set();
    for(const q of games){
        const a=answers[q.id];
        for(const row of [...a.prior.flatMap(p=>p.blocks.flat()),...q.setup,
            ...a.uses.flatMap(id=>answers[id].blocks.flat()),...a.blocks.flat()])rows.add(row);
    }
    return {games,rows};
}
async function gameRender(){
    const {games,rows}=gameNotebook();
    for(const baseline of process.argv.includes('--compare')?[true,false]:[false]){
        const p=await guided(false,baseline);
        try{
            await fresh(p,games.flatMap(q=>q.requires.filter(Number.isInteger)),games.flatMap(q=>answers[q.id].tools));
            await set(p,true);
            const engine=await rpc(p,'snapshot');
            console.log('visible survival page',baseline?'full scan':'filtered',browser.version());
            await measureGamePage(p,frame(p),engine,games,[...rows],q);
        }finally{await p.close()}
    }
}
async function games(){
    // Unlike lessons.mjs this restores a saved notebook in the visible
    // workbench, then submits earlier answers that are no longer at its end.
    const p=await guided();
    const {games,rows}=gameNotebook();
    assert.equal(games.length,11);
    const lines=games.flatMap(q=>q.requires.filter(Number.isInteger));
    const tools=games.flatMap(q=>answers[q.id].tools);
    await fresh(p,lines,tools);
    await set(p,true);
    const state=await rpc(p,'snapshot');
    const replay=async list=>{
        Object.assign(state.current,{id:games[0].id,layer:'tt',tt:JSON.stringify(list)});
        const start=performance.now();
        await rpc(p,'restore',{state});
        const answer=performance.now();
        await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'),null,{timeout:90000});
        const done=performance.now();
        assert.deepEqual(await frame(p).locator('#inhabit-list .error,#inhabit-list .infering').allTextContents(),[]);
        console.log('games',list.length,'rows, restore',Math.round(answer-start),'ms + notebook',Math.round(done-answer),'ms');
    };
    await replay([...rows]);
    const submit=async(id,want)=>{
        await rpc(p,'select',{id});
        const start=performance.now();
        assert.equal(await rpc(p,'check',{id}),want,id);
        console.log(id,want?'found':'absent',Math.round(performance.now()-start),'ms');
    };
    for(const q of games)await submit(q.id,true);
    const done=await rpc(p,'status');
    assert.equal(done.amount,100000+games.reduce((n,q)=>n+q.reward,0));
    state.current.global=(await rpc(p,'snapshot')).current.global;
    await replay([...rows].slice(0,-1));
    await submit(games.at(-1).id,false);
    // An existing answer can be referenced at the end. This still invokes
    // the full judgment and must not award the prize a second time.
    await replay([...rows,'twins']);
    await submit('opt.game.ticket',true);
    assert.equal((await rpc(p,'status')).amount,done.amount);
    await p.close();
}
async function constructive(){
    const p=await guided(true);
    const id='opt.poly.give',a=answers[id],q=exercise(id);
    await set(p,true);
    await rpc(p,'select',{id});
    const fixture=await rpc(p,'snapshot');
    const premise='Sf:(Pa:U,a->a),not(f Bool 0b=0b)';
    const direct='(Lw:'+premise+'.@LEM @0) : ('+premise+')->(Pa:U,[[a]]+not [[a]])';
    const alias=['cheatLEM := @LEM @0','(Lw:'+premise+'.cheatLEM) : ('+premise+')->(Pa:U,[[a]]+not [[a]])'];
    for(const rows of [[direct],alias,[...a.prior.flatMap(p=>p.blocks.flat()),...q.setup,...a.blocks.flat()]]){
        fixture.current.tt=JSON.stringify(rows);
        await rpc(p,'restore',{state:fixture});
        await frame(p).waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
        const errs=await frame(p).locator('#inhabit-list .error').allTextContents();
        assert.deepEqual(errs,[]);
        assert.equal(await rpc(p,'check',{id}),rows.length>2);
    }
    await p.close();console.log('excluded middle: direct/indirect refused, constructive term accepted');
}
async function prepaidNatural(){
    // A native save can sit between the paid entrance (758) and the
    // separate kit pickup (759). It may have no balance left.
    const gate=allTolls.find(g=>g.sourceLine===758);
    const p=await guided();
    try{
        const state=await rpc(p,'snapshot');
        const {global}=state.current;
        global[0].push(q(722).id,gate.id,'peano','add-mul','macro','1st');
        global[1]=0;global[2]=gate.cost;global[3]++;
        delete state.current.fs;
        delete state.current.hsTable;
        const seed=await rpc(p,'restore',{state});
        assert(seed.paidTolls.includes(gate.id));
        assert(!seed.tools.includes('kit+*'));
        function check(s){
            assert.equal(s.amount,0);
            assert.equal(s.spent,gate.cost);
            assert(s.tools.includes('kit+*'));
            assert(s.optional.owned.includes('kitN'));
            assert(s.optional.library.kits.N.kNDouble);
        }
        await toggleExtras(p,true);
        await p.locator('#open-save').click();
        await p.locator('#open-extras').click();
        await p.locator('#optional-content [data-domain="N"]').click();
        const card=p.locator('#optional-content [data-offer="kitN"]');
        assert.match(await card.innerText(),/可直接领取/);
        await card.getByRole('button',{name:'领取运算律包'}).click();
        await idle(p);
        await p.locator('#optional-sheet .close').click();
        check(await rpc(p,'status'));
        check(await buy(p,'kitN'));
        check(await rpc(p,'purchase',{gateId:gate.id}));
        check(await set(p,false));
        check(await set(p,true));
        const snapshot=await rpc(p,'snapshot');
        assert.equal(snapshot.current.global[0].filter(s=>s==='kit+*').length,1);
        const shelf=JSON.parse(snapshot.current.fs)[5];
        for(const name of ['.+s','kNDouble'])assert.equal(shelf.filter(v=>v===name).length,1);
        check(await rpc(p,'restore',{state:snapshot}));
        const exported=await rpc(p,'export');
        check(await rpc(p,'import',{code:await native(exported,false)}));
        await enter(p,'d .+s x y');
        await enter(p,'d kNDouble');
    }finally{await p.close()}
    console.log('Paid natural entrance without kit pickup: free claim, repeat, toggles, backups, native round trip OK');
}
async function algebra(){
    const p=await guided();
    const lines=[...new Set(offers.flatMap(o=>[...o.requires,...(o.any?.slice(0,1)??[])].filter(Number.isInteger)))];
    const tools=['macro','hyp','1st','peano','add-mul','mcvt','mct','midt','mdt','mcmt','dZn','dZ+','dZ*','dZop','dQn','dQop1','dQ*','dQ/','dRn','dR+','dR-','dR*'];
    await fresh(p,lines,tools);
    const poly=(domain,equation)=>rpc(p,'polynomial',{domain,equation});
    await assert.rejects(buy(p,'kitZ'));
    await set(p,true);
    await assert.rejects(buy(p,'polyN'));
    for(const id of ['kitN','polyN','kitZ','kitQ','kitR','polyR'])await buy(p,id);
    const paid=await rpc(p,'status');
    assert.equal(paid.amount,57000);
    assert.equal(paid.spent,43000);
    assert.equal((await buy(p,'kitN')).amount,57000);
    assert.equal((await rpc(p,'purchase',{gateId:allTolls.find(g=>g.sourceLine===758).id})).amount,57000);
    await assert.rejects(buy(p,'polyQ'));
    await assert.rejects(buy(p,'polyZ'));
    await assert.rejects(poly('N','5+7=12'));
    const demo=await poly('N','5+7=7+5');
    assert.match(demo.record.target,/5@N.*7@N/);
    console.log('paid N',demo.record);
    const long=await poly('N','(a+b+c)*(a+b+c)=a*a+b*b+c*c+2*a*b+2*a*c+2*b*c');
    console.log('three terms',long.record.steps,long.ms);
    await enter(p,'d PolyN\nm CarrySwap\nd CarrySwap');
    const seed=await rpc(p,'snapshot');
    assert(!JSON.parse(seed.current.fs)[4].PolyN);
    // A damaged name map must never rewrite an unrelated builtin in
    // a proof just reconstructed by the worker.
    const damaged=structuredClone(seed);
    damaged.current.hsTable.algebra.kits.N['.+s']='kNDouble';
    await assert.rejects(rpc(p,'restore',{state:damaged}),/运算律名称/);
    assert.deepEqual((await rpc(p,'snapshot')).current.hsTable.algebra,seed.current.hsTable.algebra);
    await set(p,false);
    await assert.rejects(poly('N','a+b=b+a'));
    await enter(p,'d CarrySwap');
    const code=await rpc(p,'export'),proto=JSON.parse(fields(code)[2]);
    assert(proto[4].CarrySwap&&proto[4].PolyN&&proto[4].PolyN_2);
    assert(!Object.keys(proto[4]).some(name=>/^k[ZQR]/.test(name)));
    const conflict=structuredClone(seed);
    const inputs=JSON.parse(seed.current.fs);
    inputs[4].PolyN=structuredClone(proto[4].PolyN);
    inputs[4].PolyN[2][0][2][0]='3';
    conflict.current.fs=JSON.stringify(inputs);
    await assert.rejects(rpc(p,'restore',{state:conflict}));
    assert.equal((await rpc(p,'status')).amount,paid.amount);
    const again=await native(code,true);
    const nativeRows=JSON.parse(fields(again)[2]);
    assert.equal(nativeRows[6].length,proto[6].length+1);
    const back=await rpc(p,'import',{code:again});
    assert.equal(back.amount,paid.amount);
    assert.deepEqual(back.optional.owned,paid.optional.owned);
    assert.equal(back.optional.enabled,false);
    assert(lines.every(n=>back.passed.includes(q(n).id)));
    await enter(p,'d CarrySwap');
    await enter(p,'d PolyN');
    await set(p,true);
    const renewed=await poly('N','a+b=b+a');
    assert.equal(renewed.status.amount,paid.amount);
    assert.deepEqual(renewed.status.optional.owned,paid.optional.owned);
    const product=await poly('R','(a+b)*x=a*x+b*x');
    assert.equal(product.record.portable,false);
    // A generated real result alone must not blank an unrelated N proof.
    const unaffected=JSON.parse(fields(await rpc(p,'export'))[2]);
    assert.equal(unaffected[6].at(-1)[1][0],'PolyN');
    assert(!unaffected[4].PolyR);
    const next=()=>frame(p).locator('[aria-label="新建推理表"]').click();
    await next();
    await enter(p,'d PolyR\nm MyProduct\nd MyProduct');
    await next();
    await enter(p,'d MyProduct\nm ProductAgain\nd ProductAgain');
    const before=(await rpc(p,'snapshot')).current;
    const {text,note}=await rpc(p,'exportDetails');
    assert.match(note,/空表/);
    assert.match(note,/2 条个人宏/);
    assert.equal(await rpc(p,'export'),text);
    assert.equal((await rpc(p,'snapshot')).current.fs,before.fs);
    await p.locator('#open-save').click();
    const downloaded=p.waitForEvent('download');
    await p.locator('#export-old').click();
    const file=await downloaded;
    assert.match(file.suggestedFilename(),/^deductrium-original-.*\.txt$/);
    assert.equal(await readFile(await file.path(),'utf8'),text);
    assert.match(await p.locator('#save-result').innerText(),/空表/);
    await p.keyboard.press('Escape');
    const sys=JSON.parse(fields(text)[2]);
    for(const n of ['PolyR','GivenPolyR','MyProduct','ProductAgain','kRMul']){
        assert(!sys[4][n]&&!sys[5].includes(n),n);
    }
    assert.equal(sys[6].length,0);
    const saved=await native(text,false);
    const freshPage=await guided();
    const imported=await rpc(freshPage,'import',{code:saved});
    assert.equal(imported.amount,paid.amount);
    assert.deepEqual(imported.optional.owned,paid.optional.owned);
    const resumed=(await rpc(freshPage,'snapshot')).current;
    assert.deepEqual(resumed.hsTable.classic.sheets,before.hsTable.classic.sheets);
    assert.equal(resumed.hsTable.classic.index,before.hsTable.classic.index);
    assert.deepEqual(JSON.parse(resumed.fs).slice(4),JSON.parse(before.fs).slice(4));
    await enter(freshPage,'d ProductAgain\nd MyProduct\nd PolyR');
    await freshPage.close();
    const via=await native(text,true);
    const restored=await rpc(p,'import',{code:via});
    assert.equal(restored.amount,paid.amount);
    const final=(await rpc(p,'snapshot')).current;
    assert(JSON.parse(final.fs)[4].MyProduct);
    assert.deepEqual(final.hsTable.classic.sheets.slice(0,-1),before.hsTable.classic.sheets);
    assert.equal(JSON.parse(final.fs)[6].at(-1)[1][0],'CarrySwap');
    // Re-export the edited page. The real proof is now on a background tab.
    const edit=await rpc(p,'exportDetails');
    assert.doesNotMatch(edit.note,/空表/);
    assert.equal(JSON.parse(fields(edit.text)[2])[6].at(-1)[1][0],'CarrySwap');
    await rpc(p,'import',{code:await native(edit.text,false)});
    await enter(p,'d ProductAgain\nd MyProduct\nd PolyR');
    await p.close();
    console.log('paid tools, native round trips with and without edits, intact real proofs and consumers OK');
}
async function creativeReal(){
    const p=await guided(true);
    const folderOf=(records,name)=>{
        const tree=new RuleTree(records);
        return tree.path(tree.nodes.get(name)).slice(1,-1).map(n=>n.title);
    };
    const code0=await rpc(p,'export');
    const creativeCodec=new LegacyCodec('creative');
    const nativeShelf=JSON.parse(creativeCodec.deserializeStr(code0).split('-(=)-')[2])[5];
    assert(!nativeShelf.includes('dRising'));
    // The original UI still creates its own grouped shelf. Start there,
    // without any guided metadata, and retain custom edits on migration.
    const nativeFields=creativeCodec.deserializeStr(await native(null,false,true)).split('-(=)-');
    const original=JSON.parse(nativeFields[2]);
    const importOrder=async order=>{
        original[5]=order;
        nativeFields[2]=JSON.stringify(original);
        await rpc(p,'import',{code:creativeCodec.serializeStr(nativeFields.join('-(=)-'))});
        return JSON.parse((await rpc(p,'snapshot')).current.fs)[5];
    };
    const personal=new RuleTree(original[5]);
    personal.nodes.get('mp').parent.title='常用规则';
    personal.nodes.get('mp').parent.state='-';
    personal.remove(personal.nodes.get('.pierce'));
    const order=personal.serialize(),migrated=new RuleTree(await importOrder(order));
    for(const name of ['dQ2R','dsqrt','dQsqrt2','dCauchy','dRising','dCauchy2R']){
        const node=migrated.nodes.get(name);
        assert.equal(node.parent.title,'#实数');
        migrated.remove(node);
    }
    assert.deepEqual(migrated.serialize(),order);
    // Native SavesParser also accepts the older five-field system
    // without a predicate list or metarules. Use the same personal shelf.
    const compact=nativeFields.slice(),five=JSON.parse(compact[2]);
    five.splice(2,2);
    compact[2]=JSON.stringify(five);
    const early=creativeCodec.serializeStr(compact.join('-(=)-'));
    const readByGame=creativeCodec.deserializeStr(await native(early,false,true)).split('-(=)-');
    assert.deepEqual(JSON.parse(readByGame[2])[5],order);
    await rpc(p,'import',{code:early});
    const fromFive=JSON.parse((await rpc(p,'snapshot')).current.fs)[5];
    assert.deepEqual(fromFive,await importOrder(order));
    // Both titles can be edited. Keep their IDs, the player's deletions,
    // and the same relative order of all surviving rules.
    personal.nodes.get('dR').parent.title='我的实数';
    personal.nodes.get('dR').parent.parent.title='我的数系';
    const renamed=new RuleTree(await importOrder(personal.serialize()));
    for(const rule of ['dQ2R','dsqrt','dQsqrt2','dCauchy','dRising','dCauchy2R']){
        assert.equal(renamed.nodes.get(rule).parent,renamed.nodes.get('dR').parent);
        renamed.remove(renamed.nodes.get(rule));
    }
    assert.deepEqual(renamed.serialize(),personal.serialize());
    // December 1.0 has Q2R, Cauchy and friends, but no Rising. A deleted
    // entry from that version must not be treated as missing upstream.
    const recent=await native(null,false,true,'deductrium-20261212/deductrium-main');
    const parts=creativeCodec.deserializeStr(recent).split('-(=)-'),system=JSON.parse(parts[2]);
    const recentTree=new RuleTree(system[5]);
    assert(recentTree.nodes.has('dQ2R')&&!recentTree.nodes.has('dRising'));
    recentTree.remove(recentTree.nodes.get('dsqrt'));
    recentTree.nodes.get('dR').parent.title='实数定义';
    system[5]=recentTree.serialize();
    parts[2]=JSON.stringify(system);
    await rpc(p,'import',{code:creativeCodec.serializeStr(parts.join('-(=)-'))});
    const upgraded=new RuleTree(JSON.parse((await rpc(p,'snapshot')).current.fs)[5]);
    const rising=upgraded.nodes.get('dRising');
    assert.equal(rising.parent.title,'实数定义');
    assert.equal(rising.parent.children[rising.parent.children.indexOf(rising)+1].key,'dCauchy2R');
    upgraded.remove(rising);
    assert.deepEqual(upgraded.serialize(),system[5]);
    for(const sparse of [[],['< f >留空::0::abc123::+'],['a2','mp','a1']]){
        assert.deepEqual(await importOrder(sparse),sparse);
        const state=await rpc(p,'snapshot');
        await rpc(p,'restore',{state});
        assert.deepEqual(JSON.parse((await rpc(p,'snapshot')).current.fs)[5],sparse);
    }
    const empty=await native(code0,false,true);
    await rpc(p,'import',{code:empty});
    const grouped=JSON.parse((await rpc(p,'snapshot')).current.fs)[5];
    assert.deepEqual(folderOf(grouped,'dRising'),['#数系','#实数']);
    await set(p,true);
    await buy(p,'kitR');
    const held=kitRules('R').filter(rule=>!rule.portable).map(rule=>rule.name);
    const granted=JSON.parse((await rpc(p,'snapshot')).current.fs)[5];
    for(const rule of held)assert.deepEqual(folderOf(granted,rule),['#数系','#实数']);
    assert.equal(held.length,13);
    await enter(p,['d dQ2R','m Endpoint','d Endpoint','d dR*1','d dR0',...held.map(n=>'d '+n)].join('\n'));
    const before=(await rpc(p,'snapshot')).current;
    assert.deepEqual(JSON.parse(before.fs)[6].map(row=>row[1][0]),['Endpoint','dR*1','dR0',...held]);
    const code=await rpc(p,'export');
    const saved=JSON.parse(new LegacyCodec('creative').deserializeStr(code).split('-(=)-')[2]);
    assert.deepEqual(saved[6],[]);
    for(const name of held)assert(!saved[4][name]&&!saved[5].includes(name),name);
    const result=await native(code,false,true);
    const freshPage=await guided(true);
    await rpc(freshPage,'import',{code:result});
    const raw=(await rpc(freshPage,'snapshot')).current;
    assert.deepEqual(JSON.parse(raw.fs)[6],JSON.parse(before.fs)[6]);
    await enter(freshPage,'d kRDouble\nd Endpoint');
    await p.close();await freshPage.close();
    console.log('creative: all 13 guided real laws + real definitions and user macro through native UI OK');
}
async function realDefinitions(){
    // A player can also write the definitions directly, before purchasing
    // a kit. Use the stored map hash for the guided-only embedding.
    const rewards=JSON.parse(await readFile(new URL('guided/data/rewards.json',root),'utf8'));
    const embedding=rewards.find(r=>r.id==='dQ2R');
    const tools=['macro','1st','dRn','dR','dR+','dR-','dR*','dR/','dsqrt','dQsqrt2',
        'dCauchy','dCauchy2R',embedding.hash];
    const p=await guided();
    await fresh(p,[2819,2821,2832,2834,2836,2839,2848],tools);
    await enter(p,'d dQ2R\nm Embed\nd Embed\nd dR*1\nd dR1\nd dCauchy2R\nd dQ2R');
    const snapshot=await rpc(p,'snapshot');
    const pos=JSON.parse(snapshot.current.fs);
    assert.deepEqual(pos[6].map(row=>row[1][0]),['Embed','dR*1','dR1','dCauchy2R','dQ2R']);
    const copy=await rpc(p,'export');
    const original=JSON.parse(fields(copy)[2]);
    assert.equal(original[6].length,0);
    assert(!original[4].Embed&&!original[5].includes('Embed'));
    const saved=await native(copy,false);
    const freshPage=await guided();
    const status=await rpc(freshPage,'import',{code:saved});
    assert(!status.optional.enabled);
    const restored=(await rpc(freshPage,'snapshot')).current;
    assert(!restored.hsTable.algebra);
    const back=JSON.parse(restored.fs);
    assert.deepEqual(back[6],pos[6]);
    assert.deepEqual(back[5],pos[5]);
    for(const name of ['dCauchy2R','dQ2R','dR*','dRn'])assert(status.tools.includes(name),name);
    await enter(freshPage,'d Embed');
    await p.close();await freshPage.close();
    console.log('survival: directly invoked real definitions, no purchased kit, through native UI OK');
}
async function command(){
    const p=await guided(true);
    await set(p,true);
    const f=frame(p),input=f.locator('#action-input');
    const submit=async s=>{await input.fill(s);await input.press('Enter')};
    await submit('poly N a+b=b+a');
    await f.waitForFunction(()=>!document.querySelector('#action-input').readOnly);
    const rows=async()=>JSON.parse((await rpc(p,'snapshot')).current.fs)[6];
    assert.equal((await rows())[0][1][0],'PolyN');
    await submit('poly N a+b=a*b');
    await f.waitForFunction(()=>!document.querySelector('#action-input').readOnly);
    assert.equal((await rows()).length,1);
    assert.equal(await input.inputValue(),'poly N a+b=a*b');
    await input.press('Escape');
    for(const command of ['entr PolyN','entr p0','inln p0','entr vPolyN','entr kNDouble']){
        await submit(command);
        assert.match(await f.locator('#hint').textContent(),/数系工具/,command);
        await input.press('Escape');
    }
    await set(p,false);
    await submit('poly N c+d=d+c');
    assert.match(await f.locator('#hint').textContent(),/poly 已停用/);
    assert.equal((await rows()).length,1);
    await input.press('Escape');
    await submit('entr PolyN');
    assert.match(await f.locator('#hint').textContent(),/数系工具/);
    await input.press('Escape');
    await enter(p,'d PolyN');
    assert.equal((await rows()).length,2);
    // The native kit remains inspectable even after poly has used it.
    await submit('entr .+s');
    assert.match(await f.locator('#hint').textContent(),/目前位于.*\.\+s/);
    await input.press('Escape'); // return to the parent table
    await input.press('Escape'); // leave the entr prompt
    await submit('d .+s a b');
    const before=await rows();
    assert.equal(before.at(-1)[1][0],'.+s');
    await submit('inln 2');
    const after=await rows();
    assert.equal(after.length,2+21);
    assert.equal(after.at(-1)[0],before.at(-1)[0]);
    assert.deepEqual(after.slice(0,2),before.slice(0,2));
    await p.close();
    console.log('poly command, invalid equation, proof inspection and inline protection OK');
}
async function pell(){
    const p=await guided();
    const id='opt.pell',a=answers[id],item=exercise(id);
    const lines=[...new Set([...item.requires,...offers.find(o=>o.id==='polyN').requires.filter(Number.isInteger)])];
    await fresh(p,lines,a.tools);
    await set(p,true);
    assert.equal((await buy(p,'kitN')).spent,0);
    assert.equal((await buy(p,'polyN')).spent,5000);
    await rpc(p,'select',{id});
    const {record}=await rpc(p,'polynomial',{domain:'N',equation:a.alternative.equation});
    assert.equal(record.name,'PolyN');
    const blocks=[...a.prior.flatMap(p=>p.blocks),a.blocks[0],a.alternative.block,...a.blocks.slice(4)];
    const times=[];
    for(const block of blocks){
        await frame(p).locator('[aria-label="新建推理表"]').click();
        const start=performance.now();
        await enter(p,block.join('\n'));
        times.push(Math.round(performance.now()-start));
    }
    assert.equal(await rpc(p,'check',{id}),true);
    const status=await rpc(p,'status');
    assert.equal(status.amount,95000+item.reward);
    const code=await rpc(p,'export'),fromNative=await native(code,false);
    const freshPage=await guided();
    const restored=await rpc(freshPage,'import',{code:fromNative});
    assert.equal(restored.amount,status.amount);
    assert(restored.optional.passed.includes(id));
    assert.equal(restored.optional.enabled,false);
    await set(freshPage,true);
    await rpc(freshPage,'select',{id});
    assert.equal(await rpc(freshPage,'check',{id}),true);
    assert.equal((await rpc(freshPage,'status')).amount,status.amount);
    console.log('Pell via paid polyN under survival, native save, guided recheck, slowest input table '+Math.max(...times)+' ms');
    await p.close();await freshPage.close();
}
async function speed(){
    const p=await guided(true);
    await set(p,true);
    const examples=[
        ['N','(a+b+c)*(a+b+c)=a*a+b*b+c*c+2*a*b+2*a*c+2*b*c'],
        ['N','(a+b)*(c+d)*(e+f)=a*c*e+a*d*e+b*c*e+b*d*e+a*c*f+a*d*f+b*c*f+b*d*f'],
        ['N','(a+b)*(a+b)*(a+b)*(a+b)=a*a*a*a+4*a*a*a*b+6*a*a*b*b+4*a*b*b*b+b*b*b*b'],
        ['Z','(a+b)*(a-b)=a*a-b*b'],
        ['Q','a+k*(b-a)=(1q-k)*a+k*b'],
        ['R','(a+b)*(a-b)=a*a-b*b']
    ];
    for(const [domain,equation] of examples){
        const job=()=>rpc(p,'polynomial',{domain,equation});
        const first=await job(),repeat=await job();
        assert.deepEqual(first.record,repeat.record);
        console.log(domain,equation,first.record.steps,'steps',first.ms+' ms, repeat '+repeat.ms+' ms');
    }
    const state=await rpc(p,'snapshot'),t=performance.now(),fresh=await guided(true);
    const start=performance.now();
    const back=await rpc(fresh,'restore',{state});
    assert.equal(back.optional.library.polys.length,examples.length);
    console.log('restore '+examples.length+' generated theorems on new page in '+Math.round(performance.now()-start)+' ms, with startup '+Math.round(performance.now()-t)+' ms');
    await p.close();await fresh.close();
}
async function mixed(){
    const p=await guided();
    const lines=[...new Set(offers.flatMap(o=>[...o.requires,...(o.any?.slice(0,1)??[])].filter(Number.isInteger)))];
    const tools=[...new Set(Object.values(trials).flatMap(a=>a.tools).concat(['peano','add-mul','dZn','dZop','dQ/','dRn','dR+','dR-','dR*']))];
    await fresh(p,lines,tools);
    await set(p,true);
    const next=()=>frame(p).locator('[aria-label="新建推理表"]').click();
    for(const [id,a] of Object.entries(trials)){
        const d=id.at(-1).toUpperCase();
        await buy(p,'kit'+d);
        await rpc(p,'select',{id});
        for(const block of a.blocks){
            await next();
            await enter(p,block.join('\n'));
        }
        assert.equal(await rpc(p,'check',{id}),true);
        await buy(p,'poly'+d);
    }
    await buy(p,'kitR');await buy(p,'polyR');
    for(const [domain,equation] of [['Z','a+b=b+a'],['Q','a+b=b+a'],['R','x+y=y+x']]){
        const r=await rpc(p,'polynomial',{domain,equation});
        console.log(domain,r.record.steps,r.ms);
    }
    await next();
    await enter(p,'d PolyZ\nd PolyQ\nd PolyR\nm CarrySwap\nd CarrySwap');
    const code=await rpc(p,'export');
    console.log('mixed legacy length',code.length);
    const before=JSON.parse(fields(code)[2]);
    assert(before[4].kQAddComm);
    const after=await native(code,true);
    const receipt=JSON.parse(fields(after)[2]);
    assert.equal(receipt[6].length,before[6].length+1);
    const other=await guided();
    const status=await rpc(other,'import',{code:after});
    assert.deepEqual(status.optional.passed,['opt.test.z','opt.test.q']);
    assert(status.optional.owned.includes('polyR'));
    assert.equal(status.spent,48000);
    await enter(other,'d CarrySwap');
    await enter(other,'d PolyQ');
    assert(!JSON.parse((await rpc(other,'snapshot')).current.fs)[4].PolyQ);
    await p.close();await other.close();
    console.log('Z, Q qualification proofs + downstream ZQR macro across real native UI OK');
}
try{
    for(const test of [startup,ui,teachingExamples,mobile,readerNavigation,visibleChapters,liveReading,integratedRows,offerCards,lessonInteractions,symmetryChapter,gameChapter,gameEntrance,shortRoutes,notationLinks,definitionShelf,groupShelf,groupReferences,course,alternatingHints,stairs,splitComparisons,redBlue,gameVariants,cancelSearch,games,gameRender,constructive,prepaidNatural,algebra,creativeReal,realDefinitions,command,mixed,pell,speed])if(!process.argv[2]||process.argv.includes(test.name))await test();
    assert.deepEqual(errors,[]);
}finally{await browser.close()}

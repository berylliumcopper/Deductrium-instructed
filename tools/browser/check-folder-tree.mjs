import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {filterShelf,restoreShelf} from '../../guided/engine/library/rule-tree.mjs';

// A native edit can dissolve the inner folder, rename the outer one,
// move an item, and remove a rule while guided-only items are absent.
{
    const guided=['< f >Old::7::one::-','A','< f >Inner::4::two::+','B','Help','C','Also','D','E'];
    const native=filterShelf(guided,n=>n!=='Help'&&n!=='Also');
    assert.deepEqual(native,['< f >Old::5::one::-','A','< f >Inner::2::two::+','B','C','D','E']);
    const edited=['E','< f >New::3::one::+','A','Renamed','Extra','D'];
    assert.deepEqual(restoreShelf(edited,{guided,native},n=>n==='B'?'Renamed':n),
        ['E','< f >New::5::one::+','A','Renamed','Help','Also','Extra','D']);
    assert.deepEqual(filterShelf(guided,()=>false),['< f >Old::1::one::-','< f >Inner::0::two::+']);
}

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
try {
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(8000);
    await page.route('http://localhost/**',route=>{
        const path=new URL(route.request().url()).pathname.slice(1);
        if(!path)return route.fulfill({contentType:'text/html',body:'<iframe width="1150" height="680" src="/workbench.html"></iframe>'});
        const types={js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json'};
        return route.fulfill({path:fileURLToPath(new URL('../../guided/'+path,import.meta.url)),
            contentType:types[path.split('.').at(-1)]+';charset=utf-8'});
    });
    await page.goto('http://localhost/');
    const frame=page.frames()[1],loc=s=>frame.locator(s);
    await loc('#panel-1.show').waitFor();
    const rpc=(action,data={})=>page.evaluate(({action,data})=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        function receive({data:reply}){
            if(reply?.requestId!==requestId)return;
            removeEventListener('message',receive);
            if(reply.ok)resolve(reply.value);else reject(Error(reply.error));
        }
        addEventListener('message',receive);
        document.querySelector('iframe').contentWindow.postMessage({source:'guided-book',requestId,action,...data},location.origin);
    }),{action,data});
    const shot=async(name,element)=>{
        if(!process.argv.includes('--screenshots'))return;
        await page.mouse.move(2,2);
        await element.screenshot({path:fileURLToPath(new URL('../../tmp/'+name+'.png',import.meta.url))});
    };
    const resize=async(width,height)=>{
        await page.locator('iframe').evaluate((el,{width,height})=>{el.width=width;el.height=height},{width,height});
        await frame.waitForFunction(width=>innerWidth===width,width);
        await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    };
    const inspectLayout=async(name,element,list)=>{
        for(const [width,height] of [[320,530],[780,280],[320,280]]){
            await resize(width,height);
            const metrics=await element.evaluate((el,list)=>{
                const rect=el.querySelector(list).getBoundingClientRect();
                return {excess:el.scrollWidth-el.clientWidth,top:rect.top,height:rect.height,bottom:rect.bottom};
            },list);
            assert(metrics.excess<=1&&metrics.height>32&&metrics.bottom<=height+1,JSON.stringify({name,width,height,...metrics}));
            if(height===530)await shot(name+'-mobile',element);
        }
        await resize(1150,680);
        if(process.argv.includes('--screenshots')){
            await page.emulateMedia({colorScheme:'dark'});
            await loc('html[data-theme=dark]').waitFor({state:'attached'});
            await shot(name+'-dark',element);
            await page.emulateMedia({colorScheme:'light'});
        }
    };
    const state=await rpc('snapshot');
    const current=async()=>(await rpc('snapshot')).current;
    const entries=async()=>JSON.parse((await current()).fs).at(-2);
    const rule=name=>loc('#deduct-list [data-name="'+name+'"]');
    const organize=loc('#organize'),manager=loc('#rule-manager');
    await organize.click();
    await manager.waitFor();
    for(const name of ['常用规则','演绎']){
        page.once('dialog',d=>d.accept(name));
        await loc('#new-folder').click();
    }
    const a=rule('常用规则'),b=rule('演绎'),mp=rule('mp');
    await mp.dragTo(a);
    assert(!await mp.count());
    await a.locator('.folder-toggle').click();
    await mp.waitFor();
    await b.locator('.folder-toggle').click();
    await mp.dragTo(b);
    const afterMove=await entries();
    const second=afterMove.findIndex(name=>name.startsWith('< f >演绎::1::'));
    assert(second>=0);
    assert.equal(afterMove[second+1],'mp');
    assert.equal(await loc('.folder-toggle[aria-expanded=true]').count(),2);
    await shot('rules-manager',manager);
    await inspectLayout('rules-manager',manager,'.lane-scroll');
    await organize.click();
    await mp.waitFor();
    await b.locator('.folder').click();
    assert.equal(await mp.count(),0);
    await b.locator('.folder').click();
    await mp.dragTo(a);
    const movedBack=await entries();
    assert.equal(movedBack[movedBack.findIndex(name=>name.startsWith('< f >常用规则::1::'))+1],'mp');
    await organize.click();
    await rpc('layer',{layer:'tt'});
    assert(!await manager.isVisible());
    await rpc('layer',{layer:'fs'});
    assert(await organize.isVisible());
    // A later line must continue to depend on an earlier definition even if
    // the tree places the later line above it or hides the definition.
    const terms=['unitProof := true','unitProof : True','true : False'];
    state.current.global[0].push('type');
    const folders=[{id:'a',name:'引理',parent:''},{id:'b',name:'定义',parent:''},{id:'c',name:'例子',parent:'a'}];
    Object.assign(state.current,{layer:'tt',id:'ttrue',tt:JSON.stringify(terms),
        ttFolders:{folders,rows:['b','c',null]}});
    const note=i=>loc('#inhabit-list>.wrapper').nth(i);
    const folder=id=>loc('#inhabit-list button[data-folder-id="'+id+'"]');
    const settle=()=>frame.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    await rpc('restore',{state});await settle();
    assert(!await note(0).isVisible());
    assert(!await note(1).isVisible());
    await folder('a').click();await folder('c').click();await folder('b').click();
    assert(await note(1).isVisible()&&await note(0).isVisible());
    await folder('a').click();
    assert(!await note(1).isVisible()&&await note(0).isVisible());
    await loc('#type-search').fill('unitProof : True');
    await note(1).waitFor();
    assert.equal(await folder('a').getAttribute('aria-expanded'),'true');
    await loc('#type-search').fill('');
    const assertOrder=async()=>{
        assert.deepEqual(JSON.parse((await current()).tt),terms);
        assert.deepEqual(await loc('#inhabit-list .wrapper>.inhabitat-modify').evaluateAll(bs=>bs.map(el=>el.dataset.rowNumber)),['1','2','3']);
        await note(1).locator('.tt-row-feedback.ok').waitFor();
        assert.equal(await note(2).locator('.tt-row-feedback.ok').count(),0);
    };
    await assertOrder();
    await shot('type-tree',loc('#type-notes-scroll'));
    const drag=i=>note(i).locator('[draggable=true]').first();
    await drag(1).dragTo(folder('b'));
    assert.deepEqual((await current()).ttFolders.rows,['b','b',null]);
    await drag(0).dragTo(folder('c'));
    assert.deepEqual((await current()).ttFolders.rows,['c','b',null]);
    await assertOrder();
    const before=(await current()).ttFolders;
    await rpc('import',{code:await rpc('export')});
    await rpc('layer',{layer:'tt'});await settle();
    assert.deepEqual((await current()).ttFolders,before);
    await assertOrder();
    await frame.getByRole('button',{name:'整理证明',exact:true}).click();
    const modal=loc('dialog.type-folders');
    const rootLink=modal.locator('nav button').first();
    assert.deepEqual(await modal.locator('header > button').allTextContents(),['关闭']);
    const place=async()=>(await current()).ttFolders.viewFolder;
    const initialFolder=await place();
    await rootLink.click();
    await modal.locator('header > button').click();
    assert.equal(await place(),initialFolder,'仅浏览目录后关闭应保留原来的新行目录');
    await frame.getByRole('button',{name:'整理证明',exact:true}).click();
    await rootLink.click();
    await modal.locator('[role=option]').filter({hasText:'unitProof := true'}).dblclick();
    assert(!await modal.isVisible());
    assert(await note(0).locator('.type-expand').evaluate(el=>el===document.activeElement));
    assert.equal(await place(),initialFolder,'双击查看一行不应改变新行目录');
    await frame.getByRole('button',{name:'整理证明',exact:true}).click();
    await rootLink.click();
    const group=id=>modal.locator('.type-folder-row[data-folder="'+id+'"]');
    const proofLine=modal.getByRole('option').filter({hasText:'unitProof : True'}).last();
    const checks=modal.locator('.type-select-box');
    await checks.first().click();await checks.last().click();
    assert.equal(await modal.locator('[role=option][aria-selected=true]').count(),2);
    await page.keyboard.press('Escape');
    assert(await modal.isVisible());
    assert.equal(await modal.locator('[role=option][aria-selected=true]').count(),0);
    await proofLine.click();
    await shot('type-manager',modal);
    await inspectLayout('type-manager',modal,'.type-folder-files');
    await proofLine.dragTo(group('a'));
    assert.deepEqual((await current()).ttFolders.rows,['c','a',null]);
    await assertOrder();
    await group('a').locator('[draggable=true]').dragTo(group('c'));
    assert.equal((await current()).ttFolders.folders.find(f=>f.id==='a').parent,'','folder cycles must be rejected');
    await modal.locator('output').filter({hasText:/子目录/}).waitFor();
    await rpc('layer',{layer:'fs'});
    assert(!await loc('dialog.type-folders').isVisible());
    await loc('#action-input').click();
    assert.deepEqual(errors,[]);
    console.log('PASS  两层并排展开、跨目录拖动、定位折叠项、切层、证明顺序和存档往返。');
} finally {
    await browser.close();
}

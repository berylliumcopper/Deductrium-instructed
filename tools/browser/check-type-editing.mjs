// Run with node tools/browser/check-type-editing.mjs (PLAYWRIGHT_PACKAGE optional).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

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
    let blank=await rpc('snapshot');
    const rows=loc('#inhabit-list>.wrapper'),row=i=>rows.nth(i);
    const source=i=>row(i).locator('.type-source'),buffer=loc('#type-editor-text');
    const settle=()=>frame.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    const reset=async lines=>{
        const state=structuredClone(blank);
        state.current.global[0].push('type');
        Object.assign(state.current,{layer:'tt',id:'ttrue',tt:JSON.stringify(lines)});
        await rpc('restore',{state});await settle();
    };
    const edit=async(i,text)=>{
        if(!await source(i).isVisible())await row(i).locator('.inhabitat-div').click();
        await source(i).fill(text);await source(i).press('Enter');await settle();
    };
    const expand=async(i,text)=>{
        await row(i).locator('.type-expand').click();await buffer.fill(text);
    };
    const apply=async()=>{await loc('#type-editor-apply').click();await settle()};
    const check=()=>rpc('check',{id:'ttrue'});
    const feedback=i=>row(i).locator('.tt-row-feedback').textContent();

    // Notes follow a proof row, including two rows with the same expression.
    const note=i=>row(i).locator('.theorem-comment');
    const menu=loc('.rule-context-menu:popover-open');
    const context=async i=>row(i).locator('.inhabitat-div').click({button:'right'});
    const dialog=async(button,next,expected)=>{
        const handled=page.waitForEvent('dialog').then(async d=>{
            const previous=d.defaultValue();
            await (next===null?d.dismiss():d.accept(next));
            if(expected!==undefined)assert.equal(previous,expected);
        });
        await button.click();
        await handled;
    };
    await reset(['foo:=true','foo:True','foo:True']);
    const annotate=menu.getByRole('button',{name:'注释'});
    const remove=menu.getByRole('button',{name:'删除'});
    const text='第二次检查 <foo>';
    await context(2);await dialog(annotate,text,'');
    await context(2);await dialog(annotate,null,text);
    assert.equal(await note(2).textContent(),text);
    assert(await row(2).evaluate(el=>el.querySelector('.theorem-comment').getBoundingClientRect().bottom<=el.querySelector('.inhabitat-div').getBoundingClientRect().top));
    await edit(0,'foo:=False');
    assert.doesNotMatch(await feedback(2),/已检查/);
    await edit(0,'foo:=true');
    assert.match(await feedback(2),/已检查/);
    await rpc('restore',{state:await rpc('snapshot')});await settle();
    assert.equal(await note(2).textContent(),text);
    await rpc('import',{code:await rpc('export')});
    await rpc('select',{id:'ttrue'});await settle();
    assert.equal(await note(1).count(),0);
    assert.equal(await note(2).textContent(),text);
    const manager=loc('dialog.type-folders');
    await frame.getByRole('button',{name:'整理证明'}).click();
    const file=manager.locator('[role=option]').nth(2);
    const editNote=manager.getByRole('button',{name:'注释',exact:true});
    assert(await editNote.isDisabled());
    await file.click();
    await dialog(editNote,'  ',text);
    assert.equal(await file.locator('.theorem-comment').count(),0);
    await dialog(editNote,'跟随最后一行','');
    await manager.getByRole('button',{name:'关闭',exact:true}).click();
    await context(1);await dialog(remove,null);
    assert.equal(await rows.count(),3);
    await context(1);await dialog(remove,undefined);await settle();
    assert.equal(await rows.count(),2);
    assert.equal(await note(1).textContent(),'跟随最后一行');
    assert.deepEqual(JSON.parse((await rpc('snapshot')).current.tt),['foo:=true','foo:True']);
    assert(await check());
    console.log('PASS: type row annotations, recheck, identical terms, both save formats and deletion');

    // Both a previously blocked definition and a previously valid reference must change.
    for(const [tail,passed] of [['foo:=true',true],['foo:True',false]]){
        await reset(['foo:=true',tail]);
        await row(0).locator('.inhabitat-div').click();
        await expand(0,'foo:=true');await apply();
        assert(await source(0).evaluate(e=>e===document.activeElement));
        await edit(0,'False');
        const verdict=await feedback(1);
        assert.match(verdict,passed?/已检查/:/未知的变量/);
        assert.equal(await check(),passed);
        await rpc('restore',{state:await rpc('snapshot')});await settle();
        assert.equal(await feedback(1),verdict);assert.equal(await check(),passed);
    }
    await reset([]);
    await loc('#type-add').click();await expand(0,'x:=true');await apply();
    await source(0).fill('x:=False');await source(0).press('Escape');
    assert.equal(await source(0).inputValue(),'x:=true');assert(await check());
    await loc('#type-search').fill('true');await edit(0,'x:=False');
    assert.equal(await loc('#type-match-count').textContent(),'无匹配');
    assert.equal(await loc('.type-match').count(),0);
    await reset(['x:=true','x:True','nat:=True','@ind_nat:=True','true:=True']);
    assert(await check());assert.match(await feedback(1),/已检查/);
    for(const i of [2,3])assert.match(await feedback(i),/系统保留/);
    assert.match(await feedback(4),/定义重复/);

    await reset(['foo:=true','foo:=true']);
    const duplicate=await feedback(1);
    assert.match(duplicate,/定义重复.*查看已有定义/);
    await loc('#retry').click();await settle();
    assert.equal(await feedback(1),duplicate);
    await row(1).getByText('查看已有定义').click();
    assert(await row(0).locator('.type-expand').evaluate(e=>e===document.activeElement));
    // The first dispatched row can fail before entering the kernel.
    await reset(['foo:=true','(','foo:=true']);
    await edit(0,'foo:=False');assert.equal(await feedback(2),duplicate);

    await frame.goto('http://localhost/workbench.html?creative');
    await loc('#panel-1.show').waitFor();
    blank=await rpc('snapshot');
    assert.equal(blank.current.mode,'creative');
    await reset(['foo:=true','True']);
    await row(1).locator('[data-action=prove]').click();
    const tactic=loc('#tactic-input'),step=async(command,key='Enter')=>{await tactic.fill(command);await tactic.press(key)};
    await step('exact foo','Escape');assert.deepEqual((await rpc('draft')).ttDraft.steps,[]);
    await step('exact foo');await step('qed','Escape');assert.equal(await rows.count(),2);
    const savedProof=await rpc('draft');
    await edit(0,'foo:=True');assert.doesNotMatch(await loc('#tactic-state').textContent(),/无目标/);
    await step('qed');assert.equal(await rows.count(),2);assert(await loc('#tactic-errmsg').textContent());
    assert.deepEqual((await rpc('draft')).ttDraft.steps,['exact foo']);
    await edit(0,'foo:=true');assert.match(await loc('#tactic-state').textContent(),/无目标/);
    assert.equal(await loc('#tactic-errmsg').textContent(),'');await step('qed');
    assert.equal(await rows.count(),3);assert.match(await feedback(2),/已检查/);assert(await check());

    // A deferred restore must not acknowledge a transcript, lose its last
    // step, or discard a different active proof while its context is unknown.
    await reset(['foo:=True','True']);
    await row(1).locator('[data-action=prove]').click();
    await tactic.fill('exact true');
    await rpc('layer',{layer:'fs'});
    const paused=await rpc('snapshot'),previous=(await rpc('draft')).ttDraft;
    await rpc('restore',{state:paused});
    assert(await loc('.wrapper.pending').count());
    await assert.rejects(rpc('resumeDraft',{draft:savedProof}),/笔记复核/);
    assert.deepEqual((await rpc('draft')).ttDraft,previous);
    await rpc('layer',{layer:'tt'});await settle();
    await assert.rejects(rpc('resumeDraft',{draft:savedProof}),/环境已发生变化/);
    assert.deepEqual((await rpc('draft')).ttDraft,previous);
    paused.current.ttDraft=savedProof.ttDraft;
    await rpc('restore',{state:paused});
    await rpc('layer',{layer:'tt'});await settle();
    assert.deepEqual((await rpc('draft')).ttDraft,savedProof.ttDraft);
    assert.match(await loc('#tactic-errmsg').textContent(),/原草稿/);
    await edit(0,'foo:=true');
    await rpc('resumeDraft',{draft:savedProof});await step('qed');
    assert.equal(await rows.count(),3);assert.match(await feedback(2),/已检查/);

    await reset(['True']);
    await expand(0,'True ->\nTrue');
    await rpc('layer',{layer:'fs'});await loc('#action-input').click();
    await rpc('layer',{layer:'tt'});assert.equal(await buffer.inputValue(),'True ->\nTrue');
    await rpc('select',{id:'ttNoFnext'});assert(await buffer.isHidden());
    await loc('#type-add').click();await expand(0,'False');
    await rpc('select',{id:'ttrue'});await buffer.waitFor();
    assert.equal(await buffer.inputValue(),'True ->\nTrue');
    assert.equal(await source(0).inputValue(),'True');
    await buffer.press('Escape');await settle();assert.equal(await source(0).inputValue(),'True');
    await rpc('select',{id:'ttNoFnext'});await buffer.waitFor();
    assert.equal(await buffer.inputValue(),'False');await apply();
    assert.equal(await source(0).inputValue(),'False');
    await rpc('select',{id:'ttrue'});await settle();assert(await buffer.isHidden());
    assert.deepEqual(errors,[]);
    console.log('PASS: type editing, replay, reserved names, search, retry, tactics and drafts across layers and experiments');
} finally {
    await browser.close();
}

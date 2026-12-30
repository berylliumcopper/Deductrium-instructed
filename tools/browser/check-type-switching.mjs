// node tools/browser/check-type-switching.mjs
// Exercise the actual book, including an in-progress IME candidate, rather
// than dispatching a synthetic Enter event or toggling editor internals.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {toggleExtras} from '../optional/settings-ui.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url),browser=await chromium.launch();
try{
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:860}}),errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.stack));
    await page.route('**/*',route=>{
        const {origin,pathname}=new URL(route.request().url());
        if(origin!=='http://localhost'||!pathname.startsWith('/guided/'))return route.abort();
        const path=fileURLToPath(new URL(pathname.slice(1),root));
        return route.fulfill({path,contentType:/\.m?js$/.test(pathname)?'text/javascript':undefined})
            .catch(()=>route.abort());
    });
    await page.goto('http://localhost/guided/index.html?creative');
    await page.waitForFunction(()=>document.getElementById('sync')?.textContent==='已保存到本机'&&
        !document.body.hasAttribute('aria-busy'));
    const frame=page.frameLocator('#engine'),find=q=>frame.locator(q);
    const layer=async name=>{
        await page.locator('[data-layer='+name+']').click();
        await page.waitForFunction(value=>document.querySelector('[data-layer][aria-pressed=true]')?.dataset.layer===value&&
            !document.body.hasAttribute('aria-busy'),name);
    };
    const rows=find('.type-source'),expand=find('.type-expand'),dialog=find('#type-editor');
    const big=find('#type-editor-text'),add=()=>find('#type-add').click();
    const values=()=>rows.evaluateAll(inputs=>inputs.map(el=>el.value));
    async function caret(offset){
        await big.focus();
        await big.evaluate((el,i)=>el.setSelectionRange(i,i),offset);
    }
    async function binding(expected){
        const value=await big.evaluate(async el=>{
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const pre=el.previousElementSibling;
            return [...CSS.highlights.get('tt-binding')??[]].map(r=>{
                if(!pre.contains(r.startContainer))return 'stale editor';
                const prefix=document.createRange();
                prefix.selectNodeContents(pre);
                prefix.setEnd(r.startContainer,r.startOffset);
                return [prefix.toString().length,r.toString()];
            });
        });
        assert.deepEqual(value,expected.map(i=>[i,'x']));
    }
    await layer('tt');
    for(const decl of ['first := λx:ℕ. x','second := λx:ℕ. first x']){
        await add();
        await rows.last().fill(decl);
        await rows.last().press('Enter');
    }
    const initial=await values();
    assert.deepEqual(initial,['first := λx:nat. x','second := λx:nat. first x']);
    assert.equal(await find('.tt-row-feedback.ok').count(),2);
    await toggleExtras(page,true);
    await expand.first().click();
    const text='(λx:ℕ. (λx:ℕ.\nx) x)\t0';
    const offsets=Array.from(text.matchAll(/x/g),m=>m.index);
    await big.fill(text);
    await caret(offsets[2]+1);
    await binding([offsets[1],offsets[2]]);
    await layer('fs');
    await dialog.waitFor({state:'hidden'});
    await layer('tt');
    await big.waitFor();
    assert.equal(await big.inputValue(),text);
    assert.equal(await big.evaluate(el=>el.selectionStart),offsets[2]+1);
    await binding([offsets[1],offsets[2]]);
    await dialog.getByRole('button',{name:'查看归约'}).click();
    assert.equal(await find('.tt-normal-form').textContent(),'0');
    for(const enabled of [false,true]){
        await toggleExtras(page,enabled);
        await caret(offsets[3]+1);
        await binding(enabled?[offsets[0],offsets[3]]:[]);
        assert.equal(await big.inputValue(),text);
    }
    await big.press('Escape');
    assert.deepEqual(await values(),initial);
    await expand.nth(1).click();
    assert.equal(await big.inputValue(),initial[1]);
    assert.equal(await find('.tt-normal-form').textContent(),'');
    await caret(initial[1].length);
    await binding([initial[1].indexOf('x'),initial[1].lastIndexOf('x')]);

    const ime=await page.context().newCDPSession(page);
    const prefix='second := Lx:nat. first ';
    await big.fill(prefix);
    await ime.send('Input.imeSetComposition',{text:'变量',selectionStart:2,selectionEnd:2});
    await page.keyboard.press('Control+Enter');
    assert.ok(await dialog.isVisible(),'尚未确认输入法候选，编辑框却已提交');
    await binding([]);
    assert.deepEqual(await values(),initial);
    await ime.send('Input.insertText',{text:'x'});
    await binding([prefix.indexOf('x'),prefix.length]);
    await big.press('Control+Enter');
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await values(),[initial[0],prefix+'x']);
    assert.equal(await find('.tt-row-feedback.ok').count(),2);
    // Both layers share one selected question. Forget only the previous
    // target when crossing layers; leave notebook rows and active work alone.
    const onQuestion=hash=>page.waitForFunction(value=>location.hash==='#'+value&&
        document.querySelector('#guide-link').hash===location.hash&&!document.body.hasAttribute('aria-busy'),hash);
    const question=async hash=>{
        await page.evaluate(value=>location.hash=value,hash);
        await onQuestion(hash);
    };
    const typeGoal=find('#copygate'),proofGoal=find('#copygateD'),command=find('#action-input');
    await question('opt.stairs');
    assert.match(await typeGoal.textContent(),/diagSum/);
    // A guide link can arrive before the frame acknowledges a layer change.
    await page.evaluate(()=>{
        document.querySelector('[data-layer=fs]').click();
        location.hash='q-37';
    });
    await onQuestion('q-37');
    await toggleExtras(page,false);
    await layer('tt');
    assert.equal(await typeGoal.textContent(),'');
    assert.equal(await typeGoal.locator('button').count(),0);
    assert.deepEqual(await values(),[initial[0],prefix+'x']);

    await toggleExtras(page,true);
    await question('opt.symmetry.graph');
    assert.match(await proofGoal.textContent(),/Fn/);
    await command.fill('d a1 p q');await command.press('Enter');
    await command.fill('d a1 q');
    await question('q-854');
    await typeGoal.locator('button').click();
    const tactic=find('#tactic-input');
    await tactic.fill('intro a');await tactic.press('Enter');
    await tactic.fill('intro b');
    await toggleExtras(page,false);
    await layer('fs');
    assert.equal(await proofGoal.textContent(),'');
    assert.equal(await command.inputValue(),'d a1 q');
    assert.equal(await find('#prop-list .val').count(),1);

    // The first navigation has started but has not received its draft yet.
    // A second link must survive both that request and the first selection.
    await page.evaluate(()=>{
        addEventListener('hashchange',()=>{location.hash='q-38'},{once:true});
        location.hash='q-37';
    });
    await onQuestion('q-38');
    await layer('tt');
    await tactic.waitFor();
    assert.equal(await tactic.inputValue(),'intro b');
    assert.match(await find('#tactic-state').innerText(),/intro a/);
    await find('#tactic-clear').click();
    assert.equal(await typeGoal.textContent(),'');
    await question('q-854');
    // Returning to the type question resumes its own draft. The copy
    // button becomes visible only once that proof is no longer active.
    await tactic.waitFor();
    assert.equal(await tactic.inputValue(),'intro b');
    assert.match(await find('#tactic-state').innerText(),/intro a/);
    await find('#tactic-clear').click();
    await typeGoal.locator('button').waitFor();

    // Follow a link while the old frame has closed and the replacement
    // has not yet loaded its bridge. Delay just that script until the event.
    await page.route('**/guided/engine/bridge.js',async route=>{
        await page.evaluate(()=>new Promise(resolve=>{
            addEventListener('hashchange',()=>resolve(),{once:true});
            location.hash='q-37';
        }));
        await route.fallback();
    },{times:1});
    await page.evaluate(()=>document.getElementById('engine').contentWindow.location.reload());
    await onQuestion('q-37');
    assert.equal(await page.locator('#target .formula').textContent(),'a>a');
    assert.deepEqual(await values(),[initial[0],prefix+'x']);
    assert.deepEqual(errors,[]);
    console.log('类型层跨声明编辑、开关切换、当前目标、跨层草稿、局部绑定、换行归约及输入法确认检查通过。');
}finally{
    await browser.close();
}

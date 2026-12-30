// node tools/browser/check-type-highlights.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {expressionRanges} from '../../guided/engine/tt/expression-ranges.js';

const root=new URL('../../',import.meta.url);
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
try{
    const page=await browser.newPage(),errors=[];
    page.setDefaultTimeout(6000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('http://localhost/**',route=>{
        const {pathname}=new URL(route.request().url());
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<iframe src="/guided/workbench.html?creative" width="1200" height="680"></iframe>'});
        if(!pathname.startsWith('/guided/'))return route.abort();
        const contentType=pathname.endsWith('.mjs')?'text/javascript':undefined;
        return route.fulfill({path:fileURLToPath(new URL('.'+pathname,root)),contentType});
    });
    await page.goto('http://localhost/');
    const frame=page.frames().at(-1);
    await frame.locator('#panel-1.show').waitFor();
    const toggle=enabled=>page.evaluate(enabled=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        function receive({data}){
            if(data?.requestId!==requestId)return;
            removeEventListener('message',receive);
            if(data.ok)resolve();else reject(Error(data.error));
        }
        addEventListener('message',receive);
        frames[0].postMessage({source:'guided-book',action:'setOption',requestId,enabled},location.origin);
    }),enabled);
    await page.evaluate(()=>frames[0].postMessage({source:'guided-book',action:'layer',layer:'tt'},location.origin));
    const find=s=>frame.locator(s),next=()=>find('#type-add').click();
    const row=find('.type-source').last(),large=find('#type-editor-text'),tactic=find('#tactic-input');
    const caret=(input,at)=>input.evaluate((el,at)=>el.setSelectionRange(at,at),at);
    // Check the actual painted text and offsets. Counting highlighted names
    // alone wouldn't detect a reference attached to the wrong binder.
    async function check(expression='',names=[]){
        const result=await frame.evaluate(async()=>{
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const parts=[...CSS.highlights.get('tt-expression')??[]];
            const links=[...CSS.highlights.get('tt-binding')??[]].map(range=>{
                const prefix=document.createRange();
                prefix.selectNodeContents(range.startContainer.parentElement.closest('pre'));
                prefix.setEnd(range.startContainer,range.startOffset);
                return [prefix.toString().length,range.toString()];
            });
            return [parts.map(r=>r.toString()).join(''),links];
        });
        assert.deepEqual(result,[expression,names]);
    }
    await next();
    const shadow='Lx:U. (x (Lx:x.x) x)';
    const outer=[1,7,13,18].map(i=>[i,'x']),inner=[11,15].map(i=>[i,'x']);
    await row.fill(shadow);
    await row.press('Home');
    await row.press('ArrowRight');
    await row.press('ArrowRight');
    await check();
    assert.equal(await row.evaluate(el=>el.previousElementSibling.textContent),shadow);
    await toggle(true);
    await check(shadow,outer);
    await toggle(false);
    await check();
    assert.equal(await row.inputValue(),shadow);
    await toggle(true);
    await check(shadow,outer);
    // Hit both halves of a character through the native textarea.
    const words=find('.type-source-colors .tt-token-atom');
    const hover=async(i,fraction)=>{
        const box=await words.nth(i).boundingBox();
        await page.mouse.move(box.x+box.width*fraction,box.y+box.height/2);
    };
    await hover(3,.2);
    await check('x',outer); // domain of the inner function
    await hover(4,.8);
    await check('x',inner);
    await hover(5,.5);
    await check('x',outer); // back outside that function
    await row.press('End');
    await check('(x (Lx:x.x) x)');
    await row.press('Shift+ArrowLeft');
    await check();
    await row.fill('Px:U, x+');
    await check();
    await row.fill('Lx:U.[x');
    await check();
    await row.fill('Px:U, (x');
    await row.press('ArrowLeft');
    await check();
    assert.equal(await find('.tt-bracket-unmatched').count(),1);
    await row.fill('Pu:U@, 𝒰u');
    await check('𝒰u',[[1,'u'],[9,'u']]);
    const body='a->b->c';
    await row.fill(body);
    await caret(row,5);
    await check('b->c');
    await caret(row,2);
    await check(body);
    await find('.type-expand').last().click();
    const text='test := λa:𝒰.\n(x:a)→Σb:ℕ, x×a';
    await large.fill(text);
    await check('a',[[text.indexOf('a:'),'a'],[text.indexOf('a)'),'a'],[text.lastIndexOf('a'),'a']]);
    await caret(large,text.indexOf('x×')+1);
    await check('x',[[text.indexOf('x:'),'x'],[text.indexOf('x×'),'x']]);
    await caret(large,text.indexOf('×')+1);
    await check('x×a');
    await find('#type-editor-cancel').click();
    assert.equal(await row.inputValue(),body);
    for(const [type,ok] of [['nat->nat',true],['nat->U',false]]){
        await row.fill('Lx:nat.x : '+type);
        await caret(row,8);
        await check('x',[[1,'x'],[7,'x']]);
        await row.press('Enter');
        await check();
        assert.equal(await find('.tt-row-feedback').last().evaluate(e=>e.classList.contains('ok')),ok);
        await next();
    }
    await row.fill('nat->nat');
    await row.press('Enter');
    await find('[data-action=prove]').last().click();
    await tactic.fill('exact Lx:nat.x');
    await check('x',[[7,'x'],[13,'x']]);
    await tactic.press('Enter');
    await check();
    assert.match(await find('#tactic-state').innerText(),/qed/);
    // Exercise long application chains without depending on the JS call-stack limit.
    const long='Lx:U. '+Array(4000).fill('f x').join(' ');
    const start=performance.now();
    const tokens=expressionRanges(long);
    assert.equal(tokens.at(-1).group.length,4001);
    assert.equal(tokens.at(-1).gap.end,long.length);
    assert.deepEqual(errors,[]);
    console.log('Type editor, expanded editor and tactic highlights passed.',long.length,
        'characters indexed in',Math.round(performance.now()-start),'ms');
}finally{
    await browser.close();
}

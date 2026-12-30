// node tools/browser/check-optional-input.mjs
// Toggle through the book. Read the workbench snapshot, but never supply
// permissions, a completed step or a pre-existing save to either client.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {toggleExtras} from '../optional/settings-ui.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url),errors=[];
const browser=await chromium.launch();

async function book(creative,context){
    const page=context?await context.newPage():await browser.newPage({viewport:{width:1460,height:920}});
    page.setDefaultTimeout(12000);
    page.on('pageerror',error=>errors.push(error.stack));
    await page.route('**/*',route=>{
        const {origin,pathname}=new URL(route.request().url());
        if(origin!=='http://localhost'||!pathname.startsWith('/guided/'))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(pathname.slice(1),root)),
            ...(/\.m?js$/.test(pathname)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    const ready=()=>page.waitForFunction(()=>document.getElementById('sync')?.textContent==='已保存到本机'&&
        !document.body.hasAttribute('aria-busy'));
    await page.goto('http://localhost/guided/index.html'+(creative?'?creative':''));
    await ready();
    const frame=page.frameLocator('#engine'),find=selector=>frame.locator(selector);
    const input=find('#action-input'),hint=find('#hint'),names=find('#prop-list .proof-name');
    const toggle=on=>toggleExtras(page,on);
    const run=async(...lines)=>{
        for(const line of lines){
            await input.fill(line);
            await input.press('Enter');
        }
    };
    const sheet=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        const timeout=setTimeout(()=>reject(Error('snapshot timed out')),8000);
        function read({data}){
            if(data.requestId!==requestId)return;
            clearTimeout(timeout);
            removeEventListener('message',read);
            if(!data.ok)return reject(Error(data.error));
            const {sheets,index}=data.value.current.hsTable.classic;
            resolve(sheets[index]);
        }
        addEventListener('message',read);
        document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',action:'snapshot',requestId},location.origin);
    }));
    async function ordinary(){
        for(const selector of ['.command-toolbar [role=tablist]','#classic-forward-tools',
            '#assist-check','#assist-preview','[data-assist]','[data-command=name]','#prop-list .proof-name']){
            assert.equal(await find(selector+':visible').count(),0,selector);
        }
        assert.equal(await find('#assist-rows > *').count(),0);
        for(const op of ['d','pop','clear','meta'])assert.ok(await find('[data-command='+op+']').isVisible(),op);
    }
    async function blocked(text){
        const before=await sheet();
        await run(text);
        assert.equal(await input.inputValue(),text);
        const after=await sheet();
        assert.deepEqual(after.rows,before.rows,text);
        assert.deepEqual(after.rowNames,before.rowNames,text);
        await ordinary();
        await input.press('Escape');
    }
    return {page,find,input,hint,names,toggle,run,sheet,ordinary,blocked,ready};
}

async function conflictingSwitch(){
    for(const initial of [false,true]){
        const context=await browser.newContext();
        try{
            const {page,find,toggle,ready}=await book(false,context);
            if(initial)await toggle(true);
            const other=await book(false,context);
            await other.page.locator('#bookmark').click();
            await other.ready();

            // A newer bookmark prevents this tab from saving its setting.
            // It can still use the changed tools and export its own backup.
            await page.locator('#open-save').click();
            await page.locator('#optional-switch').click();
            if(!initial)await page.locator('#optional-confirm').click();
            await page.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
            assert.equal(await page.locator('#sync').textContent(),'本地保存失败');
            assert.ok(await page.locator('#optional-warning').isHidden());
            assert.equal(await page.locator('#optional-switch').getAttribute('aria-checked'),String(!initial));
            assert.equal(await page.locator('#open-extras').isVisible(),!initial);
            const notice=await page.locator('#save-result').innerText();
            assert.match(notice,initial?/本页已关闭/:/本页已开启/);
            assert.match(notice,/保存失败.*完整备份/);
            const pending=page.waitForEvent('download');
            await page.locator('#export-full').click();
            const backup=JSON.parse(await readFile(await (await pending).path(),'utf8'));
            assert.equal(backup.engine.options.enabled,!initial);
            assert.deepEqual(backup.book.markedQuestions,[]);
            await page.locator('#save-dialog .close').click();
            assert.equal(await find('[data-command=name]').isVisible(),!initial);

            // A last-second save on reload must also respect the other tab.
            await page.reload();await ready();
            assert.equal(await page.locator('#bookmark').getAttribute('aria-pressed'),'true');
            assert.equal(await find('[data-command=name]').isVisible(),initial);
        }finally{await context.close()}
    }
}

async function survival(){
    const {page,find,input,toggle,run,sheet,ordinary,blocked}=await book(false);
    await ordinary();
    await run('d a1 A B');
    await blocked('name p0 seed');
    await toggle(true);
    // A new survival save can name rows, but has no local tools yet.
    assert.ok(await find('[data-command=name]').isVisible());
    assert.equal(await find('.command-toolbar [role=tab]:visible').count(),0);
    assert.ok(!await find('#assist-check').isVisible());
    await run('name p0 seed');
    await toggle(false);
    await ordinary();
    await run('d a1 (A>(B>A)) C','d mp -1 p0');
    assert.deepEqual((await sheet()).rows[2],['C>(A>(B>A))',['mp',[1,0],[]]]);
    assert.deepEqual((await sheet()).rowNames,[[0,'seed']]);
    await input.fill('na');
    assert.ok(!(await find('#autocomplete-list .cmd').allTextContents()).includes('name'));
    await page.close();
}

async function creative(){
    const {page,find,input,hint,names,toggle,run,sheet,ordinary,blocked,ready}=await book(true);
    await ordinary();
    // With the option off, mcpt is still the 1.0 metarule. The interactive
    // form must ask for a rule name instead of inserting a proposition.
    await run('mcpt $0>$0');
    assert.deepEqual((await sheet()).pending,['meta','cpt','$0>$0']);
    await run('KeepId','d KeepId A','d . B','mcpt ($0&$1)>$0 TakeLeft','d TakeLeft C D');
    assert.deepEqual((await sheet()).rows.map(([s])=>s),['A>A','B>B','(C&D)>C']);
    await run('clear','hyp Vx:(x@a>x@b) t@a a=b f(a)=g(a) $');
    assert.equal((await sheet()).rows.length,4);
    for(const text of ['name p0 rule','mcnt p0 {z}','match p0 p1','d msbt> p2 p3 1',
        'd msbt< p2 t@b 1','d msbt>(mcpt) ~~$0<>$0 ~~A 1','var u\nd a1 u=a u=b',
        'd a1 A B\ncond C\nd a1 C B\npop'])await blocked(text);

    await run('clear','d a1 H J','d a1 (H>(J>H)) K');
    await toggle(true);
    await run('name p0 keep','d mp . keep','cond H\nd a1 H J\nd mp 2 1');
    const proof=await sheet(),macro=proof.rows[3][1][0];
    assert.equal(proof.rows[3][0],'H>(J>H)');
    assert.deepEqual(proof.rows[2][1],['mp',[1,0],[]]);
    assert.match(macro,/^>Hscope\d+$/);

    // Disable at the second prompt, with a name typed but uncommitted.
    await run('name p1');
    await input.fill('next');
    await toggle(false);
    await ordinary();
    assert.match(await input.inputValue(),/^name p?1 next$/);
    await input.press('Enter');
    assert.deepEqual((await sheet()).rowNames,[[0,'keep']]);
    assert.match(await hint.innerText(),/选修课与辅助工具/);
    await toggle(true);
    assert.doesNotMatch(await hint.innerText(),/选修课与辅助工具/);
    await input.press('Enter');
    assert.deepEqual(await names.allTextContents(),['keep','next']);

    // Keep the whole draft, including its local line numbers, but hide
    // the preview. Calling the saved theorem in another sheet stays legal.
    const draft='cond H\nd a1 H K\nd mp 2 1';
    await find('#classic-forward-tab').click();
    await input.fill(draft);
    await find('#assist-check').click();
    await find('#assist-preview .assist-row').first().waitFor();
    await toggle(false);
    await ordinary();
    await find('#classic-execute').click();
    assert.equal(await input.inputValue(),draft);
    assert.deepEqual((await sheet()).rows,proof.rows);
    // While this draft is parked, neither a rule click nor a toolbar
    // command may silently replace it. Esc still clears the text.
    for(const op of ['d','pop','clear']){
        const button=find('[data-command='+op+']');
        assert.ok(await button.isDisabled());
        await button.evaluate(el=>el.click());
        assert.equal(await input.inputValue(),draft);
        assert.deepEqual((await sheet()).rows,proof.rows);
    }
    await find('#rule-search').fill('mp');
    await find('#deduct-list [data-name=mp] .rule-name').click();
    await find('#prop-list .info').first().click();
    assert.equal(await input.inputValue(),draft);
    assert.deepEqual((await sheet()).rows,proof.rows);
    await find('#rule-search').fill('');
    await find('#classic-sheets').getByRole('button',{name:'新建推理表'}).click();
    await run('d '+macro);
    assert.deepEqual((await sheet()).rows,[proof.rows[3]]);
    await find('#classic-sheets [role=tab]').first().click();
    await ordinary();
    assert.equal(await input.inputValue(),draft);
    await toggle(true);
    assert.equal(await find('#classic-forward-tab').getAttribute('aria-selected'),'true');
    await input.press('Enter');
    assert.equal((await sheet()).rows.at(-1)[0],'H>(K>H)');

    // A local pop must not become an undo after disabling and reloading.
    await input.fill('pop');
    await toggle(false);
    await page.reload();await ready();
    await ordinary();
    const before=await sheet();
    assert.equal(before.input,'pop');
    assert.equal(before.localInput,true);
    await input.press('Enter');
    assert.deepEqual((await sheet()).rows,before.rows);
    await run('pop ');
    assert.deepEqual((await sheet()).rows,before.rows);
    await input.press('Escape');
    await run('pop');
    assert.deepEqual((await sheet()).rows,proof.rows);
    for(const text of ['d mp 1 keep','d mp ... ....']){
        await run(text);
        assert.deepEqual((await sheet()).rows,proof.rows,text);
        // Escape also steps back through the ordinary missing-premise prompt.
        for(let i=0;i<4;i++)await input.press('Escape');
    }
    await run('d mp P1 -4');
    assert.deepEqual((await sheet()).rows.at(-1),proof.rows[2]);
    await toggle(true);
    assert.deepEqual(await names.allTextContents(),['keep','next']);
    await run('d mp next .....');
    assert.deepEqual((await sheet()).rows.slice(-2),[proof.rows[2],proof.rows[2]]);

    // An ordinary multi-step command stays open, but its autocomplete
    // and the row inspector must immediately stop exposing local names.
    await run('d mp 1');
    await input.fill('ke');
    assert.match(await hint.innerText(),/行名/);
    await toggle(false);
    assert.doesNotMatch(await hint.innerText(),/行名/);
    await input.fill('k');
    assert.doesNotMatch(await find('#autocomplete-list').textContent(),/keep/);
    await run('p0');
    assert.equal((await sheet()).rows.length,7);
    await find('#prop-list .idx[data-proof-row="0"]').click();
    assert.doesNotMatch(await find('.proof-inspector').innerText(),/keep/);

    // "name" was a legal 1.0 macro name. A saved instruction to label
    // p0 must never become a proof of p0 → (keep → p0) on the next Enter.
    await find('#classic-sheets').getByRole('button',{name:'新建推理表'}).click();
    await run('d a1 $0 $1','m name','d a1 H J');
    const first=await sheet();
    assert.equal(first.rows.length,1);
    await toggle(true);
    await find('#classic-ordinary-tab').click();
    await input.fill('name p0 keep');
    await toggle(false);
    await input.press('Enter');
    assert.deepEqual((await sheet()).rows,first.rows);
    assert.equal(await input.inputValue(),'name p0 keep');
    await page.reload();await ready();
    assert.equal(await input.inputValue(),'name p0 keep');
    await input.press('Enter');
    assert.deepEqual((await sheet()).rows,first.rows);
    await input.press('Escape');
    await run('d name A B');
    assert.deepEqual((await sheet()).rows[1],['A>(B>A)',['name',[],['A','B']]]);
    await page.close();
}

async function localUndo(){
    const {page,find,input,toggle,run,sheet}=await book(true);
    await toggle(true);
    const normal=find('#classic-ordinary-tab'),local=find('#classic-forward-tab');
    await run('hyp A>B A $','name 0 imp','name 1 pop');
    const before=await sheet();
    async function unchanged(){
        const now=await sheet();
        assert.deepEqual(now.rows,before.rows);
        assert.deepEqual(now.rowNames,before.rowNames);
    }
    const typo='d mp impp pop';
    await run(typo);
    assert.equal(await input.inputValue(),typo);
    assert.equal((await sheet()).input,typo);
    await find('#classic-sheets').getByRole('button',{name:'新建推理表'}).click();
    await find('#classic-sheets [role=tab]').first().click();
    assert.equal(await input.inputValue(),typo);
    await input.press('Escape');
    await unchanged();
    await local.click();
    await input.fill('po');
    await input.press('ArrowDown');
    await input.press('Enter');
    await unchanged();
    await input.press('Escape');
    await run('pop pop');
    await unchanged();
    for(const source of ['pop','name imp changed pop']){
        await local.click();
        await input.fill(source);
        await normal.click();
        for(let i=0;i<2;i++){
            await input.press('Enter');
            await unchanged();
            assert.equal(await input.inputValue(),source);
        }
        await input.press('Escape');
    }
    // A row may legitimately be named pop. Only an undo command changes
    // meaning between keypads, not an argument referring to that row.
    await local.click();
    await run('d mp imp pop','name . result');
    assert.equal((await sheet()).rows[2][0],'B');
    await find('#classic-forward-tools [data-command=pop]').click();
    await unchanged();
    await normal.click();
    await run('d mp imp pop','name . result','pop');
    await unchanged();
    await run('clear','d a1 C D','name 0 result');
    assert.deepEqual((await sheet()).rowNames,[[0,'result']]);
    await page.close();
}

async function compactDesk(){
    const {page,find,input,toggle,sheet,ordinary}=await book(true);
    const resize=async(width,height)=>{
        await page.setViewportSize({width,height});
        if(!await page.locator('#engine').isVisible())await page.locator('#mobile-pane').click();
        await input.waitFor();
    };
    const checkSpace=async()=>{
        const frame=await page.locator('#engine').boundingBox();
        assert.ok(frame.y+frame.height<=page.viewportSize().height,'输入栏被挤出屏幕');
        const proof=await find('#panel-1 .proof-lane').boundingBox();
        assert.ok(proof.height>=40,'没有空间阅读推导');
        const tools=await find('.command-toolbar').boundingBox();
        assert.ok(proof.y+proof.height<=tools.y,'命令遮住了推导');
        assert.ok((await find('#classic-execute').boundingBox()).height>=22);
    };
    await resize(480,320);
    await ordinary();
    await checkSpace();
    await page.locator('#target .primary').click();
    await page.locator('#target .feedback').filter({hasText:'尚未找到'}).waitFor();
    const target=await page.locator('#target').boundingBox();
    const feedback=await page.locator('#target .feedback').boundingBox();
    assert.ok(feedback.y+feedback.height<=target.y+target.height+1,'验题反馈被截断');

    await toggle(true);
    await find('#classic-forward-tab').click();
    await find('#classic-forward-tools [data-command=name]').scrollIntoViewIfNeeded();
    await find('#classic-ordinary-tab').click();
    await find('#classic-forward-tab').click();
    assert.equal(await find('#classic-forward-tools').evaluate(el=>el.scrollTop),0);
    const draft='cond A\nd a1 A K\nd mp 2 1';
    await input.fill(draft.replace('2 1','1 2'));
    await find('#classic-execute').click();
    assert.match(await find('#assist-message').innerText(),/第 3 行/);
    assert.equal((await sheet()).rows.length,0);
    await input.fill(draft);
    for(const [width,height] of [[480,320],[640,360],[844,390],[375,560],[320,568],[1440,860]]){
        await resize(width,height);
        await find('#assist-check').click();
        await checkSpace();
        assert.ok(await find('.command-toolbar [role=tablist]').evaluate(el=>
            el.getAttribute('aria-orientation')===(getComputedStyle(el).flexDirection==='row'?'horizontal':'vertical')));
        const group=await find('#classic-forward-tools').boundingBox();
        for(const op of ['cond','var','pop']){
            const button=await find('[data-assist='+op+']').boundingBox();
            assert.ok(button.y>=group.y&&button.y+button.height<=group.y+group.height+1,op+' 被挤出命令区');
        }
        const conclusion=await find('#assist-rows .closed').last().boundingBox();
        const proof=await find('#panel-1 .proof-lane').boundingBox();
        assert.ok(conclusion.y>=proof.y&&conclusion.y+conclusion.height<=proof.y+proof.height+1);
    }
    await resize(375,560);
    const reference=find('#panel-1 .toggle-reference');
    await reference.click();
    assert.equal(await input.isVisible(),false);
    await reference.click();
    assert.equal(await input.inputValue(),draft);
    await find('#classic-execute').click();
    assert.equal((await sheet()).rows.length,1);
    await toggle(false);
    await ordinary();
    await checkSpace();
    await page.close();
}

try{
    await conflictingSwitch();
    await localUndo();
    await compactDesk();
    await survival();
    await creative();
    assert.deepEqual(errors,[]);
    console.log('可选推理命令、普通命令、行名、草稿及跨表引用检查通过。');
}finally{await browser.close();}

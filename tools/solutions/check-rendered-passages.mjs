// Exercise the reader's actual page (including lazy tables), not only the data.
// Pass --published to verify the public Pages site without intercepting requests.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const published=process.argv.includes('--published');
const base=published?'https://berylliumcopper.github.io/Deductrium-instructed/':'http://guide.test/';
const browser=await chromium.launch();
try{
    const context=await browser.newContext({viewport:{width:1320,height:940}});
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    if(!published)await context.route(base+'**',route=>{
        const file=new URL(route.request().url()).pathname.slice(1);
        const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[file.split('.').at(-1)];
        if(!mime)return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:mime});
    });
    await page.goto(base+'guide.html#q-505',{timeout:120000});
    await page.locator('#solution h1').waitFor({timeout:120000});
    const example=page.locator('.proof-part');
    assert.equal(await example.count(),1);
    assert.match(await example.locator('.table-why').innerText(),/vv\.filter/);
    assert.equal(await example.locator('[data-command="17"] .step-code').innerText(),'d vv.filter 16');
    await page.goto(base+'guide.html#q-1732',{timeout:120000});
    await page.locator('.return[href="index.html#q-1732"]').waitFor();
    const source=page.locator('.proof-part').first();
    assert.equal(await source.locator('li.record-step .step-code').textContent(),'m book344L1');
    const generated=page.locator('.proof-part').nth(1);
    await generated.locator('summary').first().click();
    assert.match(await generated.locator('li.record-step .step-code').textContent(),/^mcpt .* bookCut$/);
    const proof=page.locator('.proof-part').last();
    await proof.locator('summary').first().click();
    await proof.locator('.passage').first().waitFor();
    assert.equal(await proof.locator('.passage').count(),4);
    assert.equal(await proof.locator('[data-command="9"] .step-code').innerText(),'d vc.Emp 5 8');
    console.log('有界筛选保留首次证明，无序对直接使用 vv.filter。');

    // Use the actual navigation and native toggle events. Wait for all lazy
    // lists to mount before comparing row ordinals and visible explanations.
    const count=await page.evaluate(async()=>{
        const {loadGuide}=await import('./solutions/catalog.mjs');
        const guide=await loadGuide();
        const article=document.querySelector('#solution');
        const hashes=[...document.querySelectorAll('#index a')].map(a=>a.hash);
        const open=items=>Promise.all([...items].filter(d=>!d.open).map(d=>new Promise(resolve=>{
            d.addEventListener('toggle',resolve,{once:true});
            d.open=true;
        })));
        const visible=e=>e?.textContent.trim()&&e.checkVisibility({visibilityProperty:true,opacityProperty:true});
        let tables=0,long=0,steps=0,folded=0;
        for(const hash of hashes){
            if(location.hash!==hash)await new Promise(resolve=>{
                window.addEventListener('hashchange',resolve,{once:true});
                location.hash=hash;
            });
            if(document.querySelector('.return').hash!==hash)throw Error('跳转错误 '+hash);
            await open(article.querySelectorAll('.proof-tables,.proof-part'));
            const boxes=[...article.querySelectorAll('.proof-part')];
            const record=guide.records[Number(hash.slice(3))];
            const expected=record.sections||[record,...record.alsoProved||[]].flatMap(p=>p.partialSections||[]);
            if(boxes.length!==expected.length)throw Error('推导表不完整 '+hash);
            for(const [i,box] of boxes.entries()){
                const id=hash+' 表 '+(i+1);
                if(/第 \d+ 至 \d+ 条命令/.test(box.textContent))throw Error('仍按固定行数分页 '+id);
                const parts=box.querySelectorAll('.passage');
                if(!parts.length&&!visible(box.querySelector('.table-why')))throw Error('没有表说明 '+id);
                for(const part of parts){
                    if(!visible(part.querySelector('.row-range'))||!visible(part.querySelector('.passage-why')))
                        throw Error('展开命令前看不到分段说明 '+id);
                }
            }
            await open(article.querySelectorAll('details.command-page'));
            for(const [i,box] of boxes.entries()){
                const id=hash+' 表 '+(i+1);
                const rows=[...box.querySelectorAll('li[data-command]')];
                if(!rows.length||rows.length!==expected[i].commands.length||rows.some((row,j)=>
                    +row.dataset.command!==j||row.querySelector('.step-code')?.textContent!==expected[i].commands[j]))
                    throw Error('命令缺失或顺序错误 '+id);
                const groups=[...box.querySelectorAll('.passage')];
                if(groups.length&&groups.flatMap(g=>[...g.querySelectorAll('li')]).length!==rows.length)
                    throw Error('有命令不属于任何段落 '+id);
                if(rows.length>20&&groups.length<2)throw Error('长表没有分段 '+id);
                for(const group of groups){
                    const n=group.querySelectorAll('li').length;
                    if(!n||n>20)throw Error('分段与命令不对应 '+id);
                }
                tables++;steps+=rows.length;
                if(rows.length>20)long++;
                if(rows.length>50)folded++;
            }
        }
        return {questions:hashes.length,tables,long,folded,steps};
    });
    console.log('逐页展开核对',count);
    assert.equal(count.questions,594);
    assert(count.tables>0&&count.steps>count.tables&&count.folded>0&&count.long>=count.folded);

    // Fresh, isolated browser storage. Only the synthetic local record is
    // switched to creative mode, to exercise the paid walkthrough in full.
    const seed=await context.newPage();
    await seed.goto(base+'index.html',{timeout:120000});
    await seed.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
    await seed.close();
    await page.evaluate(async()=>{
        const {loadBook,storeBook}=await import('./app/storage.mjs');
        const state=await loadBook();
        const {sections}=await import('./content/logic/fs.mjs');
        state.book.opened=sections.map(s=>s.id);
        state.engine.current.mode='creative';
        delete state.engine.current.fs;
        await storeBook(state);
    });
    await page.goto(base+'index.html?demo#q-505',{timeout:120000});
    await page.locator('#guide-link[href="guide.html#q-505"]').waitFor({state:'attached'});
    await page.locator('#target').getByRole('button',{name:'分步提示',exact:true}).click();
    const demo=page.locator('#hint-pane details.step').filter({hasText:'逐步推演这道题'});
    await demo.locator('summary').first().click({timeout:120000});
    const select=demo.locator('select');
    await select.selectOption('1');
    assert.match(await select.locator('option:checked').innerText(),/无序对/);
    const next=demo.getByRole('button',{name:/看第一步|下一步/});
    for(let j=0;j<=17;j++)await next.click();
    assert.match(await demo.locator('.detail').innerText(),/vv\.filter/);
    assert.equal(await demo.locator('pre.example').innerText(),'d vv.filter 16');
    assert.deepEqual(errors,[]);
    console.log('教材第 2 表、攻略第 1 表的 p17 都直接使用筛选规则。');
    await page.goto(base+'index.html?demo=numbers#q-2855',{timeout:120000});
    await page.locator('#guide-link[href="guide.html#q-2855"]').waitFor({state:'attached'});
    await page.locator('#target').getByRole('button',{name:'分步提示',exact:true}).click();
    await demo.locator('summary').first().click({timeout:120000});
    const choice=select.locator('option').filter({hasText:/^\d+\. 把正间距换成下标$/});
    await select.selectOption(await choice.getAttribute('value'));
    for(let j=0;j<=2;j++)await next.click();
    assert.match(await demo.innerText(),/已证引理 · 给定正误差，找出足够小的步长.*bQarchForAllX/);
    assert.match(await demo.locator('pre.example').innerText(),/^hyp /);
    for(let j=3;j<=6;j++)await next.click();
    assert.match(await demo.innerText(),/本表的局部条件/);
    assert.deepEqual(errors,[]);
    console.log('教材单题示范按自己的表号标明引理与局部条件。');
    if(published){
        for(const file of ['app/guide.mjs','app/app.mjs','solutions/passages/sets.mjs','solutions/passages/hint-index.mjs',
            'solutions/number-notes.mjs','solutions/number-outline.mjs','solutions/continuous-type.mjs']){
            const reply=await page.request.get(base+file);
            assert.equal(reply.status(),200);
            assert((await reply.text()).replaceAll('\r\n','\n')===(await readFile(new URL(file,root),'utf8')).replaceAll('\r\n','\n'),'线上文件与本地不一致 '+file);
        }
    }
}finally{await browser.close()}

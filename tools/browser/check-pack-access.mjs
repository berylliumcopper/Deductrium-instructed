import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {guide} from '../fixtures/continuous-guide.mjs';
import {theoremPacks} from '../../guided/course/pack-access.mjs';
import {sections,lessonFor} from '../../guided/content/logic/fs.mjs';
import {sections as types,lessonFor as lessonType} from '../../guided/content/types/tt.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('data/catalog.json',root)));
const library=buildLibrary(catalog,[...sections,...types],lessonFor,lessonType);
const published=process.argv.includes('--published');
const base=published?'https://berylliumcopper.github.io/Deductrium-instructed/':'http://book.test/';
const browser=await chromium.launch();
try{
    const context=await browser.newContext({viewport:{width:1440,height:900}});
    if(!published)await context.route(base+'**',route=>{
        const file=new URL(route.request().url()).pathname.slice(1);
        const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[file.split('.').at(-1)];
        if(!mime)return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:mime});
    });
    const errors=[];
    context.on('weberror',e=>errors.push(e.error().message));
    const seed=await context.newPage();
    await seed.goto(base+'index.html',{timeout:120000});
    const ready=page=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
    await ready(seed);
    const empty=await seed.evaluate(async()=> (await import('./app/storage.mjs')).loadBook());
    await seed.close();
    // Give each case an isolated snapshot. No pre-existing user data is read.
    const editor=await context.newPage();
    await editor.goto(base+'guide.html',{waitUntil:'domcontentloaded',timeout:120000});
    // The search box is in the HTML. Its index is built after loadGuide resolves.
    await editor.locator('#solution h1').waitFor({timeout:120000});
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    async function start(q,passed,amount){
        await page.goto('about:blank');
        const state=structuredClone(empty);
        Object.assign(state.book,{section:q.section,question:q.id,layer:'fs',opened:[q.section],preview:true});
        state.engine.current.global[1]=amount;
        if(passed)state.engine.current.global[0].push(q.id);
        await editor.evaluate(async state=>{
            const s=await import('./app/storage.mjs');
            await s.loadBook();await s.storeBook(state);
        },state);
        await page.goto(base+'index.html',{timeout:120000});
        await ready(page);
    }
    const close=id=>page.locator('#'+id+' .close').click();
    const card=page.locator('#pack-content .pack-card');
    for(const pack of theoremPacks){
        const q=[...library.byId.values()].find(q=>q.sourceLine===pack.line);
        const homeLine=({'.prop':208,'.1st':385})[pack.id]??pack.line;
        const home=[...library.byId.values()].find(q=>q.sourceLine===homeLine);
        const offer=page.locator('#page .pack-offer[data-pack="'+pack.id+'"]');
        const open=()=>offer.locator('.pack-name').click();
        await editor.locator('#find').fill(pack.title,{timeout:120000});
        const origin=guide.route.steps.find(s=>s.grants.includes(pack.id)||s.purchases.some(g=>g.grants.includes(pack.id)));
        const entry=editor.locator('#index a');
        assert.equal(await entry.count(),1,'搜索定理包只定位到攻略中首次取得的地方');
        assert.equal(await entry.getAttribute('href'),'#q-'+origin.sourceLine);
        await entry.click({timeout:120000});
        await editor.locator('#solution h1').filter({hasText:origin.question.title}).waitFor();
        assert.equal(await editor.locator('.route-events').getByText(pack.title,{exact:true}).count(),1);
        await start(home,false,5000);
        const anchor=await offer.evaluate(el=>el.previousElementSibling.dataset.questionId);
        const first=library.byId.get(anchor);
        assert(first&&[...pack.lines,...pack.shortcut?.near||[]].includes(first.sourceLine),'包卡应跟在本节首个关联题之后');
        assert.equal(await offer.locator('.condition-label').textContent(),'解锁条件');
        const summary=await offer.locator('.unlock-items').textContent();
        assert(summary.includes(pack.rules.length+' 条'+(pack.id==='.zfc'?'简写':'定理')));
        assert(await offer.locator('.pack-source, .proof-link').filter({hasText:q.title}).count());
        assert.equal(await offer.locator('.pack-status').innerText(),pack.id==='.prop'?'可购买':'未解锁');
        if(pack.route){
            const exercises=offer.locator('.gate-exercises');
            assert.equal(await exercises.locator('.proof-choices').count(),pack.id==='.1st'?5:6);
            assert.equal(await exercises.locator('.proof-path').count(),pack.id==='.1st'?2:0);
            for(const line of pack.lines){
                const source=[...library.byId.values()].find(item=>item.sourceLine===line);
                assert(await exercises.locator('button.proof-link span:first-child').filter({hasText:source.title}).count(),source.title);
            }
        }
        assert((await offer.locator('.condition-body').textContent()).includes(pack.id==='.prop'?'101 µg':'5 mg'));
        await open();
        assert((await card.locator('.condition-body').innerText()).includes(q.title));
        assert(!(await card.innerText()).includes(pack.questionAlias));
        if(pack.fee)assert(await card.locator('button.primary').isDisabled());
        await close('pack-sheet');
        await page.locator('#search').click();
        await page.locator('[data-search=questions]').click();
        await page.locator('#search').fill(pack.questionAlias);
        const found=page.locator('#question-results .question-row[data-question-id="'+q.id+'"]');
        assert.equal(await found.locator('.qname').innerText(),q.title);
        await page.locator('#search').fill(pack.rules[0]);
        assert.equal(await found.locator('.qname').innerText(),q.title);
        await page.locator('[data-search=tools]').click();
        await page.locator('#search').fill(q.title);
        const reference=page.locator('#tool-results [data-card="'+pack.id+'"]');
        assert((await reference.locator('.pack-condition').textContent()).includes(q.title));
        await page.locator('[data-search=routes]').click();
        await page.locator('#search').fill(pack.questionAlias);
        const route=page.locator('#unlock-routes summary').filter({hasText:pack.title}).first();
        await route.click();
        assert((await route.locator('..').locator('.condition-body').innerText()).includes(q.title));
        await close('search-dialog');
        if(pack.lines.length>1){
            const alt=[...library.byId.values()].find(q=>q.sourceLine===pack.lines[1]);
            await start(home,false,5000);await open();
            assert((await card.textContent()).includes(alt.title));
            await close('pack-sheet');
        }
        if(!pack.fee){
            await start(q,true,0);
            assert.equal(await offer.count(),0,'其他参与解锁的小节保留题面入口，不再插入相同的包卡');
            await page.locator('#target .pack-name').filter({hasText:pack.title}).click();
            assert.equal(await card.getByRole('button',{name:'从已通过的练习取得'}).count(),0,'只过一题不可领整包');
            assert(await card.locator('button.primary').isDisabled());
            await close('pack-sheet');
            continue;
        }

        await start(q,true,4000);
        assert.match(await offer.innerText(),/还差 1 mg/);
        await open();
        assert(await card.locator('button.primary').isDisabled());
        await close('pack-sheet');
        await page.locator('.practice-head button[aria-pressed]').click();
        assert(await offer.isVisible());
        await offer.locator('.pack-source').filter({hasText:q.title}).first().click();
        await page.locator('#page .question-row.selected').waitFor();
        assert.equal(await page.locator('#page .question-row.selected .qname').innerText(),q.title);

        await start(q,true,5000);
        assert.equal(await offer.locator('.pack-status').innerText(),'可购买');
        assert.equal(await page.locator('#target .pack-name').filter({hasText:pack.title}).count(),1);
        await page.locator('#target .target-heading').click();
        assert.equal(await page.locator('#full-statement .pack-name').filter({hasText:pack.title}).count(),1);
        await close('statement-sheet');
        await page.setViewportSize({width:380,height:760});
        if(!await offer.isVisible())await page.locator('#mobile-pane').click();
        assert(await offer.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1));
        await page.setViewportSize({width:1440,height:900});
        await open();
        assert.match(await page.locator('#wallet').textContent(),/5 mg/);
        await card.getByRole('button',{name:'支付 5 mg 开通'}).click();
        await page.locator('#pack-content .earned-pack').waitFor();
        assert.equal(await card.locator('button.primary').count(),0);
        await close('pack-sheet');
        await ready(page);
        assert.equal(await offer.locator('.pack-status').innerText(),'已解锁');
        const state=await page.evaluate(async()=> (await import('./app/storage.mjs')).loadBook());
        const [entries,balance,spent]=state.engine.current.global;
        assert.equal(balance,0);assert.equal(spent,5000);
        assert.equal(entries.filter(x=>x===pack.id).length,1);
        await page.reload({timeout:120000});await ready(page);
        await open();
        assert.equal(await card.locator('button.primary').count(),0);
        await close('pack-sheet');
    }
    assert.deepEqual(errors,[]);
    console.log('四个包的书页位置、前置题题名和旧称搜索通过。两个付费包已核对未通过、差额、筛选、窄屏、实际支付及重载。');
}finally{await browser.close()}

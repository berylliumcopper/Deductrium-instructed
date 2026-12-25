import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {answers} from '../../guided/optional/answers.mjs';
import {electives} from '../../guided/optional/model.mjs';
import {readingOrder} from '../../guided/optional/reading-order.mjs';
import {guide} from '../fixtures/continuous-guide.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const base = new URL('../../guided/',import.meta.url);
const questions = process.argv.includes('--courses') ? electives.filter(q => q.option === 'courses') : electives;
for (const a of Object.values(answers)) for (const {sourceLine, blocks} of a.prior) {
    const rows = guide.records[sourceLine].sections.flatMap(s => s.commands);
    for (const row of blocks.flat()) assert(rows.includes(row), sourceLine+' '+row);
}
const browser = await chromium.launch();
try {
    const page = await browser.newPage({viewport:{width:380,height:780}});
    const errors = [], loaded = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.route('http://electives.test/**', route => {
        const path = new URL(route.request().url()).pathname.slice(1);
        if (/answers|trials/.test(path)) loaded.push(path);
        const contentType = path.endsWith('html') ? 'text/html' : path.endsWith('css') ? 'text/css' : 'text/javascript';
        return route.fulfill({path:fileURLToPath(new URL(path,base)), contentType:contentType+';charset=utf-8'});
    });
    await page.goto('http://electives.test/optional-guide.html?creative#opt.pell');
    await page.waitForSelector('article h1');
    assert.deepEqual(loaded, []);
    assert.equal(await page.locator('#index a').count(), electives.length);
    assert.deepEqual(await page.locator('#index a').evaluateAll(a=>a.map(el=>el.hash.slice(1))),readingOrder.map(q=>q.id));
    await page.locator('#chapter').selectOption('numbers');
    assert.deepEqual(await page.locator('#index a').evaluateAll(a=>a.map(el=>el.hash)),['#opt.test.z','#opt.test.q']);
    await page.locator('#chapter').selectOption('game-theory');
    assert.equal(await page.locator('#index a').count(),33);
    await page.locator('#chapter').selectOption('');
    await page.locator('#solution .navlinks a').click();
    await page.locator('#index a[href="#opt.gap"][aria-current=true]').waitFor();
    await page.locator('#solution .navlinks a').first().click();
    await page.locator('#index a[href="#opt.pell"][aria-current=true]').waitFor();
    await page.evaluate(()=>location.hash='opt.rb.chainBack');
    const selected=page.locator('#index a[href="#opt.rb.chainBack"][aria-current=true]');
    await selected.waitFor();
    assert(await selected.evaluate(a=>{
        const bounds=a.closest('nav').getBoundingClientRect(),r=a.getBoundingClientRect();
        return r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1&&a.closest('details').open;
    }),'the current exercise must be visible when entering by a deep link');
    assert.deepEqual(loaded,[],'directory and cross-chapter navigation must not load solutions');
    for (const q of questions) {
        if (q.id === 'opt.game.sym') await page.setViewportSize({width:1240,height:800});
        const entry=page.locator('#index [href="#'+q.id+'"]');
        if(!(await entry.isVisible()))await entry.locator('..').locator('summary').click();
        await entry.click();
        await page.waitForFunction(title => document.querySelector('article h1')?.textContent === title, q.title);
        assert.equal(await page.locator('.return').getAttribute('href'),'index.html?creative#'+q.id);
        const entries=page.locator('article .lesson-notation [data-symbol]');
        const direct=new Map((q.setup??[]).map(row=>[row.split(' := ')[0],row]));
        const required=new Set(q.target.match(/[A-Za-z_][A-Za-z0-9_']*/g).filter(k=>direct.has(k)));
        const observed=await entries.evaluateAll(items=>items.map(el=>[
            el.dataset.symbol,el.innerText,el.querySelector('details pre').textContent,
            !!(el.compareDocumentPosition(document.querySelector('article .target'))&Node.DOCUMENT_POSITION_FOLLOWING)
        ]));
        for(const name of required)assert(observed.some(([key])=>key===name),q.id+' missing '+name);
        for(const [name,text,row,precedes] of observed){
            assert(precedes&&text.length>name.length+16&&!text.includes('undefined'),q.id+' '+name);
            assert.equal(row.split('\n').at(-1),direct.get(name),name);
        }
        const symbols=observed.map(([name])=>name);
        if(symbols.includes('lastB')||symbols.includes('firstB'))assert(symbols.includes('firstB')&&symbols.includes('lastB'),q.id);
        if(symbols.includes('hold'))assert(symbols.includes('lead'),q.id);
        if(symbols.includes('runD'))assert(symbols.includes('probeD')&&symbols.includes('pulseD')&&symbols.includes('quietD'),q.id);
        const help=page.locator('article .lesson-helpers');
        if(q.id==='opt.probe'||q.id.startsWith('opt.game.')||symbols.includes('Tree')){
            assert.equal(await help.count(),1,q.id);
            assert.equal(await help.evaluate(el=>el.open),false);
            await help.locator('summary').click();
            assert(await help.locator('p').first().isVisible(),q.id);
            assert(!/undefined/.test(await help.innerText()),q.id);
        }
        const target=await page.locator('article .target').innerText();
        assert.equal(target,q.targetLines?.join('\n')??q.target);
        assert.equal(target.replaceAll('\n',' '),q.target);
        if(q.targetLines){
            await page.getByRole('button',{name:'复制单行目标'}).click();
            await page.waitForFunction(()=>document.querySelector('article .copy-result')?.textContent);
            assert.equal(await page.evaluate(()=>getSelection().toString()),q.target);
        }
        if(q.id==='opt.stairs'){
            const demo=page.locator('article figure.stair-example');
            await demo.locator('select').selectOption('6');
            assert.match(await demo.locator('output').textContent(),/= 13 种走法/);
        }
        await page.getByRole('button',{name:'查看本题完整解法'}).click();
        await page.locator('article section h2').first().waitFor({timeout:4000});
        const content = await page.locator('article > section').innerText();
        if(q.id==='opt.stairs')assert.equal(await page.locator('.stair-example select').inputValue(),'6');
        if (['opt.rb.lower','opt.rb.upper','opt.rb.gain'].includes(q.id)) {
            const diagram=page.locator('.red-blue-board');
            const [mode,other]=q.id==='opt.rb.gain'?['gain','gainBack']:q.id==='opt.rb.upper'?['back','forward']:['forward','back'];
            assert.equal(await diagram.locator('[data-mode="'+mode+'"]').getAttribute('aria-pressed'),'true');
            await diagram.locator('[data-mode="'+other+'"]').click();
            assert.equal(await diagram.locator('[data-mode="'+other+'"]').getAttribute('aria-pressed'),'true');
        }
        assert(content.includes('证明思路'),q.id);
        await page.evaluate(() => { for (const detail of document.querySelectorAll('article details')) detail.open = true; });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),q.id+' overflow');
        const lines = await page.locator('article section pre').allTextContents();
        const a = answers[q.id] || (await import('../../guided/optional/trials.mjs')).trials[q.id];
        assert(a.text && a.steps.length === a.blocks.length, q.id);
        for (const block of a.blocks) assert(lines.includes(block.join('\n')),q.id);
    }
    await page.evaluate(()=>location.hash='opt.rb.half');
    const borrowed=page.locator('article section details').filter({hasText:'这份解法沿用的选修笔记'});
    await borrowed.locator('summary').click();
    const origin=borrowed.locator('a[href="#opt.rb.trans"]');
    await origin.click();
    await page.locator('#citation-back').click();
    await page.locator('article section details[open] a[href="#opt.rb.trans"]:focus').waitFor();
    assert.equal(await page.locator('#citation-bar').isVisible(),false);
    assert(await origin.evaluate(a=>a.getBoundingClientRect().top>=0&&a.getBoundingClientRect().bottom<=innerHeight));
    assert.deepEqual(errors,[]);
    console.log('Guide OK:',questions.length,'answers opened only on request, no overflow, original notes match');
} finally {
    await browser.close();
}

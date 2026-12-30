import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {answers} from '../../guided/optional/answers.mjs';
import {trials} from '../../guided/optional/trials.mjs';
import {electives} from '../../guided/optional/model.mjs';
import {additions,readingOrder} from '../../guided/optional/reading-order.mjs';
import {gameQuestions} from '../../guided/optional/game-chapter.mjs';
import {symmetrySections} from '../../guided/optional/symmetry-chapter.mjs';
import {guide} from '../fixtures/continuous-guide.mjs';
import {toggleExtras} from './settings-ui.mjs';
import {traces} from '../../guided/optional/tactic-traces.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const base = new URL('../../guided/',import.meta.url);
const questions = process.argv.includes('--courses') ? electives.filter(q => q.option === 'courses') : electives;
for (const a of Object.values(answers)) for (const {sourceLine, blocks} of a.prior) {
    const rows = guide.records[sourceLine].sections.flatMap(s => s.commands);
    for (const row of blocks.flat()) assert(rows.includes(row), sourceLine+' '+row);
}
const url='http://electives.test/';
const main=guide.order.map(line=>'q-'+line);
const optional=readingOrder.map(q=>q.id);
const games=gameQuestions.map(q=>q.id);
const symmetry=symmetrySections.flatMap(s=>s.questions.map(q=>q.id));
const index=p=>p.locator('#index a').evaluateAll(links=>links.map(a=>a.hash.slice(1)));
const selected=(p,id)=>p.locator('#index a[href="#'+id+'"][aria-current=true]');
async function checkAlternateEntrances(page){
    // The chapter can already be open via a tool or a different exercise.
    // Keep actual proof dependencies separate from those alternatives.
    const cases=[
        ['opt.pell',[[707]],[739,743,745]],
        ['opt.probe',[[1072,1075]],[]],
        ['opt.circle',[[1154],[1134]],[]]
    ];
    const hashes=links=>links.evaluateAll(nodes=>nodes.map(a=>a.hash));
    for(const [id,paths,required] of cases){
        await page.evaluate(id=>location.hash=id,id);
        await selected(page,id).waitFor();
        const section=page.locator('#solution .course-gates');
        const rows=section.locator('.requirements > li');
        assert.equal(await rows.count(),paths.length,id);
        if(paths.length>1)assert.match(await section.textContent(),/同时满足/);
        for(const [i,lines] of paths.entries()){
            const row=rows.nth(i);
            assert.deepEqual(await hashes(row.locator('a:not(.tool-source)')),lines.map(n=>'#q-'+n),id);
            assert.match(await row.textContent(),/或已取得/);
            const link=await row.locator('.tool-source').getAttribute('href');
            assert.match(link,/^#q-\d+\/access\/\d+$/);
            assert((await hashes(section.locator('p .tool-source'))).includes(link),id+' still lists the proof tool');
        }
        const direct=section.locator('p').filter({hasText:/^前置练习/});
        assert.deepEqual(await hashes(direct.locator('a')),required.map(n=>'#q-'+n),id);
    }
}
async function checkDisabled(p){
    await p.locator('#solution').filter({hasText:'选修'}).waitFor();
    await p.locator('#coverage option[value="optional"]').waitFor({state:'detached'});
    assert.deepEqual(await index(p),main);
    assert.equal(await p.locator('#chapter option[value="game-theory"],#chapter option[value="symmetry"],#coverage option[value="optional"]').count(),0);
    assert.equal(await p.locator('#solution .notebook,#solution .step-code,#solution .proof-part,#solution .target,a[href^="#opt."]').count(),0);
    assert.equal(await p.locator('#citation-bar').isVisible(),false);
    await p.locator('#find').fill(readingOrder[0].title);
    assert.deepEqual(await index(p),[]);
    await p.locator('#find').fill('');
}
function checkOrder(ids){
    assert.deepEqual(ids.filter(id=>id.startsWith('q-')),main);
    assert.deepEqual(ids.filter(id=>id.startsWith('opt.')),optional);
    const end=guide.stepByLine.size+optional.length;
    assert.deepEqual(ids.slice(end-symmetry.length-games.length,end),[...symmetry,...games],'chapters 10 and 11 belong before the appendices');
    for(const unit of additions){
        const first=ids.indexOf('q-'+unit.after)+1;
        assert.deepEqual(ids.slice(first,first+unit.questions.length),unit.questions.map(q=>q.id),unit.title);
    }
    for(const q of readingOrder){
        const a=answers[q.id]||trials[q.id];
        for(const from of [q.anchor,...q.requires,...(a.uses||[]),...(a.prior||[]).map(p=>p.sourceLine)]){
            const id=typeof from==='number'?'q-'+from:from;
            if(!/^(q-|opt\.)/.test(id))continue;
            assert(ids.includes(id)&&ids.indexOf(id)<ids.indexOf(q.id),q.id+' needs '+id);
        }
    }
}
async function openProof(article){
    return article.evaluate(async el=>{
        const open=selector=>Promise.all([...el.querySelectorAll(selector)].filter(d=>!d.open).map(d=>new Promise(resolve=>{
            d.addEventListener('toggle',resolve,{once:true});
            d.open=true;
        })));
        await open('details.proof-tables,details.proof-part,details.setup-notes,details.proof-extra,.lesson-notation details');
        await open('details.command-page');
        return [...el.querySelectorAll('.proof-part')].map(part=>[...part.querySelectorAll('li[data-command]')].map((row,i)=>{
            if(+row.dataset.command!==i||!row.querySelector('button.copy'))throw Error('missing command '+i);
            return row.querySelector('pre.step-code').textContent;
        }));
    });
}
async function visitSource(page,id,source,name){
    await page.evaluate(id=>location.hash=id,id);
    await selected(page,id).waitFor();
    const origin=page.locator('.notebook .reference-origin[href="#'+source+'/def/'+name+'"]');
    await origin.evaluate(a=>{for(let e=a;e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true});
    await origin.click();
    await selected(page,source).waitFor();
    const definition=await page.locator('.cited-definition .step-code').textContent();
    assert.equal(definition.split(' := ')[0],name);
    assert(await page.locator('.cited-definition').isVisible(),name+' must be visible when linked');
    await page.locator('#citation-back').click();
    await selected(page,id).waitFor();
    assert(await origin.evaluate(a=>document.activeElement===a));
    assert.equal(await page.locator('#citation-bar').isVisible(),false);
    assert(await origin.evaluate(a=>a.getBoundingClientRect().top>=0&&a.getBoundingClientRect().bottom<=innerHeight));
    return origin;
}
const browser = await chromium.launch();
try {
    const context = await browser.newContext({viewport:{width:380,height:780}});
    const errors = [], loaded = [];
    context.on('page',p=>p.on('pageerror',e=>errors.push(e.stack)));
    await context.route(url+'**', route => {
        const path = new URL(route.request().url()).pathname.slice(1);
        const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[path.split('.').at(-1)];
        if(!mime)return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(path,base)), contentType:mime});
    });
    const page=await context.newPage();
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('request',r=>{if(/\/optional\/(answers|trials|guide-results|tactic[^/]*)\.mjs/.test(r.url()))loaded.push(r.url())});
    const old=url+'optional-guide.html?creative#opt.pell';
    await page.goto(old);
    await checkDisabled(page);
    assert.equal(page.url(),url+'guide.html?creative#opt.pell');
    assert.deepEqual(loaded, []);
    const book=await context.newPage();
    await book.setViewportSize({width:1280,height:880});
    await book.goto(url+'index.html?creative');
    await toggleExtras(book,true);
    await selected(page,'opt.pell').waitFor();
    await page.goto(old);
    await selected(page,'opt.pell').waitFor();
    assert.equal(page.url(),url+'guide.html?creative#opt.pell');
    const survival=await context.newPage();
    await survival.goto(url+'guide.html#opt.pell');
    await checkDisabled(survival);
    const all=await index(page);
    checkOrder(all);
    await checkAlternateEntrances(page);
    for(const [id,previous,law] of [['unique','unit','右单位律'],['reverse','existence','左逆的唯一存在性']]){
        await page.evaluate(id=>location.hash='opt.symmetry.'+id,id);
        await selected(page,'opt.symmetry.'+id).waitFor();
        const gates=page.locator('#solution .course-gates');
        const note=gates.locator('p').filter({hasText:'购买后'});
        assert.match(await note.textContent(),new RegExp(law+'.*500.*未通过'));
        assert.equal(await note.locator('a').getAttribute('href'),'index.html?creative#opt.symmetry.'+previous);
    }
    await book.evaluate(()=>location.hash='opt.symmetry.unique');
    await book.waitForFunction(()=>document.querySelector('#guide-link').hash==='#opt.symmetry.unique'&&!document.body.hasAttribute('aria-busy'));
    const [fromBook]=await Promise.all([book.waitForEvent('popup'),book.locator('#guide-link').click()]);
    await book.locator('#open-index').click();
    await book.locator('#library-dialog').waitFor();
    const gates=fromBook.locator('#solution .course-gates');
    await gates.evaluate(node=>node.open=true);
    await gates.locator('a[href="index.html?creative#opt.symmetry.unit"]').click();
    await book.waitForFunction(()=>document.querySelector('#guide-link').hash==='#opt.symmetry.unit'&&!document.body.hasAttribute('aria-busy'));
    assert(await book.locator('#library-dialog').isHidden());
    await book.locator('#page .question-row.selected[data-question-id="opt.symmetry.unit"]').waitFor();
    await fromBook.close();
    await page.locator('[data-theme-select]').selectOption('dark');
    await book.locator('html[data-theme=dark]').waitFor();
    await page.locator('#coverage').selectOption('steps');
    assert.deepEqual((await index(page)).filter(id=>id.startsWith('opt.')),optional);
    await page.locator('#coverage').selectOption('tactics');
    const assisted=optional.filter(id=>traces[id]);
    assert.deepEqual((await index(page)).filter(id=>id.startsWith('opt.')),assisted);
    for(const id of assisted){
        await page.locator('#index a[href="#'+id+'"]').click();
        await selected(page,id).waitFor();
        await page.locator('.tactic-jump').click();
        const panel=page.locator('.tactic-recipe:visible');
        await panel.locator('.tactic-goal').waitFor();
        const result=await panel.evaluate(el=>{
            const states=[];
            for(const step of el.querySelectorAll('.tactic-step')){
                step.click();
                states.push([...el.querySelectorAll('.tactic-goal code,.tactic-pending code')].map(c=>c.textContent));
                if(document.documentElement.scrollWidth>innerWidth)throw Error('assistant overflow');
            }
            const input=el.closest('.proof-input'),direct=input.querySelector('.direct-proof');
            assertLayout();
            function assertLayout(){
                if(el.closest('[data-command]')||!direct.hidden||el.hidden)throw Error('mixed inputs');
                if(input.closest('.proof-part')!==[...document.querySelectorAll('article .proof-part')].at(-1))
                    throw Error('proof assistant must be in the final part');
            }
            input.querySelector('.tactic-direct').click();
            if(!el.hidden||direct.hidden||document.documentElement.scrollWidth>innerWidth)throw Error('direct input');
            input.querySelector('.tactic-jump').click();
            assertLayout();
            return {states,cell:direct.querySelector('.step-code').textContent,
                source:el.querySelector('.tactic-start .tactic-snippet code').textContent,
                fees:[...el.querySelectorAll('a.tactic-source')].map(a=>a.hash)};
        });
        const expected=traces[id],rows=answers[id].blocks.flat();
        assert.deepEqual(result.states,expected.trace.map(t=>t.goals),id);
        assert.equal(result.cell,rows.at(-1),id);
        assert.equal(result.cell,expected.cmd,id);
        assert.equal(result.source,electives.find(q=>q.id===id).target,id);
        for(const hash of result.fees)assert.match(hash,/^#q-\d+\/tactic$/);
    }
    await page.evaluate(()=>location.hash='opt.pell');
    await page.locator('#solution h1').filter({hasText:readingOrder[0].title}).waitFor();
    await page.locator('#coverage').selectOption('optional');
    assert.deepEqual(await index(page),optional);
    await page.locator('#chapter').selectOption('numbers');
    assert.deepEqual(await index(page),['opt.test.z','opt.test.q']);
    await page.locator('#chapter').selectOption('symmetry');
    assert.deepEqual(await index(page),symmetry);
    await page.locator('#find').fill('对称性和群论');
    assert.deepEqual(await index(page),symmetry);
    await page.locator('#find').fill('左逆和右逆一定相同吗？');
    assert.deepEqual(await index(page),['opt.symmetry.unique']);
    await page.locator('#find').fill('');
    await page.locator('#chapter').selectOption('game-theory');
    assert.deepEqual(await index(page),games);
    await page.locator('#find').fill(gameQuestions.at(-1).title);
    assert.deepEqual(await index(page),[games.at(-1)]);
    await page.locator('#find').fill('');
    await page.locator('#chapter').selectOption('');
    await page.locator('#coverage').selectOption('');
    const position=all.indexOf('opt.pell'),previous=all[position-1];
    assert(previous.startsWith('q-'));
    const nav=page.locator('#solution .navlinks a');
    assert.deepEqual(await nav.evaluateAll(links=>links.map(a=>a.hash.slice(1))),[previous,all[position+1]]);
    await nav.first().click();
    await selected(page,previous).waitFor();
    await nav.last().click();
    await selected(page,'opt.pell').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
    await page.evaluate(()=>location.hash='opt.rb.chainBack');
    const current=selected(page,'opt.rb.chainBack');
    await current.waitFor();
    assert(await current.evaluate(a=>{
        const bounds=a.closest('nav').getBoundingClientRect(),r=a.getBoundingClientRect();
        return r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1&&a.closest('details').open;
    }),'the current exercise must be visible when entering by a deep link');
    const article=page.locator('#solution');
    for (const q of questions) {
        if (q.id === 'opt.game.sym') await page.setViewportSize({width:1240,height:800});
        const entry=page.locator('#index [href="#'+q.id+'"]');
        if(!(await entry.isVisible()))await entry.locator('..').locator('summary').click();
        await entry.click();
        await page.waitForFunction(title => document.querySelector('article h1')?.textContent === title, q.title);
        assert.equal(await page.locator('.return').getAttribute('href'),'index.html?creative#'+q.id);
        const notation=article.locator('details.lesson-notation');
        if(await notation.count()){
            assert.equal(await notation.evaluate(el=>el.open),false,q.id);
            await notation.locator(':scope > summary').click();
        }
        const entries=page.locator('article .lesson-notation [data-symbol]');
        const direct=new Map((q.setup??[]).map(row=>[row.split(' := ')[0],row]));
        const required=new Set(q.target.match(/[A-Za-z_][A-Za-z0-9_']*/g).filter(k=>direct.has(k)));
        const observed=await entries.evaluateAll(items=>items.map(el=>[
            el.dataset.symbol,el.innerText,el.querySelector(':scope > details > pre').textContent,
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
        const target=await page.locator('article pre.target').first().innerText();
        assert.equal(target,q.targetLines?.join('\n')??q.target);
        assert.equal(target.replaceAll('\n',' '),q.target);
        if(q.targetLines){
            await page.getByRole('button',{name:'复制单行目标'}).click();
            await page.waitForFunction(()=>getSelection().toString().length>0);
            assert.equal(await page.evaluate(()=>getSelection().toString()),q.target);
            assert.equal(await page.locator('article pre.target').first().innerText(),target,'copy must preserve multiline layout');
        }
        if(q.id==='opt.stairs'){
            const demo=page.locator('article figure.stair-example');
            await demo.locator('select').selectOption('6');
            assert.match(await demo.locator('output').textContent(),/= 13 种走法/);
        }
        assert.equal(await page.getByRole('button',{name:'查看本题完整解法'}).count(),0);
        assert.equal(await article.locator('.notebook').count(),1);
        const place=await article.locator('p.location').innerText();
        assert.equal(place.includes('奖励'),!!q.reward,q.id);
        assert.equal(place.includes('第十章'),symmetry.includes(q.id),q.id);
        assert.equal(place.includes('第十一章'),games.includes(q.id),q.id);
        for(const name of ['思路','完整证明'])assert.equal(await article.getByRole('heading',{name,exact:true}).count(),1,q.id+' '+name);
        if (['opt.rb.lower','opt.rb.upper','opt.rb.gain'].includes(q.id)) {
            const diagram=page.locator('.red-blue-board');
            const [mode,other]=q.id==='opt.rb.gain'?['gain','gainBack']:q.id==='opt.rb.upper'?['back','forward']:['forward','back'];
            assert.equal(await diagram.locator('[data-mode="'+mode+'"]').getAttribute('aria-pressed'),'true');
            await diagram.locator('[data-mode="'+other+'"]').click();
            assert.equal(await diagram.locator('[data-mode="'+other+'"]').getAttribute('aria-pressed'),'true');
        }
        const lines=await openProof(article);
        const setup=await article.locator('.notebook .setup-notes pre.step-code').allTextContents();
        assert.deepEqual(setup,q.setup?.length?[q.setup.join('\n')]:[],q.id);
        if(q.id==='opt.stairs')assert.equal(await page.locator('.stair-example select').inputValue(),'6');
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),q.id+' overflow');
        const a=answers[q.id]||trials[q.id];
        assert(a.text && a.steps.length === a.blocks.length, q.id);
        assert.deepEqual(lines,a.blocks,q.id);
        const extra=await article.locator('.proof-extra').allTextContents();
        for(const panel of [a.alternative,a.demo,a.application].filter(Boolean)){
            const rows=panel.lines??panel.block??panel.rows;
            assert(extra.some(text=>text.includes(panel.title)&&text.includes(rows.join('\n'))),q.id+' '+panel.title);
        }
    }
    await page.evaluate(()=>location.hash='opt.fixed/tactic');
    await selected(page,'opt.fixed').waitFor();
    assert(await page.locator('.tactic-recipe').isVisible());
    assert(await page.locator('.direct-proof').isHidden());
    await visitSource(page,'opt.rb.chainBack','opt.rb.mirror','mirror');
    await visitSource(page,'opt.stairs','q-1678','Combin');
    const origin=await visitSource(page,'opt.rb.half','opt.rb.trans','holdTrans');
    // A live change must also clear a filtered directory and a deep citation.
    await page.locator('#chapter').selectOption('game-theory');
    await page.locator('#coverage').selectOption('optional');
    await origin.click();
    await selected(page,'opt.rb.trans').waitFor();
    await toggleExtras(book,false);
    await checkDisabled(page);
    await page.goBack();
    await checkDisabled(page);
    await page.reload();
    await checkDisabled(page);
    await book.goto(url+'index.html');
    await toggleExtras(book,true);
    await selected(survival,'opt.pell').waitFor();
    assert.deepEqual(await index(survival),all);
    assert.equal(await survival.locator('.return').getAttribute('href'),'index.html#opt.pell');
    await checkDisabled(page);
    // Also drop elective "used later" links on an open main-course solution.
    await survival.evaluate(()=>location.hash='q-1678');
    await selected(survival,'q-1678').waitFor();
    const nextUse=survival.locator('.keep-notes a[href="#opt.stairs"]');
    await nextUse.waitFor({state:'attached'});
    await toggleExtras(book,false);
    await nextUse.waitFor({state:'detached'});
    assert.deepEqual(await index(survival),main);
    assert.equal(await survival.locator('#solution a[href^="#opt."]').count(),0);
    assert.equal(await survival.locator('.return').getAttribute('href'),'index.html#q-1678');
    assert.deepEqual(errors,[]);
    console.log('Guide OK:',questions.length,'integrated solutions, original order, citations, live per-mode settings and redirects');
} finally {
    await browser.close();
}

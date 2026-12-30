// Replay the examples printed in the book at the first point where the
// continuous survival route grants each tool. No personal save is used.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {guide} from '../fixtures/continuous-guide.mjs';
import {toggleExtras} from '../optional/settings-ui.mjs';
import {reasoningAccess,reasoningRequirements} from '../../guided/course/reasoning.mjs';
import {reasoningNotes} from '../../guided/content/logic/reasoning-notes.mjs';
import {context} from '../fixtures/fs-fixtures.mjs';
import {compileAssist} from '../../guided/engine/assist-compile.js';
import {ASTParser} from '../../guided/engine/fs/astparser.js';

const names={line:37,key:'name',title:'给推理行命名',hypotheses:[]};
const samples={
    tautology:{line:153,key:'mcpt-row',title:'直接证明重言式',hypotheses:[],rows:{0:'(p>q)>((q>r)>(p>r))'}},
    rename:{line:403,key:'mcnt',title:'量词换名',hypotheses:[],rows:{1:'(Vu:(Ex:(x@u)))<>(Vu:(Ez:(z@u)))'}},
    cond:{line:219,key:'cond',title:'局部假设',hypotheses:[],rows:{0:'(p>q)>((q>r)>(p>r))'}},
    match:{line:326,key:'match',title:'匹配前提',hypotheses:['(Vx:((x@a)>(x@b)))','t@a'],rows:{2:'(t@a)>(t@b)',3:'t@b'}},
    msbt:{line:363,key:'msbt',title:'用等式改写指定位置',hypotheses:['a=b','f(a)=g(a)'],rows:{2:'f(a)=g(b)'}},
    reverse:{line:392,key:'msbt-back',title:'用等式反向改写',hypotheses:['a=b','f(a)=g(b)'],rows:{2:'b=a',3:'f(a)=g(a)'}},
    var:{line:437,key:'var',title:'任取变量',hypotheses:[],rows:{0:'(Vx:((x@a)>((x@b)>(x@a))))'}},
    iff:{line:678,key:'msbt-iff',title:'用互推式改写指定位置',hypotheses:['p<>q','r<>s','p>s'],rows:{5:'q>s',9:'q>r'}}
};
const cards=[names,...Object.values(samples)];
assert.deepEqual(cards.map(c=>c.key).sort(),reasoningNotes.map(c=>c.id).sort(),'Every optional command needs a reader test');
const cardSelector=cards.map(c=>'[data-card="'+c.key+'"]').join(',');
const titles=new RegExp(cards.map(c=>c.title).join('|'));
// The main route already owns many other rules. A reader coming from a
// different branch must also be able to run the printed example with
// just the listed receipts and the setup commands for that example.
function checkAlternateRoutes(){
    const parser=new ASTParser();
    for(const card of reasoningNotes.filter(c=>c.feature)){
        const routes=reasoningRequirements[card.feature].reduce((paths,group)=>
            paths.flatMap(path=>group.map(id=>[...path,id])),[[]]);
        for(const path of routes){
            const tools=[...new Set([...path,...(card.setup?['macro','hyp']:[])])];
            const gui=context(guide.stepByLine.get(card.line).question,tools,undefined,true);
            gui.optionalEnabled=true;
            for(const formula of card.setup?.split(' ').slice(1,-1)??[])gui.formalSystem.addHypothese(parser.parse(formula));
            const access=reasoningAccess(id=>tools.includes(id));
            const result=compileAssist(gui,card.example,access);
            for(const [i,goal] of Object.entries(samples[card.feature].rows)){
                assert.equal(parser.stringifyTight(result.trial.propositions[i].value),goal,card.id+' '+tools);
            }
        }
    }
}
function milestones(){
    const first=new Map(),receipts=[],passed=[];
    for(const step of guide.route.steps){
        for(const phase of ['before','after']){
            if(phase==='before')receipts.push(...step.purchases.flatMap(g=>g.grants));
            else{receipts.push(...step.grants);passed.push(step.question)}
            for(const [key,ok] of Object.entries(reasoningAccess(id=>receipts.includes(id)))){
                if(!ok||first.has(key))continue;
                const {line}=samples[key];
                assert.equal(step.sourceLine,key==='tautology'?674:line,'Unexpected first availability of '+key);
                assert.equal(phase,['match','tautology'].includes(key)?'before':'after');
                first.set(key,{step,passed:[...passed],receipts:[...receipts],
                    amount:phase==='after'?step.balanceAfter:step.balanceBeforeProof});
            }
        }
        if(first.size===Object.keys(samples).length)return first;
    }
    assert.fail('The continuous guide never reached every command');
}
const root=new URL('../../',import.meta.url);
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
const errors=[];
const ready=p=>p.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
async function book(creative){
    const p=await browser.newPage({viewport:{width:1460,height:860}});
    p.setDefaultTimeout(15000);
    p.on('pageerror',e=>errors.push(e.stack));
    await p.route('**/*',route=>{
        const {origin,pathname:path}=new URL(route.request().url());
        if(origin!=='http://localhost'||!path.startsWith('/guided/'))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(path.slice(1),root)),...(/\.m?js$/.test(path)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    await p.goto('http://localhost/guided/index.html'+(creative?'?creative':''));
    await ready(p);
    return p;
}
async function download(p){
    await p.locator('#open-save').click();
    const event=p.waitForEvent('download');
    await p.locator('#export-full').click();
    const save=JSON.parse(await readFile(await (await event).path(),'utf8'));
    await p.locator('#save-dialog .close').click();
    return save;
}
async function restore(p,seed,{passed,receipts,amount,step}){
    const save=structuredClone(seed);
    Object.assign(save.book,{section:step.question.section,question:step.question.id,layer:'fs',preview:true});
    save.book.historical.push(...passed.map(q=>q.id));
    save.engine.current.global[0].push(...passed.map(q=>q.hash),...receipts);
    save.engine.current.global[1]=amount;
    // Rebuild the rule shelf from the earned receipts. Keeping the blank
    // seed shelf would simulate a later deletion of all the new rules.
    delete save.engine.current.fs;
    await p.locator('#open-save').click();
    await p.locator('#import-text').evaluate((el,text)=>{el.closest('details').open=true;el.value=text},JSON.stringify(save));
    await p.locator('#import-paste').click();
    await p.locator('#import-preview button').click();
    await p.locator('#save-dialog').waitFor({state:'hidden'});
    await ready(p);
}
async function checkEntry(p,card,expectedStatus='已解锁'){
    const {key,title,line}=card;
    await p.locator('#search').fill(title);
    const result=p.locator('#search-overview [data-card="'+key+'"]');
    assert.match(await result.locator('summary').innerText(),/已解锁/);
    const searched=await result.locator('pre.example').allTextContents();
    await result.getByText('回到正文',{exact:false}).click();
    const note=p.locator('#page [data-reasoning="'+key+'"]');
    assert.equal(await note.locator('.pack-status').innerText(),expectedStatus);
    if(key!=='name')assert.match(await note.locator('.unlock-items').innerText(),/「局部推导」/);
    const row=note.locator('xpath='+(key==='match'?'following':'preceding')+'-sibling::*[@data-question-id][1]');
    assert.equal(await row.getAttribute('data-question-id'),guide.stepByLine.get(line).question.id);
    await note.locator('.pack-name').click();
    const opened=p.locator('#tool-results [data-card="'+key+'"][open]');
    assert.match(await opened.locator('.condition-body').innerText(),/无需另付费/);
    const instructions=await opened.innerText();
    if(['cond','mcpt-row','msbt-iff'].includes(key))assert(instructions.includes('$0')&&instructions.includes('普通命令'));
    if(key==='msbt-back')assert(instructions.includes('.=s'));
    if(key==='var')assert(instructions.includes('<a6'));
    const commands=await opened.locator('pre.example').allInnerTexts();
    assert.equal(commands.length,card.hypotheses.length?2:1);
    assert.match(instructions,/新建空表/);
    assert.match(instructions,/按 Enter/);
    if(card.hypotheses.length)assert.match(instructions,/「普通命令」/);
    if(key!=='name'&&commands.at(-1).includes('\n'))assert.match(instructions,/Shift\+Enter/);
    assert.deepEqual(commands,searched);
    await p.locator('[data-search=routes]').click();
    const route=p.locator('#unlock-routes details').filter({has:p.locator('summary',{hasText:title})});
    await route.getByRole('button',{name:'查看用例',exact:true}).click();
    assert.deepEqual(await opened.locator('pre.example').allInnerTexts(),commands);
    await p.locator('#search-dialog .close').click();
    return commands;
}
async function checkSurvival(){
    const p=await book(false);
    await toggleExtras(p,true);
    const seed=await download(p);
    const desk=p.frameLocator('#engine'),box=desk.locator('#action-input');
    const start={step:guide.stepByLine.get(37),passed:[],receipts:[],amount:0};
    await restore(p,seed,start);
    const [ordinary]=await checkEntry(p,names);
    await box.fill(ordinary);await box.press('Enter');
    const named=(await download(p)).engine.current;
    assert.equal(JSON.parse(named.fs)[6].at(-1)[0],'r>(p>(q>p))');
    assert.deepEqual(named.hsTable.classic.sheets[0].rowNames,[[0,'keep']]);
    for(const [key,when] of milestones()){
        await restore(p,seed,when);
        const card=samples[key],commands=await checkEntry(p,card,key==='msbt'?'正向已解锁':'已解锁');
        await desk.getByRole('button',{name:'新建推理表',exact:true}).click();
        const table=desk.locator('#prop-list'),numbers=table.locator('.idx[data-proof-row]');
        assert.equal(await table.innerText(),'');
        // Type only what a reader can copy out of the book. In particular,
        // the test does not supply hidden premises before the example.
        const submit=async text=>{
            await box.press('Enter');
            if(await box.inputValue())assert.fail(key+' '+text+' '+await desk.locator('#hint').innerText()+' '+await desk.locator('#assist-message').innerText());
        };
        if(card.hypotheses.length){
            await desk.locator('#classic-ordinary-tab').click();
            await box.pressSequentially(commands[0]);
            await submit(commands[0]);
            assert.equal(await numbers.count(),card.hypotheses.length);
        }
        if(!card.hypotheses.length)await desk.locator('#classic-forward-tab').click();
        if(key==='msbt'||key==='reverse'||key==='iff'){
            assert(await desk.locator('[data-assist="d msbt>"]').isVisible());
            assert.equal(await desk.locator('[data-assist="d msbt<"]').isVisible(),key!=='msbt');
        }
        const draft=commands.at(-1);
        for(const [i,line] of draft.split('\n').entries()){
            if(i)await box.press('Shift+Enter');
            await box.pressSequentially(line);
        }
        assert.equal(await box.inputValue(),draft);
        await desk.locator('#assist-check').click();
        assert.equal(await desk.locator('#assist-message').innerText(),'');
        assert.equal(await numbers.count(),card.hypotheses.length);
        if(key==='cond'){
            const refs=desk.locator('#assist-rows button:enabled');
            assert.deepEqual(await refs.allInnerTexts(),['1','2','3']);
            assert.match(await desk.locator('#assist-rows .closed').first().innerText(),/p→r/);
        }
        await submit(draft);
        const {fs,global}= (await download(p)).engine.current;
        assert.equal(global[1],when.amount);
        const rows=JSON.parse(fs)[6];
        if(key==='cond'){
            assert.equal(rows[0][1][0],'>>>Hscope1');
            assert.equal(JSON.parse(fs)[4].Hscope1[1],'局部推导 1*');
        }
        assert.deepEqual(rows.filter(row=>!row[1]).map(row=>row[0]),card.hypotheses);
        for(const [i,value] of Object.entries(card.rows))assert.equal(rows[i]?.[0],value,key+' p'+i);
        assert.equal(rows.length,Number(Object.keys(card.rows).at(-1))+1);
        console.log(card.title,when.step.question.title,rows.at(-1)[0]);
    }
    await p.close();
}
// A reader can take paid shortcuts in a different order. Start with only
// their prerequisites and follow the condition links in the book itself.
async function checkPurchases(){
    const p=await book(false);
    await toggleExtras(p,true);
    const seed=await download(p);
    const balance=100000;
    await restore(p,seed,{step:guide.stepByLine.get(219),passed:[],amount:balance,
        receipts:['macro','mct','hyp','iff','neg','a7','a8']});
    const desk=p.frameLocator('#engine');
    const actions=()=>desk.locator('[data-assist]:not([hidden])').evaluateAll(els=>els.map(e=>e.dataset.assist).sort());
    assert.deepEqual(await actions(),[]);
    const expected=[];
    for(const [key,tool,gate,adds,examples] of [
        ['cond','演绎元定理（mdt）',216,['cond','pop'],['cond']],
        ['match','一阶逻辑的量词与公理',297,[],[]],
        ['match','逆演绎元定理（midt）',308,['match','d msbt>'],['match','msbt']],
        ['var','条件概括元定理（mcvt）',424,['var'],['var']],
        ['msbt-iff','互推替换元定理（mifft）',694,[],[]],
        ['msbt-iff','命题逻辑定理包',null,['d msbt<'],['msbt-iff']]
    ]){
        await p.locator('#search').fill(key);
        await p.locator('[data-search=tools]').click();
        const detail=p.locator('#tool-results [data-card="'+key+'"]');
        assert.match(await detail.locator('summary').innerText(),/未解锁/);
        if(!await detail.evaluate(el=>el.open))await detail.locator('summary').click();
        await detail.getByRole('button',{name:tool,exact:true}).click();
        if(gate){
            const offer=p.locator('#unlock-routes [data-gate$="'+gate+'"]').last();
            if(!await offer.evaluate(el=>el.open))await offer.locator('summary').click();
            await offer.locator('button.primary').last().click();
        }else{
            await p.locator('#unlock-routes').getByRole('button',{name:/查看定理包与取得方式/}).click();
            await p.locator('#pack-sheet button.primary').last().click();
        }
        await ready(p);
        expected.push(...adds);
        assert.deepEqual(await actions(),expected.sort(),tool);
        if(gate){
            for(const id of examples)await p.locator('#tool-results [data-card="'+id+'"]').waitFor();
            if(key==='cond'){
                // The original purchase unlocks mdt and introduces cond in the
                // same dialog. Disabling the option must leave mdt in place.
                await toggleExtras(p,false);
                await p.locator('#tool-results [data-card="dt"]').waitFor();
                assert.equal(await p.locator('#tool-results').locator(cardSelector).count(),0);
                assert.doesNotMatch(await p.locator('#target').innerText(),titles);
                await toggleExtras(p,true);
                assert.deepEqual(await actions(),expected);
            }
            await p.locator('#search-dialog .close').click();
        }else{
            await p.locator('#pack-sheet').getByRole('button',{name:/用互推式改写指定位置.*查看用例/}).click();
            await p.locator('#tool-results [data-card="msbt-iff"]').waitFor();
            await p.locator('#search-dialog .close').click();
        }
    }
    // Only the original six purchases cost anything. The extra command is
    // for equivalences here. It must not grant equality symmetry.
    assert.equal((await download(p)).engine.current.global[1],balance-20-100-49-100-6000-101);
    const input=desk.locator('#action-input');
    for(const command of ['hyp a=b b=b p<>q q $','d msbt< p0 p1 1']){
        await input.fill(command);await input.press('Enter');
    }
    assert.match(await desk.locator('#assist-message').innerText(),/\.=s/);
    await input.fill('d msbt< p2 p3 1');await input.press('Enter');
    assert.equal(await input.inputValue(),'');
    const save=await download(p);
    assert.equal(JSON.parse(save.engine.current.fs)[6].at(-1)[0],'p');
    await p.reload();await ready(p);
    assert.deepEqual(await actions(),expected);
    assert.equal((await download(p)).engine.current.global[1],save.engine.current.global[1]);
    await p.close();
    console.log('Purchase links, separate equality and equivalence grants, balance and reload OK');
}
async function checkHidden(p){
    assert.equal(await p.locator('#page [data-reasoning]').count(),0);
    // Check the actual lesson and full statement for every card, including
    // the name command and the note placed *before* its exercise.
    for(const {line} of cards){
        await p.evaluate(n=>location.hash='#q-'+n,line);
        await p.waitForFunction(n=>document.querySelector('#guide-link').hash==='#q-'+n,line);
        await ready(p);
        const q=guide.stepByLine.get(line).question;
        await p.locator('#page [data-question-id="'+q.id+'"]').first().waitFor();
        assert.equal(await p.locator('#page [data-reasoning]').count(),0,'lesson '+line);
        await p.locator('#target .target-heading').click();
        assert.equal(await p.locator('#full-statement [data-reasoning]').count(),0,'statement '+line);
        await p.locator('#statement-sheet .close').click();
    }
    // No cards in an unfiltered index, in exact search, or in routes. Check
    // earlier metatheorems independently since they share search aliases.
    await p.locator('#search').fill('局部推导');
    assert.doesNotMatch(await p.locator('#search-overview').innerText(),titles);
    await p.locator('[data-search=tools]').click();
    await p.locator('#search').fill('');
    const results=p.locator('#tool-results');
    assert.equal(await results.locator(cardSelector).count(),0);
    for(const key of ['cpt','cmt','dt'])assert.equal(await results.locator('[data-card="'+key+'"]').count(),1);
    await p.locator('[data-search=routes]').click();
    assert.doesNotMatch(await p.locator('#unlock-routes').textContent(),titles);
    for(const key of ['msbt','mcnt','给推理行命名','局部推导']){
        await p.locator('#search').fill(key);
        assert.doesNotMatch(await p.locator('#unlock-routes').textContent(),titles);
    }
    await p.locator('#search-dialog .close').click();
    await p.locator('[data-layer=progress]').click();
    await p.locator('#chapter-progress').waitFor();
    assert.doesNotMatch(await p.locator('#progress').textContent(),titles);
    assert.equal(await p.locator('#progress [data-chapter=symmetry]').count(),0);
    await p.locator('[data-layer=fs]').click();await ready(p);
}
async function checkDefaultPurchase(){
    const p=await book(false),seed=await download(p);
    const earned=milestones().get('cond');
    await restore(p,seed,{step:earned.step,passed:earned.passed.slice(0,-1),amount:100000,
        receipts:earned.receipts.filter(id=>id!=='mdt')});
    await p.locator('#search').fill('mdt');
    await p.locator('[data-search=routes]').click();
    const offer=p.locator('#unlock-routes [data-gate="216"]').last();
    if(!await offer.evaluate(el=>el.open))await offer.locator('summary').click();
    await offer.locator('button.primary').last().click();await ready(p);
    await p.locator('#tool-results [data-card="dt"]').waitFor();
    assert.equal(await p.locator('#tool-results').locator(cardSelector).count(),0);
    const paid=await download(p);
    assert.equal(paid.engine.current.global[1],99980);
    assert.ok(paid.book.disclosures['introduced/dt']);
    assert.ok(!paid.book.disclosures['introduced/cond']);
    await p.locator('#search-dialog .close').click();
    await toggleExtras(p,true);
    await checkEntry(p,samples.cond);
    await toggleExtras(p,false);
    assert.equal((await download(p)).engine.current.global[1],99980);
    await p.close();
}
async function checkVisibility(){
    const p=await book(true);
    await checkHidden(p);
    await toggleExtras(p,true);
    for(const card of cards)await checkEntry(p,card);
    await p.locator('#search').fill('局部推导');
    await p.locator('[data-search=tools]').click();
    const results=p.locator('#tool-results').locator(cardSelector);
    assert.equal(await results.count(),cards.length);
    await toggleExtras(p,false);
    assert.equal(await results.count(),0);
    await p.locator('#search-dialog .close').click();
    assert.equal(await p.locator('#page [data-reasoning]').count(),0);
    await p.reload();await ready(p);
    await checkHidden(p);
    await toggleExtras(p,true);
    await checkEntry(p,samples.iff);
    await p.close();
    console.log('Opt-in cards hidden in the book, full statements, search, routes and progress until enabled');
}
try{
    checkAlternateRoutes();
    await checkVisibility();
    await checkDefaultPurchase();
    await checkSurvival();
    await checkPurchases();
    assert.deepEqual(errors,[]);
    console.log('Reasoning commands in textbook, search, settings and survival workbench OK');
}finally{
    if(errors.length)console.error(errors);
    await browser.close();
}

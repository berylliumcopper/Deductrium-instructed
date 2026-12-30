// Run from the root with node tools/browser/check-forward-input.mjs.
// The two clients below are served from the checkout, without overrides.
// Every page has a fresh, disposable browser context. No personal save is used.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {readSavedTable} from '../../guided/engine/proof-table.js';
import {reasoningNotes} from '../../guided/content/logic/reasoning-notes.mjs';
import {guide} from '../fixtures/continuous-guide.mjs';
const root=new URL('../../',import.meta.url);
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser = await chromium.launch({headless:true});
const source = 'var a; var b; var e; cond a*b=b*a; cond (a*b)*(b*a)=e; d msbt< 4 5 0';
const theorem = '(Va:(Vb:(Ve:(((a*b)=(b*a))>((((a*b)*(b*a))=e)>(((a*b)*(a*b))=e))))))';
const codec = new LegacyCodec('creative'),survivalCodec=new LegacyCodec('survival');
const errors = [];
const report = (stage, info) => console.log(stage, JSON.stringify(info));
function decode(code,creative=true) {
    const parts = (creative?codec:survivalCodec).deserializeStr(code).split('-(=)-');
    const table = readSavedTable(JSON.parse(parts[0])[0]);
    const [, , , , rules, names, rows] = JSON.parse(parts[2]);
    return {table, rules, names, rows};
}
function rpc(page, action, data={}) {
    return page.evaluate(message => new Promise((resolve, reject) => {
        const requestId = crypto.randomUUID();
        function receive({data}) {
            if (data?.requestId !== requestId) return;
            removeEventListener('message', receive);
            if (data.ok) resolve(data.value);
            else reject(Error(data.error));
        }
        addEventListener('message', receive);
        document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,...message}, location.origin);
    }), {action, ...data});
}
async function open(isOld, code, creative=true) {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.setDefaultTimeout(13000);
    page.on('pageerror', e => errors.push(e.stack));
    page.on('dialog', dialog => {
        if (dialog.type()==='confirm') return dialog.accept();
        errors.push(dialog.message());
        return dialog.dismiss();
    });
    await page.context().route('**/*', route => {
        const {origin,pathname:path} = new URL(route.request().url());
        if (origin!=='http://localhost' || !/^\/(guided|original)\//.test(path)) return route.abort();
        const opts = /\.m?js$/.test(path) ? {contentType:'text/javascript;charset=utf-8'} : {};
        return route.fulfill({path:fileURLToPath(new URL(path.slice(1),root)), ...opts}).catch(() => route.abort());
    });
    if (isOld) {
        if (code) await page.addInitScript(([key,s]) => localStorage.setItem(key,s),[(creative?codec:survivalCodec).storageKey,code]);
        await page.goto('http://localhost/original/deductrium-main/index.html'+(creative?'?creative':''));
        await page.waitForSelector('#loading.hide', {state:'attached'});
        await page.locator('#deduct-btn').click();
    } else {
        await page.route('http://localhost/',route=>route.fulfill({contentType:'text/html',body:
            '<iframe id="engine" width="1280" height="810" src="/guided/workbench.html'+(creative?'?creative':'')+'"></iframe>'}));
        await page.goto('http://localhost/');
        await page.frameLocator('#engine').locator('#panel-1.show').waitFor();
        if (code) await rpc(page,'import',{code});
        await rpc(page,'layer',{layer:'fs'});
    }
    const desk = isOld ? page : page.frameLocator('#engine');
    const input = desk.locator('#action-input');
    const hint = () => desk.locator('#hint').innerText();
    const run = async (...commands) => {
        for (const command of commands) {
            await input.fill(command);
            await input.press('Enter');
            if (process.env.FORWARD_TRACE) report(command, [await input.inputValue(),(await hint()).slice(0,160)]);
        }
    };
    const save = async () => {
        if (!isOld) return rpc(page,'export');
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        const code = await page.locator('#progress-txtarea').inputValue();
        await page.locator('#deduct-btn').click();
        return code;
    };
    const snapshot = async () => decode(await save(),creative);
    const add = () => desk.getByRole('button',{name:'新建推理表',exact:true}).click();
    const tab = i => desk.locator('#classic-sheets [role=tab]').nth(i).click();
    return {page, desk, input, run, save, snapshot, hint, add, tab, close:()=>page.close()};
}

const toggle=(g,enabled)=>rpc(g.page,'setOption',{enabled});
const proof=async g=>(await rpc(g.page,'snapshot')).current.fs;
const reject=async(g,line)=>{
    const before=await proof(g);
    await g.run(line);
    assert.equal(await proof(g),before,line);
    assert.equal(await g.input.inputValue(),line);
    await g.input.press('Escape');
};

// Stay on one tab across two proofs. Only the formulas, rule arguments
// and user-chosen name are typed, including after the repeated hyp prompt.
async function continuousButtons(){
    const g=await open(false);
    try{
        await toggle(g,true);
        const {desk,input}=g;
        const local=desk.locator('#classic-forward-tab');
        await local.click();
        const sheet=op=>desk.locator('#classic-forward-tools [data-command="'+op+'"]');
        const insert=async (op,params='')=>{
            await desk.locator('#classic-forward-tools [data-assist="'+op+'"]').click();
            if(params)await input.pressSequentially(params);
        };
        const step=async args=>{
            await sheet('d').click();
            await input.pressSequentially(args);
        };
        const enter=async value=>{
            await input.fill(value);
            await input.press('Enter');
        };
        const rows=async()=>JSON.parse(await proof(g))[6].map(r=>r[0]);
        await sheet('hyp').click();
        await enter('p>q');
        await enter('q>r');
        await insert('cond','p');
        await step('mp p0 1');
        await step('mp p1 2');
        await insert('pop');
        assert(await sheet('macro').isDisabled());
        assert(await sheet('pop').isDisabled());
        assert(await sheet('clear').isDisabled());
        await desk.locator('#assist-check').click();
        assert.deepEqual(await rows(),['p>q','q>r']);
        await desk.locator('#classic-execute').click();
        assert.deepEqual(await rows(),['p>q','q>r','p>r'],await g.hint());
        await sheet('macro').click();
        await enter('Hchain');
        assert.deepEqual(await rows(),[],await g.hint());
        await sheet('entr').click();
        await enter('Hchain');
        assert.match(await g.hint(),/Hchain/);
        await input.press('Escape');
        await insert('cond','p>q');
        await insert('cond','q>r');
        await step('Hchain 1 2');
        await input.press('Enter');
        assert.deepEqual(await rows(),['(p>q)>((q>r)>(p>r))'],await g.hint());
        await sheet('pop').click();
        assert.deepEqual(await rows(),[]);
        await insert('var','x');
        await step('a7 x');
        await input.press('Enter');
        assert.deepEqual(await rows(),['(Vx:(x=x))'],await g.hint());
        await sheet('clear').click();
        assert.deepEqual(await rows(),[]);
        await sheet('hyp').click();
        await enter('p>q');
        await input.fill('cond p');
        await step('mp p0 1');
        assert.equal(await input.inputValue(),'cond p\nd mp p0 1');
        await input.press('Enter');
        assert.deepEqual(await rows(),['p>q','p>q'],await g.hint());
        await input.fill('d mp 0 1');
        await insert('mcpt');
        assert.equal(await input.inputValue(),'d mp 0 1');
        await input.press('Escape');
        await sheet('clear').click();
        await insert('mcpt','(p>p)>(q>(p>p))');
        await insert('mcpt','p>p');
        await desk.locator('#assist-check').click();
        await step('mp ');
        const refs=desk.locator('#assist-rows button');
        await refs.nth(0).click();
        await refs.nth(1).click();
        assert.match(await input.inputValue(),/d mp 1 2 $/);
        await input.press('Enter');
        assert.equal((await rows()).at(-1),'q>(p>p)',await g.hint());
        assert.equal(await local.getAttribute('aria-selected'),'true');
        report('continuous proof, macro, inspection, reuse, undo and restart',{tabSwitches:0});
    }finally{await g.close();}
}

async function author(){
    const g=await open(false);
    try{
        const {desk,input}=g;
        assert.equal((await rpc(g.page,'status')).optional.enabled,false);
        assert.equal(await desk.locator('.command-toolbar [role=tab]:visible,[data-assist]:visible,[data-command=name]:visible,#assist-check:visible,#assist-preview:visible').count(),0);
        await toggle(g,true);
        assert.equal(await desk.locator('[data-assist]:not([hidden])').count(),8);
        const local=desk.locator('#classic-forward-tab'),normal=desk.locator('#classic-ordinary-tab');
        assert(await normal.isVisible());
        assert.equal(await desk.locator('#classic-tools [data-command]:visible').count(),12);
        const count=()=>desk.locator('[data-assist]:visible').count();
        const labels=()=>desk.locator('.cmd-btns button:visible').evaluateAll(buttons=>buttons.map(button=>{
            const name=button.dataset.command||button.dataset.assist;
            const code=button.querySelector('code');
            return code?.getClientRects().length&&code.innerText===name&&/[一-龥]/.test(button.innerText)?name:null;
        }));
        const singleSteps=['d msbt>','d msbt<','match','mcpt','mcnt'];
        const shared=['d','hyp','macro','entr','inln','pop','clear',...singleSteps,'name'];
        assert.deepEqual(await labels(),[...shared,'meta','del','mkdir','rename']);
        assert(await desk.locator('#assist-check').isVisible());
        for(const op of singleSteps){
            await desk.locator('#classic-tools [data-assist="'+op+'"] code').click();
            assert.equal(await input.inputValue(),op+' ');
            await input.press('Escape');
        }
        await local.click();
        assert.deepEqual(await labels(),[...shared,'cond','var','pop']);
        assert.equal(await count(),8);
        await desk.locator('[data-assist="var"]').click();
        assert.match(await g.hint(),/^var\s+变量名$/);
        await input.pressSequentially('a');
        await input.press('Enter');
        assert.equal(await input.inputValue(),'var a\n');
        await input.fill(source.replaceAll('; ','\n'));
        assert.equal(await count(),8);
        await normal.click();
        assert.equal(await desk.locator('#classic-tools [data-command]:visible').count(),12);
        assert.equal(await count(),singleSteps.length);
        const undo=desk.locator('#classic-tools [data-command=pop]');
        assert(await undo.isDisabled());
        await undo.dispatchEvent('click');
        assert.equal(await input.inputValue(),source.replaceAll('; ','\n'));
        await normal.press('ArrowDown');
        assert.equal(await local.getAttribute('aria-selected'),'true');
        assert.equal(await count(),8);
        assert.equal(await input.inputValue(),source.replaceAll('; ','\n'));
        const before=await proof(g);
        await desk.locator('#assist-check').click();
        assert.equal(await proof(g),before);
        assert.equal(await desk.locator('#assist-rows .closed').count(),1);
        await input.press('Enter');
        assert.equal(await input.inputValue(),'',await g.hint());
        const s=await g.snapshot();
        assert.deepEqual(s.rows.map(r=>r[0]),[theorem]);
        assert.deepEqual(s.rules.Hscope1[2].map(r=>r[0]),['.=s','<<a8']);
        assert(s.names.some(name=>name.startsWith('< f >#局部推导::1::')));
        assert.equal(s.rows[0][1][0],'vvv>>Hscope1');
        // Closing the inner scope exposes its implication, never its local
        // steps. The local pop must never run the old undo action.
        assert(await desk.locator('[data-assist=pop]').isDisabled());
        await reject(g,'pop');
        await input.fill('cond p>q\ncond q>r\ncond p\nd mp 1 3\nd mp 2 4');
        await desk.locator('[data-assist=pop]').click();
        await desk.locator('#assist-check').click();
        assert.equal(await desk.locator('.assist-row.closed button:enabled').innerText(),'3');
        assert.equal(await desk.locator('.assist-row:not(.closed) button:enabled').count(),2);
        assert.deepEqual((await g.snapshot()).rows,s.rows);
        await input.press('Escape');
        // A bad final command after a closed block must leave no prefix macro.
        await reject(g,source+';pop;pop;pop;pop;pop;d mp 1 1');
        await reject(g,'cond x=y; cond Vy:(x=y); d msbt> 1 2 0');
        await reject(g,'cond p<>q; cond (p&p); d msbt> 1 2 3');
        await reject(g,'cond Vx:(x=x>x@g); cond a=b; match 1 2');
        await reject(g,'cond p; cond q; d .& 1 2; pop; d .& 1 3');
        await g.add();
        await g.run('d vvv>>Hscope1 a b e','m Hlemma','d Hlemma');
        assert.equal((await g.snapshot()).rows[0][0],theorem);
        await g.add();
        await g.run('d a7 z');
        const draft='cond P\nd Hlemma\nd .& 1 2';
        await input.fill(draft);
        await g.add();
        await g.run('del Hlemma');
        assert.match(await g.hint(),/推理表 2|推理表 3/);
        await g.run('rename Hlemma Huse');
        await g.tab(2);
        assert.equal(await input.inputValue(),draft.replace('Hlemma','Huse'));
        assert.equal(await desk.locator('#assist-preview').isVisible(),false);
        await toggle(g,false);
        assert.equal(await input.inputValue(),draft.replace('Hlemma','Huse'));
        assert.equal(await desk.locator('#assist-check').isVisible(),false);
        await toggle(g,true);
        await desk.locator('#assist-check').click();
        assert.equal(await desk.locator('#assist-message').innerText(),'');
        assert.deepEqual((await g.snapshot()).rows.map(r=>r[0]),['z=z']);
        await g.tab(3);
        await g.run('d Huse');
        const code=await g.save(), saved=decode(code);
        assert.equal(saved.rows[0][0],theorem);
        assert.equal(saved.table.classic.sheets[2].input,draft.replace('Hlemma','Huse'));
        assert(!JSON.stringify([saved.rows,saved.rules]).includes('msbt'));

        // A repeat-hypothesis prompt is also a valid starting point for a
        // draft. Rename both references, without editing a formula token.
        await g.add();
        await g.run('d a1 p q','m Hfresh','hyp q');
        const pending='cond Hfresh\nd Hfresh\nd Hfresh';
        await input.fill(pending);
        await g.add();
        await g.run('del Hfresh');
        assert.match(await g.hint(),/推理表 5.*Hfresh/);
        await g.run('rename Hfresh Bad;Name');
        const kept=await g.snapshot();
        assert(kept.rules.Hfresh);
        assert.equal(kept.table.classic.sheets[4].input,pending);
        await input.press('Escape');
        await g.run('rename Hfresh Hlonger');
        await g.tab(4);
        assert.equal(await input.inputValue(),'cond Hfresh\nd Hlonger\nd Hlonger');
        report('guided core commands and draft checks passed',{sheets:saved.table.classic.sheets.length});
        return code;
    }finally{await g.close();}
}

async function native(code){
    const old=await open(true,code);
    try{
        const loaded=await old.snapshot(), sent=decode(code);
        assert.deepEqual(loaded.rules.Hscope1,sent.rules.Hscope1);
        assert.deepEqual(loaded.table.classic,sent.table.classic);
        assert.deepEqual(loaded.rows,sent.rows);
        await old.run('inln 0');
        assert.equal((await old.snapshot()).rows[0][1][0],'vvv>>Hscope1');
        await old.run('clear','hyp (a*b)=(b*a) $','hyp ((a*b)*(b*a))=e $','d Hscope1 1 0');
        assert.equal((await old.snapshot()).rows.length,2);
        await old.run('d Hscope1 0 1','inln 2');
        const proof=await old.snapshot();
        assert.equal(proof.rows.at(-1)[0],'((a*b)*(a*b))=e');
        assert.deepEqual(proof.rows.slice(2).map(r=>r[1][0]),['.=s','<<a8']);
        await old.run('clear','d vvv>>Hscope1 a b e','m Hreturn','d Hreturn','d <a4 0 x');
        const next=await old.save(), state=decode(next);
        assert.equal(state.rows[0][0],theorem);
        assert.equal(state.rows[1][0],theorem.replace('(Va:','').replaceAll('a','x').slice(0,-1));
        assert.deepEqual(state.table.classic,sent.table.classic);
        report('native replay, rejection and extension passed',{rows:state.rows.length});
        return next;
    }finally{await old.close();}
}

async function returned(code){
    const g=await open(false,code);
    try{
        const s=await g.snapshot();
        assert.deepEqual(s.rows,decode(code).rows);
        assert.equal(s.table.classic.sheets.length,5);
        assert.equal(await g.desk.locator('#classic-sheets details').count(),0);
        assert.equal(await g.desk.locator('[data-assist]:not([hidden])').count(),0);
        await g.add();
        await g.run('d Hreturn','d Huse','d vvv>>Hscope1 a b e');
        assert.deepEqual((await g.snapshot()).rows.map(r=>r[0]),[theorem,theorem,theorem]);
        await toggle(g,true);
        await g.add();
        await g.run('hyp x=y $','hyp x=x $');
        await g.desk.locator('#classic-forward-tab').click();
        await g.desk.locator('[data-assist="d msbt>"]').click();
        for(const i of [0,1])await g.desk.locator('#prop-list .val').nth(i).click();
        assert.equal(await g.input.inputValue(),'d msbt> p0 p1 ');
        await g.input.pressSequentially('2');
        await g.input.press('Enter');
        assert.equal((await g.snapshot()).rows.at(-1)[0],'x=y',await g.hint());
        await g.desk.locator('#classic-ordinary-tab').click();
        await g.desk.locator('#classic-tools [data-command=pop] code').click();
        assert.equal((await g.snapshot()).rows.length,2);
        await g.desk.locator('#classic-tools [data-assist="d msbt>"]').click();
        await g.input.pressSequentially('p0 p1 -1');
        await g.desk.locator('#assist-check').click();
        assert.equal((await g.snapshot()).rows.length,2);
        await g.desk.locator('#classic-execute').click();
        assert.equal((await g.snapshot()).rows.at(-1)[0],'x=y');
        await g.run('clear','hyp Vx:(x@g>x=x) $','hyp a@g $');
        await g.desk.locator('#classic-tools [data-assist=match]').click();
        await g.input.pressSequentially('p0 p1');
        await g.input.press('Enter');
        assert.equal((await g.snapshot()).rows.at(-1)[0],'a=a',await g.hint());
        await g.run('clear','cond p<>q; cond Vx:Ey:((x@y&p)>p); d msbt> 1 2 2');
        const rewritten=await g.snapshot();
        assert.equal(rewritten.rows.length,1);
        assert.match(rewritten.rows[0][0],/p\)>q/);
        assert(rewritten.rules.Hscope2);
        await g.run('cond l; d Hreturn; d a1 l l; d mp 3 1');
        assert.equal((await g.snapshot()).rows.at(-1)[0],'l>(l>l)',await g.hint());
        report('returned to guided',{sheets:s.table.classic.sheets.length});
    }finally{await g.close();}
}

async function survival(){
    const g=await open(false,null,false);
    try{
        await toggle(g,true);
        assert.equal(await g.desk.locator('[data-assist]:not([hidden])').count(),0);
        await reject(g,source);
        const state=await rpc(g.page,'snapshot');
        const flags=['macro','hyp','mdt'];
        const withTools=async list=>{
            const copy=structuredClone(state);
            copy.current.fs=null;
            copy.current.global[0].push(...list);
            await rpc(g.page,'restore',{state:copy});
        };
        // ctiny is both a row name and, with mct, a quick rule. Looking
        // inside it must not depend on whether d has cached the rule.
        for(const unlocked of [false,true]){
            await withTools(unlocked?['macro','mct']:['macro']);
            await g.run('d a1 $0 $1','m tiny','d tiny p q','name 0 ctiny');
            const inspect=async()=>{
                const before=await proof(g);
                await g.run('entr ctiny');
                assert.match(await g.hint(),unlocked?/目前位于ctiny/:/目前位于p0/);
                await g.input.press('Escape');
                await g.input.press('Escape');
                assert.equal(await proof(g),before);
            };
            await inspect();
            await g.run('d ctiny r p q');
            const rows=JSON.parse(await proof(g))[6];
            assert.equal(rows.length,unlocked?2:1);
            if(unlocked){
                assert.equal(rows[1][0],'r>(p>(q>p))');
                await inspect();
            }
        }
        // The typing path must obey the same permissions as the keypad.
        for(const missing of flags){
            await withTools(flags.filter(key=>key!==missing));
            assert.equal(await g.desk.locator('[data-assist=cond]').isVisible(),false);
            await reject(g,'cond p; d a1 p p; d mp 2 1');
        }
        await withTools(flags);
        await g.desk.locator('#classic-forward-tab').click();
        await g.desk.locator('[data-assist=cond]').waitFor();
        assert.deepEqual(await g.desk.locator('[data-assist]:visible').evaluateAll(items=>items.map(i=>i.dataset.assist)),['cond','pop']);
        await g.desk.locator('#classic-ordinary-tab').click();
        await reject(g,'cond p; d .i 1');
        await reject(g,'var x; d a7 x');
        await g.run('cond p; d a1 p p; d mp 2 1');
        const rows=JSON.parse(await proof(g))[6];
        assert.equal(rows.at(-1)?.[0],'p>(p>p)',await g.hint());
        await withTools(['1st','a8','midt','macro','hyp']);
        await g.run('hyp x=y $','hyp x=x $','d msbt> p0 p1 1');
        assert.equal(JSON.parse(await proof(g))[6].at(-1)?.[0],'y=x',await g.hint());
        await reject(g,'d msbt< p0 p2 1');
        // A stronger meta-rule can grant an earlier prefix, without a
        // second receipt for it. Conversely mq alone cannot lift a macro.
        await reject(g,'var x; d a1 x@a x@b');
        for(const grant of ['mvt','met']){
            await withTools(['1st','a8','macro','hyp','mcpt',grant]);
            await g.run('hyp Vx:(x@a>x@b) t@a $','match p0 p1');
            assert.equal(JSON.parse(await proof(g))[6].at(-1)[0],'t@b',grant);
            await g.run('var x; d a1 x@a x@b');
            assert.equal(JSON.parse(await proof(g))[6].at(-1)[0],'(Vx:((x@a)>((x@b)>(x@a))))',grant);
        }
        report('survival access checked',flags);
    }finally{await g.close();}
}

// Use the exact book examples. Re-enter the exported rows as ordinary
// commands in an unmodified original browser, without using guided input.
async function lessonRoundTrip(creative){
    const g=await open(false,null,creative);
    let code,expected;
    try{
        await toggle(g,true);
        if(!creative){
            const state=await rpc(g.page,'snapshot');
            const need=new Set(reasoningNotes.map(n=>n.line));
            for(const step of guide.route.steps){
                state.current.global[0].push(...step.purchases.flatMap(g=>g.grants),step.question.hash,...step.grants);
                state.current.global[1]=step.balanceAfter;
                need.delete(step.sourceLine);
                if(!need.size&&state.current.global[0].includes('mcpt'))break;
            }
            state.current.fs=null;
            await rpc(g.page,'restore',{state});
        }
        expected=[];
        const extra=[
            ['mcpt ((Vx:x@a)&(a=b))>(Vx:x@a)'],
            ['mcnt Vu:Ex:x@u {x,u}'],
            ['mcnt E!x:x@a {z}'],
            ['mcnt E!x:Vy:x@y {.,t}'],
            ['d msbt> p0 p1 {1,-1}','hyp a=b f(a,a)=g(a,a) $'],
            ['d msbt< p0 f(a)=g(b) 1','hyp a=b $'],
            ['d msbt>(d&) ((p&q)>(r&s)) 0'],
            ['d msbt>(mcpt) ($0&$1)<>($1&$0) ((p&q)>(r&s)) 0'],
            ['d msbt>(mcpt) ~~$0<>$0 E!x:~~(x@a) 1'],
            ['cond $0>$1;cond $0;d mp 1 2']
        ].map(([example,setup])=>({id:example,example,setup}));
        for(const note of [...reasoningNotes,...extra]){
            await g.run('clear');
            if(note.setup)await g.run(note.setup);
            await g.run(note.example);
            assert.equal(await g.input.inputValue(),'',note.id+' '+await g.hint());
            const rows=JSON.parse(await proof(g))[6];
            assert(rows.at(-1)?.[1],note.id);
            expected.push(rows);
        }
        code=await g.save();
    }finally{await g.close();}
    const old=await open(true,code,creative);
    try{
        const sent=decode(code,creative);
        const original=await old.snapshot();
        assert.deepEqual(original.rows,expected.at(-1));
        assert.deepEqual(original.rules,sent.rules);
        for(const rows of expected){
            await old.run('clear');
            for(const [value,step] of rows){
                if(!step)await old.run('hyp '+value+' $');
                else{
                    const [rule,inputs,args]=step;
                    await old.run(['d',rule,...inputs,...args].join(' '));
                }
            }
            assert.deepEqual((await old.snapshot()).rows,rows,await old.hint());
        }
        code=await old.save();
    }finally{await old.close();}
    const back=await open(false,code,creative);
    try{
        const after=await back.snapshot();
        assert.deepEqual(after.rows,expected.at(-1));
        await back.run('clear');
        const [value,[rule,inputs,args]]=expected[0].at(-1);
        await back.run(['d',rule,...inputs,...args].join(' '));
        assert.equal((await back.snapshot()).rows.at(-1)[0],value);
        report('book examples replayed and returned',{creative,rows:expected.map(r=>r.length)});
    }finally{await back.close();}
}

try{
    await continuousButtons();
    await lessonRoundTrip(false);
    await lessonRoundTrip(true);
    await survival();
    const code=await author();
    await returned(await native(code));
    assert.deepEqual(errors,[]);
}finally{
    if(errors.length)console.error(errors);
    await browser.close();
}

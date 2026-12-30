// node tools/optional/check-completion.mjs [--all]
// Exercise the real switches, one-click button and workbench. --all also
// constructs every optional proof in an independently restored workspace.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {electives} from '../../guided/optional/model.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const browser=await chromium.launch(),errors=[];
const p=await browser.newPage({viewport:{width:1420,height:850}});
const idle=()=>p.waitForFunction(()=>!document.body.hasAttribute('aria-busy'),null,{timeout:120000});
const rpc=(action,data={})=>p.evaluate(message=>new Promise((resolve,reject)=>{
    const requestId=crypto.randomUUID();
    addEventListener('message',function reply({data}){
        if(data?.requestId!==requestId)return;
        removeEventListener('message',reply);
        if(data.ok)resolve(data.value);else reject(Error(data.error));
    });
    document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
}),{action,...data});
const snapshot=()=>rpc('snapshot');
const click=selector=>p.locator(selector).click();
async function openQuestion(id){
    await p.evaluate(id=>location.hash='#'+id,id);
    await p.waitForFunction(id=>document.querySelector('#guide-link').hash==='#'+id,id);
    await idle();
}
async function finish(id){
    await openQuestion(id);
    assert.deepEqual(errors,[],id+' did not render');
    await click('.complete-question');await idle();
    assert.match(await p.locator('#target .feedback').innerText(),/已通过工作台验证/,id);
    const status=await rpc('status');
    assert(status.verified.includes(id)&&status.optional.passed.includes(id),id);
    assert.equal(await rpc('check',{id}),true,id);
}

try{
    p.on('pageerror',e=>errors.push(e.message));
    await p.context().route('**/*',route=>{
        const name=new URL(route.request().url()).pathname;
        if(!name.startsWith('/guided/'))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(name.slice('/guided/'.length),root)),
            ...(/\.m?js$/.test(name)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    await p.goto('http://localhost/guided/index.html?creative');
    await p.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机');
    await idle();
    await click('#open-save');await click('#optional-switch');await click('#optional-confirm');await idle();
    await click('#cheat-switch');await click('#cheat-confirm');await idle();
    const blank=await snapshot();
    await finish('opt.game.clash');
    const rows=(await snapshot()).current.tt;
    assert(JSON.parse(rows).length>0);
    await finish('opt.game.clash');
    assert.equal((await snapshot()).current.tt,rows);
    // Enabling the chapter already supplied the shared notation. Opening
    // a problem and rechecking the shelf must leave both notebooks intact.
    const group=electives.filter(q=>q.id.startsWith('opt.symmetry.'));
    assert.equal(group.length,26);
    const first='opt.symmetry.graph';
    await openQuestion(first);
    const enter=p.locator('#target').getByRole('button',{name:'进入本题'});
    if(await enter.count()){await enter.click();await idle()}
    assert.equal(await p.locator('#target .setup-lesson').count(),0);
    const installed=(await snapshot()).current;
    assert(JSON.parse(installed.fs)[4]['m.MapValue']);
    assert.equal(installed.tt,rows);
    assert.equal(await rpc('check',{id:first}),false);
    assert.equal((await rpc('setupLesson',{id:first})).added,0);
    assert.equal((await snapshot()).current.fs,installed.fs);
    assert(!(await rpc('status')).optional.passed.includes(first));
    // Replay the full chapter in one workspace. Every recorded rule must
    // remain verifiable after the active sheet changes.
    for(const q of group)await finish(q.id);
    const sheets=(await snapshot()).current.hsTable.classic.sheets.length;
    await finish('opt.symmetry.coset');
    assert.equal((await snapshot()).current.hsTable.classic.sheets.length,sheets);
    assert.equal((await snapshot()).current.tt,rows);
    for(const q of group){
        await rpc('select',{id:q.id});
        assert.equal(await rpc('check',{id:q.id}),true,q.id+' recorded rule lost');
    }
    await openQuestion('opt.game.clash');
    assert.equal(await rpc('check',{id:'opt.game.clash'}),true);
    await finish('opt.gap');
    await finish('opt.test.z');
    await finish('opt.test.q');
    const after=(await snapshot()).current;
    assert(after.hsTable.algebra.kits.Z&&after.hsTable.algebra.kits.Q);
    const count=after.hsTable.classic.sheets.length;
    await finish('opt.test.q');
    assert.equal((await snapshot()).current.hsTable.classic.sheets.length,count);
    console.log('Type and formal lessons, both qualifications, repeated completion OK');

    // First-use qualification installs its kit before the macro collision
    // can be detected. An error must undo that installation too.
    const f=p.frames().find(f=>f.url().includes('workbench.html'));
    async function occupied(id,name){
        await rpc('restore',{state:blank});
        await rpc('select',{id});
        const input=f.locator('#action-input');
        await input.fill('d a1 $0 $0\nm '+name);
        await input.press('Enter');
        assert.equal(await input.inputValue(),'');
        const before=await snapshot();
        assert(JSON.parse(before.current.fs)[4][name]);
        return before;
    }
    for(const [id,name] of [['opt.test.z','fitZ2'],['opt.test.q','fitQ2']]){
        const before=await occupied(id,name);
        await assert.rejects(rpc('complete',{id,title:id}),new RegExp(name));
        assert.deepEqual(await snapshot(),before);
        assert(!(await rpc('status')).optional.passed.includes(id));
    }
    const id='opt.test.z',before=await occupied(id,'kZAdd');
    await rpc('complete',{id,title:id});
    const renamed=(await snapshot()).current;
    assert.notEqual(renamed.hsTable.algebra.kits.Z.kZAdd,'kZAdd');
    assert.deepEqual(JSON.parse(renamed.fs)[4].kZAdd,JSON.parse(before.current.fs)[4].kZAdd);
    assert.equal(await rpc('check',{id}),true);
    console.log('Both kit rollbacks and a renamed integer law OK');

    // Cancel *after* the proof has been installed, during its final
    // background assertion. Neither inserted rows nor a receipt may remain.
    {
        const id='opt.rb.table';
        await rpc('restore',{state:blank});
        await rpc('select',{id});
        const before=await snapshot(),checks=(await rpc('status')).verified;
        const launch=p.waitForEvent('worker',{predicate:w=>w.url().endsWith('/type-search-worker.js'),timeout:45000});
        const cancelled=assert.rejects(rpc('complete',{id,title:id}),/已停止验题|已取消/);
        await launch;
        await p.evaluate(()=>document.querySelector('#engine').contentWindow.postMessage(
            {source:'guided-book',action:'cancelCompletion'},location.origin));
        await cancelled;
        assert.deepEqual(await snapshot(),before);
        assert.deepEqual((await rpc('status')).verified,checks);
        console.log('Cancellation during final search restored notebook and verification state');
    }

    if(process.argv.includes('--all')){
        for(const {id,title,kind} of electives){
            await rpc('restore',{state:blank});
            await rpc('select',{id});
            const {added,status}=await rpc('complete',{id,title});
            assert(added>0&&status.verified.includes(id)&&status.optional.passed.includes(id),id);
            assert.equal(await rpc('check',{id}),true,id);
            if(kind==='t')assert.equal(await f.locator('#inhabit-list :is(.error,.pending,.infering)').count(),0,id);
            console.log('Verified',id,added);
        }
    }
    assert.deepEqual(errors,[]);
}finally{await browser.close()}

import {RuleTree} from '../../guided/engine/library/rule-tree.mjs';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const base='http://book.test/';
const browser=await chromium.launch();
const ctx=await browser.newContext({viewport:{width:1360,height:850}});
const root=new URL('../../guided/',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('data/catalog.json',root)));
function serve(route){
    const file=new URL(route.request().url()).pathname.slice(1);
    const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[file.split('.').at(-1)];
    return mime?route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:mime}):route.abort();
}
await ctx.route(base+'**',serve);
const page=await ctx.newPage(),errors=[];
page.on('pageerror',e=>errors.push(String(e)));
page.setDefaultTimeout(15000);
const click=s=>page.locator(s).first().click();
async function checkSwitch(enabled){
    const control=page.getByRole('switch',{name:'作弊模式',checked:enabled});
    await control.waitFor();
    const state=await control.evaluate(el=>{
        const thumb=getComputedStyle(el,'::after');
        const x=parseFloat(thumb.left)+new DOMMatrixReadOnly(thumb.transform==='none'?undefined:thumb.transform).m41;
        return {text:el.textContent,right:x+parseFloat(thumb.width)/2>el.clientWidth/2};
    });
    assert.deepEqual(state,{text:'',right:enabled});
}
const ready=()=>page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
const bind=async()=>page.evaluate(()=>{
    window.testRpc=(action,payload={})=>new Promise((resolve,reject)=>{
        const requestId='test'+Math.random(),frame=document.querySelector('#engine').contentWindow;
        const receive=e=>{
            if(e.source!==frame||e.data?.requestId!==requestId)return;
            window.removeEventListener('message',receive);
            if(e.data.ok)resolve(e.data.value);else reject(Error(e.data.error));
        };
        window.addEventListener('message',receive);
        frame.postMessage({source:'guided-book',action,requestId,...payload},location.origin);
    });
});
const rpc=(action,payload)=>page.evaluate(([a,p])=>testRpc(a,p),[action,payload]);
const question=n=>catalog.find(q=>q.sourceLine===n);
const select=async n=>{
    await page.evaluate(n=>location.hash='#q-'+n,n);
    await page.waitForFunction(n=>document.querySelector('#guide-link').hash==='#q-'+n,n);
    await ready();
};
const finish=async(success=true)=>{
    await click('.complete-question');
    await page.waitForFunction(()=>!document.body.hasAttribute('aria-busy'),null,{timeout:180000});
    const message=await page.locator('#target .feedback').innerText();
    assert.equal(message.includes('已通过工作台验证'),success,message);
};
const complete=n=>rpc('complete',{id:question(n).id,title:'测试 '+n});
async function rejectUnchanged(n,reason){
    const before=await rpc('snapshot'),status=await rpc('status');
    await assert.rejects(complete(n),reason);
    assert.deepEqual(await rpc('snapshot'),before,'拒绝后工作台有变化 '+n);
    assert.deepEqual(await rpc('status'),status,'拒绝后验题或解锁状态有变化 '+n);
}
async function checkMacroNames(baseline,workbench,command){
    // Record with the editor before attempting the exercise. Keep a second
    // sheet with a proof and an unsent command live across each attempt.
    const state=structuredClone(baseline);
    state.current.tt=JSON.stringify(['myNote := true']);
    const input=workbench.locator('#action-input');
    async function record(proof){
        await rpc('restore',{state});
        await rpc('select',{id:question(82).id});
        await command(proof+'\nm guide82');
        await workbench.getByRole('button',{name:'新建推理表'}).click();
        await command('d a1 A B');
        await input.fill('hyp Draft82');
        const current=(await rpc('snapshot')).current;
        assert.equal(current.hsTable.classic.sheets.length,2);
        const [, , , ,rules,shelf]=JSON.parse(current.fs);
        assert.equal(shelf.filter(name=>name==='guide82').length,1);
        assert(!(await rpc('status')).passed.includes(question(82).id));
        return rules.guide82;
    }
    const original=await record('d a1 $0 $0>$0\nd a1 $0 $0\nd a2 $0 $0>$0 $0\nd mp 2 0\nd mp 3 1');
    const reused=await complete(82);
    assert.equal(reused.added,0);
    assert(reused.status.verified.includes(question(82).id));
    const saved=JSON.parse((await rpc('snapshot')).current.fs);
    assert.deepEqual(saved[4].guide82,original);
    assert.equal(saved[5].filter(name=>name==='guide82').length,1);
    for(const [proof,sameGoal] of [['d a1 $0 $1',false],['d .i $0',true]]){
        const other=await record(proof);
        assert.equal(other[0]===original[0],sameGoal);
        assert.equal(other[1],original[1]);
        assert.notDeepEqual(other[2],original[2]);
        await rejectUnchanged(82,/guide82.*核对或改名/);
        assert.equal(await input.inputValue(),'hyp Draft82');
    }
    await rpc('restore',{state:baseline});
    console.log('Manual macro reuse, different conclusions and different proofs passed');
}
async function checkTypeNames(baseline,workbench,completed){
    const rows=JSON.parse(completed.current.tt);
    const ftr=rows.find(s=>/^ftr\s*:=/.test(s)),ftreq=rows.find(s=>/^ftreq\s*:=/.test(s));
    assert(ftr&&ftreq);
    const inputs=workbench.locator('#inhabit-list .type-source');
    const validity=()=>inputs.evaluateAll(list=>list.map(row=>!!row.verifiedAst));
    async function setup(lines,valid){
        const state=structuredClone(baseline);
        state.current.tt=JSON.stringify(lines);
        delete state.current.ttFolders;
        await rpc('restore',{state});
        await rpc('select',{id:question(1044).id});
        await workbench.locator('#inhabit-list .wrapper.pending').first().waitFor({state:'detached'});
        assert.deepEqual(await validity(),valid);
        assert(!(await rpc('status')).passed.includes(question(1044).id));
    }
    async function append(lines,valid,more){
        await setup(lines,valid);
        const result=await complete(1044);
        assert.equal(result.added,more.length);
        assert(result.status.verified.includes(question(1044).id));
        assert.deepEqual(JSON.parse((await rpc('snapshot')).current.tt),[...lines,...more]);
        assert.deepEqual(await validity(),[...valid,...more.map(()=>true)]);
    }
    await append([ftr],[true],[ftreq]);
    await append(['  '+ftr+'  ',ftreq],[true,true],[]);
    await setup(['ftr := True'],[true]);
    await rejectUnchanged(1044,/已有另一份「ftr」/);
    // A conflict at the second definition must not leave the first one behind.
    await setup(['ftreq := true'],[true]);
    await rejectUnchanged(1044,/已有另一份「ftreq」/);
    // A matching line rejected by the notebook cannot supply a prerequisite.
    await setup(['ftr := True',ftr],[true,false]);
    await rejectUnchanged(1044,/已有另一份「ftr」/);
    // Whitespace changes do not insert a second definition. A real duplicate
    // typed by the player still fails, with both original rows preserved.
    const compact=ftr.replace(/\s*:=\s*/,':=');
    assert.notEqual(compact,ftr);
    await append([compact],[true],[ftreq]);
    await append([ftr,compact],[true,false],[ftreq]);
    const invalid='ftr := Missing';
    await append([ftr,invalid],[true,false],[ftreq]);
    await append([invalid,ftr],[false,true],[ftreq]);
    for(const draft of [invalid,'ftr := (']){
        await setup([draft],[false]);
        await rejectUnchanged(1044,/「ftr」尚未通过验算/);
    }
    console.log('Type definitions: verified reuse, spacing, conflicting definitions and unfinished drafts passed');
}
// A pre-split installation may have imported a creative save into the
// only notebook. In a restricted room, only its base identifies the mode.
async function checkOldNotebook(backup){
    const context=await browser.newContext();
    await context.route(base+'**',serve);
    const tab=await context.newPage();
    tab.on('pageerror',e=>errors.push(String(e)));
    await tab.goto(base+'guide.html');
    await tab.evaluate(record=>new Promise((resolve,reject)=>{
        const req=indexedDB.open('deductrium-guide',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('data');
        req.onsuccess=()=>{
            const tx=req.result.transaction('data','readwrite'),data=tx.objectStore('data');
            data.put(record,'current');
            record.book.notes[record.book.question]='保留退出前的笔记';
            data.put({base:0,id:'last',record},'exit/last');
            tx.oncomplete=()=>{req.result.close();resolve()};
            tx.onabort=()=>reject(tx.error);
        };
    }),backup);
    async function open(query){
        await tab.goto(base+'index.html'+query);
        await tab.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
        return tab.evaluate(async()=>(await import('./app/storage.mjs')).loadBook());
    }
    const survival=await open('');
    assert.equal(survival.engine.current.mode,'survival');
    assert(!survival.engine.zone&&!survival.engine.cheat);
    const creative=await open('?creative');
    assert.equal(creative.engine.zone,'extensionality:I');
    assert.equal(creative.engine.base.mode,'creative');
    assert.equal(creative.book.notes[creative.book.question],'保留退出前的笔记');
    assert(creative.engine.cheat);
    assert((await open('')).engine.current.mode==='survival');
    await context.close();
}
async function checkModes(creativeBackup){
    const input=p=>p.frameLocator('#engine').locator('#action-input');
    const switchTo=async query=>{
        await Promise.all([page.waitForURL(base+'index.html'+query),click('#switch-mode')]);
        await ready();await bind();
        assert.equal(await page.locator('#engine').getAttribute('src'),'workbench.html'+query);
    };
    const native=await rpc('export'),creativeOrder=JSON.parse((await rpc('snapshot')).current.fs)[5];
    await select(668);
    await input(page).fill('hyp CreativeDraft');
    await click('#bookmark');
    await click('#open-save');await switchTo('');
    const survival=await rpc('snapshot');
    const code=await rpc('export');
    assert.equal(survival.current.mode,'survival');
    assert.deepEqual(JSON.parse(survival.current.fs)[5],['mp','a1','a2']);
    assert.deepEqual((await rpc('status')).passed,[]);
    assert.equal(await input(page).inputValue(),'');
    assert.doesNotMatch(await page.locator('#wallet').innerText(),/∞/);
    assert(!((await rpc('status')).tools.includes('mcpt')));
    await assert.rejects(rpc('setCheat',{enabled:true}),/创造模式/);
    await assert.rejects(rpc('complete',{id:question(37).id}),/作弊模式/);
    await rpc('restore',{state:{...survival,cheat:true}});
    assert(!(await rpc('status')).cheat);
    await assert.rejects(rpc('import',{code:native}),/创造模式/);
    await assert.rejects(rpc('restore',{state:creativeBackup.engine}),/创造模式/);
    await input(page).fill('d a1 SurvivalDraft');
    await click('#open-save');
    assert(await page.locator('#cheat-switch').isHidden());
    await click('#save-dialog details summary');
    await page.locator('#import-text').fill(JSON.stringify(creativeBackup));
    await click('#import-paste');
    assert.match(await page.locator('#save-result').innerText(),/创造模式/);
    assert(await page.locator('#import-preview').isHidden());
    await switchTo('?creative');
    assert.deepEqual(JSON.parse((await rpc('snapshot')).current.fs)[5],creativeOrder);
    assert.equal(await input(page).inputValue(),'hyp CreativeDraft');
    assert.equal(await page.locator('#bookmark').getAttribute('aria-pressed'),'true');
    const guide=await page.locator('#guide-link').getAttribute('href');
    assert.equal(guide,'guide.html?creative#q-668');
    const other=await ctx.newPage();
    await other.goto(base+guide);
    await other.locator('.return[href="index.html?creative#q-668"]').waitFor();
    assert.equal(await other.locator('.brand').getAttribute('href'),'index.html?creative');
    const before=await rpc('snapshot');
    await assert.rejects(rpc('import',{code}),/生存模式/);
    await assert.rejects(rpc('restore',{state:survival}),/生存模式/);
    assert.deepEqual(await rpc('snapshot'),before);
    // Exercise both exit queues at once, before the normal save timer.
    await other.goto(base+'index.html');
    await other.waitForFunction(()=>document.querySelector('#sync').textContent==='已保存到本机');
    assert.equal(await input(other).inputValue(),'d a1 SurvivalDraft');
    await Promise.all([input(other).fill('d a1 InSurvival'),input(page).fill('hyp InCreative')]);
    await Promise.all([other.reload(),page.reload()]);
    await ready();await bind();
    await other.waitForFunction(()=>document.querySelector('#sync').textContent==='已保存到本机');
    assert.equal(await input(other).inputValue(),'d a1 InSurvival');
    assert.equal(await input(page).inputValue(),'hyp InCreative');
    await other.close();
    console.log('Survival restrictions, switching, cross-mode imports, guide links and concurrent autosaves passed');
}
try{
    await page.goto(base+'index.html?creative');
    await ready();await bind();
    const before=await rpc('snapshot');
    assert.equal(before.current.mode,'creative');
    assert.equal((await rpc('status')).cheat,false);
    assert.equal(await page.locator('.complete-question').count(),0);
    assert.match(await page.locator('#wallet').innerText(),/∞/);
    assert.ok((await rpc('status')).tools.includes('mcpt'));
    await click('#open-save');await checkSwitch(false);
    await page.locator('#cheat-switch').press('Space');await click('#cheat-cancel');
    await checkSwitch(false);
    assert.deepEqual(await rpc('snapshot'),before);
    await click('#cheat-switch');
    const backup=page.waitForEvent('download');
    await click('#cheat-backup');
    const clean=JSON.parse(readFileSync(await (await backup).path(),'utf8'));
    assert(!clean.engine.cheat);
    await click('#cheat-confirm');await ready();
    assert.equal((await rpc('status')).cheat,true);
    assert.match(await page.locator('#wallet').innerText(),/∞/);
    if(process.argv.includes('--types')||process.argv.includes('--formal')){
        await page.evaluate(async()=>{window.startingState=await testRpc('snapshot')});
        const times=[],fail=[];
        const which=process.argv.includes('--types');
        const {typeSolutionFiles}=await import('../../guided/solutions/catalog.mjs');
        const load=file=>JSON.parse(readFileSync(new URL(file+'.json',root)));
        const recipes=which?Object.assign({},...typeSolutionFiles.map(id=>load('solutions/types/'+id))):load('content/classic-walkthroughs');
        const only=process.argv.map(Number).filter(Boolean);
        for(const line of only.length?only:Object.keys(recipes).map(Number).filter(n=>!which||recipes[n].sections?.length&&!recipes[n].refutation)){
            const q=question(line),t=performance.now();
            try{
                await page.evaluate(async(id)=>{
                    await testRpc('restore',{state:startingState});
                    await testRpc('select',{id});
                    const result=await testRpc('complete',{id,title:id});
                    if(!result.status.verified.includes(id))throw Error('not verified');
                },q.id);
                const ms=Math.round(performance.now()-t);
                times.push([ms,line]);
                if(ms>3000||times.length%25===0)console.log('replayed',times.length,line,ms);
            }catch(e){console.log('ERROR',line,e.message.slice(0,240));fail.push(line)}
        }
        console.log({count:times.length,slow:times.sort((a,b)=>b[0]-a[0]).slice(0,6),fail});
        assert.deepEqual(fail,[]);
    }else{
        const baseline=await rpc('snapshot');
        const workbench=page.frameLocator('#engine');
        const command=async text=>{
            const input=workbench.locator('#action-input');
            await input.fill(text);await input.press('Enter');
        };
        await checkMacroNames(baseline,workbench,command);
        // Exercise the effects of the user's own language, including a
        // clash with the letter used by the guide for excluded middle.
        await select(122);
        await command('meta c p auditx auditx=auditx');
        await command('d d| p ~p');
        assert(!await rpc('check',{id:question(122).id}));
        const prior=(await rpc('snapshot')).current;
        await finish(false);
        assert(!(await rpc('status')).passed.includes(question(122).id));
        assert.deepEqual((await rpc('snapshot')).current.global,prior.global);
        await rpc('restore',{state:baseline});
        const item=name=>workbench.locator('#deduct-list [data-name="'+name+'"]');
        await workbench.locator('[data-shelf="rules"]').click();
        // Original creative folders are part of a fresh notebook. Their
        // generated IDs, layout and fold state must survive a round trip.
        const grouped=baseline,arrD=JSON.parse(baseline.current.fs)[5];
        assert.equal(arrD.length,initFormalSystem(true).arrD.length);
        assert.equal(await item('dRising').count(),0);
        const numbers=item('#数系').locator('button.folder');
        assert.equal(await numbers.innerText(),'▸ #数系 (64)');
        await numbers.click();
        await item('#实数').locator('button.folder').click();
        // The shelf virtualizes long definitions. Scroll to the end of the
        // last folder to bring the two convergence definitions into view.
        const list=workbench.locator('#deduct-list');
        await list.evaluate(el=>{const lane=el.closest('.lane-scroll');lane.scrollTop=lane.scrollHeight});
        await item('dRising').waitFor();
        await list.evaluate(el=>{el.closest('.lane-scroll').scrollTop=0});
        await numbers.click();
        assert.equal(await item('dRising').count(),0);
        await rpc('restore',{state:grouped});
        await command('d .pierce p q');
        assert.equal(JSON.parse((await rpc('snapshot')).current.fs)[6].at(-1)[1][0],'.pierce');
        const native=await rpc('export');
        const imported=await rpc('import',{code:native});
        assert.equal(imported.mode,baseline.current.mode);
        assert(!imported.cheat);
        const old=await rpc('snapshot'),shelf=JSON.parse(old.current.fs);
        delete old.current.hsTable.creativeLibrary;
        const originalShelf=shelf[5];
        const tree=new RuleTree(originalShelf);
        assert.deepEqual(originalShelf,arrD);
        assert.deepEqual(tree.path(tree.nodes.get('dRising')).map(n=>n.title),['规则库','#数系','#实数','dRising']);
        assert(tree.root.children.every(n=>n.children));
        tree.remove(tree.nodes.get('dRising'));
        shelf[5]=tree.serialize();
        old.current.fs=JSON.stringify(shelf);
        await rpc('restore',{state:old});
        const updated=JSON.parse((await rpc('snapshot')).current.fs)[5];
        assert.deepEqual(updated,shelf[5],'导学档缺少版本标记时也不能补回主动删除的规则');
        old.current.hsTable.creativeLibrary=true;
        shelf[5].push('dRising');
        old.current.fs=JSON.stringify(shelf);
        await rpc('restore',{state:old});
        const migrated=await rpc('snapshot');
        assert.deepEqual(JSON.parse(migrated.current.fs)[5],originalShelf);
        // A subsequent intentional move to the root survives a reload.
        migrated.current.fs=old.current.fs;
        await rpc('restore',{state:migrated});
        assert.deepEqual(JSON.parse((await rpc('snapshot')).current.fs)[5],shelf[5]);
        await rpc('restore',{state:baseline});
        await select(505);await finish();
        const first=(await rpc('snapshot')).current;
        await finish();
        const repeated=(await rpc('snapshot')).current;
        assert.equal(first.hsTable.classic.sheets.length,repeated.hsTable.classic.sheets.length);
        assert.equal(first.fs,repeated.fs);
        // A matching formula alone must not authorize replacing a different recording.
        const displaced=structuredClone(await rpc('snapshot'));
        const data=JSON.parse(displaced.current.fs);
        // The continuous plan for 505 reuses the lemma first recorded in 504.
        const stored=data[4].book504L1;
        assert.equal(stored[1],'录制*');
        stored[1]='个人录制*';
        displaced.current.fs=JSON.stringify(data);
        await rpc('restore',{state:displaced});
        await rejectUnchanged(505,/book504L1.*核对或改名/);
        // Replaying while a required built-in is missing must not use a cached answer.
        const noFilter=structuredClone(displaced);
        data[5]=data[5].filter(id=>id!=='.filter');
        noFilter.current.fs=JSON.stringify(data);
        await rpc('restore',{state:noFilter});
        await assert.rejects(rpc('complete',{id:question(505).id,title:'测试'}),/恢复内置规则/);
        await rpc('restore',{state:{...displaced,current:first}});
        await select(1410);await finish();
        await checkOldNotebook(await page.evaluate(async()=>(await import('./app/storage.mjs')).loadBook()));
        await select(1044);await finish();
        const current=await rpc('snapshot');
        assert(!current.zone);
        assert(current.current.tt.includes('ftr'));
        assert(!(await rpc('status')).passed.includes(question(1042).id));
        await checkTypeNames(baseline,workbench,current);
        await rpc('restore',{state:current});
        await finish();
        assert.equal((await rpc('snapshot')).current.tt,current.current.tt);
        await select(337);await finish(false);
        assert(!(await rpc('status')).passed.includes(question(337).id));
        await select(2846);
        const cold=await rpc('snapshot');
        await click('.complete-question');await click('#completion-cancel');await ready();
        assert.deepEqual(await rpc('snapshot'),cold);
        // A refresh during a long calculation preserves even a draft that
        // had not reached the debounce timer when the button was clicked.
        await workbench.locator('#action-input').fill('hyp Fresh');
        await click('.complete-question');
        await page.locator('#proof-progress').waitFor();
        await page.reload();await ready();await bind();
        assert.equal(await workbench.locator('#action-input').inputValue(),'hyp Fresh');
        assert((await rpc('status')).cheat);
        await click('#open-save');await checkSwitch(true);
        await click('#cheat-switch');await ready();
        await click('#open-save');await checkSwitch(false);await click('#save-dialog .close');
        const after=await rpc('status');
        assert(!after.cheat&&after.tools.includes('mcpt'));
        assert.equal(await page.locator('.complete-question').count(),0);
        assert(!after.passed.includes(question(2846).id));
        assert(after.passed.includes(question(505).id));
        await rpc('restore',{state:clean.engine});
        const reset=await rpc('status');
        assert(!reset.cheat&&reset.tools.includes('mcpt'));
        await checkModes(clean);
        console.log('Warning, backup, unlocks, proof, labs, cancellation, reload and restoration passed');
    }
    assert.deepEqual(errors,[]);
}finally{await browser.close()}

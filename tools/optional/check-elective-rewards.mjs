// node tools/optional/check-elective-rewards.mjs [--browser|--groups|--shortcuts]
// The fast pass exercises receipts and the save codec. --browser also submits
// the published solutions through the real survival bridge and opens the
// resulting save in the original game. No personal save is read or written.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {electives,electiveById,offers,lessonShortcuts,hasLessonAccess} from '../../guided/optional/model.mjs';
import {readingOrder} from '../../guided/optional/reading-order.mjs';
import {symmetrySections} from '../../guided/optional/symmetry-chapter.mjs';
import {groupRecords} from '../../guided/engine/group-records.js';
import {newBook} from '../../guided/course/library.mjs';
import {toggleExtras} from './settings-ui.mjs';
import {ledger,credit,checkAccess,transact,buyExtra,keepHistory,restoreHistory,readOptions} from '../../guided/optional/ledger.mjs';
import {initialTools} from '../../guided/course/proof-unlocks.mjs';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {readSavedTable,writeSavedTable} from '../../guided/engine/proof-table.js';

const root=new URL('../../',import.meta.url);
const load=async name=>JSON.parse(await readFile(new URL('guided/data/'+name+'.json',root),'utf8'));
const index=rows=>new Map(rows.flatMap(r=>[r.id,r.hash,r.name??r.id].map(k=>[k,r])));
const catalog=await load('catalog'),tasks=index(catalog),rewards=index(await load('rewards'));
const byLine=new Map(catalog.map(q=>[q.sourceLine,q]));
const enabled=readOptions({enabled:true}),disabled=readOptions({enabled:false});
const view=(wallet,options=enabled,creative=false)=>ledger(wallet,options,creative,rewards,tasks);
const sell=(wallet,id,step)=>transact(wallet,false,rewards,tasks,
    w=>buyExtra(w,view(w),rewards,tasks,id,step),true);
const units=n=>Math.round(n*10);
const codec=new LegacyCodec('survival');
const total=electives.reduce((n,q)=>n+units(q.reward),0);
assert.equal(readingOrder.length,69,'67 lessons and two qualification exercises');
assert.equal(total,units(90900));
assert.deepEqual(new Set(readingOrder.map(q=>q.id)),new Set(electiveById.keys()),'the reader covers every exercise');
assert.equal(electiveById.size,electives.length,'duplicate elective id');
assert.equal(new Set(electives.map(q=>q.sourceLine)).size,electives.length,'duplicate source line');

// Follow the prerequisite graph, not the order of sections in the reader.
// Seed only native completions, then earn elective receipts in order.
const order=[],visiting=new Set(),done=new Set(),nativeIds=new Set();
function visit(id){
    if(Number.isInteger(id)){
        assert(byLine.has(id),'unregistered native prerequisite '+id);
        nativeIds.add(byLine.get(id).id);
        return;
    }
    if(done.has(id))return;
    assert(!visiting.has(id),'cycle through '+id);
    const item=electiveById.get(id)??offers.find(o=>o.id===id);
    assert(item,'unknown prerequisite '+id);
    visiting.add(id);
    for(const p of item.requires)visit(p);
    if(item.any?.length)visit(item.any[0]);
    order.push(item);
    visiting.delete(id);
    done.add(id);
}
for(const q of electives){
    assert(!tasks.has(q.id)&&!byLine.has(q.sourceLine),q.id+' collides with the native catalog');
    assert(byLine.has(q.anchor),q.id+' missing course anchor');
    assert(Number.isFinite(q.reward)&&q.reward>=0,q.id+' invalid reward');
    if(q.option==='algebra')assert.equal(q.reward,0,q.id+' qualification should not earn currency');
    assert(q.ask?.trim()&&q.intro?.trim(),q.id+' missing free question or introduction');
    for(const h of q.hints)assert(h.text?.trim()&&Number.isFinite(h.price)&&h.price>=0,q.id+' invalid hint');
    visit(q.id);
}
// Give the test enough money for every hint. Solvency of a campaign route is
// tested separately by economy.mjs. Use a fractional starting balance too.
const statementTools=new Set(electives.flatMap(q=>q.statementTools??[]));
const oldFlags=[...new Set([...initialTools,...statementTools,...nativeIds,'[set]existing-setting'])];
const seed=[oldFlags,0.3,13,37,1,[],15];
seed[1]+=view(seed).reserve+order.reduce((n,q)=>n+(q.price??0)+(q.hints??[]).reduce((v,h)=>v+h.price,0),0);
function restored(wallet){
    const table={active:true,classic:{index:0,sheets:[{name:'保留的推理表',id:'prior',input:'d mp',rows:[]}]}};
    keepHistory(table,wallet[0],tasks,rewards);
    const decoded=JSON.parse(codec.deserializeStr(codec.serializeStr(JSON.stringify(writeSavedTable(wallet,table)))));
    const saved=readSavedTable(decoded[0]);
    assert.deepEqual(saved,table);
    assert.deepEqual(decoded,wallet);
    // A native map may drop a previous tile and legitimately change money.
    // Its missing history must return once, without rewinding the balance.
    const copy=structuredClone(decoded);
    copy[0]=copy[0].filter(id=>!nativeIds.has(id));
    copy[1]+=7;
    for(let n=0;n<2;n++)restoreHistory(saved,copy[0],tasks,rewards);
    assert.deepEqual([...copy[0]].sort(),[...wallet[0]].sort());
    assert.deepEqual(copy.slice(1),[wallet[1]+7,...wallet.slice(2)]);
    return decoded;
}
// Use explicit short routes here, independent of the graph used to build
// the full campaign. An alternative qualification cannot stand in for a kit.
const groupPrerequisites=new Map([
    ['opt.symmetry.graph',[]],['opt.symmetry.ext',[555,564,565]],['opt.symmetry.right',[]]
]);
function checkRoutes(){
    const state=(lines,owned=[],passed=[],tools=[])=>({enabled:true,lines,owned,passed,tools});
    const access=(id,s)=>checkAccess(electiveById.get(id)??offers.find(o=>o.id===id),s);
    for(const [id,lines] of [['kitZ',[576,763]],['kitQ',[2791,2796,2794]],['kitR',[2848]]]){
        access(id,state(lines));
        for(const skip of lines)assert.throws(()=>access(id,state(lines.filter(n=>n!==skip))),/前置/);
    }
    for(const n of [2844,2845,2846]){
        assert.throws(()=>access('polyR',state([n])),/前置/);
        access('polyR',state([n],['kitR']));
    }
    assert.throws(()=>access('polyR',state([2848],['kitR'])),/前置/);
    for(const d of ['Z','Q']){
        const kit=['kit'+d],test=['opt.test.'+d.toLowerCase()];
        assert.throws(()=>access('poly'+d,state([],kit)),/前置/);
        assert.throws(()=>access('poly'+d,state([],[],test)),/前置/);
        access('poly'+d,state([],kit,test));
    }
    const direct=(id,lines,passed=[])=>access(id,state(lines,[],passed,electiveById.get(id).statementTools));
    direct('opt.pell',[739,743,745]);
    direct('opt.gap',[775]);
    direct('opt.stairs',[1678]);
    for(const id of ['probe','circle','fixed'])direct('opt.'+id,[]);
    for(const id of ['clash','mirror','ticket','sym','relay','assoc'])direct('opt.game.'+id,[1083]);
    direct('opt.game.solve',[1083,1569]);
    direct('opt.game.limit',[1083,1456]);
    for(const [id,additional] of groupPrerequisites){
        const lines=[559,...additional],q=electiveById.get(id);
        assert.deepEqual(new Set(q.requires),new Set(lines),id);
        direct(id,lines);
        for(const skip of lines)assert.throws(()=>direct(id,lines.filter(n=>n!==skip)),/前置/,id);
    }
    for(const [name,reward,prices] of [['graph',200,[40]],['ext',500,[50,80]],
        ['interchange',500,[50,80]],['translation',300,[60]],['samePoint',500,[50,80]],
        ['predict',400,[40,70]],['changePoint',400,[40,70]],['cross',800,[80,140]]]){
        const q=electiveById.get('opt.symmetry.'+name);
        assert.equal(q.reward,reward);
        assert.deepEqual(q.hints.map(h=>h.price),prices);
    }
    for(const [name,prior] of [['unit','right'],['unique','unit'],['existence','unique'],
        ['equation','existence'],['reverse','existence'],['commute','reverse'],['conjugate','existence'],
        ['coset','existence'],['homUnit','existence'],['homInv','homUnit'],['fiber','homInv'],
        ['injective','fiber'],['kernel','fiber'],['subgroup','coset'],['need','subgroup'],
        ['enough','coset'],['indexTwo','subgroup'],['interchange','unit'],['translation','existence'],
        ['samePoint','existence'],['predict','samePoint'],['changePoint','samePoint'],['cross','existence']]){
        const id='opt.symmetry.'+name,last='opt.symmetry.'+prior;
        const path=[...groupPrerequisites.get(last),last];
        groupPrerequisites.set(id,path);
        const q=electiveById.get(id);
        assert.deepEqual(q.requires,[last]);
        direct(id,[559],path);
        assert.throws(()=>direct(id,[559],path.slice(0,-1)),/前置/,id);
    }
    const rb=electives.filter(q=>q.id.startsWith('opt.rb.')&&!['opt.rb.mirror','opt.rb.half'].includes(q.id));
    assert.equal(rb.length,20);
    for(const q of rb)direct(q.id,[],['opt.rb.mirror']);
    assert.throws(()=>direct('opt.rb.half',[],['opt.rb.mirror']),/前置/);
}
checkRoutes();

function checkShortcuts(){
    const group=name=>electiveById.get('opt.symmetry.'+name);
    const wallet=structuredClone(seed);
    assert.deepEqual(lessonShortcuts.map(o=>[o.lesson,o.price]),[
        ['opt.symmetry.unit',500],['opt.symmetry.existence',500]
    ]);
    for(const [name,prior] of [['unit','right'],['existence','unique']]){
        const q=group(name),ability=group(prior),o=lessonShortcuts.find(s=>s.lesson===q.id);
        assert.equal(q.reward,300);
        assert.deepEqual(o.requires,[ability.id]);
        assert.throws(()=>sell(wallet,o.id),/前置/);
        assert.throws(()=>sell(wallet,'shortcut.'+ability.id));
        checkAccess(ability,view(wallet));
        credit(wallet,ability,false);
        const before=structuredClone(wallet);
        const poor=structuredClone(wallet);
        poor[1]=view(poor).reserve+o.price-0.1;
        const unchanged=structuredClone(poor);
        assert.throws(()=>sell(poor,o.id),/预留|留出|不足/);
        assert.deepEqual(poor,unchanged);
        poor[1]+=0.1;
        assert(sell(poor,o.id));
        assert.equal(units(poor[1]),units(view(poor).reserve));
        assert(sell(wallet,o.id));
        assert.equal(units(wallet[1]),units(before[1]-o.price));
        assert.equal(units(wallet[2]),units(before[2]+o.price));
        const state=view(restored(wallet));
        assert.deepEqual(state.passed,view(before).passed);
        assert.deepEqual(state.hints,view(before).hints);
        assert.deepEqual(state.owned,view(before).owned);
        assert(state.shortcuts.includes(q.id)&&hasLessonAccess(q.id,state));
        assert.deepEqual(view(wallet,disabled).shortcuts,state.shortcuts);
        for(const branch of name==='unit'?['interchange']:['translation','samePoint','cross']){
            checkAccess(group(branch),state);
        }
        for(const branch of ['predict','changePoint'])assert.throws(()=>checkAccess(group(branch),state),/前置/);
        const paid=structuredClone(wallet);
        assert.equal(sell(wallet,o.id),false);
        assert.deepEqual(wallet,paid);
        assert.throws(()=>checkAccess(q,view(wallet,disabled)),/开启/);
        const later=structuredClone(wallet);
        checkAccess(q,view(later));
        credit(later,q,false);
        credit(later,q,false);
        assert.equal(units(later[1]),units(wallet[1]+q.reward));
        assert(view(later).passed.includes(q.id));
        credit(before,q,false);
        assert.equal(sell(before,o.id),false,'a completed exercise cannot be charged');
    }
    checkAccess(group('reverse'),view(wallet));
    for(const branch of ['subgroup','need','enough','indexTwo']){
        assert.throws(()=>checkAccess(group(branch),view(wallet)),/前置/);
    }
}
checkShortcuts();

function checkLedger(){
    let wallet=structuredClone(seed);
    for(const q of order){
        const {id}=q;
        if(!q.option){
            assert.equal(sell(wallet,id),true,id);
            continue;
        }
        const state=view(wallet);
        checkAccess(q,state);
        assert.throws(()=>checkAccess(q,view(wallet,disabled)),/开启/,id);
        for(const missing of q.requires){
            const partial=structuredClone(state);
            for(const key of ['lines','owned','passed'])partial[key]=partial[key].filter(k=>k!==missing);
            assert.throws(()=>checkAccess(q,partial),/前置/,id+' without '+missing);
        }
        const creative=structuredClone(wallet);
        credit(creative,q,true);
        assert.deepEqual(creative.slice(1),wallet.slice(1),id+' creative credit');
        assert(!state.passed.includes(id),id+' already credited');
        for(const [step,h] of q.hints.entries()){
            const before=wallet[1]+wallet[2];
            const cost=units(wallet[2]);
            assert.equal(sell(wallet,id,step),true,id);
            assert.equal(units(wallet[2]),cost+units(h.price),id+' hint price');
            assert.equal(units(wallet[1]+wallet[2]),units(before),id+' hint payment');
            const paid=structuredClone(wallet);
            assert.throws(()=>sell(wallet,id,step),/免费重读/,id);
            assert.deepEqual(wallet,paid,id+' repeat hint changed the wallet');
        }
        const before=structuredClone(wallet);
        credit(wallet,q,false);
        const after=structuredClone(wallet);
        assert.equal(units(after[1]),units(before[1])+units(q.reward),id+' first award');
        assert.deepEqual(after.slice(2),before.slice(2),id+' changed native counters');
        assert.deepEqual(after[0].slice(0,before[0].length),before[0],id+' replaced history');
        credit(wallet,q,false);
        assert.deepEqual(wallet,after,id+' repeat award');
        wallet=restored(wallet);
        for(const options of [disabled,enabled]){
            const got=view(wallet,options);
            assert.deepEqual([...got.passed].sort(),[...state.passed,id].sort(),id+' lesson history');
            assert.deepEqual(got.owned,state.owned,id+' tool history');
            assert.equal(got.hints[id],q.hints.length,id+' hint history');
        }
        credit(wallet,q,false);
        assert.deepEqual(wallet,after,id+' award after reading a save');
    }
    assert.equal(view(wallet).passed.length,electives.length);
    assert.equal(units(wallet[1]+wallet[2]),units(seed[1]+seed[2])+total);
    console.log('ledger and codec:',electives.length,'exercises,',total/10,'µg credited once');
}
checkLedger();

// Previously each pair was a single goal with a single set of receipts.
// Read old saves without rewriting the student's notebook or current balance.
for(const [id,reward,prices] of [['opt.rb.table',1200,[350,550]],['opt.rb.chain',500,[125,250]]]){
    const pair=[id,id+'Back'].map(k=>electiveById.get(k));
    assert.equal(pair[0].reward+pair[1].reward,reward);
    assert.deepEqual(pair[0].hints.map((h,i)=>h.price+pair[1].hints[i].price),prices);
    const prefix='[set]learning-opt:1:';
    for(const count of [0,1,2]){
        const old=structuredClone(seed);
        old[0].push(prefix+'opt.rb.mirror',prefix+id,...prices.slice(0,count).map((_,i)=>prefix+id+'.'+i));
        const copy=restored(old);
        for(const q of pair){
            assert(view(copy).passed.includes(q.id));
            assert.equal(view(copy).hints[q.id],count);
            credit(copy,q,false);
            if(count)assert.throws(()=>sell(copy,q.id,0),/免费重读/);
        }
        assert.deepEqual(copy,old);
        if(count<2){
            sell(copy,pair[1].id,count);
            const next=view(restored(copy));
            assert.equal(next.hints[id],count);
            assert.equal(next.hints[id+'Back'],count+1);
        }
    }
    for(const [q,other] of [pair,[...pair].reverse()]){
        const fresh=structuredClone(seed);
        fresh[0].push(prefix+'opt.rb.mirror');
        sell(fresh,q.id,0);
        credit(fresh,q,false);
        const state=view(restored(fresh));
        assert(state.passed.includes(q.id)&&!state.passed.includes(other.id));
        assert.equal(state.hints[q.id],1);
        assert.equal(state.hints[other.id],0);
    }
}

if(['--browser','--groups','--shortcuts'].some(key=>process.argv.includes(key)))await browserCheck();

async function browserCheck(){
    const {answers,borrowedNotes}=await import('../../guided/optional/answers.mjs');
    const {trials}=await import('../../guided/optional/trials.mjs');
    const solution=id=>answers[id]??trials[id];
    const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
    const browser=await chromium.launch({executablePath:process.env.PW_SHELL});
    const errors=[];
    async function open(){
        const page=await browser.newPage();
        page.setDefaultTimeout(120000);
        page.on('pageerror',e=>errors.push(e.message));
        page.on('dialog',dialog=>{errors.push(dialog.message());return dialog.dismiss()});
        await page.route('**/*',r=>{
            const path=new URL(r.request().url()).pathname;
            if(!/^\/(guided|original)\//.test(path))return r.abort();
            return r.fulfill({path:fileURLToPath(new URL(path.slice(1),root)),
                ...(/\.m?js$/.test(path)?{contentType:'text/javascript'}:{})}).catch(()=>r.abort());
        });
        return page;
    }
    async function native(code){
        const p=await open();
        await p.addInitScript(text=>localStorage.setItem('deductrium-save',text),code);
        await p.goto('http://localhost/original/deductrium-main/index.html');
        await p.locator('#loading.hide').waitFor({state:'attached'});
        await p.locator('#progress-btn').click();
        await p.locator('.progress-btns button').first().click();
        const text=await p.locator('#progress-txtarea').inputValue();
        await p.close();
        return text;
    }
    try{
        const p=await open();
        await p.goto('http://localhost/guided/index.html');
        await p.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机'&&!document.body.hasAttribute('aria-busy'));
        const frame=p.frames().find(f=>f.url().includes('workbench.html'));
        const rpc=(action,payload={})=>p.evaluate(message=>new Promise((resolve,reject)=>{
            const requestId=crypto.randomUUID();
            function receive({data}){
                if(data?.requestId!==requestId)return;
                removeEventListener('message',receive);
                if(data.ok)resolve(data.value);
                else reject(Error(data.error));
            }
            addEventListener('message',receive);
            document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
        }),{action,...payload});
        async function waitRows(){
            await frame.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
            assert.deepEqual(await frame.locator('#inhabit-list .error,#inhabit-list .infering').allTextContents(),[]);
        }
        async function classic(blocks){
            for(const commands of blocks){
                await frame.locator('[aria-label="新建推理表"]').click();
                const input=frame.locator('#action-input');
                await input.fill(commands.join('\n'));
                await input.press('Enter');
                assert.equal(await input.inputValue(),'',commands.at(-1)+' '+await frame.locator('#hint').innerText());
            }
        }
        const set=enabled=>rpc('setOption',{enabled});
        const snapshot=()=>rpc('snapshot');
        const status=()=>rpc('status');
        const rules=async()=>JSON.parse((await snapshot()).current.fs);
        async function assertGranted(q){
            const [,,,,records,shelf]=await rules();
            for(const batch of q.fsSetup){
                for(const [name,record] of groupRecords[batch]){
                    assert.equal(records[name]?.[0],record[0],q.id+' missing definition or lemma '+name);
                    assert.equal(shelf.filter(n=>n===name).length,1,q.id+' expected one copy of '+name);
                }
            }
            if(q.id==='opt.symmetry.ext')assert(shelf.includes('.X'),'earned projection rule missing');
        }
        const blank=await snapshot();
        assert.equal(blank.current.mode,'survival');
        const idle=()=>p.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
        async function loadBook(engine,book){
            const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
            await p.locator('#open-save').click();
            await p.locator('#import-file').setInputFiles({name:'entry.json',mimeType:'application/json',buffer:Buffer.from(data)});
            await p.locator('#import-preview button').click();await idle();
        }
        async function shortcutFlow(){
            if(!(await status()).optional.enabled)await toggleExtras(p,true);
            p.setDefaultTimeout(20000);
            const group=name=>electiveById.get('opt.symmetry.'+name);
            const section=symmetrySections.find(s=>s.id==='symmetry-actions'),first=group('right');
            const engine=structuredClone(blank);
            engine.options=enabled;
            engine.current.global=structuredClone(seed);
            delete engine.current.fs;
            delete engine.current.hsTable;
            const w=engine.current.global;
            w[0]=[...new Set([...w[0],...section.questions.flatMap(q=>solution(q.id).tools)])];
            const book={...newBook(),historical:[byLine.get(559).id],section:section.id,question:first.id,preview:true};
            await loadBook(engine,book);
            await assertGranted(first);
            // The same desk stays visible when a locked question is only
            // being previewed. Do not file its contents under both names.
            const download=async()=>{
                await p.locator('#open-save').click();
                const pending=p.waitForEvent('download');
                await p.locator('#export-full').click();
                const saved=JSON.parse(await readFile(await (await pending).path(),'utf8'));
                await p.locator('#save-dialog .close').click();
                return saved;
            };
            const savedDrafts=async()=>(await download()).book.drafts;
            const choose=async q=>{await p.locator('#page .question-row[data-question-id="'+q.id+'"]').click();await idle()};
            const input=p.frameLocator('#engine').locator('#action-input');
            await choose(first);
            await input.fill('d a1 p q');
            const active=await download();
            await toggleExtras(p,false);
            await loadBook(active.engine,active.book);
            const parked=(await download()).book;
            assert.equal(parked.lastOptional,first.id);
            assert.equal(parked.preview,true,'opening a hidden exercise must only preview its anchor');
            assert.equal(parked.drafts[first.id].proof.input,'d a1 p q');
            await toggleExtras(p,true);
            await p.evaluate(id=>location.hash=id,first.id);
            await p.waitForFunction(id=>document.querySelector('#guide-link').hash==='#'+id,first.id);
            await idle();
            assert.equal(await input.inputValue(),'d a1 p q');
            assert(!(await savedDrafts())[parked.question],'a hidden exercise must not overwrite the anchor draft');
            await choose(group('unit'));
            assert.equal(await p.locator('#target .primary').innerText(),'查看前置条件');
            await toggleExtras(p,false);
            const drafts=await savedDrafts();
            assert.equal(drafts[first.id].proof.input,'d a1 p q');
            assert(!drafts[group('unit').id]);
            await toggleExtras(p,true);
            await p.evaluate(id=>location.hash=id,first.id);
            await p.waitForFunction(id=>document.querySelector('#guide-link').hash==='#'+id,first.id);
            await idle();
            await input.fill('');
            await toggleExtras(p,false);
            assert(!(await savedDrafts())[first.id],'a cleared draft must stay cleared');
            await toggleExtras(p,true);
            await loadBook(engine,book);
            const card=q=>p.locator('#page [data-shortcut="'+q.id+'"]');
            for(const [prior,name] of [['right','unit'],['unique','existence']]){
                const ability=group(prior),q=group(name);
                const o=lessonShortcuts.find(o=>o.lesson===q.id);
                await assert.rejects(rpc('buyExtra',{id:o.id}),/前置/);
                assert.equal(await card(q).getByRole('button',{name:/支付/}).count(),0);
                await p.locator('#page .practice-head').getByText('下一道关键题').click();await idle();
                assert.equal((await snapshot()).current.id,ability.id,'follow the next unfulfilled prerequisite');
                assert.equal(await p.locator('#target .setup-lesson').count(),0,'already granted rules need no setup action');
                await classic(solution(ability.id).blocks);
                await p.locator('#target .primary').click();await idle();
                const before=await status();
                assert(before.optional.passed.includes(ability.id),ability.id);
                await assertGranted(q);
                const shortcutRule=q.issuedRule;
                assert(!(await rules())[4][shortcutRule],name+' available before purchase');
                if(name==='existence')await classic([['hyp inv(a)=a $']]);
                await card(q).getByRole('button',{name:/支付/}).click();await idle();
                const after=await status();
                if(name==='existence'){
                    const data=await rules();
                    assert(data[4].dfGinv&&!data[4].dfinv);
                    assert.deepEqual(data[6],[['inv(a)=a',null]]);
                    assert.deepEqual(after.optional.courseWarnings,{});
                }
                assert.equal((await rules())[4][shortcutRule][1],(await rules())[4]['m.GunitL'][1]);
                assert((await card(q).innerText()).includes(shortcutRule));
                await assertGranted(group(name==='unit'?'unique':'reverse'));
                assert.equal(units(after.amount),units(before.amount-o.price));
                assert.equal(units(after.spent),units(before.spent+o.price));
                assert.deepEqual(after.optional.passed,before.optional.passed);
                assert(!after.verified.includes(q.id));
                assert(after.optional.shortcuts.includes(q.id));
                assert.match(await card(q).innerText(),/已购买/);
                assert.equal(units((await rpc('buyExtra',{id:o.id})).amount),units(after.amount));
                if(name==='unit'){
                    // A retained receipt with the rule removed must still
                    // offer a free reclaim, including after reopening a save.
                    const saved=await download();
                    const shelf=JSON.parse(saved.engine.current.fs);
                    delete shelf[4][shortcutRule];
                    shelf[5]=shelf[5].filter(n=>n!==shortcutRule);
                    saved.engine.current.fs=JSON.stringify(shelf);
                    await loadBook(saved.engine,saved.book);
                    assert.match(await card(q).innerText(),/已购买.*待补领/);
                    await p.locator('#page [data-course=unit] [data-claim-rules=unit]').click();
                    await idle();
                    assert((await rules())[4][shortcutRule]);
                    assert.doesNotMatch(await card(q).innerText(),/待补领/);
                    assert.equal((await status()).amount,after.amount);
                    assert.equal((await status()).spent,after.spent);
                    await p.locator('#page .entrance-destinations [data-section="symmetry-product"]').click();
                    assert.equal(await p.locator('#index-title').innerText(),'进入条件');
                    const pending=await p.locator('#index-results .question-row').evaluateAll(rows=>rows.map(el=>el.dataset.questionId));
                    assert.deepEqual(pending,[group('unique').id],'do not demand a second proof of a purchased prerequisite');
                    await p.locator('#library-dialog .close').click();
                }
            }
            assert.equal(await p.locator('#page .practice-head').getByText('下一道关键题').count(),0);
            // Only two proofs and the two shortcuts. Section 10.5 is readable,
            // but its three coset exercises still need their own prerequisites.
            await p.locator('#page .entrance-destinations [data-section="symmetry-product"]').click();
            await idle();
            assert.match(await p.locator('#page [data-course=normal]').innerText(),/已解锁/);
            assert.match(await p.locator('#page [data-course=stable]').innerText(),/未解锁/);
            const rows=p.locator('#page .question-row[data-elective]');
            assert.deepEqual(await rows.evaluateAll(items=>items.map(row=>
                [row.dataset.elective,!!row.querySelector('[data-badge=locked]')])),[
                [group('need').id,true],[group('enough').id,true],
                [group('indexTwo').id,true],[group('cross').id,false]
            ]);
            await assertGranted(group('cross'));
            const shelf=(await rules())[4];
            for(const name of ['m.Ccriterion','m.Hsubgroup','m.Cright','m.KerSubset'])
                assert(!shelf[name],name+' should not come with the normal subgroup definition');
            // The purchases must reach the original edition even if the
            // learner has never selected a lesson that uses the results.
            const before=await status();
            const code=await native(await rpc('export'));
            await rpc('restore',{state:blank});
            const imported=await rpc('import',{code});
            assert.deepEqual(imported.optional.shortcuts,before.optional.shortcuts);
            assert.deepEqual(imported.optional.passed,before.optional.passed);
            assert.equal(imported.amount,before.amount);
            await set(true);
            const current=group('reverse');
            await assertGranted(current);
            await rpc('select',{id:current.id});
            assert.equal((await rpc('setupLesson',{id:current.id})).added,0);
            // A reader can consult the group axioms while solving a later
            // exercise. A full backup must preserve both selections.
            await loadBook(await snapshot(),{...book,question:current.id});
            assert.equal((await snapshot()).current.id,current.id);
            assert.equal(await p.locator('#page h1').innerText(),section.title);
            for(const {lesson:id} of lessonShortcuts){
                const previous=await rpc('select',{id});
                assert(!previous.verified.includes(id));
                assert.equal(await rpc('check',{id}),false,id+' purchase is not a recording');
                const {issuedRule:rule,reward}=electiveById.get(id);
                const premises=['hyp Group(g,m,e) $','hyp a@g $'];
                await classic([[...premises,'d '+rule+' 0 1','m Copy'+rule]]);
                assert.equal(await rpc('check',{id}),true,id+' recorded with the purchased rule');
                const paid=await status();
                assert(paid.verified.includes(id)&&paid.optional.passed.includes(id));
                assert.equal(units(paid.amount),units(previous.amount+reward));
                await classic([[...premises,'d Copy'+rule+' 0 1','m Indirect'+rule]]);
                assert.equal(await rpc('check',{id}),true);
                await classic(solution(id).blocks);
                assert.equal(await rpc('check',{id}),true,id+' later proof');
                assert.equal(await rpc('check',{id}),true,id+' repeat proof');
                assert.equal(units((await status()).amount),units(paid.amount),'reward must only be paid once');
            }
            assert.deepEqual(errors,[]);
            console.log('Both chapter shortcuts: proof gates, purchase, native round trip and later awards OK');
        }
        if(process.argv.includes('--shortcuts'))return await shortcutFlow();
        const groupsOnly=process.argv.includes('--groups');
        const scope=groupsOnly?electives.filter(q=>q.fsSetup):electives;
        // Previewing a locked lesson must never allow submission or hint purchase.
        for(const {id} of scope)await assert.rejects(rpc('select',{id,preview:true}),/开启/);
        await p.locator('#open-save').click();
        assert(await p.locator('#open-extras').isHidden());
        await p.locator('#optional-switch').click();
        await p.locator('#optional-confirm').click();
        await p.locator('#optional-switch[aria-checked=true]').waitFor();
        await p.locator('#open-extras').click();
        const listed=await p.locator('#optional-content [data-elective]').evaluateAll(items=>items.map(b=>b.dataset.elective));
        assert.deepEqual(listed,readingOrder.map(q=>q.id),'course menu including qualifications in reading order');
        await p.locator('#optional-sheet .close').click();
        const pristine=await status();
        for(const q of scope){
            const {id}=q;
            await assert.rejects(rpc('select',{id}),/前置/,id);
            await rpc('select',{id,preview:true});
            await assert.rejects(rpc('check',{id}),/前置/,id);
            if(q.hints.length)await assert.rejects(rpc('buyExtra',{id,step:0}),/前置/,id);
        }
        assert.deepEqual((await snapshot()).current.global,blank.current.global);
        assert.deepEqual((await status()).optional,pristine.optional);
        assert(!(await rules())[4].dvFn,'locked previews added the mapping definition');

        // Earning the entrance with the option switched off does not
        // install anything. Switching it on needs no exercise selection.
        const pending=structuredClone(blank),right=electiveById.get('opt.symmetry.right');
        pending.current.global[0].push(byLine.get(559).id,...right.statementTools);
        await rpc('restore',{state:pending});
        assert(!(await rules())[4].dvGroup);
        const closed=await snapshot(); // includes recovered native achievements
        await set(true);
        await assertGranted(right);
        const unlocked=await snapshot();
        assert.deepEqual(unlocked.current.global,closed.current.global);
        assert.equal(unlocked.current.id,closed.current.id);
        assert(!JSON.parse(unlocked.current.fs)[4]['m.GinvR'],'opening the course supplied a solution');
        for(const on of [false,true]){
            await set(on);
            assert.deepEqual((await rules())[5],JSON.parse(unlocked.current.fs)[5]);
        }

        // A native student may already have earned the projections and
        // pruned the required definitions from the visible shelf. Keep
        // those edits until the student explicitly asks to recover them.
        const ext=electiveById.get('opt.symmetry.ext'),pruned=structuredClone(blank);
        pruned.options=enabled;
        pruned.current.global[0].push(...ext.requires.map(n=>byLine.get(n).id),...ext.statementTools);
        await loadBook(pruned,{...newBook(),historical:ext.requires.map(n=>byLine.get(n).id),
            section:'symmetry-maps',question:ext.id});
        await p.locator('#page [data-question-id="'+ext.id+'"]').first().click();await idle();
        const editedShelf=(await rules())[5];
        for(const name of ['dX','d()pr','.X'])assert(!editedShelf.includes(name),name+' was deliberately removed');
        const beforeRecovery=await snapshot();
        const recover=p.locator('#target .setup-lesson');
        assert.equal(await recover.count(),1,'missing projection should offer recovery');
        await recover.click();await idle();
        await assertGranted(ext);
        assert.equal(await recover.count(),0,'no duplicate action after recovery');
        assert.deepEqual((await snapshot()).current.global,beforeRecovery.current.global);

        // Try every lesson out of order. No completion or tool from a
        // previous iteration may disguise a hidden prerequisite.
        for(const q of scope.filter(q=>q.option==='courses')){
            const {id}=q;
            const state=structuredClone(blank);
            state.options=enabled;
            // Rebuild the shelf from the native rewards below, rather
            // than passing an unrelated three-rule shelf as a user edit.
            if(q.fsSetup){
                delete state.current.fs;
                delete state.current.hsTable;
            }
            const required=q.fsSetup?[559,...groupPrerequisites.get(id)]:q.requires;
            state.current.global[0].push(...q.statementTools,...required.map(k=>Number.isInteger(k)?
                byLine.get(k).id:'[set]learning-opt:1:'+k));
            if(id==='opt.game.solve'||id==='opt.stairs'){
                const name=id==='opt.game.solve'?'Fin':'Combin';
                const definition=answers[id].prior.flatMap(p=>p.blocks.flat()).find(s=>s.startsWith(name+' := '));
                assert(definition,id);
                state.current.tt=JSON.stringify([definition]);
                if(name==='Fin')state.current.global[0].push('ttindnat');
            }
            await rpc('restore',{state});
            if(q.fsSetup)await assertGranted(q);
            if(id==='opt.symmetry.samePoint'){
                const data=await rules();
                assert(data[4].dvAction&&data[4]['m.ActMul']);
                assert(!data[4]['m.ActSame'],'the criterion is earned by solving the first action problem');
            }
            await rpc('select',{id});
            if(q.setup?.length){
                await rpc('setupLesson',{id});
                await waitRows().catch(error=>{throw Error(id+' failed to install notation',{cause:error})});
            }
            if(q.fsSetup?.length){
                const result=await rpc('setupLesson',{id});
                assert.equal(result.added,0,id+' should already have all prerequisites');
                assert(result.existing>0,id);
            }
            assert.equal(await rpc('check',{id}),false,id+' no solution in the given definitions');
        }
        console.log(scope.filter(q=>q.option==='courses').length,'independent entries with statement tools, definitions and no solutions');

        // Retain the same wallet across questions. Normally each answer
        // starts in isolation. Keep the last two branches in one notebook
        // to check that the action lemmas do not disturb the kernel proofs.
        const chain=groupsOnly?['fiber','injective','kernel','samePoint','predict','changePoint']
            .map(key=>'opt.symmetry.'+key):[];
        const chainTools=chain.flatMap(id=>solution(id).tools);
        let wallet=structuredClone(seed);
        // This test wallet accumulates permissions, including the ones needed
        // by earlier notes when they are reopened after a native round trip.
        wallet[0]=wallet[0].filter(t=>!statementTools.has(t));
        const paid=[],passed=[];
        let last,notes;
        for(const q of order){
            if(groupsOnly&&!q.fsSetup)continue;
            if(!q.option){paid.push(q);continue}
            const {id}=q,a=solution(id);
            assert(a?.blocks?.length&&a.tools,id+' has no published answer');
            const keep=chain.indexOf(id)>0;
            const state=keep?await snapshot():structuredClone(blank);
            state.options=enabled;
            state.current.global=structuredClone(wallet);
            state.current.global[0]=[...new Set([...wallet[0],...a.tools,...(id===chain[0]?chainTools:[])])];
            if(notes&&q.kind!=='t')state.current.tt=notes;
            if(!keep){
                delete state.current.fs;
                delete state.current.hsTable;
            }
            await rpc('restore',{state});
            if(q.fsSetup)await assertGranted(q);
            for(const item of paid.splice(0))await rpc('buyExtra',{id:item.id});
            const first=await rpc('select',{id});
            assert(!first.optional.passed.includes(id),id);
            if(q.kind==='t')await waitRows();
            assert.equal(await rpc('check',{id}),false,id+' blank workspace accepted');
            assert.equal((await status()).amount,first.amount,id+' issued credit on failure');
            if(q.hints.length){
                const read=await rpc('buyExtra',{id,step:0});
                assert.equal(units(read.amount),units(first.amount)-units(q.hints[0].price),id+' hint cost');
                await assert.rejects(rpc('buyExtra',{id,step:0}),/免费重读/,id);
            }
            const prior=(a.prior??[]).flatMap(s=>s.blocks);
            if(q.kind==='t'){
                const ready=await snapshot();
                const uses=borrowedNotes(a).flatMap(note=>note.rows);
                const name={'opt.stairs':'Combin','opt.game.solve':'Fin'}[q.id];
                if(name){
                    // A receipt, even with the previous notes, is not a
                    // substitute for the definition now used by the goal.
                    const wrong=name==='Fin'?'Fin := Ln:nat.False':'Combin := Ln:nat.Lk:nat.1';
                    ready.current.tt=JSON.stringify([...prior.flat().filter(row=>!row.startsWith(name+' :=')),wrong]);
                    await rpc('restore',{state:ready});
                    await frame.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
                    const rejected=await rpc('check',{id,explain:true});
                    assert.equal(rejected.passed,false);
                    assert.match(rejected.reason,new RegExp(name+' .*应算得'));
                    assert(!(await status()).optional.passed.includes(id));
                }
                ready.current.tt=JSON.stringify([...prior.flat(),...q.setup,...uses,...a.blocks.flat()]);
                await rpc('restore',{state:ready});
                await waitRows();
            }else await classic([...prior,...a.blocks]);
            const before=await status();
            assert.equal(await rpc('check',{id}),true,id+' first submission');
            const after=await status();
            passed.push(id);
            assert.equal(units(after.amount),units(before.amount)+units(q.reward),id+' real award');
            assert.equal(after.spent,before.spent,id);
            assert.deepEqual(after.passed,before.passed,id+' changed native passes');
            assert.deepEqual([...after.optional.passed].sort(),[...passed].sort(),id);
            assert(after.verified.includes(id),id+' not verified');
            assert.equal(await rpc('check',{id}),true,id+' repeat submission');
            const saved=await snapshot();
            if(q.kind==='t')notes??=saved.current.tt;
            assert.equal(saved.current.global[1],after.amount,id+' credited twice');
            const back=await rpc('restore',{state:saved});
            // The bridge immediately rechecks recorded group rules. Other
            // exercises remain historical until the next manual submission.
            assert.equal(back.verified.includes(id),!!q.fsSetup,id+' verification after reload');
            for(const prior of chain.slice(0,chain.indexOf(id)+1))
                assert(back.verified.includes(prior),id+' lost the recording for '+prior);
            assert.deepEqual(back.optional,after.optional,id+' lost history');
            if(q.kind==='t')await waitRows();
            assert.equal(await rpc('check',{id}),true,id+' recheck after restore');
            wallet=(await snapshot()).current.global;
            assert.deepEqual(wallet,saved.current.global,id+' changed ledger on recheck');
            // Check that the group definitions and an active proof sheet
            // survive a native save, independently of the sample below.
            if(id==='opt.symmetry.ext'||id==='opt.symmetry.indexTwo'||id==='opt.symmetry.cross'){
                const code=await native(await rpc('export'));
                await rpc('restore',{state:blank});
                const back=await rpc('import',{code});
                assert.deepEqual([back.amount,back.spent],[after.amount,after.spent]);
                assert.deepEqual(back.optional.passed,after.optional.passed);
                await set(true);
                await rpc('select',{id});
                assert.equal((await rpc('setupLesson',{id})).added,0,id+' lost a prerequisite rule');
                assert.equal(await rpc('check',{id}),true,id+' after native export');
                assert.equal((await status()).amount,after.amount,id+' duplicate reward after native export');
            }
            assert.deepEqual(errors,[]);
            console.log(id,'first, repeated, restored:',q.reward,'µg');
            last=id;
        }
        const all=await set(false);
        assert.equal(all.optional.enabled,false);
        assert.equal(units(all.amount+all.spent),units(seed[1]+seed[2])+scope.reduce((n,q)=>n+units(q.reward),0));
        await assert.rejects(rpc('select',{id:last}),/开启/);
        const state=await snapshot();
        const code=await native(await rpc('export'));
        // Import into a clean account so missing receipts cannot be supplied
        // from memory. Settings are local and should remain off.
        await rpc('restore',{state:blank});
        const back=await rpc('import',{code});
        assert.equal(back.optional.enabled,false);
        assert.deepEqual([back.amount,back.spent],[all.amount,all.spent]);
        for(const key of ['passed','owned','hints'])assert.deepEqual(back.optional[key],all.optional[key],key);
        for(const id of all.passed)assert(back.passed.includes(id),id+' lost native history');
        const imported=(await snapshot()).current;
        assert(imported.global[0].includes('[set]existing-setting'),'lost pre-existing setting');
        if(notes)assert(JSON.parse(state.current.tt).length>0,'the native round trip should include existing notes');
        assert.deepEqual(JSON.parse(imported.tt),JSON.parse(state.current.tt));
        // The type notebook starts replay only when its workspace is opened.
        await rpc('layer',{layer:'tt'});
        await waitRows();
        await set(true);
        for(const id of chain){
            await rpc('select',{id});
            assert.equal(await rpc('check',{id}),true,id+' lost after native export');
        }
        await rpc('select',{id:last});
        assert.equal(await rpc('check',{id:last}),true,last+' recheck after native export');
        assert.equal((await status()).amount,all.amount);
        assert.deepEqual(errors,[]);
        console.log('survival workbench, hidden settings and original game round trip:',passed.length,'exercises');
        await shortcutFlow();
    }finally{await browser.close()}
}

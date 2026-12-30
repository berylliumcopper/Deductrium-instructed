// node tools/optional/check-algebra-paths.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {naturalGate} from '../../guided/optional/model.mjs';
import {trials} from '../../guided/optional/trials.mjs';
import {requiredProofTools} from '../../guided/course/proof-unlocks.mjs';
import {allTolls} from '../../guided/course/economy.mjs';
import {toggleExtras} from './settings-ui.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url),errors=[];
const catalog=JSON.parse(await readFile(new URL('guided/data/catalog.json',root),'utf8'));
const browser=await chromium.launch();
const plain=s=>s.replace(/[()\s]/g,'');
const rpc=(page,action,data={})=>page.evaluate(msg=>new Promise((resolve,reject)=>{
    const requestId=crypto.randomUUID();
    function reply({data}){
        if(data.requestId!==requestId)return;
        removeEventListener('message',reply);
        if(data.ok)resolve(data.value);else reject(Error(data.error));
    }
    addEventListener('message',reply);
    document.getElementById('engine').contentWindow.postMessage({source:'guided-book',requestId,...msg},location.origin);
}),{action,...data});

async function book(lines,tools=[]){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900}});
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
        const path=new URL(route.request().url()).pathname;
        if(!path.startsWith('/guided/'))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(path.slice(1),root)),
            ...(/\.m?js$/.test(path)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    await page.goto('http://localhost/guided/index.html');
    const idle=()=>page.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
    await page.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机');
    const snap=()=>rpc(page,'snapshot'),status=()=>rpc(page,'status');
    const state=await snap(),wallet=state.current.global;
    const done=lines.map(line=>catalog.find(q=>q.sourceLine===line));
    wallet[0]=[...new Set([...wallet[0],...done.map(q=>q.id),...done.flatMap(requiredProofTools),'macro','hyp',...tools])];
    wallet[1]=100000;
    delete state.current.fs;delete state.current.hsTable;
    await rpc(page,'restore',{state});
    await toggleExtras(page,true);
    const menu=page.locator('#optional-content');
    async function open(domain){
        if(!await page.locator('#optional-sheet').isVisible()){
            await page.locator('#open-save').click();
            await page.locator('#open-extras').click();
        }
        await menu.locator('[data-domain="'+domain+'"]').click();
    }
    const offer=id=>menu.locator('[data-offer="'+id+'"]');
    async function buy(id,price){
        const before=await status();
        await offer(id).getByRole('button',{name:/支付 .*取得/}).click();
        await idle();
        const after=await status();
        assert.equal(after.amount,before.amount-price,id);
        assert.ok(after.optional.owned.includes(id));
        assert.equal((await rpc(page,'buyExtra',{id})).amount,after.amount);
    }
    async function use(text){
        if(await page.locator('#optional-sheet').isVisible())await page.locator('#optional-sheet .close').click();
        if(!await page.locator('#engine').isVisible())await page.locator('button[data-layer=fs]').click();
        await rpc(page,'layer',{layer:'fs'});
        const frame=page.frameLocator('#engine'),input=frame.locator('#action-input');
        await input.fill(text);await input.press('Enter');
        const current=(await snap()).current;
        assert.equal(await input.inputValue(),'',text+' '+await frame.locator('#hint').innerText());
        return JSON.parse(current.fs)[6];
    }
    async function example(domain,expected,steps){
        const how=offer('kit'+domain).locator('details').filter({hasText:'怎样用加法交换律'});
        await how.locator('summary').click();
        const text=await how.locator('code').innerText();
        assert.equal(text.split('\n').length,steps,text);
        const rows=await use(text);
        assert.equal(rows.length,steps,text);
        assert.equal(plain(rows.at(-1)[0]),plain(expected),text);
        await use('clear');
    }
    return {page,open,buy,offer,use,example,status};
}

async function withoutMetarules(){
    // Buy the packs out of chapter order, before buying inverse deduction
    // or the natural pack. Execute exactly the example rendered by the book.
    const {page,open,buy,example,offer,status,use}=await book([576,763,2791,2796,2794,2848,2844,712,715,719,720,721,722,735]);
    assert.ok(!(await status()).optional.tools.includes('midt'));
    for(const [d,cost] of [['Q',8000],['R',10000],['Z',5000]]){
        await open(d);
        await buy('kit'+d,cost);
        if(d!=='R')await assert.rejects(rpc(page,'buyExtra',{id:'poly'+d}),/前置/);
        else await buy('polyR',10000);
        await example(d,'i@'+d+'>j@'+d+'>i+j=j+i',5);
    }
    await open('N');
    await buy('kitN',naturalGate.cost);
    await buy('polyN',5000);
    await example('N','a@N>b@N>a+b=b+a',1);
    await open('N');
    const input=await offer('polyN').locator('form code').innerText();
    assert.equal((await use(input)).at(-1)[0],'(Va:(Vb:((a@N)>((b@N)>(((a+b)*(a+b))=(((a*a)+((2*a)*b))+(b*b)))))))');
    const before=await status();
    await toggleExtras(page,false);
    await assert.rejects(rpc(page,'polynomial',{domain:'N',equation:'5+7=7+5'}),/开启/);
    const saved=await use('d PolyN');
    assert.deepEqual(saved[1],saved[0]);
    await toggleExtras(page,true);
    assert.equal((await status()).amount,before.amount);
    assert.deepEqual((await status()).optional.owned,before.optional.owned);
    const {record}=await rpc(page,'polynomial',{domain:'N',equation:'5+7=7+5'});
    assert.equal(plain(record.target),'5@N>7@N>5+7=7+5');
    await assert.rejects(rpc(page,'polynomial',{domain:'N',equation:'5+7=12'}));
    const gate=allTolls.find(t=>t.sourceLine===766);
    const withNumbers=await rpc(page,'purchase',{gateId:gate.id});
    assert.equal(withNumbers.amount,before.amount-gate.cost);
    assert.ok(withNumbers.optional.computers.includes('N'));
    const again=await rpc(page,'polynomial',{domain:'N',equation:record.equation});
    assert.deepEqual(again.record,record);
    assert.equal(again.status.optional.library.polys.length,withNumbers.optional.library.polys.length);
    const merged=await rpc(page,'polynomial',{domain:'N',equation:'5*x+7*x=12*x'});
    assert.equal(plain(merged.record.target),'Vx:5@N>x@N>7@N>5*x+7*x=12*x');
    await page.close();
}

async function alternateGrants(){
    // mcpt grants both mct and midt, while met grants mcvt. Neither
    // entitlement should require a second purchase under another spelling.
    const {open,buy,example,page}=await book([576,763],['1st','met','mcpt','mdt','mcmt']);
    await open('N');
    await buy('kitN',naturalGate.cost);
    await example('N','5@N>7@N>5+7=7+5',1);
    await open('Z');
    await buy('kitZ',5000);
    await example('Z','i@Z>j@Z>i+j=j+i',3);
    await page.close();
}

async function qualification(d){
    const id='opt.test.'+d.toLowerCase(),trial=trials[id];
    const lines=d==='Q'?[2791,2796,2794]:[576,763];
    const {page,open,use,status,offer}=await book(lines,[...trial.tools,'dZn','dZop']);
    if(d==='Q')await use('d a1 A B\nm kQOne');
    const paid=await rpc(page,'buyExtra',{id:'kit'+d});
    const names=paid.optional.library.kits[d];
    if(d==='Q')assert.equal(names.kQOne,'kQOne_2');
    const purchase=()=>rpc(page,'buyExtra',{id:'poly'+d});
    await rpc(page,'select',{id});
    await assert.rejects(purchase(),/前置/);
    for(const lines of trial.blocks){
        await page.frameLocator('#engine').getByRole('button',{name:'新建推理表'}).click();
        const text=lines.join('\n');
        await use(d==='Q'?text.replaceAll('kQOne,',names.kQOne+','):text);
    }
    assert.equal(await rpc(page,'check',{id}),true);
    assert.equal((await status()).amount,paid.amount);
    const ready=await purchase();
    assert.equal(ready.amount,paid.amount-(d==='Q'?10000:5000));
    assert.ok(!ready.optional.owned.includes('kitN'));
    await toggleExtras(page,false);
    await toggleExtras(page,true);
    await open(d);
    const panel=offer('poly'+d);
    const form=await panel.locator('form code').innerText();
    if(d==='Q'){
        const details=panel.locator('details').filter({hasText:'生成的定理有哪些前提'});
        await details.locator('summary').click();
        const member=(await details.innerText()).match(/d kQOne_2/)[0];
        const rows=await use(form);
        assert.match(plain(rows.at(-1)[0]),/^Va:Vk:Vb:a@Q>k@Q>b@Q>1q@Q>/);
        assert.equal(plain((await use(member)).at(-1)[0]),'1q@Q');
    }else{
        const coefficient=(await panel.locator('form').innerText()).match(/\+5\*x\+\+7\*x=\+12\*x/)[0];
        assert.ok(!ready.optional.computers.includes('N'));
        assert.equal(plain((await use('poly Z '+coefficient)).at(-1)[0]),'Vx:+5@Z>x@Z>+7@Z>'+coefficient);
    }
    await page.close();
}

try{
    await withoutMetarules();
    await alternateGrants();
    await qualification('Q');
    await qualification('Z');
    assert.deepEqual(errors,[]);
    console.log('Survival arithmetic pack examples, alternate tools, purchase order and toggles passed.');
}finally{await browser.close()}

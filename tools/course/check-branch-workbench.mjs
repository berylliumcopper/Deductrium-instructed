// Run each branch in a separate, empty survival workbench. All currency,
// receipts and metarules come from the ordinary select/check/purchase actions.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {branchPath} from './branch-path.mjs';
import {assembleSolutions} from '../../guided/solutions/catalog.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',root),'utf8'));
const catalog=await json('data/catalog'),proofs=await json('content/classic-walkthroughs');
const idFor=line=>catalog.find(q=>q.sourceLine===line).id;
const library=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const rewards=await json('data/rewards'),solutions=assembleSolutions([],{},proofs);
const paths=[153,193].map(exit=>[exit,branchPath({library,catalog,rewards,solutions},exit)]);
const browser=await chromium.launch();
try{
    for(const version of ['deductrium-main','deductrium-20261212/deductrium-main'])
        await checkNativePack(version);
    for(const [exit,path] of paths)await checkBranch(exit,path);
}finally{await browser.close()}

// The original map sells .prop behind the 101 µg gate. Use the same
// walkthrough and #d gate as the guided run, including the final recording.
async function checkNativePack(version){
    const original=new URL('../original/'+version+'/',root);
    const page=await browser.newPage({locale:'zh-CN'});
    page.on('dialog',dialog=>dialog.type()==='confirm'?dialog.accept():dialog.dismiss());
    await page.route('**/*',route=>{
        const {origin,pathname}=new URL(route.request().url());
        if(origin!=='http://localhost')return route.abort();
        return route.fulfill({path:fileURLToPath(new URL('.'+pathname,original)),
            contentType:pathname.endsWith('.js')?'text/javascript':undefined}).catch(()=>route.abort());
    });
    await page.goto('http://localhost/index.html');
    const result=await page.evaluate(async ({id,plain,commands})=>{
        const {Game}=await import('./js/game.js');
        const game=new Game(),world=game.hyperGui.world,gui=game.fsGui;
        const pass=key=>world.onPassGate(key,world.getBlock(key),key);
        const grant=key=>world.onGetReward(world.getNamedBlockHash(key),world.getBlock(key),false);
        const enter=command=>{
            gui.actionInput.value=command;
            gui.cmd.actionInputKeydown({key:'Enter'});
        };
        for(const key of ['dL','macro','hyp','neg'])grant(key);
        const available=!!gui.getDeduction('.>TF');
        game.addDeductriums(101);
        const paid=pass('2,1');
        if(paid)grant('.prop');
        const bought=pass(id);
        let applied;
        for(const command of commands){
            if(command.startsWith('m '))applied=pass(id);
            enter(command);
        }
        const macro=gui.formalSystem.deductions[commands.at(-1).slice(2)];
        const recorded=pass(id),empty=pass(plain);
        enter('d .i b');
        const proved=pass(plain);
        enter('clear');
        grant('kit+*');
        enter('d .+s a b');
        enter('inln 0');
        const rows=gui.formalSystem.propositions;
        return {available,paid,balance:game.deductriums,bought,applied,recorded,
            steps:macro?.steps.map(s=>s.deductionIdx),empty,proved,expanded:rows.length,
            conclusion:gui.cmd.astparser.stringifyTight(rows.at(-1).value)};
    },{id:idFor(117),plain:idFor(38),commands:proofs[117][0].commands});
    assert.deepEqual(result,{available:false,paid:true,balance:0,bought:false,applied:false,
        recorded:true,steps:['.>TF'],empty:false,proved:true,expanded:21,
        conclusion:'(a@N)>((b@N)>((a+b)=(b+a)))'},version);
    await page.close();
}

async function checkBranch(exit,path){
    const page=await browser.newPage({viewport:{width:1300,height:850}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://localhost/**',route=>{
        const {pathname}=new URL(route.request().url());
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<iframe src="/workbench.html" width="1250" height="800"></iframe>'});
        return route.fulfill({path:fileURLToPath(new URL('.'+pathname,root)),contentType:pathname.endsWith('.mjs')?'text/javascript':undefined});
    });
    await page.goto('http://localhost/');
    const frame=page.frameLocator('iframe'),input=frame.locator('#action-input');
    await frame.locator('#panel-1.show').waitFor();
    const rpc=(action,args={})=>page.evaluate(({action,args})=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        function receive({data}){
            if(data?.requestId!==requestId)return;
            removeEventListener('message',receive);
            data.ok?resolve(data.value):reject(Error(data.error));
        }
        addEventListener('message',receive);
        frames[0].postMessage({source:'guided-book',action,requestId,...args},location.origin);
    }),{action,args});
    const purchase=gateId=>rpc('purchase',{gateId});
    const newSheet=()=>frame.getByRole('button',{name:'新建推理表'}).click();
    const submit=async text=>{await input.fill(text);await input.press('Enter')};
    let rows=0;
    const recorded=new Map();
    async function prove(n){
        const id=idFor(n),before=await rpc('select',{id});
        assert(!before.metarules.includes('cpt'));
        if(n===117)assert.equal(await rpc('check',{id}),false,'仅购买命题逻辑包不能通过规则题');
        for(const sheet of proofs[n]){
            const macro=sheet.commands.at(-1);
            if(macro.startsWith('m ')){
                if(recorded.has(macro)){
                    assert.deepEqual(sheet.commands,recorded.get(macro),'同名引理的命令不一致 '+macro);
                    continue;
                }
                recorded.set(macro,sheet.commands);
            }
            if(rows)await newSheet();
            if(n===117){
                await submit(sheet.commands.slice(0,-1).join('\n'));
                assert.equal(await rpc('check',{id}),false,'还没有录成规则');
                await submit(macro);
            }else await submit(sheet.commands.join('\n'));
            const halted=frame.getByText(/停在第\s*\d+\s*条/);
            if(await halted.count())assert.fail('第 '+n+' 题录入失败 '+await halted.first().innerText());
            rows+=sheet.commands.length;
        }
        assert.equal(await rpc('check',{id}),true,'未通过 '+n);
        if(n===117){
            const records=JSON.parse((await rpc('snapshot')).current.fs)[4];
            assert.deepEqual(records.guide117[2].map(step=>step[0]),['.>TF']);
        }
    }
    assert.equal((await rpc('status')).amount,0);
    for(const step of path.steps){
        for(const gate of step.purchases){
            const state=await purchase(gate.id);
            assert.equal(state.amount,gate.balanceAfter,gate.title);
        }
        await prove(step.sourceLine);
        assert.equal((await rpc('status')).amount,step.balanceAfter,'余额 '+step.sourceLine);
    }
    // Afford the price first. Leave K incomplete in one run, L in the other.
    assert(recorded.has('m guide117'));
    const blocked=await rpc('status');
    assert(blocked.amount>=130);
    await assert.rejects(purchase(path.automatic.id),/前置/);
    assert.deepEqual(await rpc('status'),blocked);
    await prove(path.last);
    const before=await rpc('status');
    const paid=await purchase(path.automatic.id);
    assert(paid.metarules.includes('cpt'));
    assert.equal(paid.amount,before.amount-path.automatic.cost);
    assert.equal(paid.spent,path.state.spent+path.automatic.cost);
    assert.equal((await purchase(path.automatic.id)).amount,paid.amount);

    // Use a fresh goal to distinguish recording the rule from applying it.
    const id=idFor(51);
    await rpc('select',{id});
    await newSheet();
    await submit('mcpt $0>($1>$0) branchProof');
    assert.equal(await rpc('check',{id}),false);
    await submit('d branchProof a a');
    assert.equal(await rpc('check',{id}),true);
    assert.deepEqual(errors,[]);
    console.log('出口 '+exit+'，'+paid.passed.length+' 题，'+rows+' 条命令，支出 '+paid.spent+' µg，余额 '+paid.amount+' µg。');
    await page.close();
}

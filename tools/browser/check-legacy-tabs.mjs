import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {readSavedTable,writeSavedTable} from '../../guided/engine/proof-table.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url);
const origin='http://localhost';
const fixture='/tools/fixtures/hs2-notebook.html';
const codec=new LegacyCodec('survival');
const separator='-(=)-';
const mime={html:'text/html',js:'text/javascript',mjs:'text/javascript',json:'application/json',css:'text/css'};
const parts=code=>codec.deserializeStr(code).split(separator);
const table=code=>readSavedTable(JSON.parse(parts(code)[0])[0]);

function withNotebook(code,notebook,keepClassic){
    const fields=parts(code),global=JSON.parse(fields[0]);
    const saved=keepClassic?readSavedTable(global[0]):{active:true};
    fields[0]=JSON.stringify(writeSavedTable(global,{...saved,notebook}));
    return codec.serializeStr(fields.join(separator));
}

const browser=await chromium.launch();
const errors=[];
async function open(path,init){
    const page=await browser.newPage({viewport:{width:1420,height:850}});
    page.setDefaultTimeout(10000);
    function report(error){errors.push(error);console.error(error)}
    page.on('pageerror',error=>report(error.stack||error.message));
    page.on('dialog',dialog=>{
        if(dialog.type()==='confirm'&&dialog.message().startsWith('关闭「'))return dialog.accept();
        report('Unexpected dialog: '+dialog.message());
        return dialog.dismiss();
    });
    await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        const path=url.pathname;
        const file=path===fixture||path.startsWith('/original/')?path.slice(1):'guided'+path;
        const contentType=mime[path.split('.').at(-1)];
        return route.fulfill({path:fileURLToPath(new URL(file,root)),
            ...(contentType?{contentType:contentType+';charset=utf-8'}:{})}).catch(()=>route.abort());
    });
    if(init)await init(page);
    await page.goto(origin+path);
    return page;
}

// Serialize the old notebook through the existing 2.0 workbench fixture.
async function oldNotebook(){
    const page=await open(fixture);
    try{
        await page.waitForFunction(()=>typeof window.openProofTable==='function');
        await page.evaluate(async()=>{
            window.book=await window.openProofTable({creative:false,zone:'',tools:[],onchange(){}});
        });
        const enter=async command=>{
            await page.locator('#hs-cmd-input textarea').fill(command);
            await page.locator('#cmd-ok-btn').click();
            assert(!await page.locator('#cmd-error').isVisible(),command);
        };
        await enter('a1 A B');
        await page.locator('.sheet-tab-add').click();
        await page.locator('.sheet-tab-add').click();
        for(const command of ['a1 A A','a1 A (A→A)','a2 A (A→A) A','mp 3 2','mp 4 1'])await enter(command);
        const notebook=await page.evaluate(()=>window.book.save());
        const [single,empty,identity]=notebook.s.sheets;
        assert.equal(single.cmds,'a1 A B');
        assert.equal(empty.cmds,'');
        assert.equal(identity.cmds.split(';').length,5);
        [single.name,empty.name,identity.name]=['旧表 a1','旧空表','旧表 mp'];
        const broken={...identity,name:'旧表非法 mp',cmds:identity.cmds+';mp 1 1'};
        notebook.s.sheets.push(broken,{...empty,name:'旧空白分隔表',cmds:' ;\r\n; '});
        return notebook;
    }finally{await page.close()}
}

async function nativeResave(code){
    const page=await open('/original/deductrium-main/index.html',p=>
        p.addInitScript(code=>localStorage.setItem('deductrium-save',code),code));
    try{
        await page.locator('#loading.hide').waitFor({state:'attached'});
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        return await page.locator('#progress-txtarea').inputValue();
    }finally{await page.close()}
}

let phase='生成旧表 fixture';
try{
    const notebook=await oldNotebook();
    const [single,empty,identity,broken,whitespace]=notebook.s.sheets;
    const page=await open('/index.html');
    const desk=page.frameLocator('#engine');
    const nav=desk.locator('#classic-sheets');
    const tablist=nav.getByRole('tablist');
    const tabs=tablist.getByRole('tab');
    const tab=name=>tablist.getByRole('tab',{name,exact:true});
    const selected=()=>tablist.locator('[role=tab][aria-selected=true]').textContent();
    const input=desk.locator('#action-input');
    const saved=()=>page.waitForFunction(()=>document.querySelector('#sync').textContent==='已保存到本机'&&
        !document.body.hasAttribute('aria-busy'));
    const showProof=()=>page.locator('[data-layer=fs]').click();
    const saveDialog=page.locator('#save-dialog');
    const original=desk.locator('#sheet-original pre');

    async function exportCode(){
        await page.locator('#open-save').click();
        const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#export-old').click()]);
        const code=await readFile(await download.path(),'utf8');
        await saveDialog.locator('.close').click();
        return code;
    }
    async function importCode(code){
        await page.locator('#open-save').click();
        const paste=saveDialog.locator('details').filter({has:page.locator('#import-text')});
        if(await paste.getAttribute('open')===null)await paste.locator('summary').click();
        await page.locator('#import-text').fill(code);
        await page.locator('#import-paste').click();
        await page.locator('#import-preview button').click();
        await page.waitForFunction(()=>!document.querySelector('#save-dialog').open||
            document.querySelector('#save-result').textContent.startsWith('未载入'));
        assert(!await saveDialog.isVisible(),await page.locator('#save-result').textContent());
        await showProof();
        await saved();
    }
    async function expectTabs(names,active){
        assert.equal(await tablist.count(),1);
        assert.deepEqual(await tabs.allTextContents(),names);
        assert.equal(await selected(),active);
        assert.equal(await desk.getByRole('button',{name:'历史推理表原文',exact:true,includeHidden:true}).count(),0);
    }
    async function rename(name){
        await nav.getByRole('button',{name:'改名',exact:true}).click();
        const editor=nav.getByLabel('推理表名称');
        await editor.fill(name);
        await editor.press('Enter');
    }
    async function liveRows(){
        const code=await exportCode();
        return JSON.parse(parts(code)[2])[6];
    }
    async function verify(message){
        const action=page.locator('#target .primary');
        if(await action.textContent()==='进入本题')await action.click();
        await action.filter({hasText:'验证证明'}).click();
        await page.locator('#target .feedback').filter({hasText:message}).waitFor();
    }
    async function reload(){
        await saved();
        await page.reload();
        await saved();
    }

    phase='纯空旧表';
    await saved();
    const clean=await exportCode(),blankNames=await tabs.allTextContents();
    const blank={...notebook,s:{activeIndex:0,sheets:[empty,whitespace]},sheetIds:[]};
    await importCode(withNotebook(clean,blank,false));
    await expectTabs(blankNames,blankNames[0]);
    assert.deepEqual(await liveRows(),[]);
    await reload();
    await expectTabs(blankNames,blankNames[0]);
    console.log('PASS  纯空旧表导入和本地恢复均没有增加标签');

    phase='混合旧表导入和验题';
    await importCode(clean);
    await rename('当前表一');
    await input.fill('d a1 x y');await input.press('Enter');
    await nav.getByRole('button',{name:'新建推理表',exact:true}).click();
    await rename('当前表二');
    await input.fill('d a1 z w');await input.press('Enter');
    const draft='d a2 z';
    await input.fill(draft);
    const modernCode=await exportCode(),modern=table(modernCode).classic.sheets;
    assert.deepEqual(modern.map(sheet=>sheet.rows.map(row=>row[0])),[['x>(y>x)'],['z>(w>z)']]);
    assert.equal(modern[1].input,draft);

    const mixedNames=[single.name,identity.name,broken.name,...modern.map(s=>s.name)];
    await importCode(withNotebook(modernCode,notebook,true));
    await expectTabs(mixedNames,modern[1].name);
    assert.equal(await input.inputValue(),draft);
    await tab(single.name).click();
    // The classic notation uses lower-case single-letter formula variables.
    assert.deepEqual(await liveRows(),[['a>(b>a)',['a1',[],['a','b']]]]);
    await page.evaluate(()=>location.hash='q-37');
    await page.locator('#target .formula').filter({hasText:'a>a'}).waitFor();
    await showProof();
    await tab(broken.name).click();
    assert.equal(await original.textContent(),broken.cmds.split(';').join('\n'));
    assert.deepEqual(await liveRows(),[]);
    await verify('尚未找到此次目标的无假设推导');
    await tab(identity.name).click();
    const proof=await liveRows();
    assert.deepEqual(proof.map(row=>row[1][0]),['a1','a1','a2','mp','mp']);
    assert.equal(proof.at(-1)[0],'a>a');
    await verify('证明已验证');
    await tab(modern[1].name).click();
    console.log('PASS  混排顺序、旧 a1 和两次 mp 重放、错误 mp 原文与验题隔离');

    phase='重复原版读写和本地恢复';
    const stable=await exportCode(),expected=table(stable).classic;
    assert.deepEqual(expected.sheets.slice(-2).map(s=>[s.id,s.rows,s.input]),modern.map(s=>[s.id,s.rows,s.input]));
    async function expectRoundTrip(code,names){
        const before=table(code).classic;
        const native=await nativeResave(code);
        assert.deepEqual(table(native).classic,before,'原版读写改变了推理表扩展');
        await importCode(native);
        await expectTabs(names,modern[1].name);
        await reload();
        await expectTabs(names,modern[1].name);
        assert.equal(await input.inputValue(),draft);
        const after=await exportCode();
        assert.deepEqual(table(after).classic,before,'原版往返和本地恢复改变了推理表');
        return after;
    }
    let roundTrip=stable;
    for(let i=0;i<2;i++)roundTrip=await expectRoundTrip(roundTrip,mixedNames);
    await tab(broken.name).click();
    assert.equal(await original.textContent(),broken.cmds.split(';').join('\n'));
    console.log('PASS  两轮原版读写与本机恢复保持表数、顺序、证明和草稿');

    phase='关闭后的原版往返和本地恢复';
    const close=nav.getByRole('button',{name:'关闭表',exact:true});
    await close.click();
    await tab(single.name).click();
    await close.click();
    await tab(modern[1].name).click();
    const remaining=[identity.name,...modern.map(s=>s.name)];
    await expectTabs(remaining,modern[1].name);
    await reload();
    await expectTabs(remaining,modern[1].name);
    await expectRoundTrip(await exportCode(),remaining);
    assert.deepEqual(errors,[]);
    console.log('PASS  关闭已重放表和仅保留原文的表后，刷新和原版往返均不会复活');
}catch(error){
    console.error('FAIL  '+phase);
    throw error;
}finally{await browser.close()}

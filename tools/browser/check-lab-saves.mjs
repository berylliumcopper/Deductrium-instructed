import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {readSavedTable,writeSavedTable} from '../../guided/engine/proof-table.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('guided/data/catalog.json',root),'utf8'));
const codec=new LegacyCodec('creative');
const parts=code=>codec.deserializeStr(code).split('-(=)-');
function withTable(code,edit){
    const fields=parts(code),global=JSON.parse(fields[0]),table=readSavedTable(global[0]);
    edit(table);
    fields[0]=JSON.stringify(writeSavedTable(global,table));
    return codec.serializeStr(fields.join('-(=)-'));
}
const browser=await chromium.launch();
const errors=[];
async function open(){
    const page=await browser.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('dialog',d=>{errors.push(d.message());return d.dismiss()});
    await page.route('**/*',route=>{
        const path=new URL(route.request().url()).pathname;
        if(path==='/')return route.fulfill({contentType:'text/html',body:
            '<script>onmessage=e=>{if(e.data.action==="ready")window.ready=true}</script><iframe width=980 height=720 src="/guided/workbench.html?creative"></iframe>'});
        if(!/^\/(guided|original)\//.test(path))return route.abort();
        const file=fileURLToPath(new URL(path.slice(1),root));
        return route.fulfill({path:file,...(/\.m?js$/.test(path)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    return page;
}
async function enter(context,text){
    const input=context.locator('#action-input');
    await input.fill(text);await input.press('Enter');
}
async function term(context,text){
    await context.locator('#add-btn').click();
    const row=context.locator('#inhabit-list :is(.type-source,input)').last();
    await row.fill(text);await row.press('Enter');
}
// Separate contexts use only the native game's fresh creative workspace
// and codes produced during this test. Exercise the native save button.
async function native(code,edit){
    const page=await open();
    try{
        if(code)await page.addInitScript(s=>localStorage.setItem('deductrium-creative-save',s),code);
        await page.goto('http://localhost/original/deductrium-main/index.html?creative');
        await page.waitForSelector('#loading.hide',{state:'attached'});
        if(edit)await edit(page);
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        assert.deepEqual(errors,[]);
        return await page.locator('#progress-txtarea').inputValue();
    }finally{await page.close()}
}

try{
    const page=await open();
    await page.goto('http://localhost/');
    await page.waitForFunction(()=>window.ready);
    const frame=page.frames()[1],picker=frame.locator('#workspace-context select');
    const rpc=(action,data={})=>page.evaluate(message=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        function receive({data}){
            if(data?.requestId!==requestId)return;
            removeEventListener('message',receive);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        }
        addEventListener('message',receive);
        document.querySelector('iframe').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
    }),{action,...data});
    const select=(line,preview=false)=>rpc('select',{id:line==='aa'?line:catalog.find(q=>q.sourceLine===line).id,preview});
    const snapshot=()=>rpc('snapshot'),save=()=>rpc('export'),load=code=>rpc('import',{code});
    const current=async()=>(await snapshot()).current;
    const system=async()=>JSON.parse((await current()).fs);
    const notebook=async()=>JSON.parse((await current()).tt);
    const layer=layer=>rpc('layer',{layer});
    const restore=state=>rpc('restore',{state});
    const clean=await native();
    await load(clean);await select('aa');
    await enter(frame,'d a1 a a>a\nd a1 a a\nd a2 a a>a a\nd mp 2 0\nd mp 3 1\nm Main\nd Main');
    await enter(frame,'mm Nice r r');
    await enter(frame,'mm Pair r,s :r,s');
    const base=await snapshot(),meta=(await system())[3];
    assert.deepEqual(meta.slice(-2),['Nice','Pair']);
    await restore(base);
    assert.deepEqual((await system())[3],meta);
    assert(await rpc('check',{id:'aa'}));
    const code=await save();
    assert(!JSON.parse(parts(code)[2])[3].includes('Nice'));
    await load(await native(code));
    assert.deepEqual((await system())[3],meta);
    assert.match(await frame.locator('#meta-list').textContent(),/mNice/);
    await select('aa');assert(await rpc('check',{id:'aa'}));
    console.log('PASS  元宏快照、原版读写及返回后的实际验题');

    await layer('tt');await term(frame,'myNat := 0');
    await select(1410);
    await frame.getByRole('button',{name:'整理证明',exact:true}).click();
    const folders=frame.locator('dialog.type-folders');
    const folderNodes=frame.locator('#inhabit-list button.type-folder-node[data-folder-id][aria-expanded]');
    const interval=folderNodes.filter({hasText:'区间'});
    const visibleTerms=frame.locator('#inhabit-list .wrapper:visible .type-source');
    await folders.getByLabel('文件夹名称').fill('区间');
    await folders.getByRole('button',{name:'新建文件夹'}).click();
    await folders.getByRole('listbox',{name:'证明行'}).getByRole('button').filter({hasText:'区间'}).click();
    await folders.getByRole('button',{name:'关闭',exact:true}).click();
    assert.equal(await interval.getAttribute('aria-expanded'),'false');
    await interval.click();
    await term(frame,'first := U');
    const directory=(await current()).ttFolders;
    assert.equal(directory.rows[0],directory.folders[0].id);
    const checkInterval=async()=>{
        const {tt,ttFolders}=await current();
        assert.deepEqual(JSON.parse(tt),['first := U']);
        assert.deepEqual(ttFolders,directory);
        assert.equal(await interval.getAttribute('data-folder-id'),directory.rows[0]);
        assert.equal(await interval.getAttribute('aria-expanded'),'true');
        assert.equal(await visibleTerms.inputValue(),'first := U');
    };
    const checkUa=async()=>{
        assert.deepEqual(await notebook(),['second := U']);
        assert.equal(await folderNodes.count(),0);
        assert.equal(await visibleTerms.inputValue(),'second := U');
    };
    assert.equal(await interval.getAttribute('aria-expanded'),'true');
    await interval.click();
    assert.equal(await interval.getAttribute('aria-expanded'),'false');
    assert.equal(await visibleTerms.count(),0);
    assert.deepEqual(await notebook(),['first := U']);
    await interval.click();
    await checkInterval();
    await picker.selectOption('ua');await term(frame,'second := U');
    await restore(await snapshot());
    assert.equal(await picker.inputValue(),'ua');
    await checkUa();
    await picker.selectOption('I');await checkInterval();
    await load(await save());
    await select(1410);await checkInterval();
    await picker.selectOption('ua');await checkUa();
    await select(794);await enter(frame,'d asepx a');
    await select(790);await enter(frame,'d apn5x a x');
    await layer('tt');await term(frame,'inside := U');
    await restore(await snapshot());
    assert.match(await frame.locator('#workspace-context').textContent(),/错误公理/);
    assert.equal((await current()).layer,'tt');
    const inside=await save();
    assert(JSON.parse(parts(inside)[2])[4].apn5x);
    await load(inside);
    assert(JSON.parse(parts(await save())[2])[4].apn5x);
    const edited=await native(inside,async original=>{
        await original.locator('#deduct-btn').click();
        await enter(original,'d a1 b c');
        await original.locator('#type-btn').click();
        await term(original,'added := U');
    });
    await load(edited);await select('aa');
    assert(!(await current()).global[0].includes('apn5-err-out'));
    assert.deepEqual(await notebook(),['myNat := 0']);
    assert.deepEqual((await system())[3],meta);
    assert.deepEqual(Object.keys((await system())[4]),['Main']);
    assert(await rpc('check',{id:'aa'}));
    const outside=await save();
    await load(outside);
    assert.deepEqual(parts(await save()),parts(outside),'再导出不能叠加上一份实验室扩展');
    await select(790);
    assert.deepEqual((await system())[6].map(row=>row[1][0]),['apn5x','a1']);
    assert.deepEqual(await notebook(),['inside := U','added := U']);
    await select(794);
    assert.deepEqual((await system())[6].map(row=>row[1][0]),['asepx']);
    await select(1410);await checkInterval();
    await picker.selectOption('ua');await checkUa();
    console.log('PASS  两个公理实验室、两条外延路线、原版继续编辑及普通区隔离');

    // An ordinary preview used to hide the lab warning while retaining its
    // isolated shelf and axioms, even after the next visit to the book.
    await select('aa');await enter(frame,'mkdir 普通推导');
    const ordinary=await system();
    assert(ordinary[5].some(row=>row.startsWith('< f >普通推导::')));
    await select(790);await enter(frame,'mkdir 实验推导');
    const experiment=await system();
    assert(experiment[5].some(row=>row.startsWith('< f >实验推导::')));
    await restore(await snapshot());await select(790,true);
    assert.equal((await snapshot()).zone,'apn5');
    assert.match(await frame.locator('#workspace-context').textContent(),/错误公理/);
    await select(45,true);
    await restore(await snapshot());await select(45,true);
    assert.equal((await snapshot()).zone,'');
    assert.deepEqual(await system(),ordinary);
    assert.deepEqual(await notebook(),['myNat := 0']);
    await select(790,true);
    assert.equal((await snapshot()).zone,'','预读不应开启实验');
    await select(790);assert.deepEqual(await system(),experiment);
    await select(794,true);
    assert.equal((await snapshot()).zone,'','预读另一实验时应先离开当前实验');
    assert.deepEqual(await system(),ordinary);
    await select(1410);await checkUa();
    await select(45,true);assert.deepEqual(await system(),ordinary);
    await select(1410);await checkUa();
    await picker.selectOption('I');await checkInterval();
    console.log('PASS  预读与重载时正确切换普通目录与隔离实验，并保留各区推导和笔记。');

    await load(outside);await select('aa');
    const before=await snapshot();
    for(const corrupt of [
        t=>{t.workspaces.others.apn5.fs='[]'},
        t=>{t.workspaces.others.apn5.hsTable.workspaces={}},
        t=>{t.metaMacros[0][1][2]=':'}
    ]){
        await assert.rejects(load(withTable(outside,corrupt)));
        assert.deepEqual(await snapshot(),before);
    }
    assert(await rpc('check',{id:'aa'}));
    const old=withTable(outside,t=>{
        const {fs,hsTable}=t.workspaces.others.apn5;
        t.labTables={apn5:hsTable};t.labSystems={apn5:fs};delete t.workspaces;
    });
    await load(old);await select(790);
    assert.deepEqual((await system())[6].map(row=>row[1][0]),['apn5x','a1']);
    // Earlier native saves could put the lab rows directly in the only
    // notebook. The ordinary copy loses p0 but keeps the expansion of
    // Kept, with both the call site and its premise shifted back one row.
    await load(clean);await select(790);
    await enter(frame,'d apn5x a x\nm LocalOnly\nd cLocalOnly u\nm Indirect');
    await enter(frame,'hyp $p $\nd <a1 0 $q\nm Kept\nd apn5x a x\nd a1 a b\nd Kept 1 t\ninln 2');
    const firstSheet=async()=>(await current()).hsTable.classic.sheets[0];
    const experimental=await firstSheet();
    assert.deepEqual(experimental.inline,[[2,['t>(a>(b>a))',['Kept',[1],['t']]]]]);
    await load(withTable(await save(),t=>{delete t.workspaces}));
    await select('aa');
    const ordinarySheet=await firstSheet();
    assert.deepEqual(ordinarySheet.rows.map(r=>r[1][0]),['a1','<a1']);
    assert.deepEqual(ordinarySheet.inline,[[1,['t>(a>(b>a))',['Kept',[0],['t']]]]]);
    const savedNames=['apn5x','LocalOnly','Indirect','Kept'];
    const available=async()=>{const rules=(await system())[4];return savedNames.filter(n=>Object.hasOwn(rules,n))};
    assert.deepEqual(await available(),['Kept']);
    await select(790);
    assert.deepEqual(await available(),savedNames);
    assert.deepEqual((await firstSheet()).rows,experimental.rows);
    assert.deepEqual((await firstSheet()).inline,experimental.inline);
    console.log('PASS  分离旧档的实验公理后，普通证明的展开位置和前提行号同步调整');
    await load(outside);
    await select('aa');
    await layer('tt');
    const special="x-(=)-(=)-y m` U`abc. 1`";
    await term(frame,special);
    const escaped=await save();
    assert.equal(parts(escaped).length,4);
    await load(escaped);assert.equal((await notebook()).at(-1),special);
    const resaved=await native(escaped,async original=>{
        assert.equal(await original.locator('#inhabit-list .wrapper input').last().inputValue(),special);
        await original.locator('#type-btn').click();
        await term(original,'after := U');
    });
    await load(resaved);
    assert.deepEqual((await notebook()).slice(-2),[special,'after := U']);
    assert.deepEqual(errors,[]);
    console.log('PASS  损坏的非当前工作区回滚、原版分隔符及反引号');
}finally{await browser.close()}

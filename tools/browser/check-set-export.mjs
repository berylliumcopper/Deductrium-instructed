// node tools/browser/check-set-export.mjs [path/to/deductrium-main]
// Only real workbench commands and the clients' own save buttons write data.
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const guided=fileURLToPath(new URL('../../guided/',import.meta.url));
const native=resolve(process.argv[2]||fileURLToPath(new URL('../../original/deductrium-main/',import.meta.url)));
await access(join(native,'index.html'));
const origin='http://localhost',browser=await chromium.launch(),errors=[];
const codec=new LegacyCodec('creative'),survival=new LegacyCodec('survival');
const nativeData=(code,reader=codec)=>JSON.parse(reader.deserializeStr(code).split('-(=)-')[2]);
const nativeRows=code=>nativeData(code)[6];

async function open(creative=true){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1560,height:900}});
    page.setDefaultTimeout(12000);
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
        const {origin:host,pathname}=new URL(route.request().url());
        if(host!==origin)return route.abort();
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:
            '<script>addEventListener("message",e=>{if(e.data.action==="ready")window.loaded=true})</script>'+
            '<iframe width="1500" height="850" src="/guided/workbench.html'+(creative?'?creative':'')+'"></iframe>'});
        const [,base,...path]=pathname.split('/');
        if(!['guided','old'].includes(base))return route.abort();
        return route.fulfill({path:join(base==='old'?native:guided,...path),
            ...(/\.m?js$/.test(pathname)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    return page;
}
const commands=root=>async(...lines)=>{
    const input=root.locator('#action-input');
    for(const line of lines){
        await input.fill(line);
        await input.press('Enter');
        assert.equal(await input.inputValue(),'',line+' '+await root.locator('#hint').innerText());
    }
};
async function desk(creative=true){
    const page=await open(creative);
    await page.goto(origin);
    await page.waitForFunction(()=>window.loaded);
    const rpc=(action,code)=>page.evaluate(([action,code])=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        const timeout=setTimeout(()=>reject(Error(action+' timed out')),10000);
        function reply({data}){
            if(data?.requestId!==requestId)return;
            clearTimeout(timeout);
            removeEventListener('message',reply);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        }
        addEventListener('message',reply);
        document.querySelector('iframe').contentWindow.postMessage({action,source:'guided-book',requestId,
            ...(action==='restore'?{state:code}:action==='setOption'?{enabled:code}:{code})},location.origin);
    }),[action,code]);
    const frame=page.frameLocator('iframe');
    await rpc('setOption',true);
    return {page,frame,cmd:commands(frame),save:()=>rpc('export'),details:()=>rpc('exportDetails'),load:code=>rpc('import',code),
        grant:async(...keys)=>{
            const state=await rpc('snapshot');
            state.current.fs=null;
            state.current.global[0].push(...keys);
            await rpc('restore',state);
        },
        book:async()=>{
            assert.doesNotMatch(await frame.locator('#classic-sheets').innerText(),/无法恢复/);
            const state=(await rpc('snapshot')).current,book=state.hsTable.classic;
            assert.deepEqual(JSON.parse(state.fs)[6],book.sheets[book.index].rows);
            return book;
        }};
}
async function original(code,creative=true){
    const page=await open(creative);
    await page.addInitScript(([key,text])=>{
        localStorage.setItem(key,text);
        localStorage.setItem('lang','zh');
    },[(creative?codec:survival).storageKey,code]);
    await page.goto(origin+'/old/index.html'+(creative?'?creative':''));
    await page.locator('#loading.hide').waitFor({state:'attached'});
    await page.locator('#deduct-btn').click();
    return {page,cmd:commands(page),async save(){
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        const code=await page.locator('#progress-txtarea').inputValue();
        await page.locator('#deduct-btn').click();
        return code;
    }};
}

// Merely loading a saved result into 1.0 is insufficient. Reconstruct the
// entire table without feeding any claimed conclusion back to the prover.
async function replay(v,rows){
    await v.cmd('clear');
    for(const [formula,step] of rows){
        if(!step)await v.cmd('hyp '+formula);
        else{
            const [rule,indices,values]=step;
            await v.cmd(['d',rule,...indices,...values].join(' '));
        }
    }
    assert.deepEqual(nativeRows(await v.save()),rows,'1.0 按原始推导重算后，公式或前提编号不符');
}

async function edited(g,v,originalSheet,rows){
    // The old client should also be able to record and inline the conversion.
    await v.cmd('m SetDomain','hyp '+rows[0][0],'hyp '+rows[1][0],'d SetDomain 0 1','inln 2');
    assert.deepEqual(nativeRows(await v.save()),rows);
    const n=rows.length;
    await v.cmd('d a1 ('+rows[n-1][0]+') K','d mp '+n+' '+(n-1));
    const code=await v.save(),extended=nativeRows(code);
    assert.equal(extended.length,n+2);
    assert.deepEqual(extended.at(-1)[1],['mp',[n,n-1],[]]);
    await g.load(code);
    const after=await g.book();
    assert.equal(after.sheets.length,2);
    assert.equal(after.index,1);
    assert.deepEqual(after.sheets[1].rows,extended);
    assert.deepEqual(after.sheets[0],originalSheet);
    // Neither the expansion nor the extra tab should multiply on another trip.
    await g.load(await g.save());
    const again=await g.book();
    assert.equal(again.sheets.length,2);
    assert.deepEqual(again.sheets[1].rows,extended);
    await g.frame.locator('#classic-sheets [role=tab]').first().click();
    assert.deepEqual((await g.book()).sheets[0],originalSheet);
}

async function roundTrip(lines,check,edit=false){
    const g=await desk();
    await g.cmd(lines.join('\n'));
    const before=await g.book(),sheet=before.sheets[0];
    assert.equal(sheet.input,'');
    assert.ok(sheet.rowNames?.length);
    const code=await g.save(),rows=nativeRows(code);
    check(sheet.rows,rows);
    assert.equal(rows.at(-1)[0],sheet.rows.at(-1)[0]);
    assert.deepEqual(await g.book(),before,'导出不应改动导学版当前表');
    const v=await original(code);
    const untouched=await v.save();
    assert.deepEqual(nativeRows(untouched),rows);
    await g.load(untouched);
    assert.deepEqual(await g.book(),before,'原版仅存档后，原表的行号、行名和引用应全部保留');
    assert.deepEqual(await g.frame.locator('#prop-list .proof-name').allTextContents(),sheet.rowNames.map(([,name])=>name));
    await replay(v,rows);
    if(edit===true)await edited(g,v,sheet,rows);
    if(typeof edit==='function')await edit(v,rows);
    await v.page.close();await g.page.close();
}

async function survivalFallback(){
    // Survival does not grant .E!cn<>. The saved row has to work as a
    // premise even though 1.0 would derive a different formula from scratch.
    const g=await desk(false);
    await g.grant('1st','dE','dE!','d{|@}','.prop','.1st');
    await g.cmd('d dE! x w {x|x@a}=x');
    assert.doesNotMatch((await g.details()).note,/漏换/);
    await g.cmd('d dE! x w {x|x@x}=x','name . unique');
    const before=await g.book(),sheet=before.sheets[0],saved=await g.details();
    const data=nativeData(saved.text,survival);
    assert.match(saved.note,/p1（dE!）.*继续引用.*漏换/);
    assert.equal(data[5].includes('.E!cn<>'),false);
    assert.deepEqual(data[6],sheet.rows);
    const formula=sheet.rows[1][0];
    assert.match(formula,/\{x\|x@w\}=w/);
    assert.equal(sheet.rows[1][1][0],'dE!');
    const v=await original(saved.text,false);
    await g.load(await v.save());
    assert.deepEqual(await g.book(),before);
    await v.cmd('d a1 ('+formula+') K','d mp 2 1');
    const extended=await v.save(),rows=nativeData(extended,survival)[6];
    assert.deepEqual(rows.slice(0,2),sheet.rows);
    assert.deepEqual(rows[3],['K>('+formula+')',['mp',[2,1],[]]]);
    await v.page.close();
    // Open a second 1.0 session. Use the affected premise again and then
    // check the entire extended proof in the guided workbench.
    const reopened=await original(extended,false);
    await reopened.cmd('d .<>s 1','d .<>s 4');
    const code=await reopened.save(),again=nativeData(code,survival)[6];
    assert.deepEqual(again[5],[formula,['.<>s',[4],[]]]);
    await g.load(code);
    const result=await g.book();
    assert.deepEqual(result.sheets[0],sheet);
    assert.deepEqual(result.sheets[result.index].rows,again);
    await g.cmd('d mp 2 1');
    assert.deepEqual((await g.book()).sheets[result.index].rows.at(-1),rows[3]);
    await reopened.page.close();await g.page.close();
}

async function recordedFallback(){
    const g=await desk();
    // An unrelated converted proof changes the row numbers in the export.
    await g.cmd('d a4 x {x|x@x}=x y','d dE! x w {x|x@x}=x','name . unique',
        'd vdE! b x w {x|x@f(x)}=slot1','d .<>s 1','d .<>s 3');
    const before=await g.book(),saved=await g.details(),rows=nativeRows(saved.text);
    assert.match(saved.note,/p1（dE!） → 原版 p10.*p2（vdE!） → 原版 p11.*inln.*丢失/);
    assert.deepEqual(rows.slice(10,12),before.sheets[0].rows.slice(1,3));
    assert.deepEqual(rows[12][1],['.<>s',[10],[]]);
    const v=await original(saved.text);
    await g.load(await v.save());
    assert.deepEqual(await g.book(),before);
    await v.cmd('d .<>s 10');
    assert.deepEqual(nativeRows(await v.save()).at(-1),rows[12]);
    await v.page.close();
    // A recorded macro is still present when the sheet has been cleared.
    await g.cmd('clear','d dE! x w u@{x|x@x}','m Dom','d Dom');
    const file=await g.details();
    assert.match(file.note,/宏「Dom」.*继续引用.*inln/);
    const old=await original(file.text);
    await old.cmd('d Dom','d .<>s 1');
    const code=await old.save(),extended=nativeRows(code);
    assert.deepEqual(extended[0],extended[1]);
    assert.deepEqual(extended[2][1],['.<>s',[1],[]]);
    await g.load(code);
    await g.cmd('inln 1');
    const result=await g.book(),expanded=result.sheets[result.index].rows;
    assert.equal(expanded[1][1][0],'dE!');
    assert.equal(expanded[1][0],extended[1][0]);
    assert.deepEqual(expanded[2],extended[2]);
    // A short form stores the quantified body or equality as a premise,
    // not among its explicit arguments. Inlining on 1.0 misses the domain.
    await g.cmd('clear','hyp Vx:({x|x@x}=x)','d <a4 0 y','m Inst',
        'hyp x=y','hyp u@{x|x@x}','d .=s 0','d .=s 2','d <<a8 3 1 1','m Swap',
        'hyp x=y','hyp u@{x|x@x}','d <<a8 0 1 -1','m Safe');
    const {note}=await g.details();
    assert.match(note,/宏「Inst」/);
    assert.match(note,/宏「Swap」/);
    assert.doesNotMatch(note,/宏「Safe」/);
    await old.page.close();await g.page.close();
}

try{
    // The last set can disappear from <<a8's conclusion. On 1.0 a
    // numbered traversal into a binder with a set-builder source throws,
    // even if the binder's name does not occur in that source. In contrast,
    // a top-level quantifier is handled before that traversal starts.
    await roundTrip([
        'hyp {x@a|x=x}=b','hyp (z=a)&(Vy:{x@a|x=x}=a)',
        'd <<a8 0 1 1','d <<a8 0 1 0',
        'd a8 {x@a|x=x} b Vx:{x@a|x=x}=a 1',
        'd a8 {x@a|x=x} b u@{t@a|{x@a|x=x}=t} -1','name . inner'
    ],(local,portable)=>{
        assert.equal(local[2][0],'(z=a)&(Vy:(b=a))');
        assert.deepEqual(portable[2],local[3]);
        assert.deepEqual(portable.slice(3,5),local.slice(3,5));
        assert.deepEqual(portable.slice(5).map(r=>r[1][0]),['va8','<a4']);
    },async(v,rows)=>{
        const input=v.page.locator('#action-input');
        await input.fill('d <<a8 0 1 1');
        await input.press('Enter');
        assert.match(await v.page.locator('#hint').innerText(),/quants is not iterable/);
        assert.deepEqual(nativeRows(await v.save()),rows);
    });

    // The two set syntaxes lose the domain in opposite traversal directions.
    await roundTrip([
        'hyp x=y','hyp u@{x|x@x}','hyp u@{x@x|x=x}',
        'd <<a8 0 1 1','d <a8 0 u@{x|x@x} 1','d mp 4 1','d <<a8 0 2 -1',
        'name p3 direct','name p6 reverse'
    ],(local,portable)=>{
        assert.equal(local.length,7);
        assert.equal(portable.length,local.length);
        assert.deepEqual(portable.map(r=>r[0]),local.map(r=>r[0]));
        assert.deepEqual(portable[3][1],['<<a8',[0,1],['-1']]);
        assert.deepEqual(portable[4][1],['<a8',[0],[local[1][0],'-1']]);
        assert.deepEqual(portable[6][1],['<<a8',[0,2],['1']]);
    });

    // Nested opposite binders defeat both ordinals. A fresh variable and
    // universal instantiation must still give precisely the requested result.
    const f='u@{x|x@{x@x|x=x}}',result='u@{x|x@{x@y|x=x}}';
    // Under v the first binder may be supplied by a premise or written
    // explicitly. A binder called slot1 also tests auxiliary name capture.
    await roundTrip([
        'hyp Vslot1:(x=y)','hyp Vslot1:('+f+')','hyp Vslot1:Vx:({x|x@x}=x)',
        'd v<a4 2 y','d v<<a8 0 1 0','d va4 slot1 x {x|x@x}=x y',
        'd vva8 a b x y u@{x|x@x} 1','name . lifted'
    ],(local,portable)=>{
        assert.ok(portable.length>local.length);
        for(const row of local)assert.ok(portable.some(r=>r[0]===row[0]),row[0]);
        assert.equal(portable.at(-1)[1][2].at(-1),'-1');
    });
    await roundTrip([
        'hyp x=y','hyp '+f,'d <<a8 0 1 0','name p2 converted','d <a8 0 '+f+' 1',
        'd mp 3 1','d a1 '+result+' T','d mp 5 2'
    ],(local,portable)=>{
        assert.equal(local.length,7);
        assert.equal(local[2][0],local[4][0]);
        assert.ok(portable.length>local.length);
        for(const id of ['va8','<a4'])assert.ok(portable.some(r=>r[1]?.[0]===id),id);
        const [left,right]=portable.at(-1)[1][1];
        assert.equal(portable[left][0],local[5][0]);
        assert.equal(portable[right][0],local[2][0]);
    },true);

    const pair='{f(x)|x@x}={x@x|x=a}';
    await roundTrip([
        'hyp x=y','hyp '+pair,'d a8 x y '+pair+' 0','d mp 2 0','d mp 3 1','name . both'
    ],(local,portable)=>{
        assert.equal(local.at(-1)[0],'{f(x)|x@y}={x@y|(x=a)}');
        assert.deepEqual(portable.slice(2).map(r=>r[1][0]),['va8','<a4','mp','mp']);
        assert.deepEqual(portable.at(-1)[1][1],[4,1]);
    });

    // Exercise both the manually supplied schema and the rule using an
    // existing universally quantified row. Neither branch goes through msbt.
    await roundTrip([
        'hyp Vx:({x|x@x}=x)','d a4 x {x|x@x}=x y','d mp 1 0','d <a4 0 y','name . instance'
    ],(local,portable)=>{
        assert.equal(local.length,4);
        assert.equal(local[2][0],'{x|x@y}=y');
        assert.equal(local[3][0],local[2][0]);
        assert.ok(portable.some(r=>r[0]===local[1][0]));
        assert.ok(portable.every(r=>!r[1]?.[0].includes('cn<>')));
    },async(v,rows)=>{
        // A reverse .Vcn<> step can replay but truncates the 1.0 table
        // when inlined. Expand the new proof backwards to keep indices stable.
        for(let i=rows.length-1;i>=0;i--){
            if(/^v*(?:\.cs|\.t|mp|<a4)$/.test(rows[i][1]?.[0]))await v.cmd('inln '+i);
        }
        const expanded=nativeRows(await v.save());
        assert.ok(expanded.length>rows.length);
        assert.equal(expanded.at(-1)[0],rows.at(-1)[0]);
        await replay(v,expanded);
    });
    const g=await desk();
    await g.cmd('hyp x=y '+pair+' $','d msbt> p0 p1 1','d msbt> p0 p1 -1','d msbt> p0 p1 0');
    const table=(await g.book()).sheets[0].rows;
    for(const formula of ['{f(x)|x@y}={x@x|(x=a)}','{f(x)|x@x}={x@y|(x=a)}','{f(x)|x@y}={x@y|(x=a)}'])
        assert(table.some(row=>row[0]===formula),formula);
    const assist=await g.details();
    assert.doesNotMatch(assist.note,/漏换/);
    const nativeAssist=await original(assist.text);
    await replay(nativeAssist,nativeRows(assist.text));
    await nativeAssist.page.close();
    await g.cmd('clear','d dE! x w {x|x@a}=x');
    assert.doesNotMatch((await g.details()).note,/漏换/);
    await g.cmd('mcnt Vx:({x|x@x}=x) {y}');
    assert.match((await g.details()).note,/p1（\.Vcn<>）.*inln/);
    await g.cmd('clear','hyp {x@a|x=x}=b','hyp (z=a)&(Vy:{x@a|x=x}=a)','d <<a8 0 1 1','m PartialSet',
        'd a8 {x@a|x=x} b Vx:{x@a|x=x}=a 1','m DirectSet');
    const macros=await g.details();
    assert.match(macros.note,/宏「PartialSet」/);
    assert.doesNotMatch(macros.note,/宏「DirectSet」/);
    await g.page.close();
    await recordedFallback();
    await survivalFallback();
    assert.deepEqual(errors,[]);
    console.log('集合域的双向计数、量词实例化、1.0 原生逐行重放与分表往返检查通过。');
}finally{await browser.close();}

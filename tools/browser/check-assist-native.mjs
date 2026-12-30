// Run with a local 1.0 checkout: node tools/browser/check-assist-native.mjs [path/to/deductrium-main]
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {proofIndex} from '../../guided/engine/fs/proof-names.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const guided=fileURLToPath(new URL('../../guided/',import.meta.url));
const original=resolve(process.argv[2]||fileURLToPath(new URL('../../original/deductrium-main/',import.meta.url)));
await access(join(original,'index.html'));
const origin='http://localhost', browser=await chromium.launch(), errors=[];
const nativeData=(code,creative=true)=>JSON.parse(new LegacyCodec(creative?'creative':'survival').deserializeStr(code).split('-(=)-')[2]);

// Exercise the two clients in isolated browser profiles. Only the text the
// player copies between workbenches is shared between them.
async function open(creative,touch=false){
    const page=await browser.newPage({locale:'zh-CN',hasTouch:touch,viewport:{width:touch?510:1560,height:900}});
    page.setDefaultTimeout(10000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
        const {origin:host,pathname}=new URL(route.request().url());
        if(host!==origin)return route.abort();
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:
            '<script>addEventListener("message",e=>{if(e.data.action==="ready")window.loaded=true})</script>'+
            '<iframe width="98%" height="850" src="/guided/workbench.html'+(creative?'?creative':'')+'"></iframe>'});
        const [,base,...path]=pathname.split('/');
        if(!['guided','old'].includes(base))return route.abort();
        return route.fulfill({path:join(base==='old'?original:guided,...path),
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
async function desk(creative=true,touch=false){
    const page=await open(creative,touch);
    await page.goto(origin);
    await page.waitForFunction(()=>window.loaded);
    const rpc=(action,code,extra={})=>page.evaluate(([action,code,extra])=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        const timeout=setTimeout(()=>reject(Error(action+' timed out')),10000);
        function reply({data}){
            if(data.requestId!==requestId)return;
            clearTimeout(timeout);
            removeEventListener('message',reply);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        }
        addEventListener('message',reply);
        document.querySelector('iframe').contentWindow.postMessage({action,source:'guided-book',requestId,code,enabled:code===true,...extra},location.origin);
    }),[action,code,extra]);
    const frame=page.frameLocator('iframe');
    await rpc('setOption',true);
    const book=async()=>(await rpc('snapshot')).current.hsTable.classic;
    return {page,frame,book,rpc,enable:value=>rpc('setOption',value),sheet:async()=>{const {sheets,index}=await book();return sheets[index];},
        cmd:commands(frame),input:frame.locator('#action-input'),add:()=>frame.getByRole('button',{name:'新建推理表'}).click(),
        nav:()=>frame.locator('#classic-sheets').innerText(),save:()=>rpc('export'),load:code=>rpc('import',code),
        data:async()=>JSON.parse((await rpc('snapshot')).current.fs)};
}
async function legacy(code,creative=true){
    const page=await open(creative);
    await page.addInitScript(([key,c])=>{localStorage.setItem(key,c);localStorage.setItem('lang','zh');},
        [creative?'deductrium-creative-save':'deductrium-save',code]);
    await page.goto(origin+'/old/index.html'+(creative?'?creative':''));
    await page.locator('#loading.hide').waitFor({state:'attached'});
    await page.locator('#deduct-btn').click();
    return {page,cmd:commands(page),async save(){
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        const result=await page.locator('#progress-txtarea').inputValue();
        await page.locator('#deduct-btn').click();
        return result;
    }};
}

const block='cond B\nd a1 B C\nd mp 2 1';
async function exchangeNames(){
    const g=await desk();
    // B is the consequent here. A failed local block must leave no macro.
    const beforeError=await g.data(), wrong='cond J\ncond A>B\ncond B\nd mp 2 3\npop\npop\npop';
    await g.input.fill(wrong);
    await g.input.press('Enter');
    assert.equal(await g.input.inputValue(),wrong);
    assert.deepEqual(await g.data(),beforeError);
    await g.input.press('Escape');
    await g.cmd('d a1 B C\nm Hscope1', // Manual macro with the same naming convention.
        'cond J\ncond A>B\ncond A\nd mp 2 3\npop\npop\npop',
        'var x\ncond x@u\nd a1 x@u A\nd mp 3 2',
        'cond L\nvar y\nd a1 y@u A\npop\nd a1 L A\nd mp 4 1');
    const draft='cond Hscope2\nd >>>Hscope2\nd v>Hscope3 x\nd >>>Hscope20';
    await g.input.fill(draft);
    await g.add();
    await g.cmd('d >>>Hscope2','d v>Hscope3 x','m Ywhole','d Ywhole',
        'mm','Ymeta','B',':B,>>>Hscope2','mm','Ysame','Hscope2','>>>Hscope2');
    const before=await g.book();
    assert.equal(before.sheets[0].input,draft);
    const v=await legacy(await g.save());
    const initial=nativeData(await v.save());
    assert.equal(initial[4].Hscope1[1],'录制*');
    for(const i of [2,3,4,5])assert.equal(initial[4]['Hscope'+i][1],'局部推导 '+i+'*');
    await v.cmd('d Hscope1','d >>>Hscope2','d v>Hscope3 x','d Ywhole',
        'rename Hscope2 Reworked','rename Hscope3 Hscope2','rename Reworked Hscope3','rename Hscope5 J5',
        'd >>>Hscope3','d v>Hscope2 x','d >J5','d Ywhole');
    const code=await v.save(), native=nativeData(code);
    assert.equal(native[4].Hscope3[1],'局部推导 2*');
    assert.equal(native[4].Hscope2[1],'局部推导 3*');
    assert.equal(native[4].J5[1],'局部推导 5*');
    assert.deepEqual(native[6].slice(-4).map(r=>r[1][0]),['>>>Hscope3','v>Hscope2','>J5','Ywhole']);
    await g.load(code);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    const meta=(await g.data())[3][0];
    assert.deepEqual(meta.find(x=>x[0]==='Ymeta'),['Ymeta',['B'],':$$B,>>>Hscope3']);
    assert.deepEqual(meta.find(x=>x[0]==='Ysame'),['Ysame',['Hscope2'],'>>>$$Hscope2']);
    const after=await g.book(), sheet=after.sheets[0];
    assert.equal(after.sheets.length,3);
    assert.deepEqual(after.sheets[2].rows,native[6]);
    assert.deepEqual(sheet.rows.map(r=>r[0]),before.sheets[0].rows.map(r=>r[0]));
    assert.deepEqual(sheet.rows.map(r=>r[1][0]),['>>>Hscope3','v>Hscope2','>J5']);
    assert.equal(sheet.lastDeduction,'>J5');
    assert.equal(sheet.input,'cond Hscope2\nd >>>Hscope3\nd v>Hscope2 x\nd >>>Hscope20');
    await g.cmd('d Ywhole',block);
    assert.equal((await g.data())[4].Hscope6[1],'局部推导 6*');
    const second=await legacy(await g.save());
    // A rename alone must not duplicate the active sheet as an edited proof.
    await second.cmd('rename Hscope6 J6');
    await g.load(await second.save());
    const again=await g.book();
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    assert.equal(again.sheets.length,after.sheets.length);
    assert.equal(again.sheets[again.index].rows.at(-1)[1][0],'>J6');
    await second.cmd('d >J6');
    assert.equal(nativeData(await second.save())[6].at(-1)[1][0],'>J6');
    // The word "name" itself was a legal 1.0 user macro. An explicit d
    // still invokes it, even with a row alias spelled exactly the same.
    await second.cmd('clear','d a1 A B','m name','d name');
    await g.load(await second.save());
    await g.cmd('name p0 name','d name','d a1 (A>(B>A)) C','d mp . name');
    const legacyName=nativeData(await g.save());
    assert.equal(legacyName[6][1][1][0],'name');
    assert.deepEqual(legacyName[6].at(-1)[1],['mp',[2,0],[]]);
}

async function ordinaryDrafts(){
    const g=await desk();
    await g.cmd(block,'name . left','cond Zeta\nd a1 Zeta W\nd mp 2 1','name . right');
    // Ordinary input, including a shorthand invocation, is not a local
    // block. Swap the two names in 1.0 so stale references still execute.
    await g.input.fill('d >Hscope1\n>Hscope2\nd a1 Hscope1 Hscope2\nname 4 last');
    await g.add();
    await g.cmd('d >Hscope1','d >Hscope2');
    const v=await legacy(await g.save());
    await v.cmd('rename Hscope1 EX','rename Hscope2 Hscope1','rename EX Hscope2');
    await g.load(await v.save());
    await g.load(await g.save());
    await g.frame.locator('#classic-sheets [role=tab]').first().click();
    assert.equal(await g.input.inputValue(),'d >Hscope2\nd >Hscope1\nd a1 Hscope1 Hscope2\nname 4 last');
    await g.input.press('Enter');
    const sheet=await g.sheet();
    assert.deepEqual(sheet.rowNames,[[0,'left'],[1,'right'],[4,'last']]);
    assert.deepEqual(sheet.rows.slice(2,4),sheet.rows.slice(0,2));
    assert.equal(sheet.rows[4][0],'Hscope1>(Hscope2>Hscope1)');

    // A draft from a book without 2.0 uses "name" as a macro. With 2.0
    // enabled the exact same text can validly mean "rename row p0".
    await g.enable(false);
    await g.add();
    await g.rpc('select',null,{id:'aa'});
    await g.cmd('d a1 $A $B','m name','d a1 H J');
    await g.input.fill('name p0 keep');
    const backup=await g.save(),draft=await g.rpc('draft'),count=(await g.book()).sheets.length;
    await g.enable(true);
    assert.equal(await g.input.inputValue(),'d name p0 keep');
    await g.rpc('resumeDraft',null,{draft,protect:true,skipUnchanged:true});
    assert.equal((await g.book()).sheets.length,count);
    await g.input.fill('d name p0 changed');
    await g.rpc('resumeDraft',null,{draft,protect:true,skipUnchanged:true});
    assert.equal((await g.book()).sheets.length,count+1);
    await g.load(backup);
    assert.equal(await g.input.inputValue(),'d name p0 keep');
    await g.input.press('Enter');
    assert.equal((await g.sheet()).rows[1][0],'p0>(keep>p0)');
    await g.input.fill('name p0 keep');
    await g.enable(false);
    await g.load(await g.save());
    await g.enable(true);
    assert.equal(await g.input.inputValue(),'name p0 keep');
    await g.input.press('Enter');
    assert.deepEqual((await g.sheet()).rowNames,[[0,'keep']]);
}

async function poly(g,expression='N a+b=b+a'){
    await g.input.fill('poly '+expression);
    await g.input.press('Enter');
    await g.rpc('status'); // The command and the RPC use the same queue.
    assert.equal(await g.input.inputValue(),'');
}

async function mixedNotebook(){
    const g=await desk(),group=['hyp Group(g,m,e) $','hyp a@g $'];
    const tab=i=>g.frame.locator('#classic-sheets [role=tab]').nth(i).click();
    const rules=sheet=>sheet.rows.map(([,step])=>step?.[0]??null);
    await g.cmd(...group,'d m.GunitR 0 1','m Basic');
    await g.cmd(...group,'d Basic 0 1','name . common');
    await g.add();
    await g.cmd(block,'name . common');
    await poly(g);
    await g.cmd('name . pp');
    await g.input.fill('d >Hscope1\nd PolyN\nd mp missing 1');
    await g.add();
    await g.cmd(...group,'d Basic 0 1','d PolyN','d >Hscope1','m Mix',
        ...group,'d Mix 0 1','name . final');
    const initial=await g.book();
    const v=await legacy(await g.save());
    await v.cmd('d Mix 0 1','d >Hscope1','d Basic 0 1','d PolyN',
        'rename Mix Total','rename Basic Other','rename Hscope1 helper','rename PolyN PolyAlt');
    await g.enable(false);
    await g.load(await v.save());
    const first=await g.book();
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    assert.equal(first.sheets.length,4);
    assert.deepEqual(first.sheets.slice(0,3).map(s=>s.rowNames),initial.sheets.map(s=>s.rowNames));
    assert.deepEqual(rules(first.sheets[0]),[null,null,'Other']);
    assert.equal(first.sheets[1].input,'d >helper\nd PolyAlt\nd mp missing 1');
    assert.deepEqual(rules(first.sheets[2]),[null,null,'Total']);
    assert.deepEqual(rules(first.sheets[3]),[null,null,'Total','Total','>helper','Other','PolyAlt']);
    assert.ok((await g.data())[4].Other);
    await v.page.close();

    await g.enable(true);
    await tab(1);
    await g.input.press('Enter');
    assert.equal(await g.input.inputValue(),'d mp missing 1');
    await g.input.press('Escape');
    await g.cmd('name . final2');
    const v2=await legacy(await g.save());
    await v2.cmd('rename PolyAlt LastPoly','rename Other Last','rename helper LastH','rename Total LastMix');
    await g.enable(false);
    await g.load(await v2.save());
    await v2.page.close();
    const second=await g.book();
    assert.equal(second.sheets.length,4,'A second rename alone must not create a new table');
    assert.deepEqual(rules(second.sheets[1]),['>LastH','LastPoly','>LastH','LastPoly']);
    assert.deepEqual(second.sheets[1].rowNames,[[0,'common'],[1,'pp'],[3,'final2']]);
    assert.deepEqual(second.sheets[3].rows[5][1],['Last',[0,1],[]]);

    // 1.0 cannot see this last sheet or this real-number macro, but can
    // rename the dependencies of both while the options are off.
    await g.add();
    await g.cmd(...group,'d LastMix 0 1','d Last 0 1','d >LastH','d dR*1','m Holds',
        ...group,'d Holds 0 1','d Last 0 1');
    const v3=await legacy(await g.save());
    assert.deepEqual(nativeData(await v3.save())[6],[]);
    await v3.cmd('rename Last Updated','rename LastH LastH2');
    await g.load(await v3.save());
    await v3.page.close();
    assert.equal((await g.book()).sheets.length,5);
    assert.deepEqual(rules(await g.sheet()),[null,null,'Holds','Updated']);
    await g.cmd('inln 2');
    assert.deepEqual(rules(await g.sheet()),[null,null,'LastMix','Updated','>LastH2','dR*1','Updated']);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    await g.page.close();
}

async function nativeShelfEdits(){
    const g=await desk();
    await g.cmd('d dR*1','m Before','d a1 $x $y','m Bright;cond','d dR*1','m After');
    const original=(await g.data())[5];
    assert.deepEqual(original.slice(-3),['Before','Bright;cond','After']);
    await g.input.fill('d Bright;cond x y d Bright;cond Bright p');
    const v=await legacy(await g.save());
    await v.cmd('rename Bright;cond Renamed','d a1 p q','m More');
    const edited=await v.save();
    await v.page.close();
    await g.load(edited);
    const expected=[...original.map(n=>n==='Bright;cond'?'Renamed':n),'More'];
    assert.deepEqual((await g.data())[5],expected);
    await g.load(await g.save());
    assert.deepEqual((await g.data())[5],expected);
    assert.equal(await g.input.inputValue(),'d Renamed x y d Renamed Bright p');
    await g.input.press('Enter');
    assert.deepEqual((await g.sheet()).rows.map(r=>r[0]),['x>(y>x)','Bright>(p>Bright)']);
    await g.page.close();
}

async function reusedPolyName(){
    const g=await desk();
    let runs=0;
    g.page.on('worker',w=>{if(w.url().endsWith('/algebra/worker.js'))runs++});
    await poly(g);
    assert.equal(runs,1);
    await g.cmd('name . old');
    const v=await legacy(await g.save());
    await v.cmd('rename PolyN OldPoly','clear','d a1 A B','m PolyN','d PolyN','d OldPoly');
    const code=await v.save(),native=nativeData(code);
    await g.load(code);
    await v.page.close();
    assert.equal((await g.book()).sheets[0].rows[0][1][0],'OldPoly');
    assert.deepEqual((await g.data())[4].PolyN,native[4].PolyN);
    await poly(g);
    const next=(await g.sheet()).rows.at(-1);
    assert.equal(next[1][0],'PolyN_2');
    assert.equal(next[0],native[6][1][0]);
    const shelf=(await g.data())[5];
    assert.equal(shelf.filter(name=>name==='PolyN_2').length,1);
    assert.deepEqual(shelf.filter(name=>name==='PolyN'||name==='OldPoly'),native[5].filter(name=>name==='PolyN'||name==='OldPoly'));
    await poly(g);
    assert.deepEqual((await g.data())[5],shelf);
    assert.deepEqual((await g.data())[4].PolyN,native[4].PolyN);
    const v2=await legacy(await g.save());
    await v2.cmd('d PolyN','d OldPoly','d PolyN_2');
    await g.load(await v2.save());
    assert.deepEqual((await g.sheet()).rows.slice(-3),[...native[6],next]);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    assert.equal(runs,1,'renaming an existing proof must not recalculate it');
    const state=await g.rpc('snapshot'),before=await g.book();
    state.current.hsTable.algebra.polys[0].name='Bad';
    await assert.rejects(g.rpc('restore',null,{state}),/化简记录无效/);
    assert.deepEqual(await g.book(),before);
    await poly(g,'N a*b=b*a');
    assert.equal(runs,2,'a different equation needs its own proof');
    await v2.page.close();await g.page.close();
}

async function rejectMacroEdit(g,code,pattern,edit){
    const before=await g.book(),codec=new LegacyCodec('creative');
    const parts=codec.deserializeStr(code).split('-(=)-'),system=JSON.parse(parts[2]);
    edit(system[4]);
    parts[2]=JSON.stringify(system);
    await assert.rejects(g.load(codec.serializeStr(parts.join('-(=)-'))),pattern);
    assert.deepEqual(await g.book(),before);
}

async function deletedPolyName(parked){
    const g=await desk();
    await poly(g);
    const [old]=(await g.sheet()).rows;
    if(parked){
        // Neither the second sheet nor its macro is editable in 1.0.
        await g.add();
        await g.cmd('d dR*1','d PolyN','m Parked','d Parked');
    }
    const saved=await g.save(),original=nativeData(saved),v=await legacy(saved);
    if(parked){
        assert.deepEqual(original[6],[]);
        assert(!Object.hasOwn(original[4],'Parked'));
    }else{
        // 1.0 permits deletion only after removing both kinds of reference.
        await v.cmd('del PolyN');
        assert.match(await v.page.locator('#hint').innerText(),/p0/);
        await v.cmd('m Via','del PolyN');
        assert.match(await v.page.locator('#hint').innerText(),/Via/);
        await v.cmd('del Via');
    }
    await v.cmd('del PolyN');
    if(parked){
        // A native definition legitimately has no proof steps. A personal
        // recording that calls the definition still needs its own proof.
        await v.cmd('meta f sample x y y=x','d dfsample');
    }
    await v.cmd('d a1 A B');
    if(parked)await v.cmd('m Helper','d Helper');
    await v.cmd('m PolyN','d PolyN');
    const edited=await v.save(),native=nativeData(edited);
    await v.page.close();
    assert.deepEqual(native[6],[['A>(B>A)',['PolyN',[],[]]]]);
    if(parked){
        assert.equal(native[4].dfsample[2],null);
        assert.deepEqual(native[4].Helper[2].map(s=>s[0]),['dfsample','a1']);
        await rejectMacroEdit(g,edited,/Helper.*改动/,m=>m.Helper[2][1][2][0]='C');
        await rejectMacroEdit(g,edited,/Helper.*改动/,m=>m.Helper[2]=[]);
        await rejectMacroEdit(g,edited,/Helper.*改动/,m=>m.Helper[2]=null);
        await rejectMacroEdit(g,edited,/Helper.*改动/,m=>m.Helper[1]='录制');
        await rejectMacroEdit(g,edited,/(PolyN|Helper).*改动/,m=>m.Helper[2]=[['PolyN',[],[]]]);
    }else{
        await rejectMacroEdit(g,edited,/PolyN.*改动/,m=>m.PolyN[0]=original[4].PolyN[0]);
        await rejectMacroEdit(g,edited,/PolyN.*改动/,m=>m.PolyN[2][0][2][0]='C');
        // This alias only comes into existence during the import. It
        // cannot have been used even for a non-final step in 1.0.
        assert(!Object.hasOwn(native[4],'PolyN_2'));
        await rejectMacroEdit(g,edited,/PolyN.*改动/,m=>m.PolyN[2].unshift(['PolyN_2',[],[]]));
    }
    const loaded=await g.load(edited);
    assert.deepEqual(loaded.isolatedMacros,[]);
    const generated=[old[0],['PolyN_2',[],[]]];
    const check=async()=>{
        const book=await g.book(),macros=(await g.data())[4];
        assert.deepEqual(macros.PolyN,native[4].PolyN);
        assert.deepEqual(book.sheets[0].rows,[generated]);
        if(parked){
            assert.deepEqual(macros.dfsample,native[4].dfsample);
            assert.deepEqual(macros.Helper,native[4].Helper);
            assert.deepEqual(macros.Parked[2].map(s=>s[0]),['dR*1','PolyN_2']);
            assert.deepEqual(book.sheets[1].rows,[[old[0],['Parked',[],[]]]]);
        }
        assert.doesNotMatch(await g.nav(),/无法恢复/);
    };
    await check();
    assert.deepEqual((await g.sheet()).rows,native[6]);
    await poly(g);
    const both=[...native[6],generated];
    assert.deepEqual((await g.sheet()).rows,both);
    const again=await legacy(await g.save());
    await again.cmd('d PolyN','d PolyN_2');
    await g.load(await again.save());
    await again.page.close();
    const round=await g.book();
    await g.load(await g.save());
    assert.deepEqual(await g.book(),round);
    assert.deepEqual((await g.sheet()).rows,[...both,...both]);
    await check();
    await g.page.close();
}

async function decimalBeforeReals(){
    // The same shorthand was already used as Q before unlocking R.
    const g=await desk(false),state=await g.rpc('snapshot');
    state.current.global[0].push('macro','dQn');
    await g.rpc('restore',null,{state});
    await g.cmd('d d3.2','m Third','d Third');
    const rows=(await g.data())[6];
    assert.deepEqual(rows,[['3.2=Q((+32,+10))',['Third',[],[]]]]);
    const later=await g.rpc('snapshot');
    later.current.global[0].push('dRn');
    await g.rpc('restore',null,{state:later});
    const code=await g.save();
    assert.equal(nativeData(code,false)[4].Third[2][0][0],'dQ3.2');
    const v=await legacy(code,false);
    const back=await v.save();
    await v.cmd('inln 0');
    assert.deepEqual(nativeData(await v.save(),false)[6],[[rows[0][0],['dQ3.2',[],[]]]]);
    await v.page.close();
    await g.load(back);
    await g.cmd('inln 0');
    assert.deepEqual((await g.data())[6],[[rows[0][0],['d3.2',[],[]]]]);
    await g.page.close();
}

async function nativeDecimalReplacement(){
    const g=await desk();
    await poly(g);
    await g.cmd('clear');
    const v=await legacy(await g.save());
    // Compare the actual commands at recording time. After reopening, 1.0
    // itself can expand the unqualified d3.2 as a different formula.
    await v.cmd('del PolyN','d dQ3.2','d dR3.2','d d3.2');
    const rows=nativeData(await v.save())[6];
    assert.deepEqual(rows.map(r=>r[1][0]),['dQ3.2','dR3.2','d3.2']);
    assert.notEqual(rows[0][0],rows[1][0]);
    assert.equal(rows[2][0],rows[1][0]);
    await v.cmd('m PolyN','d PolyN');
    const edited=await v.save();
    await v.page.close();
    const loaded=await g.load(edited);
    assert.deepEqual(loaded.isolatedMacros,[]);
    for(let i=0;i<2;i++){
        assert.deepEqual((await g.data())[6],[[rows[2][0],[i?'Changed':'PolyN',[],[]]]]);
        await g.cmd('inln 0');
        assert.deepEqual((await g.data())[6],rows);
        if(!i){
            await g.cmd('clear','d PolyN');
            const exported=await g.save(),again=await legacy(exported);
            assert.deepEqual(nativeData(exported)[4].PolyN[2].map(s=>s[0]),['dQ3.2','dR3.2','dR3.2']);
            await again.cmd('inln 0');
            assert.deepEqual(nativeData(await again.save())[6].map(r=>r[0]),rows.map(r=>r[0]));
            await again.cmd('clear','rename PolyN Changed','d dR3.2','m PolyN','d Changed');
            await g.load(await again.save());
            assert.equal((await g.data())[4].PolyN[2][0][0],'dR3.2');
            await again.page.close();
        }
    }
    await g.page.close();
}

async function nativeRealRecordings(){
    const g=await desk(),v=await legacy(await g.save());
    // No calculator or reused name. In both originals the first proof
    // and its caller are valid. The last proof needs only its final line.
    await v.cmd('d dR*1','m Fresh','d Fresh','m Via','d dR*1','d a1 A B','m Keep','d Via');
    const code=await v.save(),native=nativeData(code);
    await v.cmd('inln 0','inln 0');
    assert.deepEqual(nativeData(await v.save())[6],[[native[6][0][0],['dR*1',[],[]]]]);
    await v.page.close();
    const result=await g.load(code);
    assert.deepEqual(result.isolatedMacros.sort(),['Fresh','Via']);
    const records=(await g.data())[4];
    assert(!records.Fresh&&!records.Via);
    assert.deepEqual(records.Keep,native[4].Keep);
    const book=await g.book();
    assert(book.sheets.some(s=>s.originalCommands==='d dR*1\nm Fresh\nd Fresh\nm Via'));
    assert(book.sheets.some(s=>JSON.stringify(s.rows)===JSON.stringify(native[6])));
    await g.cmd('d Keep','inln 0');
    assert.equal((await g.data())[6].at(-1)[0],'A>(B>A)');
    await g.page.close();
}

async function nativeRealReplacement(rule){
    const g=await desk();
    await poly(g);
    const [old]=(await g.sheet()).rows;
    await g.cmd('clear');
    const v=await legacy(await g.save());
    // Both editions have dR*1. Probe the other two rules at the actual
    // command prompt, since only the later edition can use them.
    const premises=rule==='dQ2R'?['hyp t@Q $']:[];
    const refs=premises.length?[0]:[];
    await v.cmd('del PolyN',...premises,'d '+rule);
    if(rule!=='dR*1'&&(await v.page.locator('#hint').innerText()).includes('未找到推理规则')){
        assert.equal(nativeData(await v.save())[6].length,premises.length);
        await v.page.close();await g.page.close();
        return;
    }
    if(refs.length)await v.cmd('0');
    const rows=nativeData(await v.save())[6];
    assert.deepEqual(rows.at(-1)[1],[rule,refs,[]]);
    await v.cmd('m PolyN',...premises,refs.length?'d PolyN 0':'d PolyN');
    const edited=await v.save(),native=nativeData(edited);
    await v.page.close();
    assert.deepEqual(native[4].PolyN[2],[[rule,refs,[]]]);
    assert.deepEqual(native[6].at(-1),[rows.at(-1)[0],['PolyN',refs,[]]]);
    const loaded=await g.load(edited);
    assert.deepEqual(loaded.isolatedMacros,['PolyN']);
    assert.deepEqual((await g.data())[6],[]);
    for(let i=0;i<2;i++){
        const sys=await g.data(),book=await g.book();
        assert(!Object.hasOwn(sys[4],'PolyN')&&!sys[5].includes('PolyN'));
        const proof=[...premises,['d',rule,...refs].join(' '),'m PolyN'].join('\n');
        assert.equal(book.sheets.find(s=>s.name==='未通过复核的旧宏')?.originalCommands,proof);
        assert.deepEqual(book.sheets.find(s=>s.name==='导入的推理表')?.rows,native[6]);
        await g.cmd('d PolyN');
        assert.match(await g.frame.locator('#hint').innerText(),/未找到推理规则/);
        assert.deepEqual((await g.data())[6],sys[6]);
        await poly(g);
        assert.deepEqual((await g.sheet()).rows.at(-1),[old[0],['PolyN_2',[],[]]]);
        if(!i)await g.load(await g.save());
    }
    await g.page.close();
}

async function swappedNames(){
    const g=await desk();
    // Same statement, different derivations. Both the user names and
    // the protected result names are exchanged in the native client.
    await g.cmd('d a1 A B','m First','d a1 T J','d a1 A B','m Second',
        'd First','d Second');
    await poly(g);
    await poly(g,'N a*b=b*a');
    await g.input.fill('d First\nd Second');
    const before=await g.sheet(),v=await legacy(await g.save());
    await v.cmd('rename First Tmp','rename Second First','rename Tmp Second',
        'rename PolyN Tmp','rename PolyN_2 PolyN','rename Tmp PolyN_2');
    await g.load(await v.save());
    await v.page.close();
    const after=await g.sheet();
    assert.equal((await g.book()).sheets.length,1);
    assert.deepEqual(after.rows.map(r=>r[0]),before.rows.map(r=>r[0]));
    assert.deepEqual(after.rows.map(r=>r[1][0]),['Second','First','PolyN_2','PolyN']);
    assert.equal(after.input,'d Second\nd First');
    await g.input.press('Escape');
    await poly(g);
    await poly(g,'N a*b=b*a');
    assert.deepEqual((await g.sheet()).rows.slice(-2),after.rows.slice(-2));
    assert.deepEqual((await g.data())[5].filter(name=>/^PolyN/.test(name)).sort(),['PolyN','PolyN_2']);

    // Without a unique matching record, the old worksheet must retain
    // the missing reference for the player instead of choosing a copy.
    await g.add();
    await g.cmd('d a1 J T','m Missing','d Missing');
    await g.add();
    const v2=await legacy(await g.save());
    await v2.cmd('del Missing','d a1 J T','m Copy1','d a1 J T','m Copy2');
    const code=await v2.save();
    assert.ok(!nativeData(code)[4].Missing);
    await g.load(code);
    assert.match(await g.nav(),/无法恢复.*Missing/);
    assert.equal((await g.book()).sheets[1].rows[0][1][0],'Missing');
    const records=(await g.data())[4];
    assert.ok(records.Copy1&&records.Copy2);
    await v2.page.close();await g.page.close();
}

async function renamedKit(){
    const g=await desk();
    await poly(g,'Q a+b=b+a');
    await g.cmd('d kQAddComm','m RationalUse','d RationalUse');
    const v=await legacy(await g.save());
    await v.cmd('rename kQAddComm Rationals','d PolyQ','d Rationals','d RationalUse');
    const code=await v.save();
    assert.equal(nativeData(code)[4].PolyQ[2][0][0],'Rationals');
    await g.load(code);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    // Same target, unrelated change.
    await rejectMacroEdit(g,code,/PolyQ.*改动/,m=>m.PolyQ[2][1][2][0]='changed');
    await v.cmd('clear','d a1 A B','m kQAddComm','d kQAddComm','d PolyQ','d Rationals');
    const reused=await v.save();
    await v.page.close();
    await g.load(reused);
    assert.deepEqual((await g.data())[4].kQAddComm,nativeData(reused)[4].kQAddComm);
    const v2=await legacy(await g.save());
    await v2.cmd('d kQAddComm','d PolyQ','d Rationals');
    await g.load(await v2.save());
    assert.deepEqual((await g.sheet()).rows.slice(-3),nativeData(reused)[6]);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
    await v2.page.close();await g.page.close();
}

async function sameNameInSeparateNotebooks(){
    const g=await desk();
    await poly(g,'Q a*b=b*a');
    await g.cmd('clear','d a1 A B','m First','d a1 j k','m Shared_2');
    await poly(g,'R (a+b)*x=a*x+b*x');
    await g.cmd('d kQAddComm','d First','m Shared','d Shared','m Again','d Again');
    const state=await g.rpc('snapshot');
    state.current.hsTable.ruleComments=[['Shared','guided'],['First','native']];
    await g.rpc('restore',null,{state});
    const before=await g.save(),native=nativeData(before);
    for(const name of ['kQAddComm','PolyR','Shared','Again']){
        assert(!Object.hasOwn(native[4],name));
        assert(!native[5].includes(name));
    }
    const v=await legacy(before);
    await v.cmd('rename First Shared','d a1 p q','m kQAddComm','d a1 l w','m PolyR',
        'd Shared','d kQAddComm','d PolyR');
    const edited=await v.save();
    await v.page.close();
    await g.enable(false);
    const loaded=await g.load(edited);
    assert.deepEqual(Object.fromEntries(loaded.renamedMacros),
        {Shared:'Shared_3',kQAddComm:'kQAddComm_2',PolyR:'PolyR_2'});
    assert.deepEqual(loaded.isolatedMacros,[]);
    const check=async()=>{
        const snap=await g.rpc('snapshot'),{hsTable:table}=snap.current;
        assert.equal(table.algebra.kits.Q.kQAddComm,'kQAddComm_2');
        assert(table.algebra.polys.some(p=>p.name==='PolyR_2'));
        assert.deepEqual(table.ruleComments,[['Shared_3','guided'],['Shared','native']]);
        assert.equal(table.classic.sheets.length,2);
        const system=JSON.parse(snap.current.fs);
        for(const name of ['Shared','Shared_2','kQAddComm','PolyR'])
            assert.deepEqual(system[4][name],nativeData(edited)[4][name]);
        assert.deepEqual(system[4].Shared_3[2].map(s=>s[0]),['PolyR_2','kQAddComm_2','Shared']);
        assert.equal(system[4].Again[2][0][0],'Shared_3');
        for(const n of ['Shared','Shared_3','kQAddComm','kQAddComm_2','PolyR','PolyR_2'])
            assert.equal(system[5].filter(id=>id===n).length,1,n);
        assert.deepEqual(system[6],nativeData(edited)[6]);
        assert.doesNotMatch(await g.nav(),/无法恢复/);
    };
    await check();
    const v2=await legacy(await g.save());
    await g.load(await v2.save());await v2.page.close();
    await check();
    await g.cmd('d Again','inln 3','inln 3');
    assert.deepEqual((await g.sheet()).rows.slice(-3).map(r=>r[1][0]),['PolyR_2','kQAddComm_2','Shared']);
    await g.enable(true);
    await poly(g,'Q a+b=b+a');
    assert.equal(nativeData(await g.save())[4].PolyQ_2[2][0][0],'kQAddComm_2');
    await g.page.close();
}

async function reusedOffShelfKit(){
    const g=await desk();
    await poly(g,'Q a*b=b*a');
    await g.cmd('clear','d kQAddComm','m First','d First');
    const v=await legacy(await g.save());
    await v.cmd('rename kQAddComm Rationals','clear','d a1 p q','m kQAddComm','d First');
    const once=await g.load(await v.save());
    await v.page.close();
    const alias=once.optional.library.kits.Q.kQAddComm;
    const exported=await g.save();
    const after=nativeData(exported);
    // A personal copy is on the shelf as Rationals. The calculator's
    // alias is neither listed nor required by any exported proof.
    assert.equal(alias,'kQAddComm_2');
    assert(!Object.hasOwn(after[4],alias)&&!after[5].includes(alias));
    assert(!(await g.data())[5].includes(alias));
    const v2=await legacy(exported);
    await v2.cmd('clear','d a1 j k','m '+alias,'d '+alias,'d kQAddComm','d Rationals');
    const t=await v2.save();await v2.page.close();
    const twice=await g.load(t);
    const next=twice.optional.library.kits.Q.kQAddComm;
    assert.deepEqual(twice.renamedMacros,[[alias,next]]);
    assert.notEqual(next,alias);
    assert.deepEqual((await g.data())[6],nativeData(t)[6]);
    await poly(g,'Q a+b=b+a');
    const code=await g.save(),again=nativeData(code);
    assert.deepEqual(again[4][alias],nativeData(t)[4][alias]);
    assert.equal(again[4].PolyQ_2[2][0][0],next);
    // This time the off-shelf proof *was* exported for PolyQ_2. Editing
    // its body must fail even though it still has no visible shelf entry.
    assert(!again[5].includes(next));
    const before=await g.book();
    await rejectMacroEdit(g,code,/kQAddComm.*改动/,m=>m[next][2]=m[alias][2]);
    await g.load(code);
    assert.deepEqual(await g.book(),before);
    await g.page.close();
}

async function changedDependencies(){
    const g=await desk();
    await g.cmd('d a1 A B','m First','d dR*1','d First','m Parked',
        'd Parked','m Depends','d dR*1','m Unrelated','d Depends');
    const saved=await g.save(),v=await legacy(saved);
    const clean=await g.load(await v.save());
    assert.deepEqual(clean.isolatedMacros,[]);
    assert.equal((await g.book()).sheets.length,1);
    // No native rule uses First, so the 1.0 delete command is legal.
    await v.cmd('del First','d a1 p q','m First','d First');
    const edited=await v.save();
    await v.page.close();
    const loaded=await g.load(edited);
    assert.deepEqual(loaded.isolatedMacros.sort(),['Depends','Parked']);
    for(let i=0;i<2;i++){
        const sys=await g.data();
        for(const name of ['Depends','Parked']){
            assert(!Object.hasOwn(sys[4],name)&&!sys[5].includes(name));
            await g.cmd('d '+name);
            assert.match(await g.frame.locator('#hint').innerText(),/未找到推理规则/);
        }
        assert.deepEqual(sys[6],nativeData(edited)[6]);
        assert.deepEqual((await g.data())[6],sys[6]);
        assert.match((await g.book()).sheets.find(s=>s.originalCommands)?.originalCommands,
            /d dR\*1\nd First\nm Parked\nd Parked\nm Depends/);
        if(!i)await g.load(await g.save());
    }
    await g.cmd('d Unrelated','inln 1');
    assert.equal((await g.sheet()).rows.at(-1)[1][0],'dR*1');
    await g.page.close();
}

async function changedDefinition(){
    const g=await desk();
    await g.enable(false);
    await g.cmd('meta f sample x y y=x','d dR*1','d dfsample','m Before');
    const v=await legacy(await g.save());
    await v.cmd('del dfsample','meta f sample x y y=(x,x)','d dfsample');
    const code=await v.save();
    await v.page.close();
    const loaded=await g.load(code);
    assert.deepEqual(loaded.isolatedMacros,['Before']);
    assert(!Object.hasOwn((await g.data())[4],'Before'));
    assert.deepEqual((await g.data())[6],nativeData(code)[6]);
    await g.page.close();
}

async function localExport(){
    // One machine has no Web Crypto digest service. Its literal proof
    // must still match on a second machine which does support digests.
    const g=await desk();
    await g.cmd('d a1 p q','m First','d First');
    await g.add();
    const state=await g.rpc('snapshot');
    state.current.hsTable.ruleComments=[['First','first note']];
    await g.rpc('restore',null,{state});
    await g.input.evaluate(()=>Object.defineProperty(crypto,'subtle',{value:undefined}));
    const v=await legacy(await g.save());
    await g.page.close();
    await v.cmd('rename First Second');
    const other=await desk();
    await other.load(await v.save());
    const saved=(await other.rpc('snapshot')).current.hsTable;
    assert.deepEqual(saved.ruleComments,[['Second','first note']]);
    assert.equal(saved.classic.sheets[0].rows[0][1][0],'Second');
    // In the opposite direction, the receiving browser cannot compare
    // digests. Keep the note available without guessing which rule owns it.
    const secure=await other.save();
    await other.input.evaluate(()=>Object.defineProperty(crypto,'subtle',{value:undefined}));
    await other.load(secure);
    await other.cmd('d Second');
    assert.equal((await other.sheet()).rows.at(-1)[0],'p>(q>p)');
    const local=(await other.rpc('snapshot')).current.hsTable;
    assert.deepEqual(local.ruleComments??[],[]);
    assert.deepEqual(local.unmatchedComments,[['Second','first note']]);
    assert.match(await other.nav(),/1 条注释.*查看原文/);
    await other.page.close();await v.page.close();
}

async function ambiguousComments(){
    for(const identical of [true,false]){
        const g=await desk();
        await g.cmd('d a1 p z','m First','d a1 '+(identical?'p':'q')+' z','m Second','d First','d Second');
        await g.add();
        const state=await g.rpc('snapshot'),notes=[['First','first reasoning'],['Second','second reasoning']];
        state.current.hsTable.ruleComments=notes;
        await g.rpc('restore',null,{state});
        const v=await legacy(await g.save());
        if(identical)await v.cmd('rename Second Third','rename First Second');
        else await v.cmd('del Second','rename First Second');
        await g.load(await v.save());
        await v.page.close();
        const expected=identical?[]:[['Second','first reasoning']];
        for(let i=0;i<2;i++){
            const table=(await g.rpc('snapshot')).current.hsTable;
            assert.deepEqual(table.ruleComments??[],expected);
            assert.deepEqual(table.unmatchedComments,identical?notes:notes.slice(1));
            const recovery=g.frame.locator('#classic-sheets details').filter({hasText:'条注释'});
            await recovery.locator('summary').click();
            assert.match(await recovery.locator('pre').innerText(),/「Second」second reasoning/);
            if(!i)await g.load(await g.save());
        }
        await g.page.close();
    }
}

async function removeReferencedRule(){
    const g=await desk();
    await g.cmd(block);
    await g.add();
    const originalRows=(await g.book()).sheets[0].rows;
    assert.equal(originalRows[0][1][0],'>Hscope1');
    const v=await legacy(await g.save());
    await v.cmd('del Hscope1');
    const code=await v.save();
    assert.ok(!nativeData(code)[4].Hscope1);
    await g.load(code);
    assert.match(await g.nav(),/无法恢复.*Hscope1/);
    assert.deepEqual((await g.book()).sheets[0].rows,originalRows);
    // Even a new proof with exactly the same formula must get a fresh name.
    await g.cmd(block);
    const latest=await g.data();
    assert.ok(!latest[4].Hscope1);
    assert.equal(latest[4].Hscope2[1],'局部推导 2*');
    await g.load(await g.save());
    assert.match(await g.nav(),/无法恢复.*Hscope1/);
    assert.deepEqual((await g.book()).sheets[0].rows,originalRows);
}

async function premiseNumbers(){
    const g=await desk();
    await g.enable(false);
    await g.cmd('hyp p>q $','hyp p $');
    const v=await legacy(await g.save());
    const step=['q',['mp',[0,1],[]]];
    for(const enabled of [false,true]){
        await g.enable(enabled);
        const start=(await g.data())[6].length;
        for(const d of [g,v]){
            const input=d===g?g.input:v.page.locator('#action-input');
            await d.cmd('d mp');
            await input.fill('  ');
            await input.press('Enter'); // a blank answer leaves the first premise pending
            await d.cmd(' 00');
            await input.fill('01 ');
            if(d===g)assert.match(await g.frame.locator('#autocomplete-list').innerText(),/⇒\s*q/);
            await input.press('Enter');
            await d.cmd('d mp +0 +1','d mp 0x0 1e0','d mp -0 1.0');
            await d.cmd('d mp',' -0'+(start+4)+' ',' -0'+(start+3)+' ');
        }
        const actual=(await g.data())[6];
        assert.deepEqual(actual,nativeData(await v.save())[6]);
        assert.deepEqual(actual.slice(start),Array(5).fill(step));
    }
    await v.page.close();
    await g.page.close();
}

async function survivalNames(){
    const rows=[{},{proofName:'first'},{},{},{}];
    for(const [ref,i] of [[0,0],['00',0],['p01',1],['P02',2],['-02',3],['.',4],['.....',0],['first',1],
        ['0x2',2],['2e0',2],['-0',0],['-00',0],[-0,0],['1.0',1],[' 1',1],['2 ',2],['+1',1]])
        assert.equal(proofIndex(rows,ref),i);
    for(const ref of [null,[],false,'','  ','1.5','......','p-1','-6','p5','p1.0','unknown'])
        assert.equal(proofIndex(rows,ref),-1,String(ref));
    const g=await desk(false);
    assert.ok(await g.frame.locator('[data-command=name]').isVisible());
    await g.cmd('d a1 A B');
    const plain=await g.data();
    await g.cmd('name . seed');
    assert.deepEqual(await g.data(),plain);
    // The same "." is the last rule after d and the last row after mp.
    await g.cmd('d . (A>(B>A)) C','d mp . seed','name . result');
    const before=await g.sheet();
    assert.deepEqual(before.rows.at(-1)[1],['mp',[1,0],[]]);
    assert.deepEqual(before.rowNames,[[0,'seed'],[2,'result']]);
    const v=await legacy(await g.save(),false);
    const untouched=await v.save();
    assert.deepEqual(nativeData(untouched,false)[6],before.rows);
    await g.load(untouched);
    assert.deepEqual(await g.frame.locator('#prop-list .proof-name').allTextContents(),['seed','result']);
    for(const ref of ['0x4','4e0','-4','0.5']){
        await g.cmd('d mp 1 '+ref);
        assert.deepEqual((await g.sheet()).rows,before.rows);
    }
    await g.cmd('d mp .. seed','d mp p01 P00','d mp -04 -05');
    assert.deepEqual((await g.sheet()).rows.slice(before.rows.length),Array(3).fill(before.rows.at(-1)));
    await v.cmd('d mp 1 0');
    await g.load(await v.save());
    // Existing policy forks an edited native proof. Do not silently attach
    // old labels to a different row at the same index.
    const changed=await g.book();
    assert.equal(changed.sheets.length,2);
    assert.deepEqual(changed.sheets[0].rowNames,before.rowNames);
    assert.equal(changed.sheets[changed.index].rowNames,undefined);
    assert.deepEqual(changed.sheets[changed.index].rows.at(-1),before.rows.at(-1));
}

async function namedRows(){
    const g=await desk(),labels=g.frame.locator('#prop-list .idx');
    await g.cmd('hyp A>B\nhyp A\nname p0 imp\nname . pos\nd mp imp pos\nname . end');
    await g.frame.locator('[data-command=name]').click();
    await labels.first().click();
    await g.cmd('imp2');
    const originalNames=[[0,'imp2'],[1,'pos'],[2,'end']];
    assert.deepEqual((await g.sheet()).rowNames,originalNames);
    await g.cmd('name end p9','name end pos','name end 1');
    assert.deepEqual((await g.sheet()).rowNames,originalNames);
    const bad='name end end2 nosuchcmd';
    await g.input.fill(bad);await g.input.press('Enter');
    assert.equal(await g.input.inputValue(),bad);
    assert.deepEqual((await g.sheet()).rowNames,originalNames);
    await g.input.press('Escape');
    await g.cmd('d mp ... ..','name . temporary','pop');
    assert.deepEqual((await g.sheet()).rowNames,originalNames);
    // Drag the second hypothesis in front of the first using its displayed index.
    const from=await labels.nth(1).boundingBox(),to=await labels.first().boundingBox();
    const mouse=g.page.mouse;
    await mouse.move(from.x+10,from.y+10);
    await mouse.down();await mouse.move(to.x+5,to.y+2,{steps:6});await mouse.up();
    await g.cmd('d mp imp2 pos','hyp Y\nname p2 extra');
    const moved=await g.sheet();
    assert.deepEqual(moved.rowNames,[[0,'pos'],[1,'imp2'],[2,'extra'],[3,'end']]);
    assert.deepEqual(moved.rows.slice(-2).map(r=>r[1]),[['mp',[1,0],[]],['mp',[1,0],[]]]);
    await g.cmd('d mp .... .....');
    assert.deepEqual((await g.sheet()).rows.at(-1),moved.rows.at(-1));
    const copied=await g.sheet();
    await g.frame.getByRole('button',{name:'复制表',exact:true}).click();
    assert.deepEqual((await g.sheet()).rowNames,copied.rowNames);
    await g.cmd('name end .','name pos independent');
    assert.deepEqual((await g.sheet()).rowNames,[[0,'independent'],[1,'imp2'],[2,'extra']]);
    await g.add();
    await g.cmd('d a1 A B','name . pos','clear');
    assert.equal((await g.sheet()).rowNames,undefined);
    await g.frame.locator('#classic-sheets [role=tab]').first().click();
    assert.deepEqual((await g.sheet()).rowNames,copied.rowNames);
    await g.cmd('m Simp','hyp A\nhyp A>B\nhyp Y\nd Simp 0 1 2\nname . edge','inln edge');
    const expanded=await g.sheet();
    assert.deepEqual(expanded.rowNames,[[expanded.rows.length-1,'edge']]);
    assert.equal(expanded.inline.length,1);
    await g.cmd('name p3 start');
    await g.load(await g.save());
    assert.deepEqual((await g.sheet()).inline,expanded.inline);
    assert.deepEqual((await g.sheet()).rowNames,[[3,'start'],[expanded.rows.length-1,'edge']]);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
}

async function touchSheets(){
    const g=await desk(true,true),nav=g.frame.locator('#classic-sheets');
    const tabs=nav.getByRole('tab'),plus=nav.getByRole('button',{name:'新建推理表'});
    const client=await g.page.context().newCDPSession(g.page);
    const touch=(type,p)=>client.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:p?[p]:[]});
    async function center(el){
        const {x,y,width,height}=await el.boundingBox();
        return {x:x+width/2,y:y+height/2};
    }
    async function drag(from,to,cancel=false){
        await touch('Start',await center(from));
        await nav.locator('.sheet-dragging').waitFor();
        await touch('Move',await center(to));
        await nav.locator('.sheet-drop').waitFor();
        await touch(cancel?'Cancel':'End');
        await nav.locator('.sheet-dragging').waitFor({state:'hidden'});
    }
    await g.cmd('d a1 A B\nname . seed');
    await g.add();await g.cmd('d a1 C D');
    await g.add();await g.cmd('d a1 D F');
    const before=await g.book();
    await drag(tabs.nth(0),tabs.nth(1),true);
    assert.deepEqual(await g.book(),before);
    await drag(tabs.nth(0),tabs.nth(1));
    assert.deepEqual(await tabs.allTextContents(),['推理表 2','推理表 1','推理表 3']);
    assert.equal((await g.sheet()).id,before.sheets[2].id);
    await drag(tabs.nth(1),plus);
    const copy=await g.sheet();
    assert.notEqual(copy.id,before.sheets[0].id);
    assert.deepEqual(copy.rows,before.sheets[0].rows);
    assert.deepEqual(copy.rowNames,before.sheets[0].rowNames);
    await tabs.first().tap();
    assert.equal((await g.sheet()).id,before.sheets[1].id);
    await tabs.first().dragTo(tabs.nth(1)); // A hybrid device can still use a mouse.
    assert.equal((await g.book()).sheets[0].id,before.sheets[0].id);

    for(let i=0;i<6;i++)await g.add();
    const original=await g.book();
    await nav.evaluate(n=>n.scrollLeft=0);
    const {x,y}=await center(tabs.nth(2));
    await touch('Start',{x,y});
    await touch('Move',{x:x-70,y});
    await touch('Move',{x:x-130,y});
    await g.page.waitForTimeout(550); // Holding after a swipe must not start a drag.
    await touch('End');
    assert.ok(await nav.evaluate(n=>n.scrollLeft>0));
    assert.deepEqual(await g.book(),original);
    await nav.evaluate(n=>n.scrollLeft=0);
    const rect=await nav.boundingBox();
    await touch('Start',await center(tabs.first()));
    await nav.locator('.sheet-dragging').waitFor();
    await touch('Move',{x:rect.x+rect.width-5,y});
    await nav.evaluate(n=>new Promise(resolve=>{
        const end=performance.now()+4000;
        const poll=()=>n.scrollLeft+n.clientWidth>=n.scrollWidth-1||performance.now()>end?resolve():requestAnimationFrame(poll);
        poll();
    }));
    assert.ok((await center(plus)).x<rect.x+rect.width);
    await touch('Move',await center(plus));
    await touch('End');
    assert.equal((await g.book()).sheets.length,original.sheets.length+1);
    assert.deepEqual((await g.sheet()).rowNames,[[0,'seed']]);
    await g.page.close();
}

async function pureTemplates(){
    const g=await desk();
    await g.cmd('cond $0>$1\ncond $0\nd mp 1 2','cond $a\nmcpt $b>$b','mcpt $p|~$p');
    const proof=await g.data(),rows=proof[6];
    assert.deepEqual(rows.map(r=>r[0]),['($0>$1)>($0>$1)','$a>($b>$b)','$p|~$p']);
    for(const wrong of ['cond $0>$1\ncond $2\nd mp 1 2','cond $a\nmcpt $b>$a',
        'cond $a\nd a1 ($a=$a) $b','cond $0\nd a1 $0 #x','mcpt $p|~$q']){
        await g.input.fill(wrong);await g.input.press('Enter');
        assert.equal(await g.input.inputValue(),wrong);
        assert.deepEqual(await g.data(),proof);
        await g.input.press('Escape');
    }
    const v=await legacy(await g.save());
    assert.deepEqual(nativeData(await v.save())[6],rows);
    for(const [,[name,,values]] of rows)await v.cmd('d '+name+' '+['A','B'].slice(0,values.length).join(' '));
    const code=await v.save();
    assert.deepEqual(nativeData(code)[6].slice(-3).map(r=>r[0]),['(A>B)>(A>B)','A>(B>B)','A|~A']);
    await g.load(code);
    assert.doesNotMatch(await g.nav(),/无法恢复/);
}

try{
    await premiseNumbers();
    await survivalNames();
    await namedRows();
    await touchSheets();
    await pureTemplates();
    await exchangeNames();
    await ordinaryDrafts();
    await mixedNotebook();
    await nativeShelfEdits();
    await reusedPolyName();
    await deletedPolyName(false);
    await deletedPolyName(true);
    await decimalBeforeReals();
    await nativeDecimalReplacement();
    await nativeRealRecordings();
    for(const rule of ['dR*1','dQ2R','dCauchy2R'])await nativeRealReplacement(rule);
    await swappedNames();
    await renamedKit();
    await sameNameInSeparateNotebooks();
    await reusedOffShelfKit();
    await changedDependencies();
    await changedDefinition();
    await localExport();
    await ambiguousComments();
    await removeReferencedRule();
    assert.deepEqual(errors,[]);
    console.log('分表触控、行名、局部模板与辅助宏的导学版和 1.0 互转检查通过。');
}finally{await browser.close();}

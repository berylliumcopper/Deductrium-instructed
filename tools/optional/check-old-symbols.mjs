// node tools/optional/check-old-symbols.mjs
// Older workbenches accepted applications of undeclared symbols, even though
// uppercase letters were already unavailable for user-defined functions.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {nativeAlgebra} from '../../guided/engine/algebra/library.js';
import {writeSavedTable} from '../../guided/engine/proof-table.js';
import {symmetryGrants} from '../../guided/optional/symmetry-grants.mjs';
import {toggleExtras} from './settings-ui.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url),errors=[];
const codec=new LegacyCodec('creative');
const system=code=>JSON.parse(codec.deserializeStr(code).split('-(=)-')[2]);
const browser=await chromium.launch();
async function open(){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900}});
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
        const {origin,pathname}=new URL(route.request().url());
        if(origin!=='http://localhost'||!/^\/(guided|original)\//.test(pathname))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(pathname.slice(1),root)),
            ...(/\.m?js$/.test(pathname)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    return page;
}
async function native(commands,code,version='deductrium-main'){
    const p=await open();
    try{
        if(code)await p.addInitScript(s=>localStorage.setItem('deductrium-creative-save',s),code);
        await p.goto('http://localhost/original/'+version+'/index.html?creative');
        await p.locator('#loading.hide').waitFor({state:'attached'});
        await p.locator('#deduct-btn').click();
        const input=p.locator('#action-input');
        for(const cmd of commands){
            await input.fill(cmd);
            await input.press('Enter');
            assert.doesNotMatch(await p.locator('#hint').innerText(),/错误|取消|失败/,cmd);
        }
        await p.locator('#progress-btn').click();
        await p.locator('.progress-btns button').first().click();
        return await p.locator('#progress-txtarea').inputValue();
    }finally{await p.close()}
}
async function load(p,data){
    await p.locator('#open-save').click();
    await p.locator('#import-file').setInputFiles({name:'test.txt',mimeType:'text/plain',buffer:Buffer.from(data)});
    await p.locator('#import-preview button').click();
    await p.waitForFunction(()=>!document.querySelector('#save-dialog').open||
        document.querySelector('#save-result').textContent.startsWith('未载入'));
    assert(!await p.locator('#save-dialog').isVisible(),await p.locator('#save-result').textContent());
    await ready(p);
}
const ready=p=>p.waitForFunction(()=>!document.body.hasAttribute('aria-busy')&&
    document.getElementById('sync').textContent==='已保存到本机');
async function download(p,full=true){
    await p.locator('#open-save').click();
    const [file]=await Promise.all([p.waitForEvent('download'),p.locator(full?'#export-full':'#export-old').click()]);
    const value=await readFile(await file.path(),'utf8');
    await p.locator('#save-dialog .close').click();
    return full?JSON.parse(value):value;
}
const state=async p=>(await download(p)).engine.current;
function checkGranted(current){
    const records=JSON.parse(current.fs)[4];
    for(const key of symmetryGrants.keys())assert(current.hsTable.courseGrants?.includes(key),key);
    for(const name of ['dfGinv','dvGroup','dvHom','dvFn','dfAt'])assert(records[name],name);
}
try{
    const p=await open();
    await p.goto('http://localhost/guided/index.html?creative');
    await ready(p);
    const initial=await download(p);
    // Rule names and bare variables may use the *same text* as a conflicting
    // application. A global string replacement would corrupt both.
    const old=await native([
        'meta f inv x y y=x','meta prd group x x=x',
        'd a1 Ginv(a)=a Ginv','m Ginv','d a1 Group(a) Group','m Group',
        'd a1 OldGinv(a)=a OldGroup(a)','m Shield',
        'd a1 At(f,x)=y Fn(f,d,r)','m Keep',
        'd a1 OtherGinv(a)=a Subgroup(g,m,e,h)','m Tail',
        'hyp Ginv(a)=a $','hyp Group(a) $','hyp Hom(g,m,k,n,f)=b $',
        'd Ginv','d Group','d Shield','d Keep','d Tail'
    ]);
    const original=system(old);
    assert.equal(original[6].length,8);
    await load(p,old);
    const converted=JSON.parse((await state(p)).fs);
    const renamed=converted[6][0][0].match(/^(OldGinv\d+)\(a\)=a$/)?.[1];
    const predicate=converted[6][1][0].match(/^(OldGroup\d+)\(a\)$/)?.[1];
    assert(renamed&&predicate,'both short aliases already belong to the old proof');
    assert.equal(converted[6][2][0],'OldHom(g,m,k,n,f)=b');
    for(const name of ['dfinv','dvgroup','Shield','Keep','Tail'])
        assert.deepEqual(converted[4][name],original[4][name],name);
    for(const [name,replacement,index] of [['Ginv',renamed,3],['Group',predicate,4]]){
        const expected=JSON.stringify(original[4][name]).replaceAll(name+'(a)',replacement+'(a)');
        assert.deepEqual(converted[4][name],JSON.parse(expected));
        assert.deepEqual(converted[6][index][1],[name,[],[]]);
    }
    await toggleExtras(p,true);
    await p.reload();await ready(p);
    const saved=await state(p);
    checkGranted(saved);
    assert.deepEqual(JSON.parse(saved.fs)[6],converted[6]);
    const commands=['d Ginv','d Group','d dfGinv','d dvGroup','d dfinv','d dvgroup'];
    const roundTrip=await native(commands,await download(p,false));
    const returned=system(roundTrip);
    assert.deepEqual(returned[6].slice(-commands.length).map(r=>r[1][0]),commands.map(c=>c.slice(2)));
    await load(p,roundTrip);
    const restored=await state(p);
    checkGranted(restored);
    assert.deepEqual(JSON.parse(restored.fs)[6],returned[6]);
    // Correct signatures on their own are already meaningful and stay intact.
    const correct=await native(['d a1 Ginv(g,m,e,a)=a Group(g,m,e)','m Valid','d Valid']);
    await load(p,correct);
    const valid=JSON.parse((await state(p)).fs);
    assert.deepEqual(valid[4].Valid,system(correct)[4].Valid);
    assert.deepEqual(valid[6],system(correct)[6]);

    // The only invalid use of At occurs as a formula inside a recording.
    // Its sort comes from a built-in rule, a user macro or a derived rule.
    // The same text is a valid substitution for a7 in each of these saves.
    for(const [setup,command,arg] of [
        [[], 'd a1 At(f,x) p',0],
        [['d a1 $p $q','m Intro'], 'd Intro At(f,x) p',0],
        [[], 'd va1 x At(f,x) p',1]
    ]){
        const inside=await native([...setup,command,'d a1 q r','m Hidden',
            'd a7 At(f,x)','m Term','d Hidden','d Term']);
        const expected=system(inside);
        const replacements=expected[4].Hidden[2][0][2];
        assert.equal(replacements[arg],'At(f,x)');
        replacements[arg]='OldAt(f,x)';
        await load(p,inside);
        const isolated=await state(p);
        checkGranted(isolated);
        const actual=JSON.parse(isolated.fs);
        for(const key of Object.keys(expected[4]))assert.deepEqual(actual[4][key],expected[4][key],command);
        assert.deepEqual(actual[6],expected[6],command);
    }

    // A conditional macro must be transformed by the kernel to determine
    // the signature of its derived rules. Rename the underlying macro to
    // make 1.0 store it *after* the two callers. Only a7 needs a term.
    const conditional=await native([
        'hyp $p $','d <a1 0 $q','m Intro','hyp $p $','d Intro 0 $q','m Nested',
        'hyp r>p $','hyp Vz:p $','hyp p $','d >Nested p At(f,x)','d cNested 0 At(f,x)',
        'd vNested 1 At(f,x)','d uNested 2 z At(f,x)','d a7 At(f,x)','m Multi',
        'rename Intro Basis','hyp r>p $','hyp Vz:p $','hyp p $','d Multi 0 1 2','d >Nested p At(f,x)'
    ]);
    const earlier=system(conditional);
    assert.deepEqual(Object.keys(earlier[4]),['Nested','Multi','Basis']);
    await load(p,conditional);
    const migrated=await state(p);
    checkGranted(migrated);
    const restoredCalls=JSON.parse(migrated.fs)[4].Multi[2];
    assert.deepEqual(restoredCalls.map(entry=>entry[2].at(-1)),[...Array(4).fill('OldAt(f,x)'),'At(f,x)']);
    const replay=system(await native(['inln 3'],await download(p,false)));
    assert.deepEqual(replay[6].slice(3,8).map(row=>row[1]),restoredCalls);
    assert.deepEqual(replay[6][3],replay[6][8]);

    // Original 1.0 allowed the same undeclared name in different roles on
    // separate lines. Only predicate occurrences conflict with the new At.
    const mixed=await native(['d a1 At(f,x) p','m Predicate','d a7 At(f,x)','m Term',
        'hyp At(f,x) $','hyp At(f,x)=y $','d Predicate','d Term']);
    const expected=system(mixed);
    const rename=value=>JSON.parse(JSON.stringify(value).replaceAll('At(f,x)','OldAt(f,x)'));
    expected[4].Predicate=rename(expected[4].Predicate);
    for(const i of [0,2])expected[6][i]=rename(expected[6][i]);
    await load(p,mixed);
    const refreshed=await state(p);
    checkGranted(refreshed);
    const both=JSON.parse(refreshed.fs);
    for(const key of ['Term','Predicate'])assert.deepEqual(both[4][key],expected[4][key]);
    assert.deepEqual(both[6],expected[6]);

    // A released guided export can park an entire proof and its macro
    // outside the native system. Exercise both halves of the same save.
    const raw=await native(['d dR*1','d a1 Group(a) p','m Mixed','d Mixed']);
    const parts=codec.deserializeStr(raw).split('-(=)-'),sys=JSON.parse(parts[2]);
    const table={active:true,classic:{sheets:[{id:'mixed',name:'实数',rows:sys[6],input:''}],index:0}};
    nativeAlgebra(table,sys);
    assert(table.algebra.held.Mixed&&table.algebra.parked&&!sys[4].Mixed&&!sys[6].length);
    parts[0]=JSON.stringify(writeSavedTable(JSON.parse(parts[0]),table));
    parts[2]=JSON.stringify(sys);
    await load(p,await native([],codec.serializeStr(parts.join('-(=)-'))));
    const recovered=await state(p),combined=JSON.parse(recovered.fs);
    checkGranted(recovered);
    assert.deepEqual(combined[4].Mixed,JSON.parse(JSON.stringify(system(raw)[4].Mixed).replaceAll('Group(a)','OldGroup(a)')));
    assert.deepEqual(combined[6],[['OldGroup(a)>(p>OldGroup(a))',['Mixed',[],[]]]]);

    // The numeric chapter went through the same transition. Early 1.0
    // lacked the constant Qsqrt2. The December build still lacked Rising.
    for(const [version,formula,want] of [
        ['deductrium-main','Q2R(a,b)=c','OldQ2R(a,b)=c'],
        ['deductrium-main','Qsqrt2','OldQsqrt2'],
        ['deductrium-20261212/deductrium-main','Rising(a,b)','OldRising(a,b)'],
        ['deductrium-20261212/deductrium-main','Qsqrt2=Qsqrt2','Qsqrt2=Qsqrt2']
    ]){
        const prior=await native(['d a1 '+formula+' p','m Typed','d Typed'],null,version);
        await load(p,prior);
        const restored=JSON.parse((await state(p)).fs);
        assert.equal(restored[4].Typed[2][0][2][0],want);
        assert.equal(restored[6][0][0],system(prior)[6][0][0].replaceAll(formula,want));
    }

    // The first substitution in the active prompt has already been
    // accepted. The editable next substitution and notes remain plain text.
    const current=initial.engine.current;
    const active=current.hsTable.classic.sheets[current.hsTable.classic.index];
    active.pending=['d','a1','At(f,x)'];active.input='$0';
    current.hsTable.classic.sheets.push({id:'prior',name:'旧表',rows:[['Classes(a)',null],['x=y',null]],
        pending:['d','.',1,'At(f,x)'],lastDeduction:'<a8',input:'1'});
    const proof={id:'prior2',rows:[['Group(a)',null],['Group(a)>(p>Group(a))',['a1',[],['Group(a)','p']]]],
        input:'hyp Group(a)',lastFormula:'⊢Group(a)>(p>Group(a))'};
    initial.book.drafts['.i']={id:'.i',version:1,zone:'',proof};
    initial.book.notes['.i']='Group(a)';
    initial.book.drafts.aa={id:'aa',version:1,zone:'',props:[['At(f,x)',null]],commandText:'hyp At(f,x)'};
    initial.engine.options.enabled=true;
    await load(p,JSON.stringify(initial));
    await p.reload();await ready(p);
    const full=await download(p),reloaded=full.engine.current;
    checkGranted(reloaded);
    const book=reloaded.hsTable.classic,prior=book.sheets.find(s=>s.id==='prior');
    assert.deepEqual(prior.rows,[['OldClasses(a)',null],['x=y',null]]);
    assert.deepEqual(prior.pending,['d','.',1,'OldAt(f,x)']);
    assert.deepEqual(book.sheets[book.index].pending,['d','a1','OldAt(f,x)']);
    assert.deepEqual(full.book.drafts['.i'].proof,{
        ...proof,rows:[['OldGroup(a)',null],['OldGroup(a)>(p>OldGroup(a))',['a1',[],['OldGroup(a)','p']]]],
        lastFormula:'⊢OldGroup(a)>(p>OldGroup(a))'
    });
    assert.equal(full.book.notes['.i'],'Group(a)');
    assert.deepEqual(full.book.drafts.aa,{...initial.book.drafts.aa,props:[['OldAt(f,x)',null]]});
    await p.locator('[data-layer="fs"]').click();
    const frame=p.frameLocator('#engine'),input=frame.locator('#action-input');
    await input.fill('p');await input.press('Enter');
    assert.equal(JSON.parse((await state(p)).fs)[6].at(-1)[0],'OldAt(f,x)>(p>OldAt(f,x))');
    await frame.locator('#classic-sheets [role=tab]').filter({hasText:'旧表'}).click();
    await input.press('Enter');
    assert.equal(JSON.parse((await state(p)).fs)[6].at(-1)[0],'OldAt(f,x)>OldAt(f,y)');
    assert.deepEqual(errors,[]);
    console.log('Legacy symbols: old macros, variables, occupied aliases, valid signatures, inactive sheets and 1.0 round trip OK');
}finally{await browser.close()}

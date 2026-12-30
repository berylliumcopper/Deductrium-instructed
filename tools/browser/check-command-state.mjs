// Fresh workbench, including the real sheet, backup and question-draft paths.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const browser=await chromium.launch();
try {
    const page=await browser.newPage({viewport:{width:1300,height:850}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let prompts=0,renameTo;
    page.on('dialog',d=>{if(d.type()==='prompt')prompts++;return d.accept(renameTo)});
    await page.route('http://localhost/**',route=>{
        const {pathname}=new URL(route.request().url());
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<iframe src="/workbench.html?creative" width="1250" height="800"></iframe>'});
        const contentType=pathname.endsWith('.mjs')?'text/javascript':undefined;
        return route.fulfill({path:fileURLToPath(new URL('.'+pathname,root)),contentType});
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
    const backup=()=>rpc('snapshot'),restore=state=>rpc('restore',{state:JSON.parse(JSON.stringify(state))});
    const state=await backup();
    assert.equal(state.current.mode,'creative');
    await rpc('select',{id:'aa'});
    const run=async(...lines)=>{for(const line of lines){await input.fill(line);await input.press('Enter')}};
    const book=async()=>(await backup()).current.hsTable.classic;
    const sheet=async()=>{const b=await book();return b.sheets[b.index]};
    const formulas=async()=>(await sheet()).rows.map(row=>row[0]);
    const tab=i=>frame.getByRole('tab').nth(i).click();
    const add=()=>frame.getByRole('button',{name:'新建推理表'}).click();
    const reject=async line=>{
        const before=(await backup()).current;
        await run(line);
        const after=(await backup()).current;
        assert.equal(after.fs,before.fs,line);
        assert.deepEqual(after.favorites,before.favorites,line);
        assert.deepEqual(after.hsTable.ruleComments,before.hsTable.ruleComments,line);
        const refs=s=>s.hsTable.classic.sheets.map(({rows,lastDeduction})=>[rows,lastDeduction]);
        assert.deepEqual(refs(after),refs(before),line);
        await input.press('Escape');
    };

    // Candidate selection in the IME belongs to the text editor, even if
    // the command box already has a matching completion.
    const composing=(field,key)=>field.evaluate((el,key)=>el.dispatchEvent(
        new KeyboardEvent('keydown',{key,isComposing:true,cancelable:true,bubbles:true})),key);
    await frame.locator('#classic-sheets').getByRole('button',{name:'改名'}).click();
    const nameField=frame.getByRole('textbox',{name:'推理表名称'});
    await nameField.fill('未确认');
    assert(await composing(nameField,'Enter'));
    assert(await composing(nameField,'Escape'));
    assert.equal(await nameField.inputValue(),'未确认');
    await nameField.press('Escape');
    assert.equal((await sheet()).name,'推理表 1');
    await input.fill('d a');
    await frame.locator('#autocomplete-list li').first().waitFor();
    for(const key of ['ArrowDown','Tab','Enter'])assert(await composing(input,key),key);
    assert.equal(await input.inputValue(),'d a');
    await input.press('Escape');
    await run('d a1 A B d . C D');
    assert.deepEqual(await formulas(),['A>(B>A)','C>(D>C)']);
    for(const line of ['m Foo extra','clear d a1 A B d mp 0 0','pop bogus','d a1 C D extra',
        'hyp H $ bogus','meta c foo x x=x extra','m Foo d Foo bogus','clear m aBad'])await reject(line);
    // A rejected line must not detach the assertion system from its rule
    // table. The next declaration still determines the arity of applications.
    await run('meta f unary x y y=x');
    await reject('d a7 unary(x,z)');
    // Escape selects the rejected parameter for correction.
    await run('unary(x)');
    assert.equal((await formulas()).length,3);
    await run('pop');
    await run('m Foo d Foo');
    assert.equal((await sheet()).rows[0][1][0],'Foo');
    await add();
    await reject('rename Foo Bar bogus');
    await run('del Foo');
    assert.match(await frame.locator('#hint').innerText(),/推理表 1/);
    await tab(0);
    await run('clear');
    const emptyDraft=await rpc('draft');
    await input.fill('d a1 draft');
    const oldDraft=await rpc('draft');
    await input.fill('');
    await tab(1);
    await reject('del Foo bogus');
    await run('rename Foo Bar');
    assert.equal((await book()).sheets[0].lastDeduction,'Bar');
    await run('del Bar','d a1 A B m Bar');
    await restore(await backup());
    await tab(0);
    await run('d .');
    assert.deepEqual(await formulas(),[]);
    assert.match(await frame.locator('#hint').innerText(),/还没有上一条/);
    await run('d a1 F G m Foo');
    const beforeEmpty=await book();
    assert((await rpc('resumeDraft',{draft:emptyDraft})).skipped);
    assert.deepEqual(await book(),beforeEmpty,'只记得上一条规则时不应恢复空表');
    await rpc('resumeDraft',{draft:oldDraft});
    assert.equal(await input.inputValue(),'d a1 draft');
    assert.equal((await sheet()).lastDeduction,null);

    await run('d a1 A');
    await input.fill('B → C');
    const expected='A>((B>C)>A)';
    const saved=await backup(),draft=await rpc('draft');
    for(const resume of [
        async()=>{await tab(1);await tab(0)},
        async()=>{await tab(1);await restore(await backup());await tab(0)},
        ()=>restore(saved),()=>rpc('resumeDraft',{draft}),
        ()=>frame.getByRole('button',{name:'复制表'}).click()
    ]){
        await resume();
        assert.equal(await input.inputValue(),'B → C');
        assert.match(await frame.locator('#autocomplete-list').innerText(),/A>\(\(B>C\)>A\)/);
        await input.press('Enter');
        assert.deepEqual(await formulas(),[expected]);
        await restore(saved);
    }
    await input.press('Enter');
    await frame.locator('#prop-list [ast-string="A"]').first().click();
    await tab(1);await tab(0);
    assert.equal(await input.inputValue(),'A');
    await restore(await backup());
    assert.equal(await input.inputValue(),'A');
    assert.deepEqual(await input.evaluate(el=>[el.selectionStart,el.selectionEnd]),[0,1]);
    assert.deepEqual(await formulas(),[expected]);
    const invalid=await backup(),tabs=invalid.current.hsTable.classic;
    tabs.sheets[tabs.index].pending=['clear'];
    await restore(invalid);
    assert.deepEqual(await formulas(),[expected]);

    // A selected rule is a reference, even before its last premise is submitted.
    await restore(state);
    await run('hyp $A $B $','d .& 0 1','m join','hyp A B $','d join 0');
    await input.fill('1');
    await add();
    await run('hyp H>A H>B $','d cjoin 0');
    await add();
    await run('meta cmt join');
    await input.fill('.&1');
    await add();
    await tab(1);
    await tab(3);
    await reject('rename join both bogus');
    assert.equal((await book()).sheets[0].pending[1],'join');
    await run('del join');
    assert.match(await frame.locator('#hint').innerText(),/推理表 1/);
    await run('rename join both','hyp $A $B $','d .& 1 0','m join');
    await restore(await backup());
    assert.deepEqual((await book()).sheets[2].pending,['meta','cmt','both']);
    await tab(1);
    assert.equal(await input.inputValue(),'d cboth 0');
    await run('d cboth 0 1');
    assert.equal((await formulas()).at(-1),'H>(A&B)');
    await tab(0);
    await input.press('Enter');
    await run('d join 0 1');
    assert.deepEqual(await formulas(),['A','B','A&B','B&A']);
    await run('inln 2','inln 3','rename both left');
    await add();
    await run('rename join right');
    await restore(await backup());
    assert.deepEqual((await book()).sheets[0].inline.map(([,row])=>row[1][0]),['left','right']);

    // The shelf must show the original formulas immediately, including
    // derived rules with multiple operators, and after a fresh deserialize.
    await restore(state);
    await run('hyp $A $B $','d .& 0 1','m PairRule','meta dt PairRule','meta dt >PairRule',
        'meta cvt >>PairRule','meta cvt v>>PairRule','mm WithPair r :PairRule,r');
    const shelf=frame.locator('#deduct-list');
    const search=frame.locator('#rule-search');
    const prefixes=['','>','>>','v>>','vv>>'];
    const row=key=>shelf.locator('[data-key="'+key+'"]');
    async function readChain(name){
        await search.fill(name);
        const values=[];
        for(const prefix of prefixes){
            const key=prefix+name;
            assert.equal(await row(key).count(),1,key);
            const formula=await row(key).locator('.rule-formula').innerText();
            assert.notEqual(formula,key,'缺少 '+key+' 的公式');
            values.push(formula);
        }
        return values;
    }
    const chain=await readChain('PairRule');
    await run('d >>PairRule $A $B','m PairRuleCopy','d PairRuleCopy A B');
    const beforeRename=await formulas();
    await reject('rename PairRule Other bogus');
    const context=frame.locator('.rule-context-menu');
    const menuRename=context.getByRole('button',{name:'重命名'});
    const note=name=>row(name).locator('.theorem-comment');
    const annotate=async(name,text)=>{
        await row(name).click({button:'right'});
        renameTo=text;
        await context.getByRole('button',{name:'注释'}).click();
        renameTo=undefined;
    };
    const original='合取 <b>保留原文</b> -(=)-';
    const beforeNotes=(await backup()).current.fs;
    await annotate('PairRule',' '+original+' ');
    await annotate('>PairRule','保留第一层前件');
    assert.equal(await note('PairRule').textContent(),original);
    assert.equal(await note('PairRule').locator('b').count(),0);
    assert(await row('PairRule').evaluate(el=>el.querySelector('.theorem-comment').getBoundingClientRect().bottom<=el.querySelector('.rule-formula').getBoundingClientRect().top));
    assert.equal((await backup()).current.fs,beforeNotes);
    await reject('rename PairRule Other bogus');
    const viaMenu=async(from,to)=>{
        await row(from).click({button:'right'});
        assert(await menuRename.isEnabled());
        renameTo=to;
        await menuRename.click();
        renameTo=undefined;
    };
    await run('entr >>PairRule');
    assert.match(await frame.locator('#hint').innerText(),/>>PairRule/);
    await viaMenu('PairRule','set.=');
    assert.match(await frame.locator('#hint').innerText(),/>>set\.=/);
    await input.press('Escape');await input.press('Escape');
    assert.deepEqual(await readChain('set.='),chain);
    const renamed=await backup();
    const system=JSON.parse(renamed.current.fs);
    assert.equal(system[3][0].at(-1)[2],':set.=,$$r');
    assert.equal(system[4].PairRuleCopy[2][0][0],'>>set.=');
    await run('inln 0');
    assert.equal((await sheet()).rows[0][1][0],'>>set.=');
    assert.deepEqual(await formulas(),beforeRename);
    await restore(renamed);
    assert.deepEqual(await readChain('set.='),chain);
    const derived=row('>set.=');
    assert.equal(await note('set.=').textContent(),original);
    assert.equal(await note('>set.=').textContent(),'保留第一层前件');
    await derived.click({button:'right'});
    assert(await menuRename.isDisabled());
    await context.press('Escape');
    await frame.locator('#organize').click();
    await derived.click();
    assert(await frame.locator('#rename-item').isDisabled());
    const editComment=frame.locator('#annotate-item');
    assert(await editComment.isEnabled());
    renameTo='   ';
    await editComment.click();
    renameTo=undefined;
    assert.equal(await note('>set.=').count(),0);
    await row('set.=').click({modifiers:['Control']});
    assert(await editComment.isDisabled());
    await derived.click();
    const before=prompts;
    await shelf.press('F2');
    assert.equal(prompts,before);
    await frame.locator('#organize').click();
    await run('rename >set.=');
    assert.match(await frame.locator('#hint').innerText(),/无法重命名/);
    assert.equal(prompts,before);
    await input.press('Escape');
    await run('clear','d >>set.= A B');
    assert.deepEqual(await formulas(),beforeRename);
    await run('clear','hyp A B $','d set.= 0');
    await add();await tab(0);
    assert.equal(await input.inputValue(),'d set.= 0');
    await viaMenu('set.=','Both');
    assert.equal(await input.inputValue(),'d Both 0');
    await run('d Both 0 1');
    assert.equal((await formulas()).at(-1),'A&B');
    await search.fill('Both');
    await run('entr p2');
    await viaMenu('Both','PairAgain');
    assert.match(await frame.locator('#hint').innerText(),/p2 \(PairAgain 0,1\)/);
    await input.press('Escape');await input.press('Escape');
    assert.equal((await sheet()).rows[2][1][0],'PairAgain');
    console.log('PASS: renamed formula chain, disabled actions, macro dependencies, meta macros and expansion views');

    await rpc('import',{code:await rpc('export')});
    await search.fill('保留原文');
    assert.equal(await note('PairAgain').textContent(),original);
    assert.equal(await note('>PairAgain').count(),0);
    await restore(state);
    await run('d a1 A B m ShortLemma');
    await search.fill('ShortLemma');
    await annotate('ShortLemma','临时标注');
    await reject('del ShortLemma bogus');
    await run('del ShortLemma','d a1 C D m ShortLemma');
    assert.equal(await row('ShortLemma').count(),1);
    assert.equal(await note('ShortLemma').count(),0);
    assert.equal((await backup()).current.hsTable.ruleComments,undefined);
    console.log('PASS: rule annotations, rollback, rename, search, import and name reuse');

    // A replacement can be saved before Enter, or pasted and executed immediately.
    await restore(state);
    const batch='d .i B\nd .i C';
    await run('d .i A','d mp 0 0');
    await input.fill(batch);
    await restore(await backup());
    assert.equal(await input.inputValue(),batch);
    await input.press('Enter');
    await run('d mp 0 0','d .i D\nd mp 0 0\nd .i F');
    assert.deepEqual(await formulas(),['A>A','B>B','C>C','D>D']);
    assert.equal(await input.inputValue(),'d mp 0 0\nd .i F');
    await input.press('Escape');
    await rpc('select',{id:'aa'});
    await run('d mp 0 0');
    await rpc('fillProofLine',{id:'aa',text:'d .i G'});
    await input.press('Enter');
    assert.equal((await formulas()).at(-1),'G>G');

    // New declarations are exclusive. Build a legacy overlap from independent
    // valid definitions to test both directions of the deletion check.
    await restore(state);
    await run('meta c oldkey x x=x','meta f oldfun x y y=x','meta c oldtag x x=x','meta prd oldpred x x=x');
    for(const line of ['meta f oldkey x y y=x','meta prd oldkey x x=x','meta c oldfun x x=x',
        'meta c oldpred x x=x','meta f oldpred x y y=x','meta prd oldfun x x=x'])await reject(line);
    const legacy=await backup();
    legacy.current.fs=legacy.current.fs.replaceAll('oldfun','oldkey').replaceAll('oldpred','oldtag');
    await restore(legacy);
    await run('d a7 oldkey(x)','d a7 oldtag','d a7 (Z,Q)','d a7 Z(Q(x))');
    assert.equal((await formulas()).length,4);
    await add();
    await run('del dcoldkey','del dvoldtag');
    const rules=JSON.parse((await backup()).current.fs)[4];
    assert.ok(!rules.dcoldkey && !rules.dvoldtag && rules.dfoldkey && rules.dcoldtag);
    await reject('del dfoldkey');
    await reject('del dcoldtag');
    await restore(await backup());
    await tab(0);
    await run('d .& 0 1');
    assert.equal((await formulas()).at(-1),'(oldkey(x)=oldkey(x))&(oldtag=oldtag)');
    assert.deepEqual(errors,[]);
    console.log('PASS: renamed prompts and inline calls, replacement batches, definition collisions and legacy dependencies');
    console.log('PASS: atomic command lines, cross-sheet repeat, prompts, copy, backup and draft restore');
} finally { await browser.close() }

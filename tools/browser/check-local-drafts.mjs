// node tools/browser/check-local-drafts.mjs
// A clean creative workbench with the optional input methods enabled.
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
    await page.route('http://localhost/**',route=>{
        const {pathname}=new URL(route.request().url());
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<iframe src="/workbench.html?creative" width="1250" height="800"></iframe>'});
        const contentType=pathname.endsWith('.mjs')?'text/javascript':undefined;
        return route.fulfill({path:fileURLToPath(new URL('.'+pathname,root)),contentType});
    });
    await page.goto('http://localhost/');
    const frame=page.frameLocator('iframe'),find=s=>frame.locator(s),input=find('#action-input');
    await find('#panel-1.show').waitFor();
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
    const backup=()=>rpc('snapshot'),restore=state=>rpc('restore',{state});
    await rpc('setOption',{enabled:true});
    const clean=await backup(),reload=async()=>restore(await backup());
    const proof=async()=>JSON.parse((await backup()).current.fs);
    const rows=async()=>(await proof())[6],last=async()=>(await rows()).at(-1)?.[0];
    const click=s=>find(s).click(),cancel=()=>input.press('Escape');
    const fresh=()=>frame.getByRole('button',{name:'新建推理表'}).click();
    const tab=i=>find('#classic-sheets [role=tab]').nth(i).click();
    const preview=async text=>{await input.fill(text);await click('#assist-check')};
    const enter=async text=>{if(text!=null)await input.fill(text);await input.press('Enter')};
    async function reject(text){
        const before=await proof();
        await enter(text);
        assert.deepEqual(await proof(),before,'A rejected draft changed proofs or registered a rule');
        assert.equal(await input.inputValue(),text);
        assert.ok(await find('#assist-message').innerText());
        await cancel();
    }
    async function check(label,run){
        await restore(clean);
        await run();
        assert.deepEqual(errors,[]);
        console.log('OK',label);
    }
    const chain='cond a\nd mp p0 1\nd mp p1 2';
    await check('two immediate clicks fill mp without a stale scope',async()=>{
        await click('#classic-forward-tab');
        const refs=find('#assist-rows button:enabled');
        const draft='cond p>q\ncond p\nd mp ';
        await preview(draft);
        const second=await refs.nth(1).boundingBox();
        await refs.first().click();
        // Do not use a locator for this click. Auto-wait would conceal
        // a disappearing keypad and deliver the click to a future preview.
        await page.mouse.click(second.x+second.width/2,second.y+second.height/2);
        assert.equal(await input.inputValue(),draft+'1 2 ');
        assert.deepEqual(await refs.allTextContents(),['1','2','3']);
        assert.match(await find('#assist-rows .closed').last().innerText(),/p→q/);
        assert.equal((await rows()).length,0);
        await click('[data-assist=pop]');
        await click('#assist-check');
        assert.deepEqual(await refs.allTextContents(),['1','2']);
        await reject((await input.inputValue())+'d mp 1 3');
        await preview(draft+'1 2');
        await reject(draft.replace('cond p\n','cond r\n')+'1 2');
        await enter(draft+'1 2');
        assert.equal(await last(),'(p>q)>(p>q)');
    });
    await check('renamed rules, row names and draft restoration discard the previous preview',async()=>{
        await rpc('select',{id:'aa'});
        await enter('d a1 $0 $1');
        await enter('m Bright');
        await enter('hyp p $');
        await enter('name p0 seed');
        const text='cond r\nd Bright p r\nd mp 2 seed';
        await preview(text);
        const results=find('#assist-rows .assist-row');
        assert.match(await results.last().innerText(),/r→.*r→p/);
        await find('#rule-search').fill('Bright');
        await click('#organize');
        await click('#deduct-list [data-key="Bright"]');
        page.once('dialog',dialog=>dialog.accept('FreshRule'));
        await click('#rename-item');
        await click('#organize');
        assert.equal(await results.count(),0);
        const renamed=text.replace('Bright','FreshRule');
        assert.equal(await input.inputValue(),renamed);
        await click('#assist-check');
        const saved=await rpc('draft');
        await fresh();
        assert.equal(await results.count(),0);
        await enter('hyp q $');
        await enter('name p0 seed');
        await reject(renamed);
        await preview('cond s\nd FreshRule q s\nd mp 2 seed');
        await tab(0);
        assert.equal(await results.count(),0);
        assert.equal(await input.inputValue(),renamed);
        await cancel();
        await preview('cond t\nd FreshRule p t\nd mp 2 seed');
        await rpc('resumeDraft',{draft:saved});
        assert.equal(await results.count(),0);
        assert.equal(await input.inputValue(),renamed);
        await enter();
        assert.equal(await last(),'r>(r>p)');
    });
    await check('preview indices survive a drag attempt',async()=>{
        async function drag(){
            const box=n=>find('#prop-list .idx').nth(n).boundingBox();
            const [a,b]=await Promise.all([box(2),box(1)]);
            await page.mouse.move(a.x+10,a.y+10);
            await page.mouse.down();
            await page.mouse.move(b.x+10,b.y+2,{steps:7});
            await page.mouse.up();
        }
        await enter('hyp a=b a=c d=a $');
        const before=await rows();
        await preview('d msbt> p0 p1 1');
        assert.match(await find('#assist-preview').innerText(),/b=c/);
        await drag();
        assert.deepEqual(await rows(),before);
        await enter();
        assert.equal(await last(),'b=c');
        await drag(); // Control: same gesture really moves p2 once the draft has been submitted.
        assert.equal((await rows())[1][0],'d=a');
        await reload();
        assert.equal(await last(),'b=c');
    });
    await check('closed premise cannot be inserted by clicking its formula',async()=>{
        const text='cond x@a\nd a1 p q\npop\nd mp ';
        await preview(text);
        const row=find('#assist-rows .assist-row').first();
        assert.ok(await row.locator('button').isDisabled());
        await row.locator('span.freeVar').first().click();
        assert.equal(await input.inputValue(),text);
    });
    await check('Escape belongs to the focused editor',async()=>{
        await enter('hyp a>b b>c $');
        await preview(chain);
        await find('#rule-search').fill('mp');
        await find('#rule-search').press('Escape');
        assert.equal(await find('#rule-search').inputValue(),'');
        assert.equal(await input.inputValue(),chain);
        await rpc('layer',{layer:'tt'});
        await find('#type-search').fill('nat');
        await find('#type-search').press('Escape');
        await rpc('layer',{layer:'fs'});
        assert.equal(await input.inputValue(),chain);
        await cancel();
        assert.equal(await input.inputValue(),'');
    });
    for(const via of ['sheet','snapshot','question']){
        await check('pending local pop after '+via+' restore',async()=>{
            if(via==='question')await rpc('select',{id:'aa'});
            await enter('hyp h>r h $');
            await enter('d mp 0 1');
            await click('#classic-forward-tab');
            // A failed attempt and a command not yet submitted both leave "pop" in the input.
            if(via==='sheet'){
                await enter('pop');
                assert.equal(await last(),'r');
                await fresh();
                await click('#classic-ordinary-tab');
                await tab(0);
            }else{
                await input.fill('pop');
                if(via==='snapshot')await reload();
                else{
                    const draft=await rpc('draft');
                    await cancel();
                    await click('#classic-ordinary-tab');
                    await rpc('resumeDraft',{draft});
                }
            }
            assert.equal(await input.inputValue(),'pop');
            await enter();
            assert.equal(await last(),'r','local pop undid a permanent row');
            await cancel();
            await click('#classic-ordinary-tab');
            await enter('pop');
            assert.equal(await last(),'h');
        });
    }
    await check('pasted local draft supersedes a pending hyp prompt',async()=>{
        await enter('hyp a>b b>c');
        await preview(chain);
        await fresh();
        await tab(0);
        assert.equal(await input.inputValue(),chain);
        assert.match(await find('#hint').innerText(),/d mp/);
        await enter();
        assert.equal(await last(),'a>c');
    });
    for(const enabled of [false,true]){
        await check('repeated hyp keeps command words as formulas, assistant '+enabled,async()=>{
            await rpc('setOption',{enabled});
            await enter('hyp');
            for(const text of ['name','cond','var','match','mcnt','mcpt','name > p','cond > q','var @ s','m > p','m @ s','m (p)']){
                await enter(text);
                assert.equal(await last(),text.replaceAll(' ',''));
            }
            await input.fill('match');
            await rpc('setOption',{enabled:!enabled});
            await reload();
            await enter();
            assert.equal(await last(),'match');
            await enter('$');
            // Above, var is a formula in one example and a term in
            // another. A single macro cannot bind it in both roles.
            await fresh();
            await enter('d a1 x y');
            assert.equal(await last(),'x>(y>x)');
            await enter('hyp');
            await enter('m Bright');
            assert.ok((await proof())[4].Bright,await find('#hint').innerText());
        });
        await check('semicolons in classic rule names, assistant '+enabled,async()=>{
            await rpc('setOption',{enabled});
            await enter('d a1 $0 $1');
            await enter('m Bright;cond');
            await enter('mcdt Bright;cond');
            await enter('mvt Bright;cond');
            assert.deepEqual((await proof())[5].slice(-3),['Bright;cond','uBright;cond','cBright;cond']);
            await enter('d Bright;cond p q');
            assert.deepEqual((await rows())[0],['p>(q>p)',['Bright;cond',[],['p','q']]]);
            await input.fill('Bright;cond x y');
            await fresh();
            await enter('rename Bright;cond New;var');
            await tab(0);
            await rpc('setOption',{enabled:!enabled});
            await reload();
            assert.equal(await input.inputValue(),'d New;var x y');
            await enter();
            assert.deepEqual((await rows())[1],['x>(y>x)',['New;var',[],['x','y']]]);
            await fresh();
            await enter('d a1 $0 $1 m Blue;match');
            await enter('d New;var p q d Blue;match x y');
            assert.deepEqual((await rows()).map(([formula])=>formula),['p>(q>p)','x>(y>x)']);
            await enter('d cBlue;match p r s');
            assert.equal(await last(),'p>(r>(s>r))');
        });
    }
    await check('a fresh metarule and a repeated rule use the arity on their own sheet',async()=>{
        await enter('d a1 $0 $1');
        await enter('m Blue;cond');
        await enter('d a1 $0 $1');
        await enter('m Bright');
        const before=await proof();
        await input.fill('d cBright p q r d Blue;cond x y');
        assert.deepEqual(await proof(),before,'looking up the arity must not record a rule');
        await fresh();
        await enter('d a1 p q');
        await input.fill('d . Blue x d Blue;cond t p');
        await fresh();
        await enter('d a7 x');
        await enter('rename Blue;cond Glow;var');
        await reload();
        await tab(0);
        assert.equal(await input.inputValue(),'d cBright p q r d Glow;var x y');
        await enter();
        assert.deepEqual((await rows()).map(([formula])=>formula),['p>(q>(r>q))','x>(y>x)']);
        await tab(1);
        assert.equal(await input.inputValue(),'d . Blue x d Glow;var t p');
        await enter();
        assert.deepEqual((await rows()).map(([formula])=>formula),['p>(q>p)','Blue>(x>Blue)','t>(p>t)']);
    });
    await check('a later command on the same line tracks a rename, deletion and rollback',async()=>{
        await enter('d a1 $0 $1');
        await enter('m Bright');
        const text='d a1 (Bright > q) p   Bright x Bright d Bright y (x > z)';
        await input.fill(text);
        await fresh();
        page.once('dialog',dialog=>dialog.accept());
        await enter('del Bright');
        assert.match(await find('#hint').innerText(),/推理表 1.*Bright/);
        await enter('rename Bright Temp error');
        assert.equal((await backup()).current.hsTable.classic.sheets[0].input,text);
        await cancel();
        await enter('rename Bright Glow');
        await reload();
        await tab(0);
        assert.equal(await input.inputValue(),'d a1 (Bright > q) p   d Glow x Bright d Glow y (x > z)');
        await enter();
        assert.deepEqual((await rows()).map(([,step])=>step[0]),['a1','Glow','Glow']);
        assert.equal((await rows())[1][0],'x>(Bright>x)');
    });
    await check('only an actual name command follows the optional switch in a chained line',async()=>{
        await enter('d a1 $0 $1');
        await enter('m name');
        await rpc('setOption',{enabled:false});
        const text='d a1 name q name p0 keep';
        await input.fill(text);
        await rpc('setOption',{enabled:true});
        assert.equal(await input.inputValue(),'d a1 name q d name p0 keep');
        await enter();
        assert.deepEqual((await rows()).map(([value])=>value),['name>(q>name)','p0>(keep>p0)']);
        await fresh();
        await input.fill(text);
        await rpc('setOption',{enabled:false});
        await reload();
        await enter();
        assert.equal(await input.inputValue(),text);
        assert.deepEqual(await rows(),[]);
        await rpc('setOption',{enabled:true});
        await enter();
        assert.deepEqual((await rows()).map(([value])=>value),['name>(q>name)']);
        assert.deepEqual(await find('#prop-list .proof-name').allTextContents(),['keep']);
    });
    await check('a true semicolon block is kept whole and protects its rule references',async()=>{
        await enter('d a1 $0 $1');
        await enter('m y;cond');
        await enter('d a1 $0 $1');
        await enter('m bright');
        const text='d bright p q;cond p;d mp 1 2';
        await preview(text);
        await fresh();
        await enter('rename bright Bad;cond');
        assert.ok((await proof())[4].bright);
        await tab(0);
        await rpc('setOption',{enabled:false});
        await enter();
        assert.deepEqual(await rows(),[]);
        assert.equal(await input.inputValue(),text);
        await rpc('setOption',{enabled:true});
        await enter();
        assert.equal(await last(),'p>(q>p)');
        // Here y is an argument. The matching macro y;cond is irrelevant.
        await enter('d a1 m y;cond p;d a1 x y');
        assert.equal(await last(),'p>(x>(y>x))');
    });
    await check('rewrite restrictions follow the selected occurrence',async()=>{
        await enter('hyp p<>q p>(E!x:(x@a)) p>(E!x:p) p>(Vx:Vx:(x@a)) $');
        for(const pos of ['0','2','-1']){
            await enter('d msbt> p0 p2 '+pos);
            assert.equal(await last(),(pos==='0'?'q':'p')+'>(E!x:q)');
        }
        await enter('d msbt> p0 p1 1');
        assert.equal(await last(),'q>(E!x:(x@a))');
        await enter('d msbt> p0 p2 1');
        assert.equal(await last(),'q>(E!x:p)');
        await enter('d msbt> p0 p3 1');
        assert.equal(await last(),'q>(Vx:(Vx:(x@a)))');
    });
    await check('rewriting must not capture free x',async()=>{
        await enter('hyp p<>(x@b) Vx:p (Vx:p)>p $');
        await reject('d msbt> p0 p1 1');
        await enter('d msbt> p0 p2 -1');
        assert.equal(await last(),'(Vx:p)>(x@b)');
    });
    await check('match with a fixed quantified premise and a separate parameter',async()=>{
        await enter('hyp Vy:((Vx:x@a)>y@a>y@b) Vx:x@a z@a Vx:x@b $');
        await reject('match p0 p3 p2');
        await enter('match p0 p1 p2');
        assert.equal(await last(),'z@b');
        await fresh();
        await enter('hyp (Vx:x@a)>p Vx:x@a $');
        await enter('match p0 p1');
        assert.equal(await last(),'p');
    });
    await check('nested proof rollback and renamed rule in an inactive draft',async()=>{
        await enter('hyp r>s $');
        const text='cond r\nd mp p0 1\ncond t\nd a1 s t\nd mp 4 2\nd mp 5 3\npop';
        await reject(text+'\nd mp 3 1');
        await enter(text);
        const rule=(await rows())[1][1][0];
        assert.ok(rule.startsWith('>'));
        await fresh();
        await enter('hyp r>s $');
        await preview('cond y\nd '+rule+' p0');
        await fresh();
        await enter('rename '+rule.slice(1)+' MyNested');
        await tab(1);
        assert.equal(await input.inputValue(),'cond y\nd >MyNested p0');
        await reload();
        await enter();
        assert.equal(await last(),'y>(r>(t>s))');
    });
    await check('shorthand drafts track a rename, without touching formulas or row commands',async()=>{
        await enter('d a1 $0 $1');
        await enter('m bright');
        await enter('d a1 $0 $1');
        await enter('m name');
        const text='  bright bright q\nname 0 bright\nd a1 bright bright';
        await input.fill(text);
        await fresh();
        await enter('hyp');
        await input.fill('bright');
        await fresh();
        await rpc('setOption',{enabled:false});
        await input.fill('name p q');
        await fresh();
        await rpc('setOption',{enabled:true});
        page.once('dialog',dialog=>dialog.accept());
        await enter('del bright');
        assert.match(await find('#hint').innerText(),/推理表 1.*bright/);
        assert.ok((await proof())[4].bright);
        await enter('rename bright Overwritten garbage');
        assert.equal((await backup()).current.hsTable.classic.sheets[0].input,text);
        await cancel();
        await enter('rename bright L;ight');
        await enter('rename name Wear');
        await reload();
        await tab(0);
        assert.equal(await input.inputValue(),'  d L;ight bright q\nname 0 bright\nd a1 bright bright');
        await enter();
        assert.equal((await rows())[0][1][0],'L;ight');
        assert.equal(await last(),'bright>(bright>bright)');
        assert.deepEqual(await find('#prop-list .proof-name').allTextContents(),['bright']);
        await tab(1);
        assert.equal(await input.inputValue(),'bright');
        await enter();
        assert.deepEqual(await rows(),[['bright',null]]);
        await tab(2);
        assert.equal(await input.inputValue(),'d Wear p q');
        await enter();
        assert.equal(await last(),'p>(q>p)');
    });
    await check('ordinary named mcpt and automatic skeleton use separate syntax',async()=>{
        await enter('mcpt ($0&$1)>$0 leftpart');
        await enter('d leftpart p q');
        assert.equal(await last(),'(p&q)>p');
        await enter('mcpt ((Vx:x@a)&(a=b))>(Vx:x@a)');
        assert.equal(await last(),'((Vx:(x@a))&(a=b))>(Vx:(x@a))');
        await reject('mcpt (a=b)>(b=a)');
    });
    await check('select a rule template and a named target from the sheet',async()=>{
        await enter('hyp Vx:S(x)=S(b) $');
        await enter('name p0 eqn');
        await click('[data-assist="d msbt>"]');
        await find('#rule-search').fill('dS');
        await click('#deduct-list [data-name=dS] .rule-name');
        assert.equal(await input.inputValue(),'d msbt>(dS) ');
        await input.pressSequentially('eqn 1');
        await enter();
        assert.equal(await last(),'(Vx:((xU{x})=S(b)))');
    });
    await check('rename a user rule in a template without changing the target formula',async()=>{
        await enter('d d& $0 $1');
        await enter('m Hblue');
        await preview('d msbt>(Hblue) (Hblue&p) 1');
        await fresh();
        await enter('rename Hblue NewName');
        await tab(0);
        assert.equal(await input.inputValue(),'d msbt>(NewName) (Hblue&p) 1');
        await reload();
        await enter();
        assert.equal(await last(),'(Hblue&p)<>~(Hblue>~p)',await find('#assist-message').innerText());
    });
    await check('select a rule and permanent premises while editing a local block',async()=>{
        await click('#classic-forward-tab');
        await enter('hyp s>t s $');
        await click('[data-assist=cond]');
        await input.pressSequentially('p');
        await enter();
        await click('[data-command=d]');
        await find('#rule-search').fill('mp');
        await click('#deduct-list [data-name=mp] .rule-name');
        await find('#prop-list .val').nth(0).click();
        await find('#prop-list .val').nth(1).click();
        await click('#assist-check');
        await click('[data-assist=pop]');
        await click('#classic-execute');
        assert.equal(await last(),'p>t');
    });
} finally {
    await browser.close();
}

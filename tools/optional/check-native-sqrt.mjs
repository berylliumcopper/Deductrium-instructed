// node tools/optional/check-native-sqrt.mjs
// Early 1.0 left sqrt available. Later editions use it for a real function.
// Build private declarations in the actual early client, not by editing a save.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {nativeAlgebra} from '../../guided/engine/algebra/library.js';
import {writeSavedTable} from '../../guided/engine/proof-table.js';
import {SavesParser} from '../../guided/engine/fs/savesparser.js';
import {ASTParser} from '../../guided/engine/fs/astparser.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url),origin='http://localhost',errors=[];
const codec=new LegacyCodec('creative'),browser=await chromium.launch();
const parts=code=>codec.deserializeStr(code).split('-(=)-');
const system=code=>JSON.parse(parts(code)[2]);

async function open(){
    const page=await browser.newPage({locale:'zh-CN',viewport:{width:1500,height:900}});
    page.setDefaultTimeout(18000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:
            '<script>addEventListener("message",e=>{if(e.data.action==="ready")window.loaded=true})</script>'+
            '<iframe width="1480" height="850" src="/guided/workbench.html?creative"></iframe>'});
        if(!/^\/(?:guided|original)\//.test(url.pathname))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(url.pathname.slice(1),root)),
            ...(/\.m?js$/.test(url.pathname)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    return page;
}
async function run(frame,...commands){
    const input=frame.locator('#action-input');
    for(const line of commands){
        await input.fill(line);
        await input.press('Enter');
        const hint=await frame.locator('#hint').innerText();
        assert.doesNotMatch(hint,/错误|取消|失败|不存在/,line+' '+hint);
        assert.equal(await input.inputValue(),'',line+' '+hint);
    }
}
async function native(commands,code){
    const page=await open();
    try{
        if(code)await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[codec.storageKey,code]);
        await page.goto(origin+'/original/deductrium-main/index.html?creative');
        await page.locator('#loading.hide').waitFor({state:'attached'});
        await page.locator('#deduct-btn').click();
        await run(page,...commands);
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        return await page.locator('#progress-txtarea').inputValue();
    }finally{await page.close()}
}
async function desk(){
    const page=await open();
    await page.goto(origin);
    await page.waitForFunction(()=>window.loaded);
    const frame=page.frameLocator('iframe');
    const rpc=(action,extra={})=>page.evaluate(message=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        const timeout=setTimeout(()=>reject(Error(message.action+' timed out')),15000);
        function receive({data}){
            if(data?.requestId!==requestId)return;
            clearTimeout(timeout);
            removeEventListener('message',receive);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        }
        addEventListener('message',receive);
        document.querySelector('iframe').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
    }),{action,...extra});
    return {page,run:(...lines)=>run(frame,...lines),load:code=>rpc('import',{code}),
        restore:state=>rpc('restore',{state}),save:()=>rpc('export'),snapshot:()=>rpc('snapshot'),
        data:async()=>JSON.parse((await rpc('snapshot')).current.fs)};
}

async function personal(predicate){
    const prefix=predicate?'dv':'df',key=prefix+'sqrt',alias=predicate?'oldsqrt2':'oldsqrt';
    const symbol=prefix+alias;
    const code=await native([
        ...(predicate?['meta f oldsqrt x y y=x']:[]),
        predicate?'meta prd sqrt x,y x=y':'meta f sqrt x y y=x',
        'd '+key,'m Mine','d Mine','m Nested','d v'+key+' z','m Lift',
        predicate?'d a1 sqrt(a,b) p':'d a7 sqrt(a)','d a1 q r','m Hidden',
        'd a1 sqrt p','m sqrt','d sqrt','d Nested','d Lift','d Hidden','d v'+key+' t',
        predicate?'d a1 sqrt(a,b) p':'d a7 sqrt(a)'
    ]);
    const before=system(code);
    assert(before[4][key]&&!before[5].includes('dsqrt'));
    // The macro named sqrt and the bare proposition sqrt have their own
    // meaning. Only applications and references to the old declaration move.
    const moved=record=>JSON.parse(JSON.stringify(record).replaceAll(key,symbol).replace(/\bsqrt\(/g,alias+'('));
    const g=await desk();
    try{
        await g.load(code);
        const after=await g.data();
        assert(!after[4][key]&&after[4][symbol],symbol);
        assert(after[1].includes('sqrt')&&after[predicate?2:1].includes(alias));
        assert(!after[2].includes('sqrt'));
        assert(after[5].includes(symbol)&&!after[5].includes(key)&&after[5].includes('dsqrt'));
        assert.deepEqual(after[4][symbol],moved(before[4][key]));
        if(predicate)assert.deepEqual(after[4].dfoldsqrt,before[4].dfoldsqrt);
        for(const id of ['Mine','Nested','Lift','Hidden','sqrt'])assert.deepEqual(after[4][id],moved(before[4][id]),id);
        assert.deepEqual(after[6],moved(before[6]));
        await g.restore(await g.snapshot());
        assert.deepEqual((await g.data())[6],after[6]);
        await g.run('clear','d Nested','inln 0','inln 0','d dsqrt 2r');
        const rows=(await g.data())[6];
        assert.equal(rows[0][1][0],symbol);
        assert.deepEqual(rows[1][1],['dsqrt',[],['2r']]);
        assert.match(rows[1][0],/\bsqrt\(2r\)=\{q@Q/);
        // A sheet using dsqrt is parked when the target lacks that rule.
        // Bring it back untouched, then run the personal proof on 1.0.
        await g.load(await native([],await g.save()));
        assert.deepEqual((await g.data())[6],rows);
        await g.run('clear');
        const again=await native(['d Nested','inln 0','inln 0','d Lift','d Hidden','d sqrt'],await g.save());
        const returned=system(again);
        assert.deepEqual(returned[6].map(r=>r[1][0]),[symbol,'Lift','Hidden','sqrt']);
        await g.load(again);
        assert.deepEqual((await g.data())[6],returned[6]);
        await g.run('d dsqrt 2r');
        assert.deepEqual((await g.data())[6].at(-1),rows[1]);
        return code;
    }finally{await g.page.close()}
}

// A user's macro can contain an old declaration and take a formula as a
// parameter. Read its signature before converting both the recorded call
// and the live call. The same argument to a7 must stay a term.
async function argumentRoles(){
    for(const [definition,premise,call] of [
        ['meta prd sqrt x x=x','sqrt(a)','d Intro At(f,x)'],
        ['meta f sqrt a,b c c=(a,b)','sqrt(a,b)=c','d vIntro z At(f,x)']
    ]){
        const code=await native([definition,'d a1 '+premise+' $p','m Intro',call,'m Hidden',
            'd Hidden',call,'d a7 At(f,x)']);
        const old=system(code),g=await desk();
        try{
            await g.load(code);
            const saved=await g.data();
            const expected=value=>JSON.parse(JSON.stringify(value)
                .replaceAll('sqrt(','oldsqrt(').replaceAll('At(f,x)','OldAt(f,x)'));
            assert.deepEqual(saved[4].Hidden,expected(old[4].Hidden));
            assert.deepEqual(saved[6],[...expected(old[6].slice(0,2)),old[6][2]]);
            await g.run('inln 0');
            assert.deepEqual((await g.data())[6][0],saved[6][1]);
            await g.load(await native(['clear','d Hidden','inln 0'],await g.save()));
            assert.deepEqual((await g.data())[6],[saved[6][1]]);
            // The import must not relax the current grammar.
            await assert.rejects(g.run(call),/意外出现集合表达式/);
            assert.deepEqual((await g.data())[6],[saved[6][1]]);
        }finally{await g.page.close()}
    }
}

async function unresolvedArguments(code){
    const g=await desk(),old=system(code);
    try{
        // The two identical reflexivity steps do not cite a definition.
        // Only the first is used with the real square root. The second,
        // unrelated line must not be reinterpreted to make the proof pass.
        const lines=['hyp 2r@R $','hyp 2r>=0r $','d a7 sqrt(2r)','d a7 sqrt(2r)',
            'd dsqrt 2r','d mp 4 0','d mp 5 1','d .=t 2 6'];
        await g.run(...lines,'m Trans',...lines);
        const state=await g.snapshot(),sys=JSON.parse(state.current.fs);
        Object.assign(sys[4],old[4]);
        sys[5].push(...Object.keys(old[4]));
        state.current.fs=JSON.stringify(sys);
        const book=state.current.hsTable.classic;
        Object.assign(book.sheets[book.index],{pending:['d','a1','sqrt(a)=b'],input:'p'});
        const status=await g.restore(state);
        assert.deepEqual(status.isolatedMacros,[]);
        const first=await g.data();
        assert.equal(first[4].Trans[2][0][2][0],'sqrt(2r)');
        assert.equal(first[4].Trans[2][1][2][0],'oldsqrt(2r)');
        assert.equal(first[6][2][0],'sqrt(2r)=sqrt(2r)');
        assert.equal(first[6][3][0],'oldsqrt(2r)=oldsqrt(2r)');
        assert.deepEqual(first[6].at(-1),sys[6].at(-1));
        await g.run('p');
        assert.deepEqual((await g.data())[6].at(-1)[1],['a1',[],['oldsqrt(a)=b','p']]);
        await g.load(await native([],await g.save()));
        await g.run('clear',...lines.slice(0,2),'d Trans 0 1','inln 2');
        assert.deepEqual((await g.data())[6],first[6]);
    }finally{await g.page.close()}
}

// The previously released guided edition could combine two meanings in
// one proof. Combine the two clients' genuine recordings and reproduce the
// short conflicting proof, without requiring git or a historical checkout.
async function overlap(code){
    const g=await desk(),old=system(code);
    try{
        // A reader can use both definitions without recording any new
        // macro. Reconstruct the conjunction on that table as well.
        await g.run('d dsqrt 2r');
        const direct=await g.snapshot(),data=JSON.parse(direct.current.fs);
        data[4]=old[4];data[5].push(...Object.keys(old[4]));
        const own=old[4].Mine[0].slice(1),builtin=data[6][0][0];
        data[6].push([own,['Mine',[],[]]],['('+builtin+')&('+own+')',['.&',[0,1],[]]]);
        direct.current.fs=JSON.stringify(data);
        direct.current.hsTable.classic.sheets[0].rows=data[6];
        const blank=await g.snapshot();
        await g.restore(direct);
        assert.equal((await g.data())[6][2]?.[0],'('+builtin+')&('+own.replace('sqrt(','oldsqrt(')+')');
        await g.restore(blank);
        await g.run('clear');
        await g.run('d dsqrt 2r','m System','d System','m RefSystem','d RefSystem','d dsqrt 2r');
        const state=await g.snapshot(),raw=state.current,sys=JSON.parse(raw.fs);
        const systemRules=structuredClone(sys[4]);
        const hypotheses=['(Vx:(Ey:(y=x)))','2r@R','2r>=0r'];
        const conclusion='2r={q@Q|(~(0q<=q)|((q*q)@2r))}';
        const statement=hypotheses.join(',')+'⊢'+conclusion;
        const pair='('+own+')&('+builtin+')';
        const conditional={
            // A premise may come from a different definition than the
            // body's first step. Transferring both by conjunction is valid.
            TakeMine:[own+'⊢'+pair,'录制*',[['System',[],[]],['.&',[0,-1],[]]]],
            ViaMine:['⊢'+pair,'录制*',[['Mine',[],[]],['TakeMine',[-1],[]]]],
            TakeReal:[builtin+'⊢'+pair,'录制*',[['Mine',[],[]],['.&',[-1,0],[]]]],
            TakePair:[own+','+builtin+'⊢'+pair,'录制*',[['.&',[0,1],[]]]],
            // If transitivity requires a particular interpretation, keep
            // the conditional proof but reject the mismatched invocation.
            NeedsReal:[own+','+statement,'录制*',[
                ['mp',[0,1],[]],['<a4',[-1],['2r']],['System',[],[]],['mp',[-1,2],[]],
                ['mp',[-1,3],[]],['.=s',[-4],[]],['.=t',[-1,-2],[]]]],
            NeedsMine:[builtin+','+statement,'录制*',[
                ['Mine',[],[]],['mp',[-1,1],[]],['<a4',[-1],['2r']],['mp',[0,2],[]],
                ['mp',[-1,3],[]],['.=s',[-3],[]],['.=t',[-1,-2],[]]]],
            WrongMine:[statement,'录制*',[['Mine',[],[]],['NeedsReal',[-1,0,1,2],[]]]],
            WrongReal:[statement,'录制*',[['System',[],[]],['NeedsMine',[-1,0,1,2],[]]]]
        };
        sys[4]={...old[4],...systemRules,
            // An unused first line mentions dsqrt, but the proof ends by
            // invoking the private definition. There is no identification
            // of the two functions, even through a further macro call.
            PersonalEnd:[old[4].Mine[0],'录制*',[['dsqrt',[],['2r']],['Mine',[],[]]]],
            ViaPersonal:[old[4].Mine[0],'录制*',[['PersonalEnd',[],[]]]],
            SystemEnd:[systemRules.System[0],'录制*',[['Mine',[],[]],['System',[],[]]]],
            // The conjunction uses both definitions, without identifying them.
            Both:['⊢'+pair,'录制*',
                [['Mine',[],[]],['System',[],[]],['.&',[-2,-1],[]]]],
            ...conditional,
            Mixed:[statement,'录制*',[
                ['Mine',[],[]],['mp',[-1,0],[]],['<a4',[-1],['2r']],
                ['RefSystem',[],[]],['mp',[-1,1],[]],['mp',[-1,2],[]],
                ['.=s',[-4],[]],['.=t',[-1,-2],[]]
            ]],
            Follower:[statement,'录制*',[['Mixed',[0,1,2],[]]]],
            // The first transitivity could use the built-in function.
            // The second still tries to equate the two definitions.
            MixedTwice:[statement,'录制*',[
                ['Mine',[],[]],['mp',[-1,0],[]],['<a4',[-1],['2r']],
                ['System',[],[]],['mp',[-1,1],[]],['mp',[-1,2],[]],
                ['a7',[],['sqrt(2r)']],['.=t',[-1,-2],[]],['.=s',[-6],[]],['.=t',[-1,-2],[]]
            ]]};
        const examples=['PersonalEnd','ViaPersonal','SystemEnd','Both',...Object.keys(conditional),'Mixed','Follower','MixedTwice'];
        sys[5].push(...Object.keys(old[4]),...examples);
        sys[6].push(old[6].find(r=>r[1][0]==='Nested'));
        sys[6].push([sys[4].Both[0].slice(1),['Both',[],[]]]);
        sys[6].push([pair,['TakeReal',[0],[]]],[pair,['TakePair',[2,0],[]]]);
        raw.fs=JSON.stringify(sys);
        const book=raw.hsTable.classic;
        book.sheets[book.index].rows=structuredClone(sys[6]);
        // There is no sqrt in the final claim, only in the dependencies.
        // Verify the old collision really made the recorded steps work.
        const {fs}=new SavesParser(true).readSystem(raw.fs);
        fs.fastmetarules='cvuqe><:';
        for(const id of examples){
            fs.expandMacroWithDefaultValue(id);
            assert.equal(new ASTParser().stringifyTight(fs.propositions.at(-1).value),sys[4][id][0].split('⊢')[1],id);
        }
        const verify=async()=>{
            const restored=await g.snapshot(),data=JSON.parse(restored.current.fs);
            for(const name of ['System','RefSystem'])assert.deepEqual(data[4][name],systemRules[name],name);
            assert(data[4].dfoldsqrt&&data[4].Mine);
            for(const name of ['PersonalEnd','ViaPersonal'])assert.equal(data[4][name]?.[0],data[4].Mine[0],name);
            assert.equal(data[4].SystemEnd?.[0],systemRules.System[0]);
            const conjunction='('+data[4].Mine[0].slice(1)+')&('+data[4].System[0].slice(1)+')';
            assert.equal(data[4].Both?.[0],'⊢'+conjunction);
            assert.deepEqual(data[6][3],[conjunction,['Both',[],[]]]);
            const personal=data[4].Mine[0].slice(1);
            assert.equal(data[4].ViaMine?.[0],'⊢'+conjunction);
            assert.equal(data[4].TakeMine?.[0],personal+'⊢'+conjunction);
            assert.equal(data[4].TakeReal?.[0],builtin+'⊢'+conjunction);
            assert.equal(data[4].TakePair?.[0],personal+','+builtin+'⊢'+conjunction);
            assert.deepEqual(data[6].slice(4),[[conjunction,['TakeReal',[0],[]]],[conjunction,['TakePair',[2,0],[]]]]);
            assert.equal(data[4].NeedsReal?.[0],own+','+statement);
            assert.equal(data[4].NeedsMine?.[0],builtin.replace('sqrt(','oldsqrt(')+','+statement);
            assert.deepEqual(data[6].slice(0,2),sys[6].slice(0,2));
            assert.match(data[6][2][0],/\boldsqrt\(x\)/);
            const original=restored.current.hsTable.classic.sheets.map(s=>s.originalCommands||'').join('\n');
            for(const name of ['Mixed','MixedTwice','Follower','WrongMine','WrongReal']){
                assert(!data[4][name]&&!data[5].includes(name),name+' cannot be callable');
                assert(original.includes('m '+name),name+' original recording retained');
            }
            assert(original.includes('d .=t 9 8'));
            await g.restore(restored);
            assert.deepEqual((await g.snapshot()).current.hsTable.classic.sheets.map(s=>s.originalCommands||'').join('\n'),original);
            await g.run('clear','d RefSystem','inln 0','inln 0','d Nested','inln 1','inln 1');
            assert.deepEqual((await g.data())[6].map(r=>r[1][0]),['dsqrt','dfoldsqrt']);
            await g.run('d ViaPersonal','d SystemEnd');
            const proof=(await g.data())[6];
            assert.equal(proof[2][0],proof[1][0]);
            assert.equal(proof[3][0],proof[0][0]);
        };
        await g.restore(state);
        await verify();
        // A native round trip of that old notebook stores the incompatible
        // half away from the visible macros. Verify the same split on import.
        const table=structuredClone(raw.hsTable),packed=structuredClone(sys);
        nativeAlgebra(table,packed);
        assert(table.algebra.held.Mixed&&table.algebra.held.RefSystem&&table.algebra.parked);
        assert(!packed[4].Mixed&&!packed[6].length);
        const fields=parts(code);
        fields[0]=JSON.stringify(writeSavedTable(JSON.parse(fields[0]),table));
        fields[2]=JSON.stringify(packed);
        await g.load(codec.serializeStr(fields.join('-(=)-')));
        await verify();
    }finally{await g.page.close()}
}

try{
    const code=await personal(false);
    await personal(true);
    await argumentRoles();
    await unresolvedArguments(code);
    await overlap(code);
    assert.deepEqual(errors,[]);
    console.log('Native sqrt declarations, private and system proofs, conflicting recordings and round trips OK');
}finally{await browser.close()}

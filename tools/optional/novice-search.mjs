// node tools/optional/novice-search.mjs [--baseline | --compare-search] [--renamed] [--scratch] [--induction] [--repeat=N]
// For a before/after comparison, first copy guided/engine/{bridge.js,tt/}
// and guided/optional/lessons.mjs to the same paths under tmp/novice-baseline/.
// For --compare-search copy only type-filter.js, type-search.js and
// type-search-worker.js into tmp/search-baseline/. Alternate the two
// search versions, keeping the rest (especially the UI) identical.
// Isolate the benchmark from changes to walkthroughs. These are independent
// attempts in a single student notebook, entered using the normal controls.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {newBook} from '../../guided/course/library.mjs';
import {electiveById} from '../../guided/optional/model.mjs';
import {gameSectionFor} from '../../guided/optional/game-chapter.mjs';
import {measure} from './game-render.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const oldBook=process.argv.includes('--baseline'), compare=process.argv.includes('--compare-search');
assert(!(oldBook&&compare));
const induction=process.argv.includes('--induction');
const renamed=process.argv.includes('--renamed');
const scratch=process.argv.includes('--scratch');
const repeat=Number(process.argv.find(a=>a.startsWith('--repeat='))?.slice(9)??1);
assert(Number.isInteger(repeat)&&repeat>0);
const root=new URL('../../',import.meta.url);
if(oldBook)await readFile(new URL('tmp/novice-baseline/engine/tt/core.js',root));
const searchFiles=new Map(['type-filter.js','type-search.js','type-search-worker.js'].map(name=>
    ['/guided/engine/tt/'+name,'tmp/search-baseline/'+name]));
if(compare)for(const path of searchFiles.values())await readFile(new URL(path,root));
const catalog=JSON.parse(await readFile(new URL('guided/data/catalog.json',root),'utf8'));
const mirror=electiveById.get('opt.rb.mirror'),table=electiveById.get(induction?'opt.rb.twins':'opt.rb.table');

// Prove the two responses together instead of factoring out two strategies.
const own='mine := Lz:Tree.hold z z';
const both='twoReplies := Ld:Menu.Lf:ports d->Tree.Lu:Pi:ports d,mine (f i).'+
    '((Lj:pr1 d.red (f (inr j)) d f j (u (inr j))),(Lk:pr0 d.blue (f (inl k)) d f k (u (inl k))))';
const win='answerTree := ind_W ports mine twoReplies';

// Independently split the table into columns. A complete proof of the
// transposed statement is a particularly close *wrong* answer to this goal.
const start='Lu:Tree.Lv:Tree.Lc:U.';
const into='Lk:hold u v->c.';
const rules='Lt:Px:Tree,Py:Tree,Pz:Tree,hold x y->hold y z->hold x z.'+
    'La:Px:Tree,hold (raise x) blank.Ld:Px:Tree,hold (bury x) blank->False.'+
    'Le:Px:Tree,hold blank (raise x)->False.Lr:strip bury.Lb:strip raise.';
const columns=[
    'strip := Lg:Tree->Tree.Pu:Tree,Pv:Tree,hold (g u) (g v)->hold u v',
    'square := '+start+'Lj:sideR.Li:sideR.hold (tipR u i) (tipR v j)->compareR c i j',
    'whenRed := '+start+into+'Lr:strip bury.chooseSide (square u v c rSide) '+
        '(Lw:hold (bury u) (bury v).k (r u v w)) (Lw:hold blank (bury v).true) (Lw:hold (raise u) (bury v).true)',
    'whenStop := '+start+'Ld:hold (bury u) blank->False.chooseSide (square u v c stopSide) d '+
        '(Lw:hold blank blank.true) (Lw:hold (raise u) blank.true)',
    'whenBlue := '+start+into+'Lb:strip raise.Lf:hold (bury u) (raise v)->False.Le:hold blank (raise v)->False.'+
        'chooseSide (square u v c bSide) f e (Lw:hold (raise u) (raise v).k (b u v w))',
    'oneColumn := '+start+'chooseSide (Lj:sideR.Pi:sideR,square u v c j i)',
    'transposed := '+rules+start+into+'oneColumn u v c (whenRed u v c k r) (whenStop u v c (d u)) '+
        '(whenBlue u v c k b (Lw:hold (bury u) (raise v).d u (t (bury u) (raise v) blank w (a v))) (e v))'
];
const sorted='byColumn := '+rules+start+into+'Li:sideR.Lj:sideR.transposed t a d e r b u v c k j i';

// Leave earlier arithmetic notes, then try the family, one instance, and
// the general statement. Use a single response for both red moves, and
// build the induction in the last line rather than naming a step lemma.
const arithmetic=[
    'nextOf := Ln:nat.succ n', 'twiceNext := Lk:nat.nextOf (nextOf k)',
    'againNext := Ln:nat.refl (nextOf n)', 'stay := Lk:nat.k',
    'squarePair := Ln:nat.(n,n)', 'myPair := La:nat.Lb:nat.(b,a)',
    'eqAgain := Ln:nat.n=n', 'baseCase := Ln:nat.n=0', 'constAt := Lk:nat.Lp:k=k.k',
    'useIt := Ln:nat.Lg:nat->nat.g n', 'carryOver := Ln:nat.Lg:nat->nat.refl (g n)'
];
const tries=[
    'withOneMore := Lm:nat.starR (succ m)',
    'twoOfThem := Lk:nat.plusR (withOneMore k) (withOneMore k)',
    'want := Lk:nat.hold (twoOfThem k) (starR k)',
    'reversed := Lk:nat.hold (starR k) (twoOfThem k)',
    'assumeStep := Lk:nat.Lh:want k.h',
    'backToBlank := Lz:Tree.Lv:lead (plusR blank z) blank.emptyWait zeroN (starN z) (noRedLeft (starN z) blank) (Lt:True.v)',
    'leftOrRight := Lz:Node.splitRedR (starN (draw z)) (starN (draw z)) (draw z) '+
        '(Li:True.playBlueR (addNode z (starN (draw z))) (draw z) (inr true) (unitRU (draw z))) '+
        '(Lj:True.playBlueR (addNode (starN (draw z)) z) (draw z) (inl true) (unitLU (draw z)))',
    'replyToAll := Lz:Node.Lv:lead (plusR blank (draw z)) blank.(leftOrRight z,'+
        'Lt:True.playBlueR (addNode (starN (draw z)) (starN (draw z))) blank (inl true) (backToBlank (draw z) v))',
    'firstTry := replyToAll oneN oneAbove : want 0'
];
const general='myBound := ind_nat want firstTry (Lk:nat.Lold:want k.'+
    'replyToAll (starN (starR k)) (playNestedBlue blank (starN (starR k)) blank true zerosTop))';

// Keep the mathematical objects and derivations identical, but use a private
// vocabulary throughout. Do not insert the standard names even as aliases.
const symbols=new Set([...mirror.setup,...table.setup].map(row=>row.split(' := ')[0]));
const source=text=>renamed?text.replace(/[A-Za-z_][A-Za-z0-9_']*/g,
    name=>symbols.has(name)?'my'+name:name):text;

async function rpc(page,action){
    return page.evaluate(action=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        addEventListener('message',function receive({data}){
            if(data?.requestId!==requestId)return;
            removeEventListener('message',receive);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        });
        document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,action},location.origin);
    }),action);
}

async function run(page,baseline){
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(/后台验题不可用/.test(e.text()))errors.push(e.text())});
    await page.context().route('**/*',route=>{
        const path=new URL(route.request().url()).pathname;
        if(!path.startsWith('/guided/'))return route.abort();
        const local=baseline&&compare&&searchFiles.has(path)?searchFiles.get(path):
            oldBook&&/^\/guided\/(engine\/(tt\/|bridge\.js$)|optional\/lessons\.mjs$)/.test(path)
            ? 'tmp/novice-baseline/'+path.slice('/guided/'.length) : path.slice(1);
        return route.fulfill({path:fileURLToPath(new URL(local,root)),
            ...(/\.m?js$/.test(local)?{contentType:'text/javascript'}:{})});
    });
    await page.goto('http://localhost/guided/index.html');
    const idle=()=>page.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
    await page.waitForFunction(()=>document.getElementById('sync').textContent==='已保存到本机');
    await idle();
    await page.locator('#open-save').click();
    await page.locator('#optional-switch').click();
    await page.locator('#optional-confirm').click();
    await page.locator('#optional-switch[aria-checked=true]').waitFor();
    await idle();
    const engine=await rpc(page,'snapshot');
    const section=gameSectionFor.get(mirror.id).id;
    const book={...newBook(),question:mirror.id,section,opened:[section],layer:'tt'};
    Object.assign(engine.current,{id:mirror.id,layer:'tt',tt:'[]'});
    const wallet=engine.current.global;
    wallet[0]=[...new Set([...wallet[0],catalog.find(q=>q.sourceLine===1083).id,
        '[set]learning-opt:1:opt.game.mirror',...mirror.statementTools,...table.statementTools,
        ...(induction?['ttEq','ttsimplEq','ttrfl']:[])])];
    delete engine.current.fs;
    delete engine.current.hsTable;
    const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
    await page.locator('#import-file').setInputFiles({name:'novice.json',mimeType:'application/json',buffer:Buffer.from(data)});
    await page.locator('#import-preview button').click();await idle();
    assert(!await page.locator('#save-dialog').isVisible(),await page.locator('#save-result').innerText());
    const f=page.frames().find(frame=>frame.url().includes('workbench.html'));
    const rows=f.locator('#inhabit-list .wrapper');
    const waitRows=()=>f.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
    async function definitions(q){
        const state=await rpc(page,'snapshot');
        assert.equal(state.current.id,q.id);
        if(renamed){
            const existing=JSON.parse(state.current.tt);
            for(const row of q.setup)if(!existing.includes(source(row)))await write(row);
        }else{
            await f.locator('#type-list').getByRole('button',{name:'加入本题定义'}).click();
            await idle();await waitRows();
        }
        const got=JSON.parse((await rpc(page,'snapshot')).current.tt);
        for(const row of q.setup)assert(got.includes(source(row)),row);
        if(renamed)for(const row of got)assert(!symbols.has(row.split(' := ')[0]),row);
    }
    async function write(text,edit=false,bad=false){
        if(edit)await rows.last().locator('.inhabitat-div').click();
        else await f.locator('#add-btn').click();
        const box=f.locator('#inhabit-list .type-source').last();
        await box.fill(source(text));
        await box.press('Enter');
        await waitRows();
        const note=rows.last().locator('.tt-row-feedback');
        assert(await note.evaluate((e,status)=>e.classList.contains(status),bad?'error':'ok'),
            text+' '+await note.innerText());
    }
    const samples={};
    async function submit(q,label,pass){
        const before=await rpc(page,'status');
        const size=await rows.count();
        samples[label]={size,...await measure(page,label,()=>page.locator('#target .primary').click())};
        const text=await page.locator('#target .feedback').innerText();
        assert.match(text,pass?/已验证/:/暂未找到/,label+' '+text);
        const after=await rpc(page,'status');
        const first=pass&&!before.optional.passed.includes(q.id);
        assert.equal(after.amount-before.amount,first?q.reward:0,label);
        assert.equal(after.verified.includes(q.id),pass,label);
        assert.deepEqual(errors,[]);
    }
    await definitions(mirror);
    await write(own);
    await write('assumeIt := Lz:Tree.Lp:mine z.p');
    await write('true : False',false,true);
    await submit(mirror,'tree-wrong',false);
    await write(both,true);
    await submit(mirror,'tree-step-only',false);
    await write(win);
    await submit(mirror,'tree-complete',true);
    await write('answerTree := Lz:Tree.Lp:mine z.p',true);
    await submit(mirror,'tree-edited',false);
    await write(win,true);
    await submit(mirror,'tree-fixed',true);
    await page.locator('#search').fill(table.title);
    await page.locator('[data-search=questions]').click();
    await page.locator('#question-results [data-elective="'+table.id+'"]').click();await idle();
    await definitions(table);
    if(induction){
        for(const text of arithmetic)await write(text);
        for(const text of tries)await write(text);
        await submit(table,'base-only',false);
        await write(general);
        await submit(table,'all-n',true);
        await write('useBase := myBound 0');
        await submit(table,'all-n-earlier',true);
        return samples;
    }
    if(scratch){
        // Try the three input values in the notebook before assembling a row.
        for(const text of ['0b','1b','true'])await write(text);
    }
    await write('true : compareR True stopSide rSide');
    await write('sameBlue := Lc:U.Lw:c.w');
    for(const row of columns.slice(0,4))await write(row);
    await submit(table,'table-two-columns',false);
    for(const row of columns.slice(4))await write(row);
    await submit(table,'table-transposed',false);
    await write(sorted);
    await submit(table,'table-complete',true);
    await write('tryAgain := Lz:Tree.answerTree z');
    await write('bothStop := true');
    await submit(table,'table-earlier',true);
    return samples;
}

const browser=await chromium.launch();
try{
    for(let n=0;n<repeat;n++)for(const baseline of compare?[n%2===0,n%2!==0]:[oldBook]){
        const page=await browser.newPage({viewport:{width:1420,height:850}});
        try{
            console.log('novice-search',baseline?'baseline':'current',renamed?'renamed':'shelf','run',n+1);
            const samples=await run(page,baseline);
            console.log(JSON.stringify({baseline,renamed,scratch,induction,n,samples}));
        }finally{await page.close()}
    }
}finally{await browser.close()}

// Exercise the real workbench without changing the user's notebook.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {electives,missing} from '../../guided/optional/model.mjs';
import {RuleTree,isFolder} from '../../guided/engine/library/rule-tree.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {courseSymbols} from '../../guided/engine/fs/course-symbols.js';
import {groupProofs} from '../../guided/optional/symmetry-commands.mjs';
import {symmetryAnswers} from '../../guided/optional/symmetry-answers.mjs';
import {symmetryGrants,grantedSetup} from '../../guided/optional/symmetry-grants.mjs';
import {symmetryCards} from '../../guided/optional/symmetry-reference.mjs';
import {symmetrySections} from '../../guided/optional/symmetry-chapter.mjs';
import {groupRecords} from '../../guided/engine/group-records.js';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch(),errors=[];
const root=new URL('../../',import.meta.url);
const catalog=JSON.parse(readFileSync(new URL('guided/data/catalog.json',root),'utf8'));
const id=name=>'opt.symmetry.'+name;
const questions=electives.filter(q=>q.fsSetup);
const proof=name=>groupProofs[name].flat();
const rulesByName=new Map(Object.values(groupRecords).flat());
const courseRules=names=>names.filter(name=>rulesByName.has(name));
const originalId=line=>catalog.find(q=>q.sourceLine===line).id;
async function open(creative=false){
    const page=await browser.newPage({viewport:{width:1380,height:850}});
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.route('http://localhost/**',route=>{
        const path=new URL(route.request().url()).pathname.slice(1);
        if(!path)return route.fulfill({body:'<style>iframe{width:98vw;height:96vh}</style><script>onmessage=e=>{if(e.data.action==="ready")window.ready=true}</script><iframe src="/guided/workbench.html'+(creative?'?creative':'')+'"></iframe>',contentType:'text/html'});
        if(!/^(guided|original)\//.test(path))return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(path,root)),...(/\.m?js$/.test(path)?{contentType:'text/javascript'}:{})}).catch(()=>route.abort());
    });
    return page;
}
async function workbench(creative=false){
    const page=await open(creative);
    await page.goto('http://localhost/');
    await page.waitForFunction(()=>window.ready);
    const rpc=(action,data={})=>page.evaluate(message=>new Promise((resolve,reject)=>{
        const requestId=crypto.randomUUID();
        addEventListener('message',function reply({data}){
            if(data?.requestId!==requestId)return;
            removeEventListener('message',reply);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        });
        document.querySelector('iframe').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
    }),{action,...data});
    const frame=page.frameLocator('iframe'),input=frame.locator('#action-input');
    async function run(rows){
        await input.fill(rows.join('\n'));await input.press('Enter');
        assert.equal(await input.inputValue(),'',await frame.locator('#hint').innerText());
    }
    const select=name=>rpc('select',{id:id(name)});
    const add=name=>rpc('setupLesson',{id:id(name)});
    const check=name=>rpc('check',{id:id(name)});
    const sheet=()=>frame.getByRole('button',{name:'新建推理表'}).click();
    const snap=()=>rpc('snapshot');
    const current=async()=>JSON.parse((await snap()).current.fs);
    const toggle=enabled=>rpc('setOption',{enabled});
    return {page,rpc,frame,input,run,select,add,check,sheet,snap,current,toggle};
}
async function legacy(code,commands=[],creative=false){
    const page=await open();
    try{
        await page.addInitScript(([key,value])=>localStorage.setItem(key,value),
            [creative?'deductrium-creative-save':'deductrium-save',code]);
        await page.goto('http://localhost/original/deductrium-main/index.html'+(creative?'?creative':''));
        await page.waitForSelector('#loading.hide',{state:'attached'});
        await page.locator('#deduct-btn').click();
        const input=page.locator('#action-input');
        await input.evaluate((el,commands)=>{
            for(const cmd of commands){
                el.value=cmd;
                el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
                const hint=document.getElementById('hint').innerText;
                if(hint.includes('取消')||hint.includes('失败'))throw Error(cmd+' '+hint);
            }
        },commands);
        await page.locator('#progress-btn').click();
        await page.locator('.progress-btns button').first().click();
        return await page.locator('#progress-txtarea').inputValue();
    }finally{await page.close()}
}
// Neither a different choice of letters nor a compound term changes the
// laws. The fresh-name and carrier constraints still have to be checked.
async function parameters(){
    const {page,rpc,run,select,snap,current,toggle,input,sheet}=await workbench(true);
    try{
        await toggle(true);
        await select('equation');
        await run(['hyp Group(k,n,j) $','hyp s@k $','hyp t@k $','hyp r@h $','hyp At(n,(t,s))=j $',
            'd m.Gclosed 0 1 2','d m.GinvL 0 1 w','d m.GinvR 0 1 2 4','d m.InvLeft 0 5']);
        const rows=(await current())[6];
        assert.deepEqual(rows.slice(5).map(([text])=>text),[
            'At(n,(s,t))@k','(Ew:((w@k)&(At(n,(w,s))=j)))','At(n,(s,t))=j',
            'At(n,(Ginv(k,n,j,At(n,(s,t))),At(n,(s,t))))=j'
        ]);
        const good=await snap();
        for(const cmd of ['d m.GinvL 0 1 s','d m.Gassoc 0 1 2 3','d m.GinvR 0 2 1 4','d m.InvLeft 0 3']){
            await input.fill(cmd);await input.press('Enter');
            assert.deepEqual((await current())[6],rows,cmd);
            await rpc('restore',{state:good});
        }
        // The same two definitions apply to a class and to a kernel.
        await run(['d m.SubDef {w@g|(e,w)@r}','d m.NormalDef {w@g|(e,w)@r}',
            'd m.SubDef {x@g|At(f,x)=j}','d m.NormalDef {x@g|At(f,x)=j}']);
        const applied=(await current())[6];
        const parser=new ASTParser();
        const expanded=term=>['dvSubgroup','dvNormal'].map(name=>{
            let body=parser.parse(rulesByName.get(name)[0].slice(1));
            for(const variable of ['h','e','m','g']){
                assert.equal(body.name,'V');
                assert.equal(body.nodes[0].name,variable);
                body=body.nodes[1];
            }
            return parser.stringifyTight(body).replace(/\bh\b/g,term);
        });
        assert.deepEqual(applied.slice(-4).map(([s])=>s),[
            ...expanded('{w@g|((e,w)@r)}'),...expanded('{x@g|(At(f,x)=j)}')
        ]);
        // Esc returns to the last argument after an error. Restore the whole
        // command state so each negative case really tests a separate rule.
        const definitions=await snap();
        for(const cmd of ['d m.SubDef u','d m.NormalDef v']){
            await input.fill(cmd);await input.press('Enter');
            assert.deepEqual((await current())[6],applied);
            await rpc('restore',{state:definitions});
        }
        // Use different names for the two sets, and a moved point as an input.
        await sheet();
        await run(['hyp Group(k,n,j) $','hyp Action(k,n,j,h,f) $','hyp r@k $','hyp t@k $','hyp z@h $',
            'd m.Gproduct 0 3 2','d m.ActClosed 1 2 4','d m.ActUnit 1 4','d m.ActMul 1 3 2 6','d m.ActSame 0 1 3 2 4']);
        const actionRows=(await current())[6];
        assert.deepEqual(actionRows.slice(5).map(([s])=>s),[
            'Ginv(k,n,j,At(n,(t,r)))=At(n,(Ginv(k,n,j,r),Ginv(k,n,j,t)))',
            'At(f,(r,z))@h',
            'At(f,(j,z))=z',
            'At(f,(At(n,(t,r)),At(f,(r,z))))=At(f,(t,At(f,(r,At(f,(r,z))))))',
            '(At(f,(t,z))=At(f,(r,z)))<>(At(f,(At(n,(Ginv(k,n,j,t),r)),z))=z)'
        ].map(s=>parser.stringifyTight(parser.parse(s))));
        const actions=await snap();
        for(const cmd of ['d m.ActClosed 1 4 2','d m.ActSame 0 1 3 2 2','d m.Gproduct 0 3 4']){
            await input.fill(cmd);await input.press('Enter');
            assert.deepEqual((await current())[6],actionRows,cmd);
            await rpc('restore',{state:actions});
        }
        console.log('Renaming, compound terms, wrong carrier, action arguments, reversed factors and captured witness checked');
    }finally{await page.close()}
}
// A schematic rule must work for the groups on the student's table, not
// just for the letters printed in the exercise. The element x is a valid
// input even though x is also the bound variable of the kernel.
async function homParameters(){
    const {page,rpc,run,input,frame,current,toggle,sheet}=await workbench(true);
    try{
        await toggle(true);
        const clean=await rpc('export');
        const commands=[
            'hyp Group(h,s,i) $','hyp Group(r,t,o) $','hyp Hom(h,s,r,t,l) $',
            'hyp x@h $','hyp z@h $','hyp At(l,x)=o $',
            'd m.HomUnit 0 1 2','d m.HomInv 0 1 2 3','d m.KerIn 3 5','d m.KerOut 8',
            'd m.Fiber 0 1 2 3 4','d m.KerSubset h l o'
        ];
        const parser=new ASTParser();
        const expected=[
            'At(l,i)=o','At(l,Ginv(h,s,i,x))=Ginv(r,t,o,At(l,x))',
            'x@{x@h|At(l,x)=o}','(x@h)&(At(l,x)=o)',
            '(At(l,x)=At(l,z))<>(At(s,(Ginv(h,s,i,x),z))@{x@h|At(l,x)=o})',
            '{x@h|At(l,x)=o}<h'
        ].map(s=>parser.stringifyTight(parser.parse(s)));
        await run(commands);
        const rows=(await current())[6];
        assert.deepEqual(rows.slice(6).map(([s])=>s),expected);
        await rpc('import',{code:await legacy(clean,commands,true)});
        assert.deepEqual((await current())[6],rows);
        for(const [g,f,j] of [['x','l','o'],['h','x','o'],['h','l','x']]){
            await sheet();
            const setup=['hyp Group('+g+',s,i) $','hyp Group(r,t,'+j+') $','hyp Hom('+g+',s,r,t,'+f+') $',
                'hyp a@'+g+' $','hyp b@'+g+' $','hyp At('+f+',a)='+j+' $',
                'd m.HomUnit 0 1 2','d m.HomInv 0 1 2 3'];
            await run(setup);
            if(f==='x')await assert.rejects(legacy(clean,[...setup,'d m.Fiber 0 1 2 3 4'],true),/m\.Fiber[\s\S]*(自由|#nf)/);
            const saved=await rpc('snapshot'),before=JSON.parse(saved.current.fs)[6];
            assert.equal(before.length,8);
            for(const line of ['d m.KerIn 3 5','d m.Fiber 0 1 2 3 4','d m.KerSubset '+[g,f,j].join(' ')]){
                await input.fill(line);await input.press('Enter');
                assert.deepEqual((await current())[6],before,line);
                assert.match(await frame.locator('#hint').innerText(),/自由|#nf/,[g,f,j,line].join(' '));
                await rpc('restore',{state:saved});
            }
        }
        console.log('Homomorphism and kernel parameters, renamed groups, free-variable checks and original workbench OK');
    }finally{await page.close()}
}
// A clean survival shelf must match every currently eligible grant, without
// even hidden dependencies from later stages. Check before any manual claim.
function checkAutomatic(state,status){
    const groups=[...symmetryGrants.values()].filter(g=>!missing(g.exercise,status.optional).length);
    const batches=new Set(groups.flatMap(grantedSetup));
    const names=[...batches].flatMap(k=>groupRecords[k].map(([name])=>name)).sort();
    const data=JSON.parse(state.current.fs);
    assert.deepEqual(courseRules(data[5]).sort(),names);
    assert.deepEqual(courseRules(Object.keys(data[4])).sort(),names);
    assert(!data[5].some(isFolder));
    assert.deepEqual([...status.optional.batches].sort(),[...batches].sort());
    assert.deepEqual(status.optional.courseWarnings,{});
    for(const name of names)assert.equal(data[4][name][0],rulesByName.get(name)[0],name);
    assert.deepEqual([...(state.current.hsTable.courseGrants??[])].sort(),groups.map(g=>g.key).sort());
    return data;
}
// Guard against leaks across stages and against accidentally inheriting the
// next exercise's statement tools (e.g. the singleton in the injectivity problem).
async function grants(){
    const {page,rpc,current,toggle,snap,select,add,check,run,input}=await workbench();
    const claim=key=>rpc('claimCourseRules',{key});
    try{
        const original=await snap();
        await assert.rejects(claim('mapping'),/开启/);
        await toggle(true);
        for(const grant of symmetryGrants.values())await assert.rejects(claim(grant.key),/前置/);
        await assert.rejects(claim('constructor'),/没有这组/);
        await assert.rejects(claim('unknown'),/没有这组/);
        const clean=await snap();
        for(const {grant,rules} of symmetryCards){
            const q=grant.exercise;
            const fixture=survivalFixture(clean,q);
            if(grant.after){
                const needed=new Set(grant.after.statementTools);
                fixture.current.global[0]=fixture.current.global[0].filter(n=>!['d{.}','d{@|}'].includes(n)||needed.has(n));
                const unpaid=structuredClone(fixture);
                unpaid.current.global[0]=unpaid.current.global[0].filter(k=>!k.endsWith(':'+grant.after.id));
                const locked=await rpc('restore',{state:unpaid});
                checkAutomatic(await snap(),locked);
                await assert.rejects(claim(grant.key),/前置/);
            }
            const restored=await rpc('restore',{state:fixture});
            const before=await snap();
            const data=checkAutomatic(before,restored);
            const result=await claim(grant.key);
            const setup=grantedSetup(grant);
            const syllabus=setup.flatMap(key=>groupRecords[key].map(([name])=>name));
            assert.deepEqual(result,{added:0,existing:syllabus.length},grant.key);
            assert.deepEqual(await current(),data);
            for(const r of rules)assert.equal(data[4][r.name]?.[0],r.formula,r.name);
            const after=await snap();
            assert.deepEqual(after.current.global,before.current.global);
            assert.equal(after.current.id,before.current.id);
            assert.equal((await claim(grant.key)).added,0);
            if(grant.key==='mapping'){
                assert(data[4].dvGroup,'the mapping and group definitions both open at 559');
                await select('graph');
                assert.equal(await check('graph'),false);
                await run(['hyp Fn(f,d,r) $','hyp Fn(h,d,r) $','hyp x@d $','d m.MapClose 0 2','m NotTheClaim']);
                assert.equal(await check('graph'),false);
            }
            if(grant.key==='base'){
                for(const k of ['m.GinvR','m.GunitR','Glr','m.Gunique','dfGinv','dvClasses','dvHom'])assert(!data[4][k],k);
            }
            if(grant.key==='normal'){
                // The new exercise may be reached before any coset or kernel result.
                await select('cross');
                assert.equal(await check('cross'),false);
                for(const name of ['m.Ccriterion','m.Hsubgroup','m.Cright','m.KerSubset'])assert(!data[4][name],name);
                // Ordinary subgroup closure does not license conjugation in the other subgroup.
                await run(['hyp Normal(g,m,e,h) $','hyp Subgroup(g,m,e,k) $','d :m.NormalDef,<<.<>1 0']);
                const beforeBadStep=(await current())[6];
                assert.equal(beforeBadStep.length,3);
                await input.fill('d :m.NormalDef,<<.<>1 1');await input.press('Enter');
                assert.deepEqual((await current())[6],beforeBadStep);
                await input.press('Escape');
            }
        }
        // Product projections are old built-in rules. Enabling this chapter
        // should restore them only when their original exercises are done.
        const ext=survivalFixture(clean,questions.find(q=>q.id===id('ext')));
        for(const line of [555,559,564,565]){
            const incomplete=structuredClone(ext);
            incomplete.current.global[0]=incomplete.current.global[0].filter(k=>k!==originalId(line));
            await rpc('restore',{state:incomplete});
            assert(!(await current())[5].includes('.X'),line);
        }
        await rpc('restore',{state:ext});
        const restored=await snap();
        assert(restored.current.hsTable.courseGrants.includes('projections'));
        const shelf=JSON.parse(restored.current.fs)[5];
        for(const name of ['.Xi','.Pr1','.Pr2','.X'])assert(shelf.includes(name),name);
        // In the guided book dZop puts both dependants of .X on the shelf.
        // After deleting all three, reclaim .X and actually use its proof
        // in the same session, without resurrecting the integer rules.
        ext.current.global[0].push('dZop');
        await rpc('restore',{state:ext});
        await select('ext');
        for(const name of ['.Zr','.Z+s','.X']){
            assert((await current())[5].includes(name));
            page.once('dialog',dialog=>dialog.accept());
            await run(['del '+name]);
            assert(!(await current())[5].includes(name));
        }
        const before=await snap();
        assert.equal((await add('ext')).added,1);
        await run(['d .X p a b']);
        const data=await current();
        assert.equal(data[6].at(-1)[0],'(p@(aXb))<>((p=(Pr1(p),Pr2(p)))&((Pr1(p)@a)&(Pr2(p)@b)))');
        assert(!data[5].includes('.Zr')&&!data[5].includes('.Z+s'));
        assert.equal((await add('ext')).added,0);
        assert.deepEqual((await snap()).current.global,before.current.global);
        await rpc('restore',{state:original});
        console.log('All textbook grants: automatic access, prerequisites, per-rule formulas, no payment, no proof credit and repeated claims OK');
    }finally{await page.close()}
}
async function survival(){
    const {page,rpc,run,select,add,check,sheet,snap,current,toggle,input}=await workbench();
    try{
        await toggle(true);
        await assert.rejects(select('right'));
        const blank=await snap();
        blank.current.global[0].push(originalId(559),
            ...'macro hyp mct mdt midt mcvt mvt mcmt met .prop .1st 1st andor iff dE! dX d< d() d{@|} d{.} a7 a8 dE'.split(' '));
        delete blank.current.fs;
        delete blank.current.hsTable;
        blank.current.global[1]=1000000;
        const missingTool=structuredClone(blank);
        missingTool.current.global[0]=missingTool.current.global[0].filter(k=>k!=='dX');
        missingTool.current.global[0].push(originalId(555));
        await rpc('restore',{state:missingTool});
        assert(!Object.hasOwn((await current())[4],'dvFn'));
        const source=await rpc('collectProofUnlock',{id:originalId(555)});
        assert(checkAutomatic(await snap(),source)[4]['m.Gclosed']);
        // The saved marker guards against repeating an automatic grant.
        // It must never authorize a manual claim or a skipped question.
        const marked=await snap();
        marked.current.hsTable.courseGrants.push('inverse');
        await rpc('restore',{state:marked});
        await assert.rejects(rpc('claimCourseRules',{key:'inverse'}),/前置/);
        assert(!(await current())[4].dfGinv);
        const disabled=structuredClone(blank);
        disabled.options.enabled=false;
        await rpc('restore',{state:disabled});
        assert(!(await current())[4].dvGroup);
        await run(['d a1 p q']);
        await sheet();
        await input.fill('d a1');
        const before=await snap();
        const activated=await toggle(true);
        const enabled=await snap();
        checkAutomatic(enabled,activated);
        assert.deepEqual(enabled.current.global,before.current.global);
        assert.deepEqual(enabled.current.hsTable.classic,before.current.hsTable.classic);
        assert.equal(await input.inputValue(),'d a1');
        await input.fill('');
        await select('right');
        await assert.rejects(add('unique'));
        assert.deepEqual(await add('right'),{added:0,existing:groupRecords.mapping.length+groupRecords.base.length});
        const shelf=await current();
        assert(shelf[1].includes('At')&&shelf[2].includes('Group')&&shelf[4]['m.Gassoc']);
        assert(!shelf[1].includes('Ginv')&&!shelf[4]['m.GunitR']&&!shelf[4]['m.GinvR']);
        assert(!shelf[3].includes('prd')&&!shelf[3].includes('f'));
        assert.equal(await check('right'),false);
        await run(proof('right'));
        assert.equal(await check('right'),true);
        const earned=(await current())[4];
        assert(earned['m.GinvR']&&!earned['m.GunitR']&&!earned['m.Gunique']);
        // The next grant uses m.GinvR but does not require m.MapEq.
        // A deliberate deletion must survive the purchase.
        const pruned=await snap(),libraryBefore=JSON.parse(pruned.current.fs);
        delete libraryBefore[4]['m.MapEq'];
        libraryBefore[5]=libraryBefore[5].filter(name=>name!=='m.MapEq');
        pruned.current.fs=JSON.stringify(libraryBefore);
        // Removing a real dependency must never leave a broken new macro.
        const blocked=structuredClone(pruned);
        delete libraryBefore[4]['m.GinvR'];
        libraryBefore[5]=libraryBefore[5].filter(name=>name!=='m.GinvR');
        blocked.current.fs=JSON.stringify(libraryBefore);
        await rpc('restore',{state:blocked});
        const balance=await rpc('status');
        await assert.rejects(rpc('buyExtra',{id:'shortcut.'+id('unit')}),/没有扣款.*m.GinvR/);
        const rejected=await rpc('status');
        assert.equal(rejected.amount,balance.amount);
        assert.equal(rejected.spent,balance.spent);
        assert.deepEqual(rejected.optional.shortcuts,balance.optional.shortcuts);
        const unavailable=(await current())[4];
        assert(!unavailable['m.GunitR']&&!unavailable['m.GinvR']&&!unavailable.GunitAux);
        await assert.rejects(rpc('claimCourseRules',{key:'unit'}),/前置/);
        assert.equal((await rpc('claimCourseRules',{key:'right'})).added,2);
        await rpc('buyExtra',{id:'shortcut.'+id('unit')});
        assert((await current())[4]['m.GunitR']);
        await rpc('restore',{state:pruned});
        await rpc('buyExtra',{id:'shortcut.'+id('unit')});
        const paid=(await current())[4];
        assert(paid['m.GunitR']&&!paid['m.Gunique']&&!paid.dfGinv);
        assert(!paid['m.MapEq']);
        assert.equal((await rpc('claimCourseRules',{key:'mapping'})).added,1);
        await select('unique');
        assert.equal((await add('unique')).added,0);
        await sheet();
        await select('unit');
        assert.equal(await check('unit'),false,'purchase alone is not a submission');
        const premises=['hyp Group(g,m,e) $','hyp a@g $'];
        await run([...premises,'d m.GunitR 0 1']);
        assert.equal(await check('unit'),false,'the rule gate needs a recording, not just a row');
        await run(['m BorrowedProof']);
        assert.equal(await check('unit'),true);
        await run([...premises,'d BorrowedProof 0 1','m AnotherBorrowedProof']);
        const library=(await current())[4];
        assert.equal(library['m.GunitR'][1],library['m.GinvR'][1]);
        assert.deepEqual(library.BorrowedProof[2].map(s=>s[0]),['m.GunitR']);
        for(const name of ['GunitAux','GunitParamAux','FixedGunitR'])assert(!library[name]);
        assert.equal(await check('unit'),true);
        const history=await snap();
        await toggle(false);
        await assert.rejects(add('unit'));
        const code=await legacy(await rpc('export'));
        await rpc('import',{code});
        await toggle(true);
        await select('unit');
        assert((await rpc('status')).verified.includes(id('unit')));
        assert.equal(await check('unit'),true);
        const after=await snap();
        assert.deepEqual(after.current.hsTable.classic.sheets.map(s=>s.rows),history.current.hsTable.classic.sheets.map(s=>s.rows));
        // The purchased uniqueness rule has exactly the target statement.
        // It is a tool, but the recording made with its corollary counts.
        await select('unique');
        await run(proof('unique'));
        assert.equal(await check('unique'),true);
        await rpc('buyExtra',{id:'shortcut.'+id('existence')});
        await select('existence');
        assert.equal(await check('existence'),false);
        const viaLemma=proof('existence').map(row=>row.replace('MyG','Borrow'));
        viaLemma.splice(9,2,'d m.InvEq 0 1 5 7','d m.InvEq 0 1 6 8','d .=s 9','d .=t 11 10');
        await run(viaLemma);
        assert.equal(await check('existence'),true);
        await run(proof('existence'));
        assert.equal(await check('existence'),true);
        const verified=(await rpc('status')).verified;
        assert(verified.includes(id('existence'))&&verified.includes(id('unit')));
        await select('unit');
        await sheet();
        await run(proof('unit'));
        assert.equal(await check('unit'),true);
        await rpc('restore',{state:await snap()});
        assert((await rpc('status')).verified.includes(id('unit')));
        await sheet();
        const edited=await legacy(await rpc('export'),[...premises,'d m.GunitR 0 1']);
        await rpc('import',{code:edited});
        assert.deepEqual((await current())[6].at(-1),['At(m,(a,e))=a',['m.GunitR',[0,1],[]]]);
        assert((await rpc('status')).verified.includes(id('unit')));
        console.log('Course rules in survival: access, staging, sheets, shortcuts, old-edition round trip, independent proof OK');
    }finally{await page.close()}
}
async function creative(){
    const {page,rpc,frame,current,toggle,snap,select,check}=await workbench(true);
    try{
        const old=(await current())[5];
        assert.equal(new RuleTree(old).root.children.length,5);
        assert.equal(courseRules(old).length,0);
        await toggle(true);
        const first=await snap(),data=JSON.parse(first.current.fs),tree=new RuleTree(data[5]);
        assert.deepEqual(data[5].slice(0,old.length),old);
        assert.deepEqual(courseRules(data[5]).sort(),[...rulesByName.keys()].sort());
        assert.deepEqual([...first.current.hsTable.courseGrants].sort(),[...symmetryGrants.keys()].sort());
        assert.equal(tree.root.children.length,6);
        const folder=tree.root.children.at(-1);
        assert.equal(folder.title,'#对称性和群论');
        assert.equal(folder.state,'+');
        assert.equal(folder.ruleCount,rulesByName.size);
        assert.deepEqual(folder.children.map(child=>child.title),symmetrySections.map(s=>'#'+s.title));
        assert(folder.children.every(child=>child.state==='+'&&child.ruleCount>0));
        const publicNames=new Set(symmetryCards.flatMap(card=>card.names));
        assert.equal(symmetryCards.flatMap(card=>card.names).length,publicNames.size,'every rule has one unlock card');
        assert.deepEqual(folder.children.flatMap(t=>t.children.map(c=>c.title)).sort(),[...publicNames].sort());
        assert.deepEqual(Object.keys(data[4]).sort(),[...publicNames].sort());
        await frame.locator('[data-shelf="rules"]').click();
        const label=frame.locator('#deduct-list [data-name="#对称性和群论"] button.folder');
        assert.equal(await label.innerText(),'▸ #对称性和群论 ('+rulesByName.size+')');
        assert.equal(await frame.locator('#deduct-list [data-name="m.Gclosed"]').count(),0);
        for(const name of ['right','unique','existence','homUnit','fiber','cross']){
            await select(name);
            assert.equal(await check(name),false,name+' was granted as a solution');
        }
        // A personal move, a rename and the removal of a leaf rule are all
        // independent of textbook availability. Never recreate them on boot.
        folder.title='我的群论';
        folder.state='-';
        tree.move(['m.Gassoc'],tree.root);
        tree.remove(tree.nodes.get('m.Gproduct'));
        delete data[4]['m.Gproduct'];
        data[5]=tree.serialize();
        first.current.fs=JSON.stringify(data);
        await rpc('restore',{state:first});
        assert.deepEqual((await current())[5],data[5]);
        const off=await toggle(false);
        assert.deepEqual(off.optional.batches,[]);
        assert.deepEqual((await current())[5],data[5]);
        const on=await toggle(true);
        assert(on.optional.batches.includes('base')&&!on.optional.batches.includes('reverse'));
        assert.deepEqual((await current())[5],data[5]);
        assert(!(await current())[4]['m.Gproduct']);
        const firstExport=await legacy(await rpc('export'),['hyp Group(g,m,e) $','hyp a@g $','d m.GunitL 0 1'],true);
        const code=await legacy(firstExport,['d m.GunitL 0 1'],true);
        await rpc('import',{code});
        await toggle(true);
        const returned=await current();
        assert.deepEqual(returned[5],data[5]);
        assert.equal(returned[6].at(-1)[0],'At(m,(e,a))=a');
        assert(!(await rpc('status')).optional.passed.length);
        const result=await rpc('claimCourseRules',{key:'reverse'});
        assert.equal(result.added,1);
        assert((await rpc('status')).optional.batches.includes('reverse'));
        assert.deepEqual((await current())[5].filter(n=>n!=='m.Gproduct'),data[5]);
        console.log('Creative chapter: folded library, no proof credit, moves, deliberate removals, original round trip and repair OK');
    }finally{await page.close()}
}
async function independentRecordings(){
    const {page,rpc,run,select,check,current,toggle,snap}=await workbench(true);
    try{
        await toggle(true);
        const clean=await snap(),parser=new ASTParser();
        // Creative mode issues these results at the outset. Test the same
        // two cases as the 1.0 rule gate before and after recording.
        const awarded=[...symmetryGrants.values()].filter(g=>g.after);
        assert.equal(awarded.length,11);
        for(const {key,after:q} of awarded){
            assert(groupRecords[key].some(([name])=>name===q.issuedRule),q.id);
            const exercise=q.id.split('.').at(-1);
            const args=parser.parse(q.target).nodes[0].nodes;
            await select(exercise);
            assert.equal(await check(exercise),false,exercise+' not yet recorded');
            await run([...args.map(a=>'hyp '+parser.stringifyTight(a)+' $'),
                'd '+q.issuedRule+' '+args.map((_,i)=>i).join(' '),'m Copy'+exercise]);
            assert.equal(await check(exercise),true,exercise);
        }
        assert.deepEqual(new Set((await rpc('status')).optional.passed),new Set(awarded.map(g=>g.after.id)));
        // Rename the student's intermediate macro in the original game.
        // Its composition still uses the result of the exercise.
        await rpc('restore',{state:clean});
        await select('unit');
        const start=['hyp Group(g,m,e) $','hyp a@g $'];
        await run([...start,'d :m.GunitR,.=s 0 1','m Backwards']);
        await toggle(false);
        const code=await legacy(await rpc('export'),['rename Backwards Mine',
            ...start,'d Mine 0 1','d .=s 2','m CopyByRenamedAlias'],true);
        await rpc('import',{code});
        await toggle(true);await select('unit');
        assert((await current())[4].CopyByRenamedAlias);
        assert.equal(await check('unit'),true);
        // A separate proof in different letters uses the earlier right
        // identity. A scratch line quoting this exercise is never used.
        await select('unique');
        await run(['hyp Group($k,$n,$j) $','hyp $x@$k $','hyp $y@$k $','hyp $z@$k $',
            'hyp At($n,($y,$x))=$j $','hyp At($n,($x,$z))=$j $',
            'd m.Gassoc 0 2 1 3','d <<a8 5 6 0','d m.GunitR 0 2','d <<a8 8 7 0',
            'd <<a8 4 9 0','d m.GunitL 0 3','d <<a8 11 10 0','d m.CompareLR 0 1 2 3 4 5',
            'd .=s 12','m MyOwnResult']);
        await run([...proof('unique').slice(0,6),'d MyOwnResult 0 1 2 3 4 5','m WithBookLetters']);
        assert.equal(await check('unique'),true);
        await toggle(false);await toggle(true);
        await rpc('restore',{state:await snap()});
        assert((await rpc('status')).verified.includes(id('unique')));
        assert((await rpc('status')).verified.includes(id('unit')));
        console.log('Creative rule reuse, renamed nested call in original edition and proof with unused line OK');
    }finally{await page.close()}
}
async function collisions(){
    const {page,rpc,frame,input,run,select,add,check,sheet,snap,current,toggle}=await workbench(true);
    try{
        const clean=await snap();
        // A personal recording can use the same stem, but not the reserved name.
        await run(['d a1 p q']);
        await input.fill('m m.Gclosed');await input.press('Enter');
        assert.match(await frame.locator('#hint').innerText(),/系统保留/);
        assert(!(await current())[4]['m.Gclosed']);
        await input.press('Escape');
        await rpc('restore',{state:clean});
        await run(['d a1 p q','m Gclosed']);
        const mine=(await current())[4].Gclosed;
        assert.deepEqual((await toggle(true)).optional.courseWarnings,{});
        const library=await current();
        assert.deepEqual(library[4].Gclosed,mine);
        assert.equal(library[4]['m.Gclosed'][0],rulesByName.get('m.Gclosed')[0]);
        // The uppercase restriction is part of the original input rules.
        // Enabling the optional chapter must never relax it for players.
        for(const command of ['meta f Ginv x y y=x','meta prd Group x x=x']){
            await rpc('restore',{state:clean});
            await input.fill(command);await input.press('Enter');
            assert.match(await frame.locator('#hint').innerText(),/大写/);
            assert.deepEqual((await current())[4],{});
        }
        // As with Prime, grammar alone is available before any definitions.
        // Malformed uses cannot turn into proof rows or prevent a later grant.
        await rpc('restore',{state:clean});
        const valid=[];
        for(const [name,{predicate,arity}] of courseSymbols){
            const term=name+'('+['a','b','c','d','f'].slice(0,arity).join(',')+')';
            const wrongLength=name+'(a)'+(predicate?'':'=a');
            const wrongRole=term+(predicate?'=a':'');
            for(const formula of [wrongLength,wrongRole]){
                await input.fill('hyp '+formula+' $');await input.press('Enter');
                assert.match(await frame.locator('#hint').innerText(),/参数个数|意外出现/,formula);
                assert.deepEqual((await current())[6],[],formula);
                await input.press('Escape');
            }
            valid.push('hyp '+term+(predicate?'':'=a')+' $');
        }
        await run(valid);
        const assumptions=await current();
        assert.equal(assumptions[6].length,valid.length);
        assert.deepEqual(assumptions[4],{});
        assert.deepEqual((await toggle(true)).optional.courseWarnings,{});
        assert.deepEqual((await current())[6],assumptions[6]);
        // Free use of a lowercase name is valid even without a declaration.
        // Later grants must not reinterpret a hypothesis on an inactive sheet.
        await rpc('restore',{state:clean});
        await run(['hyp inv(a)=a $','hyp group(a)=a $']);
        await sheet();
        const draft=await snap();
        assert.deepEqual((await toggle(true)).optional.courseWarnings,{});
        assert.deepEqual((await snap()).current.hsTable.classic,draft.current.hsTable.classic);
        await rpc('restore',{state:await snap()});
        await select('right');
        assert.equal((await add('right')).added,0);
        assert.equal(await check('right'),false);
        await run(proof('right'));
        assert.equal(await check('right'),true);

        // Start from a genuine 1.0 declaration. Add personal definitions
        // in the guided workbench before acquiring the chapter's rules.
        await rpc('restore',{state:clean});
        const old=await legacy(await rpc('export'),['meta f inv a b b=a'],true);
        await rpc('import',{code:old});
        assert((await current())[4].dfinv);
        await run(['meta f at m,x y (m=m)&(y=x)',
            'meta prd group g,m,e Vu:(u@g>at(m,(u,e))=u)','meta prd classes g,m,r g=m&r=r']);
        // A real proof of a lookalike statement about the player's own
        // predicate and function must not count as the right identity law.
        await run(['hyp group(g,m,e) $','hyp a@g $','d dvgroup','d .Ve 2','d .Ve 3','d .Ve 4',
            'd <<.<>1 5 0','d <a4 6 a','d mp 7 1','m OwnLaw']);
        const personal=(await current())[4];
        assert.equal(personal.OwnLaw[0],'group(g,m,e),a@g⊢at(m,(a,e))=a');
        await run(['hyp inv(a)=a $']);
        await sheet();
        const history=await snap();
        const {optional}=await toggle(true);
        assert.deepEqual(optional.courseWarnings,{});
        const combined=await current(),tree=new RuleTree(combined[5]);
        for(const [name,value] of Object.entries(personal))assert.deepEqual(combined[4][name],value,name);
        for(const name of ['dfAt','dfGinv','dvGroup','dvClasses'])assert.equal(combined[4][name][0],rulesByName.get(name)[0],name);
        for(const [name,title] of [['m.Gclosed','群的公理与逆元'],['m.Fiber','同态与核']]){
            const topic=tree.nodes.get(name).parent;
            assert.equal(topic.title,'#'+title);
            assert.equal(topic.parent.title,'#对称性和群论');
        }
        await select('unit');
        assert.equal(await check('unit'),false);
        const code=await legacy(await rpc('export'),[
            'hyp Group(g,m,e) $','hyp group(g,m,e) $','hyp a@g $','d OwnLaw 1 2','d m.GunitR 0 2',
            'd a7 inv(a)','d a7 Ginv(g,m,e,a)'
        ],true);
        await rpc('import',{code});
        await toggle(true);
        const returned=await current(),saved=await snap();
        for(const [name,value] of Object.entries(personal))assert.deepEqual(returned[4][name],value,name);
        assert.deepEqual(returned[6].slice(3).map(([s])=>s),[
            'at(m,(a,e))=a','At(m,(a,e))=a','inv(a)=inv(a)','Ginv(g,m,e,a)=Ginv(g,m,e,a)'
        ]);
        assert.deepEqual(saved.current.hsTable.classic.sheets[0].rows,history.current.hsTable.classic.sheets[0].rows);
        await select('unit');
        assert.equal(await check('unit'),false);
        await sheet();
        await run(proof('unit'));
        assert.equal(await check('unit'),true);
        console.log('Personal lowercase symbols coexist with reserved chapter names, sheets and genuine proofs in both editions');
    }finally{await page.close()}
}
async function alternative(){
    const {page,rpc,run,select,add,check,snap,current,toggle}=await workbench();
    try{
        await toggle(true);
        const q=questions.find(q=>q.id===id('right'));
        await rpc('restore',{state:survivalFixture(await snap(),q)});
        await select('right');
        const alt=proof('right').map(cmd=>cmd.replaceAll('MyFixedGinvR','FixedGinvR'));
        alt.splice(alt.lastIndexOf('m FixedGinvR'),0,'d .=s 11','d .=s 12');
        await run(alt);
        const mine=(await current())[4].FixedGinvR;
        assert.equal(await check('right'),true);
        assert((await current())[4]['m.GinvR']);
        assert.deepEqual((await current())[4].FixedGinvR,mine);
        await select('unit');assert.equal((await add('unit')).added,0);
        await rpc('restore',{state:await snap()});
        assert.deepEqual((await current())[4].FixedGinvR,mine);
        await select('right');
        assert.equal(await check('right'),true);
        console.log('Alternative recording survives an automatic grant, manual claim and reload');
    }finally{await page.close()}
}
async function complete(){
    const {page,rpc,select,snap,check,toggle}=await workbench(true);
    try{
        await toggle(true);await rpc('setCheat',{enabled:true});
        const baseline=await snap();
        for(const q of questions){
            const key=q.id.split('.').at(-1);
            await rpc('restore',{state:baseline});
            await select(key);
            await rpc('complete',{id:q.id,title:q.title});
            assert.equal(await check(key),true);
            console.log('Creative proof verified',key);
        }
    }finally{await page.close()}
}
function survivalFixture(original,q,tools=symmetryAnswers[q.id].tools){
    const blank=structuredClone(original);
    const prerequisites=new Set(q.requires);
    for(const r of prerequisites)if(typeof r==='string'){
        for(const p of questions.find(x=>x.id===r).requires)prerequisites.add(p);
    }
    blank.current.global[0].push(...tools,
        ...[...prerequisites].map(r=>typeof r==='number'?originalId(r):'[set]learning-opt:1:'+r));
    delete blank.current.fs;
    delete blank.current.hsTable;
    return blank;
}
async function firstExamples(){
    const {page,rpc,run,current,snap,toggle}=await workbench();
    try{
        await toggle(true);
        const initial=await snap(),g='Group(g,m,e)',a='a@g',b='b@g',left='At(m,(b,a))=e';
        const classes='Classes(g,m,r)',hom='Hom(g,m,k,n,f)',maps=[g,'Group(k,n,j)',hom];
        const action='Action(g,m,e,s,p)';
        // Supply precisely the premises printed on each card. No walkthrough
        // or later exercise may supply metarules for these examples.
        const rows={
            mapping:['Fn(f,d,r)','x@d','(x,y)@f'],base:[g,a,b,'c@g'],
            right:[g,a,b,left],unit:[g,a],unique:[g,a,b,'c@g',left,'At(m,(a,c))=e'],
            inverse:[g,a,b,left],reverse:[g,a,b],
            classes:[classes,'x@g',a,b,'(a,b)@r'],criterion:[g,classes,a,b],
            subgroupDefinition:[],sub:[a,'(e,a)@r'],subgroup:[g,classes],
            normal:['Normal(g,m,e,h)'],stable:['RightStable(g,m,r)',a,b,'z@g','(a,b)@r'],
            hom:[hom,a,b],homUnit:maps,homInv:[...maps,a],
            kernelDefinition:[a,'At(f,a)=j'],fiber:[...maps,a,b],injectiveDefinition:['OneToOne(g,k,f)'],
            kernelSubset:[],action:[action,a,b,'x@s'],samePoint:[g,action,a,b,'x@s']
        };
        const extra={normal:['midt','.prop'],injectiveDefinition:['.1st','midt','.prop']};
        const commands=text=>text.split('\n').filter(s=>s.startsWith('d ')).map(s=>s.split('　')[0]);
        for(const {grant:{key,exercise},example,pitfall} of symmetryCards){
            const baseline=survivalFixture(initial,exercise,[...exercise.statementTools,'macro','hyp',...(extra[key]??[])]);
            const status=await rpc('restore',{state:baseline});
            assert(status.optional.batches.includes(key),key);
            if(extra[key])assert.match(pitfall,/逆演绎元定理.*命题逻辑定理包|命题逻辑定理包.*逆演绎元定理/);
            const actions=commands(example);
            assert(actions.length,key);
            const inputs=[...rows[key].map(s=>'hyp '+s+' $'),...actions];
            await run(inputs);
            assert.equal((await current())[6].length,inputs.length,key);
        }
        for(const block of symmetrySections.flatMap(s=>s.blocks).filter(b=>/\bd m\.(?:Sub|Normal)Def \{/.test(b.example))){
            const q=questions.find(q=>q.sourceLine===block.before);
            const notice=block.text+' '+block.example;
            assert.match(notice,/条件概括 v/);
            assert.match(notice,/逆演绎 </);
            const baseline=survivalFixture(initial,q,[...q.statementTools,'mcvt','midt']);
            await rpc('restore',{state:baseline});
            const actions=commands(block.example);
            await run(actions);
            assert.equal((await current())[6].length,actions.length,block.title);
        }
        console.log('All grant examples and set-valued substitutions work using just the stated prerequisites');
    }finally{await page.close()}
}
async function sideRoutes(){
    const {page,rpc,run,current,select,check,snap,toggle}=await workbench();
    try{
        await toggle(true);
        const initial=await snap();
        // With no logic packs and no generalisation, flip c=b by replacing
        // just the first c in c=c. The printed proof uses the packaged .=s.
        const unique=questions.find(q=>q.id===id('unique'));
        const personal=survivalFixture(initial,unique,[...unique.statementTools,'macro','hyp','a7','a8','midt']);
        await rpc('restore',{state:personal});
        await select('unique');
        await run(['hyp Group(g,m,e) $','hyp a@g $','hyp b@g $','hyp c@g $',
            'hyp At(m,(b,a))=e $','hyp At(m,(a,c))=e $',
            'd m.Gassoc 0 2 1 3','d <<a8 5 6 0','d m.GunitR 0 2','d <<a8 8 7 0',
            'd <<a8 4 9 0','d m.GunitL 0 3','d <<a8 11 10 0','d a7 c','d <<a8 12 13 1',
            'm InversesAgree']);
        assert.equal(await check('unique'),true);
        const first=questions.find(q=>q.id===id('right'));
        const entry=survivalFixture(initial,first,[...first.statementTools,'macro','hyp','mct','midt','mcmt','mdt','met','a8','.prop','.1st']);
        await rpc('restore',{state:entry});
        async function solve(key){
            await select(key);
            await run(proof(key));
            assert.equal(await check(key),true,key);
        }
        // Do not assume that owning products gives separation or singletons.
        for(const key of ['right','unit','unique','existence','cross','homUnit','homInv','coset'])await solve(key);
        const library=(await current())[4];
        assert(library['m.HomInv']&&library['m.Ccriterion']);
        for(const name of ['m.Hsubgroup','m.KerIn','m.Hin','m.Cright'])assert(!library[name],name);
        await assert.rejects(select('fiber'));
        await assert.rejects(select('enough'));
        const separation=await snap();
        separation.current.global[0].push(...[542,609,613,616,618].map(originalId));
        await rpc('restore',{state:separation});
        await rpc('collectProofUnlock',{id:originalId(618)});
        const before=await snap();
        await solve('enough');
        assert(!(await current())[4]['m.Hsubgroup']);
        await rpc('restore',{state:before});
        await solve('fiber');
        await assert.rejects(select('injective'));
        await solve('kernel');
        assert(!(await current())[4].dvOneToOne);
        console.log('Subgroup and kernel branches without mapping exercises, early separation or singleton OK');
    }finally{await page.close()}
}
// Export the automatically granted survival shelf without any manual setup.
// All of the student's actual commands run in the original game.
async function legacyAnswers(){
    const {page,rpc,select,snap,check,toggle}=await workbench();
    try{
        await toggle(true);
        const original=await snap();
        for(const q of questions){
            const key=q.id.split('.').at(-1);
            await rpc('restore',{state:survivalFixture(original,q)});
            await select(key);
            assert.equal(await check(key),false);
            const code=await legacy(await rpc('export'),proof(key));
            await rpc('import',{code});
            await toggle(true);await select(key);
            assert.equal(await check(key),true,key);
            console.log('Original workbench recorded and guided workbench verified',key);
        }
    }finally{await page.close()}
}
async function proofTimes(){
    const {page,rpc,select,snap,check,toggle,input}=await workbench();
    try{
        await toggle(true);
        const original=await snap();
        for(const key of ['graph','ext','reverse','fiber','enough','indexTwo','cross','injective','kernel','interchange','translation','samePoint','predict','changePoint']){
            const q=questions.find(x=>x.id===id(key));
            await rpc('restore',{state:survivalFixture(original,q)});
            await select(key);
            const times=await input.evaluate(async(el,blocks)=>{
                const times=[];
                for(const rows of blocks){
                    el.value=rows.join('\n');
                    const start=performance.now();
                    el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
                    if(el.value)throw Error(document.getElementById('hint').innerText+el.value.slice(0,80));
                    const command=Math.round(performance.now()-start);
                    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                    times.push([rows.at(-1),command,Math.round(performance.now()-start)]);
                }
                return times;
            },groupProofs[key]);
            assert.equal(await check(key),true);
            console.log(key,'command and next paint (ms)',times);
        }
    }finally{await page.close()}
}
try{
    const all=[grants,firstExamples,sideRoutes,survival,creative,independentRecordings,parameters,homParameters,collisions,alternative,complete,proofTimes,legacyAnswers];
    const selected=process.argv.slice(2);
    for(const name of selected)assert(all.some(test=>test.name===name),'Unknown test '+name);
    for(const test of all)if(!selected.length||selected.includes(test.name))await test();
    assert.deepEqual(errors,[]);
}finally{await browser.close()}

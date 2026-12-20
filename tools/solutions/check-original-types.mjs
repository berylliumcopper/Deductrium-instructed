// No guided evaluator or saved proofs. Keep the original input handler,
// definition registry, inference checks and gate tests, but draw no formulas.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {guide,questions,solutions} from '../fixtures/continuous-guide.mjs';
import {experiment} from '../../guided/engine/tools-for.mjs';
import {proofPlans} from '../../guided/solutions/proof-plan.mjs';
import {hopfEnding} from '../../guided/solutions/passages/hopf.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../original/deductrium-20261212/deductrium-main/',import.meta.url);
const markup=readFileSync(new URL('index.html',root),'utf8')
    .replace('<script type="module" src="js/game.js">','<script type="module">');
const args=process.argv.slice(2);
const selected=new Set(args.filter(s=>/^\d+$/.test(s)).map(Number));
const budget=Number(args.find(s=>s.startsWith('--budget='))?.slice(9)??10);
if(![10,60,300].includes(budget))throw Error('Use --budget=10, --budget=60 or --budget=300');
const alternate=args.includes('--left-inverse'),refutations=args.includes('--refutations');
const browser=await chromium.launch();
async function notebook(lab){
    const page=await browser.newPage();
    page.on('console',msg=>{if(msg.text().startsWith('RETRY '))console.log(msg.text())});
    await page.route('http://original.test/**',route=>{
        const path=new URL(route.request().url()).pathname.slice(1);
        if(!path)return route.fulfill({body:markup,contentType:'text/html;charset=utf-8'});
        if(!path.endsWith('.js'))return route.fulfill({body:''});
        return route.fulfill({path:fileURLToPath(new URL(path,root)),contentType:'text/javascript'});
    });
    await page.goto('http://original.test/');
    await page.evaluate(async ({lab,seconds})=>{
        document.body.style.display='none';
        const {TTGui}=await import('./js/tt/gui.js'),{Core}=await import('./js/tt/core.js');
        const gui=new TTGui(true,true);
        gui.ast2HTML=()=>document.createTextNode('');
        if(lab){
            gui.disableAxiom('fnext','fnext_happly','happly_fnext');
            gui.disableAxiom('ua','ua_id2eqv','id2eqv_ua');
        }
        gui.updateTypeList(gui.unlockedTypes);
        const normal=Core.timeout;
        if(normal!==10000)throw Error('unexpected default timeout');
        const selector=document.getElementById('timeSelect');
        function setLimit(s){
            selector.value=String(s);
            selector.dispatchEvent(new Event('change'));
            if(Core.timeout!==s*1000)throw Error('unexpected time setting');
        }
        setLimit(seconds);
        window.run=({q,rows})=>{
            const line=q.sourceLine,begin=performance.now(),retries=[];
            let slow=0,worst;
            for(const [i,text] of rows.entries()){
                if(gui.getInhabitatArray().at(-1)?.value)gui.updateInhabitList();
                const input=gui.getInhabitatArray().at(-1);
                input.value=text;
                for(const seconds of [10,60,300].filter(s=>s*1000>=Core.timeout)){
                    const start=performance.now();
                    Core.timeoutOccured=false;
                    setLimit(seconds);
                    input.onblur({});
                    const ms=Math.round(performance.now()-start);
                    if(ms>slow){slow=ms;worst=[i+1,text.slice(0,55)]}
                    const wrapper=input.parentElement;
                    if(!wrapper.classList.contains('error')&&!wrapper.classList.contains('infering'))break;
                    const error={line,row:i+1,seconds,ms,text:text.slice(0,80),error:wrapper.textContent.slice(-180)};
                    if(!Core.timeoutOccured||seconds===300)return error;
                    console.log('RETRY '+JSON.stringify(error));
                    retries.push(error);
                }
            }
            const check=performance.now();
            Core.timeoutOccured=false;
            const pass=q.kind==='t:='?gui.queryDefPuzzle(q.name.slice(2)):gui.queryType(q.target);
            const end=performance.now();
            return {line,pass,seconds:Core.timeout/1000,gateTimeout:!!Core.timeoutOccured,
                ms:Math.round(end-begin),gate:Math.round(end-check),slow,worst,rows:rows.length,retries};
        };
    },{lab,seconds:budget});
    return page;
}
const times=[],fail=[];
function* entries(){
    if(refutations){
        for(const question of questions){
            const line=question.sourceLine,entry=solutions[line];
            if(!entry?.refutation)continue;
            const q={...question,target:'not ('+question.target+')'};
            yield [line,{q,units:entry.sections.flatMap(s=>s.commands.map(command=>({command})))}];
        }
    }else yield* proofPlans(guide);
}
function replaceEnding(rows){
    const original=guide.records[1356].sections.at(-1).commands;
    const alt=hopfEnding(original).flatMap(group=>group[2]);
    const replacements=new Map([[original[0],alt.slice(0,5)],[original[7],alt.slice(11,12)],[original[8],alt.slice(12)]]);
    const changed=rows.flatMap(row=>replacements.get(row)??[row]);
    if(!changed.includes(alt.at(-1)))throw Error('Missing Hopf ending');
    return changed;
}
try{
    let last;
    for(const [line,plan] of entries()){
        if(plan.formal||selected.size&&!selected.has(line))continue;
        const q=plan.q,lab=!!experiment(q);
        let rows=plan.units.map(u=>u.command);
        if(alternate&&(line===1356||line===1359))rows=replaceEnding(rows);
        // Retain a successful notebook only when it is an exact prefix.
        const reuse=last&&last.rows.every((s,i)=>rows[i]===s)&&!lab;
        if(last&&!reuse)await last.page.close();
        const page=reuse?last.page:await notebook(lab);
        const result=await page.evaluate(input=>window.run(input),{q,rows:reuse?rows.slice(last.rows.length):rows});
        console.log(JSON.stringify(result));
        if(result.pass)times.push(result);
        else fail.push(line);
        last=args.includes('--prefix')&&!lab&&result.pass?{page,rows}:null;
        if(!last)await page.close();
    }
    const expected=selected.size||(refutations?11:324);
    if(times.length+fail.length!==expected)throw Error('Expected '+expected+' proofs');
    console.log(JSON.stringify({pass:times.length,fail,rows:times.reduce((a,b)=>a+b.rows,0),
        ms:times.reduce((a,b)=>a+b.ms,0),slow:times.sort((a,b)=>b.ms-a.ms).slice(0,6)}));
    if(fail.length)process.exitCode=1;
}finally{await browser.close()}

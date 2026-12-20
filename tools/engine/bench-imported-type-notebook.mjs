/* Full imported-notebook benchmark. Set PLAYWRIGHT_PACKAGE to a local package if necessary.
   TT_BENCH_ASSETS may point to a frozen copy of guided/ for an A/B comparison.
   TT_BENCH_ROW_TIMEOUT_S selects an existing workbench timeout option before clicking.
   TT_BENCH_RETRY=1 clicks the workbench's retry button after the initial pass.
   TT_BENCH_REFERENCE_CORE=1 serves the original type kernel inside the same workbench. */
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const assets=path.resolve(process.env.TT_BENCH_ASSETS||fileURLToPath(new URL('../../guided/',import.meta.url)));
const original=new URL('../../saves/',import.meta.url);
const referenceCore=process.env.TT_BENCH_REFERENCE_CORE==='1';
const filename=process.argv[2]||(await readdir(original)).sort().find(name=>name.endsWith('.txt'));
assert(filename,'Missing legacy save');
const code=(await readFile(path.resolve(fileURLToPath(original),filename),'utf8')).trim();
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'};
const server=createServer(async(request,response)=>{
    try{
        const name=new URL(request.url,'http://localhost').pathname.slice(1)||'index.html';
        const file=path.resolve(assets,name);
        if(path.relative(assets,file).startsWith('..'))throw Error('Invalid asset path');
        const body=await readFile(referenceCore&&name==='engine/tt/core.js'
            ?new URL('../../original/deductrium-main/js/tt/core.js',import.meta.url):file);
        response.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
        response.end(body);
    }catch{
        response.writeHead(404).end();
    }
});
const browser=await chromium.launch();
try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    const origin='http://127.0.0.1:'+server.address().port;
    // Worker-side measurement avoids conflating computation with message delivery and UI work.
    await page.route('**/notebook-worker.js',async route=>{
        const response=await route.fetch();
        await route.fulfill({response,body:(await response.text())+`
const benchHandle=self.onmessage;
let benchStart,benchBudget;
const benchSend=self.postMessage.bind(self);
self.postMessage=(value,...args)=>benchSend({...value,benchmarkWorkerMs:performance.now()-benchStart,benchmarkBudgetMs:benchBudget},...args);
self.onmessage=event=>{
    benchStart=performance.now();
    benchBudget=event.data.budget;
    benchHandle.call(self,event);

};`});
    });
    page.on('console',message=>{if(message.text().startsWith('TT_BENCH '))console.error(message.text());});
    await page.goto(origin);
    const view=page.frameLocator('#engine');
    await view.locator('#panel-1.show').waitFor();
    const rowCount=await page.evaluate(async ({code,requestId})=>{
        const engine=document.querySelector('#engine').contentWindow;
        const rpc=(action,options={})=>new Promise((resolve,reject)=>{
            const receive=({data})=>{
                if(data?.requestId!==requestId)return;
                removeEventListener('message',receive);
                data.ok?resolve(data.value):reject(new Error(data.error));
            };
            addEventListener('message',receive);
            engine.postMessage({source:'guided-book',requestId,action,...options},location.origin);
        });
        await rpc('import',{code});
        return (await rpc('status')).typeLines;
    },{code,requestId:randomUUID()});
    assert(rowCount>0);
    await page.locator('#open-save').click();
    const rowTimeoutS=await page.locator('#timeSelect').evaluate((select,value)=>{
        if(value){
            if(!Array.from(select.options).some(option=>option.value===value)){
                throw new Error('Unsupported workbench timeout option: '+value);
            }
            select.value=value;
            select.dispatchEvent(new Event('change',{bubbles:true}));
        }
        return Number(select.value);
    },process.env.TT_BENCH_ROW_TIMEOUT_S||'');
    await page.locator('#timeSelect:enabled').waitFor();
    await page.locator('#save-dialog .close').click();
    await view.locator('#inhabit-list').evaluate(async (list,expected)=>{
        const button=parent.document.querySelector('[data-layer=tt]');
        const frame=window;
        const {NotebookReplay}=await import('/engine/tt/notebook-replay.js');
        const {TTGui}=await import('/engine/tt/gui.js');
        const state=parent.ttBench={start:null,completed:null,rows:[],tasks:[],dispatched:[],feedback:new Map(),error:null};
        function startRound(){
            Object.assign(state,{start:performance.now(),completed:null,rows:[],dispatched:[],feedback:new Map(),error:null});
        }
        button.addEventListener('click',startRound,{once:true,capture:true});
        frame.document.querySelector('#retry').addEventListener('click',startRound,{capture:true});
        let advancing;
        const advance=NotebookReplay.prototype.advance;
        NotebookReplay.prototype.advance=function(...args){
            const previous=advancing;
            advancing=this;
            try{return advance.apply(this,args);}
            finally{advancing=previous;}
        };
        const postMessage=frame.Worker.prototype.postMessage;
        frame.Worker.prototype.postMessage=function(data,...args){
            const run=advancing?.run;
            const result=postMessage.call(this,data,...args);
            if(run?.worker===this&&typeof data.source==='string'){
                state.dispatched.push((run.queue?.at(-1)?.index??run.index)+1);
            }
            return result;
        };
        const accept=NotebookReplay.prototype.accept;
        NotebookReplay.prototype.accept=function(run,data,...rest){
            const start=performance.now();
            const row=run.rows[run.index]?.parentElement;
            const index=run.index+1;
            try{return accept.call(this,run,data,...rest);}
            finally{
                if(row&&!row.classList.contains('pending')){
                    state.rows.push({index,workerMs:data.benchmarkWorkerMs,budgetMs:data.benchmarkBudgetMs,acceptMs:performance.now()-start});
                    if(state.rows.length%30===0)console.info('TT_BENCH checked '+state.rows.length+' / '+expected+' in '+Math.round(performance.now()-state.start)+' ms');
                }
            }
        };
        const finish=TTGui.prototype.finishNotebookRow;
        TTGui.prototype.finishNotebookRow=function(input,...args){
            const start=performance.now();
            try{return finish.call(this,input,...args);}
            finally{state.feedback.set(input,performance.now()-start);}
        };
        const fail=NotebookReplay.prototype.fail;
        NotebookReplay.prototype.fail=function(...args){
            state.error='Replay worker failed';
            return fail.apply(this,args);
        };
        const observer=new frame.PerformanceObserver(records=>state.tasks.push(...records.getEntries().map(entry=>({
            start:entry.startTime,duration:entry.duration}))));
        observer.observe({type:'longtask'});
        new frame.MutationObserver(()=>{
            if(state.start===null||state.completed!==null)return;
            if(!frame.document.querySelector('#panel-2.show')||list.querySelector('.pending'))return;
            const populated=Array.from(list.querySelectorAll('.type-source')).filter(input=>input.value.trim());
            if(populated.length!==expected||!populated.at(-1)?.parentElement.querySelector('.tt-row-feedback')?.textContent.trim())return;
            state.completed=performance.now();
        }).observe(frame.document.body,{subtree:true,childList:true,attributes:true,characterData:true});
    },rowCount);
    console.error(`Replaying ${rowCount} rows from ${filename}`);
    await page.locator('[data-layer=tt]').click();
    const maxWait=Number(process.env.TT_BENCH_MAX_WAIT_MS||600_000);
    async function measureRound(){
        let waitExpired=false;
        try{
            await page.waitForFunction(()=>window.ttBench.completed!==null||window.ttBench.error,{},{timeout:maxWait});
        }catch(error){
            if(error.name!=='TimeoutError')throw error;
            waitExpired=true;
        }
        // Let the last PerformanceObserver notification drain before collecting.
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const result=await page.evaluate(()=>{
            const state=window.ttBench;
            const frame=document.querySelector('#engine').contentWindow;
            const end=state.completed??frame.performance.now();
            const metrics=new Map(state.rows.map(row=>[row.index,row]));
            const rows=Array.from(document.querySelector('#engine').contentDocument.querySelectorAll('#inhabit-list .wrapper'),(row,i)=>{
                const input=row.querySelector('.type-source');
                if(!input.value.trim())return null;
                const status=['pending','infering','error'].find(name=>row.classList.contains(name))||'passed';
                return {index:i+1,status,timeout:row.classList.contains('timed-out'),
                    source:input.value.slice(0,100),feedback:status==='error'?row.querySelector('.tt-row-feedback')?.textContent:undefined,feedbackMs:state.feedback.get(input),...metrics.get(i+1)};
            }).filter(Boolean);
            const total=key=>rows.reduce((sum,row)=>sum+(row[key]||0),0);
            const tasks=state.tasks.filter(task=>task.start>=state.start&&task.start<=end);
            return {dispatchedRows:state.dispatched,acceptedRows:state.rows.map(row=>row.index),
                elapsedMs:end-state.start,settled:state.completed!==null,error:state.error,rows:rows.length,
                passed:rows.filter(row=>row.status==='passed').length,
                failed:rows.filter(row=>row.status==='error').length,
                incomplete:rows.filter(row=>row.status==='infering').length,
                pending:rows.filter(row=>row.status==='pending').length,
                failures:rows.filter(row=>row.status==='error'),
                timeouts:rows.filter(row=>row.timeout).map(row=>row.index),
                workerBudgetsMs:[...new Set(rows.map(row=>row.budgetMs).filter(value=>value!==undefined))],
                workerMeasuredRows:rows.filter(row=>row.workerMs!==undefined).length,
                workerMs:total('workerMs'),mainAcceptMs:total('acceptMs'),mainFeedbackMs:total('feedbackMs'),
                mainLongTasks:tasks.length,mainLongestTaskMs:Math.max(0,...tasks.map(task=>task.duration)),
                slowest:rows.filter(row=>row.workerMs!==undefined).sort((a,b)=>b.workerMs-a.workerMs).slice(0,12)};
        });
        const sampleComplete=result.settled&&result.dispatchedRows.length===result.workerMeasuredRows&&
            result.dispatchedRows.every((index,position)=>index===result.acceptedRows[position]);
        return {waitExpired,sampleComplete,...result};
    }
    const result=await measureRound();
    if(result.settled)assert.equal(result.dispatchedRows.length,rowCount);
    let retry;
    if(process.env.TT_BENCH_RETRY==='1'&&result.sampleComplete){
        if(result.failed){
            console.error('Clicking the workbench retry button');
            await view.locator('#retry').click();
            retry=await measureRound();
            if(!retry.sampleComplete||!retry.dispatchedRows.length)process.exitCode=1;
        }else{
            retry={skipped:'No failed rows'};
        }
    }
    console.log(JSON.stringify({fixture:filename,assets,referenceCore,rowTimeoutS,...result,retry},null,2));
    if(!result.sampleComplete)process.exitCode=1;
}finally{
    await browser.close();
    server.close();
}

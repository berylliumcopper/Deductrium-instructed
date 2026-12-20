import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=fileURLToPath(new URL('../../guided/',import.meta.url));
const baseline=process.env.TT_PERF_BASELINE;
const realNotebook=process.argv.includes('--legacy');
const snapshots=new Set(['engine/bridge.js','engine/tt/gui.js','engine/tt/savesparser.js','styles/workbench.css','workbench.html']);
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'};
const documented=JSON.parse(await readFile(path.join(root,'solutions/types/type-late.json'),'utf8'))[1346];
const proof=documented.sections.slice(0,4).flatMap(section=>section.commands);
const variants=[
    'true : True',
    'refl true : (eq true true)',
    '(La:U.Lx:a.x) : (Pa:U,Px:a,a)',
    '(La:U.Lb:U.Lx:a.Ly:b.x) : (Pa:U,Pb:U,Px:a,Py:b,a)',
    '(La:U.Lx:a.Ly:a.Lp:x=y.ind_eq x (Lz:a.Lq:x=z.z=z) (refl x) y p) : (Pa:U,Px:a,Py:a,(x=y)->(y=y))',
];
const long='perfLong := '+'('.repeat(240)+'true'+')'.repeat(240);
const initialBottom='perfBottom := true';
const draftBottom='perfBottom := (true)';
const editedBottom='perfBottom := (perfLong)';
const notes=[...variants,...proof,...Array.from({length:280},(_,i)=>
    i%13===0?`perfNote${i} := La:U.Lx:a.Ly:a.Lp:x=y.ap (Lz:a.z) p`:variants[i%variants.length]),
    long,initialBottom];
const browser=await chromium.launch();
const server=createServer(async(request,response)=>{
    try{
        const name=new URL(request.url,'http://localhost').pathname.slice(1)||'index.html';
        const file=path.resolve(root,name);
        if(path.relative(root,file).startsWith('..'))throw Error('invalid asset path');
        const asset=baseline&&snapshots.has(name)?path.join(baseline,path.basename(name)):file;
        const body=await readFile(asset);
        response.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
        response.end(body);
    }catch{
        response.writeHead(404);
        response.end();
    }
});

try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto('http://127.0.0.1:'+server.address().port+(realNotebook?'/':'/?creative'));
    const view=page.frameLocator('#engine');
    const panel=view.locator('#panel-2');
    const rows=panel.locator('#inhabit-list .wrapper');
    const lane=panel.locator('.proof-lane .lane-scroll');
    const rpc=(action,params={})=>page.evaluate(({action,params,requestId})=>new Promise((resolve,reject)=>{
        const receive=({data})=>{
            if(data?.requestId!==requestId)return;
            removeEventListener('message',receive);
            data.ok?resolve(data.value):reject(new Error(data.error));
        };
        addEventListener('message',receive);
        document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,action,...params},location.origin);
    }),{action,params,requestId:randomUUID()});
    await view.locator('#panel-1.show').waitFor();
    let restore;
    if(realNotebook){
        const original=new URL('../../saves/',import.meta.url);
        const save=(await readdir(original)).find(name=>name.endsWith('.txt'));
        assert(save,'the supplied legacy save is missing');
        const code=(await readFile(new URL(save,original),'utf8')).trim();
        restore=()=>rpc('import',{code});
    }else{
        const before=await rpc('snapshot');
        restore=()=>rpc('restore',{state:{...before,current:{...before.current,layer:'fs',tt:JSON.stringify(notes)}}});
    }
    const started=performance.now();
    await restore();
    const restoreMs=performance.now()-started;
    const rowCount=(await rpc('status')).typeLines;
    if(!realNotebook)assert.equal(rowCount,notes.length);
    await lane.evaluate(async element=>{
        const {TTGui}=await import('/engine/tt/gui.js');
        const frameTimes=[],tasks=[],checked=[];
        const shelfBuilds=[],buildShelf=TTGui.prototype.updateTypeList;
        TTGui.prototype.updateTypeList=function(...args){
            const start=performance.now();
            try{return buildShelf.apply(this,args);}
            finally{shelfBuilds.push(performance.now()-start);}
        };
        const marks=new MutationObserver(events=>{
            const time=performance.now();
            for(const event of events){
                if(event.target.matches('#inhabit-list .wrapper')&&event.oldValue?.split(' ').includes('pending')&&
                    !event.target.classList.contains('pending')){
                    checked.push({time,source:event.target.querySelector('.type-source')?.value.slice(0,70)});
                }
            }
        });
        marks.observe(element.querySelector('#inhabit-list'),{attributes:true,subtree:true,attributeFilter:['class'],attributeOldValue:true});
        window.notebookPerf={frameTimes,tasks,checked,marks,shelfBuilds};
        new PerformanceObserver(list=>tasks.push(...list.getEntries().map(({startTime,duration})=>({startTime,duration}))))
            .observe({type:'longtask'});
        const measure=time=>{frameTimes.push(time);requestAnimationFrame(measure);};
        requestAnimationFrame(measure);
    });
    const switching=performance.now();
    await rpc('layer',{layer:'tt'});
    await view.locator('#panel-2.show').waitFor();
    await lane.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const switchMs=performance.now()-switching;
    const shelfMs=await lane.evaluate(()=>window.notebookPerf.shelfBuilds.reduce((total,time)=>total+time,0));
    const scrollStart=performance.now();
    await lane.hover({position:{x:120,y:220}});
    await page.mouse.wheel(0,1700);
    await lane.evaluate(async element=>{
        const deadline=performance.now()+4000;
        while(element.scrollTop<200&&performance.now()<deadline){
            await new Promise(resolve=>requestAnimationFrame(resolve));
        }
        if(element.scrollTop<200)throw Error('the notebook did not move in response to the wheel');
    });
    const wheelMs=performance.now()-scrollStart;
    // Keep using the notebook while imported rows are being checked.
    // Smooth scrolling for the first wheel alone can hide a later stall.
    const scrolling=performance.now();
    for(let i=0;i<8;i++){
        await page.mouse.wheel(0,420);
        await lane.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    }
    const scrollingMs=performance.now()-scrolling;
    const sample=()=>lane.evaluate(()=>{
        const {frameTimes,tasks,checked,marks}=window.notebookPerf;
        marks.disconnect();
        const worst=tasks.reduce((max,task)=>task.duration>max.duration?task:max,{startTime:0,duration:0});
        const checkedInWorst=checked.find(row=>Math.abs(row.time-worst.startTime-worst.duration)<25);
        return {frames:frameTimes.length,maxFrameGap:Math.max(0,...frameTimes.slice(1).map((time,i)=>time-frameTimes[i])),
            totalLongTasks:tasks.length,maxLongTask:worst.duration,checkedInWorst:checkedInWorst?.source};
    });
    const reopen=async()=>{
        await rpc('layer',{layer:'fs'});
        await view.locator('#panel-1.show').waitFor();
        const again=performance.now();
        await rpc('layer',{layer:'tt'});
        await view.locator('#panel-2.show').waitFor();
        await lane.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        return performance.now()-again;
    };
    const profile=baseline?'baseline':'current';
    if(realNotebook){
        const {checkedInWorst,...samples}=await sample();
        const reopenMs=await reopen();
        console.log(JSON.stringify({profile,fixture:'legacy',rows:rowCount,restoreMs,switchMs,shelfMs,wheelMs,scrollingMs,reopenMs,...samples},null,2));
    }else{
        const search=panel.locator('#type-search');
        const lookup=async text=>{
            await search.fill(text);
            const match=rows.and(panel.locator('.type-match'));
            await match.waitFor();
            return match;
        };
        const reading=performance.now();
        const longRow=await lookup('perfLong');
        await longRow.locator('.type-expand').click();
        const wide=panel.locator('#type-editor-text');
        assert.equal(await wide.inputValue(),long);
        await wide.press('Escape');
        assert(await panel.locator('#type-editor').isHidden());
        const readMs=performance.now()-reading;
        const editing=performance.now();
        const last=await lookup('perfBottom');
        await last.locator('.inhabitat-div').click();
        const input=last.locator('.type-source');
        await input.fill(draftBottom);
        await input.press('Enter');
        const editMs=performance.now()-editing;
        await lane.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const samples=await sample();
        await panel.locator('#inhabit-list .pending').first().waitFor({state:'detached',timeout:90_000});
        const errors=await panel.locator('#inhabit-list .wrapper.error').evaluateAll(list=>
            list.map(row=>({source:row.querySelector('.type-source')?.value.slice(0,85),
                feedback:row.querySelector('.tt-row-feedback')?.textContent})));
        assert.equal(errors.length,0,JSON.stringify({sample:errors.slice(0,5),switchMs,wheelMs,scrollingMs,...samples}));
        // A manually edited row still needs definitions checked in the worker.
        await (await lookup('perfBottom')).locator('.inhabitat-div').click();
        await input.fill(editedBottom);
        await input.press('Enter');
        await panel.locator('#inhabit-list .pending').first().waitFor({state:'detached',timeout:90_000});
        assert.equal(await panel.locator('#inhabit-list .wrapper.error').count(),0);
        const saved=await rpc('snapshot');
        assert.deepEqual(JSON.parse(saved.current.tt),[...notes.slice(0,-1),editedBottom]);
        const reopenMs=await reopen();
        await page.reload();
        await view.locator('#panel-1.show, #panel-2.show').first().waitFor();
        await rpc('restore',{state:saved});
        assert.equal((await rpc('status')).typeLines,notes.length);
        const reopened=await lookup('perfLong');
        await reopened.locator('.type-expand').click();
        assert.equal(await wide.inputValue(),long);
        const metrics={rows:notes.length,restoreMs,switchMs,shelfMs,wheelMs,scrollingMs,readMs,editMs,reopenMs,...samples};
        console.log(JSON.stringify({profile,...metrics},null,2));
        if(!baseline){
            // Broad bounds catch browser-scale freezes without treating refresh
            // intervals or an unrelated CI scheduling hiccup as a regression.
            assert(switchMs<1200,`entering the populated notebook took ${switchMs} ms`);
            assert(wheelMs<850,`wheel dispatch and movement took ${wheelMs} ms`);
            assert(scrollingMs<1200,`eight wheel movements took ${scrollingMs} ms`);
            assert(samples.maxFrameGap<650,`the workbench stopped drawing frames for ${samples.maxFrameGap} ms`);
            assert(readMs<850,`opening an offscreen long note took ${readMs} ms`);
            assert(editMs<1800,`opening and editing an offscreen row took ${editMs} ms`);
            assert(reopenMs<1200,`returning to an already visited notebook took ${reopenMs} ms`);
        }
    }
}finally{
    await browser.close();
    server.close();
}

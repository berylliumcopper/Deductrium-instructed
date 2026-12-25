// node tools/optional/search-stress.mjs
// The two adverse cases are deliberately different. A query-wide cutoff
// based only on the number of misses makes the second case much slower.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {lessons} from '../../guided/optional/lessons.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const html=(await readFile(new URL('workbench.html',root),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const browser=await chromium.launch();
try{
    const page=await browser.newPage();
    await page.context().route('**/*',r=>{
        const path=new URL(r.request().url()).pathname.slice(1);
        if(!path)return r.fulfill({body:html,contentType:'text/html;charset=utf-8'});
        if(!/^[\w./-]+\.m?js$/.test(path)||path.includes('..'))return r.abort();
        return r.fulfill({path:fileURLToPath(new URL(path,root)),contentType:'text/javascript'});
    });
    await page.goto('http://test.local/');
    const cases=[
        {label:'same outer type',target:'nat->nat',rows:[
            'sameTy := ind_nat (Lq:nat.U) (Bool->Bool) (Lk:nat.Lprev:U.prev)',
            ...Array.from({length:90},(_,i)=>'attempt'+i+' := Lb:Bool.b : sameTy '+(100+i))
        ]},
        {label:'expensive initial mismatches',target:lessons.find(q=>q.id==='opt.rb.twins').checkTarget,rows:[
            'branch := ind_Bool (Lx:Bool.U) True (Bool->Bool)',
            ...Array.from({length:4},(_,i)=>'asFn'+i+' := Lb:Bool.b : branch 1b'),
            ...Array.from({length:13},(_,i)=>'asUnit'+i+' := true : branch 0b'),
            'true'
        ]}
    ];
    for(const scenario of cases){
        await page.reload();
        const result=await page.evaluate(async({rows,target,label})=>{
            const {TTGui}=await import('/engine/tt/gui.js');
            const {searchNotebook}=await import('/engine/tt/type-search.js');
            const gui=new TTGui(true,true);
            gui.updateTypeList(gui.unlockedTypes);
            for(const source of rows){
                if(!gui.getInhabitatArray().length||gui.getInhabitatArray().at(-1).value)gui.updateInhabitList();
                const row=gui.getInhabitatArray().at(-1);
                row.value=source;row.onblur({batch:true});
                if(!row.verifiedAst||gui.firstDeferredRow()>=0)throw Error(source);
            }
            const run=async(filter,worker)=>{
                const start=performance.now();
                const query=gui.typeQuery(target,{preferLast:true,recheck:true,filter});
                const found=worker?await searchNotebook(gui,query,new AbortController().signal,()=>{}):query.rows.some(query.matches);
                if(found)throw Error('unexpected witness');
                return Math.round(performance.now()-start);
            };
            const times={};
            for(const worker of [false,true]){
                const pairs=[];
                // Alternate order. Report timing rather than asserting a
                // wall-clock threshold on a shared machine.
                for(let i=0;i<5;i++){
                    const order=i%2===0;
                    const pair=[await run(order,worker),await run(!order,worker)];
                    pairs.push(order?pair.reverse():pair);
                }
                times[worker?'worker':'local']=pairs;
            }
            return {label,times};
        },scenario);
        for(const [route,pairs] of Object.entries(result.times)){
            const median=k=>pairs.map(p=>p[k]).sort((a,b)=>a-b)[2];
            assert.equal(pairs.length,5);
            console.log(result.label,route,'ms without / with filtering',median(0),median(1),JSON.stringify(pairs));
        }
    }
}finally{await browser.close()}

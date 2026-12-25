// Run from a clean notebook for each case. --compare-original also prints
// the same inputs where the 20261212 workbench disagrees with the tests.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../',import.meta.url);
const absurd=p=>'trans (ind_nat (Lx:nat.U) False (Lx:nat.Ly:U.True)) ('+p+') true : False';
const shadow='f:=Ly:nat.refl q : Pq:nat,q=0';
const succ='bad:=Lsucc:nat->nat.refl 1 : Psucc:nat->nat,1=succ 0';
// One verdict per row. A supplied goal must pass iff all rows succeed.
const cases=[
    ['+-',['q:=0','Ly:nat.q === Lq:nat.q']],
    ['+-',['q:=0','Lq:nat.q === Ly:nat.q']],
    ['++',['q:=0','Lq:nat.q === Ly:nat.y']],
    ['+--',['q:=0',shadow,'f 1:1=0'],'1=0'],
    ['+--',['q:=0',shadow,absurd('f 1')],'False'],
    ['++-',['q:=0','z:=q','Lq:nat.z === Lq:nat.q']],
    ['+++',['q:=0','z:=q','Lq:nat.z === Lq:nat.0']],
    ['--',['v:=LTrue:U.true:Pa:U,a','v False:False'],'False'],
    ['+',['LTrue:U.true:Pa:U,True'],'Pa:U,True'],
    ['-',['Lnat:U.succ : Pnat:U,nat->nat']],
    ['+',['Lnat:U.succ : Pa:U,nat->nat']],
    ['--',['v:=L?a:U.true:Pa:U,a','v False:False'],'False'],
    ['--',['v:=La:U.true:P?a:U,?a','v False:False'],'False'],
    ['++',['f:=L?x:nat.?x','f 3 === 3']],
    ['+',['L?0:nat.refl ?0 : Pn:nat,n=n']],
    ['-',['Lx:nat.refl 1 : P?0:nat,1=?0']],
    ['--',['v:=LU@:U.true:PU@:U,False','v True:False'],'False'],
    ['-',['L@max:nat->nat->nat.refl 0 : P@max:nat->nat->nat,0=@max 1 2']],
    ['+',['Lu:U@.Uu === Lv:U@.Uv']],
    ['--',[succ,'bad (Lx:nat.0):1=0'],'1=0'],
    ['--',[succ,absurd('bad (Lx:nat.0)')],'False'],
    ['-',['Lsucc:nat->nat.refl (succ 0) : Psucc:nat->nat,succ 0=1']],
    ['-',['Lsucc:nat->nat.pred (succ 0) === Lf:nat->nat.0']],
    ['+',['Lsucc:nat->nat.pred (succ 0) === Lf:nat->nat.pred (f 0)']],
    ['+',['Lx:nat.pred (succ x) === Lx:nat.x']],
    ['-',['L0b:Bool.refl 0 : P0b:Bool,0=ind_Bool (Lx:Bool.nat) 0 1 0b']],
    ['+',['ind_Bool (Lx:Bool.nat) 0 1 0b === 0']],
    ['-',['Lcons:nat->List nat->List nat.ind_List (Ll:List nat.nat) 0 (Lx:nat.Lxs:List nat.succ) (cons 2 nil) === Lf:nat->List nat->List nat.1']],
    ['-',['L0:nat.refl 3 : P0:nat,3=add 3 0']],
    ['-',['L1:nat.succ (add 2 1) === Lx:nat.4']],
    ['-',['L2:nat.add 2 2 === Lx:nat.4']],
    ['+',['add 2 2 === 4']],
    ['++',['u:=U','La:u.Lx:a.x'],'Pa:U,a->a'],
    ['+++',['u:=U','a:=nat:u','a->a:U']],
    ['+',['La:(Lx:U1.x) U.Lx:a.x'],'Pa:U,a->a'],
    ['++',['u:=U','Pa:u,a : U1']],
    ['+-',['u:=U','Pa:u,a : U']],
    ['+++',['u:=U1','a:=U:u','a->a:U1']],
    ['+-',['u:=nat','La:u.Lx:a.x']],
];

const browser=await chromium.launch();
async function run(base){
    // The legacy controls (including timeSelect) belong to its own page.
    // Use each workbench's actual DOM but start its TTGui ourselves.
    const file=base==='guided/engine'?'guided/workbench.html':base+'/../index.html';
    const html=(await readFile(new URL(file,root),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
    const page=await browser.newPage();
    try{
        await page.route('http://binding.test/**',route=>{
            const path=new URL(route.request().url()).pathname;
            if(path==='/')return route.fulfill({body:html,contentType:'text/html;charset=utf-8'});
            if(!path.startsWith('/'+base+'/')||!path.endsWith('.js'))return route.fulfill({status:404});
            return route.fulfill({path:fileURLToPath(new URL('.'+path,root)),contentType:'text/javascript'});
        });
        await page.goto('http://binding.test/');
        return await page.evaluate(async({base,cases})=>{
            const {TTGui}=await import('/'+base+'/tt/gui.js');
            const gui=new TTGui(true,true);
            gui.updateTypeList(gui.unlockedTypes);
            const failures=[];
            for(const [want,rows,goal] of cases){
                document.activeElement.blur();
                for(const input of gui.getInhabitatArray())input.parentElement.remove();
                gui.userDefinedConsts=[];
                gui.getHottDefCtxt(0);
                let got='';
                for(const source of rows){
                    gui.updateInhabitList();
                    const input=gui.getInhabitatArray().at(-1);
                    input.value=source;
                    if(document.activeElement===input)input.blur();
                    else input.onblur({});
                    const cls=input.parentElement.classList;
                    got+=cls.contains('error')?'-':cls.contains('infering')?'?':'+';
                }
                const passed=goal&&gui.queryType(goal,true);
                if(got!==want||(goal&&passed!==!want.includes('-')))
                    failures.push({rows,want,got,goal,passed});
            }
            return failures;
        },{base,cases});
    }finally{await page.close();}
}
try{
    if(process.argv.includes('--compare-original')){
        const differences=await run('original/deductrium-20261212/deductrium-main/js');
        for(const result of differences)console.log('20261212',JSON.stringify(result));
        console.log('Original differences',differences.length);
    }
    assert.deepEqual(await run('guided/engine'),[]);
    console.log('Type binding and universe checks passed',cases.length);
}finally{await browser.close();}

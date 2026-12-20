// Exercise the current workbench twice. Only the three render entry points differ.
// Run from the repository with node tools/browser/check-render-parity.mjs.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const revision=process.env.RENDER_BASELINE||'f02b389';
const original=new Map(['gui','cmd','proof-inspector'].map(name=>{
    const path='/engine/fs/'+name+'.js';
    return [path,execFileSync('git',['show',revision+':guided'+path],{cwd:fileURLToPath(root),windowsHide:true})];
}));
const cache=new Map();
const browser=await chromium.launch();

async function workbench(baseline,exercise) {
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.setDefaultTimeout(5000);
    const errors=[],loaded=new Set();
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
        const {origin,pathname}=new URL(route.request().url());
        if(origin!=='http://localhost')return route.abort();
        if(pathname==='/')return route.fulfill({contentType:'text/html',body:
            '<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><iframe src="/workbench.html?creative"></iframe>'});
        if(original.has(pathname))loaded.add(pathname);
        const contentType=({js:'text/javascript',mjs:'text/javascript',css:'text/css',html:'text/html',json:'application/json'})[pathname.split('.').at(-1)];
        let body=baseline&&original.get(pathname);
        if(!body){
            if(!cache.has(pathname))cache.set(pathname,await readFile(new URL('.'+pathname,root)).catch(()=>null));
            body=cache.get(pathname);
        }
        return body?route.fulfill({contentType,body}):route.fulfill({status:404});
    });
    try{
        await page.goto('http://localhost/');
        const f=page.frameLocator('iframe'), input=f.locator('#action-input');
        await f.locator('#panel-1.show').waitFor();
        assert.deepEqual(loaded,new Set(original.keys()));
        const rpc=(action,args={})=>page.evaluate(({action,args})=>new Promise((resolve,reject)=>{
            const requestId=crypto.randomUUID();
            function receive({data}){
                if(data?.requestId!==requestId)return;
                removeEventListener('message',receive);
                data.ok?resolve(data.value):reject(Error(data.error));
            }
            addEventListener('message',receive);
            frames[0].postMessage({source:'guided-book',requestId,action,...args},location.origin);
        }),{action,args});
        assert.equal((await rpc('status')).mode,'creative');
        await rpc('select',{id:'aa'});
        const run=async line=>{await input.fill(line);await input.press('Enter')};
        const esc=()=>input.press('Escape');
        const list=f.locator('#prop-list');
        const val=i=>list.locator(':scope > .val').nth(i);
        const idx=i=>list.locator(':scope > .idx').nth(i);
        const reason=i=>list.locator(':scope > .val + .info').nth(i);
        const moveOut=()=>page.mouse.move(1,1);
        const command=()=>input.evaluate(el=>({
            text:el.value,start:el.selectionStart,end:el.selectionEnd,focus:el===document.activeElement,
            hint:document.querySelector('#hint').innerText
        }));
        await exercise({page,f,input,run,esc,list,val,idx,reason,moveOut,command});
        assert.deepEqual(errors,[]);
    }finally{await page.close()}
}

async function tables({f,input,run,esc,list,val,idx,reason,moveOut,command},check) {
    const proof=f.locator('.proof-inspector');
    const tab=i=>f.getByRole('tab').nth(i).click();
    const click=async(i,text)=>{
        const cell=val(i);
        await cell.scrollIntoViewIfNeeded();
        await cell.getByText(text,{exact:true}).first().click();
    };
    const mark=async(label,allowed=null)=>{
        await moveOut();
        const rows=await list.evaluate(l=>[...l.querySelectorAll(':scope > .idx')].map(i=>{
            const v=i.nextElementSibling,info=v.nextElementSibling;
            const style=e=>[getComputedStyle(e).backgroundColor,e.classList.contains('p-unused')];
            const mask=[];
            for(let p=i;p&&(p===i||!p.classList.contains('idx'));p=p.nextElementSibling)
                mask.push(Number(p.classList.contains('p-match-failed')));
            return [i.innerText,info.innerText,style(i),style(v),style(info),mask.join('')];
        }));
        check(label,{command:await command(),rows});
        for(const [i,row] of rows.entries()){
            const masked=allowed&&!allowed.includes(i);
            assert.equal(row.at(-1),masked?'11111111':'00000000',label+' p'+i);
        }
    };
    const links=async label=>check(label,await list.evaluate(l=>
        [...l.querySelectorAll('[data-proof-link],.p-highlighted-before,.p-highlighted-after')].map(e=>
            [e.dataset.proofRow,e.dataset.proofLink,e.className,getComputedStyle(e).backgroundColor])));
    const panel=async label=>check(label,await proof.innerText());
    for(const n of [6,137]){
        const label=n+' rows / ';
        const end=n-2,mid=Math.floor(n/2);
        const formulas=Array.from({length:n},(_,i)=>'u'+i);
        formulas[0]='A>B';formulas[1]='A';formulas[mid]='A';
        formulas[end]='C>D';formulas[end+1]='C';
        await run('hyp '+formulas.join(' ')+' $');
        assert.equal(await list.getAttribute('total'),String(n));
        await run('d mp');
        await mark(label+'start',[0,end]);
        await click(0,'→');
        await mark(label+'choose first',[1,mid]);
        await input.fill('p');
        check(label+'suggestions',await f.locator('#autocomplete-list').innerText());
        await input.fill('');
        await esc();
        await mark(label+'undo first',[0,end]);
        await f.locator('#classic-cancel').click();
        await mark(label+'cancel rule');
        await esc();
        await mark(label+'exit');

        await run('d .t');
        await click(0,'B');
        await mark(label+'no matches',[]);
        await esc();await esc();await esc();
        await run('d mp');
        await click(end,'D');
        await mark(label+'choose last',[end+1]);
        await click(1,'A');
        await mark(label+'reject');
        assert.match((await command()).hint,/匹配失败/);
        await click(end+1,'C');
        check(label+'copy after failure',await command());
        await esc();
        await run('d mp');
        await click(0,'A');
        await click(mid,'A');
        await mark(label+'retry');
        await val(n).scrollIntoViewIfNeeded();
        await val(n).getByText('B',{exact:true}).waitFor();
        await reason(n).locator('.rule-cond').last().hover();
        await links(label+'hover reason');
        await val(mid).hover();
        await links(label+'hover premise');
        await idx(n).click();
        await panel(label+'proof');
        await proof.getByRole('button',{name:'p'+mid,exact:true}).click();
        await panel(label+'premise');
        await proof.locator('h3').press('Escape');
        await panel(label+'proof back');
        await moveOut();
        await proof.getByRole('button',{name:'返回证明表'}).press('Enter');
        check(label+'restored row',await list.locator(':focus').allInnerTexts());
        await links(label+'return focus');
        await reason(n).click();
        check(label+'copy command',await command());
        await esc();
        await run('pop');
        await mark(label+'delete');
        await val(mid).hover();
        await links(label+'hover after delete');
        await run('d mp');
        await click(end,'→');
        await f.getByRole('button',{name:'新建推理表'}).click();
        await run('hyp L L>T $');
        await run('d mp');
        await mark(label+'other sheet',[1]);
        await tab(0);
        await mark(label+'resume');
        await f.getByRole('tab').last().click();
        await mark(label+'resume other');
        await tab(0);
        await run('d mp');
        await click(end,'C');
        await click(end+1,'C');
        await val(n).scrollIntoViewIfNeeded();
        await val(n).getByText('D',{exact:true}).waitFor();
        await mark(label+'reused index');
        await run('d .& 1 '+n);
        await idx(n+1).press('Enter');
        await panel(label+'macro');
        await proof.getByRole('button',{name:'展开本次宏调用'}).click();
        await panel(label+'expanded');
        await proof.locator('.inspection-steps button').last().click();
        await panel(label+'inner step');
        await proof.getByRole('button',{name:'返回证明表'}).click();
        await run('entr p'+(n+1));
        await mark(label+'entr');
        await val(-1).scrollIntoViewIfNeeded();
        await val(-1).getByText('∧',{exact:true}).first().waitFor();
        check(label+'expanded conclusion',await val(-1).innerText());
        await idx(-1).click();
        await panel(label+'expanded proof');
        await proof.getByRole('button',{name:'返回证明表'}).click();
        await esc();await esc();
        await mark(label+'leave entr');
        await run('clear');
        await mark(label+'clear');
    }

    // Cross the deferred-rendering boundary in both directions. One row is
    // referenced twice in a single step, then again by a different step.
    const seeds=Array(119).fill('F');
    seeds[0]='A>B'; seeds[1]='A'; seeds[64]='Vx:(x=y)';
    await run('hyp '+seeds.join(' ')+' $');
    await run('d mp 0 1');
    await mark('120 rows');
    await run('d .& 119 119 d .& 119 120');
    await mark('append two uses');
    await val(119).hover();
    await links('both uses');
    await idx(119).click();
    await panel('distinct uses');
    await proof.getByRole('button',{name:'返回证明表'}).click();
    await run('pop');
    await mark('keep one use');
    await val(119).hover();
    await links('one use');
    await run('pop');
    await mark('last use gone');
    await val(119).hover();
    await links('zero uses');
    await click(64,'=');
    check('copy after deferred render',await command());
    await esc();
    await run('pop');
    await mark('back to 119');
    await run('clear');
}

// Compare the characters a reader sees, including their positions in the formula.
// Two identically named binders can produce exactly the same list of highlighted
// strings even when the wrong instance lights up. Don't rely on ast-* attributes.
function appearance(el){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const out=[];
    for(let n=walker.nextNode();n;n=walker.nextNode()){
        const p=n.parentElement;
        if(!p.getClientRects().length)continue;
        const s=getComputedStyle(p);
        const style=[s.color,s.backgroundColor,s.fontWeight,s.fontStyle,s.fontSize,
            s.textDecorationLine,p.closest('sup,sub')?.tagName||'',!!p.closest('.highlighted')].join('/');
        if(out.at(-1)?.[1]===style)out.at(-1)[0]+=n.data;
        else out.push([n.data,style]);
    }
    return out;
}

// The iframe is flush with the viewport. Thin subscript punctuation can share
// its centre pixel with the next glyph. Require a real pointer hit on the token.
function hitPoint(token){
    const r=token.getBoundingClientRect();
    const hit=(x,y)=>token.contains(document.elementFromPoint(x,y));
    const cx=Math.floor(r.left+r.width/2),cy=Math.floor(r.top+r.height/2);
    if(hit(cx,cy))return [cx,cy];
    for(let x=Math.ceil(r.left);x<r.right;x++)
        for(let y=Math.ceil(r.top);y<r.bottom;y++)
            if(hit(x,y))return [x,y];
}

async function formulas({page,f,input,run,esc,list,val,reason,moveOut,command},check){
    const expr=[
        'Vx:((x=y)&(Ex:((x=x)&(E!z:z=x))))',
        '(x=y)&(Vx:(x=y))',
        '{x@N|x=y}={y+x|x@N}',
        '(x,y)@{N,Z,Q,R,omega}',
        '#nf($A,$x,$z)',
        'V$x:$x=$y',
        '(Vx:x=x)&(Vx:x=x)',
        '(A<>~B)|(C>D)',
        'V#nf($x,$y):($x=$y)',
        '((x<=y)&(z>=w))>(x/y@W)',
        '(xUy)=(xIy)',
        '(xXy)=(x*y)'
    ];
    await run('hyp '+expr.join(' ')+' $');
    assert.equal(await list.getAttribute('total'),String(expr.length));
    await moveOut();
    check('typeset',await list.evaluate(appearance));
    // Move directly between tokens before leaving the formula. Check both
    // selection endpoints as well as the text after each real pointer click.
    const probe=async(label,cell,targets,area=cell)=>{
        await cell.scrollIntoViewIfNeeded();
        const copied=[];
        for(const target of targets){
            const [text,i=0]=Array.isArray(target)?target:[target];
            const token=cell.getByText(text,{exact:true}).nth(i);
            const key=label+' '+text+' #'+i;
            const point=await token.evaluate(hitPoint);
            assert(point,key+' is not reachable');
            await page.mouse.move(...point);
            const hovered=await area.evaluate(appearance);
            check(key+' hover',hovered);
            assert(hovered.some(([,style])=>style.endsWith('/true')),key+' missing highlight');
            await page.mouse.click(...point);
            const result=await command();
            check(key+' click',result);
            assert(result.end>result.start,key+' no selection');
            copied.push(result.text.slice(result.start,result.end));
        }
        await moveOut();
        check(label+' leave',await area.evaluate(appearance));
        return copied;
    };
    await probe('shadow',val(0),['x',['x',1],['x',2],['x',3],['x',5],'y','z',['z',1],
        '(∀','(∃','(∃!',':',[':',2],'=', '∧',[')',-1]],list);
    await probe('free',val(1),['x',['x',1],['x',2],'∧'],list);
    await probe('set',val(2),['{','x',['x',1],'∈','|',['x',2],['x',3],['|',1],'+',['}',1]]);
    await probe('tuple',val(3),['(','∈','{','ℕ','ℤ','ℚ','ℝ','ω',',']);
    await probe('nonfree',val(4),['#nf','$A','$x',',','$z']);
    await probe('placeholder',val(5),['$x',['$x',1],'$y','(∀']);
    await probe('twins',val(6),['x',['x',1],['x',3],['x',5]],list);
    await probe('logic',val(7),['↔','¬','∨','→']);
    await esc();
    await probe('nf binder',val(8),['$x','$y',['$x',1],['$y',1],['$y',2],'(∀']);
    await probe('order',val(9),['≤','≥','÷']);
    await probe('sets',val(10),['∪','∩']);
    assert.deepEqual(await probe('same glyph',val(11),['×',['×',1]]),['(x X y)','(x * y)']);
    await probe('goal',f.locator('#copygateD'),['a','→']);
    await esc();
    const row=val(7),box=await row.boundingBox();
    await row.click({position:{x:Math.floor(box.width)-8,y:10}});
    check('copy from blank cell area',await command());
    await esc();
    await reason(2).click();
    check('copy hypothesis',await command());
    await esc();
    await run('d a1');
    await input.fill('P>Q');
    await input.press('Shift+ArrowLeft');
    await val(7).getByText('↔',{exact:true}).click();
    check('replace selection',await command());
    await input.press('Enter');
    await probe('in prompt',f.locator('#hint'),['↔','$0']);
    await val(7).getByText('¬',{exact:true}).click();
    check('replace argument',await command());
    await input.press('Enter');
    check('deduced formula',await val(expr.length).innerText());

    await f.locator('[data-shelf=system]').click();
    const sys=i=>f.locator('#sysfn-list .val').nth(i);
    await run('copy');
    await probe('vnf',sys(13),['#vnf','∀','$x',['$x',1]]);
    await probe('rp',sys(19),['#rp','$1','$2','↘','$3',',','0',['#rp',1],['$2',1]]);
    await probe('nested rp',sys(22),['#nf','$1','$2',['$2',1],'$3']);
    await esc();
    await f.locator('#simpl-sysfn').check();
    await f.locator('#italic-item').check();
    await moveOut();
    check('italic and abbreviated',await list.evaluate(appearance));
    await probe('abbreviated nf',val(4),['$A','$x',',']);
    await probe('abbreviated rp',sys(19),['$2','↘','$3','0']);
    await esc();
    await f.locator('[data-shelf=meta]').click();
    await run('copy');
    await probe('meta',f.locator('#meta-list .val').first(),['##axiom','$$0','M','(∀','$#0']);
    await probe('match',f.locator('#meta-list .val').filter({hasText:'##matchrp'}),['##matchrp','↘',['$$0',1],'$$3']);
    await esc();
}

const expected=new Map(),checked=new Set(),different=[];
try{
    for(const baseline of [true,false]){
        const mode=baseline?'HEAD':'current';
        const check=(label,actual)=>{
            if(baseline){
                assert(!expected.has(label),label);
                expected.set(label,actual);
            }else{
                checked.add(label);
                try{assert.deepEqual(actual,expected.get(label))}
                catch(err){different.push(label);console.error(label,err.message.slice(0,800))}
            }
        };
        await workbench(baseline,async ui=>{
            await tables(ui,check);
            console.log(mode,'proof tables complete');
            await formulas(ui,check);
            console.log(mode,'formulas complete');
        });
    }
    assert.deepEqual(checked,new Set(expected.keys()));
    assert.deepEqual(different,[]);
    console.log('PASS:',expected.size,'rendering parity checks');
} finally {await browser.close()}

// node tools/optional/check-board.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const source = fileURLToPath(new URL('../../guided/optional/red-blue-board.mjs',import.meta.url));
const browser = await chromium.launch();
try {
    const page = await browser.newPage({viewport:{width:920,height:950},hasTouch:true});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://board.test/**',route=>route.request().url().endsWith('board.mjs')
        ? route.fulfill({path:source,contentType:'text/javascript'})
        : route.fulfill({body:'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><body></body></html>',contentType:'text/html'}));
    await page.goto('http://board.test/');
    const count = await page.evaluate(async()=>{
        const {redBlueBoard} = await import('/board.mjs');
        const demo=redBlueBoard(), lower=redBlueBoard('lower'), upper=redBlueBoard('upper'), gain=redBlueBoard('gain');
        document.body.append(demo,lower,upper,gain);
        const selected=(board,key)=>board.shadowRoot.querySelector('[data-'+key+'][aria-pressed=true]').dataset[key];
        for(const [board,mode] of [[demo,'plain'],[lower,'forward'],[upper,'back'],[gain,'gain']]){
            if(selected(board,'mode')!==mode || selected(board,'index')!=='3' ||
               selected(board,'start')!==(mode==='plain'?'b':'r'))throw Error('initial position '+mode);
        }
        const untouched=lower.shadowRoot.innerHTML;
        const cases=[
            [demo,'plain',['S','T'],[]],
            [demo,'forward',['S','T','B'],['B']],
            [demo,'back',['B','S','T'],['S','T']],
            [gain,'gain',['T','Snext','Tnext'],['Tnext']],
            [gain,'gainBack',['Tnext','T','Snext'],['T','Snext']]
        ];
        let count=0;
        for(const [board,mode,order,negative] of cases){
            const root=board.shadowRoot;
            const hit=s=>root.querySelector(s).click();
            const all=s=>[...root.querySelectorAll(s)];
            const options=all('[data-mode]').map(b=>b.dataset.mode);
            if(options.join()!==(board===gain?'gain,gainBack':'plain,forward,back'))throw Error(options.join());
            hit('[data-mode='+mode+']');
            for(const width of [212,295,435,436,669,670,880]){
                board.style.width=width+'px';
                for(let n=0;n<=5;n++){
                    hit('[data-index="'+n+'"]');
                    for(const side of ['b','r']){
                        hit('[data-start='+side+']');
                        const check=(ok,detail)=>{if(!ok)throw Error([mode,width,n,side,detail].join(' '))};
                        check(selected(board,'mode')===mode && selected(board,'start')===side,'selection');
                        check(all('[data-tree]').map(t=>t.dataset.tree).join()===order.join(),'tree order');
                        const expected=[];
                        for(const slot of order){
                            const tree=root.querySelector('[data-tree='+slot+']');
                            const flipped=negative.includes(slot);
                            const index=slot==='Tnext'||slot==='Snext'?n+1:n;
                            const label=(flipped?'−':'')+slot[0]+(slot==='B'?'':'₀₁₂₃₄₅₆'[index]);
                            const suffix=index===0 ? slot==='T'?' = 0':slot==='S'?' = '+(flipped?'−':'')+'B':'':'';
                            check(tree.querySelector('.formula').textContent===label+suffix,slot+' caption');
                            // Independently reconstruct the physical cuts and their original colours.
                            const blue=[],red=[];
                            if(slot[0]==='S'){
                                blue.push('root');
                                for(let j=1;j<=index;j++)red.push(j);
                            }else if(slot==='B')blue.push('root');
                            else if(index){
                                blue.push('root');
                                red.push('mid');
                                for(let j=1;j<index;j++)blue.push(j);
                            }
                            const moves=(side==='b')!==flipped?blue:red;
                            expected.push(...moves.map(id=>slot+'-'+id));
                            check(tree.querySelectorAll('svg circle').length===blue.length+red.length,slot+' edges');
                            for(const tip of tree.querySelectorAll('svg circle')){
                                const x=Number(tip.getAttribute('cx'));
                                check(x>=13&&x<=267,'clipped leaf');
                            }
                        }
                        for(const sel of ['button[data-cut]','svg [data-cut]']){
                            const actual=all(sel).map(e=>e.dataset.cut);
                            check(actual.sort().join()===expected.sort().join(),sel+' moves');
                        }
                        for(const el of all('section,.tree,.row,.moves,.caption')){
                            check(el.scrollWidth<=el.clientWidth+1,'overflow '+el.className);
                        }
                        count++;
                    }
                }
            }
        }
        if(lower.shadowRoot.innerHTML!==untouched)throw Error('second board changed');
        return count;
    });
    assert.equal(count,420);

    const board=page.locator('.red-blue-board').last();
    await page.setViewportSize({width:320,height:830});
    await board.evaluate(b=>b.style.width='100%');
    const press=selector=>board.locator(selector).tap();
    const cut=id=>press('button[data-cut="'+id+'"]');
    const caption=id=>board.locator('[data-tree='+id+'] .formula').textContent();
    const note=()=>board.locator('.result').textContent();
    // At n=0 both surviving trees have the same shape. At n=5 the two T
    // components can reach the same index without becoming the same slot.
    for(const [mode,first,last] of [['gain','Tnext','Snext'],['gainBack','Snext','Tnext']]){
        await press('[data-mode='+mode+']');
        await press('[data-index="0"]');
        assert.match(await caption('T'),/T₀ = 0/);
        await cut(first+'-root');
        assert.match(await caption(first),/ → 0$/);
        assert.doesNotMatch(await caption(last),/ → 0$/);
        await cut(last+'-root');
        assert.match(await note(),/蓝方获胜/);
        await press('[data-undo]');
        assert.equal(await board.locator('[data-current]').textContent(),'轮到蓝方');
        await press('[data-reset]');
        assert.equal(await board.locator('[data-undo]').isDisabled(),true);
        assert.equal(await board.locator('[data-current]').textContent(),'轮到红方');
    }
    await press('[data-mode=gain]');
    await press('[data-index="5"]');
    await cut('Tnext-5');
    assert.equal(await caption('Tnext'),'−T₆ → −T₅');
    assert.equal(await caption('T'),'T₅');
    await cut('Tnext-mid');
    assert.equal(await caption('Tnext'),'−T₆ → −B');
    assert.match(await note(),/另有 4 条边/);
    await press('[data-undo]');
    assert.equal(await caption('Tnext'),'−T₆ → −T₅');
    await press('[data-mode=gainBack]');
    assert.equal(await caption('Tnext'),'T₆');
    assert.equal(await board.locator('[data-undo]').isDisabled(),true);
    await cut('Tnext-mid');
    await cut('Snext-6');
    assert.equal(await caption('Snext'),'−S₆ → −S₅');
    assert.equal(await caption('Tnext'),'T₆ → B');
    assert.equal(await caption('T'),'−T₅');
    assert.deepEqual(errors,[]);
    console.log(count,'red-blue positions and layouts, both gain directions, touch, undo and reset OK');
} finally {
    await browser.close();
}

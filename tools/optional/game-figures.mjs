import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const guided=new URL('../../guided/',import.meta.url);
const states={symmetryMapping:4,symmetryEquation:3,symmetryKernel:3,symmetryCosets:3,symmetryProducts:2,gameDoors:2,gameRelay:3,gameCut:2,gameShift:3,gameLeaves:3,gameChain:3};
// Check the picture independently using Cartesian transforms, with y pointing down.
async function checkSymmetry(page){
    const pairs=await page.evaluate(async()=>{
        const {figure}=await import('/app/figures.mjs');
        const card=figure('symmetryOrder');
        document.body.replaceChildren(card);
        const [a,b]=card.querySelectorAll('select');
        const caption=card.querySelector('figcaption'),button=card.querySelector('button');
        const pose=()=>[...card.querySelectorAll('svg g[transform]')].map(tile=>tile.textContent.trim());
        const initial=pose();
        button.click();
        if(!caption.textContent.includes('可交换')||pose()[2]!==pose()[4])throw Error('rotation pair');
        button.click();
        if(pose().join()!==initial.join()||initial[2]===initial[4])throw Error('reflection pair');
        const result=[];
        for(const p of a.options)for(const q of b.options){
            a.selectedIndex=p.index;
            b.selectedIndex=q.index;
            b.dispatchEvent(new Event('change'));
            if(card.scrollWidth>card.clientWidth+1)throw Error('symmetry diagram overflow');
            result.push({i:p.index,j:q.index,tiles:pose(),note:caption.textContent});
        }
        return result;
    });
    assert.equal(pairs.length,64);
    const transforms=[(x,y)=>[x,y],(x,y)=>[-y,x],(x,y)=>[-x,-y],(x,y)=>[y,-x],
        (x,y)=>[-x,y],(x,y)=>[x,-y],(x,y)=>[y,x],(x,y)=>[-y,-x]];
    const points=[[-1,-1],[1,-1],[1,1],[-1,1]];
    function apply(...moves){
        const letters=[];
        points.forEach((p,k)=>{
            const [u,v]=moves.reduce((point,move)=>transforms[move](...point),p);
            letters[points.findIndex(([x,y])=>x===u&&y===v)]='ABCD'[k];
        });
        return letters.join('');
    }
    for(const {i,j,tiles,note} of pairs){
        const top=apply(i,j),bottom=apply(j,i);
        assert.deepEqual(tiles,['ABCD',apply(i),top,apply(j),bottom]);
        assert.equal(note.includes('不可交换'),top!==bottom);
    }
    // The two diagrams use the same names for the eight transformations.
    const {names,observations}=await page.evaluate(async()=>{
        const names=[...document.querySelector('select').options].map(o=>o.text);
        const {figure}=await import('/app/figures.mjs');
        const card=figure('symmetryMarkers');
        document.body.replaceChildren(card);
        const [target,corner]=card.querySelectorAll('select');
        const svg=card.querySelector('svg'),observations=[];
        for(const destination of target.options){
            target.selectedIndex=destination.index;
            target.dispatchEvent(new Event('change'));
            const tiles=()=>[...svg.querySelectorAll('g[transform]')];
            if(tiles().slice(1).some(g=>g.textContent.trim().indexOf('A')!==destination.index))
                throw Error('Changing the destination should update both squares');
            for(const letter of corner.options){
                corner.selectedIndex=letter.index;
                corner.dispatchEvent(new Event('change'));
                const {x,y,width,height}=svg.getBBox();
                if(card.scrollWidth>card.clientWidth+1||x<0||y<0||x+width>380||y+height>174)
                    throw Error('Corner diagram cropped');
                observations.push({i:destination.index,letter:letter.value,
                    tiles:tiles().map(g=>g.textContent.trim()),
                    marked:tiles().map(g=>g.querySelector('rect:not(:first-child) + text')?.textContent),
                    labels:[...svg.querySelectorAll(':scope > text')].map(t=>t.textContent),
                    description:svg.getAttribute('aria-label'),note:card.querySelector('figcaption').textContent});
            }
        }
        return {names,observations};
    });
    assert.equal(observations.length,12);
    assert.deepEqual([...new Set(observations.map(o=>o.letter))],['B','C','D']);
    for(const {i,letter,tiles,marked,labels,description,note} of observations){
        const matches=transforms.map((_,k)=>k).filter(k=>apply(k)[i]==='A');
        const [top,bottom]=matches.map(k=>apply(k));
        assert.deepEqual(tiles,['ABCD',top,bottom]);
        assert.deepEqual(marked,[letter,letter,letter]);
        assert.deepEqual(labels,matches.map(k=>names[k]));
        assert(description.includes(top)&&description.includes(bottom)&&description.includes(letter+' 带方框'));
        assert.equal(note.includes('不能确定'),top.indexOf(letter)!==bottom.indexOf(letter));
    }
}
const browser=await chromium.launch();
try {
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://figures.test/**',route=>{
        const path=new URL(route.request().url()).pathname.slice(1);
        if(!path)return route.fulfill({contentType:'text/html;charset=utf-8',body:
            '<!doctype html><html lang="zh-CN"><link rel="stylesheet" href="styles/book.css">'+
            '<link rel="stylesheet" href="styles/optional.css"><link rel="stylesheet" href="styles/theme.css"><body></body></html>'});
        if(!['app/figures.mjs','optional/symmetry-board.mjs','styles/book.css','styles/optional.css','styles/theme.css'].includes(path))return route.abort();
        const mime=path.endsWith('.css')?'text/css':'text/javascript';
        return route.fulfill({path:fileURLToPath(new URL(path,guided)),contentType:mime+';charset=utf-8'});
    });
    await page.goto('http://figures.test/');
    for(const [width,theme] of [[320,'light'],[640,'dark']]){
        await page.setViewportSize({width,height:640});
        await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
        await checkSymmetry(page);
        const snapshots=await page.evaluate(async states=>{
            const {figure}=await import('/app/figures.mjs');
            const out={};
            for(const [key,count] of Object.entries(states)){
                const card=figure(key);
                if(!card)throw Error('Missing '+key);
                document.body.replaceChildren(card);
                const svg=card.querySelector('svg'),button=card.querySelector('button');
                const caption=card.querySelector('figcaption');
                const frames=out[key]=[];
                for(let i=0;i<=count;i++){
                    const state=svg.getAttribute('aria-label');
                    const {x,y,width,height}=svg.getBBox();
                    if(!state||!caption.textContent||card.textContent.includes('undefined')||
                        card.scrollWidth>card.clientWidth+1||x<0||y<0||x+width>380||y+height>119)
                        throw Error(key+' / '+state+' cropped or missing content');
                    const texts=[...svg.querySelectorAll('text')];
                    for(const [index,text] of texts.entries()){
                        const a=text.getBBox();
                        for(const other of texts.slice(0,index)){
                            const b=other.getBBox();
                            if(a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height)
                                throw Error(key+' / '+state+' labels overlap: '+text.textContent+' and '+other.textContent);
                        }
                    }
                    const branches=[...svg.querySelectorAll('line[stroke-width="5"]')];
                    frames.push({state,note:caption.textContent,next:button.textContent,
                        marked:[...svg.querySelectorAll('circle[r="7"]')].map(c=>c.cx.baseVal.value),
                        arrows:svg.querySelectorAll('path').length,text:texts.map(t=>t.textContent),branches:branches.map(edge=>
                            edge.getAttribute('stroke').includes('--blue')?'B':'R').join('')});
                    button.click();
                }
            }
            return out;
        },states);
        for(const [key,frames] of Object.entries(snapshots)){
            assert.deepEqual(frames.pop(),frames[0],key+' cycle');
            for(const field of ['state','note'])assert.equal(new Set(frames.map(f=>f[field])).size,states[key],key);
            frames.forEach((frame,i)=>assert.equal(frame.next,frames[(i+1)%frames.length].state+' ›',key));
        }
        assert.deepEqual(snapshots.symmetryMapping.map(f=>f.arrows),[2,1,3,2]);
        assert.deepEqual(snapshots.symmetryProducts.map(f=>f.text),[
            ['zf','0','f','0','z','1','zg','0','g','0','z','1'],
            ['fz','0','z','1','f','1','gz','0','z','1','g','2']
        ]);
        assert.deepEqual(snapshots.symmetryEquation.map(f=>[f.text[5],f.text.at(-1)]),[['4','4'],['0','2'],['8','6']]);
        assert.deepEqual(snapshots.symmetryKernel.map(f=>f.text.slice(-2)),[['8','0'],['9','1'],['12','0']]);
        const representatives=snapshots.symmetryCosets.map(f=>f.marked.slice(0,4));
        assert.equal(new Set(representatives.flat()).size,12);
        for(const [i,f] of snapshots.symmetryCosets.entries()){
            assert.deepEqual(f.marked.slice(4),representatives[i]);
            assert.deepEqual(f.text.slice(0,2),[i+' + H',(i+3)+' + H']);
        }
        // Each comparison starts afresh. Only the two boards on the table appear.
        const relay=snapshots.gameRelay;
        assert.deepEqual(relay.map(f=>f.text.filter(t=>/^[XYZ]$/.test(t))),[['X','Y'],['Y','Z'],['X','Z']]);
        assert.deepEqual(relay.map(f=>f.text.filter(t=>t==='门').length),[3,5,4]);
        assert(relay.every(f=>!/(纸上|试走|交给|交回)/.test(f.note)));
        assert.deepEqual(snapshots.gameShift.map(f=>f.branches),['BR','RB','BR']);
        assert.deepEqual(snapshots.gameLeaves.map(f=>f.branches),['BRBRRBRR','BRBRBRR','BRBRR']);
    }
    assert.deepEqual(errors,[]);
    console.log('6 game figures, 3 equation trials, 3 homomorphism examples, 2 products, 3 cosets, 64 pairs of square symmetries and 12 corner observations in both themes OK');
}finally{await browser.close()}

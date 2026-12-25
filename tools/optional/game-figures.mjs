import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const guided=new URL('../../guided/',import.meta.url);
const states={gameDoors:2,gameRelay:3,gameCut:2,gameShift:3,gameLeaves:3,gameChain:3};
const browser=await chromium.launch();
try {
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://figures.test/**',route=>{
        const path=new URL(route.request().url()).pathname.slice(1);
        if(!path)return route.fulfill({contentType:'text/html;charset=utf-8',body:
            '<!doctype html><html lang="zh-CN"><link rel="stylesheet" href="styles/book.css">'+
            '<link rel="stylesheet" href="styles/theme.css"><body></body></html>'});
        if(!['app/figures.mjs','styles/book.css','styles/theme.css'].includes(path))return route.abort();
        const mime=path.endsWith('.css')?'text/css':'text/javascript';
        return route.fulfill({path:fileURLToPath(new URL(path,guided)),contentType:mime+';charset=utf-8'});
    });
    await page.goto('http://figures.test/');
    for(const [width,theme] of [[320,'light'],[640,'dark']]){
        await page.setViewportSize({width,height:640});
        const snapshots=await page.evaluate(async({theme,states})=>{
            const {figure}=await import('/app/figures.mjs');
            document.documentElement.dataset.theme=theme;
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
                        text:texts.map(t=>t.textContent),branches:branches.map(edge=>
                            edge.getAttribute('stroke').includes('--blue')?'B':'R').join('')});
                    button.click();
                }
            }
            return out;
        },{theme,states});
        for(const [key,frames] of Object.entries(snapshots)){
            assert.deepEqual(frames.pop(),frames[0],key+' cycle');
            for(const field of ['state','note'])assert.equal(new Set(frames.map(f=>f[field])).size,states[key],key);
            frames.forEach((frame,i)=>assert.equal(frame.next,frames[(i+1)%frames.length].state+' ›',key));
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
    console.log('6 game figures, 16 states, both themes, labels, branch colours and board positions OK');
}finally{await browser.close()}

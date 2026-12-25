/* Replay each chapter key through a fresh workbench and its actual submission check. */
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../guided');
async function run() {
    const server = http.createServer(async (req, res) => {
        const pathname = new URL(req.url, 'http://localhost').pathname;
        if (pathname === '/') {
            res.setHeader('content-type', 'text/html');
            return res.end('<!doctype html><iframe src="/workbench.html"></iframe>');
        }
        const file = path.resolve(root, '.' + pathname);
        if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
        try {
            const data = await fs.readFile(file);
            const mime = { '.js':'text/javascript', '.mjs':'text/javascript', '.json':'application/json',
                '.html':'text/html', '.css':'text/css' };
            res.setHeader('content-type', (mime[path.extname(file)] || 'text/plain')+'; charset=utf-8');
            res.end(data);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    let browser;
    try {
        browser = await chromium.launch({ headless:true });
        const page = await browser.newPage();
        await page.addInitScript(() => {
            window.addEventListener('message', event => {
                if (event.data?.action === 'ready') window.workbenchReady = true;
            });
        });
        const items = JSON.parse(await fs.readFile(path.join(root,'data/catalog.json'),'utf8'));
        const proofs = JSON.parse(await fs.readFile(path.join(root,'data/tt-proofs.json'),'utf8'));
        const {sections,lessonFor} = await import('../../guided/content/types/tt.mjs');
        const {toolsFor} = await import('../fixtures/proof-fixture-tools.mjs');
        const {requiredProofTools} = await import('../../guided/course/proof-unlocks.mjs');
        const {tollsFor} = await import('../../guided/course/economy.mjs');
        // These keys use multi-line proofs with intermediate definitions.
        // Replay the same rows that are published in the chapter guide.
        for(const [line,file] of [[1145,'type-early'],[1453,'type-late']]){
            const chapter = JSON.parse(await fs.readFile(path.join(root,'solutions/types',file+'.json'),'utf8'));
            const proof = chapter[line];
            assert.deepEqual(proof.requires,[],'key proof needs earlier notes '+line);
            proofs[line] = proof.sections.flatMap(s=>s.commands);
            assert.ok(proofs[line].length,'empty proof '+line);
        }
        assert.equal(sections.every(s=>Object.hasOwn(proofs,s.gate)),true,'missing key proof');
        assert.equal(items.filter(q=>q.kind==='t:=').every(q=>Object.hasOwn(proofs,q.sourceLine)),true,'missing definition proof');
        for(const s of sections){
            const q=items.find(q=>q.sourceLine===s.gate);
            assert.equal(lessonFor(q).section,s.id,'key proof in another section');
        }
        const failures = [];
        for (const [line, proof] of Object.entries(proofs)) {
            if (process.argv.length>2 && !process.argv.slice(2).includes(line)) continue;
            const q = items.find(item => item.sourceLine === Number(line));
            try {
                await page.goto('http://127.0.0.1:'+server.address().port);
                await page.waitForFunction(() => window.workbenchReady);
                const rpc = (action, data) => page.evaluate(({action,data}) => new Promise((resolve,reject) => {
                    const id=crypto.randomUUID();
                    const receive=event=>{
                        if(event.data?.requestId !== id)return;
                        window.removeEventListener('message',receive);
                        if(event.data.ok)resolve(event.data.value);
                        else reject(Error(event.data.error));
                    };
                    window.addEventListener('message',receive);
                    document.querySelector('iframe').contentWindow.postMessage({action,...data,source:'guided-book',requestId:id},location.origin);
                }),{action,data});
                const setup=await rpc('snapshot',{});
                const prerequisites=[...toolsFor(q),...requiredProofTools(q),...tollsFor(q).map(gate=>gate.id)];
                setup.current.global[0]=[...new Set([...setup.current.global[0],...prerequisites])];
                await rpc('restore',{state:setup});
                await rpc('select',{id:q.id});
                assert.equal(await rpc('check',{id:q.id}),false,'fresh empty workspace accepted target');
                const frame = page.frames()[1];
                const rows = Array.isArray(proof) ? proof : [q.kind==='t:=' ? proof : '('+proof+') : ('+q.target+')'];
                const enter=async text=>{
                    await frame.locator('#add-btn').evaluate(b=>b.click());
                    const row=frame.locator('#inhabit-list :is(.type-source,input)').last();
                    await row.fill(text);
                    await row.press('Enter');
                    await frame.waitForFunction(()=>!document.querySelector('#inhabit-list .pending'));
                    assert(await row.evaluate(e=>!!e.verifiedAst),await row.evaluate(e=>e.parentElement.textContent.slice(-450)));
                    return row;
                };
                if(Number(line)===1044) await enter(proofs['1042']);
                let input;
                for(const row of rows)input=await enter(row);
                const accepted = await rpc('check',{id:q.id});
                const msg = await input.evaluate(e=>e.parentElement.textContent);
                assert.equal(accepted, true, msg?.slice(-450));
                console.log('PASS '+line);
            } catch(error) { failures.push(line); console.log('FAIL '+line+' '+error.message.split('\n')[0]); }
        }
        assert.equal(failures.length,0,'Failed proof lines '+failures.join(', '));
    } finally {
        await browser?.close();
        await new Promise(done=>server.close(done));
    }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

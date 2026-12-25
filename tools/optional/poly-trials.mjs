// Replay the two paid-command prerequisites in the actual survival editor.
// The last exercise must remain solvable without either poly or another kit.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {trials} from '../../guided/optional/trials.mjs';
import {electiveById} from '../../guided/optional/model.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const root = new URL('../../guided/', import.meta.url);
const source = await readFile(new URL('workbench.html',root),'utf8');
const body = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const browser = await chromium.launch();
try {
    for (const [id,solution] of Object.entries(trials)) {
        const q = electiveById.get(id);
        assert.equal(solution.steps.length,solution.blocks.length);
        assert.equal(q.kind,'p');
        const page = await browser.newPage();
        const issues = [];
        page.on('pageerror',e=>issues.push(String(e)));
        page.on('dialog',d=>{issues.push(d.message());return d.dismiss();});
        await page.route('**/*',route=>{
            const path = new URL(route.request().url()).pathname.slice(1);
            if (!path) return route.fulfill({body,contentType:'text/html;charset=utf-8'});
            if (!/^[\w./-]+\.m?js$/.test(path) || path.includes('..')) return route.abort();
            return route.fulfill({path:fileURLToPath(new URL(path,root)),contentType:'text/javascript;charset=utf-8'});
        });
        await page.goto('http://localhost/');
        const result = await page.evaluate(async ({q,solution})=>{
            const {createClassicGUI} = await import('/engine/classic-editor.js');
            const {ClassicSheets} = await import('/engine/classic-sheets.js');
            const {Unlocks} = await import('/engine/unlocks.js');
            const {addKit} = await import('/engine/algebra/library.js');
            const gui = createClassicGUI(false);
            const sheets = new ClassicSheets(gui,null,()=>{});
            const gate = Object.assign(new Unlocks(),{fsGui:gui,rewards:[]});
            for (const id of solution.tools) {
                gate.rewards.push(id);
                gate.grant(id);
            }
            const domain = q.requires[0].at(-1);
            await addKit(gui,null,domain);
            if (sheets.check(q)) throw Error('The kit solved the trial directly');
            const times = [];
            for (const [i,commands] of solution.blocks.entries()) {
                if (sheets.check(q)) throw Error('Trial passed before its final proof');
                const start = performance.now();
                sheets.add();
                gui.actionInput.value = commands.join('\n');
                gui.cmd.actionInputKeydown({key:'Enter',preventDefault(){}});
                if (gui.actionInput.value.trim() || gui.cmd.cmdBuffer.includes('## error'))
                    throw Error('Block '+i+' '+gui.hintText.textContent.slice(0,200)+' '+gui.actionInput.value.slice(0,80));
                times.push(Math.round(performance.now()-start));
            }
            if (!sheets.check(q)) throw Error('Expected proof did not pass');
            const bad = domain==='Z' ? q.target.replace('i*i-j*j','i*i+j*j') : q.target.replace('1q-k','1q+k');
            if (sheets.check({...q,id:'bad',target:bad})) throw Error('Incorrect proof passed');
            if (gui.deductions.some(n=>n.startsWith('Poly'))) throw Error('Unexpected poly command');
            return {times,rows:solution.blocks.flat().length};
        },{q,solution});
        assert.deepEqual(issues,[]);
        console.log(id,result);
        await page.close();
    }
} finally {
    await browser.close();
}

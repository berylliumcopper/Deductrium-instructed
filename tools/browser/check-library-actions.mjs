import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {tollFor} from '../../guided/course/economy.mjs';
import {ruleManager} from './check-rule-manager.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const root = new URL('../../guided/', import.meta.url);
const mime = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json'};
const server = createServer(async (req, res) => {
    try {
        const {pathname} = new URL(req.url, 'http://localhost');
        res.setHeader('Content-Type', mime[pathname.match(/\.[^.]+$/)?.[0]] || 'text/html');
        if (pathname === '/') {
            res.end('<!doctype html><meta charset=utf-8><iframe src="/workbench.html" width="1280" height="820"></iframe>');
            return;
        }
        res.end(await readFile(new URL('.'+pathname, root)));
    } catch {
        res.writeHead(404).end();
    }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
    browser = await chromium.launch();
    const page = await browser.newPage({viewport:{width:1320,height:860}});
    let confirmDeletion = true;
    page.on('dialog', dialog => {
        if (dialog.type() === 'prompt') return dialog.accept('规则删除测试夹');
        return confirmDeletion ? dialog.accept() : dialog.dismiss();
    });
    await page.goto('http://127.0.0.1:'+server.address().port);
    const frame = page.frameLocator('iframe');
    await frame.locator('#panel-1.show').waitFor();
    const rpc = (action, params = {}) => page.evaluate(({action, params}) => new Promise((resolve, reject) => {
        const requestId = crypto.randomUUID();
        function receive({data}) {
            if (data?.requestId !== requestId) return;
            window.removeEventListener('message', receive);
            if (data.ok) resolve(data.value);
            else reject(Error(data.error));
        }
        window.addEventListener('message', receive);
        document.querySelector('iframe').contentWindow.postMessage({source:'guided-book', requestId, action, ...params}, location.origin);
    }), {action, params});
    const run = async (...commands) => {
        for (const command of commands) {
            await frame.locator('#action-input').fill(command);
            await frame.locator('#classic-execute').click();
        }
    };
    const identity = variable => [
        'd a1 '+variable+' '+variable+'>'+variable,
        'd a1 '+variable+' '+variable,
        'd a2 '+variable+' '+variable+'>'+variable+' '+variable,
        'd mp 2 0', 'd mp 3 1'
    ];
    const snapshot = async () => (await rpc('snapshot')).current;
    const storedRules = current => JSON.parse(current.fs)[5];
    const status = () => frame.locator('#rule-status').innerText();
    const manager = ruleManager(frame);
    const pick = name => manager.dialog.getByRole('checkbox', {name:'选择 '+name, exact:true}).check();
    const search = frame.locator('#rule-search');
    const deleteRules = manager.toolbar.locator('#delete-rules');
    const tabs = frame.locator('#classic-sheets [role=tab]');
    const catalog = JSON.parse(await readFile(new URL('data/catalog.json', root), 'utf8'));

    // Two independent grants include dQ2R. Removing the first one must
    // not leave the second with only a label until the next save reload.
    const opening = await rpc('snapshot');
    const state = structuredClone(opening);
    const embedding = catalog.find(q=>q.sourceLine===2816);
    const extension = catalog.find(q=>q.sourceLine===2841);
    state.current.global[0].push('macro',embedding.id,extension.id);
    await rpc('restore',{state});
    await rpc('collectProofUnlock',{id:embedding.id});
    await run('d dQ2R');
    const first = JSON.parse((await snapshot()).fs)[6];
    assert.equal(first.length,1);
    await run('pop','del dQ2R');
    assert(!storedRules(await snapshot()).includes('dQ2R'));
    await rpc('collectProofUnlock',{id:extension.id});
    assert.deepEqual(storedRules(await snapshot()).filter(n=>n==='dQ2R'||n==='dQsqrt2'),['dQ2R','dQsqrt2']);
    await run('d dQ2R');
    assert.deepEqual(JSON.parse((await snapshot()).fs)[6],first);
    await rpc('restore',{state:opening});

    await rpc('select', {id:'aa'});
    await run(...identity('a'));
    assert.equal(await rpc('check', {id:'aa'}), true);
    // The opening identity is a demonstration. Earn the first coin on b → b.
    const paidIdentity = catalog.find(q => q.sourceLine === 38);
    await rpc('select', {id:paidIdentity.id});
    await run('clear', ...identity('b'));
    assert.equal(await rpc('check', {id:paidIdentity.id}), true);
    await rpc('purchase', {gateId:tollFor(catalog.find(item => item.id === '.i')).id});
    await run('clear', ...identity('$0'), 'm EraseBase', 'clear', 'd EraseBase $0', 'm EraseLeaf', 'clear');
    assert.deepEqual(storedRules(await snapshot()).filter(name => name.startsWith('Erase')), ['EraseBase', 'EraseLeaf']);
    await run('d EraseLeaf a');
    await frame.getByRole('button', {name:'新建推理表', exact:true}).click();
    assert.equal(await tabs.count(), 2);

    await manager.open();
    await search.fill('Erase');
    await pick('EraseBase');
    await pick('EraseLeaf');
    assert.equal(await frame.locator('#favorite,#pinned').count(),0);
    confirmDeletion = false;
    const [confirmation] = await Promise.all([
        page.waitForEvent('dialog'), frame.locator('#deduct-list').press('Meta+Backspace')
    ]);
    assert.match(confirmation.message(), /2 条推理规则/);
    assert.deepEqual((await snapshot()).favorites, []);
    confirmDeletion = true;
    await deleteRules.click();
    assert.match(await status(), /p0.*EraseLeaf/);
    assert.deepEqual(storedRules(await snapshot()).filter(name => name.startsWith('Erase')), ['EraseBase', 'EraseLeaf']);

    await manager.close();
    await tabs.first().click();
    await run('clear', 'del EraseBase');
    assert.match(await frame.locator('#hint').innerText(), /EraseLeaf/);
    await run('entr EraseLeaf');
    assert.match(await frame.locator('#hint').innerText(), /EraseLeaf.*推理宏内/);
    await manager.open();
    await search.fill('Erase');
    await manager.toolbar.locator('#select-rules').click();
    assert.equal(await frame.locator('#selection-count').innerText(),'已选 2 项');
    await deleteRules.click();
    assert.match(await status(), /退出正在查看的推理宏「EraseLeaf」/);
    await manager.close();
    await frame.locator('#classic-cancel').click();
    await manager.open();
    await search.fill('Erase');
    await pick('EraseBase');
    await pick('EraseLeaf');
    await frame.locator('#deduct-list').press('Delete');
    assert.match(await status(), /2 条所选规则/);
    assert.deepEqual((await snapshot()).favorites, []);

    await search.clear();
    const destination = manager.toolbar.locator('#destination');
    const move = manager.toolbar.locator('#move');
    const locate = manager.toolbar.locator('#locate-item');
    assert.equal(await destination.inputValue(), '');
    assert.ok(await locate.isHidden());
    const movedRules = storedRules(await snapshot()).filter(name => ['a1','mp'].includes(name));
    await manager.toolbar.locator('#new-folder').click();
    const folder = manager.dialog.locator('.rule-row[data-name="规则删除测试夹"]');
    await folder.waitFor();
    await manager.dialog.locator('#rule-path button').first().click();
    await pick('a1');
    await pick('mp');
    assert.ok(await move.isDisabled());
    await destination.selectOption('new');
    assert.ok(await move.isEnabled());
    await destination.selectOption('root');
    await manager.toolbar.locator('#cut-rules').click();
    await folder.locator('.folder').dblclick();
    assert.ok(await manager.toolbar.locator('#select-rules').isDisabled());
    await manager.toolbar.locator('#paste-rules').click();
    assert.equal(await manager.dialog.locator('#deduct-list .rule-name').count(),2);
    await manager.dialog.locator('#rule-path button').first().click();
    await folder.locator('.folder-toggle').click();
    await pick('mp');
    await locate.click();
    assert.equal(await manager.dialog.locator('#rule-path [aria-current]').innerText(),'规则删除测试夹');
    assert.equal(await manager.dialog.locator('[data-name="mp"]').getAttribute('aria-selected'),'true');
    await manager.dialog.locator('#rule-path button').first().click();
    await pick('规则删除测试夹');
    const before = storedRules(await snapshot());
    const folderIndex = before.findIndex(name => name.startsWith('< f >规则删除测试夹::'));
    assert.ok(folderIndex >= 0);
    assert.deepEqual(before.slice(folderIndex+1, folderIndex+3), movedRules);
    await deleteRules.click();
    assert.match(await status(), /已解散 1 个文件夹/);
    const final = await snapshot();
    assert.deepEqual(storedRules(final), before.filter((_, index) => index !== folderIndex));
    assert.ok(storedRules(final).every(name => !name.startsWith('Erase')));
    await manager.close();
    const code = await rpc('export');
    await rpc('import', {code});
    const reloaded = await snapshot();
    assert.deepEqual(storedRules(reloaded), storedRules(final));
    assert.deepEqual(reloaded.favorites, []);
    assert.equal(reloaded.hsTable.classic.sheets.length, 2);

    const orphan = await rpc('snapshot');
    const fs = JSON.parse(orphan.current.fs);
    fs[5].push('EraseOrphan');
    orphan.current.fs = JSON.stringify(fs);
    await rpc('restore', {state:orphan});
    await run('del EraseOrphan');
    assert.match(await frame.locator('#hint').innerText(), /已移除 1 条所选规则/);
    assert.ok(!storedRules(await snapshot()).includes('EraseOrphan'));
    console.log('PASS: rule deletion confirmation and cancellation, native dependencies, inactive sheet, macro view, batch Delete, folder lift, export/import, orphan deletion');

    // The shelf and narrow dialog wrap below the name. A wide dialog
    // gives formulas a separate column, including multi-line formulas.
    // Exercise wrapping even when the dialog spans most of a 1200px frame.
    const long = 'd a1 ('+Array(48).fill('a>b').join('>')+') c';
    await run('clear', long, 'm s123', long, 'm set.extensionality');
    const example = await rpc('snapshot');
    example.current.favorites = ['s123'];
    await rpc('restore', {state:example});
    assert.deepEqual((await snapshot()).favorites,['s123']);
    assert.doesNotMatch(await frame.locator('#deduct-list').innerText(),/★/);
    for (const width of [1200,660,500]) {
        await page.locator('iframe').evaluate((el,w)=>el.width=w, width);
        if (await search.isHidden()) await frame.locator('#panel-1 .toggle-reference').click();
        for (const editing of [false,true]) {
            if (editing) await manager.open();
            const columns = editing && width >= 540;
            for (const key of ['a1','s123','set.extensionality']) {
                await search.fill(key);
                const layout = await frame.locator('.rule-row[data-key="'+key+'"]').evaluate(row=>{
                    const name = row.querySelector('.rule-name');
                    const range = document.createRange();
                    range.selectNodeContents(name);
                    const label = row.querySelector('.rule-identity').getBoundingClientRect();
                    const expression = row.querySelector('.rule-formula');
                    const formula = expression.getBoundingClientRect();
                    const end = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight);
                    return {
                        oneLine: range.getBoundingClientRect().height <= parseFloat(getComputedStyle(name).lineHeight)+1,
                        beside: formula.left >= label.right && formula.top < label.bottom,
                        fullRow: formula.top >= label.bottom && Math.abs(formula.left-label.left)<1 && Math.abs(formula.right-end)<1,
                        wrapped: formula.height > parseFloat(getComputedStyle(expression).lineHeight)+1 && Math.abs(formula.right-end)<1,
                        fits: row.scrollWidth <= row.clientWidth+1
                    };
                });
                const beside = columns || key==='a1';
                assert.deepEqual(layout, {oneLine:true,beside,fullRow:!beside,wrapped:key!=='a1',fits:true}, key+' width='+width+' editing='+editing);
            }
            if (editing) await manager.close();
        }
    }
    console.log('PASS: horizontal rule names, full-row wrapping and wide dialog formula columns');
} finally {
    await browser?.close();
    server.close();
}

// node tools/optional/red-blue-board.mjs
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const browser = await chromium.launch();
const errors = [];
const modulePath = fileURLToPath(new URL('../../guided/optional/red-blue-board.mjs', import.meta.url));

async function fixture(view, width) {
    const page = await browser.newPage({viewport:{width, height:940}, hasTouch:width < 480});
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
        if (route.request().url() === 'http://board.test/board.mjs') {
            return route.fulfill({path:modulePath, contentType:'text/javascript'});
        }
        return route.fulfill({contentType:'text/html', body:`<!doctype html>
            <html lang="zh-CN"><meta charset="utf-8"><style>
            body{overflow:auto!important;height:auto!important}
            #mount{width:100%;padding:0;margin:0;max-width:none}
            </style><body><div id="mount" class="elective"></div><button id="outside">外部</button></body></html>`});
    });
    await page.goto('http://board.test/');
    for (const name of [view, 'theme', 'optional']) {
        const path = fileURLToPath(new URL('../../guided/styles/' + name + '.css', import.meta.url));
        await page.addStyleTag({path});
    }
    await page.evaluate(async () => {
        const {redBlueBoard} = await import('/board.mjs');
        const before = getComputedStyle(document.querySelector('#outside')).color;
        document.querySelector('#mount').append(redBlueBoard(), redBlueBoard());
        if (getComputedStyle(document.querySelector('#outside')).color !== before) throw Error('CSS leaked');
    });
    return page;
}

// Every setting is exercised in both directions. The expected menus below are
// derived from the physical edges, independently of the renderer's tree state.
function checkMenus({theme, column}) {
    document.documentElement.dataset.theme = theme;
    const [a, b] = document.querySelectorAll('.red-blue-board');
    const root = a.shadowRoot;
    const other = b.shadowRoot.innerHTML;
    a.style.width = column + 'px';
    const find = s => root.querySelector(s);
    const all = s => [...root.querySelectorAll(s)];
    const hit = s => find(s).click();
    let context;
    function check(ok, detail) {
        if (!ok) throw Error([theme, column, context, detail].join(' '));
    }
    const colors = {};
    const number = i => '₀₁₂₃₄₅'[i];
    let cases = 0;
    for (const mode of ['plain','forward','back']) {
        hit('[data-mode=' + mode + ']');
        const order = {plain:'ST', forward:'STB', back:'BST'}[mode];
        check(all('[data-tree]').map(t => t.dataset.tree).join('') === order, 'wrong order');
        for (let n = 0; n <= 5; ++n) {
            hit('[data-index="' + n + '"]');
            for (const side of ['b','r']) {
                context = [mode,n,side].join('/');
                hit('[data-start=' + side + ']');
                const expected = [];
                const add = (tree, id, blue) => {
                    const reverse = mode === 'back' ? tree !== 'B' : mode === 'forward' && tree === 'B';
                    if ((side === 'b') === (blue !== reverse)) expected.push(tree + '-' + id);
                };
                add('S','root',true);
                for (let i = 1; i <= n; ++i) add('S',i,false);
                if (n) {
                    add('T','root',true);
                    add('T','mid',false);
                    for (let i = 1; i < n; ++i) add('T',i,true);
                }
                if (mode !== 'plain') add('B','root',true);
                const actual = all('button[data-cut]');
                check(actual.map(t => t.dataset.cut).sort().join() === expected.sort().join(), 'wrong legal moves');
                check(all('svg [data-cut]').length === actual.length, 'SVG/button mismatch');
                const status = find('[data-current]');
                check(status.dataset.side === side, 'wrong turn');
                check(find('[role=status]').textContent.includes('获胜') === !expected.length, 'termination');
                colors[side] = getComputedStyle(status).color;
                for (const button of actual) {
                    const g = find('svg [data-cut="' + button.dataset.cut + '"]');
                    check(getComputedStyle(g).stroke === colors[side], 'edge colour');
                    check(getComputedStyle(button).color === colors[side], 'button colour');
                    check(!!g.querySelector('[stroke-dasharray]') === (side === 'r'), 'colour pattern');
                }
                check(colors.b !== colors.r, 'same red and blue');
                check(find('[data-tree=S] .formula').textContent.includes('S' + number(n)), 'wrong S label');
                check(find('[data-tree=T] .formula').textContent.includes('T' + number(n)), 'wrong T label');
                if (n === 0) check(find('[data-tree=T] .formula').textContent.endsWith('= 0'), 'T₀');
                const bounds = a.getBoundingClientRect();
                for (const el of all('section,button,svg,.tree,.formula')) {
                    const r = el.getBoundingClientRect();
                    check(r.left >= bounds.left-1 && r.right <= bounds.right+1 && r.height > 0, 'overflow ' + el.outerHTML.slice(0,80));
                }
                check(document.body.scrollWidth <= innerWidth, 'page overflow');
                ++cases;
            }
        }
    }
    check(b.shadowRoot.innerHTML === other, 'second board changed');
    check(!find('[id]'), 'repeated ID');
    return {colors,cases};
}

async function interact(page, touch) {
    const a = page.locator('.red-blue-board').first();
    const press = s => touch ? a.locator(s).tap() : a.locator(s).click();
    const cut = code => press('button[data-cut="' + code + '"]');
    const current = () => a.locator('[data-current]').textContent();
    const label = tree => a.locator('[data-tree=' + tree + '] .formula').textContent();
    const note = () => a.locator('.result').textContent();
    await press('[data-mode=plain]');
    await press('[data-start=r]');
    const leaf = a.locator('svg [data-cut="S-3"]');
    // A vertical SVG line has zero geometric width even when its stroke is wide.
    await a.locator('[data-tree=S] svg').scrollIntoViewIfNeeded();
    const point = await leaf.boundingBox();
    const input = touch ? page.touchscreen.tap.bind(page.touchscreen) : page.mouse.click.bind(page.mouse);
    await input(point.x + point.width / 2, point.y + point.height / 2);
    assert.equal(await label('S'), 'S₅ → S₄');
    assert.equal(await current(), '轮到蓝方');
    await cut('T-4');
    assert.equal(await label('T'), 'T₅ → T₄');
    assert.equal(await a.locator('[data-cut="S-3"]').count(), 0);
    await cut('T-mid');
    assert.equal(await label('T'), 'T₅ → B');
    assert.match(await note(), /另有 3 条边/);
    await press('[data-undo]');
    assert.equal(await label('T'), 'T₅ → T₄');
    await press('[data-undo]');
    assert.equal(await label('T'), 'T₅');
    await press('[data-reset]');
    assert.equal(await label('S'), 'S₅');
    assert.equal(await a.locator('[data-undo]').isDisabled(), true);
    for (const mode of ['forward', 'back']) {
        await press('[data-mode=' + mode + ']');
        assert.equal(await current(), '轮到红方');
        if (mode === 'forward') {
            await cut('T-mid');
            await cut('S-root');
            assert.match(await note(), /另有 5 条边/);
            await cut('B-root');
            await cut('T-root');
        } else {
            await cut('T-root');
            assert.equal(await label('T'), '−T₅ → 0');
            await cut('S-2');
            assert.equal(await label('S'), '−S₅ → −S₄');
            await cut('S-root');
            await cut('B-root');
        }
        assert.equal(await current(), '红方无棋可走');
        assert.match(await note(), /蓝方获胜/);
        await press('[data-undo]');
        assert.equal(await current(), '轮到蓝方');
    }
    await press('[data-mode=plain]');
    await press('[data-index="0"]');
    await a.locator('button[data-cut="S-root"]').press('Enter');
    assert.equal(await current(), '红方无棋可走');
    assert.ok(await a.locator('[data-undo]').evaluate(el => el === el.getRootNode().activeElement));
}

try {
    for (const [view,width,columns] of [['book',360,[222,260,296,350]], ['guide',1120,[320,436,530,675,870]]]) {
        const page = await fixture(view,width);
        let light, cases = 0;
        for (const theme of ['light','dark']) {
            for (const column of columns) {
                const result = await page.evaluate(checkMenus, {theme,column});
                if (theme === 'light') light = result.colors;
                else assert.notDeepEqual(result.colors,light);
                cases += result.cases;
            }
        }
        await interact(page,width < 480);
        assert.deepEqual(errors,[]);
        console.log(view, cases, 'menu and layout checks, interactions passed');
        await page.close();
    }
} finally {
    await browser.close();
}

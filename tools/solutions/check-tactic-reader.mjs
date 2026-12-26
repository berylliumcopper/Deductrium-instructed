import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {recipes} from '../../guided/solutions/tactic-recipes.mjs';
import {traces} from '../../guided/solutions/tactic-traces.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const browser=await chromium.launch();
try{
    const page=await browser.newPage({viewport:{width:1490,height:1050},colorScheme:'light'});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedProof=text;}}});
    });
    await page.context().route('http://guide.test/**',async route=>{
        const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
        const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[file.split('.').at(-1)];
        if(!mime)return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:mime});
    });
    await page.goto('http://guide.test/guide.html#q-1118');
    await page.locator('#solution h1').waitFor();
    await page.locator('#coverage').selectOption('tactics');
    assert.equal(await page.locator('#index a').count(),Object.keys(recipes).length);
    const panel=page.locator('.tactic-recipe');
    async function openExample(line){
        await page.locator('#index a[href="#q-'+line+'"]').click();
        await page.locator('.tactic-jump').click();
        await panel.locator('.tactic-goal').waitFor();
    }

    for(const [id,{steps,title}] of Object.entries(recipes)){
        await openExample(id);
        const expected=traces[id];
        const actual=await panel.evaluate(box=>{
            const result=[];
            for(const button of box.querySelectorAll('.tactic-step')){
                button.click();
                result.push([
                    box.querySelector('.tactic-view .tactic-snippet code').textContent,
                    box.querySelector('.tactic-branch').textContent,
                    ...Array.from(box.querySelectorAll('.tactic-goal code,.tactic-pending code'),n=>n.textContent)
                ]);
            }
            return result;
        });
        assert.deepEqual(actual,expected.trace.map(({goals},i)=>[steps[i]?.[0]??'qed',steps[i]?.[1]??'全部分支已完成',...goals]),id+' '+title);
        assert.equal(await panel.locator('.tactic-step[aria-current]').count(),1);
        assert(await panel.getByText('下一步',{exact:true}).isDisabled());
    }
    await page.locator('#find').fill('destruct');
    await openExample(1118);
    const prev=panel.getByText('上一步',{exact:true}),next=panel.getByText('下一步',{exact:true});
    assert(await prev.isDisabled());
    await next.click();
    await next.click();
    await panel.locator('.tactic-pending button').last().click();
    assert.equal(await panel.locator('.tactic-branch').innerText(),'负数');
    await panel.locator('.tactic-view .copy').click();
    assert.equal(await page.evaluate(()=>window.copiedProof),'destruct x');
    await prev.click();
    assert.equal(await panel.locator('.tactic-branch').innerText(),'正数');
    await page.locator('.tactic-direct').click();
    assert(await panel.isHidden());
    assert.equal(await page.locator('.direct-proof .step-code').textContent(),traces[1118].cmd);
    await page.locator('.direct-proof .copy').click();
    assert.equal(await page.evaluate(()=>window.copiedProof),traces[1118].cmd);
    await page.locator('.tactic-jump').click();
    assert(await page.locator('.direct-proof').isHidden());
    assert.equal(await panel.locator('.tactic-branch').innerText(),'正数');
    await page.locator('#find').fill('');
    await page.setViewportSize({width:360,height:780});
    await page.getByLabel('显示主题').selectOption('dark');
    for(const line of [954,1189,1235,1286,1561]){
        await openExample(line);
        await panel.locator('.tactic-start .copy').click();
        assert.equal(await page.evaluate(()=>window.copiedProof),await panel.locator('.tactic-start code').first().textContent());
        const widths=await panel.evaluate(box=>Array.from(box.querySelectorAll('.tactic-step'),btn=>{
            btn.click();
            return [box.scrollWidth-box.clientWidth,document.documentElement.scrollWidth-innerWidth];
        }));
        assert(widths.flat().every(w=>w<=1),'窄屏溢出 '+line+' '+JSON.stringify(widths));
    }
    assert.deepEqual(errors,[]);
    console.log('Checked all assistant panels, pending branches, navigation, clipboard and narrow-screen layout.');
}finally{await browser.close();}

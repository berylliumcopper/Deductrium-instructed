import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=fileURLToPath(new URL('../../guided/',import.meta.url));
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'};
const browser=await chromium.launch();
try{
    const page=await browser.newPage({viewport:{width:1440,height:900}});
    await page.route('http://notebook.test/**',async route=>{
        const name=new URL(route.request().url()).pathname.slice(1)||'index.html';
        const file=path.resolve(root,name);
        if(path.relative(root,file).startsWith('..'))return route.abort();
        try{await route.fulfill({path:file,contentType:mime[path.extname(file)]})}catch{await route.abort()}
    });
    page.on('dialog',dialog=>dialog.accept());
    await page.goto('http://notebook.test');
    const frame=page.frameLocator('#engine');
    const openTypes=async()=>{
        await page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
        await page.getByRole('button',{name:'类型层',exact:true}).click();
        await frame.locator('#type-add').waitFor();
    };
    const rpc=(action,params={})=>page.evaluate(message=>new Promise((resolve,reject)=>{
        const requestId='notebook-test-'+message.action;
        function receive({data}){
            if(data?.requestId!==requestId)return;
            window.removeEventListener('message',receive);
            if(data.ok)resolve(data.value);else reject(Error(data.error));
        }
        window.addEventListener('message',receive);
        document.querySelector('#engine').contentWindow.postMessage({source:'guided-book',requestId,...message},location.origin);
    }),{action,...params});
    await openTypes();
    const notebook=frame.locator('#inhabit-list');
    const rows=notebook.locator('.wrapper');
    const visibleRows=rows.filter({visible:true});
    const folderNodes=notebook.locator('button.type-folder-node[data-folder-id][aria-expanded]');
    const folder=name=>folderNodes.filter({hasText:name});
    // Playwright locators follow proof order. Read positions separately to check the flex layout.
    const sources=list=>list.locator('.type-source').evaluateAll(all=>all.map(el=>el.value));
    const displayedSources=()=>visibleRows.evaluateAll(all=>all
        .map(row=>({top:row.getBoundingClientRect().top,source:row.querySelector('.type-source').value}))
        .sort((first,second)=>first.top-second.top)
        .map(row=>row.source));
    const visibleNumbers=()=>visibleRows.locator('.inhabitat-modify').evaluateAll(all=>all.map(el=>el.dataset.rowNumber));
    const add=async term=>{
        await frame.locator('#type-add').click();
        const source=visibleRows.last().locator('.type-source');
        await source.fill(term);await source.press('Enter');
        return visibleRows.last();
    };
    const definition='unitExample := true';
    await add(definition);
    const first=rows.first();
    assert.match(await first.locator('.tt-row-feedback').textContent(),/✓.*True/);
    await first.locator('.inhabitat-div').click();
    const editor=first.locator('.type-source');
    const long='('.repeat(140)+'true'+')'.repeat(140)+' : True';
    await editor.fill(long);
    const {height,scroll,visible,text}=await editor.evaluate(el=>({
        height:el.clientHeight,scroll:el.scrollHeight,visible:getComputedStyle(el.previousElementSibling).visibility,
        text:el.previousElementSibling.textContent
    }));
    assert(height>38&&scroll-height<=2&&visible==='visible'&&text===long);
    assert(await first.locator('.tt-token-ctor').count());
    const expectBrackets=async (container,matched,unmatched=[])=>{
        const offsets=await container.locator('.tt-bracket-match').evaluateAll(spans=>spans.map(mark=>{
            const range=document.createRange();
            range.selectNodeContents(mark.parentElement);
            range.setEndBefore(mark);
            return range.toString().length;
        }));
        assert.deepEqual(offsets,matched);
        assert.deepEqual(await container.locator('.tt-bracket-unmatched').allTextContents(),unmatched);
    };
    await editor.fill('((true) true) x');
    await editor.press('Home');
    await expectBrackets(first,[0,12]);
    await editor.press('ArrowRight');
    await expectBrackets(first,[0,12]);
    await editor.press('ArrowRight');
    await expectBrackets(first,[1,6]);
    await editor.press('ArrowRight');
    await expectBrackets(first,[1,6]);
    await editor.press('Shift+ArrowRight');
    await expectBrackets(first,[]);
    await editor.press('End');
    await expectBrackets(first,[]);
    await editor.press('ArrowLeft');
    await editor.press('ArrowLeft');
    await editor.press('ArrowLeft');
    await editor.press('ArrowLeft');
    await expectBrackets(first,[0,12]);
    await editor.fill('true (');
    await editor.press('End');
    await expectBrackets(first,[],['(']);
    await editor.press('Escape');
    assert.equal(await editor.inputValue(),definition);

    await first.locator('.type-expand').click();
    const expanded=frame.locator('#type-editor');
    const buffer=expanded.locator('#type-editor-text');
    const multiline='((\ntrue\n))';
    await buffer.fill(multiline);
    await buffer.press('Control+Home');
    await expectBrackets(expanded,[0,9]);
    await buffer.press('ArrowDown');
    await buffer.press('ArrowRight');
    await expectBrackets(expanded,[1,8]);
    await buffer.press('Control+End');
    await expectBrackets(expanded,[0,9]);
    await buffer.press('ArrowLeft');
    await expectBrackets(expanded,[1,8]);
    await expanded.locator('.tt-bracket-match').first().evaluate(mark=>{
        const root=mark.ownerDocument.documentElement;
        const savedTheme=root.getAttribute('data-theme');
        const luminance=rgb=>rgb.match(/[\d.]+/g).slice(0,3)
            .map(channel=>Number(channel)/255)
            .map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4)
            .reduce((sum,channel,index)=>sum+channel*[0.2126,0.7152,0.0722][index],0);
        const contrast=(first,second)=>{
            const levels=[luminance(first),luminance(second)].sort((a,b)=>b-a);
            return (levels[0]+0.05)/(levels[1]+0.05);
        };
        try{
            for(const theme of ['light','dark']){
                root.dataset.theme=theme;
                const active=getComputedStyle(mark);
                const plain=getComputedStyle(mark.parentElement);
                if(active.backgroundColor===plain.backgroundColor ||
                    active.backgroundColor==='rgba(0, 0, 0, 0)' ||
                    contrast(active.color,active.backgroundColor)<4.5){
                    throw new Error(`Active bracket lacks a readable highlight in ${theme} mode`);
                }
            }
        }finally{
            if(savedTheme===null) root.removeAttribute('data-theme');
            else root.dataset.theme=savedTheme;
        }
    });
    const jump=process.platform==='darwin'?'Meta+Shift+Backslash':'Control+Shift+Backslash';
    const selection=()=>buffer.evaluate(field=>[field.selectionStart,field.selectionEnd]);
    await buffer.press(jump);
    assert.deepEqual(await selection(),[2,2]);
    await buffer.press(jump);
    assert.deepEqual(await selection(),[9,9]);
    assert.equal(await buffer.inputValue(),multiline);
    await buffer.fill('true ]');
    await buffer.press('End');
    await expectBrackets(expanded,[],[']']);
    await buffer.fill('(true)\n'.repeat(90)+'(true)');
    await buffer.press('Control+End');
    await buffer.evaluate(field=>{field.scrollTop=field.scrollHeight;});
    await page.waitForFunction(()=>{
        const doc=document.querySelector('#engine').contentDocument;
        const field=doc.getElementById('type-editor-text'),pre=field.previousElementSibling;
        return field.scrollTop>0 && Math.abs(pre.scrollTop-field.scrollTop)<=1 &&
            pre.clientWidth===field.clientWidth && pre.querySelector('.tt-bracket-match')?.getBoundingClientRect().top>=field.getBoundingClientRect().top;
    });
    const tall='(\n'+'true\n'.repeat(90)+')';
    const endpointVisible=mark=>mark.evaluate(node=>{
        const bounds=node.parentElement.nextElementSibling.getBoundingClientRect();
        const glyph=node.getBoundingClientRect();
        return glyph.top>=bounds.top && glyph.bottom<=bounds.bottom;
    });
    await buffer.fill(tall);await buffer.press('Control+Home');await buffer.press(jump);
    assert.deepEqual(await selection(),[tall.length,tall.length]);
    assert(await endpointVisible(expanded.locator('.tt-bracket-match').last()));
    await buffer.press(jump);
    assert.deepEqual(await selection(),[1,1]);
    assert(await endpointVisible(expanded.locator('.tt-bracket-match').first()));
    await expanded.locator('#type-editor-cancel').click();
    assert.equal(await editor.inputValue(),definition);
    const bad=await add('true : False');
    assert.match(await bad.locator('.tt-row-feedback').textContent(),/检查失败.+/);
    await bad.locator('.tt-row-feedback span').last().dblclick();
    assert(await bad.locator('.type-source').isHidden(),'复制错误消息不能打开公式编辑器');
    const rootProof='unitExample : True';
    await add(rootProof);

    const openFolders=()=>frame.getByRole('button',{name:'整理证明',exact:true}).click();
    const dialog=frame.getByRole('dialog',{name:'类型证明目录'});
    const button=name=>dialog.getByRole('button',{name,exact:true});
    const list=dialog.getByRole('listbox',{name:'证明行'});
    const entries=list.getByRole('option');
    const enterFolder=name=>list.getByRole('button').filter({hasText:name});
    const propositions=folder('命题'),child=folder('子目录');
    assert.equal(await frame.locator('#type-folder-select, #type-folder-up, #type-child-folders').count(),0);
    await openFolders();
    await dialog.getByRole('textbox',{name:'文件夹名称'}).fill('命题');
    await button('新建文件夹').click();
    await entries.first().click();
    await entries.nth(1).click({modifiers:['Shift']});
    await entries.first().dragTo(enterFolder('命题'));
    await enterFolder('命题').click();
    assert.equal(await entries.count(),2);
    await button('新证明默认存到这里').click();
    await entries.nth(1).dragTo(entries.first());
    assert.match(await entries.first().textContent(),/true : False/);
    await button('关闭').click();
    assert.equal(await propositions.getAttribute('aria-expanded'),'true');
    assert(await propositions.evaluate(el=>el.hasAttribute('data-current')));
    await propositions.click();
    assert.equal(await propositions.getAttribute('aria-expanded'),'false');
    assert.deepEqual(await sources(rows),[definition,'true : False',rootProof]);
    assert.deepEqual(await sources(visibleRows),[rootProof]);
    assert.deepEqual(await visibleNumbers(),['3']);
    await visibleRows.first().locator('.tt-row-feedback.ok').waitFor();

    const search=frame.locator('#type-search');
    const matchCount=frame.locator('#type-match-count');
    const match=notebook.locator('.wrapper.type-match:visible');
    await search.fill('unitExample :=');
    assert.equal(await matchCount.textContent(),'1/1');
    assert.equal(await propositions.getAttribute('aria-expanded'),'true');
    assert.deepEqual(await sources(match),[definition]);
    assert.deepEqual(await visibleNumbers(),['1','2','3']);
    assert.deepEqual(await displayedSources(),['true : False',definition,rootProof]);
    await search.fill('unitExample');
    assert.equal(await matchCount.textContent(),'1/2');
    await frame.locator('#type-next').click();
    assert.equal(await matchCount.textContent(),'2/2');
    assert.deepEqual(await sources(match),[rootProof]);
    await search.fill('');
    await propositions.click();
    assert.equal(await propositions.getAttribute('aria-expanded'),'false');
    assert.deepEqual(await visibleNumbers(),['3']);

    // Legacy “全部证明” saves use the organizer's default destination for new rows.
    const legacy=await rpc('snapshot');
    assert.equal(legacy.current.ttFolders.destination,await propositions.getAttribute('data-folder-id'));
    legacy.current.ttFolders.viewFolder=null;
    delete legacy.current.ttFolders.expanded;
    await rpc('restore',{state:legacy});
    assert.equal(await propositions.getAttribute('aria-expanded'),'true');
    await rows.nth(2).locator('.tt-row-feedback.ok').waitFor();
    await add('true : True');
    const proofOrder=[definition,'true : False',rootProof,'true : True'];
    assert.deepEqual(await sources(visibleRows),proofOrder);
    await propositions.click();
    assert.deepEqual(await visibleNumbers(),['3']);
    await propositions.click();
    assert.equal(await propositions.getAttribute('aria-expanded'),'true');
    await openFolders();
    assert.equal(await entries.count(),3);
    await dialog.getByRole('textbox',{name:'文件夹名称'}).fill('子目录');
    await button('新建文件夹').click();
    await entries.first().click();
    await entries.first().press('Control+a');
    assert.equal(await list.getByRole('option',{selected:true}).count(),3);
    await dialog.getByRole('combobox',{name:'目标文件夹'}).selectOption({label:'命题 / 子目录'});
    await button('移动所选').click();
    assert.equal(await entries.count(),0);
    const childToggle=list.locator('.type-folder-row').filter({hasText:'子目录'}).locator('button[aria-expanded]');
    await childToggle.click();
    assert.equal(await childToggle.getAttribute('aria-expanded'),'true');
    assert.equal(await entries.count(),3);
    assert.match(await entries.first().textContent(),/true : False/);
    await childToggle.click();
    assert.equal(await childToggle.getAttribute('aria-expanded'),'false');
    assert.equal(await entries.count(),0);
    await enterFolder('子目录').click();
    await entries.last().click();await page.keyboard.press('Control+x');
    await button('命题').click();await page.keyboard.press('Control+v');
    assert.equal(await entries.count(),1);
    await entries.first().click();await page.keyboard.press('Control+x');
    await enterFolder('子目录').click();await page.keyboard.press('Control+v');
    assert.equal(await entries.count(),3);
    assert.equal(await button('在工作区打开').count(),0);
    await button('关闭').click();
    assert.equal(await child.getAttribute('aria-expanded'),'false');
    assert(await propositions.evaluate(el=>el.hasAttribute('data-current')));
    await child.click();
    assert.equal(await propositions.getAttribute('aria-expanded'),'true');
    assert.equal(await child.getAttribute('aria-expanded'),'true');
    assert.deepEqual(await sources(visibleRows),proofOrder);
    await add('unitExample');
    await visibleRows.last().locator('.tt-row-feedback.ok').waitFor();
    await page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
    await page.reload();await openTypes();
    assert.equal(await propositions.getAttribute('aria-expanded'),'true');
    assert.equal(await child.getAttribute('aria-expanded'),'true');
    assert.deepEqual(await sources(visibleRows),[...proofOrder,'unitExample']);
    const folderDisplayOrder=['true : False',definition,'true : True','unitExample',rootProof];
    assert.deepEqual(await displayedSources(),folderDisplayOrder);
    const targetRow=notebook.locator('.wrapper:visible:has(.inhabitat-modify[data-row-number="2"])');
    const numberedTarget=targetRow.locator('.inhabitat-modify');
    const draft=visibleRows.locator('.type-source:focus');
    await numberedTarget.click();
    await draft.waitFor();
    assert.deepEqual(await sources(rows),[definition,'','true : False',rootProof,'true : True','unitExample']);
    assert.deepEqual(await displayedSources(),['',...folderDisplayOrder]);
    await draft.press('Escape');
    assert.deepEqual(await displayedSources(),folderDisplayOrder);
    assert.equal(await targetRow.locator('.type-source').inputValue(),'true : False');
    await numberedTarget.click();
    const insertedDependency='(unitExample) : True';
    await draft.fill(insertedDependency);
    await draft.press('Enter');
    const insertedRow=rows.nth(1);
    await insertedRow.locator('.tt-row-feedback.ok').waitFor();
    assert.equal(await insertedRow.locator('.type-source').inputValue(),insertedDependency);
    assert.deepEqual(await displayedSources(),[insertedDependency,...folderDisplayOrder]);
    await page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
    await page.reload();await openTypes();
    assert.deepEqual(await displayedSources(),[insertedDependency,...folderDisplayOrder]);
    await insertedRow.locator('.tt-row-feedback.ok').waitFor();
    await openFolders();
    assert.match(await entries.first().textContent(),/\(unitExample\) : True/);
    const insertedOrder=[definition,insertedDependency,'true : False',rootProof,'true : True','unitExample'];
    assert.deepEqual(await sources(rows),insertedOrder);
    await button('解散文件夹').click();
    assert.equal(await entries.count(),5);
    assert(await button('新证明默认存到这里').isHidden());
    assert(await propositions.evaluate(el=>el.hasAttribute('data-current')));
    await button('关闭').click();
    assert.equal(await child.count(),0);
    assert.deepEqual(await sources(visibleRows),insertedOrder);
    assert.deepEqual(await visibleNumbers(),['1','2','3','4','5','6']);
    await propositions.click();
    assert.deepEqual(await visibleNumbers(),['4']);
    await rows.nth(3).locator('.tt-row-feedback.ok').waitFor();

    // Start with just the rules needed for ftr. Exercise the background checker, then edit the same rows inline.
    const ftr='ftr:=ind_nat (Lx:nat.U) True (Lx:nat.Ly:U.True->y)';
    const state=await rpc('snapshot');
    state.current.global[0].push('ttNat','ttindnat','ttsimplFn');
    state.current.tt=JSON.stringify(['beforeExample:=true','true : True',ftr,'ftr 2']);
    delete state.current.ttFolders;
    state.current.layer='tt';
    await rpc('restore',{state});
    assert.deepEqual(await sources(visibleRows),['beforeExample:=true','true : True',ftr,'ftr 2']);
    assert.equal(await folderNodes.count(),0);
    const ok=i=>rows.nth(i).locator('.tt-row-feedback.ok').waitFor();
    const edit=async(i,value)=>{
        await rows.nth(i).locator('.inhabitat-div').click();
        const input=rows.nth(i).locator('.type-source');
        await input.fill(value);await input.press('Enter');
    };
    await ok(3);
    await rows.first().locator('.inhabitat-modify').click();
    const inserted=rows.first().locator('.type-source');
    await inserted.press('Escape');
    assert.equal(await rows.count(),4);
    await rows.first().locator('.inhabitat-modify').click();
    await inserted.fill('true : True');await inserted.press('Enter');
    await edit(3,ftr+' ');await ok(3);await ok(4);
    await edit(0,'ftr := true');
    await rows.first().locator('.tt-row-feedback.error').waitFor();
    assert.match(await rows.first().locator('.tt-row-feedback').textContent(),/ftr 的类型应为 \(nat→U\)/);
    await ok(3);await ok(4);
    await openFolders();
    await dialog.getByRole('textbox',{name:'文件夹名称'}).fill('自然数');
    await button('新建文件夹').click();
    await entries.nth(3).dragTo(enterFolder('自然数'));
    await button('关闭').click();
    const naturals=folder('自然数');
    assert.equal(await naturals.getAttribute('aria-expanded'),'false');
    assert(await rows.nth(3).isHidden());
    await rows.nth(4).locator('.tt-row-feedback.ok').waitFor();
    const duplicate=await add(ftr);
    assert.match(await duplicate.locator('.tt-row-feedback').textContent(),/ftr的定义重复/);
    await duplicate.getByRole('button',{name:'查看已有定义'}).click();
    assert.equal(await naturals.getAttribute('aria-expanded'),'true');
    assert(await rows.nth(3).locator('.type-expand').evaluate(button=>button===document.activeElement));
    assert.deepEqual(await visibleNumbers(),['1','2','3','4','5','6']);
    console.log('通过教材入口验证了行内编辑和报错、目录浏览与搜索、多选归档、刷新恢复、全局证明依赖顺序及跨目录跳转。');
}finally{await browser.close()}

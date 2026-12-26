import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mfChoice} from '../../guided/solutions/passages/choice.mjs';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const browser=await chromium.launch();
try{
    const page=await browser.newPage({viewport:{width:1350,height:860},colorScheme:'light'});
    await page.addInitScript(()=>{
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedProof=text;}}});
    });
    await page.context().route('http://guide.test/**',async route=>{
        const file=new URL(route.request().url()).pathname.slice(1)||'index.html';
        const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[file.split('.').at(-1)];
        if(!mime)return route.abort();
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:mime});
    });
    await page.goto('http://guide.test/index.html');
    await page.waitForFunction(()=>document.querySelector('#sync')?.textContent==='已保存到本机');
    assert.match(await page.locator('#guide-link').getAttribute('href'),/guide.html#q-37$/);
    const workbench=page.frameLocator('#engine'),input=workbench.locator('#action-input');
    await input.fill('d a1 a a>a');await input.press('Enter');
    const line=workbench.locator('#prop-list').getByText('a',{exact:true}).first();
    await line.waitFor();
    const opening=page.waitForEvent('popup');
    await page.locator('#guide-link').click();
    const bookGuide=await opening;
    await bookGuide.locator('#solution h1').waitFor();
    await bookGuide.locator('.return').click();
    await page.waitForURL('**/index.html#q-37');
    assert.match(bookGuide.url(),/guide.html#q-37$/);
    assert.equal(page.context().pages().length,2);
    assert(await line.count(),'从攻略回到教材要保留已写的推导');
    await bookGuide.close();
    await page.locator('#open-save').click();
    await page.getByLabel('显示主题').selectOption('dark');
    await page.locator('#save-dialog .close').click();
    for(const frame of page.frames())await frame.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    await page.goto('http://guide.test/guide.html#q-420');
    await page.locator('#solution h1').waitFor();
    assert.match(await page.locator('#solution').innerText(),/\$1/);
    assert.equal(await page.locator('.return').getAttribute('href'),'index.html#q-420');
    assert.equal(await page.locator('#index a').count(),594);
    const graph=await page.evaluate(async()=>{
        const {loadGuide}=await import('/solutions/catalog.mjs');
        const {passages,passageRanges,readings}=await import('/solutions/passages/index.mjs');
        const {classicStages}=await import('/solutions/classic-outline.mjs');
        const g=await loadGuide(),missing=[];
        for(const line of [657,770,775,777,779,780]){
            const stages=classicStages(line,g.records[line].sections);
            if(!stages.length||stages.some(({index,title,why},i)=>
                !title||!why||i>0&&index<=stages[i-1].index))throw Error('长证明提纲与推导表不符 '+line);
        }
        for(const line of g.order){
            const record=g.records[line];
            for(const {line:from,name} of record.imports||[]){
                if(g.positions.get(from)>g.positions.get(line))missing.push([line,from,'order']);
                const origin=g.records[from];
                const parts=origin.sections||[origin,...origin.alsoProved||[]].flatMap(s=>s.partialSections||[]);
                const found=parts.some(p=>p.commands.some(cmd=>cmd==='m '+name||cmd.startsWith('mcpt ')&&cmd.endsWith(' '+name)||cmd.split(/\s*:=/,1)[0]===name&&cmd.includes(':=')));
                if(!found)missing.push([line,from,name]);
            }
        }
        let longest,passageCount=0,splitTables=0,commands=0;
        const unused=new Set(Object.keys(readings));
        for(const line of g.order){
            const sections=g.records[line].sections||[];
            for(const [part,section] of sections.entries()){
                const key=line+'.'+part,n=section.commands.length;
                const notes=passages(line,part,section);
                for(const index of section.numberSources??[part])unused.delete(line+'.'+index);
                commands+=n;
                if(n>20)splitTables++;
                if(!notes.length){
                    if(n>20||!section.why)throw Error('缺少段落说明 '+key);
                    continue;
                }
                const formal=/^(d |hyp |m |mcpt |meta )/.test(section.commands[0]);
                let row=formal?0:1;
                const ranges=passageRanges(section,formal,notes);
                if(ranges[0].start!==0)throw Error('遗漏开头 '+key);
                for(const {start,end,title,why,firstRow,range} of ranges){
                    passageCount++;
                    if(!Number.isInteger(start)||start<0||start>=end||end>n||end-start>20||
                        !title?.trim()||!why?.trim()||!range||firstRow!==row)throw Error('分段不符 '+key+' 第 '+start+' 条');
                    for(let i=start;i<end;i++)row=formal&&section.commands[i].startsWith('m ')?0:row+1;
                    if(formal)for(const m of why.matchAll(/\bp(\d+)\b/g)){
                        if(!section.commands[+m[1]]||section.commands[+m[1]].startsWith('m '))throw Error('说明引用了不存在的命题 '+key+' '+m[0]);
                    }
                }
                if(section.commands.length>(longest?.commands.length||0))longest={line,part,commands:section.commands,groups:section.groups};
            }
        }
        return {missing,order:g.order,longest,unused:[...unused],passageCount,splitTables,commands};
    });
    assert.deepEqual(graph.unused,[],'逐表核对连续攻略中的分段编号');
    console.log('核对 '+graph.commands+' 条命令、'+graph.passageCount+' 段说明，含 '+graph.splitTables+' 张超过 20 条命令的表。');
    assert.deepEqual(graph.missing,[],'每个引理名都应指向先前可见的定义');
    assert.deepEqual(await page.locator('#index a').evaluateAll(links=>links.map(a=>Number(a.hash.slice(3)))),graph.order);
    assert.equal(await page.locator('#index .step-number').count(),0);
    await page.locator('#find').fill('全局选择函数');
    await page.locator('#index a[href="#q-657"]').click();
    const mf=page.locator('#solution .reading').filter({hasText:'mf pick x z'});
    await mf.locator('summary').click();
    for(const [i,commands] of [mfChoice.commands,mfChoice.continuation].entries()){
        await mf.locator('.copy').nth(i).click();
        assert.equal(await page.evaluate(()=>window.copiedProof),commands.join('\n'));
        assert.equal(await mf.locator('.copy-result').nth(i).textContent(),'已复制');
    }
    assert.equal(await page.locator('.proof-part').getByText(/mf pick x z/).count(),0);
    await page.locator('#find').fill('');
    // Walk the displayed articles, including the lazily loaded assistant.
    // Each newly available command is explained once and later links must
    // resolve to an actual earlier award, independently of the search index.
    const accessReport=await page.evaluate(async()=>{
        const {loadGuide}=await import('/solutions/catalog.mjs');
        const {visibleTools}=await import('/course/proof-unlocks.mjs');
        const {unlockItems}=await import('/content/unlock-items.mjs');
        const {packById}=await import('/course/pack-access.mjs');
        const g=await loadGuide(),destinations=new Set(),seen=new Set(),titles=new Set();
        let purchases=0,links=0,panels=0,charges=0;
        for(const a of [...document.querySelectorAll('#index a')]){
            if(location.hash!==a.hash)await new Promise(resolve=>{
                addEventListener('hashchange',resolve,{once:true});location.hash=a.hash;
            });
            const n=Number(a.hash.slice(3)),step=g.stepByLine.get(n);
            const article=document.querySelector('#solution'),rows=[...article.querySelectorAll('[data-access]')];
            const paid=rows.filter(el=>el.matches('.route-purchase'));
            if(paid.length!==(step?.purchases.length||0))throw Error('购买次数不符 '+n);
            purchases+=paid.length;
            const ids=visibleTools([...(step?.grants||[]),...(step?.purchases||[]).flatMap(g=>g.grants)]);
            const next=[...ids.map(id=>packById.get(id)?.title).filter(Boolean),...unlockItems(ids)];
            const presented=rows.map(el=>[...el.childNodes].filter(node=>node.nodeName!=='DETAILS').map(node=>node.textContent).join('')).join(' ');
            for(const name of next){
                if(!seen.has(name)&&!presented.includes(name))throw Error('缺少新工具 '+n+' '+name);
                seen.add(name);
            }
            if(article.querySelector('.pack-note,.course-gates .proof-access,.course-gates .purchase-access'))
                throw Error('重复列出取得方式 '+n);
            for(const el of article.querySelectorAll('.tool-source')){
                if(!destinations.has(el.hash))throw Error('工具来源无法回查 '+n+' '+el.hash);
                links++;
            }
            for(const el of rows){
                const title=el.querySelector('strong').textContent;
                if(titles.has(title))throw Error('重复列出同一工具 '+n+' '+title);
                titles.add(title);destinations.add(a.hash+'/access/'+el.dataset.access);
            }
            article.querySelector('.tactic-jump')?.click();
            const panel=article.querySelector('.tactic-recipe');
            if(!panel)continue;
            panels++;
            if(panel.closest('[data-command]')||panel.hidden||!article.querySelector('.direct-proof')?.hidden)
                throw Error('证明助手混在逐行代码中 '+n);
            for(const el of panel.querySelectorAll('.tactic-source')){
                if(!destinations.has(el.hash))throw Error('策略来源无法回查 '+n+' '+el.hash);
                links++;
            }
            const count=panel.querySelectorAll('.tactic-cost span').length;
            if(count)destinations.add(a.hash+'/tactic');
            charges+=count;
        }
        return {titles:titles.size,links,purchases,panels,charges};
    });
    assert.equal(accessReport.charges,3,'三笔选购策略费用各说明一次');
    assert.equal(accessReport.panels,81);
    assert(accessReport.links>0);
    console.log('逐页核对攻略工具来源',accessReport);
    // A route can combine choices, shared groups and a separately gated
    // purchase. Compare question links, not just the prose around them.
    const checkAccess=async(line,label,proof,paid)=>{
        await page.goto('http://guide.test/guide.html#q-'+line);
        await page.locator('.return[href="index.html#q-'+line+'"]').waitFor();
        const item=page.locator('.route-events [data-access]').filter({hasText:label});
        const rows=selector=>item.locator(selector).evaluateAll(nodes=>nodes.map(row=>
            [...row.querySelectorAll('a')].map(link=>Number(link.hash.slice(3)))));
        assert.deepEqual(await rows('.proof-access>ul>li'),proof);
        assert.deepEqual(await rows('.purchase-access>ul>li'),paid);
        return item;
    };
    for(const [line,other] of [[1385,1388],[1337,1305]]){
        const simple=await checkAccess(line,/^(计算两端|比较沿两条路径)/,[[line,other]],[]);
        assert.match(await simple.textContent(),/通过「.+」或「.+」/);
        assert.doesNotMatch(await simple.textContent(),/组|任选/);
    }
    const circle=await checkAccess(1139,/^圆周归纳练习/,[[1136,1138,1139]],[]);
    assert.equal(await circle.locator('[href="#q-1471"]').count(),1);
    assert.doesNotMatch(await circle.textContent(),/ind_S1|apd_loop/);
    const shared=await checkAccess(443,/^分离公理模式与子集记号/,[],[[]]);
    assert.equal((await shared.textContent()).match(/166 µg/g)?.length,1);
    assert.match(await shared.textContent(),/aSep、d</);
    assert.match(await shared.textContent(),/先解锁「外延公理」/);
    const prop=await checkAccess(116,/^命题逻辑定理包/,[[326,371,686],[418,678],[682,684],[687,689]],[]);
    assert.match(await prop.textContent(),/101 µg/);
    const quantifiers=await checkAccess(392,/^一阶逻辑定理包/,
        [[363],[385,402],[390,391],[390,393,397,392],[397,398]],[[],[385,402],[363]]);
    assert.match(await quantifiers.textContent(),/先解锁「一阶逻辑的量词与公理」/);
    const automatic=await checkAccess(674,/^命题逻辑自动推理/,[],
        [[229,237,242,243,287,288,289,290],[120,153,137,139,141,143,145,147,149,151,153,120,177,179,181,183,185,187,189,191,193]]);
    assert.equal(await automatic.locator('.purchase-access ol>li').count(),3);
    await page.goto('http://guide.test/guide.html#q-559');
    await page.locator('.return[href="index.html#q-559"]').waitFor();
    const studentSources=await page.evaluate(()=>{
        const titles=new Map([...document.querySelectorAll('#index a')].map(a=>[a.hash,a.textContent]));
        const links=[...document.querySelectorAll('.course-gates a,.source-group > :is(h3,summary) a,.keep-notes li > a')]
            .filter(a=>/^#q-\d+$/.test(a.hash));
        return links.map(a=>({text:a.textContent,title:titles.get(a.hash),hash:a.hash}));
    });
    const sourceLink=page.locator('.course-gates .tool-source').filter({hasText:'像集记号'});
    assert.match(await sourceLink.getAttribute('href'),/^#q-555\/access\/\d+$/);
    await page.locator('.course-gates summary').click();
    await sourceLink.click();
    await page.locator('.route-unlock.cited-tool').waitFor();
    assert.match(await page.locator('.cited-tool .tool-items').textContent(),/d\{\|@\}/);
    await page.locator('#citation-back').click();
    await page.locator('.return[href="index.html#q-559"]').waitFor();
    assert(await sourceLink.isVisible(),'返回后保留工具来源的展开状态');
    for(const {text,title} of studentSources)assert.equal(text,title,'攻略来源应显示题名');
    assert.match(await page.locator('.course-gates').textContent(),/像集记号/);
    assert.doesNotMatch(await page.locator('.course-gates').textContent(),/d\{\|@\}|教材\s*\d+|第\s*\d+\s*题/);
    assert.doesNotMatch(await page.locator('.location').textContent(),/第\s*\d+\s*(?:\/|题)/);
    assert(!await page.locator('.course-gates code').count(),'工具名称区域不显示存档标识');
    await page.locator('.proof-tables').evaluate(table=>table.open=true);
    await page.locator('.proof-part').last().evaluate(table=>table.open=true);
    const imagePassage=page.locator('.passage-why').filter({hasText:'d{|@}'});
    await imagePassage.waitFor();
    const productTitle=await page.locator('#index a[href="#q-555"]').textContent();
    assert((await imagePassage.textContent()).includes(productTitle));
    assert.equal(await imagePassage.getByRole('link',{name:productTitle,exact:true}).getAttribute('href'),'#q-555');
    assert.doesNotMatch(await imagePassage.textContent(),/\b555\b/);
    const coordinatesTitle=await page.locator('#solution h1').textContent();
    for(const [line,rule] of [[564,'book559L5'],[565,'book559L10']]){
        await page.goto('http://guide.test/guide.html#q-'+line);
        await page.locator('.return[href="index.html#q-'+line+'"]').waitFor();
        const passage=page.locator('.passage-why').filter({hasText:coordinatesTitle});
        await passage.waitFor();
        assert.doesNotMatch(await passage.textContent(),/\b559\s*的|book559L\d+/);
        const source=passage.getByRole('link',{name:coordinatesTitle,exact:true});
        assert.equal(await source.getAttribute('href'),'#q-559');
        assert.equal(await page.locator('[data-command="6"] .step-code').textContent(),'d '+rule+' 5');
        await source.click();
        await page.waitForURL('**/guide.html#q-559');
    }
    await page.locator('#find').fill('Fin');
    assert((await page.locator('#index a').count())>0);
    assert((await page.locator('#index a').count())<594);
    await page.locator('#find').fill('book775L43');
    assert(await page.locator('#index a[href="#q-780"]').count(),'可以按攻略里的引理名找回使用它的证明');
    await page.goto('http://guide.test/guide.html#q-37');
    await page.locator('.proof-part').first().waitFor();
    assert.match(await page.locator('.proof-part').first().innerText(),/d mp 3 1/);
    assert.equal(await page.locator('#solution > .target').textContent(),'a>a');
    await page.goto('http://guide.test/guide.html#q-1732');
    const cut=page.locator('.proof-part').last();
    await cut.locator(':scope > summary').click();
    const nested=cut.locator('.passage').nth(1);
    assert.match(await nested.locator('.row-range').innerText(),/p6–p12/);
    assert.equal(await nested.locator('li').first().evaluate(li=>li.value),6);
    assert.equal(await nested.locator('[data-command="9"] .step-code').textContent(),'d vc.Emp 5 8');
    assert.match(await nested.locator('.passage-why').innerText(),/p9.*\.Emp/);
    await page.goto('http://guide.test/guide.html#q-1348');
    const typed=page.locator('.proof-part').nth(1);
    await typed.locator(':scope > summary').click();
    await typed.locator('.passage').first().waitFor();
    assert(await typed.locator('.passage').count()>=2);
    assert(await typed.locator('li[data-command]').count()>1);
    const typedLink=typed.locator('.step-code a').first();
    const typedName=await typedLink.innerText();
    assert.equal(await typedLink.getAttribute('target'),'_blank');
    assert((await typedLink.getAttribute('href')).endsWith('/def/'+encodeURIComponent(typedName)));
    const [opened]=await Promise.all([page.context().waitForEvent('page'),typedLink.click()]);
    await opened.locator('.cited-definition').waitFor();
    assert((await opened.locator('.cited-definition .step-code').textContent()).startsWith(typedName+' '));
    await opened.close();
    assert.equal(await typed.locator('ol').last().evaluate(o=>o.start),1+Number(await typed.locator('ol').last().locator('li').first().getAttribute('data-command')));
    const longest=graph.longest;
    assert(longest.commands.length>50);
    await page.goto('http://guide.test/guide.html#q-'+longest.line);
    const tables=page.locator('.proof-tables');
    await tables.waitFor();
    assert.equal(await tables.locator('[data-command]').count(),0);
    await tables.locator(':scope > summary').click();
    const longPart=tables.locator('.proof-part').nth(longest.part);
    await longPart.locator(':scope > summary').click();
    const longPage=longPart.locator('.command-page').last();
    await longPage.waitFor();
    assert.equal(await longPart.locator('[data-command]').count(),0);
    await longPart.getByRole('button',{name:/复制本表命令|复制本段代码/}).click();
    assert.equal(await page.evaluate(()=>window.copiedProof),longest.commands.join('\n'));
    await longPage.locator('summary').click();
    const lastCommand=longPage.locator('[data-command="'+(longest.commands.length-1)+'"] .step-code');
    assert.equal(await lastCommand.textContent(),longest.commands.at(-1));
    assert(await longPart.locator('[data-command]').count()<=50);
    await longPage.locator('summary').click();
    await lastCommand.waitFor({state:'detached'});
    const milestone=longest.groups?.at(-1);
    if(milestone&&await page.locator('.proof-conclusion').getByRole('button',{name:milestone.title,exact:true}).count()){
        await page.locator('.proof-conclusion').getByRole('button',{name:milestone.title,exact:true}).click();
        const row=longPart.locator('[data-command="'+milestone.start+'"]');
        await row.waitFor();
        assert(await row.evaluate(el=>document.activeElement===el));
    }
    await page.goto('http://guide.test/guide.html#q-777');
    const sevenPlan=page.locator('.proof-conclusion');
    await sevenPlan.getByRole('button',{name:'按素数定义验算七'}).waitFor();
    assert((await sevenPlan.innerText()).includes('交换两个因子，只做一次分类'));
    assert.equal(await page.locator('.proof-part li[data-command]').count(),0);
    await sevenPlan.getByRole('button',{name:'按素数定义验算七'}).click();
    await page.locator('.proof-part').nth(-2).locator('li[data-command="0"]').waitFor();
    await page.goto('http://guide.test/guide.html#q-780');
    await page.locator('.return[href="index.html#q-780"]').waitFor();
    const sources=page.locator('.notebook .lemma-proof>summary code.lemma-name');
    assert.deepEqual((await sources.allTextContents()).sort(),[
        'book739Le','book775L12','book775L33','book775L43','book779L2','bookInput779','bookNatLeZero','bookNatPositiveProduct'
    ]);
    assert.equal(await page.locator('.proof-part').count(),15,'素因子归纳和公倍数加一分表展示');
    await page.getByRole('searchbox',{name:'筛选本题引用'}).fill('bookInput779');
    const adjacent=page.locator('.notebook .reference-origin[href="#q-779/def/bookInput779"]');
    assert.match(await adjacent.locator('xpath=ancestor::li[1]').textContent(),/不整除 y\+1.*第 12 表 · 第 4 条命令/s);
    await adjacent.click();
    const recorded=page.locator('.cited-definition .step-code');
    await recorded.waitFor();
    assert.equal(await recorded.textContent(),'m bookInput779');
    assert.equal(await page.locator('.return').getAttribute('href'),'index.html#q-779');
    await page.locator('.navlinks a').last().click();
    await page.waitForURL('**/guide.html#q-780');
    await page.locator('.notebook .reference-intro').first().waitFor();
    const primeReading=page.locator('#solution .reading').filter({hasText:'最小因子'});
    await primeReading.first().locator('summary').click();
    assert.match(await primeReading.first().innerText(),/素因子|Prime/);
    const collapsed=page.locator('.proof-tables:not([open]) > summary');
    if(await collapsed.count())await collapsed.first().click();
    const firstUse=page.locator('button').filter({hasText:/看这条引理怎样用于第/}).first();
    const sourcePart=firstUse.locator('xpath=ancestor::details[contains(@class,"proof-part")]');
    if(!await sourcePart.evaluate(part=>part.open))await sourcePart.locator(':scope > summary').click();
    const [,sheet,row]=/第 (\d+) 表的 p(\d+)/.exec(await firstUse.innerText());
    await firstUse.click();
    const destination=page.locator('.proof-part').nth(Number(sheet)-1).locator('li[data-command="'+row+'"]');
    await destination.waitFor();
    assert(await destination.evaluate(el=>document.activeElement===el),'引理链接应当定位到实际调用的命令');
    await page.goto('http://guide.test/guide.html#q-1570');
    const fin=page.locator('.notebook .reference-entry').filter({has:page.locator('a[href="#q-1569/def/Fin"]')});
    assert.match(await fin.textContent(),/有限类型.*nat→U.*第 1 段 · 第 1 行/);
    await fin.locator('.reference-origin').click();
    assert.match(await page.locator('.cited-definition .step-code').textContent(),/^Fin\s*:=/);
    await page.goto('http://guide.test/guide.html#q-1359');
    await page.locator('.hopf-ending summary').click();
    await page.locator('.hopf-ending a[href="#q-1356"]').click();
    await page.locator('.hopf-ending:has(pre) summary').click();
    const fallback=(await page.locator('.hopf-ending pre').allTextContents()).flatMap(s=>s.split('\n'));
    assert.equal(fallback.length,17);
    assert.match(fallback[0],/^hzRetractSet :=/);
    assert.match(fallback.at(-1),/^hzHopfWitness :=/);
    await page.goto('http://guide.test/guide.html#q-1350');
    await page.locator('.return[href="index.html#q-1350"]').waitFor();
    assert.doesNotMatch(await page.locator('#solution .location').textContent(),/附录/);
    await page.goto('http://guide.test/guide.html#q-1562');
    await page.getByText('探索题的条件').waitFor();
    assert.match(await page.locator('#solution').innerText(),/布尔翻转/);
    for(const viewport of [{width:1350,height:860},{width:900,height:380},{width:960,height:300},{width:360,height:740}]){
        await page.setViewportSize(viewport);
        await page.goto('http://guide.test/guide.html#q-37');
        await page.waitForFunction(()=>document.querySelector('.return')?.getAttribute('href')==='index.html#q-37');
        const index=page.locator('#index');
        const lastGroup=index.locator('details').last();
        if(!await lastGroup.evaluate(group=>group.open))await lastGroup.locator('summary').click();
        await page.waitForFunction(()=>document.querySelector('#index > details:last-child')?.open);
        await index.scrollIntoViewIfNeeded();
        const lastEntry=lastGroup.locator('a').last();
        const destination=await lastEntry.getAttribute('href');
        await index.evaluate(node=>{node.scrollTop=node.scrollHeight;});
        const bounds=await lastEntry.evaluate(entry=>{
            const item=entry.getBoundingClientRect();
            const nav=entry.closest('nav');
            const list=nav.getBoundingClientRect();
            return {top:item.top,bottom:item.bottom,listTop:list.top,listBottom:list.bottom,height:innerHeight};
        });
        assert(bounds.top>=Math.max(0,bounds.listTop)-1 && bounds.bottom<=Math.min(bounds.height,bounds.listBottom)+1,
            `目录末项未完整显示（${viewport.width}×${viewport.height}） ${JSON.stringify(bounds)}`);
        await lastEntry.click();
        assert.equal(new URL(page.url()).hash,destination);
        await page.waitForFunction(hash=>document.querySelector('.return')?.getAttribute('href')==='index.html'+hash,destination);
        await page.locator('#solution .navlinks').waitFor();
        const details=page.locator('#solution details');
        await details.evaluateAll(items=>items.forEach(item=>{item.open=true;}));
        await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
        assert(await page.locator('#solution .navlinks').evaluate(footer=>{
            const {top,bottom}=footer.getBoundingClientRect();
            return top>=0 && bottom<=innerHeight+1;
        }),
            `攻略正文底部未完整显示（${viewport.width}×${viewport.height}）`);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.getByLabel('显示主题').selectOption('auto');
    await page.emulateMedia({colorScheme:'dark'});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
    await page.emulateMedia({colorScheme:'light'});
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='light');
    await page.evaluate(async()=>{
        const {loadBook,storeBook}=await import('/app/storage.mjs');
        const saved=await loadBook();
        saved.book.opened.push('tt-nat');
        await storeBook(saved);
    });
    for(const viewport of [{width:1350,height:860},{width:390,height:740}]){
        await page.setViewportSize(viewport);
        await page.goto(`http://guide.test/index.html?viewport=${viewport.width}#q-1031`);
        const statement='请定义一个常量 what，使得下面的定义相等成立\nwhat 0b === what 1b True';
        const target=page.locator('#target .formula').filter({hasText:'what 0b === what 1b True'});
        await target.waitFor();
        assert.equal(await target.textContent(),statement);
        assert(await target.evaluate(formula=>{
            const line=new Range();
            const text=formula.firstChild;
            line.setStart(text,text.length-'what 0b === what 1b True'.length);
            line.setEnd(text,text.length);
            return line.getBoundingClientRect().bottom<=formula.getBoundingClientRect().bottom+1;
        }),`定义 what 的等式被裁切（${viewport.width}×${viewport.height}）`);
        await page.getByRole('button',{name:'读完整题面'}).click();
        const full=page.locator('#full-statement pre');
        await full.waitFor();
        assert.equal(await full.textContent(),statement);
        await page.locator('#statement-sheet').getByRole('button',{name:'分步提示',exact:true}).click();
        assert.equal(await page.locator('#hint-pane pre.example').first().textContent(),statement);
        await page.locator('#hint-sheet .close').click();
        await page.goto('http://guide.test/guide.html#q-1031');
        const guideStatement=page.locator('#solution > .target');
        await guideStatement.waitFor();
        assert.equal(await guideStatement.textContent(),statement);
    }
    await page.goto('http://guide.test/guide.html#q-2790');
    await page.locator('#solution h1').filter({hasText:'有限小数'}).waitFor();
    assert.match(await page.locator('#solution').innerText(),/千分之三百七十五|0\.375/);
    assert.doesNotMatch(await page.locator('#solution').innerText(),/尚缺完整证明/);
    await page.goto('http://guide.test/guide.html#q-2836');
    await page.locator('#solution h1').filter({hasText:'非负分割的乘积'}).waitFor();
    assert.match(await page.locator('#solution').innerText(),/非负|0q<=m/);
    assert.doesNotMatch(await page.locator('#solution').innerText(),/2 是最大元|原式要求恰好写成积/);
    await page.goto('http://guide.test/guide.html#q-2855');
    await page.locator('.return[href="index.html#q-2855"]').waitFor();
    const reading=await page.locator('#solution').innerText();
    const [download]=await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button',{name:'下载本题分表命令'}).click()
    ]);
    assert.equal(download.suggestedFilename(),(await page.locator('#solution h1').textContent()).replace(/[<>:"/\\|?*]/g,'-')+'.txt');
    const stream=await download.createReadStream();
    const chunks=[];
    for await(const chunk of stream)chunks.push(chunk);
    const plain=Buffer.concat(chunks).toString('utf8');
    assert.match(reading,/完整证明/);
    assert.equal(await page.locator('.proof-conclusion a').filter({hasText:'bQarchForAllX'}).getAttribute('href'),
        '#q-2830/def/bQarchForAllX');
    assert.match(plain,/把第 v 项放进同一个区间/);
    assert.match(plain,/先在笔记中保留以下规则/);
    assert.match(plain,/表 1　/);
    assert.match(plain,/m bLimReverse/);
    assert.match(plain,/p2 抄自 bLimAppendForAllRSXAB/);
    assert.match(plain,/d vc\.Erp s s@r l=G l G/);
    assert.match(plain,/p2　已证引理 · 给定正误差，找出足够小的步长　bQarchForAllX/);
    await page.locator('.proof-tables > summary').click();
    const gap=page.locator('.proof-part').filter({has:page.getByText('bLimGapGiven',{exact:true})});
    await gap.locator(':scope > summary').click();
    await gap.locator('.command-page > summary').first().click();
    const fact=gap.locator('[data-command="2"] .step-meaning');
    assert.match(await fact.innerText(),/给定正误差.*由表 .*p2 提供/);
    assert.equal(await fact.locator('a').getAttribute('href'),'#q-2830/def/bQarchForAllX');
    assert.match(await gap.locator('[data-command="6"] .step-meaning').innerText(),/局部条件/);
    await page.locator('.source-group > summary').first().click();
    const numberUse=page.locator('#solution .notebook a[href*="/def/"]').first();
    const ref=await numberUse.getAttribute('href');
    await numberUse.click();
    assert.equal(new URL(page.url()).hash,ref);
    await page.locator('#solution .cited-definition').waitFor();
    assert.equal(await page.locator('#solution .cited-definition pre').textContent(),'m '+decodeURIComponent(ref.split('/def/')[1]));
    console.log('594 项攻略目录、末项与末题正文滚动、教材题目链接、搜索、逐行证明、探索题、移动布局、完整题面和跨工作台主题均通过。');
}finally{await browser.close();}

import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const browser=await chromium.launch();
const base='http://guide.test/';
const page=await browser.newPage({viewport:{width:1280,height:820},colorScheme:'light'});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
await page.context().route(base+'**',async route=>{
    const file=new URL(route.request().url()).pathname.slice(1);
    if(file==='workbench.html'){
        const body=await readFile(new URL(file,root),'utf8');
        return route.fulfill({contentType:'text/html;charset=utf-8',body:body.replace('<script type="module" src="engine/bridge.js"></script>','')});
    }
    const mime={mjs:'text/javascript',js:'text/javascript',html:'text/html',css:'text/css',json:'application/json',ttf:'font/ttf'}[file.split('.').at(-1)];
    if(!mime)return route.abort();
    return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:mime});
});
const open=async line=>{
    await page.goto(base+'guide.html#q-'+line);
    await page.locator('.return[href="index.html#q-'+String(line).split('/')[0]+'"]').waitFor();
};
// Optional slow check for changes to the course's definitions. Use the
// displayed type from each checked row, never the goal of the whole exercise.
async function checkTypes(electives){
    await page.goto(base+'workbench.html');
    const {diff,count,local}=await page.evaluate(async electives=>{
        const {loadGuide}=await import('/solutions/catalog.mjs');
        const {typeReadings}=await import('/solutions/notebook-types.mjs');
        const {experiment}=await import('/engine/tools-for.mjs');
        const {TTGui}=await import('/engine/tt/gui.js');
        const {Unlocks}=await import('/engine/unlocks.js');
        const {Core}=await import('/engine/tt/core.js');
        const {ASTParser}=await import('/engine/tt/astparser.js');
        const base=await loadGuide(),parser=new ASTParser(),diff=[];
        const g=electives?(await import('/optional/guide.mjs')).extendGuide(base):base;
        const existing=electives?(await import('/solutions/notebook-local-types.mjs')).localTypes:new Map();
        const setup=new Map();
        const gui=new TTGui(false,true),gate=Object.assign(new Unlocks(),{ttGui:gui,rewards:[]});
        const questions=new Map([...g.library.byId.values()].map(q=>[q.sourceLine,q]));
        const declarations=new Map(),needed=new Set();
        function include(name){
            if(needed.has(name))return;
            needed.add(name);
            for(const dep of declarations.get(name).uses)include(dep);
        }
        let count=0;
        for(const line of g.order){
            const q=questions.get(line),recipe=g.records[line];
            if(!q.kind.startsWith('t')||experiment(q)||!recipe.sections)continue;
            for(const tool of recipe.tools||[]){
                if(gate.rewards.includes(tool))continue;
                gate.rewards.push(tool);
                if(/^(tt|ttrans|pred_succ|succ_pred|LEM|disable)/.test(tool))gate.grant(tool);
            }
            gui.updateTypeList(gui.unlockedTypes);
            Core.timeout=recipe.budget??10000;
            for(const part of [{commands:q.setup??[]},...recipe.sections])for(const cmd of part.commands){
                if(!cmd.includes(':='))continue;
                if(part.commands===q.setup){
                    const name=cmd.split(' := ')[0];
                    if(setup.has(name)){
                        if(setup.get(name)!==cmd)throw Error('题面定义冲突 '+name);
                        continue;
                    }
                    setup.set(name,cmd);
                }
                gui.updateInhabitList();
                const input=gui.getInhabitatArray().at(-1);
                input.value=cmd;input.onblur({batch:true});
                const ast=input.verifiedAst;
                if(!ast)throw Error(line+' '+input.parentElement.textContent.slice(-300));
                const name=ast.nodes[0].name;
                if(part.commands===q.setup)continue;
                const type=parser.stringify(ast.nodes[0].checked??ast.checked);
                const uses=[...Core.getFreeVars(ast.nodes[1])].filter(k=>declarations.has(k));
                if(declarations.has(name))throw Error('重复定义 '+name);
                declarations.set(name,{type,uses});
                if(!g.consumers.get(line)?.has(name))continue;
                include(name);
                if((!electives||typeReadings.has(name))&&typeReadings.get(name)?.signature!==type)diff.push({line,name,type});
                count++;
            }
        }
        const local=[...declarations].filter(([name])=>needed.has(name)&&!typeReadings.has(name)&&!existing.has(name))
            .map(([name,{type}])=>[name,type]);
        return {diff,count,local};
    },electives);
    assert(count>0);
    assert.deepEqual(diff,[]);
    const url=new URL(electives?'optional/guide-types.mjs':'solutions/notebook-local-types.mjs',root);
    const source=(electives?'// Generated by tools/solutions/check-guide-references.mjs --write-elective-types\n':'// 仅列出前题证明依赖的局部定义。更新命令见 tools/solutions/check-guide-references.mjs --write-local-types\n')+
        'export const localTypes=new Map([\n'+local.map(row=>'    '+JSON.stringify(row)+',').join('\n')+'\n]);\n';
    if(process.argv.includes(electives?'--write-elective-types':'--write-local-types'))await writeFile(url,source);
    assert.equal((await readFile(url,'utf8')).replace(/\r\n/g,'\n'),source,'局部定义的类型已变化');
    console.log('用类型工作台复核 '+count+' 个跨题定义和 '+local.length+' 个局部定义的类型。');
}
try{
    if(process.argv.some(a=>a==='--types'||a==='--write-local-types'))await checkTypes(false);
    if(process.argv.some(a=>a==='--elective-types'||a==='--write-elective-types'))await checkTypes(true);
    await open(780);
    const target=page.locator('.cited-definition .step-code');
    const back=page.locator('#citation-back');
    const inline=page.locator('.sources .lemma-proof[data-lemma="book775L43"]');
    await inline.locator('xpath=ancestor::details[contains(@class,"source-group")]/summary').click();
    await inline.locator(':scope > summary .lemma-name').click();
    const mention=inline.locator('.lemma-body > .lemma-cites button').first();
    await mention.click();
    const dep=inline.locator('.lemma-prerequisite[open]');
    await dep.locator('li[data-command]').first().waitFor();
    assert.equal(await dep.getAttribute('data-lemma'),await mention.locator('code').textContent());
    await dep.locator('.lemma-back').click();
    assert(await mention.evaluate(el=>document.activeElement===el));
    assert.equal(new URL(page.url()).hash,'#q-780');
    assert.equal(await inline.locator('.lemma-prerequisites[open]').count(),0);
    await inline.locator(':scope > summary').click();
    const firstUse=inline.locator('xpath=ancestor::li[1]').locator('.reference-use');
    await firstUse.click();
    await target.waitFor();
    assert.equal(await target.textContent(),'d book775L43');
    assert.match(await page.locator('#citation-location').textContent(),/第 14 表 · p1\b/);
    const useHash=new URL(page.url()).hash;
    const oldTop=await page.evaluate(()=>scrollY);
    await target.locator('a').click();
    await page.waitForURL('**/guide.html#q-775/def/book775L43');
    assert.equal(await target.textContent(),'m book775L43');
    await back.click();
    await page.waitForURL('**/guide.html'+useHash);
    await target.locator('a').waitFor();
    assert(await target.locator('a').evaluate(a=>document.activeElement===a));
    assert(Math.abs(oldTop-await page.evaluate(()=>scrollY))<=1,'返回后跳到了别处');
    await page.goBack();
    await page.waitForFunction(()=>document.activeElement?.matches('.reference-use'));
    assert.equal(new URL(page.url()).hash,'#q-780');

    // A metarule, a recording after several propositions, and the p0
    // following a recording each have a different display position.
    const generated=await page.evaluate(async()=>{
        const {loadGuide}=await import('/solutions/catalog.mjs'),g=await loadGuide();
        for(const line of g.order)for(const part of g.records[line].sections||[]){
            const cmd=part.commands.find(c=>c.startsWith('mcpt '));
            if(cmd)return {line,cmd};
        }
    });
    if(generated){
        await open(generated.line+'/def/'+generated.cmd.split(' ').at(-1));
        assert.equal(await target.textContent(),generated.cmd);
    }
    await open(779);
    const own=page.locator('.proof-part').last();
    await page.locator('.proof-tables').evaluate(d=>d.open=true);
    await own.evaluate(d=>d.open=true);
    const same=own.locator('.step-code a[href="#q-779/def/bookInput779"]');
    await same.click();
    assert.equal(await target.textContent(),'m bookInput779');
    assert.match(await page.locator('#citation-location').textContent(),/第 12 表 · 第 4 条命令/);
    await back.click();
    await same.waitFor();
    assert(await same.evaluate(a=>a===document.activeElement&&a.closest('li').value===0));

    await page.setViewportSize({width:360,height:740});
    await page.emulateMedia({colorScheme:'dark'});
    await open(2855);
    const groups=page.locator('.sources details.source-group');
    assert(await groups.count()>3);
    assert.equal(await page.locator('.source-group[open]').count(),0);
    await groups.first().locator(':scope > summary').click();
    const filter=page.getByLabel('筛选本题引用');
    await filter.fill('正误差');
    const filtered=page.locator('.sources .reference-origin:visible');
    assert.equal(await filtered.count(),1);
    assert.equal(await filtered.getAttribute('href'),'#q-2830/def/bQarchForAllX');
    await filtered.click();
    await target.waitFor();
    assert.equal(await target.textContent(),'m bQarchForAllX');
    assert(await back.evaluate(b=>b.getBoundingClientRect().top>=0&&b.getBoundingClientRect().bottom<=innerHeight));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await back.click();
    await filtered.waitFor();
    assert.equal(await filter.inputValue(),'正误差');
    assert(await filtered.evaluate(a=>a===document.activeElement));
    await filter.clear();
    assert(await groups.first().evaluate(group=>group.open));
    assert.equal(await page.locator('.source-group[open]').count(),1);
    await filter.fill('bIn4');
    await page.locator('.source-group:visible .reference-entry:visible .long-signature > summary').click();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await filter.clear();

    await open('2855/def/bLimGapGiven');
    assert.equal(await target.textContent(),'m bLimGapGiven');
    assert(await target.evaluate(code=>{
        const rect=code.getBoundingClientRect();
        return rect.top>=document.querySelector('#citation-bar').getBoundingClientRect().bottom&&rect.bottom<=innerHeight;
    }),'长录制式应从命令开始显示');

    await open(1348);
    const typed=page.locator('.proof-part').nth(1);
    await typed.evaluate(d=>d.open=true);
    const typedLink=typed.locator('.step-code a').first();
    const [popup]=await Promise.all([page.waitForEvent('popup'),typedLink.click()]);
    await popup.locator('.cited-definition').waitFor();
    await Promise.all([popup.waitForEvent('close'),popup.locator('#citation-back').click()]);
    assert(await typed.evaluate(d=>d.open));

    // Check the displayed data against the current continuous order,
    // after all aliases, hoisted recordings and repeated rows are resolved.
    const report=await page.evaluate(async()=>{
        const {loadGuide}=await import('/solutions/catalog.mjs');
        const {proofPlans}=await import('/solutions/proof-plan.mjs');
        const {recordedRule}=await import('/solutions/classic-commands.mjs');
        const {typeReadings}=await import('/solutions/notebook-types.mjs');
        const {localTypes}=await import('/solutions/notebook-local-types.mjs');
        const typedDependencies=new Set(),formalProofs=new Set(),formalParts=new Map();
        const {typeReferences}=await import('/solutions/continuous-type.mjs');
        const {RuleParser}=await import('/engine/fs/metarule.js');
        const parser=new RuleParser();
        const guide=await loadGuide(),plans=proofPlans(guide);
        for(const plan of plans.values())if(plan.formal)for(const u of plan.units){
            const key=u.sheet.commands.map(recordedRule).find(Boolean);
            if(key)formalParts.set(key,u.sheet);
        }
        // Refutations are excluded from automatic completion. Build a
        // separate notebook for the one supplying a later lemma.
        const line=1375,appendix=guide.records[line];
        const question=[...guide.library.byId.values()].find(q=>q.sourceLine===line);
        const refutation=proofPlans({...guide,order:[...guide.stepByLine.keys(),line],
            stepByLine:new Map(guide.stepByLine).set(line,{question}),
            records:{...guide.records,[line]:{...appendix,complete:true,sections:appendix.sections??appendix.partialSections}}
        }).get(line);
        for(const [from,to,names] of [
            [1570,1572,['bkSumAssoc','bkSumZero']],
            [1578,1580,['bkNewInput','bkNoInput']],
            [1578,1582,['bkOnePoint']]
        ]){
            for(const name of names){
                if(!guide.records[to].imports.some(r=>r.name===name&&r.line===from))
                    throw Error('有限类型的例题应先给出定义 '+name);
            }
        }
        const used=new Set(),targets=new Map(),stats={inline:0,planned:0,longestChain:0,questions:0,formal:0,types:0,gateOnly:0,upstream:0};
        const leaves=([name,...children])=>children.length?children.flatMap(leaves):[name];
        const links=selector=>[...document.querySelectorAll(selector)];
        const show=async d=>{
            await new Promise(resolve=>{d.addEventListener('toggle',resolve,{once:true});d.open=true;});
        };
        for(const line of guide.order){
            const r=guide.records[line],refs=(r.imports||[]).filter(ref=>ref.line!==line);
            if(!refs.length)continue;
            const hash='#q-'+line;
            if(location.hash!==hash)await new Promise(resolve=>{
                window.addEventListener('hashchange',resolve,{once:true});location.hash=hash;
            });
            stats.questions++;
            const entries=links('.sources .reference-entry');
            if(entries.length!==refs.length)throw Error('直接引用数量不符 '+line);
            const fail=(what,name)=>{throw Error(line+' '+name+' '+what);};
            for(const {name,line:from} of refs){
                const href='#q-'+from+'/def/'+encodeURIComponent(name);
                const entry=entries.find(node=>node.querySelector('.reference-origin')?.hash===href);
                if(!entry)fail('缺少出处',name);
                const label=entry.querySelector('strong').textContent;
                if(!/[\u3400-\u9fff]/.test(label)||/教材\s*\d|第\s*\d+\s*题/.test(label))fail('含义不明 '+label,name);
                const origin=guide.records[from],parts=origin.sections||origin.partialSections;
                const declares=cmd=>recordedRule(cmd)===name||cmd.includes(':=')&&cmd.split(/\s*:=/,1)[0]===name;
                const i=parts.findIndex(p=>p.commands.some(declares)),p=parts[i],j=p.commands.findIndex(declares);
                if(!targets.has(href)){
                    const proof=entry.querySelector('.lemma-proof');
                    if(proof?.dataset.lemma!==name||proof.querySelector('.lemma-body'))fail('展开前的引理',name);
                    await show(proof);
                    const body=proof.querySelector('.lemma-body');
                    if(!body||location.hash!==hash)fail('没有在本题打开证明',name);
                    await Promise.all([...body.querySelectorAll(':scope > .command-page')].map(show));
                    const rows=[...body.querySelectorAll('li[data-command] .step-code')].map(e=>e.textContent);
                    const expected=p.commands.slice(p.commands[j].startsWith('m ')?0:j,j+1);
                    if(JSON.stringify(rows)!==JSON.stringify(expected))fail('展开的命令超出录制或定义范围',name);
                    const deck=body.querySelector('.lemma-prerequisites');
                    if(deck)await show(deck);
                    const keys=[...body.querySelectorAll('.lemma-prerequisite')].map(d=>d.dataset.lemma);
                    if(new Set(keys).size!==keys.length||keys.includes(name))fail('重复展开',name);
                    if(recordedRule(p.commands[j])){
                        formalProofs.add(name);
                        const jobs=[];
                        for(const panel of deck?.querySelectorAll('.lemma-prerequisite')||[]){
                            const key=panel.dataset.lemma;
                            if(formalProofs.has(key))continue;
                            formalProofs.add(key);
                            const part=formalParts.get(key);
                            if(!part)fail('前置规则没有来源',key);
                            jobs.push((async()=>{
                                await show(panel);
                                const end=part.commands.findIndex(c=>recordedRule(c)===key);
                                const conclusion=part.results[end].replace(/^录得\s+/,'');
                                if(panel.querySelector('.lemma-signature')?.textContent!==conclusion)
                                    fail('前置规则的结论不符',key);
                                await Promise.all([...panel.querySelectorAll(':scope > .command-page')].map(show));
                                const input=[...panel.querySelectorAll('li[data-command] .step-code')].map(e=>e.textContent);
                                if(JSON.stringify(input)!==JSON.stringify(part.commands.slice(0,end+1)))
                                    fail('前置规则的录制步骤不完整',key);
                            })());
                        }
                        await Promise.all(jobs);
                    }
                    if(!recordedRule(p.commands[j])&&deck){
                        const pending=[];
                        for(const panel of deck.querySelectorAll('.lemma-prerequisite')){
                            const key=panel.dataset.lemma;
                            if(typedDependencies.has(key))continue;
                            typedDependencies.add(key);
                            pending.push(show(panel).then(()=>{
                                const type=typeReadings.get(key)?.signature||localTypes.get(key);
                                if(!type||panel.querySelector('.lemma-signature')?.textContent!==type)
                                    fail('前置定义的类型不符',key);
                                const rows=panel.querySelectorAll('li[data-command] .step-code');
                                if(rows.length!==1||rows[0].textContent.split(/\s*:=/,1)[0]!==key)
                                    fail('前置定义不是所选的那一行',key);
                            }));
                        }
                        await Promise.all(pending);
                    }
                    // Independent cross-check against the workbench replay planner.
                    const key=u=>u.name||u.sheet?.commands.map(recordedRule).find(Boolean);
                    const unit=(from===refutation.q.sourceLine?refutation:plans.get(from))?.units.find(u=>u.line===from&&key(u)===name);
                    if(unit){
                        const needed=new Set();
                        const visit=u=>{
                            for(const d of u.deps){
                                if(!keys.includes(key(d))||u!==unit&&keys.indexOf(key(d))>=keys.indexOf(key(u)))
                                    fail('前置依赖顺序有误 '+key(d)+' → '+key(u),name);
                                if(!needed.has(d)){needed.add(d);visit(d);}
                            }
                        };
                        visit(unit);
                        if(needed.size!==keys.length)fail('额外引入了不相关的证明 '+keys.filter(k=>![...needed].some(d=>key(d)===k)),name);
                        stats.planned++;
                    }else fail('缺少对照的证明',name);
                    stats.longestChain=Math.max(stats.longestChain,keys.length);
                    stats.inline++;
                }
                targets.set(href,{i,j,cmd:p.commands[j]});
                const formal=!!recordedRule(p.commands[j]);
                if(formal)stats.formal++;
                else{stats.types++;used.add(name);}
                const signature=formal?p.results[j].replace(/^录得\s+/,''):typeReadings.get(name)?.signature;
                if(!signature||entry.querySelector('.reference-formula').textContent!==signature)fail('结论或类型不符',name);
                const where=formal?'第 '+(i+1)+' 表 · 第 '+(j+1)+' 条命令':'第 '+(i+1)+' 段 · 第 '+(j+1)+' 行';
                if(entry.querySelector('.reference-place').textContent!==where)fail('录制或定义行号不符',name);
                const use=entry.querySelector('a.reference-use');
                if(!use){if(formal)fail('推理表没有引用',name);stats.gateOnly++;continue;}
                const [,sheet,row]=use.hash.match(/\/use\/(\d+)\/(\d+)$/);
                const call=r.sections[sheet].commands[row];
                if(formal?!leaves(parser.parse(call.split(' ')[1])).includes(name):!typeReferences(call).has(name))fail('调用位置不符',name);
            }
            const path=document.querySelector('.reference-path');
            await show(path);
            const plan=plans.get(line);
            if(plan){
                const expected=plan.units.filter(u=>u.line!==line).map(u=>{
                    const name=u.name||u.sheet.commands.map(recordedRule).find(Boolean);
                    return '#q-'+u.line+'/def/'+encodeURIComponent(name);
                });
                await Promise.all(links('.reference-path li details').map(show));
                const actual=links('.reference-path .reference-origin').map(a=>a.hash);
                if(actual.join()!==expected.join())fail('上游证明未按实际所用的表或行列出','');
                stats.upstream+=actual.length;
            }
        }
        for(const [hash,{i,j,cmd}] of targets){
            await new Promise(resolve=>{
                window.addEventListener('hashchange',resolve,{once:true});location.hash=hash;
            });
            const row=links('.proof-part')[i]?.querySelector('.cited-definition');
            if(!row||+row.dataset.command!==j||row.querySelector('.step-code').textContent!==cmd||
                row!==document.activeElement||!row.checkVisibility())throw Error('跳转未定位到原命令 '+hash);
        }
        for(const name of localTypes.keys())if(!typedDependencies.has(name))throw Error('未显示局部定义 '+name);
        return {...stats,signatures:used.size,localSignatures:localTypes.size,formalProofs:formalProofs.size,destinations:targets.size};
    });
    assert.equal(report.inline,report.destinations);
    assert.equal(report.planned,report.inline);
    assert.deepEqual(errors,[]);
    console.log('跨题引用、上游表与定义、同题跳转、连续返回、移动端筛选、新标签回查均通过。',report);
}finally{await browser.close();}

// Run from the repository root. --records tmp/num-new-records.json overlays
// individual exercises without writing the shared classic walkthroughs.
// --original keeps the workbook and grants but loads the old deduction engine.
// --literal also retains the old real integer literal (0r uses 0 instead of 0q).
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {RuleParser} from '../../guided/engine/fs/metarule.js';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {classicSourcePlans,continuousClassic} from '../../guided/solutions/continuous-classic.mjs';
import {recordedRule} from '../../guided/solutions/classic-commands.mjs';
import {planGuideRoute} from '../../guided/solutions/proof-route.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary,chapters} from '../../guided/course/library.mjs';
import {numberStages} from '../../guided/solutions/number-outline.mjs';
import {numberNotes} from '../../guided/solutions/number-notes.mjs';
import {numberLabels} from '../../guided/solutions/number-labels.mjs';
import {passages} from '../../guided/solutions/passages/index.mjs';
import numberReadings from '../../guided/solutions/passages/numbers.mjs';

const args=process.argv.slice(2);
const original=args.includes('--original')||args.includes('--literal');
const standalone=args.includes('--standalone');
const root=new URL('../../guided/',import.meta.url);
const read=async name=>JSON.parse(await readFile(new URL(name+'.json',root),'utf8'));
const [catalog,rewards,book,partials,...types]=await Promise.all([
    'data/catalog','data/rewards','content/classic-walkthroughs',
    'solutions/types/type-partials',...typeSolutionFiles.map(id=>'solutions/types/'+id)
].map(read));
if(args.includes('--records'))Object.assign(book,JSON.parse(await readFile(args[args.indexOf('--records')+1],'utf8')));
const library=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const solutions=assembleSolutions(types,partials,book);
const editorial=chapters.flatMap(ch=>library.byChapter.get(ch.id)
    .flatMap(section=>groupSpecs[section.id].flatMap(group=>group.lines)));
const route=planGuideRoute({library,rewards,solutions,order:editorial});
const entries=route.steps.filter(s=>book[s.sourceLine]).map(({sourceLine:line,question:q})=>({line,q,recipe:solutions[line]}));
const origins=new Map();
const plans=continuousClassic(entries,(sheet,line,i)=>origins.set(sheet,{line,i}));
const order=entries.map(e=>e.line).filter(line=>line>=2785);
assert.equal(order.length,39);

// Check complete standalone proofs even when the continuous route has
// imported the offending lemma, or an earlier exercise already had dR<=.
function checkRealOrder(){
    const parser=new RuleParser();
    const usesOrder=([id,...children])=>id==='dR<='||children.some(usesOrder);
    let earned=false;
    for(const step of route.steps){
        const line=step.sourceLine;
        if(step.purchases.some(p=>p.grants.includes('dR<=')))earned=true;
        if(line>=2785&&book[line]){
            const declared=book[line][0].tools.flat().includes('dR<=');
            if(declared)assert(earned,line+' 尚未取得实数次序');
            for(const part of book[line])for(const cmd of part.commands){
                if(!cmd.startsWith('d ')||!cmd.includes('dR<='))continue;
                if(usesOrder(parser.parse(cmd.split(' ')[1]))){
                    assert(declared,line+' / '+part.title+' 未声明 dR<= / '+cmd);
                }
            }
        }
        if(step.grants.includes('dR<='))earned=true;
    }
}
checkRealOrder();

// Check both views before invoking the workbench. Reused tables belong to
// their first recording, even when the standalone copy has a different index.
function checkReadings(){
    const originals=classicSourcePlans(entries);
    const keys=new Set(Object.keys(numberReadings)),known=new Map();
    let groups=0,links=0,recordings=0;
    const checkNames=(sheet,earlier)=>{
        for(const [name] of (sheet.why??'').matchAll(/\bb(?:Read[ZQ]|[A-Z]\w*(?:Given|ForAll[A-Z]+|Implies))\b/g)){
            assert(earlier.has(name),'说明引用了尚未录制的引理 '+name+' / '+sheet.title);
        }
    };
    for(const [line,plan] of plans){
        if(line<2785){
            for(const ref of plan.exports){
                assert(plan.sections.some(s=>s.commands.some(c=>recordedRule(c)===ref.name)),ref.name);
                known.set(ref.name,line);
            }
            continue;
        }
        const {sections,imports}=plan;
        for(const ref of imports)assert.equal(known.get(ref.name),ref.line,line+' / '+ref.name);
        const stages=numberStages(sections);
        assert.equal(stages[0].index,0);
        for(const [i,s] of stages.entries()){
            assert(s.index<sections.length&&(!i||s.index>stages[i-1].index),line+' / '+s.title);
        }
        for(const [i,part] of sections.entries()){
            const key=line+'.'+i;
            for(const source of part.numberSources??[i])keys.delete(line+'.'+source);
            checkNames(part,known);
            const name=part.commands.at(-1).match(/^m (\S+)$/)?.[1];
            if(name){
                assert(!known.has(name),'重复录制 '+name);
                assert(numberLabels[name],key+' / '+name);
                known.set(name,line);
                recordings++;
            }
            const notes=passages(line,i,part);
            if(!notes.length)assert(part.commands.length<=20&&part.why?.trim(),key);
            else assert.equal(notes[0].start,0,key);
            for(const [j,note] of notes.entries()){
                const end=notes[j+1]?.start??part.commands.length;
                assert(note.title.trim()&&note.why.trim()&&end>note.start&&end-note.start<=20,key+' / '+note.title);
                for(const [,n] of note.why.matchAll(/\bp(\d+)\b/g)){
                    assert(part.commands[n]&&!part.commands[n].startsWith('m '),key+' / p'+n);
                    links++;
                }
                groups++;
            }
        }
        const local=new Set();
        for(const part of book[line]){
            checkNames(part,local);
            const name=part.commands.at(-1).match(/^m (\S+)$/)?.[1];
            if(name)local.add(name);
            const origin=origins.get(part);
            assert(origin&&order.includes(origin.line)&&order.indexOf(origin.line)<=order.indexOf(line),line+' / '+part.title);
            const source=originals.get(origin.line).sections[origin.i];
            assert.deepEqual(source.results.slice(0,part.results.length),part.results,line+' / '+part.title);
        }
    }
    assert.equal(keys.size,0,'说明没有对应表 '+[...keys].join(', '));
    console.log('数系段落',groups,'行号引用',links,'录制',recordings);
}
if(args.includes('--static'))checkReadings();
const selected=new Set(args.filter(x=>/^\d+$/.test(x)).map(Number));
if(!selected.size)for(const line of order)selected.add(line);
for(const line of selected)assert(order.includes(line),String(line));
if(!standalone)for(const line of selected)for(const ref of plans.get(line).imports)selected.add(ref.line);
const cases=[];
for(const line of [...plans.keys()].filter(line=>selected.has(line))){
    const q=catalog.find(q=>q.sourceLine===line);
    const {sections,imports}=standalone?{sections:book[line],imports:[]}:plans.get(line);
    if(line>=2785&&!standalone&&sections.length>8)assert(numberStages(sections).length<=8,'缺少提纲 '+line);
    const notes=numberNotes(sections,imports);
    for(const [i,part] of sections.entries()){
        if(!part.commands.at(-1).endsWith('Given'))continue;
        for(const [j,cmd] of part.commands.entries()){
            if(!cmd.startsWith('hyp '))break;
            const note=notes[i][j];
            assert(note?.text&&!note.text.includes('undefined'),line+' / '+part.title+' p'+j);
            if(note.name){
                assert(note.supply>i,line+' / '+note.name);
                if(note.source.index!=null)assert(note.source.index<i,line+' / '+note.name);
                else assert(imports.some(ref=>ref.line===note.source.line&&ref.name===note.name),note.name);
                assert.equal(sections[note.supply].results[j],part.results[j]);
            }
        }
    }
    cases.push({q,sections,imports,tools:book[line].flatMap(s=>s.tools?.flat()||[])});
}
console.log(args.includes('--literal')?'literal':original?'original + real literal':'guided',
    standalone?'standalone':'continuous',cases.length,cases.flatMap(x=>x.sections.flatMap(s=>s.commands)).length);
if(args.includes('--static'))process.exit(0);

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
try{
    const page=await browser.newPage();
    const html=(await readFile(new URL('workbench.html',root),'utf8'))
        .replace('<script type="module" src="engine/bridge.js"></script>','');
    await page.route('http://numbers.test/**',async route=>{
        const file=new URL(route.request().url()).pathname.slice(1);
        if(!file)return route.fulfill({body:html,contentType:'text/html;charset=utf-8'});
        if(!/^[\w./-]+\.m?js$/.test(file))return route.abort();
        const contentType='text/javascript;charset=utf-8';
        if(original&&/^engine\/fs\/(formalsystem|astmgr|assertion)\.js$/.test(file)){
            let body=await readFile(new URL('../original/deductrium-main/js/'+file.slice(7),root),'utf8');
            if(!args.includes('--literal'))body=body.replace('x<=${num}&~x=${num}','x<=${num}q&~x=${num}q');
            return route.fulfill({body,contentType});
        }
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType});
    });
    await page.goto('http://numbers.test/');
    await page.evaluate(async()=>{
        const {createClassicGUI}=await import('/engine/classic-editor.js');
        const {ClassicSheets}=await import('/engine/classic-sheets.js');
        const {Unlocks}=await import('/engine/unlocks.js');
        const template=document.body.cloneNode(true);
        let gui,fs,sheets,unlock,grants,origins,recorded,times;
        window.runNumber=({q,sections,imports,tools},reset)=>{
            if(reset||!gui){
                document.body.replaceWith(template.cloneNode(true));
                gui=createClassicGUI(false);
                fs=gui.formalSystem;
                sheets=new ClassicSheets(gui,null,()=>{});
                unlock=Object.assign(new Unlocks(),{fsGui:gui});
                grants=new Set();
                origins=new Map();
                const add=fs.addMacro;
                fs.addMacro=function(...args){
                    if(args[1]==='录制*')recorded=gui.getProps().slice();
                    return add.apply(this,args);
                };
                let busy=false;
                for(const method of ['generateDeduction','deduct','addHypothese','addMacro']){
                    const run=fs[method];
                    fs[method]=function(...args){
                        if(busy||!times)return run.apply(this,args);
                        busy=true;
                        const start=performance.now();
                        try{return run.apply(this,args);}
                        finally{
                            const dt=performance.now()-start;
                            times.core+=dt;
                            if(dt>=30)times.slow.push([Math.round(dt),method,args[0]?.deductionIdx??args[0]?.name??args[0]]);
                            busy=false;
                        }
                    };
                }
            }
            for(const id of tools)if(!grants.has(id)){
                grants.add(id);
                unlock.rewards=[...grants];
                unlock.grant(id);
            }
            if(Boolean(gui.getDeduction('dR<='))!==grants.has('dR<=')){
                throw Error(q.sourceLine+' 实数次序与独立授权不符');
            }
            for(const {name,line} of imports)if(origins.get(name)!==line||!gui.getDeduction(name))throw Error('缺少前题 '+name);
            const line=q.sourceLine,now=()=>performance.now(),tight=t=>gui.cmd.astparser.stringifyTight(t);
            const start=now();
            times={line,rows:0,core:0,slow:[],max:0};
            for(const [i,part] of sections.entries()){
                sheets.add();
                recorded=null;
                const last=part.commands.at(-1),name=last.startsWith('m ')?last.slice(2):last.startsWith('mcpt ')?last.split(' ').at(-1):null;
                if(name&&origins.has(name))throw Error('重复录制 '+name);
                gui.actionInput.value=part.commands.join('\n');
                const t=now();
                gui.cmd.actionInputKeydown({key:'Enter',preventDefault(){}});
                const elapsed=now()-t;
                if(elapsed>times.max)Object.assign(times,{max:elapsed,part:name||part.title});
                const rows=recorded||gui.getProps();
                const fail=why=>{throw Error(line+' / '+i+' / '+part.title+' / '+why+' / '+gui.hintText.textContent.slice(0,300));};
                if(gui.actionInput.value.trim()||gui.cmd.cmdBuffer.includes('## error')||rows.length!==part.commands.length-Number(!!name))fail('输入失败 p'+rows.length);
                for(const [j,row] of rows.entries())if(tight(row.value)!==part.results[j])fail(part.commands[j]+' 得到 '+tight(row.value));
                if(name){
                    const rule=gui.getDeduction(name);
                    if(!rule||'录得 '+tight(rule.value)!==part.results.at(-1))fail(name);
                    origins.set(name,line);
                }
                times.rows+=part.commands.length;
            }
            if(sections.at(-1).results.at(-1).replace(/^录得 /,'')!==tight(gui.cmd.astparser.parse(q.target)))throw Error('末行 '+line);
            const check=now();
            if(!sheets.check(q))throw Error('验题 '+line);
            times.gate=now()-check;
            times.total=now()-start;
            const result=times;
            times=null;
            if(sheets.check({...q,id:'bad'+line,target:q.kind==='p'?'0q=1q':'0q=0q⊢0q=1q'}))throw Error('错误目标通过 '+line);
            return result;
        };
    });
    for(const item of cases){
        const result=await page.evaluate(([item,reset])=>window.runNumber(item,reset),[item,standalone]);
        console.log(JSON.stringify(result));
    }
}finally{await browser.close();}

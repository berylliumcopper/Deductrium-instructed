// Exercise exactly what the reader copies, including sheet boundaries, parser
// state between inputs, macro names and the goal checked by the workbench.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {installProfiler,referenceSource} from '../engine/profile-core.mjs';
import {fileURLToPath} from 'node:url';
import {guide,questions as catalog,proofs as examples} from '../fixtures/continuous-guide.mjs';
import {initialTools,hasProofTool} from '../../guided/course/proof-unlocks.mjs';

const root=new URL('../../guided/',import.meta.url);
const read=async file=>readFile(new URL(file,root),'utf8');
// A tool may be sold, earned by other proofs, or included in a stronger
// tool. Check the actual wallet before the step, even for a single example.
const available=new Set(initialTools),before=new Map();
for(const step of guide.route.steps){
    for(const p of step.purchases)for(const id of p.grants)available.add(id);
    before.set(step.sourceLine,new Set(available));
    for(const id of step.grants)available.add(id);
}
const markup=(await read('workbench.html')).replace('<script type="module" src="engine/bridge.js"></script>','');
const selected=new Set(process.argv.slice(2).filter(id=>/^\d+$/.test(id)).map(Number));
const reference=process.argv.includes('--reference-core');
const profile=reference||process.argv.includes('--profile-core');
if(profile&&!selected.size)throw Error('内核对照需要指定单独验算的题号');
const layout=process.argv.includes('--layout');
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
try{
    const page=await browser.newPage();
    await page.route('http://classic.test/**',async route=>{
        const file=new URL(route.request().url()).pathname.slice(1);
        if(!file)return route.fulfill({body:markup,contentType:'text/html;charset=utf-8'});
        if(!/\.(m?js)$/.test(file))return route.abort();
        const body=reference&&await referenceSource(file);
        if(body)return route.fulfill({body,contentType:'text/javascript;charset=utf-8'});
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:'text/javascript'});
    });
    await page.goto('http://classic.test/');
    if(profile){
        console.log('CORE '+(reference?'reference':'guided'));
        await page.evaluate(installProfiler);
    }
    if(profile||process.argv.includes('--timing'))page.on('console',message=>{if(message.text().startsWith('TIMING '))console.log(message.text());});
    await page.evaluate(async()=>{
        const {createClassicGUI,attachClassicEditor}=await import('/engine/classic-editor.js');
        const {ClassicSheets}=await import('/engine/classic-sheets.js');
        const {Unlocks}=await import('/engine/unlocks.js');
        const {experiment}=await import('/engine/tools-for.mjs');
        const template=document.body.cloneNode(true);
        for(const [tool,command,goal] of [
            ['dQn','dQ0.375','0.375=Q((+375,+1000))'],
            ['dRn','dR3','3r={x@Q|x<=3q&~x=3q}'],
            ['dRn','dR0','0r={x@Q|x<=0q&~x=0q}'],
            ['dQn','dQ0.00','0.00=Q((+0,+100))']
        ]){
            document.body.replaceWith(template.cloneNode(true));
            const gui=createClassicGUI(false);
            const unlock=Object.assign(new Unlocks(),{fsGui:gui,rewards:[]});
            const sheets=new ClassicSheets(gui,null,()=>{});
            if(gui.getDeduction(command))throw Error('常量提前开放 '+command);
            unlock.grant(tool);
            if(gui.getDeduction('dQ*')||gui.getDeduction('dR*1'))throw Error('常量权限意外开放乘法');
            gui.actionInput.value='d '+command;
            gui.cmd.actionInputKeydown({key:'Enter'});
            if(!sheets.check({kind:'p',id:command,target:goal})||sheets.check({kind:'p',id:command+'wrong',target:'0q=1q'}))throw Error('常量验题失败 '+command+' '+gui.hintText.textContent);
            unlock.grant('dQ*');
            if(!gui.getDeduction('dQ*'))throw Error('未取得有理数乘法');
        }
        window.checkGuideProof=({q,sections,tools,support,layout})=>{
            document.body.replaceWith(template.cloneNode(true));
            const gui=createClassicGUI(false);
            const unlock=Object.assign(new Unlocks(),{fsGui:gui,rewards:tools});
            for(const id of tools)unlock.grant(id);
            for(const rule of support)unlock.addRule(rule);
            const room=experiment(q);
            if(room)gui.cmd.addWrongDeduction(room==='apn5'?'apn5x':'asepx');
            if(layout)attachClassicEditor(gui,{creative:false});
            const sheets=new ClassicSheets(gui,null,()=>{});
            let recordedRows;
            const record=gui.formalSystem.addMacro;
            gui.formalSystem.addMacro=function(...args){
                if(args[1]==='录制*')recordedRows=gui.getProps().slice();
                return record.apply(this,args);
            };
            const measured=window.profileCore?.(gui.formalSystem,['deduct','generateDeduction','addHypothese','addMacro']);
            const start=performance.now();
            let slow=0,partTitle,rowsChecked=0;
            for(const [i,part] of sections.entries()){
                if(i)sheets.add();
                recordedRows=null;
                const count=part.commands.filter(c=>/^(d|hyp) /.test(c)).length;
                const inputs=q.sourceLine===208?part.commands:[part.commands.join('\n')];
                const t=performance.now();
                for(const input of inputs){
                    gui.actionInput.value=input;
                    gui.cmd.actionInputKeydown({key:'Enter'});
                }
                const elapsed=performance.now()-t;
                if(elapsed>slow){slow=elapsed;partTitle=part.title;}
                rowsChecked+=part.commands.length;
                const rows=recordedRows||gui.getProps();
                if(rows.length!==count||gui.cmd.cmdBuffer.includes('## error')){
                    return part.title+' / '+rows.length+' 行 / '+gui.hintText.textContent;
                }
                for(const cmd of part.commands.filter(c=>/^(m|mcpt) /.test(c))){
                    if(!gui.deductions.includes(cmd.split(' ').at(-1)))return '缺少录制规则 '+cmd.split(' ').at(-1);
                }
                const tight=v=>gui.cmd.astparser.stringifyTight(v);
                let j=0;
                for(const [index,cmd] of part.commands.entries()){
                    if(!/^(d|hyp) /.test(cmd))continue;
                    if(tight(rows[j++].value)!==part.results[index])return '与显示的结果不符 '+cmd;
                }
                if(i===sections.length-1){
                    const expected=tight(gui.cmd.astparser.parse(q.target));
                    const last=part.commands.at(-1);
                    const actual=q.kind==='d'&&last.startsWith('m ')?gui.formalSystem.deductions[last.slice(2)]?.value:rows.at(-1)?.value;
                    if(!actual||tight(actual)!==expected)return '末行或末次录制没有给出题面要求的结论和前提';
                }
            }
            const before=performance.now(),pass=sheets.check(q),end=performance.now();
            console.log('TIMING '+JSON.stringify({line:q.sourceLine,pass,...measured?.(),total:end-start,gate:end-before,
                slow,part:partTitle,unit:'sheet',rows:rowsChecked}));
            return pass?null:'最后一张表未通过题目检查';
        };
    });
    const errors=[];
    let count=0;
    for(const q of catalog){
        const sections=examples[q.sourceLine];
        if(selected.size&&!selected.has(q.sourceLine))continue;
        if(sections){await check(q,sections);count++;}
    }
    async function check(q,sections){
        const tools=sections.flatMap(s=>(s.tools||[]).flat());
        const eligible=before.get(q.sourceLine);
        assert(eligible,'缺少攻略中的解锁记录 '+q.sourceLine);
        for(const id of tools)assert(hasProofTool(id,key=>eligible.has(key)),'证明前尚未取得 '+q.sourceLine+' '+id);
        const prior=sections.flatMap(s=>s.requires||[]);
        const support=[];
        if(prior.includes(555))support.push('.Xi');
        if(prior.includes(564))support.push('.Pr1');
        if(prior.includes(565))support.push('.Pr2');
        if([555,559,564,565].every(n=>prior.includes(n)))support.push('.X');
        const error=await page.evaluate(data=>window.checkGuideProof(data),{
            q,sections,tools,support,layout
        });
        if(error){errors.push(q.sourceLine+' '+error);console.error(errors.at(-1));}
    }
    if(profile)assert.equal(count,selected.size,'题号未全部匹配');
    assert(count>0,'没有匹配的证明');
    assert.equal(errors.length,0,errors.join('\n'));
    console.log(count+' 道推理题在空工作台逐表输入后通过。');
}finally{await browser.close();}

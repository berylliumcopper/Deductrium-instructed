import {recordedRule} from '../../guided/solutions/classic-commands.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ClassicSheets} from '../../guided/engine/classic-sheets.js';
import {experiment} from '../../guided/engine/tools-for.mjs';
import {guide,questions,proofs,solutions} from '../fixtures/continuous-guide.mjs';
import {sharedRuleLabel} from '../../guided/solutions/classic-lemma-readings.mjs';
import {context} from '../fixtures/fs-fixtures.mjs';

const root=new URL('../../guided/',import.meta.url);
const byLine=new Map(questions.map(q=>[q.sourceLine,q]));
const ordered=guide.order
    .filter(line=>proofs[line])
    .map(line=>({line,q:byLine.get(line),recipe:solutions[line]}));
assert.equal(ordered.length,Object.keys(proofs).length,'canonical order must cover every classic proof');
const continuous=new Map(ordered.map(entry=>[entry.line,guide.records[entry.line]]));
const ast=new ASTMgr();
const toolsOf=entry=>[...new Set(entry.recipe.sections.flatMap(sheet=>(sheet.tools||[]).flat()))];

function replay(entry,sections,prior){
    const {line,q}=entry;
    const gui=context(q,toolsOf(entry),undefined,true),fs=gui.formalSystem;
    const parser=gui.cmd.astparser=new ASTParser();
    gui.cmd.cmdBuffer=[];
    for(const [name,rule] of prior){
        fs.deductions[name]=rule;
        gui.addToDeductions(name);
    }
    const required=new Set(entry.recipe.sections.flatMap(s=>s.requires||[]));
    if(required.has(555)&&gui.deductions.includes('dX'))gui.addToDeductions('.Xi');
    if(gui.deductions.includes('d()pr')){
        if(required.has(564))gui.addToDeductions('.Pr1');
        if(required.has(565))gui.addToDeductions('.Pr2');
        if([555,559,564,565].every(n=>required.has(n))&&gui.deductions.includes('.Xi'))gui.addToDeductions('.X');
    }
    const recorded=new Map();
    for(const [part,sheet] of sections.entries()){
        fs.propositions=[];
        assert.equal(sheet.commands.length,sheet.results.length);
        for(const [i,command] of sheet.commands.entries()){
            try{
                const [cmd,name,...args]=command.split(' ');
                if(cmd==='mcpt'){
                    assert(gui.metarules.includes('cpt'));
                    const ruleName=recordedRule(command);
                    assert(ruleName&&!fs.deductions[ruleName]);
                    fs.metaCompleteTheorem(parser.parse(name),ruleName,'元规则生成*');
                    gui.addToDeductions(ruleName);
                    const rule=fs.deductions[ruleName];
                    assert.equal('录得 '+parser.stringifyTight(rule.value),sheet.results[i]);
                    recorded.set(ruleName,rule);
                    continue;
                }
                if(cmd==='m'){
                    assert(gui.unlockedMacro);
                    assert(!fs.deductions[name],'rule is already recorded');
                    fs.addMacro(name,'录制*');
                    gui.addToDeductions(name);
                    const rule=fs.deductions[name];
                    assert.equal('录得 '+parser.stringifyTight(rule.value),sheet.results[i]);
                    recorded.set(name,rule);
                    fs.propositions=[];
                    continue;
                }
                if(cmd==='hyp'){
                    assert(gui.unlockedMacro&&gui.unlockedHyp);
                    fs.addHypothese(parser.parse(name));
                }else{
                    assert.equal(cmd,'d');
                    const rule=gui.getDeduction(name);
                    assert(rule,'rule is unavailable');
                    const arity=rule.conditions.length;
                    fs.deduct({deductionIdx:name,conditionIdxs:args.slice(0,arity).map(Number),
                        replaceValues:args.slice(arity).map(v=>parser.parse(v))});
                }
                assert.equal(parser.stringifyTight(fs.propositions.at(-1).value),sheet.results[i]);
            }catch(error){
                throw Error(`${line}, sheet ${part+1}, row ${i+1}: ${command}\n${error}`);
            }
        }
    }
    const target=parser.parse(q.target);
    if(q.kind==='p')assert(ast.equal(fs.propositions.at(-1)?.value,target),`final row of ${line}`);
    else assert([...recorded.values()].some(rule=>ast.equal(rule.value,target)),`final rule of ${line}`);
    assert(ClassicSheets.prototype.check.call({gui,targets:new Map()},q),`gate ${line}`);
    return recorded;
}

const paste=process.argv.includes('--paste');
const timing=process.argv.includes('--timing')||paste;
const early=process.argv.includes('--early');
const numbers=process.argv.includes('--numbers')||timing&&!early;
// --early --original replays the same commands and grants in the guided
// editor, serving the three deduction modules verbatim from the old game.
const original=process.argv.includes('--original');
if(original)assert(early&&!numbers,'原版对照请使用 --early --original');
if(!numbers)checkAllProofs();
function checkAllProofs(){
const notebook=new Map(),origins=new Map();
let rawRows=0,continuousRows=0,labelled=0;
for(const [line,plan] of continuous){
    for(const {name} of plan.exports){
        const source=plan.sections.find(sheet=>sheet.commands.some(cmd=>recordedRule(cmd)===name));
        assert(source,`${line} must print the recording for ${name}`);
        const statement=source.results[source.commands.findIndex(cmd=>recordedRule(cmd)===name)];
        assert(sharedRuleLabel(name,statement),`missing shared-rule label for ${name}: ${statement}`);
        labelled++;
    }
}
for(const entry of ordered){
    const {line,q,recipe}=entry;
    if(early&&line>=2785)continue;
    const recipeInNotebook=continuous.get(line);
    assert(recipeInNotebook,`missing continuous proof for ${line}`);
    const standalone=replay(entry,recipe.sections,new Map());
    for(const {name,line:origin} of recipeInNotebook.imports){
        assert.equal(origins.get(name),origin,`${line} imports ${name}`);
        assert(continuous.get(origin).exports.some(rule=>rule.name===name&&rule.line===origin));
    }
    if(experiment(q))assert.equal(recipeInNotebook.imports.length+recipeInNotebook.exports.length,0);
    const unmodified=recipeInNotebook.sections.length===recipe.sections.length&&
        recipeInNotebook.sections.every((sheet,index)=>sheet===recipe.sections[index]);
    const recorded=unmodified&&!recipeInNotebook.imports.length
        ?standalone:replay(entry,recipeInNotebook.sections,experiment(q)?new Map():notebook);
    for(const {name,line:origin} of recipeInNotebook.exports){
        assert.equal(origin,line);
        assert(recorded.has(name),`${line} must actually record ${name}`);
    }
    if(!experiment(q))for(const [name,rule] of recorded){
        notebook.set(name,rule);
        origins.set(name,line);
    }
    rawRows+=recipe.sections.reduce((total,sheet)=>total+sheet.commands.length,0);
    continuousRows+=recipeInNotebook.sections.reduce((total,sheet)=>total+sheet.commands.length,0);
}
assert.deepEqual(continuous.get(780).imports,[
    {name:'bookNatLeZero',line:774},{name:'bookNatPositiveProduct',line:779},{name:'book775L33',line:774},
    {name:'book775L12',line:775},{name:'book739Le',line:739},{name:'bookInput779',line:779},
    {name:'book779L2',line:779},{name:'book775L43',line:775},
]);
assert.deepEqual(continuous.get(779).sections.at(-1).commands.slice(-2),['m bookInput779','d bookInput779']);
assert(!proofs[779].some(sheet=>sheet.commands.includes('m bookInput779')));
assert(proofs[780].some(sheet=>sheet.commands.at(-1)==='m bookInput779'));
const primes=continuous.get(780).sections;
assert.equal(primes.filter(s=>s.commands.some(c=>c.includes('book775L33'))).length,2,
    '用同一端点引理处理真因子的上界和归纳区间的扩张');
assert(primes.some(s=>s.commands.includes('m bookNatPrimeFactor')),'单独录下素因子定理');
assert(primes.every(s=>s.commands.length<=40)&&primes.flatMap(s=>s.commands).length<=240,
    '素因子下降和公倍数加一应当分表并复用前题');
// Test the paid route as well as the worksheets. The old compiler sometimes
// charged for mcpt to get c or < even when the commands never invoked it.
const before=(a,b)=>assert(guide.stepByLine.get(a)?.number<guide.stepByLine.get(b)?.number,
    '应先证明 '+a+' 再做 '+b);
const imported=(line,name,origin)=>{
    before(origin,line);
    assert(continuous.get(line).imports.some(rule=>rule.name===name&&rule.line===origin),
        line+' 应从 '+origin+' 引用 '+name);
};
const rows=line=>continuous.get(line).sections.flatMap(sheet=>sheet.commands);
const firstAuto=ordered.find(entry=>rows(entry.line).some(cmd=>cmd.startsWith('mcpt ')))?.line;
assert([519,674].includes(firstAuto),'第一次自动证明应在集合构造中');
assert.equal(guide.route.steps.find(s=>s.purchases.some(p=>p.grants.includes('mcpt')))?.sourceLine,firstAuto);
for(const entry of ordered){
    if(entry.line===firstAuto)break;
    assert(!toolsOf(entry).includes('mcpt'),'过早要求 mcpt '+entry.line);
    assert(!proofs[entry.line].some(s=>s.commands.some(cmd=>cmd.startsWith('mcpt '))));
}
for(const [a,b] of [[208,219],[208,210],[397,393],[460,491],[491,494],[494,1732],[1732,461],[461,463],
        [730,732],[732,715],[728,719],[715,720],[719,720]])before(a,b);
assert(!guide.stepByLine.get(208).grants.includes('.prop'),'条件推理不附送整个命题逻辑包');
assert.equal(guide.route.steps.filter(s=>s.purchases.some(p=>p.grants.includes('.prop'))).length,1);
for(const n of [385,402]){
    assert(!toolsOf(ordered.find(e=>e.line===n)).includes('.1st'));
    assert(rows(n).some(c=>c.startsWith('d a8 ')));
}
for(const [tool,line] of [['.1st',392],['.filter',1732]]){
    assert.equal(guide.route.steps.find(s=>s.grants.includes(tool))?.sourceLine,line,'取得 '+tool+' 的题目');
}
for(const line of [391,392]){
    assert(!toolsOf(ordered.find(e=>e.line===line)).includes('.1st'),'先证题再取得一阶包 '+line);
}

const emptySymbol=guide.route.steps.filter(s=>s.purchases.some(p=>p.grants.includes('d{}')));
assert.equal(emptySymbol.length,1,'空集常量只需购买一次');
before(494,emptySymbol[0].sourceLine);
assert(!guide.route.steps.some(s=>s.grants.includes('d{}')),'证明唯一性之后才可购买空集常量');
for(const line of [460,494,1732]){
    assert(!solutions[line].tools.flat().includes('.filter'),'提前要求筛选引理 '+line);
    for(const parts of [proofs[line],continuous.get(line).sections]){
        assert(!parts.some(p=>p.commands.some(c=>/^d \S*\.filter\b/.test(c))));
    }
}
assert(rows(460).some(c=>c.startsWith('d aSep ')));
assert(!solutions[460].tools.flat().includes('dE!'),'空集存在不依赖唯一存在量词');
assert(rows(494).some(c=>c.startsWith('d dE! ')));
imported(494,'bookInput460',460);
imported(494,'bookInput443',443);
imported(1732,'bookAbsorb',698);
imported(1732,'bookInput443',443);
imported(344,'book344L1',1732);
imported(461,'book344L1',1732);
imported(555,'guide532',532);
imported(559,'book532L2',532);
imported(559,'guide532',532);
imported(564,'book559L5',559);
imported(565,'book559L10',559);
assert(!proofs[564].some(s=>s.commands.includes('m guide532')),'第一投影不需要重证第二坐标');
assert(!solutions[564].tools.flat().includes('.zfc'),'第一投影不需要集合论定理包');
imported(732,'bookNatRiseAll',730);
imported(719,'book720L6',728);
imported(720,'book720L8',719);
imported(720,'book720L18',715);
for(const line of [463,505,663,666,1711]){
    before(1732,line);
    for(const parts of [proofs[line],continuous.get(line).sections]){
        const commands=parts.flatMap(p=>p.commands);
        assert(commands.some(c=>/^d v*\.filter /.test(c)),'应直接使用已解锁的筛选规则 '+line);
    }
}
for(const line of [519,674,770]){
    assert(continuous.get(line).sections.some(s=>s.commands.some(c=>c.startsWith('mcpt '))),'应当提取命题逻辑步骤 '+line);
}
const seven=continuous.get(777).sections;
assert(seven.some(sheet=>sheet.commands.includes('m bookSevenFactor')),'先证明 7 的因子分类');
assert(seven.at(-2).commands.some(cmd=>cmd.includes('bookSevenFactor')),'按素数定义检查时应当复用因子分类');
assert.equal(seven.at(-2).commands.at(-1),'m bookInput777');
assert.deepEqual(seven.at(-1).commands,['d bookInput777']);
assert(seven.every(s=>s.commands.length<=60)&&rows(777).length<=280,'恢复逐一展开 2 到 6 的倍数会淹没主证明');
imported(2813,'bookInput777',777);
imported(2810,'book770L38',770);
imported(779,'book749L2',749);
imported(747,'bookNatSwapTail',745);
// The notebook collapses sources already covered by another cited proof.
for(const [line,proof] of continuous){
    const sources=new Set(proof.imports.map(rule=>rule.line)),covered=new Set();
    function earlier(id){
        for(const ref of continuous.get(id).imports){
            if(covered.has(ref.line))continue;
            covered.add(ref.line);
            earlier(ref.line);
        }
    }
    for(const id of sources)earlier(id);
    assert([...sources].filter(id=>!covered.has(id)).length<=3,'过多独立前题 '+line);
}
assert(continuous.get(505).imports.some(rule=>rule.line===504&&rule.name==='book504L1'));
console.log(`Verified ${ordered.filter(e=>!early||e.line<2785).length} classic gates, standalone and continuous (${rawRows} → ${continuousRows} rows)`);
console.log(`Verified labels for ${labelled} shared classic rules in canonical order`);
}
if(numbers||timing||original||process.argv.includes('--browser')){
    const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
    const browser=await chromium.launch(numbers?{args:['--js-flags=--max-old-space-size=7168']}:{});
    try{
        const page=await browser.newPage();
        const html=(await readFile(new URL('workbench.html',root),'utf8'))
            .replace('<script type="module" src="engine/bridge.js"></script>','');
        await page.route('http://classic.test/**',async route=>{
            const path=new URL(route.request().url()).pathname.slice(1);
            if(!path)return route.fulfill({body:html,contentType:'text/html;charset=utf-8'});
            if(!/\.[cm]?js$/.test(path))return route.fulfill({status:404,body:''});
            if(original&&/^engine\/fs\/(formalsystem|astmgr|assertion)\.js$/.test(path)){
                const file=new URL('../original/deductrium-main/js/'+path.slice(7),root);
                return route.fulfill({path:fileURLToPath(file),contentType:'text/javascript;charset=utf-8'});
            }
            return route.fulfill({path:fileURLToPath(new URL(path,root)),contentType:'text/javascript;charset=utf-8'});
        });
        await page.goto('http://classic.test/');
        const selected=process.argv.slice(2).filter(s=>/^\d+$/.test(s)).map(Number);
        const stress=new Set(numbers||early?ordered.filter(e=>numbers?e.line>=2785:e.line<2785&&!experiment(e.q))
            .map(e=>e.line).filter(line=>!selected.length||selected.includes(line)):[775,777,779,780]);
        if(!stress.size)throw Error('没有匹配的推理攻略');
        if(numbers||timing)page.on('console',message=>console.log(message.text()));
        for(const line of stress)for(const origin of continuous.get(line).imports)stress.add(origin.line);
        // On a full early run, feed the editor the actual grants from the
        // survival route. A selected replay starts with its declared tools.
        const earned=new Map(),pending=[];
        const fromStart=early&&!numbers&&!selected.length;
        if(fromStart)for(const step of guide.route.steps){
            pending.push(...step.purchases.flatMap(p=>p.grants));
            if(stress.has(step.sourceLine))earned.set(step.sourceLine,pending.splice(0));
            pending.push(...step.grants);
        }
        if(fromStart)assert.equal(earned.size,stress.size,'每道题都要有实际路线上的工具记录');
        const cases=ordered.filter(entry=>stress.has(entry.line))
            .map(entry=>({...continuous.get(entry.line),q:entry.q,tools:fromStart?earned.get(entry.line):toolsOf(entry),prior:entry.recipe.sections.flatMap(s=>s.requires||[])}));
        const crashed=new Promise((_,reject)=>page.once('crash',()=>reject(Error('推理工作台页面崩溃'))));
        await Promise.race([crashed,page.evaluate(async ({entries,timing,paste,fromStart})=>{
            const {createClassicGUI}=await import('/engine/classic-editor.js');
            const {ClassicSheets}=await import('/engine/classic-sheets.js');
            const {Unlocks}=await import('/engine/unlocks.js');
            const gui=createClassicGUI(false),sheets=new ClassicSheets(gui,null,()=>{});
            const grants=new Set(),passed=new Set(),unlock=new Unlocks();
            const uniqueEmpty=entries.find(e=>e.q.sourceLine===494)?.q;
            unlock.fsGui=gui;
            for(const {q,tools,sections,imports,exports,prior} of entries){
                for(const id of tools)if(!grants.has(id)){
                    grants.add(id);
                    unlock.rewards=[...grants];
                    unlock.grant(id);
                }
                // Mirror the bridge's projection rules. On a full run the
                // proof of each prerequisite must have passed in this tab.
                const known=fromStart?passed:new Set(prior);
                if((!fromStart||gui.deductions.includes('dX'))&&known.has(555))unlock.addRule('.Xi');
                if(!fromStart||gui.deductions.includes('d()pr')){
                    if(known.has(564))unlock.addRule('.Pr1');
                    if(known.has(565))unlock.addRule('.Pr2');
                    if(gui.deductions.includes('.Xi')&&[555,559,564,565].every(n=>known.has(n)))unlock.addRule('.X');
                }
                if([460,494,1732].includes(q.sourceLine)&&(gui.metarules.includes('cpt')||gui.getDeduction('.filter'))){
                    throw Error('构造时提前取得了自动证明或筛选引理 '+q.sourceLine);
                }
                for(const {name} of imports){
                    if(!gui.getDeduction(name))throw Error('Unavailable import '+name);
                }
                const start=performance.now();
                let slow=-1,part,row,cmd,rows=0;
                for(const section of sections){
                    if(q.sourceLine>=2785)console.log(q.sourceLine,section.title);
                    sheets.add();
                    const individual=timing&&!paste;
                    const batch=individual?section.commands:[section.commands.join('\n')];
                    for(const [i,command] of batch.entries()){
                        gui.actionInput.value=command;
                        const previous=gui.getProps().length;
                        const before=performance.now();
                        gui.cmd.actionInputKeydown({key:'Enter',preventDefault(){}});
                        const elapsed=performance.now()-before;
                        rows+=individual?1:section.commands.length;
                        if(timing&&elapsed>slow){
                            slow=elapsed;part=section.title;row=i+1;cmd=command.slice(0,100);
                        }
                        const after=gui.actionInput.value.trim();
                        if(after||gui.cmd.cmdBuffer.includes('## error')||individual&&(/^(m|mcpt) /.test(command)?!gui.getDeduction(command.split(' ').at(-1)):gui.getProps().length!==previous+1)){
                            throw Error(q.sourceLine+' '+section.title+' '+(i+1)+' '+gui.hintText.textContent+' '+after.slice(0,150));
                        }
                    }
                }
                for(const {name} of exports){
                    if(!gui.getDeduction(name))throw Error('Unrecorded export '+name);
                }
                const checkAt=performance.now();
                if(!sheets.check(q))throw Error('Failed gate '+q.sourceLine);
                passed.add(q.sourceLine);
                if(q.sourceLine===460&&uniqueEmpty&&sheets.check(uniqueEmpty)){
                    throw Error('只有空集存在证明，工作台却通过了唯一存在题');
                }
                if(timing){
                    const end=performance.now();
                    console.log('TIMING '+JSON.stringify({line:q.sourceLine,pass:true,total:end-start,gate:end-checkAt,slow,part,row,cmd,rows,unit:paste?'sheet':'command'}));
                }
                if(q.sourceLine>=2785)console.log('通过',q.sourceLine);
            }
        },{entries:cases,timing,paste,fromStart})]);
        console.log(early?(original?'原版内核':'导学版内核')+'通过 '+cases.length+' 道常规推理题，隔离实验另行核查。':numbers?'数系攻略已在同一个工作台逐表通过验题。':'Verified the prime and common-multiple proofs using the original editor and gate checks');
    }finally{await browser.close();}
}

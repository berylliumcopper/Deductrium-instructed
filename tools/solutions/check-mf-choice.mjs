// node tools/solutions/check-mf-choice.mjs  (PLAYWRIGHT_PACKAGE as in check-continuous-classic)
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {mfChoice} from '../../guided/solutions/passages/choice.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {sections as formal,lessonFor as formalLesson} from '../../guided/content/logic/fs.mjs';
import {sections as types,lessonFor as typeLesson} from '../../guided/content/types/tt.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {assembleSolutions} from '../../guided/solutions/catalog.mjs';
import {planGuideRoute} from '../../guided/solutions/proof-route.mjs';
import {allTolls,buyToll} from '../../guided/course/economy.mjs';
import {initialTools} from '../../guided/course/proof-unlocks.mjs';

const root=new URL('../../guided/',import.meta.url);
const json=async name=>JSON.parse(await readFile(new URL(name+'.json',root),'utf8'));
const [catalog,rewards,proofs]=await Promise.all([
    'data/catalog','data/rewards','content/classic-walkthroughs',
].map(json));
const library=buildLibrary(catalog,[...formal,...types],formalLesson,typeLesson);
const order=library.routeSections.flatMap(s=>groupSpecs[s.id].flatMap(group=>group.lines));
const {steps}=planGuideRoute({library,rewards,order,solutions:assembleSolutions([],{},proofs)});
const gate=allTolls.find(t=>t.grants.includes('mf'));
assert.deepEqual(gate.after,[559]);
assert.equal(gate.cost,20000);
const index=rows=>new Map(rows.flatMap(r=>[[r.id,r],[r.hash,r]]));
const native=index(rewards),tasks=index(catalog);
const buy=wallet=>buyToll(wallet,'survival',gate.id,native,tasks);
const i=steps.findIndex(s=>s.sourceLine===559);
assert(i>=0);
const entries=[...initialTools];
for(const s of steps.slice(0,i+1)){
    entries.push(...s.purchases.flatMap(p=>[p.id,...p.grants]));
    if(s.sourceLine===559)assert.throws(()=>buy([[...entries],s.balanceBeforeProof,0,0]),/前置/);
    entries.push(s.question.id,...s.grants);
}
assert.throws(()=>buy([[...entries],gate.cost-1,0,0]),/不足/);
const wallet=[entries,steps[i].balanceAfter,0,0];
assert(buy(wallet));
assert.equal(wallet[1],steps[i].balanceAfter-gate.cost);
assert.equal(buy(wallet),false);
assert.equal(steps.find(s=>s.grants.includes('aChoice'))?.sourceLine,522);
// The separate workbench below deliberately omits aChoice even if the
// continuous route has already reached it. Only the mf rule is needed.
assert(steps.find(s=>s.sourceLine===657).required.includes('aChoice'));
assert.deepEqual(Object.keys(proofs).filter(n=>proofs[n].some(s=>s.commands.some(c=>/\b(?:aChoice|achoice)\b/.test(c)))),['657']);
const choiceTable=proofs[657].findIndex(s=>s.commands.includes('d v<a4 0 Pow(a)'));
assert(choiceTable>=0);
assert(!proofs[657].some(s=>s.commands.some(c=>/^mf /.test(c))));
console.log('559 通过后购买 mf (µg)',steps[i].balanceAfter,'→',wallet[1]);

const tools=['1st','dE','iff','.prop','.1st','mct','mdt','midt','mcvt'];
const extra=['neg','andor','d{}','dI','aReg','.zfc','met'];
for(const t of [...tools,...extra])assert(entries.includes(t),'缺少 '+t);
const coordinate=catalog.find(q=>q.sourceLine===559);
const coordinateTools=[...new Set(proofs[559].flatMap(s=>s.tools||[]).flat())];
const local=proofs[657].slice(0,choiceTable+1);
const note=await readFile(new URL('../docs/guide/mf与全局选择.md',root),'utf8');
const counterexample=note.match(/^d d\{\}\r?\n(?:d [^\n]+\n)+/m)[0].trim().split(/\r?\n/);
const payload={demo:mfChoice,tools,extra,gate,coordinate,coordinateTools,
    sheets:proofs[559].map(s=>s.commands),coin:rewards.find(r=>r.sourceLine===781),counterexample,
    local:local.map(s=>s.commands),localGoal:local.at(-1).results.at(-1).replace(/^录得 /,'')};

// Use the original map's own reward dispatcher, fee gate and proof checker.
// Exercise the guided workbench's normal multiline paste in a separate context.
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const browser=await chromium.launch();
try{
    for(const original of [true,false]){
        const page=await browser.newPage();
        const dir=original?new URL('../original/deductrium-main/',root):root;
        const base='http://mf-choice.test/';
        await page.route('**/*',async route=>{
            const url=route.request().url();
            if(!url.startsWith(base))return route.abort();
            const path=url.slice(base.length);
            if(!original&&path==='workbench.html'){
                const html=await readFile(new URL(path,dir),'utf8');
                return route.fulfill({contentType:'text/html;charset=utf-8',
                    body:html.replace('<script type="module" src="engine/bridge.js"></script>','')});
            }
            const mime={html:'text/html',css:'text/css',js:'text/javascript',mjs:'text/javascript'}[path.split('.').at(-1)];
            if(!mime)return route.abort();
            return route.fulfill({path:fileURLToPath(new URL(path,dir)),contentType:mime+';charset=utf-8'});
        });
        await page.goto(base+(original?'index.html':'workbench.html'));
        const result=await page.evaluate(async data=>{
            const {original,demo,tools,extra,gate,coin,coordinate,coordinateTools,sheets,local,localGoal}=data;
            function check(ok,what){if(!ok)throw Error(what+' '+gui.hintText.innerText);}
            let gui,grant,game,world,table;
            if(original){
                const {Game}=await import('./js/game.js');
                game=new Game();
                world=game.hyperGui.world;
                gui=game.fsGui;
                grant=name=>{
                    const tile=world.getBlock(name);
                    check(tile?.name===name&&tile.type===3,'找不到奖励 '+name);
                    world.onGetReward(world.getNamedBlockHash(name),tile,true);
                };
            }else{
                const {createClassicGUI}=await import('./engine/classic-editor.js');
                const {ClassicSheets}=await import('./engine/classic-sheets.js');
                const {Unlocks}=await import('./engine/unlocks.js');
                gui=createClassicGUI(false);
                table=new ClassicSheets(gui,null,()=>{});
                const unlock=Object.assign(new Unlocks(),{fsGui:gui,rewards:[]});
                grant=name=>{unlock.rewards.push(name);unlock.grant(name);};
            }
            const fs=gui.formalSystem,parser=gui.cmd.astparser;
            const show=ast=>parser.stringifyTight(ast);
            const at=(i,text)=>check(fs.propositions[i]?.from&&show(fs.propositions[i].value)===show(parser.parse(text)),'p'+i+' 应为 '+text);
            function enter(line){
                gui.actionInput.value=line;
                gui.cmd.actionInputKeydown({key:'Enter'});
            }
            // The original editor backs up by one argument at a time after a bad mp.
            function escape(){
                for(let n=gui.cmd.cmdBuffer.length;n>0&&gui.cmd.cmdBuffer.length;n--)
                    gui.cmd.actionInputKeydown({key:'Escape'});
                check(!gui.cmd.cmdBuffer.length,'未退出上一条命令');
            }
            const write=lines=>{
                if(original)for(const line of lines){
                    const count=fs.propositions.length;
                    enter(line);
                    check(!gui.cmd.cmdBuffer.length&&fs.propositions.length===count+(line.startsWith('d ')?1:0),line);
                }
                else enter(lines.join('\n'));
                check(!gui.cmd.cmdBuffer.length&&!gui.actionInput.value,'命令尚未完成');
            };
            function replay(tables){
                for(const sheet of tables){
                    for(const command of sheet){
                        const count=fs.propositions.length;
                        enter(command);
                        if(command.startsWith('hyp '))escape();
                        if(command.startsWith('m '))check(gui.getDeduction(command.slice(2))&&!fs.propositions.length,command);
                        else check(fs.propositions.length===count+1,command);
                    }
                }
            }
            gui.skipRendering=true;
            tools.forEach(grant);
            const definition=demo.commands.find(c=>c.startsWith('mf '));
            enter(definition);
            check(!gui.metarules.includes('f')&&!fs.fns.has('pick')&&!gui.getDeduction('dfpick'),'提前使用 mf');
            escape();
            if(original){
                // Real table for the preceding coordinate gate. No pre-recorded macros.
                coordinateTools.filter(t=>!tools.includes(t)).forEach(grant);
                replay(sheets);
                const next=(hash,n)=>world.atlasTile.getNeighborAndDir(hash.split(',').map(Number),n,true)[0].join(',');
                check(next(coordinate.hash,3)===gate.hash&&next(gate.hash,5)===world.getNamedBlockHash('mf'),'原版 mf 路径');
                const pass=hash=>world.onPassGate(hash,world.getBlock(hash),hash);
                check(pass(coordinate.hash),'原版坐标唯一性门');
                enter('clear');
                check(!pass(gate.hash),'原版余额不足仍能通过');
                // Isolated currency fixture, not a simulation of movement across the map.
                world.onGetReward(coin.hash,world.getBlock(coin.hash),false);
                const before=game.deductriums;
                check(pass(gate.hash)&&before-game.deductriums===gate.cost,'原版收费门');
            }
            grant('mf');
            check(!gui.getDeduction('aChoice')&&!gui.getDeduction('.achoice'),'不应持有集合选择公理');
            check(!fs.propositions.length,'需要空表');
            gui.skipRendering=false;
            write(demo.commands);
            const premise='Vx:Ez:((Ey:y@x)>z@x)';
            at(3,premise);
            at(4,'('+premise+')>('+demo.target+')');
            at(5,demo.target);
            check(fs.fns.has('pick')&&gui.getDeduction('dfpick')&&!fs.deductions.dfpick.steps,'mf 未引入公理');
            check(fs.propositions.length===6&&fs.propositions.every(p=>p.from),'不可带假设');
            if(table)check(table.check({id:'global',kind:'p',target:demo.target}),'导学版 p5');
            for(const id of extra)if(!original||!coordinateTools.includes(id))grant(id);
            write(demo.continuation);
            at(8,demo.nonemptyTarget);
            if(table)check(table.check({id:'nonempty',kind:'p',target:demo.nonemptyTarget}),'导学版 p8');
            // An unguarded relation is legal input to mf, but its antecedent is stronger.
            enter('mf badpick x z z@x');
            enter('d dfbadpick');
            at(9,'(Vx:Ez:z@x)>(Vx:badpick(x)@x)');
            enter('d mp 9 3');
            check(fs.propositions.length===10&&gui.cmd.cmdBuffer.at(-1)==='## error','误把 p3 当成每个集合都有成员');
            escape();
            enter('mf hidden x z z@w');
            check(gui.hintText.innerText.includes('自由变量')&&!fs.fns.has('hidden')&&!gui.getDeduction('dfhidden'),'漏检自由变量 w');
            escape();
            enter('mf pick x z z@x');
            check(gui.hintText.innerText.includes('已有定义')&&show(gui.getDeduction('dfpick').conclusion)===show(fs.propositions[4].value),'允许重定义 pick');
            escape();
            if(!original)['d()','d{|@}'].forEach(grant);
            enter('d d{|@} w x A (x,pick(x))');
            at(10,'w@{(x,pick(x))|x@A}<>(Ex:(x@A&(x,pick(x))=w))');
            const results=[5,8].map(i=>show(fs.propositions[i].value));
            // Replay the six-line refutation in the note on its own empty sheet.
            if(table)table.add();
            else enter('clear');
            write(data.counterexample);
            at(5,'~(Vx:Ez:z@x)');
            results.push(show(fs.propositions[5].value));
            if(original){
                // Compare the walkthrough's actual set-sized witness, on the same shelf.
                gui.skipRendering=true;
                enter('clear');
                check(!gui.getDeduction('.achoice'),'mf 意外解锁 .achoice');
                ['d<','dPow','aChoice'].forEach(grant);
                replay(local);
                const rule=gui.getDeduction(local.at(-1).at(-1).slice(2));
                check(show(rule.value)===localGoal&&localGoal.startsWith('⊢(Va:(Eg:(Vb:'),'657 的选择见证');
            }
            return results;
        },{...payload,original});
        console.log(original?'原版逐行':'导学版整表',...result);
        await page.close();
    }
}finally{
    await browser.close();
}

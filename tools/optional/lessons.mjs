// node tools/optional/lessons.mjs [--guided | --original] [--continuous] [--profile] [--compare] [opt.pell ...]
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {lessons,closedGoal} from '../../guided/optional/lessons.mjs';
import {electiveById} from '../../guided/optional/model.mjs';
import {readingOrder} from '../../guided/optional/reading-order.mjs';
import {notation} from '../../guided/optional/notation.mjs';
import {answers,borrowedNotes} from '../../guided/optional/answers.mjs';
import {typeDependencies} from '../../guided/solutions/continuous-type.mjs';
import {ASTParser} from '../../guided/engine/tt/astparser.js';
import {supportRules} from '../fixtures/proof-fixture-tools.mjs';

const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const root = new URL('../../', import.meta.url);
const selected = process.argv.filter(a => a.startsWith('opt.'));
const continuous = process.argv.includes('--continuous');
const byId = new Map(lessons.map(lesson => [lesson.id, lesson]));
// A shared notebook must meet the chapters in the order the student sees.
// The two kit qualifications have separate proof fixtures.
const sequence=continuous?readingOrder.filter(q=>byId.has(q.id)):lessons;
assert.equal(sequence.length,byId.size);
// Keep the historical stair proof independent of the current guide. Both
// old notebook layouts below predate the assistant-generated final line.
const historicalStairs = [
    [
        "diag := diagFrom Combin",
        "diagLaw := Ln:nat.Pt:nat,diag (succ n) (succ t)=add (diag n t) (diag (succ n) t)",
        "crossFour := La:nat.Lb:nat.Lc:nat.Ld:nat.(add_ass (add a b) c d)*(ap (Lt:nat.add t d) (guideAddSwap a b c))*(inveq (add_ass (add a c) b d))",
        "swapHead := La:nat.Lb:nat.Lc:nat.(add_ass a b c)*(ap (Lt:nat.add t c) (add_exc a b))*(inveq (add_ass b a c))",
        "diagZero := Lt:nat.swapHead 1 (Combin t 0) (Combin t 1)",
    ],
    [
        "diagMove := Ln:nat.Lt:nat.crossFour (diag n (succ t)) (diag (succ n) (succ t)) (Combin t (succ n)) (Combin t (succ (succ n)))",
        "diagNext := Ln:nat.Lh:diagLaw n.Lt:nat.(ap (Lu:nat.add u (Combin (succ t) (succ (succ n)))) (h (succ t)))*(diagMove n t)",
        "diagSplit := ind_nat diagLaw diagZero diagNext",
    ],
    [
        "compareS := Ln:nat.diag n 0=fib (succ n)",
        "sumPaths := La:nat.Lb:nat.Lc:nat.Ld:nat.Lp:a=c.Lq:b=d.(ap (Lu:nat.add u b) p)*(ap (add c) q)",
        "stairNext := Ln:nat.Lp:compareS n.Lq:compareS (succ n).(diagSplit n 0)*(sumPaths (diag n 0) (diag (succ n) 0) (fib (succ n)) (fib (succ (succ n))) p q)",
        "adjacent := Ln:nat.(compareS n) X (compareS (succ n))",
        "stairPair := ind_nat adjacent (rfl,rfl) (Ln:nat.Lp:adjacent n.(pr1 p,stairNext n (pr0 p) (pr1 p)))",
        "stairCount := (Ln:nat.pr0 (stairPair n)) : (Pn:nat, diagSum Combin n = fib (succ n))",
    ],
];
const definitions = new Map();
assert.equal(byId.size, 67);
assert.equal(new Set(lessons.map(q => q.sourceLine)).size, lessons.length);
assert.equal(lessons.reduce((sum,q) => sum + q.reward, 0), 90900);
assert.deepEqual([...byId.keys()].sort(), Object.keys(answers).sort());
for (const id of selected) assert(byId.has(id), id);

for (const q of lessons) {
    assert(q.sourceLine < 0 && q.title && q.intro && typeof q.ask === 'string' && q.ask.length, q.id);
    assert(q.hints.length && q.hints.every(h => h.text && h.price > 0), q.id);
    const a = answers[q.id];
    assert(a.text && a.steps.length === a.blocks.length && a.steps.every(([title, why]) => title && why), q.id);
    for (const id of q.requires) if (typeof id === 'string') assert(byId.has(id));
    if (q.kind !== 't') continue;
    for (const row of [...q.setup, ...answers[q.id].blocks.flat()]) {
        const name = row.split(' := ')[0];
        assert(!definitions.has(name) || definitions.get(name) === row, name);
        definitions.set(name, row);
    }
}
for (const q of lessons.filter(q => q.kind === 't')) {
    for (const name of typeDependencies(q.checkTarget)) assert(!definitions.has(name), q.id+' '+name);
    // Cross-check the textual expansion against the actual binders in the
    // parser. Definitions from earlier exercises stay as free references.
    const namedInput={'opt.stairs':'Combin','opt.game.solve':'Fin'}[q.id];
    if(namedInput)assert(typeDependencies(q.checkTarget).has(namedInput),q.id+' '+namedInput);
    if(q.targetLines)assert.equal(q.targetLines.join(' '),q.target);
    const notes=notation(q);
    if(notes){
        assert.deepEqual(new Set(notes.direct),new Set([...typeDependencies(q.target)].filter(name=>notes.rows.has(name))),q.id);
        for(const name of notes.direct){
            const available=new Set();
            for(const row of [...notes.dependencies(name),notes.rows.get(name)]){
                const [key,value]=row.split(' := ');
                for(const dep of typeDependencies(value))if(notes.rows.has(dep))assert(available.has(dep),q.id+' '+key+' needs '+dep);
                available.add(key);
            }
        }
    }
    const parser=new ASTParser(),scope=new Map();
    function expand(node,bound=[]){
        if(node.type==='var'&&!bound.includes(node.name)&&scope.has(node.name))return scope.get(node.name);
        const binder=['P','L','S','W'].includes(node.type);
        return [node.type,node.name,node.nodes?.map((child,i)=>expand(child,binder&&i===1?[node.name,...bound]:bound))];
    }
    for(const row of q.setup){
        const [left,right]=parser.parse(row).nodes;
        scope.set(left.name,expand(right));
    }
    const expected=expand(parser.parse(q.target));
    scope.clear();
    const full=closedGoal(q.target,q.setup);
    assert.deepEqual(expand(parser.parse(full)),expected,q.id);
    assert.equal(q.checkTarget,full);
}
// The induction exercises take just the matching one-way rule. The
// opposite proof must neither be given nor be required in the notebook.
for(const [suffix,arrow] of [['','hold x y -> a'],['Back','a -> hold x y']]){
    const table=byId.get('opt.rb.table'+suffix),chain=byId.get('opt.rb.chain'+suffix);
    const oneStep=table.target.slice(table.target.indexOf('Px:Tree, Py:Tree, Pa:U,'));
    assert(oneStep.includes('('+arrow+')'));
    assert(chain.target.startsWith('('+oneStep+') -> Pn:nat,'));
    for(const q of [table,chain]){
        assert.deepEqual(q.requires,['opt.rb.mirror']);
        assert.deepEqual(answers[q.id].uses,suffix?['opt.rb.mirror']:[]);
    }
}
for(const q of lessons){
    const reading=[q.target,q.intro,q.ask,...q.hints.map(h=>h.text),...q.setup].join(' ');
    assert.doesNotMatch(reading,/\b(?:iffR|cellRule|sameBase|stopRule|readCell|playCell|sameGame|pairWin|pairLose|polyAll|oweK|translating|transOrder)\b/,q.id);
}
const unlocks = await readFile(new URL('guided/engine/unlocks.js', root), 'utf8');
const names = ids => ids.flatMap(id => {
    const body = unlocks.split('case "'+id+'":')[1]?.split('case "')[0] || '';
    return [...body.matchAll(/ttGui\.unlock\("([^"]+)"/g)].map(m => m[1]);
});
function stage(q) {
    const {tools,prior,blocks,demo} = answers[q.id];
    const prefix = prior.flatMap(p => p.blocks);
    if (q.kind === 't') {
        prefix.push(q.setup);
        for (const {rows} of borrowedNotes(answers[q.id])) prefix.push(rows);
    }
    const full=q.kind==='t'?closedGoal(q.target,q.setup):q.target;
    return {...q, full,tools, support:supportRules(q), originalNames:names(tools), prefix, blocks,
        demo:demo && {...demo,originalNames:names(demo.tools)}};
}

async function pageFor(browser, guided, classic = false) {
    const base = guided || classic ? 'guided/' : 'original/deductrium-main/';
    const source = await readFile(new URL(base + (guided || classic ? 'workbench.html' : 'index.html'),root), 'utf8');
    const body = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
    const page = await browser.newPage();
    await page.route('http://lessons.test/**', route => {
        const path = new URL(route.request().url()).pathname.slice(1);
        if (!path) return route.fulfill({body,contentType:'text/html;charset=utf-8'});
        if (!/^[\w./-]+\.m?js$/.test(path)) return route.abort();
        // Replay the same command tables in the classic editor against both
        // the original proof kernel and the kernel shipped with the editor.
        const file = !guided && classic && /^engine\/fs\/(formalsystem|astmgr|assertion|savesparser)\.js$/.test(path)
            ? 'original/deductrium-main/js/' + path.slice(7)
            : base + path;
        return route.fulfill({path:fileURLToPath(new URL(file,root)),contentType:'text/javascript;charset=utf-8'});
    });
    await page.goto('http://lessons.test/');
    return page;
}

async function checkClassic(s) {
    const {createClassicGUI} = await import('/engine/classic-editor.js');
    const {ClassicSheets} = await import('/engine/classic-sheets.js');
    const {Unlocks} = await import('/engine/unlocks.js');
    const gui = createClassicGUI(false);
    const sheets = new ClassicSheets(gui, null, () => {});
    const gate = Object.assign(new Unlocks(), {fsGui:gui, rewards:[]});
    for (const id of s.tools) {
        gate.rewards.push(id);
        gate.grant(id);
    }
    // The workbench restores this rule from the Cartesian product and
    // projection exercises, independently of the textbook definitions.
    for(const name of s.support)gate.addRule(name);
    const insert = block => {
        const start = performance.now();
        sheets.add();
        gui.actionInput.value = block.join('\n');
        gui.cmd.actionInputKeydown({key:'Enter',preventDefault(){}});
        if (gui.actionInput.value.trim() || gui.cmd.cmdBuffer.includes('## error'))
            throw Error(block.at(-1)+' '+gui.hintText.textContent.slice(0,200));
        return performance.now() - start;
    };
    let check=q=>sheets.check(q);
    if(s.fsSetup){
        const {addCourseRules,checkCourseProof,lessonRecords}=await import('/engine/course-rules.js');
        if(s.original){
            // The original has no textbook button. Read the same native
            // declarations and recordings that a guided save carries over.
            const {SavesParser}=await import('/engine/fs/savesparser.js');
            const codec=new SavesParser(false),fs=gui.formalSystem;
            for(const [name,record] of lessonRecords(s)){
                if(!record[2])(name.startsWith('df')?fs.fns:fs.verbs).add(name.slice(2));
                codec.deserializeDeduction(name,fs,record);
                gui.addToDeductions(name);
            }
        }else addCourseRules(s,gui);
        check=q=>checkCourseProof(q,sheets);
    }
    s.prefix.forEach(insert);
    if (check(s)) throw Error('already solved');
    if (s.alternative) {
        const {provePolynomial} = await import('/engine/algebra/poly.js');
        const {equation, replace:[first,last], block} = s.alternative;
        const proof = provePolynomial(gui.formalSystem, {equation, name:'PolyN', domain:'N'});
        gate.addRule(proof.name);
        s.blocks.splice(first-1, last-first+1, block);
    }
    const times = s.blocks.map(insert);
    const start = performance.now();
    if (!check(s)) throw Error('valid proof not found');
    const ms = performance.now()-start;
    // Deleting the first structural hypothesis makes the statement stronger. A proof
    // with that premise must never pass for the unconditional variant.
    const wrong = s.fsSetup ? s.target.replace(/^(?:group\(g,m,e\)|map\(f,d,r\)),/,'') : s.id === 'opt.gap' ? s.target.replace('~Prime','Prime') : s.target.replaceAll('S(x)','S(S(x))');
    if(wrong===s.target)throw Error('missing negative case for '+s.id);
    if (check({...s,id:s.id+'.wrong',target:wrong,checkTarget:wrong})) throw Error('wrong target accepted');
    return [s.blocks.flat().length, Math.round(Math.max(...times)), Math.round(ms)];
}

async function initType(guided) {
    document.body.style.display = 'none';
    const {TTGui} = await import(guided ? '/engine/tt/gui.js' : '/js/tt/gui.js');
    const {ASTParser}=await import(guided?'/engine/tt/astparser.js':'/js/tt/astparser.js');
    const gui = new TTGui(false,true);
    const gate = guided ? Object.assign(new (await import('/engine/unlocks.js')).Unlocks(), {ttGui:gui,rewards:[]}) : null;
    const granted = new Set(), entered = new Map();
    function grant(s) {
        if (guided) {
            for (const id of s.tools) if (!granted.has(id) && id !== 'type') {
                granted.add(id);
                gate.rewards.push(id);
                gate.grant(id);
            }
        } else {
            if (s.tools.includes('ttsimplFn')) gui.disableSimpleFn = false;
            if (s.tools.includes('ttsimplEq') || s.tools.includes('ttap')) gui.disableSimpleEq = false;
            for (const name of s.originalNames) if (!granted.has(name)) {
                granted.add(name);
                gui.unlock(name);
            }
        }
        gui.updateTypeList(gui.unlockedTypes);
    }
    function insert(row, replace = false) {
        const name = row.split(' := ')[0];
        if (entered.get(name) === row) return 0;
        if (entered.has(name)) throw Error('different definition '+name);
        const start = performance.now();
        if (!replace && (!gui.getInhabitatArray().length || gui.getInhabitatArray().at(-1)?.value)) gui.updateInhabitList();
        const input = gui.getInhabitatArray().at(-1);
        input.value = row;
        input.onblur(guided ? {batch:true} : {});
        const box = input.parentElement;
        if (box.classList.contains('error') || box.classList.contains('infering') ||
            guided && (!input.verifiedAst || input.dataset.schematic || gui.firstDeferredRow() >= 0))
            throw Error(row+' '+box.textContent.slice(-380));
        entered.set(name,row);
        return performance.now()-start;
    }
    function reject(row,reason){
        const parsed=new ASTParser().parse(row);
        if(!parsed)throw Error('bad syntax: '+row);
        let error;
        try { insert(row) } catch(e) { error=e }
        if(!error||!reason.test(String(error)))
            throw Error('bad rejection '+row+' '+error);
        const last=gui.getInhabitatArray().at(-1);
        last.value='';
        last.onblur({});
    }
    window.checkGoal = ({s,profile,compare}) => {
        grant(s);
        for (const row of s.prefix.flat()) insert(row);
        // Neither the lesson order nor the student's definitions select a goal.
        const goal = s.checkTarget;
        if(s.full!==goal){
            // Both kernels must check the closed elaboration against the
            // literal, unreduced expansion, independent of the solution.
            const parser=new ASTParser();
            const same={type:'===',name:'',nodes:[parser.parse(s.full),parser.parse(goal)]};
            if(!gui.core.checkType(same,[],false))throw Error('abbreviation changed the goal');
        }
        const stats={attempts:0,targetChecks:0,targetMs:0};
        const core=gui.core,check=core.check,checkType=core.checkType;
        if(profile&&guided){
            core.checkType=function(...args){
                stats.attempts++;
                return checkType.apply(this,args);
            };
            core.check=function(node,...rest){
                if(node!==this.state.root?.nodes?.[1])return check.call(this,node,...rest);
                stats.targetChecks++;
                const start=performance.now();
                try{return check.call(this,node,...rest)}finally{stats.targetMs+=performance.now()-start}
            };
        }
        const constructive = s.id === 'opt.poly.give';
        function scan(filter){
            const {rows,matches}=gui.typeQuery(goal,{preferLast:true,constructive,recheck:true,filter});
            return rows.map(matches);
        }
        const start = performance.now();
        const checked = compare&&guided ? scan(true) : null;
        if (checked ? checked.some(Boolean) : gui.queryType(goal,true,constructive,true)) throw Error('already solved');
        const miss = Math.round(performance.now()-start);
        if(profile&&guided){delete core.check;delete core.checkType}
        const times = s.blocks.flat().map(r => insert(r));
        const now = performance.now();
        if (!gui.queryType(goal,true,constructive,true)) throw Error('goal not solved '+(gui.lastQueryReason || ''));
        const hit = Math.round(performance.now()-now);
        if(checked){
            const fast=scan(true);
            const begin=performance.now();
            const full=scan(false);
            stats.baselineMs=Math.round(performance.now()-begin);
            stats.total=full.length;
            for(let i=0;i<full.length;i++)if(full[i]!==fast[i])throw Error('filtered and full scans disagree on candidate '+i);
        }
        if (s.id === 'opt.circle' && gui.queryType(s.checkTarget.replace('(w*w)','w'),true)) throw Error('wrong loop');
        if(guided&&/^opt\.rb\.(table|chain)(Back)?$/.test(s.id)){
            // Swap the two colours or the two strings on just one side.
            // Check the last proof itself, regardless of earlier notes.
            const wrong=s.target.includes('lexR')?s.target.replace('lexR n p q','lexR n q p'):
                s.target.replace('compareR a i j','compareR a j i');
            if(wrong===s.target)throw Error('missing counterexample');
            const test=gui.typeQuery(wrong,{preferLast:true,constructive:false,recheck:true});
            if(test.matches(test.rows[0]))throw Error('reversed comparison accepted');
        }
        if (s.demo) {
            grant(s.demo);
            for (const row of s.demo.lines) insert(row);
        }
        if (s.id === 'opt.probe') {
            // The introductory detector has a longer reach than its two
            // questions suggest. Check its visible traces in the workbook.
            insert('bookProbe := chooseD 2 (peekD 5) (peekD 9)');
            insert('bookDark := rfl : (runD bookProbe quietD=0b)');
            insert('bookNear := rfl : (runD bookProbe (pulseD 5)=1b)');
            insert('bookFar := rfl : (runD bookProbe (pulseD 9)=0b)');
            insert('bookBound := rfl : (runD bookProbe (pulseD 10)=0b)');
        }
        const result=[times.length, Math.round(Math.max(...times)), hit, miss];
        if(profile&&guided)result.push('attempts',stats.attempts,'checks of target',stats.targetChecks,'ms in target',Math.round(stats.targetMs));
        if(checked)result.push('equal rows',stats.total,'full scan ms',stats.baselineMs);
        return result;
    };
    window.checkApplication = ({source,rows,goal,wrong}) => {
        for (const s of source) {
            grant(s);
            for (const row of [...s.prefix.flat(),...s.blocks.flat()]) insert(row);
        }
        for (const row of rows) insert(row);
        const name=rows.at(-1).split(' := ')[0];
        const good=gui.typeQuery(goal,{preferLast:true,constructive:false,recheck:true});
        if(!good.matches(good.rows[0])) throw Error('direct application failed '+name);
        const bad=gui.typeQuery(wrong,{preferLast:true,constructive:false,recheck:true});
        if(bad.matches(bad.rows[0])) throw Error('wrong application accepted '+name);
        insert(name+' : '+goal);
    };
    window.checkGameRoot = s => {
        // A fresh notebook with only the exercise's own notation. The W
        // eliminator cannot expose a reply function until it sees the root.
        grant(s);
        for(const row of s.setup)insert(row);
        const opaque=/非函数尝试作用|non-function attempted to be applied/i;
        if(s.id==='opt.game.limit'){
            const assume='Lr:Px:Board,not (firstB x)->lastB x.';
            reject('noRoot := '+assume+'Lx:Board.Lh:not (firstB x).Li:True.r x h i',opaque);
            insert('reply := ('+assume+'La:U.Lf:a->Board.Lh:not (firstB (treeB a f)).Li:a.r (treeB a f) h i) : '+
                '(Pr:(Px:Board,not (firstB x)->lastB x),Pa:U,Pf:a->Board,Ph:not (firstB (treeB a f)),Pi:a,firstB (f i))');
            return;
        }
        // The door of Z is known, but the two outer sums still need X and Y.
        reject('noRoot := Lx:Board.Ly:Board.La:U.Lf:a->Board.'+
            'Lh:lastB (sumB (sumB x (treeB a f)) (sumB y (treeB a f))).Li:a.h (inl (inr i))',opaque);
        const start='Lx:GameD.Ly:GameD.Lz:GameD.'+
            'Lh:lastB (sumB (sumB (asD x) (asD z)) (sumB (asD y) (asD z))).Li:szD z.';
        insert('leftCopy := '+start+'h (inl (inr i))');
        insert('rightCopy := '+start+'h (inr (inr i))');
    };
    window.checkOtherWitness = s => {
        grant(s);
        for(const row of s.prefix.flat())insert(row);
        // Add an extra legal move to the empty game. The chosen witness now
        // has a different branching type, even for an empty book of games.
        insert('morePages := La:U.Lf:a->Board.ind_Sum (Lz:a+True.Board) f (Lu:True.endB)');
        insert('extraBook := La:U.Lf:a->Board.pair (Lx:Board.Pi:a,firstB (sumB x (f i))) (treeB (a+True) (morePages a f)) (Li:a.leftB (f i) (a+True) (morePages a f) (inl i) (mirrorB (f i)))');
        if(!gui.queryType(s.checkTarget,true,false,true))throw Error('alternative witness rejected');
    };
    window.checkStairVariant = s => {
        grant(s);
        // Compute a column from the previous column, instead of computing
        // rows. The recurrence is still definitional in this operand order.
        for(const row of s.prefix.slice(0,-1).flat())if(!row.startsWith('Combin := '))insert(row);
        insert('byColumn := Ln:nat.Lk:nat.ind_nat (Lx:nat.nat->nat) (Lt:nat.1) (Lj:nat.Lg:nat->nat.ind_nat (Li:nat.nat) 0 (Li:nat.Ls:nat.add (g i) s)) k n');
        insert('Combin := byColumn');
        if(!gui.queryDefPuzzle('Combin'))throw Error('column recursion rejected');
        for(const row of [...s.setup,...s.blocks.flat()])insert(row.replaceAll('diag','diagonal').replaceAll('fib','walks'));
        if(!gui.queryType(s.checkTarget,true,false,true))throw Error('renamed sum rejected');
        for(const wrong of [s.checkTarget.replace(' n 0) Combin',' n 1) Combin'),s.checkTarget.replace(/\(succ n\)$/,'n')]){
            if(wrong===s.checkTarget||gui.queryType(wrong,true,false,true))throw Error('wrong sum or Fibonacci index accepted');
        }
    };
    window.checkStairShadow = s => {
        grant(s);
        for(const row of s.prefix.slice(0,-1).flat())insert(row);
        insert('diagSum := Lf:nat->nat->nat.Ln:nat.0');
        insert('fib := Ln:nat.0');
        insert('bogus := (Ln:nat.refl 0) : ('+s.target+')');
        if(!gui.queryType(s.target,true)||gui.queryType(s.checkTarget,true,false,true))throw Error('zero counts accepted');
    };
    // Earlier versions used two different proof scripts. Neither must
    // require the current lesson's definitions in an existing notebook.
    window.checkStairExpanded = s => {
        grant(s);
        for(const row of s.prefix.slice(0,-1).flat())insert(row);
        for(const row of s.blocks.flat()){
            if(row.startsWith('compareS := '))insert('ways := Ln:nat.pr0 (ind_nat (Li:nat.nat X nat) (1,1) (Li:nat.Lp:nat X nat.(pr1 p,add (pr0 p) (pr1 p))) n)');
            insert(row.replace('diagFrom Combin','ind_nat (Li:nat.nat->nat) (Lt:nat.Combin t 0) (Li:nat.Ld:nat->nat.Lt:nat.add (d (succ t)) (Combin t (succ i)))')
                .replace(s.target,'Pn:nat,diag n 0=ways n')
                .replaceAll('fib (succ (succ n))','ways (succ n)').replaceAll('fib (succ n)','ways n'));
        }
        if(!gui.queryType(s.checkTarget,true,false,true))throw Error('expanded proof rejected');
    };
    window.checkStairLegacy = s => {
        grant(s);
        for(const row of s.prefix.slice(0,-1).flat())insert(row);
        insert('slant := Lf:nat->nat->nat.ind_nat (Ln:nat.nat->nat) (Lt:nat.f t 0) (Ln:nat.Ld:nat->nat.Lt:nat.add (d (succ t)) (f t (succ n)))');
        insert('stepsPair := ind_nat (Ln:nat.nat X nat) (1,1) (Ln:nat.Lp:nat X nat.(pr1 p,add (pr0 p) (pr1 p)))');
        insert('steps := Ln:nat.pr0 (stepsPair n)');
        for(const row of s.blocks.flat()){
            insert(row.replace('diagFrom Combin','slant Combin')
                .replace(s.target,'Pn:nat,slant Combin n 0=steps n')
                .replaceAll('fib (succ (succ n))','steps (succ n)').replaceAll('fib (succ n)','steps n'));
        }
        if(!gui.queryType(s.checkTarget,true,false,true))throw Error('legacy proof rejected');
        for(const row of s.setup)insert(row);
        insert('oldCount := stairCount : ('+s.target+')');
        for(const [i,v] of [0,1,1,2,3,5,8].entries())insert('fibTest'+i+' := rfl : (fib '+i+'='+v+')');
        insert('diagExample := rfl : (diagSum Combin 5=8)');
        insert('finiteExample := rfl : (diagSum (Lm:nat.Lk:nat.k) 3=6)');
    };
    window.checkLEM = s => {
        grant(s);
        for (const row of s.prefix.flat()) insert(row);
        const shortcut = 'shortcutPoly := (Lw:Sf:(Pa:U,a->a),not(f Bool 0b=0b).@LEM @0) : '+s.target;
        let rejected = false;
        try { insert(shortcut); } catch { rejected = true; }
        if (!rejected) throw Error('shortcut accepted before LEM');
        grant({tools:['LEM'],originalNames:['LEM']});
        insert(shortcut,true);
        if (!gui.queryType(s.checkTarget,true)) throw Error('LEM not available in general notebook');
        if (guided) {
            insert('optDecide := @LEM @0');
            insert('optAlias := optDecide');
            insert(shortcut.replace('shortcutPoly','optByAlias').replace('@LEM @0','optAlias'));
            if (gui.queryType(s.checkTarget,true,true,true)) throw Error('LEM alias solved constructive goal');
            for (const row of s.blocks.flat()) insert(row);
            if (!gui.queryType(s.checkTarget,true,true,true)) throw Error('constructive proof rejected after LEM');
        }
    };
    window.checkShadow = s => {
        grant(s);
        insert('Board := True');
        insert('firstB := Lx:Board.False');
        insert('lastB := Lx:Board.False');
        insert('dummy := Lx:Board.Lp:firstB x.Lq:lastB x.p');
        if (!gui.queryType(s.target,true) || gui.queryType(s.checkTarget,true,false,true))
            throw Error('checking an altered board must fail only on the fully expanded target');
    };
}
const browser = await chromium.launch();
try {
    const versions=process.argv.includes('--guided')?[true]:process.argv.includes('--original')?[false]:[true,false];
    for (const guided of versions) {
        console.log(guided ? 'guided' : 'original','| rows | max row/table (ms) | submit (ms) | absent (ms)');
        let notebook;
        const applications=process.argv.includes('--applications');
        for (const q of sequence) {
            if (selected.length && !selected.includes(q.id)) continue;
            if (applications) {
                const example=answers[q.id].application;
                if(!example || !guided)continue;
                const page=await pageFor(browser,true);
                try{
                    await page.evaluate(initType,true);
                    await page.evaluate(data=>window.checkApplication(data),{...example,source:example.source.map(id=>stage(byId.get(id)))});
                    console.log(q.id,'direct application OK');
                } finally {await page.close()}
                continue;
            }
            const classic = q.kind !== 't';
            const page = !classic && notebook || await pageFor(browser, guided, classic);
            try {
                if (!classic && !notebook) {
                    await page.evaluate(initType,guided);
                    if (continuous) notebook = page;
                }
                const stats = classic ? await page.evaluate(checkClassic,{...stage(q),original:!guided}) :
                    await page.evaluate(args => window.checkGoal(args),{s:stage(q),profile:process.argv.includes('--profile'),compare:process.argv.includes('--compare')});
                console.log(q.id, stats.join(' '));
            } catch (e) {
                process.exitCode = 1;
                console.error(q.id, e.message);
                if (continuous) break;
            } finally {
                if (page !== notebook) await page.close();
            }
            if (answers[q.id].alternative) {
                const next = await pageFor(browser, guided, true);
                try {
                    const stats = await next.evaluate(checkClassic,{...stage(q),alternative:answers[q.id].alternative});
                    console.log(q.id+' + poly',stats.join(' '));
                } finally {
                    await next.close();
                }
            }
        }
        await notebook?.close();
        if(applications)continue;
        for (const [id,method] of [['opt.game.clash','checkShadow'],['opt.game.book','checkOtherWitness'],['opt.poly.give','checkLEM'],
            ['opt.game.limit','checkGameRoot'],['opt.game.cancel','checkGameRoot'],
            ['opt.stairs','checkStairVariant'],['opt.stairs','checkStairShadow'],['opt.stairs','checkStairLegacy'],['opt.stairs','checkStairExpanded']]) {
            if (selected.length && !selected.includes(id)) continue;
            const page = await pageFor(browser, guided);
            try {
                await page.evaluate(initType,guided);
                const {setup,statementTools:tools}=electiveById.get(id);
                const s=method==='checkGameRoot'?{id,setup,tools,originalNames:names(tools)}:stage(byId.get(id));
                if(method==="checkStairLegacy"||method==="checkStairExpanded")s.blocks=historicalStairs;
                await page.evaluate(({s,method}) => window[method](s),{s,method});
            } finally {
                await page.close();
            }
        }
    }
} finally {
    await browser.close();
}

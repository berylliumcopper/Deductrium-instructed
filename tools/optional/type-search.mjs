// node tools/optional/type-search.mjs
// Compare *every* candidate with the unfiltered assertion. Also compare
// the worker's first witness, including cases that need a second packet.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {lessons} from '../../guided/optional/lessons.mjs';
import {answers} from '../../guided/optional/answers.mjs';
import assert from 'node:assert/strict';
const req=createRequire(import.meta.url);
const {chromium}=req(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const root=new URL('../../guided/',import.meta.url);
const html=(await readFile(new URL('workbench.html',root),'utf8')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
const b=await chromium.launch();
const all=[];

async function suite(name,entries,tests,{retry,edit,constructive=false}={}){
 const page=await b.newPage();
 await page.context().route('**/*',r=>{
   const path=new URL(r.request().url()).pathname.slice(1);
   if(!path)return r.fulfill({body:html,contentType:'text/html;charset=utf-8'});
   if(!/^[\w./-]+\.m?js$/.test(path)||path.includes('..'))return r.abort();
   return r.fulfill({path:fileURLToPath(new URL(path,root)),contentType:'text/javascript;charset=utf-8'});
 });
 await page.goto('http://test.local/');
 const result=await page.evaluate(async({entries,tests,retry,edit,constructive})=>{
   document.body.style.display='none';
   const {TTGui}=await import('/engine/tt/gui.js');
   const {Core}=await import('/engine/tt/core.js');
   const {searchNotebook}=await import('/engine/tt/type-search.js');
   const gui=new TTGui(true,true);
   gui.updateTypeList(gui.unlockedTypes);
   let issues=[], deferred=-1, comparisons=0, rejections=0, accepted=0, saved=0, timed=false, restored=false;
   const valid=source=>{
     if(!gui.getInhabitatArray().length||gui.getInhabitatArray().at(-1).value)gui.updateInhabitList();
     const input=gui.getInhabitatArray().at(-1);
     const [line,want]=typeof source==='string'?[source,true]:source;
     input.value=line;
     input.onblur({batch:true});
     const ok=!!input.verifiedAst;
     if(ok!==want)issues.push(['row',line,ok,input.parentElement.textContent.slice(-180)]);
     return input;
   };
   const inputs=entries.map(valid);
   const get=label=>Number.isSafeInteger(label)?inputs.at(label):inputs.find(x=>x.value===label||x.value.startsWith(label+' := '));
   deferred=gui.firstDeferredRow();
   // Probing a named computed return must not expand its saved inference
   // contexts, even on the local (worker unavailable) route.
   if(get('closedBranch')){
     const q=gui.typeQuery('nat->nat',{recheck:true,filter:true});
     const row=get('closedBranch'),table=gui.core.state.defTypes.closedBranch[1];
     const getter=()=>Object.getOwnPropertyDescriptor(table,'list')?.get;
     const before=getter();
     if(!before||!q.candidate(row)||q.matches(row)||getter()!==before)issues.push(['probe changed source']);
     // Model a costly unproductive probe, first without, then with an
     // intervening expensive assertion. Use logical time, not CPU speed.
     const {computedFilter}=await import('/engine/tt/type-filter.js');
     const ordinary=q.candidate(get('idn : family 1b')).ast;
     const mismatch=q.candidate(row).ast;
     const old=Core.prototype.whnf;
     let clock=0,charged=false;
     Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
     Core.prototype.whnf=function(...args){
       if(!charged){clock+=10;charged=true}
       return old.apply(this,args);
     };
     try{
       const filter=computedFilter(gui.core.state,q.ref);
       if(filter(ordinary)||filter(mismatch)||!charged)issues.push(['expected full assertion']);
       clock+=500;
       if(!filter(mismatch)||filter(ordinary))issues.push(['probe did not resume safely']);
       if(q.matches(row)||!q.matches(get('idn : family 1b')))issues.push(['budget changed verdict']);
     }finally{
       Core.prototype.whnf=old;
       delete performance.now;
     }
   }
   function check(goal,positive=[],negative=[],pruned=[],computed=[]){
     const count={base:0,filter:0};let kind='base';
     const checker=gui.core.checkType;
     gui.core.checkType=function(...args){count[kind]++;return checker.apply(this,args)};
     try{
       const compare=filter=>{
         kind=filter?'filter':'base';
         const {rows,matches}=gui.typeQuery(goal,{preferLast:true,recheck:true,constructive,filter});
         return new Map(rows.map(row=>[row,matches(row)]));
       };
       const base=compare(false),filtered=compare(true);
       if(pruned.length){
         const {candidate}=gui.typeQuery(goal,{preferLast:true,recheck:true,constructive});
         for(const label of pruned){
           const row=get(label);
           if(!row?.verifiedAst||base.get(row)||candidate(row))issues.push(['not pruned',goal,label]);
         }
       }
       // A reducible family may produce a function, or a sum, depending
       // on its argument. Only the latter can be excluded here.
       if(computed.length){
         const {candidate,matches}=gui.typeQuery(goal,{preferLast:true,recheck:true,constructive});
         for(const label of computed){
           const row=get(label),before=count.filter;
           if(!row?.verifiedAst||base.get(row)||!candidate(row)||matches(row)||before!==count.filter)
             issues.push(['expected computed mismatch',goal,label]);
         }
       }
       for(const input of inputs){
         const ok=base.get(input);
         if(ok!==filtered.get(input))issues.push(['different',input.value,goal.slice(0,100),ok,filtered.get(input)]);
         if(ok)accepted++;else rejections++;
         comparisons++;
       }
       if(count.filter>count.base)issues.push(['extra checks',count,goal.slice(0,100)]);
       saved+=count.base-count.filter;
       for(const label of positive)if(!base.get(get(label))){
         const row=get(label),why=[];
         if(row){
           const check=gui.core.checkType;
           gui.core.checkType=function(...args){
             try{const v=check.apply(this,args);why.push([args[0].type,!!v]);return v}
             catch(e){why.push([args[0].type,String(e)]);throw e}
           };
           gui.typeQuery(goal,{preferLast:true,recheck:true,constructive,filter:false}).matches(row);
           gui.core.checkType=check;
         }
         issues.push(['should match',goal.slice(0,100),label,!!row,row?.value,why]);
       }
       for(const label of negative)if(!get(label)||base.get(get(label)))issues.push(['should fail',goal.slice(0,100),label]);
     }finally{delete gui.core.checkType}
   }
   for(const x of tests)check(...x);
   const workerStats={runs:0,retries:0,passed:0,rejected:0,empty:0};
   if(inputs.length>20&&deferred<0){
     const Native=Worker, originalWarn=console.warn;
     let foundIndex,called,split=false;
     globalThis.Worker=class extends Native{
       constructor(...args){
         super(...args);
         workerStats.runs++;
         this.addEventListener('message',({data})=>{
           if(data.needTypes)workerStats.retries++;
           if(data.found!=null){called=true;foundIndex=data.found?data.index:-1}
         });
       }
       postMessage(packet){
         // Exercise lazy lookup even if prefetching has covered every
         // name. Preserve wire order and session offsets across the split.
         if(split && packet.items){
           this.delayed=packet.types;
           packet={...packet,types:[],deferred:[...packet.deferred,...this.delayed.map(([name])=>name)]};
         }else if(this.delayed){
           packet={...packet,types:[...this.delayed,...packet.types]};
           this.delayed=null;
         }
         return super.postMessage(packet);
       }
     };
     console.warn=(...args)=>{if(String(args[0]).includes('后台验题'))issues.push(['fallback',...args.map(String)]);else originalWarn(...args)};
     try{
       for(const [goal] of tests){
         const direct=gui.typeQuery(goal,{preferLast:true,recheck:true,constructive,filter:false});
         const expected=direct.rows.findIndex(direct.matches);
         const q=gui.typeQuery(goal,{preferLast:true,recheck:true,constructive,filter:true});
         const hasCandidates=q.rows.some(q.candidate);
         called=false;foundIndex=-1;
         const observed=await searchNotebook(gui,q,new AbortController().signal,()=>{});
         if(called!==hasCandidates||observed!==(expected>=0)||foundIndex!==expected)issues.push(['worker',goal.slice(0,100),called,hasCandidates,expected,foundIndex,observed]);
         if(!called)workerStats.empty++;
         else if(observed)workerStats.passed++;
         else workerStats.rejected++;
       }
       if(retry){
         const [goal]=retry;
         const direct=gui.typeQuery(goal,{preferLast:true,recheck:true,filter:false});
         const expected=direct.rows.findIndex(direct.matches);
         // Run once normally, then with an empty first packet. The same
         // witness must be selected and only the second run should retry.
         for(const force of [false,true]){
           split=force;
           const retries=workerStats.retries;
           const q=gui.typeQuery(goal,{preferLast:true,recheck:true});
           called=false;foundIndex=-1;
           const observed=await searchNotebook(gui,q,new AbortController().signal,()=>{});
           if(!observed||!called||foundIndex!==expected||workerStats.retries!==retries+Number(force))
             issues.push(['packet split',force,foundIndex,expected,workerStats.retries-retries]);
         }
         split=false;
       }
       // A worker startup error must lead to a fresh local judgment for
       // both passing and failing terms, without accepting a partial job.
       globalThis.Worker=class { constructor(){throw Error('unavailable')} };
       let warnings=0;
       console.warn=()=>warnings++;
       for(const [goal] of tests.slice(0,3)){
         const direct=gui.typeQuery(goal,{preferLast:true,recheck:true,filter:false});
         const expected=direct.rows.some(direct.matches);
         const q=gui.typeQuery(goal,{preferLast:true,recheck:true});
         const actual=await searchNotebook(gui,q,new AbortController().signal,()=>{});
         if(actual!==expected)issues.push(['fallback changed outcome',goal,actual,expected]);
       }
       if(!warnings)issues.push(['missing worker fallback']);
     }finally{globalThis.Worker=Native;console.warn=originalWarn}
   }
   if(retry){
     const [goal,label]=retry, input=get(label);
     const query=()=>gui.typeQuery(goal,{preferLast:true,recheck:true,filter:true}).matches(input);
     const old=Date.now;let tick=old();
     // Deterministic timeout in fillInfered with native row budgets.
     try {
       Date.now=()=>tick+=60000;
       timed=!query()&&gui.lastQueryReason.includes('超时');
     }finally{Date.now=old}
     restored=query();
     if(!timed||!restored)issues.push(['timeout/retry',timed,restored]);
     check(goal,[label]);
   }
   if(edit){
     const [idx,source,testsBeforeRecheck,testsAfterRecheck]=edit;
     inputs[idx].value=source;
     for(const x of testsBeforeRecheck)check(...x);
     for(let i=idx;i<inputs.length;i++)inputs[i].onblur({batch:true});
     for(const x of testsAfterRecheck)check(...x);
   }
   return {n:inputs.length,goals:tests.length,deferred,comparisons,accepted,rejections,saved,...(retry?{timed,restored}:{}),workerStats,issues};
 },{entries,tests,retry,edit,constructive});
 await page.close();
 console.log(name,JSON.stringify(result));all.push({name,...result});
}
try {
await suite('shapes',[
 '0','1b','true','succ','nat','Bool','U','U1','0 : nat',
 ['0 : U',false],['qbad := 0 : Bool',false],['qbad := 0 : 0=1',false],
 'natAlias := nat','nt := natAlias','fa := nt -> nt','fb := fa',
 'q := Ln:nt.n','r := q : fb','r','q 0','(Ln:nt.n) : nat->nat',
 'Ln:nat.n','(Ln:nat.n) : Pm:nat,nat','v := Lx:nt.Ly:Bool.x',
 'Ls:Bool.0','m := (0,1b)','(0,1b)','d := pair (Lx:nat.x=x) 0 (refl 0)',
 'te := Sx:nat,x=x','ke := d : te','Lx:nat.refl x',
 'refl 0','@refl @0 nat 0','refl (add 1 1) : 2=2','refl 3 : 3=succ 2',
 't := Ln:nat.refl n','u := t : Pz:nat,z=z',
 'branch := Wa:U,a','dead := sup (La:U.a) False (ind_False (Lu:False.branch))',
 'ha := Lk:branch.k','fn := La:U.Lx:a.x','dyn := ind_Bool (Lt:Bool.U) nat Bool 0b',
 'z := 0 : dyn','fnt := (Lq:U.q) (Bool->Bool)','ann := Lx:Bool.x : fnt',
 'ty := Lk:nat.U','1 === succ 0','(Lx:nt.x) 0','h := 0 : (Lx:U.x) nat',
 'ff := (Lx:nat.nat) 0','hz := 0 : ff','0 : nt','refl true : true=true',
 ['badty := nat : U1',false],['p := _ : nat',false],['draft := ?x',false],
 ['q := true',false],['refl true : 0=0',false],['bad := refl 1 : 0=1',false],
 'Lc:nt.ind_nat (Lx:nat.nat) 0 (Li:nat.succ) c',
 'alt := Ln:nat.add n 0','alias := alt','factored := Ln:nat.alias n',
 'caseval := ind_Bool (Lz:Bool.nat) 0 1 1b',
 'nested := Lx:nt.Lx:Bool.x',
 'ig := La:U.Ly:a.refl y',
],[
 ['nat',['0','0 : nt','q 0','(Lx:nt.x) 0','z','h','hz','caseval'],['1b','dead','qbad','0 : U','p','draft','bad']],
 ['nt',['0','q 0','0 : nt','0 : nat'],['1b','dead','qbad']],
 ['Bool',['1b'],['0','true','q','bad']],
 ['U',['nat','Bool','nt','fa','te'],['0','U','branch','badty']],
 ['U1',['U','branch'],['nat','0','U1']],
 ['U2',['U1'],['U','nat']],
 ['U_',['U','nat']],
 ['nat->nat',['q','r','succ','Ln:nat.n','(Ln:nt.n) : nat->nat','alt','alias','factored','Lc:nt.ind_nat (Lx:nat.nat) 0 (Li:nat.succ) c'],['0','m','fn','ann']],
 ['Pv:nat,nt',['q','r','Ln:nat.n','(Ln:nat.n) : Pm:nat,nat']],
 ['fb',['r','succ','alt','(Ln:nt.n) : nat->nat']],
 ['nat->Bool->nat',['v'],['q','nested']],
 ['nat->Bool->Bool',['nested'],['v']],
 ['Bool->nat',['Ls:Bool.0'],['q']],
 ['Bool->Bool',['ann'],['q']],
 ['(Lx:U.x->x) nat',['q','r'],['m','ann']],
 ['(Lnat:U.nat->nat) Bool',['ann'],['q','r']],
 ['(Lx:U.x) (nat->nat)',['q','r'],['m']],
 ['dyn',['0','z','0 : nt'],['1b']],
 ['nat X Bool',['m','(0,1b)'],['d','q']],
 ['Si:nt,Bool',['m','(0,1b)'],['d']],
 ['Sx:nat,x=x',['d','ke'],['m','q']],
 ['te',['ke','d'],['t','m']],
 ['0=0',['refl 0','@refl @0 nat 0'],['0','refl true : 0=0','bad']],
 ['0=1',[],['0','refl 0','bad']],
 ['2=2',['refl (add 1 1) : 2=2'],['refl 0']],
 ['Pz:nat,z=z',['u','t','Lx:nat.refl x'],['q','fn']],
 ['Pa:U,Pb:a,b=b',['ig'],['t','fn']],
 ['branch',['dead'],['ha','0']],
 ['Wq:U,q',['dead'],['ha','q']],
 ['(Wy:U,y)->(Wt:U,t)',['ha'],['q','m','dead']],
 ['Pt:U,t->t',['fn'],['q','dead']],
 ['nat+Bool'],['U@'],['@eq @0 nat 0 0'],['(Lx:U.x) Bool'],['True'],['False'],['Pz:nt,U1',['ty']],
],{retry:['Pz:nat,z=z','u']});
// Arbitrary names, aliases, changed binders and calculations in both the
// candidate type and the goal. Only the outer constructors can rule out a row.
await suite('rigid',[
 'true','0b','1b','nat','2','side := True + Bool','near := inl true : side','far := inr 0b : True + Bool',
 'middle := near','here := [0]','wrapped := [[nat]]','there := [2] : wrapped',
 'origin := refl 0','same := @refl @0 nat 0','zeroPath := 0=0','again := origin : zeroPath',
 'copy := Lx:nat.x','first := Lz:nat.inl true : Pw:nat,side',
 'hide := Ln:nat.[n]','reflEach := Li:nat.refl i',
 'prf := (Lx:True.x) : True->True',
 'test := ind_Bool (Lx:Bool.U) side wrapped 0b','picked := near : test',
 'another := (La:U.a) wrapped','choice := [1] : another',
 'neutral := ind_Bool (Li:Bool.U) (nat->nat) side 0b','applied := copy : neutral'
],[
 ['nat->nat',['copy','applied'],[],['true','0b','1b','nat','2','near','far','middle','here','there','origin','same','again','first','hide','reflEach']],
 ['True+Bool',['near','far','middle','picked'],[],['here','there','origin','copy']],
 ['@Sum @0 @0 True Bool',['near','far','middle','picked'],[],['there','copy']],
 ['[[nat]]',['here','there','choice'],[],['near','origin','copy']],
 ['@Trunc @0 nat',['here','there','choice'],[],['near','copy']],
 ['0=0',['origin','same','again'],[],['near','here','copy']],
 ['@eq @0 nat 0 0',['origin','same','again'],[],['here','copy']],
 ['Pm:nat,True+Bool',['first'],[],['hide','reflEach','copy']],
 ['Pm:nat,[[nat]]',['hide'],[],['first','reflEach','copy']],
 ['Pm:nat,m=m',['reflEach'],[],['first','hide','copy']],
 ['test',['near','far','middle','picked']],
 ['neutral',['copy','applied']],
 ['(Lx:U.x) (True+Bool)',['near','far','middle','picked']],
 ['ind_Bool (Lx:Bool.U) side wrapped 1b',['here','there','choice']],
 // Desugaring precedes marking bound variables, so even a name inserted
 // by the parser can denote a local parameter. Each computation gives Π.
 ['(Leq:nat->nat->U.0=0) (Lx:nat.Ly:nat.nat->nat)',['copy']],
 ['(L@Trunc:Pu:U@,Uu->Uu.[[nat]]) (Lu:U@.La:Uu.a->a)',['copy']],
 ['(L@Sum:Pu:U@,Pv:U@,Uu->Uv->Uu.nat+Bool) (Lu:U@.Lv:U@.La:Uu.Lb:Uv.a->a)',['copy']],
]);
// Compare inferred signatures, explicit annotations and the worker path.
// The two branches differ only in a Boolean argument. The function branch
// must never be lost even when the result is hidden behind an alias.
await suite('computed',[
 'closedBranch := 0 : ind_Bool (Lx:Bool.U) nat Bool 0b',
 'whole := True + Bool','fn := nat->nat',
 'fam := Li:Bool.ind_Bool (Lj:Bool.U) whole fn i',
 'family := fam','funSide := family 1b','otherSide := family 0b',
 'idn := Ln:nat.n','input := inl true : whole',
 'left := input : fam 0b','right := idn : fam 1b',
 'input : family 0b','idn : family 1b',
 'input : otherSide','idn : funSide',
 'lhs := left','rhs := right','rhs','lhs',
 'again := Lx:nat.rhs x','passAlong := La:U.Lv:a.v',
 'passAlong (fam 1b) rhs','passAlong (fam 0b) lhs',
 'unit := Li:Bool.ind_Bool (Lj:Bool.U) True fn i',
 'true : unit 0b','idn : unit 1b',
 'aFamily := Lx:U.Lb:Bool.ind_Bool (Lj:Bool.U) x (x->x) b',
 'idn : aFamily nat 1b','0 : aFamily nat 0b',
 ['input : family 1b',false],['rhs : family 0b',false]
],[
 ['nat->nat',['right','idn : family 1b','idn : funSide','rhs','again','idn : unit 1b','idn : aFamily nat 1b'],
     ['left','input : otherSide','lhs','true : unit 0b'],[],['input : family 0b','true : unit 0b','0 : aFamily nat 0b','closedBranch']],
 ['Px:nat,nat',['passAlong (fam 1b) rhs','idn : unit 1b'],['passAlong (fam 0b) lhs','0 : aFamily nat 0b']],
 ['whole',['left','lhs','input : family 0b','passAlong (fam 0b) lhs'],['right','rhs']],
 ['fam 1b',['idn','right','rhs'],['left','lhs']],
 ['fam 0b',['input','left','lhs'],['right','rhs']],
 ['Si:nat,True',[],['left','right','true : unit 0b']],
 ['nat X nat',[],['left','right','true : unit 0b']],
 ['Wa:U,a',[],['left','right','0 : aFamily nat 0b']]
]);
// A variable cannot select a Boolean branch. A constant or a beta
// redex can. Compare both to full assertions, including the same bound
// name shadowed by an inner lambda and the same type under a new name.
const choose = 'ind_Bool (Lx:Bool.U) nat (nat->nat) ';
await suite('dependent',[
 'family := Li:Bool.'+choose+'i','pass := Lk:nat.k',
 'byCases := ind_Bool family 0 pass','renamed := Lb:Bool.byCases b',
 'under := byCases : Pi:Bool,family i','given := byCases : Pi:Bool,'+choose+'i',
 'byCases : Pj:Bool,'+choose+'j',
 'aZero := Lb:Bool.0','aFunction := Lb:Bool.Ln:nat.n',
 'aType := Lb:Bool.nat','aPair := Lb:Bool.(0,0)',
 'byCases 1b','byCases 0b','family 0b','family 1b',
 'Lq:Bool.byCases q','Lq:Bool.0','Lq:Bool.pass',
 'aPath := Lk:Bool.refl k','bId := Li:Bool.i','bId',
 'near := Lx:Bool.Lp:family x.p'
],[
 ['Pz:Bool,'+choose+'z',['byCases','renamed','given','under','byCases : Pj:Bool,'+choose+'j','Lq:Bool.byCases q'],
     ['aZero','aFunction','near'],[],['aZero','aFunction','aType','aPair','aPath','bId','near']],
 ['P0b:Bool,'+choose+'0b',['byCases','given','renamed'],['aZero','aFunction']],
 ['Pz:Bool,'+choose+'0b',['aZero','Lq:Bool.0'],['aFunction','byCases']],
 ['Pz:Bool,'+choose+'1b',['aFunction','Lq:Bool.pass'],['aZero','byCases']],
 ['Pz:Bool,'+choose+'((Lz:Bool.z) 1b)',['aFunction'],['aZero','byCases']],
 ['Pz:Bool,'+choose+'((Lz:Bool.z) z)',['byCases','given','Lq:Bool.byCases q'],['aZero','aFunction']],
 ['Pz:Bool,family z',['byCases','renamed'],['aZero','aFunction']],
 ['Pz:Bool,(family z)->family z',['near'],['aZero','aFunction']]
]);
await suite('scope',[
 'shadow := nat','tyAlias := shadow','BoolAlias := Bool','value := 0 : tyAlias',
 'Lshadow:U.Lx:shadow.x','Lnat:U.Lx:nat.x','LBool:U.Lx:Bool.x',
 'poly := Lshadow:U.Lx:shadow.x','L?local:U.Lx:?local.x',
 'anon := L_:U.Lx:shadow.x','Lshadow:U.value','Lshadow:Bool.Ly:tyAlias.y',
 'a := Lx:nat.Lx:Bool.x','b := Lx:Bool.Lx:nat.x','p := Lshadow:U.Lq:tyAlias.q',
 'g := Lx:U.Lx:x.x','q1 := Lnat:U.value',
 'nested := Lshadow:U.Ly:shadow.Lshadow:Bool.y',
 'u := Lx:shadow.Lx:Bool.Lx:True.x','Lq:U.Lw:Bool.Lw:q.w',
],[
 ['Pz:U,z->z',['Lshadow:U.Lx:shadow.x','Lnat:U.Lx:nat.x','LBool:U.Lx:Bool.x','poly','g','L?local:U.Lx:?local.x'],['p','a','value']],
 ['Pshadow:U,shadow->shadow',['poly','g'],['p','anon']],
 ['Pnat:U,nat->nat',['poly','g'],['p','anon']],
 ['Pq:U,nat->nat',['p','anon'],['poly']],
 ['Pq:U,nat',['Lshadow:U.value','q1'],['p']],
 ['Pq:Bool,nat->nat',['Lshadow:Bool.Ly:tyAlias.y'],['p','a']],
 ['Pq:U,Pr:q,Bool->q',['nested'],['poly']],
 ['(Lshadow:U.Pq:U,shadow->shadow) nat',['p'],['poly']],
 ['Pq:U,Pr:Bool,q->q',['Lq:U.Lw:Bool.Lw:q.w'],['nested']],
 ['nat->Bool->Bool',['a'],['b']],['Bool->nat->nat',['b'],['a']],
 ['nat->Bool->True->True',['u'],['b']],
]);
await suite('edit',['ty := nat','second := ty','z := 0 : second','z','0 : second','1b'],[
 ['nat',['z','0 : second'],['1b']],['Bool',['1b'],['z']],
],{edit:[0,'ty := Bool',[['U',['second'],[0]]],[['nat',[],[2,3,4,5]],['Bool',[5],[2,3,4]]]]});
const q=lessons.find(q=>q.id==='opt.game.mirror');
const rename=s=>s.replace(/\bBoard\b/g,'field').replace(/\bsumB\b/g,'joinB').replace(/\bmirrorAt\b/g,'goalB').replace(/\bmirrorStep\b/g,'dupStep').replace(/\bmirrorB\b/g,'copyB');
const gs=q.setup.map(rename);
const [motive,step,solution]=answers[q.id].blocks.flat().map(rename);
const term=solution.split(' := ')[1].replace('goalB','('+motive.split(' := ')[1]+')').replace('dupStep','('+step.split(' := ')[1].replaceAll('goalB','('+motive.split(' := ')[1]+')')+')');
const fork='Ld:field.copyB d';
const dummy=['Board := True','sumB := Lx:True.Ly:True.x','mirrorB := Lg:Board.g'];
await suite('game',[
 ...dummy,...gs,motive,step,solution,term,fork,'through := copyB','again := through',
 'converted := again : '+rename(q.target),'Lfield:(Wa:U,a).again field',
 'again : '+rename(q.target),'fieldCopy := field','(Lt:fieldCopy.again t) : '+rename(q.target),
 ['again : Pz:field,firstB (joinB z z)',false],
 ['unfinished := _ : '+rename(q.target),false],
],[
 [q.checkTarget,['copyB',term,fork,'through','again','converted','Lfield:(Wa:U,a).again field','again : '+rename(q.target),'(Lt:fieldCopy.again t) : '+rename(q.target)],['mirrorB','unfinished','goalB','dupStep']],
 [rename(q.target),['again','converted','copyB',term],['mirrorB']],
 ['Pz:field,firstB (joinB z z)',[],['again','converted','copyB',term,'unfinished']],
 ['Pz:field,z=z',[],['again','converted','copyB',term]],
 ['Pa:U,Pa:(a->field),field'],['field',['endB'],['mirrorB']],
],{retry:[q.checkTarget,'converted']});
await suite('deferred',[
 ['a := (Lx:U.x) (_ + _)',false],['(Lx:_.a) 0',false],['inl 0 : a',false],
 '0','1b','f := Ln:nat.n','nt := nat',
],[
 ['nat',['0'],['nt','a','f']],['U',['nt'],['f','a']],['a',[],[0,1,2]],['nat->nat',['f'],['0','nt']],
]);
assert(all.some(row=>row.workerStats.retries>0));
assert.equal(all.reduce((s,a)=>s+a.issues.length,0),0);
assert(all.every(a=>a.name==='deferred'?a.saved===0&&a.deferred===0:a.saved>0));
}finally{await b.close()}

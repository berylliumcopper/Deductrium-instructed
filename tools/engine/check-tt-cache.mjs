// Native and trial modules run with the same runtime parser. Internal access
// exists only here, so snapshots can test laziness before public Map access.
import fs from 'node:fs';
import assert from 'node:assert/strict';
globalThis.window={};
(await import('../../original/deductrium-20261212/deductrium-main/js/lang.js')).langMgr.lang='zh';
const run=async (name,trial)=>{
    const imports=new URL(name,import.meta.url);
    let s=fs.readFileSync(new URL(name,import.meta.url),'utf8').replace(/from "([^"]+)"/g,(_,x)=>'from "'+new URL(x,imports)+'"');
    s+='\nexport {parser};'+(trial?'export {beginList,listOf,nameCursors};':'export const nameCursors=new WeakMap(),beginList=()=>{},listOf=t=>t.list;');
    return import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
};
const lib=[await run('../../original/deductrium-20261212/deductrium-main/js/tt/core.js',false),await run('../../guided/engine/tt/core.js',true)];
const core=lib.map(({Core})=>new Core());
const {serializeDefType,deserializeDefType,InferTable}=lib[1];
function roundtrip(type,writer,reader) {
    return deserializeDefType(structuredClone(serializeDefType(type,writer)),reader);
}
let seed=11437;
const random=n=>(seed=(1664525*seed+1013904223)>>>0)%n;
const fresh=()=>core.map(c=>{c.clearState();return c.state.bondVarRel});
const same=pair=>assert.deepStrictEqual(pair[1],pair[0]);
// Updating an attached type alone does not make the term change. A shared
// metavariable, on the other hand, gets one substitution per occurrence.
same(lib.map(({Core,wrapVar,wrapApply})=>{
    const c=new Core();c.clearState();
    const rel=c.state.inferTable.rel;
    rel['?a']=wrapVar('?b');
    rel['?b']=wrapVar('nat');
    const term=wrapApply(wrapVar('f'),wrapVar('x'));
    term.checked=wrapVar('?a');
    const shared=wrapVar('?a'),twice=wrapApply(shared,shared);
    const flags=[c.fillInfered(term),term.checked.name,c.fillInfered(term),
        c.fillInfered(twice),c.fillInfered(twice),c.fillInfered(wrapVar('?missing'))];
    assert.deepEqual(flags,[false,'?b',false,true,false,false]);
    assert.equal(twice.nodes[0],twice.nodes[1]);
    assert.equal(shared.name,'nat');
    return {term,twice,flags,rel};
}));
// Advance the clock just after the first substitution. A short pass must
// notice on return, a long one before it touches the last variable.
{
    const {Core,wrapVar,wrapApply}=lib[1];
    const now=Date.now,previous=Core.timeoutOccured;
    try{
        for(const length of [0,512]){
            const c=new Core();c.clearState();c.state.time=100;
            c.state.inferTable.rel['?a']=wrapVar('nat');
            const first=wrapVar('?a'),last=wrapVar('?a');
            for(let i=0;i<length;i++)last.checked={...wrapVar('U'),checked:last.checked};
            Core.timeoutOccured=false;
            Date.now=()=>100+Core.timeout+Number(first.name==='nat');
            assert.throws(()=>c.fillInfered(length?wrapApply(first,last):first),/类型推断超时/);
            assert.equal(Core.timeoutOccured,true);
            assert.equal(first.name,'nat');
            if(length)assert.equal(last.name,'?a');
            const late=wrapVar('?a');
            assert.throws(()=>c.fillInfered(late),/类型推断超时/);
            assert.equal(late.name,'?a');
        }
    }finally{
        Date.now=now;
        Core.timeoutOccured=previous;
    }
}
console.log('Inference substitution order and timeout checks passed');
const dump=p=>p.map(ds=>{const d=ds.clone();return [[...d.parent],[...d.size]]});
for(let test=0;test<100;test++){
    let pair=fresh(),width=150;
    for(let depth=0;depth<5;depth++){
        const d=fresh();
        for(let i=0;i<10;i++)for(const ds of d)ds.union(i+1,i+3);
        for(let j=0;j<2;j++){
            for(let i=0;i<2;i++)d[i].merge(pair[i],15+j*width);
        }
        width=2*width+30;
        for(let i=0;i<50;i++){
            const x=random(width)+1,y=random(width)+1;
            if(i%3===0)same(d.map(ds=>ds.eq(x,y)));
            else d.forEach(ds=>ds.union(x,y));
        }
        same(d.map(ds=>ds.eq(undefined,Infinity)));
        same(d.map(ds=>ds.eq(2,undefined)));
        same(dump(pair));
        pair.forEach(ds=>ds.union(1,8));
        const after=roundtrip([null,new InferTable(),d[1],width])[2];
        same(dump([d[0],after]));
        same(dump(d));
        pair=d;
    }
    if(test%2===0){
        const d=fresh();
        for(let i=0;i<2;i++)d[i].merge(pair[i],1);
        for(let i=0;i<2;i++)d[i].merge(pair[i],1);
        same(dump(d));
    }
    same(pair.map(ds=>structuredClone(ds)));
    pair.forEach(ds=>ds.union(1,2));
    same(dump(pair));
}
console.log('100 DSU trials passed');
function contexts(seed){
    return lib.map(({Core,InferTable,beginList,parser,nameCursors,listOf})=>{
        const c = new Core();
        const create=(k)=>{
            c.clearState();
            const t=c.state.inferTable;
            for(const key of ['2','named','10','0','000',String(20+k)])t.list.set(key,[[key,parser.parse('Pa:?named,?2'),k+2]]);
            t.rel['?named:']=parser.parse('?2');
            t.solved.add('?2');
            beginList(t);
            nameCursors.set(t,0);
            return t;
        };
        let t=create(seed),b=c.state.bondVarRel;
        const history=[],keep=[];
        for(let k=0;k<5;k++){
            const cached=t.clone(),old=t;
            const oldB=b;
            t=create(seed+k);
            b=c.state.bondVarRel;
            const context=[['ctx',parser.parse('Pa:?10,?0'),17]];
            for(let j=0;j<2;j++){
                if(j)cached.solved.add('?named');
                const ast=c.loadConstTypeCache(context,parser.parse('Pa:?named,?10'),cached,oldB,k+4);
                const newId=t.addNewName(0,context);
                history.push([ast,newId]);
                context[0][1].name='edited'+k+j;
                const key=String(3+seed%3);
                const read=listOf(t).get(key);
                if(read?.length)read[0][1].name='mutated'+k+j;
                // Mutate an older shallow copy after an import.
                listOf(old).get('named')[0][1].name='altered';
            }
            keep.push([old,cached]);
        }
        const all=keep.flat().concat(t);
        if(beginList===lib[1].beginList) {
            const writer=new Map(),reader=new Map();
            const packets=all.map(tab=>structuredClone(serializeDefType([null,tab,b,42],writer)));
            const results=packets.map(p=>deserializeDefType(p,reader));
            for(let i=0;i<all.length;i++){
                const value=results[i][1];
                assert.deepStrictEqual([...value.list],[...all[i].list]);
                assert.deepStrictEqual(value.rel,all[i].rel);
                assert.deepStrictEqual(value.solved,all[i].solved);
            }
            assert.throws(()=>deserializeDefType(packets.at(-1),new Map()));
        }
        for(let i=0;i<keep.length;i++){
            const [a,b]=keep[i];
            for(const [k,v] of a.list)assert.equal(v,b.list.get(k));
        }
        return [history,all.map(tab=>[[...tab.list],[...tab.solved],tab.rel,tab.defered])];
    });
}
for(let i=0;i<12;i++)same(contexts(i));
console.log('12 context, numbering, clone and mutation trials passed');
// Cached equations are local to a definition. Importing them must rename
// both sides and all context types, without writing back to the source.
{
    const {Core,parser}=lib[1],c=new Core();
    c.clearState();
    const t=new InferTable();
    t.list.set('0',[]);t.list.set('1',[]);
    t.defered.push([parser.parse('?0'),parser.parse('?1'),[['x',parser.parse('?0'),1]]]);
    const source=structuredClone(t.defered);
    const def=[parser.parse('?0'),t,c.state.bondVarRel.clone(),2];
    const check=type=>{
        c.clearState();
        c.state.inferTable.list.set('0',[]);
        c.state.inferTable.list.set('2',[]);
        c.state.bondVarId=4;
        for(const [left,right] of [['?1','?3'],['?4','?5']]){
            const loaded=c.loadConstTypeCache([], ...type);
            const [a,b,ct]=c.state.inferTable.defered.at(-1);
            assert.deepEqual([loaded.name,a.name,b.name,ct[0][1].name],[left,left,right,left]);
            assert.deepEqual(type[1].defered,source);
        }
    };
    check(def); check(roundtrip(def));
    // A failed annotation cannot replace an existing definition's type.
    c.state.sysTypes.nat=parser.parse('U');
    c.state.sysTypes.Bool=parser.parse('U');
    c.state.sysTypes['0']=parser.parse('nat');
    c.registConstType('z',parser.parse('0 : nat'));
    const good=c.state.defTypes.z;
    assert.throws(()=>c.registConstType('z',parser.parse('0 : Bool')),/类型断言失败/);
    assert.equal(c.state.defTypes.z,good);
    assert.throws(()=>c.registConstType('bad',parser.parse('0 : Bool')),/类型断言失败/);
    assert(!Object.hasOwn(c.state.defTypes,'bad'));
}

// An actual cached definition used to fail on its first appearance in a
// pair and succeed on the second. Check fresh parses and the untouched cache.
{
    const {Core,parser}=lib[1],c=new Core();
    const {initTypeSystem}=await import('../../guided/engine/tt/initial.js');
    const rules=initTypeSystem();
    for(const name of ['nat','0','succ','Bool','0b','@pair']){
        const decl=rules.find(({ast:a})=>a.type===':' && a.nodes[0].name===name);
        c.state.sysTypes[name]=c.desugar(Core.clone(decl.ast.nodes[1]),true);
    }
    const pair=parser.parse('@pair _ _ _');
    c.registConstType('pair',pair);
    c.state.sysDefs.pair=c.desugar(pair,true);
    const body=parser.parse('U(@max _ _) : U(@max _ _)');
    c.checkType(Core.clone(body),[],false);
    c.registConstType('u',body);
    c.state.userDefs.u=c.desugar(body.nodes[0],true);
    const source=structuredClone(c.state.defTypes.u[1].defered);
    assert(source.length);
    const read=()=>parser.stringify(c.checkType(parser.parse('(1,u)'),[],false));
    const first=read();
    assert.match(first,/nat×.*@max/);
    assert.equal(read(),first);
    assert.throws(()=>c.registConstType('bad',parser.parse('(1,0b) : Bool X nat')),/类型断言失败/);
    assert(!Object.hasOwn(c.state.defTypes,'bad'));
    c.registConstType('good',parser.parse('(1,0b) : nat X Bool'));
    assert(c.state.defTypes.good);
    assert.equal(read(),first);
    assert.deepStrictEqual(c.state.defTypes.u[1].defered,source);
}
console.log('Deferred equation import and failed registration rollback passed');
for(const side of lib) {
    const {Core,beginList,parser,nameCursors}=side;
    const c=new Core();c.clearState();
    const t=c.state.inferTable;
    t.list.set('a',[['v',parser.parse('nat'),1]]);
    t.defered.push([parser.parse('?a'),side.wrapVar('?a:'),t.list.get('a')]);
    beginList(t);nameCursors.set(t,0);
    if(side===lib[1]){
        const out=roundtrip([t.defered[0][0],t,c.state.bondVarRel,2]);
        assert.equal(out[0],out[1].defered[0][0]);
        assert.equal(out[1].list.get('a'),out[1].defered[0][2]);
        const external=roundtrip(out);
        assert.deepStrictEqual([...external[1].list],[...out[1].list]);
    }
}
console.log('worker snapshots passed');

// The public map of a shallow clone shares values but not keys. Opening
// any sibling invalidates reuse, never an already imported context.
for(const early of [true,false])for(const side of lib){
    const {Core,parser,cacheNotebookContexts}=side;
    const c=new Core();
    for(const type of ['nat','Bool','False'])c.state.sysTypes[type]=c.desugar(parser.parse('U'),true);
    const body=c.state.userDefs.f=c.desugar(parser.parse('Lx:nat._'),false);
    c.registConstType('f',body);
    const type=c.state.defTypes.f;
    const read=()=>{
        c.checkType(parser.parse('f'),[],false);
        return c.state.inferTable;
    };
    const name=t=>t.list.get('0')[0][1].name;
    const alias=type[1].clone();
    if(early)void alias.list;
    cacheNotebookContexts?.(type);
    const prior=read();
    const shared=alias.list.get('0');
    shared[0][1].name='Bool';
    assert.equal(name(read()),'Bool');
    assert.equal(name(prior),'nat');
    if(side===lib[1])assert.equal(name(roundtrip(type)[1]),'Bool');
    cacheNotebookContexts?.(type);
    shared[0][1].name='False';
    assert.equal(name(read()),'False');
}
console.log('shallow clone exposure and snapshot isolation passed');

// Failed constructor matches may consume IDs, rewrite an argument or
// merge binders. Check subsequent reductions as well as the first result.
const {initTypeSystem}=await import('../../guided/engine/tt/initial.js');
const computations=initTypeSystem().filter(r=>r.postfix==='计算'&&r.ast.type==='===');
function reductions({Core,parser,wrapApply,wrapVar}){
    const c=new Core();
    c.clearState();
    for(const {ast} of computations){
        const [lhs,result]=ast.nodes,pattern=c.flattenApplyList(lhs);
        if(pattern[0].type==='var')
            (c.state.computeRules[pattern[0].name]??=[]).push({pattern,result});
    }
    const history=[];
    const reduce=(term,skip)=>{
        c.whnf(term,[],skip);
        const ds=c.state.bondVarRel.clone();
        history.push([structuredClone(term),c.state.bondVarId,[...ds.parent],[...ds.size]]);
    };
    c.state.bondVarId=40;
    let tree=wrapVar('k');
    for(let i=0;i<9;i++)tree=wrapApply(parser.parse('ind_W b C c'),tree);
    reduce(tree,true);reduce(tree,true);
    assert.equal(c.markBondVars(parser.parse('Lx:nat.x'),[]).bondVarId,59086);
    for(const term of ['pr0 (eqvrefl nat) k','ind_W b C c (sup b x f)',
        'ind_nat C z s 3','ind_eq x C yes y (refl ((Lz:nat.z) x))',
        'inveq (inveq rfl)','inveq (@max @2 @1)','pr0 (add 2 3)','pr0 (Lx:nat.f x)']){
        const value=parser.parse(term);
        reduce(value,true);reduce(value,false);
    }
    const subject=parser.parse('inveq (inveq k)');
    reduce(subject,true);
    Core.assign(subject.nodes[1].nodes[1],wrapVar('rfl'));
    reduce(subject,true);
    assert.equal(subject.name,'rfl');
    let deep=wrapVar('x');
    for(let i=0;i<1300;i++)deep=wrapApply(wrapVar('ind_True'),wrapVar('C'),wrapVar('t'),deep);
    c.whnf(deep,[],true);
    for(const text of ['constructor k','hasOwnProperty k','toString k','unknown k']){
        let result;
        try { result=c.whnf(parser.parse(text),[],true); }
        catch(e) { result=String(e); }
        history.push([text,result]);
    }
    Object.freeze(c.state);
    c.whnf(parser.parse('inveq k'),[],true);
    return history;
}
same(lib.map(reductions));
console.log('repeated weak-head reduction, edits, deep recursion and fresh binder IDs passed');


// A long chain of *shallow* definitions must not use one JS stack frame
// per alias. Exercise lazy lookup before asking for the public maps.
function aliasChain(side,first,n) {
    const {Core,parser,cacheNotebookContexts}=side;
    const c=new Core();
    for(const [name,type] of [['0','nat'],['nat','U'],['Bool','U']])
        c.state.sysTypes[name]=c.desugar(parser.parse(type),true);
    for(let i=0;i<=n;i++){
        const name='f'+i,body=i?'f'+(i-1):first;
        c.checkType(parser.parse(name+' := '+body),[],false);
        c.registConstType(name,parser.parse(body));
        c.state.userDefs[name]=c.desugar(parser.parse(body),true);
        cacheNotebookContexts?.(c.state.defTypes[name]);
    }
    const name='f'+n,term=name+(first.startsWith('L')?' nat':'');
    const observe=type=>{
        c.state.defTypes[name]=type;
        const value=parser.stringify(c.checkType(parser.parse(term+' : nat'),[],false));
        assert.equal(value,'nat');
        assert.throws(()=>c.checkType(parser.parse(term+' : Bool'),[],false),/类型断言失败/);
        const [,table,bonds]=type;
        const id=first.startsWith('L')?2:1;
        return [value,bonds.eq(id,id+1),bonds.eq(id,id+2),[...table.list],[...bonds.parent],[...bonds.size]];
    };
    const type=c.state.defTypes[name];
    if(side===lib[0])return observe(type);
    const tx=new Map(),rx=new Map(),copy=roundtrip(type,tx,rx);
    assert.equal(tx.size,rx.size);
    assert(tx.size>=n);
    const packet=structuredClone(serializeDefType(type,tx));
    assert.equal(packet.records.length,0);
    const again=deserializeDefType(packet,rx);
    const result=observe(type);
    for(const t of [copy,again])assert.deepStrictEqual(observe(t),result);
    return result;
}
for(const [body,n] of [['La:U_.0',5000],['(Lx:nat.x) 0',12000],['La:U_.(Lx:nat.x) 0',5000]])
    same(lib.map(side=>aliasChain(side,body,n)));
console.log('deep aliases, public maps and worker round trips passed');

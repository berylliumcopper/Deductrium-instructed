import { TR } from "../lang.js";
import { ASTParser } from "./astparser.js";
const parser = new ASTParser;
// sugars begin
export function wrapVar(v) {
    return { type: "var", name: v };
}
function wrapU(v) {
    return { type: "apply", name: "", nodes: [wrapVar("U"), wrapVar(v)] };
}
function isGlobal(ast, name) {
    return ast?.type === "var" && !ast.bondVarId && ast.name === name;
}
export function wrapLambda(type, param, paramType, body) {
    return { type, name: param, nodes: [paramType, body] };
}
export function wrapApply(...terms) {
    let ast = terms.shift();
    let ast1;
    while (ast1 = terms.shift()) {
        ast = { type: "apply", name: "", nodes: [ast, ast1] };
    }
    return ast;
}
// A fresh table only grows during one synchronous check. Never carry a
// lower bound across checks: callers may remove names between cache loads.
const nameCursors = new WeakMap();
// Ordinary external access always gets a mutable native Map. Only private
// tables built by checkType/registConstType reserve deferred ranges.
const privateLists = new WeakMap();
const listOf = it => privateLists.get(it) ?? it.list;
function exposeList(table) {
    const list = privateLists.get(table);
    // A retained Map can mutate shared contexts even after another cache opt-in.
    if (list.aliases) list.aliases.exposed = true;
    const map = new Map();
    for (const event of list.events) {
        if ('key' in event) map.set(event.key,event.context);
        else for (let i=0; i<event.count; ++i) {
            const key = String(event.start+i);
            map.set(key,list.get(key));
        }
    }
    Object.defineProperty(table,'list',{writable:true,enumerable:true,configurable:true,value:map});
    privateLists.delete(table);
    return map;
}
function installList(table,list) {
    privateLists.set(table,list);
    Object.defineProperty(table,'list',{
        get(){ return exposeList(this); },
        set(value){
            privateLists.delete(this);
            Object.defineProperty(this,'list',{writable:true,enumerable:true,configurable:true,value});
        },enumerable:true,configurable:true
    });
}
function beginList(it) {
    const list=new Slots();
    for (const [k,v] of it.list) list.set(k,v);
    list.begin();
    installList(it,list);
}
function numericKey(key) {
    const n=Number(key);
    return n>=0 && Number.isSafeInteger(n) && String(n)===key ? n : -1;
}
function upperBound(array,n,field) {
    let l=0,r=array.length;
    while(l<r){
        const m=(l+r)>>>1;
        if(array[m][field]<=n)l=m+1;else r=m;
    }
    return l;
}
class Slots {
    events=[];
    direct=new Map();
    ranges=[];
    length=0;
    begin(){
        this.holes=Array.from(this.direct.keys(),numericKey).filter(n=>n>=0).sort((a,b)=>a-b);
        this.hole=0;
    }
    copy(){
        const n=new Slots();
        // Share only the exposure flag. Each clone still has its own key set
        // and snapshot. No clone needs to retain its siblings.
        n.aliases=this.aliases??={exposed:false};
        n.events=this.events.slice();
        n.direct=new Map(this.direct);
        n.ranges=this.ranges.slice();
        n.length=this.length;
        n.holes=this.holes;
        n.hole=this.hole;
        return n;
    }
    set(key,context) {
        // Direct allocations are fresh and always append, just as Map.set.
        const e={key,context,index:this.length++};
        this.events.push(e);
        this.direct.set(key,e);
    }
    range(n){
        const e=this.ranges[upperBound(this.ranges,n,'start')-1];
        return e && n<e.start+e.count?e:undefined;
    }
    locate(key) {
        const e=this.direct.get(key);
        if(e)return e.index;
        const n=numericKey(key),r=this.range(n);
        return r?r.index+(n-r.start):-1;
    }
    has(key){ return this.direct.has(key) || !!this.range(numericKey(key)); }
    get(key){
        const e=this.direct.get(key);
        if(e)return e.context;
        const n=numericKey(key),r=this.range(n);
        if(!r)return;
        const j=n-r.start;
        if(!r.used.has(j))r.used.set(j,r.recipe.read(r.offset+j,r.outer));
        return r.used.get(j);
    }
    reserve(table,recipe,context,count) {
        let n=nameCursors.get(table),i=0;
        const parts=recipe.parts,outer=context.slice();
        while (i<count) {
            while(this.holes[this.hole]<=n){
                if(this.holes[this.hole]===n)n++;
                this.hole++;
            }
            const len=Math.min(count-i,(this.holes[this.hole]??Infinity)-n);
            const block={index:this.length,start:n,count:len,offset:i,recipe,outer,used:new Map()};
            parts.push({offset:i,start:n});
            this.ranges.push(block);
            this.events.push(block);
            this.length+=len;
            i+=len;
            n+=len;
        }
        nameCursors.set(table,n);
    }
}
// A load snapshots only mutable boundaries. Old recipes are immutable DAGs.
// A context already observed by the checker may have been modified, and
// overrides the original recipe. Clones share each used map, as new Map(list)
// shares the original values. Each import still creates its own fresh copies.
// A notebook definition is closed for editing. Later rows may only
// import its contexts. Editing the definition creates a new table. Keep
// the general mutable Core interface on the non-memoized path.
const notebookTables = new WeakMap();
export function cacheNotebookContexts(type) {
    const it=type?.[1], list=privateLists.get(it);
    if(list && !list.aliases?.exposed && !it.defered.length)notebookTables.set(list,null);
    return type;
}
function freezeSlots(list) {
    // Never alter an earlier import's snapshot. After exposure each new
    // import captures the live boundary again, still leaving ranges lazy.
    const snapshot=list.aliases?.exposed ? undefined : notebookTables.get(list);
    if(snapshot)return snapshot;
    const copies=new Map();
    function capture(context) {
        return context.map(([name,t,id])=>{
            if(t && !copies.has(t))copies.set(t,Core.clone(t));
            return [name,t?copies.get(t):null,id];
        });
    }
    const out=new Slots();
    for(const e of list.events){
        if('key' in e) out.set(e.key,capture(e.context));
        else{
            const block={...e,outer:capture(e.outer),used:new Map()};
            for(const [i,ct] of e.used)block.used.set(i,capture(ct));
            out.ranges.push(block);
            out.events.push(block);
            out.length+=e.count;
        }
    }
    if(snapshot===null)notebookTables.set(list,out);
    return out;
}
class Renaming {
    parts=[];
    constructor(source,solved,shift) {
        this.slots=freezeSlots(source);
        this.shift=shift;
        const skip=[];
        for(const k of solved){
            if(k[0]!=='?')continue;
            const index=source.locate(k.slice(1));
            if(index>=0)skip.push(index);
        }
        skip.sort((a,b)=>a-b);
        this.skip=skip;
        this.length=source.length-skip.length;
    }
    get(key) {
        const pos=this.slots.locate(key);
        if(pos<0)return;
        let l=0,r=this.skip.length;
        while(l<r){
            const m=(l+r)>>>1;
            if(this.skip[m]<pos)l=m+1;else r=m;
        }
        if(this.skip[l]===pos)return;
        const i=pos-l,part=this.parts[upperBound(this.parts,i,'offset')-1];
        return String(part.start+i-part.offset);
    }
    sourceIndex(i) {
        let l=0,r=this.skip.length;
        while(l<r){
            const m=(l+r)>>>1;
            if(this.skip[m]-m<=i)l=m+1;else r=m;
        }
        return i+l;
    }
    read(i,outer) {
        // Stop at the nearest captured context, then apply imports inside out.
        const path=[];
        let recipe=this, context;
        for(;;){
            const index=recipe.sourceIndex(i), events=recipe.slots.events;
            const e=events[upperBound(events,index,'index')-1];
            if('key' in e){ context=e.context; break; }
            const j=index-e.index;
            context=e.used.get(j);
            if(context!=null)break;
            path.push(e);
            recipe=e.recipe;
            i=e.offset+j;
        }
        while(path.length){
            const e=path.pop();
            context=e.recipe.renameContext(context,e.outer);
        }
        return this.renameContext(context,outer);
    }
    renameContext(context,outer) {
        const ctxt=Core.cloneContext(context);
        for(const entry of ctxt){
            if(entry[1]){
                Core.prototype.increaseBondVarIdsBy(entry[1],this.shift);
                InferTable.mapInferVal(entry[1],this);
            }
            entry[2]+=this.shift;
        }
        ctxt.push(...outer);
        return ctxt;
    }
}
export class InferTable {
    list = new Map;
    rel = {};
    solved = new Set;
    defered = [];
    // find new name, and add it to list. param is just a ref value for finding
    addNewName(n = 0, ctxt) {
        const cursor = nameCursors.get(this);
        if (!n)
            n = cursor ?? 0;
        const contiguous = n === cursor;
        const list=listOf(this);
        // Outside a check the caller also retains the supplied context.
        if (cursor === undefined && list instanceof Slots)
            (list.aliases ??= {}).exposed = true;
        while (list.has(String(n++)))
            ;
        const name = String(n - 1);
        list.set(name, ctxt);
        if (contiguous)
            nameCursors.set(this, n);
        if (name === window["dbg2"]) {
            console.log("hqho");
        }
        return name;
    }
    clone() {
        const n = new InferTable;
        const slots=privateLists.get(this);
        if(slots)installList(n,slots.copy());
        else n.list = new Map(this.list);
        n.rel = Object.fromEntries(Object.entries(this.rel).map(([k, v]) => {
            const nv = Core.clone(v, true);
            nv.origin = v.origin;
            nv["desugared"] = v["desugared"];
            if (typeof nv.origin === "object")
                nv.origin = Core.clone(nv.origin, true);
            return [k, nv];
        }));
        n.solved = new Set(this.solved);
        n.defered = this.defered.map(e => [Core.clone(e[0], true), Core.clone(e[1], true), e[2]]);
        return n;
    }
    constructor(ast, context) {
        if (ast) {
            this.findInferVal(ast);
            if (context) {
                for (const v of this.list.values()) {
                    v.push(...context);
                }
            }
        }
    }
    static findInferVals(ast, res = new Set) {
        if (ast.name?.[0] === "?") {
            res.add(ast.name);
        }
        if (ast.nodes) {
            for (const n of ast.nodes) {
                this.findInferVals(n, res);
            }
        }
        return res;
    }
    findInferVal(ast, context = []) {
        if (ast.name?.[0] === "?") {
            this.list.set(ast.name.replace(/^\?([^\:]+)\:*$/, "$1"), context);
        }
        if (ast.type === "P" || ast.type === "W" || ast.type === "S" || ast.type === "L") {
            this.findInferVal(ast.nodes[0], context);
            return this.findInferVal(ast.nodes[1], assignContext([ast.name, ast.nodes[0], ast.bondVarId], context));
        }
        if (ast.nodes) {
            for (const n of ast.nodes) {
                this.findInferVal(n, context);
            }
        }
    }
    static mapInferVal(ast, table) {
        if (ast.type === "var") {
            const inf = ast.name.match(/^\?([^\:]+):*$/)?.[1];
            if (!inf)
                return;
            const ninf = table.get(inf);
            if (ninf)
                ast.name = ast.name.replace(/^\?[^\:]+(:*)$/, "?" + ninf + "$1");
        }
        if (ast.nodes) {
            for (const n of ast.nodes) {
                this.mapInferVal(n, table);
            }
        }
    }
}
// A recursive check can add relations while an outer solve is in progress.
// All relation keys start with '?', so Set order matches Object.entries order.
const pendingRelations = new WeakMap();
// Same tests as findInferVal and findInferVals, but only existence is
// observed, not the context or collection order.
function unresolved(ast,solved,baseName) {
    const name=ast.name;
    if(name?.[0]==='?'){
        const key=baseName?'?'+name.replace(/^\?([^\:]+)\:*$/, "$1"):name;
        if(!solved.has(key))return true;
    }
    if(ast.nodes)for(const child of ast.nodes)
        if(unresolved(child,solved,baseName))return true;
    return false;
}
function substitute(node,key,value) {
    if(node.checked)substitute(node.checked,key,value);
    if(node.type==='var'){
        if(node.name!==key)return false;
        Core.assign(node,value);
        if(value.checked)node.checked=Core.clone(value.checked);
        return true;
    }
    if(node.nodes?.length!==2)return false;
    const first=substitute(node.nodes[0],key,value);
    return node.nodes[1] ? substitute(node.nodes[1],key,value)||first : first;
}
function setRelation(table, key, value) {
    table.rel[key] = value;
    const pending = pendingRelations.get(table);
    if (pending && !table.solved.has(key))
        pending.add(key);
}
// Most binder IDs are small positive integers. Sparse pages keep memory
// proportional to the ranges touched. Other keys and values (including
// undefined and Infinity) retain Map semantics.
class BondIndex {
    // Zero denotes a missing entry. -1 redirects to the Map for values outside the positive int32 range.
    pages = [];
    other = new Map();
    get(k) {
        if (k > 0 && (k | 0) === k) {
            const v = this.pages[k >>> 10]?.[k & 1023];
            if (v !== -1)
                return v || undefined;
        }
        return this.other.get(k);
    }
    has(k) {
        return this.get(k) !== undefined || this.other.has(k);
    }
    set(k, v) {
        if (k > 0 && (k | 0) === k) {
            const page = this.pages[k >>> 10] ??= new Int32Array(1024);
            const offset = k & 1023;
            if (v > 0 && (v | 0) === v) {
                if (page[offset] === -1)
                    this.other.delete(k);
                page[offset] = v;
                return;
            }
            page[offset] = -1;
        }
        this.other.set(k, v);
    }
    delete(k) {
        if (k > 0 && (k | 0) === k) {
            const page = this.pages[k >>> 10];
            if (page)
                page[k & 1023] = 0;
        }
        if (this.other.size)
            this.other.delete(k);
    }
    clone() {
        const copy = new BondIndex();
        copy.pages = this.pages.map(page => page.slice());
        copy.other = new Map(this.other);
        return copy;
    }
}
// Only private, unobserved sets use the index. Reading either public field
// (including structured clone for the notebook worker) exposes both original
// Maps permanently, so references, edits and revived caches keep working.
const bondIndexes = new WeakMap();
function exposeBonds(ds) {
    realize(ds);
    const index = bondIndexes.get(ds);
    const parent = new Map(), size = new Map();
    // Each add inserts into both Maps. A root removed from size never
    // becomes a root again, so size order is a subsequence of parent order.
    for (const k of index.order) {
        parent.set(k, index.parent.get(k));
        if (index.size.has(k))
            size.set(k, index.size.get(k));
    }
    bondIndexes.delete(ds);
    Object.defineProperties(ds, {
        parent: { value: parent, writable: true, enumerable: true, configurable: true },
        size: { value: size, writable: true, enumerable: true, configurable: true }
    });
    return ds;
}
const bondFields = {
    parent: {
        enumerable: true, configurable: true,
        get() { return exposeBonds(this).parent; },
        set(value) { exposeBonds(this).parent = value; }
    },
    size: {
        enumerable: true, configurable: true,
        get() { return exposeBonds(this).size; },
        set(value) { exposeBonds(this).size = value; }
    }
};
class EagerBonds {
    constructor() {
        bondIndexes.set(this, { parent: new BondIndex(), size: new BondIndex(), order: [] });
        Object.defineProperties(this, bondFields);
    }
    dbg() {
        const bucket = [];
        for (const c of this.parent.keys()) {
            const r = this.find(c);
            bucket[r] ??= new Set;
            bucket[r].add(c);
        }
        return bucket.filter(e => e.size > 1).map(e => Array.from(e).join("=")).join("  ");
    }
    clone() {
        const n = new EagerBonds;
        const index = bondIndexes.get(this);
        if (index) {
            bondIndexes.set(n, { parent: index.parent.clone(), size: index.size.clone(), order: index.order.slice() });
            return n;
        }
        n.parent = new Map(this.parent);
        n.size = new Map(this.size);
        return n;
    }
    add(x) {
        const index = bondIndexes.get(this);
        const { parent, size } = index ?? this;
        if (!parent.has(x)) {
            index?.order.push(x);
            parent.set(x, x);
            size.set(x, 1);
        }
    }
    find(x) {
        const { parent } = bondIndexes.get(this) ?? this;
        if (!parent.has(x)) {
            this.add(x);
            return x;
        }
        const p = parent.get(x);
        if (p !== x) {
            const root = this.find(p);
            parent.set(x, root);
            return root;
        }
        return x;
    }
    union(x, y) {
        if (!x || !y) {
            console.log("hqomaoma");
        }
        const rootX = this.find(x);
        const rootY = this.find(y);
        if (rootX === rootY) {
            return;
        }
        const { parent, size } = bondIndexes.get(this) ?? this;
        const sizeX = size.get(rootX);
        const sizeY = size.get(rootY);
        if (sizeX < sizeY) {
            parent.set(rootX, rootY);
            size.set(rootY, sizeX + sizeY);
            size.delete(rootX);
        }
        else {
            parent.set(rootY, rootX);
            size.set(rootX, sizeX + sizeY);
            size.delete(rootY);
        }
    }
    eq(x, y) {
        return this.find(x) === this.find(y);
    }
    merge(ds, increment) {
        const index = bondIndexes.get(this);
        const rootMap = new BondIndex();
        for (const oldId of bondIndexes.get(ds)?.order ?? ds.parent.keys()) {
            const newId = oldId + increment;
            const oldRoot = ds.find(oldId);
            const first = rootMap.get(oldRoot);
            if (first !== undefined) {
                // Two new singleton IDs tie: union inserts the left one
                // first, keeps it as root and deletes the right size entry.
                if (index && newId > 0 && first > 0 && newId !== first &&
                    !index.parent.has(newId) && !index.parent.has(first)) {
                    index.order.push(newId, first);
                    index.parent.set(newId, newId);
                    index.parent.set(first, newId);
                    index.size.set(newId, 2);
                }
                else {
                    this.union(newId, first);
                }
            }
            else {
                // 第一个遇到的该等价类元素，记为代表
                rootMap.set(oldRoot, newId);
            }
        }
    }
}
// Only eq and union are used during checking. For a fresh offset range,
// merge induces exactly the source equivalence relation, including implicit
// singletons. Query it through a frozen range; never guess a public root.
// The original implementation replays the ordered operations for observable
// roots, iteration, snapshots, overlapping imports or nonstandard IDs.
const lazyBonds = new WeakMap();
function bondState(from) {
    return from ? {
        blocks: from.blocks.slice(), parent: new Map(from.parent), max: from.max,
        ops: from.ops.slice(), compressed: from.compressed
    } : { blocks: [], parent: new Map(), max: 0, ops: [], compressed: true };
}
function freezeBonds(s) {
    // Only the partition lookup memo can change in a frozen block.
    // Its public parent map is always reconstructed from the operation log.
    return s.frozen ??= bondState(s);
}
function importBlock(s, x) {
    if (!Number.isSafeInteger(x) || x <= 0 || x > s.max) return;
    const blocks = s.blocks;
    let i = 0, j = blocks.length;
    while (i < j) {
        const mid = (i + j) >>> 1;
        if (blocks[mid].end < x) i = mid+1;
        else j = mid;
    }
    const b = blocks[i];
    if (b && x > b.start) return b;
}
function partitionRoot(s, x) {
    const original = x;
    let path;
    let p = s.parent.get(x);
    while (p === undefined) {
        const b = importBlock(s,x);
        // Every level visited so far lacks a local parent for this ID.
        if (!b) return original;
        (path ??= []).push(s,b.start);
        s = b.source;
        x -= b.start;
        p = s.parent.get(x);
    }
    for (;;) {
        let root = p;
        while (s.parent.has(root)) root = s.parent.get(root);
        if (root !== p || path) s.parent.set(x,root);
        if (!path?.length) return root;
        // The imported root may itself have been joined in the outer state.
        const start = path.pop();
        s = path.pop();
        x += start;
        p = root + start;
    }
}
function replayBonds(state) {
    const stack = [{ops:state.ops,i:0,result:new EagerBonds()}];
    for (;;) {
        const frame = stack[stack.length-1];
        const {ops,i,result} = frame;
        if (i >= ops.length) {
            stack.pop();
            if (!stack.length) return result;
            stack[stack.length-1].result.merge(result,frame.shift);
            continue;
        }
        frame.i += 3;
        const x=ops[i+1], y=ops[i+2];
        switch (ops[i]) {
            case 0: result.eq(x,y); break;
            case 1: result.union(x,y); break;
            case 2: stack.push({ops:x.ops,i:0,result:new EagerBonds(),shift:y}); break;
            case 3:
                for (const id of bondIndexes.get(result).order) result.find(id);
                break;
        }
    }
}
function realize(ds) {
    const s = lazyBonds.get(ds);
    if (s) {
        const material = replayBonds(s);
        bondIndexes.set(ds,bondIndexes.get(material));
        lazyBonds.delete(ds);
    }
}
function validId(x) { return Number.isSafeInteger(x) && x > 0; }
class DisjointSet extends EagerBonds {
    constructor() {
        super();
        lazyBonds.set(this,bondState());
    }
    clone() {
        const s = lazyBonds.get(this);
        if (!s) return super.clone();
        const n = new DisjointSet();
        lazyBonds.set(n,bondState(s));
        return n;
    }
    find(x) {
        realize(this);
        return super.find(x);
    }
    add(x) {
        realize(this);
        super.add(x);
    }
    eq(x,y) {
        const s = lazyBonds.get(this);
        if (!s) return super.eq(x,y);
        if ((!validId(x) && x !== undefined && x !== Infinity) ||
            (!validId(y) && y !== undefined && y !== Infinity)) {
            realize(this);
            return super.eq(x,y);
        }
        // find is idempotent until a union changes the partition. Preserve
        // first-visit order, including the insertion of isolated IDs.
        const seen=s.seen ??= new Set();
        if (!seen.has(x) || !seen.has(y)) {
            s.ops.push(0,x,y);
            s.frozen=null;
            seen.add(x);
            seen.add(y);
        }
        if (x > s.max && x !== Infinity) s.max = x;
        if (y > s.max && y !== Infinity) s.max = y;
        return partitionRoot(s,x) === partitionRoot(s,y);
    }
    union(x,y) {
        const s = lazyBonds.get(this);
        if (!s || !validId(x) || !validId(y)) {
            realize(this);
            return super.union(x,y);
        }
        s.frozen=null;
        s.seen?.clear();
        s.ops.push(1,x,y);
        if (x > s.max) s.max=x;
        if (y > s.max) s.max=y;
        const a = partitionRoot(s,x), b = partitionRoot(s,y);
        if (a !== b) {
            s.parent.set(b,a);
            s.compressed = false;
        }
    }
    merge(ds, increment) {
        const s=lazyBonds.get(this), src=lazyBonds.get(ds);
        if (!s || !src || ds===this || !Number.isSafeInteger(increment) ||
            increment<s.max || !Number.isSafeInteger(increment+src.max)) {
            realize(ds); realize(this);
            return super.merge(ds,increment);
        }
        // All source IDs are visited by native merge, which compresses
        // every source path. Compression does not affect the partition.
        if (!src.compressed) {
            src.frozen=null;
            src.ops.push(3,0,0);
            src.compressed=true;
        }
        if (!src.max) return;
        const source = freezeBonds(src);
        s.seen?.clear();
        s.frozen=null;
        s.blocks.push({source,start:increment,end:increment+src.max});
        s.ops.push(2,source,increment);
        s.max=increment+src.max;
    }
}

// Internal postMessage wire format. Use a fresh Map at each end of each
// ordered stream. Without a session each payload is self-contained.
// Only immutable historical blocks are interned; live ASTs, contexts,
// relations and deferred constraints cross the boundary on every send.
// As with postMessage itself, the snapshot is taken by structured clone.
export function serializeDefType(type, session = new Map()) {
    if (!type) return type;
    const [ast,it,ds,cap]=type, records=[];
    function events(list) {
        return list.events.map(e=>'key' in e ? e : {
            ...e, recipe:session.get(e.recipe)
        });
    }
    function bonds(s) {
        const ops=s.ops.slice();
        for(let i=0;i<ops.length;i+=3)
            if(ops[i]===2) ops[i+1]=session.get(ops[i+1]);
        return [s.max,s.compressed,s.parent,ops];
    }
    // Emit dependencies in the original left-to-right postorder. The live
    // root is sent inline every time, even when all its children are known.
    function encode(root,rootKind) {
        const stack=[{obj:root,kind:rootKind,next:0}];
        while(stack.length) {
            const frame=stack[stack.length-1], {obj,kind}=frame;
            if(kind===0) {
                if(!session.has(obj.slots)) {
                    stack.push({obj:obj.slots,kind:2,next:0});
                    continue;
                }
            } else if(kind===1) {
                if(frame.next<obj.ops.length) {
                    const i=frame.next, child=obj.ops[i+1];
                    frame.next+=3;
                    if(obj.ops[i]===2 && !session.has(child))
                        stack.push({obj:child,kind:1,next:0});
                    continue;
                }
            } else if(frame.next<obj.events.length) {
                const e=obj.events[frame.next++];
                if(!('key' in e) && !session.has(e.recipe))
                    stack.push({obj:e.recipe,kind:0,next:0});
                continue;
            }
            const payload=kind===0 ? [obj.shift,obj.skip,obj.parts,session.get(obj.slots)]
                : kind===1 ? bonds(obj) : events(obj);
            stack.pop();
            if(!stack.length) return payload;
            session.set(obj,session.size);
            records.push([kind,payload]);
        }
    }
    const slots=privateLists.get(it), index=lazyBonds.get(ds);
    const wire={version:1,start:session.size,records,ast,cap,solved:it.solved,rel:it.rel,defered:it.defered};
    if(slots) wire.events=encode(slots,2);
    else wire.list=it.list;
    if(index) wire.bonds=encode(index,1);
    else wire.maps=[ds.parent,ds.size];
    return wire;
}

export function deserializeDefType(wire, session = new Map()) {
    if (!wire) return wire;
    if(wire.version!==1 || wire.start!==session.size)
        throw Error('Definition cache packet is out of sequence');
    function deref(id) {
        if (!session.has(id)) throw Error('Missing definition cache block '+id);
        return session.get(id);
    }
    function slots(events) {
        const list=new Slots();
        for(const e of events) {
            if('key' in e) list.set(e.key,e.context);
            else {
                const r={...e,recipe:deref(e.recipe)};
                list.ranges.push(r);
                list.events.push(r);
                list.length+=r.count;
            }
        }
        list.begin();
        return list;
    }
    function bonds([max,compressed,parent,log]) {
        const ops=log.slice(),blocks=[];
        for(let i=0;i<ops.length;i+=3) {
            if(ops[i]!==2)continue;
            const source=deref(ops[i+1]),start=ops[i+2];
            ops[i+1]=source;
            blocks.push({source,start,end:start+source.max});
        }
        return {max,compressed,parent,ops,blocks};
    }
    for(const [kind,payload] of wire.records) {
        let obj;
        if(kind===0) {
            const [shift,skip,parts,events]=payload;
            const frozen=deref(events);
            obj=Object.assign(Object.create(Renaming.prototype),{
                shift,skip,parts,slots:frozen,length:frozen.length-skip.length
            });
        } else if(kind===1) obj=bonds(payload);
        else if(kind===2) obj=slots(payload);
        else throw Error('Unknown definition cache block');
        session.set(session.size,obj);
    }
    const it=new InferTable();
    it.rel=wire.rel;
    it.solved=wire.solved;
    it.defered=wire.defered;
    if(wire.events) installList(it,slots(wire.events));
    else it.list=wire.list;
    const ds=new DisjointSet();
    if(wire.bonds) lazyBonds.set(ds,bonds(wire.bonds));
    else [ds.parent,ds.size]=wire.maps;
    return [wire.ast,it,ds,wire.cap];
}

/** return a cloned Context */
export function assignContext(added, oldContext) {
    const n = oldContext.slice(0);
    n.unshift(added);
    return n;
}
export class Core {
    static timeout = 10_000;
    static timeoutOccured;
    static assign(ast, value, moveSemantic) {
        const v = moveSemantic ? value : this.clone(value);
        ast.type = v.type;
        ast.name = v.name;
        ast.nodes = v.nodes;
        ast.checked = v.checked;
        ast.bondVarId = v.bondVarId;
    }
    static match(ast, pattern, regexp, res = {}) {
        if (pattern.type === "var" && pattern.name.match(regexp)) {
            res[pattern.name] ??= ast;
            if (!this.exactEqual(ast, res[pattern.name]))
                return null;
            return res;
        }
        if (NatLiteral.is(ast) && pattern.nodes?.[0].name === "succ") {
            if (ast.name !== "0")
                return this.match(wrapVar(String(BigInt(ast.name) - 1n)), pattern.nodes[1], regexp, res);
        }
        if (ast.type !== pattern.type)
            return null;
        if (ast.nodes?.length !== pattern.nodes?.length)
            return null;
        if (ast.nodes?.length) {
            for (let i = 0; i < ast.nodes.length; i++) {
                if (!this.match(ast.nodes[i], pattern.nodes[i], regexp, res))
                    return null;
            }
        }
        if (ast.name !== pattern.name)
            return null;
        return res;
    }
    static clone(ast, cloneChecked) {
        const checked = (cloneChecked && ast.checked) ? this.clone(ast.checked) : null;
        const newast = {
            type: ast.type, name: ast.name, checked, err: ast.err, bondVarId: ast.bondVarId
        };
        if (ast.nodes) {
            newast.nodes = ast.nodes.length===2 && ast.nodes[0] && ast.nodes[1]
                ? [this.clone(ast.nodes[0],cloneChecked),this.clone(ast.nodes[1],cloneChecked)]
                : ast.nodes.map(p => this.clone(p, cloneChecked));
        }
        return newast;
    }
    static replaceByMatch(ast, res, regexp) {
        if (!res)
            throw TR("未匹配");
        if (!ast)
            return; // here not panic because aftercheck need it
        if (ast.type === "var" && ast.name.match(regexp)) {
            if (!res[ast.name])
                return false;
            this.assign(ast, res[ast.name]);
            return true;
        }
        else if (ast.nodes?.length) {
            let modified = false;
            for (const n of ast.nodes) {
                if (this.replaceByMatch(n, res, regexp))
                    modified = true;
            }
            return modified;
        }
    }
    static cloneContext(c) {
        return c.map(e => [e[0], e[1] ? this.clone(e[1]) : null, e[2]]);
    }
    hasBondVar(ast, id) {
        if (!ast)
            return false;
        if (ast.type === "var") {
            if (ast.name === "_" && ast.checked?.type === ":") {
                return this.hasBondVar(ast.checked.nodes[0], id);
            }
            return this.isBondVarIdEqual(ast.bondVarId, id);
        }
        else if (ast.nodes?.length) {
            return this.hasBondVar(ast.nodes[0], id) || this.hasBondVar(ast.nodes[1], id);
        }
    }
    hasInferVar(ast, name) {
        if (!ast)
            return false;
        if (ast.type === "var") {
            return ast.name === name;
        }
        else if (ast.nodes?.length) {
            return this.hasInferVar(ast.nodes[0], name) || this.hasInferVar(ast.nodes[1], name);
        }
    }
    // give L/P/S new ids in an ast which is already marked (this is to solve bug for reducing ind_nat for succ)
    remarkLambdaBondIds(ast, context) {
        if (!ast)
            return;
        if (ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") {
            const old = ast.bondVarId;
            ast.bondVarId = 0;
            const n = this.getBondVarId(ast);
            const v = wrapVar(ast.name);
            v.bondVarId = n;
            v.checked = ast.checked;
            this.replaceVar(ast.nodes[1], ast.name, old, v, context);
            this.remarkLambdaBondIds(ast.nodes[0], context);
            this.remarkLambdaBondIds(ast.nodes[1], assignContext([ast.name, ast.nodes[0], ast.bondVarId], context));
        }
        else if (ast.nodes?.length) {
            this.remarkLambdaBondIds(ast.nodes[0], context);
            this.remarkLambdaBondIds(ast.nodes[1], context);
        }
        return ast;
    }
    // mark bonvar ids for an ast
    markBondVars(ast, context) {
        if (!ast)
            return;
        if (ast.type === "var") {
            if (ast.bondVarId)
                return ast;
            ast.bondVarId = context.find(e => e[0] === ast.name)?.[2];
            if (ast.bondVarId && ast.name[0] === "?")
                ast.name = "*" + ast.bondVarId;
        }
        else if (ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") {
            if (ast.bondVarId)
                return ast;
            this.getBondVarId(ast);
            if (ast.name === "_")
                ast.name = "*" + ast.bondVarId;
            this.markBondVars(ast.nodes[0], context);
            this.markBondVars(ast.nodes[1], assignContext([ast.name, ast.nodes[0], ast.bondVarId], context));
            // Resolve the original spelling first. Give a local ?x the
            // same internal name as an anonymous binder before inference
            // scans the tree for free metavariables.
            if (ast.name[0] === "?")
                ast.name = "*" + ast.bondVarId;
        }
        else if (ast.nodes?.length) {
            this.markBondVars(ast.nodes[0], context);
            this.markBondVars(ast.nodes[1], context);
        }
        return ast;
    }
    // we didnt mark bondvar's with id, need do it
    getBondVarId(ast) {
        if (ast.bondVarId)
            return ast.bondVarId;
        ast.bondVarId = this.state.bondVarId++;
        return ast.bondVarId;
    }
    mergeBondVarId(m, n) {
        this.state.bondVarRel.union(m, n);
    }
    isBondVarIdEqual(m, n) {
        return m && this.state.bondVarRel.eq(m, n);
    }
    // return whether ast has changed 
    // if bondvarId == -1, it will exact match name, e.g. inferval
    replaceVar(ast, name, bondvarId, dst, context) {
        if (name === "_")
            return false;
        if (ast.checked)
            this.replaceVar(ast.checked, name, bondvarId, dst, context);
        if (ast.type === "var") {
            // x[y->_] -> x
            // naive approach: if (ast.name !== name) return false; this cannot deal with alpha conversion
            if (bondvarId === -1 ? ast.name !== name : !this.isBondVarIdEqual(ast.bondVarId, bondvarId))
                return false;
            // x[x->_] -> _
            Core.assign(ast, dst);
            if (dst.checked)
                ast.checked = Core.clone(dst.checked);
            return true;
        }
        else if (ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") {
            // replace node[0] type first : #rp(Lx:A,...) -> Lx:#rp(A), ...
            const head = this.replaceVar(ast.nodes[0], name, bondvarId, dst, context);
            // (Lx.x)[x->_] = (Lx.x) not changed
            // if (ast.name === name) return head;// bounded
            return this.replaceVar(ast.nodes[1], name, bondvarId, dst, context) || head;
        }
        else if (ast.nodes?.length === 2) {
            const a = this.replaceVar(ast.nodes[0], name, bondvarId, dst, context);
            const b = ast.nodes[1] ? this.replaceVar(ast.nodes[1], name, bondvarId, dst, context) : false;
            return a || b;
        }
        return false;
    }
    state = {
        sysTypes: {
            "U@": wrapVar("U@:"),
            "U@:": wrapVar("U@:"),
            "@max": parser.parse("U@->U@->U@"),
            "@succ": parser.parse("U@->U@"),
        },
        root: null,
        bondVarId: 1,
        bondVarRel: null,
        sysDefs: {},
        userDefs: {},
        defTypes: {},
        computeRules: {},
        inferTable: null,
        errormsg: [],
        time: 0
    };
    // cloneState(): State {
    //     return {
    //         sysTypes: this.state.sysTypes,
    //         bondVarId: this.state.bondVarId,
    //         bondVarRel: this.state.bondVarRel?.clone(),
    //         sysDefs: this.state.sysDefs,
    //         userDefs: this.state.userDefs,
    //         defTypes: this.state.defTypes,
    //         computeRules: this.state.computeRules,
    //         inferTable: this.state.inferTable?.clone(),
    //         errormsg: this.state.errormsg,
    //         root: this.state.root
    //     }
    // }
    clearState() {
        this.state.errormsg = [];
        this.state.inferTable = new InferTable;
        this.state.bondVarId = 1;
        this.state.bondVarRel = new DisjointSet();
    }
    error(ast, msg, stop) {
        this.state.errormsg.unshift({ ast, msg });
        console.log(parser.stringify(ast), msg);
        ast.err = msg;
        if (stop)
            throw msg;
    }
    // Checking a term and registering the same annotated definition must
    // establish both the type equality and its universe equality.
    checkTypeAssertion(ast, context) {
        const type = this.check(ast.nodes[0], context, true);
        const checked = this.check(ast.nodes[1], context, true);
        const checkedT = this.check(type, context, false);
        if (!this.equal(type, ast.nodes[1], context) || !this.equal(checkedT, checked, context))
            this.error(ast, TR("类型断言失败"), true);
        ast.checked = ast.nodes[1];
    }
    checkType(ast, context, allowModify) {
        let errmsg;
        this.state.errormsg = [];
        this.state.time = Date.now();
        this.state.bondVarId = 1;
        this.state.bondVarRel = new DisjointSet();
        this.state.root = ast;
        // mark if context is not marked
        if (context.length)
            context = Core.cloneContext(context);
        for (let i = context.length - 1; i >= 0; i--) {
            const [e, t, id] = context[i];
            if (!id)
                context[i][2] = this.state.bondVarId++;
            context[i][1] = this.markBondVars(this.desugar(t, false), context.slice(i));
        }
        ast = this.markBondVars(this.desugar(ast, allowModify), context);
        this.state.inferTable = new InferTable(ast, context);
        beginList(this.state.inferTable);
        const table = this.state.inferTable;
        nameCursors.set(table, 0);
        pendingRelations.set(table,new Set());
        try {
            // Type assertion
            if (ast.type === ":") {
                this.checkTypeAssertion(ast, context);
            }
            else if (ast.type === ":=") {
                if (ast.nodes[1].type === ":") {
                    this.checkTypeAssertion(ast.nodes[1], context);
                }
                else {
                    this.check(ast.nodes[1], context, true);
                }
                ast.nodes[0].checked = ast.nodes[1].checked;
                ast.checked = ast.nodes[1].checked;
            }
            else if (ast.type === "===") {
                this.check(ast.nodes[0], context, true);
                this.check(ast.nodes[1], context, true);
                const assertion = this.equal(ast.nodes[0], ast.nodes[1], context);
                if (!assertion) {
                    this.error(ast, TR("定义相等断言失败"), true);
                    return;
                }
                ast.checked = ast.nodes[0].checked;
                let assertionT;
                assertionT = this.equal(Core.clone(ast.nodes[0].checked), Core.clone(ast.nodes[1].checked), context);
                if (!assertionT) {
                    this.error(ast, TR("定义相等断言失败"), true);
                    return;
                }
                this.check(ast.checked, context, true);
            }
            else if (allowModify && ast.type === "whnf") {
                // used for proof assistance to simplify expr
                this.whnf(ast.nodes[0], context, true);
            }
            else {
                this.check(ast, context, true);
                this.check(ast.checked, context, true);
            }
            this.solveInferRel();
            for (const [k, v] of Object.entries(this.state.inferTable.rel)) {
                this.whnf(v, listOf(this.state.inferTable).get(k.replace(/\:+$/, "").slice(1)), true);
            }
            this.fillInfered(ast);
            this.solveInferDefered();
        }
        catch (e) {
            errmsg = e;
        }
        finally {
            pendingRelations.delete(table);
        }
        // console.log("^", parser.stringify(ast));
        // console.log("$", Array.from(this.state.inferTable.list.keys()).filter(e => !this.state.inferTable.solved.has("?" + e)).join(","));
        // reduce final result, fill infer
        try {
            this.markAndCheckInferedValue(ast, context, false);
        }
        catch (e) {
            errmsg = e;
        }
        finally {
            // Rechecking the inferred arguments can import definitions too.
            nameCursors.delete(table);
        }
        const alphaConversionIds = new Set;
        this.reduce(ast, context, false, alphaConversionIds);
        this.doAlphaConversionByIds(ast, context, alphaConversionIds);
        if (this.state.errormsg.length)
            throw this.state.errormsg[0].msg;
        if (errmsg) {
            if (String(errmsg).includes("Maximum call"))
                throw TR("类型推断错误：疑似发现循环引用");
            throw errmsg;
        }
        return ast.type === "whnf" ? ast.nodes[0] : ast.checked;
    }
    markAndCheckInferedValue(ast, context, replaceInfer) {
        if (typeof ast.origin === "object") {
            const ori = ast.origin;
            delete ast.origin;
            const infered = (ori.name === "_" || ori.name[0] === "?") && ori.type === "var" ? Core.clone(ast, true) : null;
            if (infered) {
                if (!replaceInfer) {
                    Core.assign(ast, ori, true);
                    if (infered.type === "var") {
                        infered.checked = this.checkConst(infered.name, context);
                    }
                    const err = this.state.errormsg.length;
                    infered.checked ??= this.check(infered, context, false);
                    if (this.state.errormsg.length > err) {
                        delete infered.checked;
                        this.state.errormsg.pop();
                    }
                    this.markAndCheckInferedValue(infered, context, replaceInfer);
                    if (infered.checked)
                        this.markAndCheckInferedValue(infered.checked, context, replaceInfer);
                    ast.checked = { type: ":", nodes: [infered, infered.checked ?? wrapVar("_")], name: "" };
                }
            }
            else {
                Core.assign(ast, ori, true);
                this.fillInfered(ast);
            }
        }
        else {
            if (ast.nodes?.[0])
                this.markAndCheckInferedValue(ast.nodes[0], context, replaceInfer);
            if (ast.nodes?.[1]) {
                this.markAndCheckInferedValue(ast.nodes[1], (ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") ? assignContext([ast.name, ast.nodes[0], ast.bondVarId], context) : context, replaceInfer);
            }
            if (ast.type === "var" && ast.name[0] === "?" && this.state.inferTable.solved.has(ast.name)) {
                Core.assign(ast, Core.clone(this.state.inferTable.rel[ast.name], true));
            }
        }
    }
    reduce(ast, context, skipEnsugar, alphaConversionIds = new Set) {
        if (ast.origin !== true) {
            // if is origin, don't modify
            const t = ast.checked;
            this.whnf(ast, context, true);
            ast.checked = t;
        }
        const boundType = ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S";
        if (boundType && ast.name[0] === "*") {
            alphaConversionIds.add(ast.bondVarId);
        }
        if (ast.nodes?.[0])
            this.reduce(ast.nodes[0], context, skipEnsugar, alphaConversionIds);
        if (ast.nodes?.[1]) {
            this.reduce(ast.nodes[1], boundType ? assignContext([ast.name, ast.nodes[0], ast.bondVarId], context) : context, skipEnsugar, alphaConversionIds);
        }
        if (ast.type === "var" && ast.bondVarId !== Infinity) {
            // alpha conversion
            // find var in context by id
            const idx = !ast.bondVarId ? Infinity : context.findIndex(e => this.isBondVarIdEqual(e[2], ast.bondVarId));
            if (idx === -1) {
                console.warn("Bound Var Leakage of id " + ast.bondVarId, context);
                return;
            }
            // then check whether there is the same name
            // if the same name occur in inner context, it must be renamed, we added it to a array then solve it latter
            const name = idx === Infinity ? ast.name : context[idx][0];
            for (let i=0; i<idx && i<context.length; i++) {
                const entry=context[i];
                if (entry[0]===name && entry[2])
                    alphaConversionIds.add(entry[2]);
            }
            if (isFinite(idx))
                ast.name = context[idx][0];
        }
        if (ast.checked)
            this.reduce(ast.checked, context, skipEnsugar, alphaConversionIds);
        if ((!ast.origin || ast["desugared"]) && !skipEnsugar)
            this.ensugar(ast);
    }
    static getFreeVars(ast, res = new Set, scope = []) {
        if (ast.type === "var" && !scope.includes(ast.name)) {
            res.add(ast.name);
        }
        else if (ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") {
            this.getFreeVars(ast.nodes[0], res, scope);
            this.getFreeVars(ast.nodes[1], res, [ast.name, ...scope]);
        }
        else if (ast.nodes?.length) {
            this.getFreeVars(ast.nodes[0], res, scope);
            if (ast.nodes[1])
                this.getFreeVars(ast.nodes[1], res, scope);
        }
        return res;
    }
    static getAllVars(ast, res = new Set) {
        if (ast.type === "var" || ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") {
            res.add(ast.name);
        }
        if (ast.nodes?.length) {
            this.getAllVars(ast.nodes[0], res);
            if (ast.nodes[1])
                this.getAllVars(ast.nodes[1], res);
        }
        return res;
    }
    static getNewName(refName, excludeSet) {
        let n = refName;
        while (excludeSet.has(n)) {
            n += "'";
        }
        return n;
    }
    doAlphaConversionByIds(ast, context, ids) {
        if ((ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") && ids.has(ast.bondVarId) && (ast.origin !== true || ast.name[0] === "*")) {
            // Lx1.Lx2. x1 Lx'.x'
            const excluded = new Set(context.map(e => e[0]));
            const k = wrapVar(Core.getNewName(ast.name[0] === "*" ? "x" : (ast.name + "'"), Core.getAllVars(ast, excluded)));
            k.checked = ast.nodes[0];
            k.bondVarId = ast.bondVarId;
            this.replaceVar(ast.nodes[1], "?", ast.bondVarId, k);
            ast.name = k.name;
            ast.origin = true;
            // ids.delete(ast.bondVarId);
        }
        if (ast.nodes?.[0])
            this.doAlphaConversionByIds(ast.nodes[0], context, ids);
        if (ast.nodes?.[1])
            this.doAlphaConversionByIds(ast.nodes[1], context, ids);
        delete ast.bondVarId;
        if (ast.checked)
            this.doAlphaConversionByIds(ast.checked, context, ids);
    }
    showInfered(it) {
        it ??= this.state.inferTable;
        let str = "";
        if (it?.list)
            str += JSON.stringify(Array.from(it.list.keys()).filter(e => !it.solved.has("?" + e))) + "\n";
        str += JSON.stringify(Array.from(it.list.entries()).filter(([e, v]) => !it.solved.has("?" + e)).map(r => r[1].map(v => [v[0], v[1] ? parser.stringify(v[1]) : null, v[2]]))) + "\n";
        if (it?.rel)
            str += JSON.stringify(Object.entries(it.rel).map(([k, v]) => [k, parser.stringify(v)]));
        console.log(str);
    }
    // A type's sort may itself be an alias or a redex. Only reduce on
    // demand, and never rewrite the domain shared with the local context.
    #universe(type, context) {
        if (UniverseLevel.get(type) !== false)
            return type;
        if (!type)
            return;
        const reduced = Core.clone(type);
        this.whnf(reduced, context, false);
        if (reduced.type === "apply" && UniverseLevel.get(reduced) !== false)
            return reduced;
    }
    check(ast, context, ignoreErr) {
        // no pick cache
        if (ast.checked)
            delete ast.checked;
        if (ast.type === "var") {
            if (ast.name === "_") {
                const n = this.state.inferTable.addNewName(0, context);
                ast.name = "?" + n;
                if (context[0]?.[0] === "U@") {
                    ast.checked = wrapVar("U@");
                    return ast.checked;
                }
                if (ast.origin) {
                    ast.origin = wrapVar("_");
                }
                ast.checked = wrapVar("?" + n + ":");
                return ast.checked;
            }
            // variable in condition
            const ctxtInfo = context?.find(e => this.isBondVarIdEqual(e[2], ast.bondVarId));
            if (ctxtInfo) {
                ast.checked = ctxtInfo[1];
                ast.bondVarId = ctxtInfo[2];
            }
            if (ast.checked)
                return ast.checked;
            if (ast.bondVarId) {
                this.error(ast, TR("本应约束的变量在类型推断时自由出现：") + ast.name, ignoreErr);
                return;
            }
            if (ast.name === "U") {
                Core.assign(ast, wrapU("@0"), true);
                ast.checked = wrapU("@1");
                return ast.checked;
            }
            // const in environment
            const cc = this.checkConst(ast.name, context);
            if (cc) {
                ast.checked = cc;
            }
            else
                this.error(ast, TR("未知的变量：") + ast.name, ignoreErr);
            return ast.checked;
        }
        if (ast.type === "L" || ast.type === "P" || ast.type === "W" || ast.type === "S") {
            const bondVarId = this.getBondVarId(ast);
            const domain = ast.nodes[0];
            const Udomain = this.#universe(this.check(domain, context, ignoreErr), context);
            if (!Udomain)
                this.error(domain, TR(`函数参数类型不合法`), ignoreErr);
            const subCtxt = assignContext([ast.name, domain, bondVarId], context);
            const codomain = this.check(ast.nodes[1], subCtxt, ignoreErr);
            if (!codomain)
                return;
            if (ast.type === "L") {
                ast.checked = wrapLambda("P", ast.name, domain, codomain);
                ast.checked.bondVarId = ast.bondVarId;
            }
            else if (ast.type === "P" || ast.type === "W" || ast.type === "S") {
                const Ucodomain = this.#universe(codomain, subCtxt);
                if (!Ucodomain)
                    this.error(ast.nodes[1], TR(`函数返回类型不合法`), ignoreErr);
                this.check(ast.nodes[0], context, ignoreErr);
                ast.checked = UniverseLevel.max(this.#universe(domain.checked, context), Ucodomain);
            }
            return ast.checked;
        }
        if (ast.type === "apply") {
            // U(n) : U(@succ n)
            if (ast.nodes[0].name === "U" && ast.nodes[0].type === "var") {
                this.check(ast.nodes[1], assignContext(["U@", null, Infinity], context), true);
                if (context.find(e => e[0] === "U@") || (ast.nodes[1].checked.name !== "U@" && ast.nodes[1].checked.name[0] !== "?")) {
                    this.error(ast, TR(`函数返回类型不合法`), false);
                    return;
                }
                ast.checked = UniverseLevel.succ(ast);
                return ast.checked;
            }
            const tfn = Core.clone(this.check(ast.nodes[0], context, ignoreErr));
            const tap = Core.clone(this.check(ast.nodes[1], context, ignoreErr));
            if (!tfn || !tap) {
                this.error(ast, TR("非函数尝试作用"), ignoreErr);
                return;
            }
            if (tfn.type === "->") {
                if (this.equal(tfn.nodes[0], tap, context)) {
                    ast.checked = tfn.nodes[1];
                    return ast.checked;
                }
            }
            const ap = wrapVar("_");
            const fnType = wrapLambda("P", "_", tap, ap);
            const bondVarId = this.getBondVarId(fnType);
            // a: Px:A.B(x)   b:A  -> a(b):B(b)
            if (this.equal(fnType, tfn, context)) {
                // before beta-reduction, fill infered
                if (ap.name === "_" && ap.type === "var") {
                    const n = this.state.inferTable.addNewName(0, assignContext(["_", tap, bondVarId], context));
                    ap.name = "?" + n;
                }
                ast.checked = Core.clone(ap);
                if (unresolved(ap,this.state.inferTable.solved,false)) {
                    if (!(ap.type === "var" && ap.name[0] === "?" && !this.state.inferTable.rel[ap.name]))
                        this.solveInferRel();
                }
                this.fillInfered(ast);
                // this.replaceVarInInfer(fnType.name, bondVarId, ast.nodes[1]);
                this.replaceVar(ast.checked, fnType.name, bondVarId, ast.nodes[1], context);
                return ast.checked;
            }
            else {
                const _fnStr = this.printErrAst(ast.nodes[0], context);
                const _rootStr = this.state.root ? this.printErrAst(this.state.root, context) : "";
                const _pos = _rootStr.indexOf(_fnStr);
                const _posStr = _pos >= 0 ? String(_pos) : "?";
                const _expStr = tfn.nodes ? this.printErrAst(tfn.nodes[0], context) : this.printErrAst(tfn, context);
                if (!this.equal(wrapLambda("P", "_", wrapVar("_"), wrapVar("_")), tfn, context)) {
                    // 非函数尝试作用
                    this.error(ast, TR("非函数尝试作用") + ": " + this.printErrAst(ast.nodes[0], context), ignoreErr);
                }
                else
                    this.error(ast, (_posStr === "?" ? TR("函数 ") : TR("位于第 ") + _posStr + TR(" 个字符的函数 ")) + _fnStr + TR(" ,作用类型不匹配：应为 ") + _expStr + TR("，实为 ") + this.printErrAst(tap, context), ignoreErr);
            }
            return ast.checked;
        }
        this.error(ast, TR("未知的表达式"), ignoreErr);
    }
    printErrAst(ast, context) {
        ast = Core.clone(ast);
        this.reduce(ast, context, false);
        return parser.stringify(ast);
    }
    desugar(ast, allowModify) {
        ast.origin = !allowModify;
        if (ast.type === "[[]]") {
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, wrapApply(wrapVar("@Trunc"), wrapVar("_"), ast.nodes[0]));
        }
        if (ast.type === "[]") {
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, wrapApply(wrapVar("@ctorTrunc"), wrapVar("_"), wrapVar("_"), ast.nodes[0]));
        }
        if (ast.type === "X") {
            // const nast = parser.parse("@Prod _ _ ?A (L_:?A.?B)");
            // nast.nodes[0].nodes[1] = ast.nodes[0];
            // nast.nodes[1].nodes[0] = ast.nodes[0];
            // nast.nodes[1].nodes[1] = ast.nodes[1];
            ast.type = "S";
            ast.name = "_";
            ast["desugared"] = Core.clone(ast);
            // Core.assign(ast, nast);
        }
        if (ast.type === "+") {
            const nast = parser.parse("@Sum _ _ ?A ?B");
            nast.nodes[0].nodes[1] = ast.nodes[0];
            nast.nodes[1] = ast.nodes[1];
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, nast);
        }
        if (ast.type === ",") {
            const nast = parser.parse("pair (L_:_._) ?a ?b");
            nast.nodes[0].nodes[1] = ast.nodes[0];
            nast.nodes[1] = ast.nodes[1];
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, nast);
        }
        //  else if (ast.type === "S") {
        // const nast = parser.parse("@Prod _ _ ?a ?fn");
        // nast.nodes[1] = Core.clone(ast);
        // nast.nodes[1].type = "L";
        // Core.assign(ast, nast);
        // ast["desugared"] = Core.clone(ast);
        // ast.nodes[0].nodes[1] = ast.nodes[1].nodes[0];
        // }
        if (ast.type === "->" && !this.state.disableSimpleFn) {
            ast.type = "P";
            ast.name = "_";
            ast["desugared"] = Core.clone(ast);
        }
        if (ast.type === "*") {
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, wrapApply(wrapVar("compeq"), ...ast.nodes));
        }
        if (ast.type === "=" && !this.state.disableSimpleEq) {
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, wrapApply(wrapVar("eq"), ...ast.nodes));
        }
        if (ast.type === "~=") {
            ast["desugared"] = Core.clone(ast);
            Core.assign(ast, wrapApply(wrapVar("eqv"), ...ast.nodes));
        }
        if (ast.nodes) {
            for (const n of ast.nodes)
                this.desugar(n, allowModify);
        }
        return ast;
    }
    opaque = [];
    ensugar(ast) {
        // no recursive, outter fn will do that
        if (ast.type === "P" && !this.state.disableSimpleFn) {
            if (ast.name === "_" || !this.hasBondVar(ast.nodes[1], ast.bondVarId)) {
                ast.type = "->";
                ast.name = "";
            }
        }
        if (ast.type === "S") {
            if (ast.name === "_" || !this.hasBondVar(ast.nodes[1], ast.bondVarId)) {
                ast.type = "X";
                ast.name = "";
            }
        }
        if (ast.type === "apply") {
            const ali = this.flattenApplyList(ast);
            if (ali[0].bondVarId)
                return ast;
            const args = ali.length;
            const fn = ali[0].name;
            if (fn === "compeq" && args === 3) {
                const t = ast.checked;
                if (!(ast["desugared"] && ast["desugared"]?.type !== "*")) {
                    Core.assign(ast, { type: "*", nodes: [ali[1], ali[2]], name: "" }, true);
                }
                ast.checked = t;
                return;
            }
            if (fn === "eq" && args === 3 && !this.state.disableSimpleEq) {
                const t = ast.checked;
                if (!(ast["desugared"] && ast["desugared"]?.type !== "=")) {
                    Core.assign(ast, { type: "=", nodes: [ali[1], ali[2]], name: "" }, true);
                }
                ast.checked = t;
                return;
            }
            if (fn === "eqv" && args === 3) {
                const t = ast.checked;
                if (!(ast["desugared"] && ast["desugared"]?.type !== "~=")) {
                    Core.assign(ast, { type: "~=", nodes: [ali[1], ali[2]], name: "" }, true);
                }
                ast.checked = t;
                return;
            }
            if (fn === "@Trunc" && args === 3) {
                const t = ast.checked;
                if (!(ast["desugared"] && ast["desugared"]?.type !== "[[]]")) {
                    Core.assign(ast, { type: "[[]]", nodes: [ali[2]], name: "" }, true);
                }
                ast.checked = t;
                return;
            }
            if (fn === "@ctorTrunc" && args === 4) {
                const t = ast.checked;
                if (!(ast["desugared"] && ast["desugared"]?.type !== "[]")) {
                    Core.assign(ast, { type: "[]", nodes: [ali[3]], name: "" }, true);
                }
                ast.checked = t;
                return;
            }
            if (fn === "@Prod" && args === 5) {
                const l = ali[4];
                const t = ast.checked;
                if ((ast["desugared"] && ast["desugared"]?.type !== "X") || l.type !== "L" || this.hasBondVar(l.nodes[1], l.bondVarId)) {
                    if (l.type !== "L") {
                        const nname = l.name === "x" ? "x'" : "x";
                        Core.assign(ast, wrapLambda("S", nname, ali[3], wrapApply(l, wrapVar(nname))), true);
                        this.getBondVarId(ast);
                        ast.nodes[1].nodes[1].bondVarId = ast.bondVarId;
                    }
                    else {
                        Core.assign(ast, wrapLambda("S", l.name, l.nodes[0], l.nodes[1]), true);
                        ast.bondVarId = l.bondVarId;
                    }
                }
                else {
                    Core.assign(ast, { type: "X", nodes: l.nodes, name: "" }, true);
                }
                ast.checked = t;
                return;
            }
            if (fn === "@Sum" && args === 5) {
                const t = ast.checked;
                Core.assign(ast, { type: "+", nodes: [ali[3], ali[4]], name: "" }, true);
                ast.checked = t;
                return;
            }
            if (fn?.[0]==='@') for (const [k, v] of this.opaque) {
                if (ali[0].name === "@" + k && args === v) {
                    const t = ast.checked;
                    Core.assign(ast, wrapVar(k));
                    ast.checked = t;
                    continue;
                }
            }
            if (fn === "@pair" && args === 7 && ali[4].type === "L" && (ast["desugared"]?.type === "," || !this.hasBondVar(ali[4].nodes[1], ali[4].bondVarId))) {
                const t = ast.checked;
                Core.assign(ast, { type: ",", nodes: [ali[5], ali[6]], name: "" }, true);
                ast.checked = t;
                return;
            }
            if (fn === "pair" && args === 4 && ali[1].type === "L" && (ast["desugared"]?.type === "," || !this.hasBondVar(ali[1].nodes[1], ali[1].bondVarId))) {
                const t = ast.checked;
                Core.assign(ast, { type: ",", nodes: [ali[2], ali[3]], name: "" }, true);
                ast.checked = t;
                return;
            }
        }
        return ast;
    }
    // Global signatures and bodies are closed over the notebook, never
    // over the binders at their use site. Freshen only their own binders.
    #instantiateGlobal(ast) {
        return this.markBondVars(Core.clone(ast), []);
    }
    checkConst(n, context) {
        if (n.startsWith("?")) {
            return this.state.inferTable.rel[n + ":"] || wrapVar(n + ":");
        }
        // sys types
        let res = this.state.sysTypes[n];
        if (res)
            return this.#instantiateGlobal(res);
        // sys/user Defs
        res = this.state.sysDefs[n] || this.state.userDefs[n];
        if (res) {
            const cache = this.state.defTypes[n];
            if (cache) {
                return this.loadConstTypeCache(context, ...cache);
            }
            return this.check(this.#instantiateGlobal(res), context, false);
        }
        // literal:
        // @i : U@
        if (n[0] === "@" && NatLiteral.is(n.slice(1)))
            return wrapVar("U@");
        // 12345: nat
        if (NatLiteral.is(n))
            return wrapVar("nat");
        // unknown
        return null;
    }
    replaceVarInInfer(name, bondVarId, dst) {
        const it = this.state.inferTable;
        for (const [k, v] of it.list.entries()) {
            if (it.rel["?" + k] && v.find(e => this.state.bondVarRel.eq(e[2], bondVarId))) {
                this.replaceVar(it.rel["?" + k], name, bondVarId, dst, v);
            }
        }
    }
    tryDirectCompute(ast, list, fn, context, skipExpand) {
        if ((fn === "add" || fn === "mul" || fn === "pow") && list.length === 3) {
            this.whnf(list[1], context, skipExpand);
            this.whnf(list[2], context, skipExpand);
            if (isGlobal(list[2].nodes?.[0], "succ")) {
                // add a succ(b) -> succ(add a b)
                if (fn === "add") {
                    Core.assign(ast, wrapApply(wrapVar("succ"), wrapApply(list[0], list[1], list[2].nodes[1])));
                    return true;
                }
                // mul a succ(b) -> add(mul(a b) a)
                if (fn === "mul") {
                    Core.assign(ast, wrapApply(wrapVar("add"), wrapApply(list[0], list[1], list[2].nodes[1]), Core.clone(list[1], true)));
                    return true;
                }
                // pow a succ(b) -> mul(pow(a b) a)
                if (fn === "pow") {
                    Core.assign(ast, wrapApply(wrapVar("mul"), wrapApply(list[0], list[1], list[2].nodes[1]), Core.clone(list[1], true)));
                    return true;
                }
            }
            if (isGlobal(list[2], "0")) {
                // add a 0 -> a
                if (fn === "add") {
                    Core.assign(ast, list[1]);
                    return true;
                }
                // mul a 0 -> 0
                if (fn === "mul") {
                    Core.assign(ast, wrapVar("0"));
                    return true;
                }
                if (fn === "pow") {
                    Core.assign(ast, wrapVar("1"));
                    return true;
                }
            }
            if (isGlobal(list[2], "1")) {
                // add a 1 -> succ a
                if (fn === "add") {
                    Core.assign(ast, wrapApply(wrapVar("succ"), list[1]));
                    return true;
                }
                // mul a 1 -> add 0 a
                if (fn === "mul") {
                    Core.assign(ast, wrapApply(wrapApply(wrapVar("add"), wrapVar("0")), list[1]));
                    return true;
                }
                // pow a 1 -> mul 1 a
                if (fn === "pow") {
                    Core.assign(ast, wrapApply(wrapApply(wrapVar("mul"), wrapVar("1")), list[1]));
                    return true;
                }
            }
            if (!NatLiteral.is(list[1]) || !NatLiteral.is(list[2]))
                return false;
            try {
                // || NaN is for preventing "" -> 0n
                const a = BigInt(list[1].name || NaN);
                const b = BigInt(list[2].name || NaN);
                if (a < 0n || b < 0n)
                    return;
                Core.assign(ast, wrapVar(String(fn === "add" ? a + b : fn === "mul" ? a * b : fn === "pow" ? a ** b : "")));
                return true;
            }
            catch (e) {
                return false;
            }
        }
        if ((fn === "pred" || fn === "succ") && list.length === 2) {
            this.whnf(list[1], context, skipExpand);
            if (!NatLiteral.is(list[1]))
                return false;
            try {
                // || NaN is for preventing "" -> 0n
                const a = BigInt(list[1].name || NaN);
                if (a < 0n)
                    return;
                Core.assign(ast, wrapVar(String(fn === "pred" ? a > 0n ? a - 1n : 0n : fn === "succ" ? a + 1n : "")));
                return true;
            }
            catch (e) {
                return false;
            }
        }
        return false;
    }
    alwaysSkip = new Set(["add", "mul", "pow"]);
    // here we always skip def of add/mul/pow, expansion is triggered when cmp fn === ind_nat xxx
    // A failed rule can still change its argument. Invalidate local WHNF
    // observations on every rewrite and before possible union-find effects.
    reductionVersion = 0;
    whnf(ast, context, skipExpand) {
        while (true) {
            // eta-reduction
            while (ast.type === "L" && ast.nodes[1].type === "apply" && ast.nodes[1].nodes[1].type === "var") {
                this.reductionVersion++;
                if (this.state.bondVarRel.eq(ast.bondVarId, ast.nodes[1].nodes[1].bondVarId) && !this.hasBondVar(ast.nodes[1].nodes[0], ast.bondVarId)) {
                    Core.assign(ast, ast.nodes[1].nodes[0], true);
                }
                else
                    break;
            }
            if (ast.type === "apply") {
                this.whnf(ast.nodes[0], context, skipExpand);
                const [fn, ap] = ast.nodes;
                if (fn.type === "L") {
                    this.reductionVersion++;
                    const id = this.getBondVarId(fn);
                    // let bondedInfer = false;
                    // for (const k of new InferTable(fn.nodes[1]).list.keys()) {
                    //     const ctxt = this.state.inferTable.list.get(k);
                    //     for (const [a, b, c] of ctxt) {
                    //         if (this.isBondVarIdEqual(c, id)) {
                    //             bondedInfer = true;
                    //             break;
                    //         }
                    //     }
                    //     if (bondedInfer) break;
                    // }
                    // if (bondedInfer) break;
                    // try to fill infered values before beta-reduction, to avoid some bad things
                    const nt1 = fn.nodes[1]; //Core.clone(fn.nodes[1], true);
                    this.replaceVar(nt1, fn.name, id, ap, context);
                    const t = ast.checked;
                    Core.assign(ast, nt1, true);
                    ast.checked = t;
                }
                else if (fn.type === "var" && !fn.bondVarId && !skipExpand) {
                    let expand;
                    // f a => (....) a
                    if (!this.alwaysSkip.has(fn.name) && (expand = this.state.sysDefs[fn.name]) || this.state.userDefs[fn.name]) {
                        this.reductionVersion++;
                        Core.assign(fn, this.#instantiateGlobal(expand), true);
                    }
                    // if compute rule modified, then go on loop
                    if (!this.iotaHead(ast, context, skipExpand))
                        return true;
                }
                else {
                    if (!this.iotaHead(ast, context, skipExpand))
                        return true;
                }
            }
            else if (ast.type === "var" && !this.alwaysSkip.has(ast.name) && !ast.bondVarId && !skipExpand) {
                let expand;
                // f a => (....) a
                if (expand = this.state.sysDefs[ast.name] || this.state.userDefs[ast.name]) {
                    this.reductionVersion++;
                    Core.assign(ast, this.#instantiateGlobal(expand), true);
                }
                else
                    return;
            }
            else
                return;
        }
    }
    flattenApplyList(ast) {
        const applyList = [];
        let sub = ast;
        while (sub.type === "apply") {
            applyList.push(sub.nodes[1]);
            sub = sub.nodes[0];
        }
        applyList.push(sub);
        return applyList.reverse();
    }
    // exprs containning @max and @succ can reduced by @max(xx:m+,xx:n,xxx+++,xx); where "+" stands for @succ, :m for bondvar id
    getUmaxItems(ast) {
        if (ast.type === "var")
            return ast.name + (ast.bondVarId ? ":" + ast.bondVarId : "");
        let ali = this.flattenApplyList(ast);
        if (ali[0].name === "@succ" && ali.length === 2) {
            const k = this.getUmaxItems(ali[1]);
            if (typeof k === "string") {
                if (k[0] === "@" && NatLiteral.is(k.slice(1))) {
                    return "@" + String(BigInt(k.slice(1)) + 1n);
                }
                return k + "+";
            }
            else {
                return new Set(Array.from(k).map(k => k + "+"));
            }
        }
        if (ali[0].name !== "@max") {
            this.error(ast, TR("未知的全类层级运算") + " : " + ali[0].name, true);
            return;
        }
        let s = new Set;
        for (let i = 1; i < ali.length; i++) {
            const k = this.getUmaxItems(ali[i]);
            if (typeof k === "string")
                s.add(k);
            else
                k.forEach(e => s.add(e));
        }
        return s;
    }
    iotaHead(ast, context, skipExpand) {
        const applyList = this.flattenApplyList(ast);
        if (applyList[0].bondVarId)
            return false;
        const fn = applyList[0].name;
        // Arithmetic and universe rules can mutate subterms even if the
        // outer application remains unchanged.
        if (fn === "add" || fn === "mul" || fn === "pow" || fn === "pred" ||
            fn === "succ" || fn === "@succ" || fn === "@max")
            this.reductionVersion++;
        if (this.tryDirectCompute(ast, applyList, fn, context, skipExpand))
            return true;
        // @succ @n => @n+1
        if (fn === "@succ" && applyList.length === 2) {
            this.whnf(ast.nodes[1], context, skipExpand);
            const n = ast.nodes[1].name;
            if (n?.startsWith("@")) {
                try {
                    const succN = BigInt(ast.nodes[1].name.slice(1)) + 1n;
                    ast.nodes[1].name = "@" + succN;
                    Core.assign(ast, ast.nodes[1]);
                }
                catch (e) {
                    this.error(ast, TR("未知的全类层级运算") + " : " + n, true);
                }
            }
        }
        if (fn === "@max" && applyList.length > 2) {
            const sk = this.getUmaxItems(ast);
            const k = Array.from(sk);
            const idxK = k.slice(0);
            let maxBigInt = 0n;
            for (let i = 0; i < k.length; i++) {
                if (k[i].startsWith("@")) {
                    try {
                        const succN = BigInt(k[i].slice(1).replaceAll("+", "")) + BigInt(k[i].length - k[i].replaceAll("+", "").length);
                        if (succN > maxBigInt)
                            maxBigInt = succN;
                        else
                            sk.delete(k[i]);
                        k[i] = succN;
                        continue;
                    }
                    catch (e) { }
                }
                let a = k[i];
                let n = BigInt(a.length - a.replaceAll("+", "").length);
                if (n > maxBigInt)
                    maxBigInt = n;
            }
            for (let i = 0; i < k.length; i++) {
                let a = k[i];
                if (typeof a === "bigint") {
                    if (a < maxBigInt) {
                        sk.delete(idxK[i]);
                    }
                }
                for (let j = i + 1; j < k.length; j++) {
                    let b = k[j];
                    if (typeof a === "string" && typeof b === "string") {
                        // k[i] = A++++, k[j] = A+ => k[i] > k[j], so delete k[j]
                        if (a.startsWith(b) && a.endsWith("+".repeat(a.length - b.length))) {
                            sk.delete(b);
                        }
                        // k[j] = A++++, k[i] = A+ => k[j] > k[i], so delete k[i]
                        if (b.startsWith(a) && b.endsWith("+".repeat(b.length - a.length))) {
                            sk.delete(a);
                            continue;
                        }
                    }
                }
            }
            const res = sk;
            if (!res.size)
                res.add("@0");
            let astPrev;
            let nast;
            for (let r of res) {
                if (typeof r === "bigint") {
                    nast = wrapVar("@" + r);
                }
                else {
                    let astVar = wrapVar("");
                    nast = astVar;
                    while (r.endsWith("+")) {
                        r = r.slice(0, -1);
                        nast = wrapApply(wrapVar("@succ"), nast);
                    }
                    const name_id = r.split(":");
                    astVar.name = name_id[0];
                    if (name_id[1])
                        astVar.bondVarId = Number(name_id[1]);
                }
                if (astPrev) {
                    nast = wrapApply(wrapVar("@max"), astPrev, nast);
                }
                astPrev = nast;
            }
            Core.assign(ast, nast);
        }
        let rule = this.state.computeRules[fn];
        if (!rule?.length)
            return false;
        // Registered rules are dense arrays. Keep the native iterator check
        // for other entries (e.g. names inherited from Object.prototype).
        if (!Array.isArray(rule)) rule = [...rule];
        // Several constructor patterns often inspect the very same argument.
        // Keep only an observation from this loop, under this context and
        // expansion mode. No entry survives a new call or an input edit.
        const repeat = rule.length > 1 ? {term:null, version:-1, allocated:0} : null;
        for (let r = 0; r < rule.length; r++) {
            const { pattern, result } = rule[r];
            let tail = applyList.length - pattern.length;
            if (tail < 0)
                continue;
            const res = this.#instantiateGlobal(result);
            const matchTable = {};
            let matchFail = false;
            for (let i = 0; i < pattern.length; i++) {
                const p = pattern[i];
                if (p.name === "_")
                    continue;
                const it = applyList[i];
                // when do match, the term must be whnf to get head ctor
                if (i && p.name[0] !== "?") {
                    if (!repeat) {
                        this.whnf(it, context, skipExpand);
                    } else if (it === repeat.term && repeat.version === this.reductionVersion &&
                        Number.isSafeInteger(this.state.bondVarId + repeat.allocated)) {
                        // Even failed patterns allocate binder IDs on their
                        // private result copies. Preserve that exact advance.
                        if (repeat.allocated) this.state.bondVarId += repeat.allocated;
                    } else {
                        const start = this.state.bondVarId;
                        repeat.version = this.reductionVersion;
                        this.whnf(it, context, skipExpand);
                        repeat.term = it;
                        repeat.allocated = this.state.bondVarId - start;
                    }
                }
                if (!this.matchWithWhnf(it, p, /^\?/, context, skipExpand, matchTable)) {
                    matchFail = true;
                    break;
                }
            }
            if (matchFail)
                continue;
            this.reductionVersion++;
            Core.replaceByMatch(res, matchTable, /^\?/);
            let replaceAst = ast;
            while (tail--)
                replaceAst = replaceAst.nodes[0];
            Core.assign(replaceAst, this.remarkLambdaBondIds(res, context));
            return true;
        }
    }
    matchWithWhnf(ast, pattern, regexp, context, skipExpand, res = {}) {
        if (pattern.type === "var" && pattern.name.match(regexp)) {
            res[pattern.name] ??= ast;
            if (!Core.exactEqual(ast, res[pattern.name])) {
                this.whnf(ast, context, skipExpand);
                if (!Core.exactEqual(ast, res[pattern.name]))
                    return null;
            }
            return res;
        }
        // A fixed constructor in a computation rule cannot match a
        // local variable. Pattern variables above still match either.
        if (ast.type === "var" && ast.bondVarId)
            return null;
        if (NatLiteral.is(ast) && pattern.nodes?.[0].name === "succ") {
            if (ast.name !== "0")
                return this.matchWithWhnf(wrapVar(String(BigInt(ast.name) - 1n)), pattern.nodes[1], regexp, context, skipExpand, res);
        }
        if (ast.type !== pattern.type)
            return null;
        if (ast.nodes?.length !== pattern.nodes?.length)
            return null;
        if (ast.nodes?.length) {
            for (let i = 0; i < ast.nodes.length; i++) {
                if (!this.matchWithWhnf(ast.nodes[i], pattern.nodes[i], regexp, context, skipExpand, res))
                    return null;
            }
        }
        if (ast.name !== pattern.name)
            return null;
        return res;
    }
    addInferRel(name, ast, context) {
        if (ast.name === "_" && ast.type === "var")
            return true;
        if (name === window["dbgid"]) {
            console.log("fg");
        }
        const ctxt = listOf(this.state.inferTable).get(name.slice(1).replaceAll(":", "")) ?? [];
        let a = ctxt.length - 1, b = context.length - 1;
        const rel = this.state.bondVarRel;
        this.whnf(ast, context, true);
        let whnfed = true;
        while (a >= 0 && b >= 0) {
            const ida = ctxt[a][2], idb = context[b][2];
            // L1.L2.?0   ->  L1.L3 ({1} {3})  ->   2=3
            if (this.hasBondVar(ast, idb) && !rel.eq(ida, idb)) {
                if (!whnfed) {
                    if (ast.origin === true)
                        ast = Core.clone(ast, true);
                    this.whnf(ast, context, false);
                    whnfed = true;
                }
                if (this.hasBondVar(ast, idb)) {
                    rel.union(ida, idb);
                }
            }
            a--;
            b--;
        }
        if (ast.name === name && ast.type === "var")
            return true;
        const oldVal = this.state.inferTable.rel[name];
        // if here is already a value, conflict must be solved now!!
        if (oldVal) {
            return this.equal(oldVal, ast, context);
        }
        // cancel loop
        let dst = ast;
        // ?a->?b->?c->xxxx
        let pathVars = [];
        while (dst?.name?.[0] === "?") {
            pathVars.push(dst.name);
            dst = this.state.inferTable.rel[dst.name];
            if (dst) {
                ast = dst;
            }
        }
        pathVars.forEach(e => {
            if (this.state.inferTable.rel[e]) {
                this.state.inferTable.rel[e] = ast;
            }
        });
        if (ast.name === name && ast.type === "var")
            return true;
        if (this.hasInferVar(ast, name)) { // exclude contain self
            // maybe there is fake loop, e.g. ?1 == ((Lx:_.Bool) ?1) -> ?1 == Bool, no loop
            if (!whnfed) {
                if (ast.origin === true)
                    ast = Core.clone(ast, true);
                this.whnf(ast, context, false);
                whnfed = true;
                // cancel loop
                let dst = ast;
                while (dst?.name?.[0] === "?") {
                    dst = this.state.inferTable.rel[dst.name];
                    if (dst)
                        ast = dst;
                }
                pathVars.forEach(e => {
                    if (this.state.inferTable.rel[e]) {
                        this.state.inferTable.rel[e] = ast;
                    }
                });
            }
            if (ast.name === name)
                return true;
            if (this.hasInferVar(ast, name)) {
                // ?1 === @max(?1,?2)
                if (ast.type === "apply" && this.flattenApplyList(ast)[0]?.name === "@max")
                    return true;
                console.log("loop " + name + " !== " + parser.stringify(ast));
                this.error(ast, TR("类型推断错误：发现循环引用"), false);
                return false;
            }
        }
        setRelation(this.state.inferTable, name, ast);
        return true;
    }
    solveInferDefered() {
        const deferArr = this.state.inferTable.defered.slice(0);
        for (const [a, b, context] of deferArr) {
            this.fillInfered(a);
            this.fillInfered(b);
            if (!this.equal(a, b, context)) {
                this.error(a, TR("类型推断错误：") + this.printErrAst(a, context) + " ≠ " + this.printErrAst(b, context), false);
                return false;
            }
        }
        return true;
    }
    solveInferRel() {
        const it = this.state.inferTable;
        const active = pendingRelations.get(it);
        if (active)
            return this.solvePending(it, active);
        const pending = new Set(Object.keys(it.rel).filter(k => !it.solved.has(k)));
        pendingRelations.set(it, pending);
        try {
            return this.solvePending(it, pending);
        }
        finally {
            pendingRelations.delete(it);
        }
    }
    solvePending(it, pending) {
        const solved = it.solved;
        while (true) {
            let replaceKey = null;
            for (const k of pending) {
                const v = it.rel[k];
                // if this is not a inferval's type, && its value is solved, we replace all other occurences
                if (!solved.has(k) && !k.endsWith(":") && !unresolved(v,solved,true)) {
                    solved.add(k);
                    pending.delete(k);
                    replaceKey = k;
                    const kt = k + ":";
                    const astT = it.rel[kt];
                    const ctxt = listOf(it).get(k.slice(1)) ?? [];
                    if (astT) {
                        for (const key of pending) {
                            substitute(it.rel[key], kt, astT);
                        }
                        this.whnf(v, ctxt, true);
                        if (!this.equal(this.check(v, ctxt, false), astT, ctxt))
                            return false;
                    }
                    it.rel[kt] = this.check(v, ctxt, false);
                    solved.add(kt);
                    pending.delete(kt);
                    break;
                }
            }
            if (replaceKey) {
                let changed = false;
                let canceledLoops = new Set;
                for (const k of pending) {
                    // replace all other occurences
                    const v = it.rel[k];
                    const ch = substitute(v, replaceKey, it.rel[replaceKey]);
                    changed ||= ch;
                    if (v.name === k && v.type === "var")
                        canceledLoops.add(k);
                }
                if (!changed) {
                    solved.add(replaceKey);
                }
                else {
                    for (const k of canceledLoops) {
                        delete it.rel[k];
                        pending.delete(k);
                    }
                }
            }
            else {
                break;
            }
        }
    }
    // Walk exactly the same nodes in order. A single application may
    // revisit a large tree of inferred types. Bound the interval between
    // clock reads, and check the deadline again before returning.
    fillInfered(ast) {
        const {time, inferTable} = this.state;
        const deadline = time + Core.timeout;
        const checkTime = node => {
            if (time && Date.now() > deadline) {
                Core.timeoutOccured = true;
                this.error(node, TR("类型推断超时"), true);
            }
        };
        let left = 0;
        function fill(node) {
            if (--left <= 0) {
                left = 256;
                checkTime(node);
            }
            if (node.checked) fill(node.checked);
            if (node.nodes) {
                let modified = false;
                for (let i = 0; i < node.nodes.length; i++)
                    modified = fill(node.nodes[i]) || modified;
                return modified;
            }
            if (node.type !== "var" || node.name[0] !== "?") return;
            const value = inferTable.rel[node.name];
            if (!value) return false;
            Core.assign(node, value);
            return true;
        }
        const result = fill(ast);
        checkTime(ast);
        return result;
    }
    equal(a, b, context) {
        if (a === b || Core.exactEqual(a, b))
            return true;
        if (a.type === b.type && a.type === "var" && this.isBondVarIdEqual(a.bondVarId, b.bondVarId))
            return true;
        // type "U@" and "U@:" are equal
        if ((isGlobal(a, "U@") && isGlobal(b, "U@:")) || (isGlobal(b, "U@") && isGlobal(a, "U@:")))
            return true;
        // ?f x = U  => f = Lx.U  
        // ?f (c x) = ?g (c x)  => f = Lx.?g x  
        if (a.origin === true)
            a = Core.clone(a);
        if (b.origin === true)
            b = Core.clone(b);
        if (a.name === "_" && a.type === "var") {
            Core.assign(a, b);
            this.whnf(a, context, true);
            return true;
        }
        if (b.name === "_" && b.type === "var") {
            Core.assign(b, a);
            this.whnf(b, context, true);
            return true;
        }
        // infered value matched. add this rel
        if (a.name?.startsWith("?")) {
            return this.addInferRel(a.name, b, context);
        }
        else if (b.name?.startsWith("?")) {
            return this.addInferRel(b.name, a, context);
        }
        // whnf: fn apply beta reduction, iota computation and delta expansion
        this.whnf(a, context, false);
        this.whnf(b, context, false);
        // lazy expand add/mul/pow
        this.lazyExpand(a, b, context);
        this.lazyExpand(b, a, context);
        if (a.name?.startsWith("?")) {
            return this.addInferRel(a.name, b, context);
        }
        else if (b.name?.startsWith("?")) {
            return this.addInferRel(b.name, a, context);
        }
        // fn alpha conversion
        if (a.type === b.type && (a.type === "L" || a.type === "P" || a.type === "S" || a.type === "W")) {
            if (!this.equal(a.nodes[0], b.nodes[0], context)) {
                console.log(`${a.type} ${parser.stringify(a.nodes[0])} != ${parser.stringify(b.nodes[0])}`);
                return false;
            }
            if (a.name === "_")
                a.name = b.name;
            else if (b.name === "_")
                b.name = a.name;
            // this union is equiv for alpha-conversion
            this.state.bondVarRel.union(this.getBondVarId(a), this.getBondVarId(b));
            return this.equal(a.nodes[1], b.nodes[1], assignContext([a.name, a.nodes[0], this.getBondVarId(a)], context));
        }
        // a = ?xx b  ->  ?xx := L_.a
        // f(b) = ?xx b -> ?xx := Lx.f(x)
        if (b.type === "apply" && b.nodes[0].type === "var" && b.nodes[0].name[0] === "?" && b.nodes[1].type === "var" && b.nodes[1].bondVarId
        // !(a.type === "apply" && a.nodes[0].type === "var" && a.nodes[0].name[0] === "?") &&
        // !(a.type === "apply" && a.nodes[1].type === "var" && this.isBondVarIdEqual(b.nodes[1].bondVarId, a.nodes[1].bondVarId))
        ) {
            const l = wrapLambda("L", "_", b.checked ?? wrapVar("_"), Core.clone(a, true));
            this.getBondVarId(l);
            if (b.nodes[1].type === "var" && b.nodes[1].bondVarId) {
                l.name = b.nodes[1].name;
                const varB = wrapVar(b.nodes[1].name);
                varB.bondVarId = l.bondVarId;
                this.replaceVar(l.nodes[1], "", b.nodes[1].bondVarId, varB, context);
            }
            return this.addInferRel(b.nodes[0].name, l, context);
        }
        // b = ?xx a  ->  ?xx := L_.b
        // f(a) = ?xx a -> ?xx := Lx.f(x)
        if (a.type === "apply" && a.nodes[0].type === "var" && a.nodes[0].name[0] === "?" && a.nodes[1].type === "var" && a.nodes[1].bondVarId
        // !(b.type === "apply" && b.nodes[0].type === "var" && b.nodes[0].name[0] === "?") &&
        // !(b.type === "apply" && b.nodes[1].type === "var" && this.isBondVarIdEqual(b.nodes[1].bondVarId, a.nodes[1].bondVarId))
        ) {
            const l = wrapLambda("L", "_", a.checked ?? wrapVar("_"), Core.clone(b, true));
            this.getBondVarId(l);
            if (a.nodes[1].type === "var" && a.nodes[1].bondVarId) {
                l.name = a.nodes[1].name;
                const varA = wrapVar(a.nodes[1].name);
                varA.bondVarId = l.bondVarId;
                this.replaceVar(l.nodes[1], "", a.nodes[1].bondVarId, varA, context);
            }
            return this.addInferRel(a.nodes[0].name, l, context);
        }
        // recurse
        if (a.type === b.type && a.name == b.name && a.nodes?.length && a.nodes?.length === b.nodes?.length && ((a.nodes[0].name === "U") === (b.nodes[0].name === "U"))) {
            let breaked = false;
            if (isGlobal(a.nodes[0].nodes?.[0], "@max") || isGlobal(b.nodes[0].nodes?.[0], "@max")) {
                this.state.inferTable.defered.push([a, b, context]);
                // console.log("can't determine @max(?,?) === xxx, ignore");
                return true;
            }
            if (!Core.exactEqual(a.nodes[0], b.nodes[0]) && (a.nodes[0].name.startsWith("?") || b.nodes[0].name.startsWith("?"))) {
                // no, here is not failed, we just don't know. but here
                this.state.inferTable.defered.push([a, b, context]);
                console.log("can't determine ?fn1 xxx === ?fn2 xxx, ignore");
                return true;
            }
            // if recursive eq failed, we need to undo inferring during recursive eq.
            for (let i = 0; i < a.nodes?.length; i++) {
                if (!this.equal(a.nodes[i], b.nodes[i], context)) {
                    breaked = true;
                    break;
                }
            }
            if (!breaked)
                return true;
            // recursive eq failed
            return false;
        }
        if (a.type === b.type && a.type === "var" && ((!a.bondVarId && !b.bondVarId && a.name === b.name) || this.isBondVarIdEqual(a.bondVarId, b.bondVarId)))
            return true;
        // def delta expand
        if (a.type === "var") {
            if (a.name === "_") {
                Core.assign(a, b);
                return true;
            }
            let expand;
            if (!a.bondVarId && (expand = this.state.sysDefs[a.name] || this.state.userDefs[a.name])) {
                Core.assign(a, this.#instantiateGlobal(expand));
                return this.equal(a, b, context);
            }
            // number === succ (n:nat)
            if (a.name !== "0" && NatLiteral.is(a) && b.type === "apply" && isGlobal(b.nodes[0], "succ")) {
                return this.equal(wrapVar(String(BigInt(a.name) - 1n)), b.nodes[1], context);
            }
            if (!a.bondVarId && this.alwaysSkip.has(a.name) && b.type === "apply") {
                const n = this.flattenApplyList(b)[0].name;
                if (n === "ind_nat" || n === "@ind_nat" || n === "ind_Z" || n === "@ind_Z")
                    return this.equal(b, this.#instantiateGlobal(this.state.sysDefs[a.name]), context);
            }
        }
        if (b.type === "var") {
            if (b.name === "_") {
                Core.assign(b, a);
                return true;
            }
            let expand;
            if (!b.bondVarId && (expand = this.state.sysDefs[b.name] || this.state.userDefs[b.name])) {
                Core.assign(b, this.#instantiateGlobal(expand));
                return this.equal(a, b, context);
            }
            // number eta-like conversion: n = succ x -> succ (n-1) = succ x
            if (b.name !== "0" && NatLiteral.is(b) && a.type === "apply" && isGlobal(a.nodes[0], "succ")) {
                return this.equal(wrapVar(String(BigInt(b.name) - 1n)), a.nodes[1], context);
            }
            if (!b.bondVarId && this.alwaysSkip.has(b.name) && a.type === "apply") {
                const n = this.flattenApplyList(a)[0].name;
                if (n === "ind_nat" || n === "@ind_nat" || n === "ind_Z" || n === "@ind_Z")
                    return this.equal(a, this.#instantiateGlobal(this.state.sysDefs[b.name]), context);
            }
        }
        // fn eta conversion: Lx:a.b = f  ->  Lx:a.b = Lx:a.f x
        if (a.type === "L") {
            Core.assign(b, wrapLambda("L", a.name, a.nodes[0], wrapApply(b, wrapVar(a.name))));
            b.bondVarId = a.bondVarId;
            b.nodes[1].nodes[1].bondVarId = b.bondVarId;
            return this.equal(a.nodes[1], b.nodes[1], context);
        }
        if (b.type === "L") {
            Core.assign(a, wrapLambda("L", b.name, b.nodes[0], wrapApply(a, wrapVar(b.name))));
            a.bondVarId = b.bondVarId;
            a.nodes[1].nodes[1].bondVarId = a.bondVarId;
            return this.equal(a.nodes[1], b.nodes[1], context);
        }
        if (a.type === b.type && a.type === "var" && a.bondVarId && b.bondVarId) {
            // they are both bond vars, test whether they are equal by alpha/beta conversion
            return this.state.bondVarRel.eq(a.bondVarId, b.bondVarId);
        }
        if (isGlobal(a.nodes?.[0]?.nodes?.[0], "@max") || isGlobal(b.nodes?.[0]?.nodes?.[0], "@max")) {
            this.state.inferTable.defered.push([a, b, context]);
            // console.log("can't determine @max(?,?) === xxx, ignore");
            return true;
        }
        const ma = this.fillInfered(a);
        const mb = this.fillInfered(b);
        if (ma || mb)
            return this.equal(a, b, context);
        console.log(`? ${parser.stringify(a)} != ${parser.stringify(b)}`);
        this.error(a, TR("类型推断错误：") + this.printErrAst(a, context) + " ≠ " + this.printErrAst(b, context), false);
        return false;
    }
    lazyExpand(a, b, context) {
        if (a.type === "apply" && a.nodes[0].type === "apply" && a.nodes[0].nodes[0].type === "var") {
            if (a.nodes[0].nodes[0].bondVarId)
                return;
            if (!(a.nodes[1].type === "var" && NatLiteral.is(a.nodes[1])))
                return;
            const fn = a.nodes[0].nodes[0].name;
            let expand = false;
            // add xx n  => succ (add xx n-1)
            if (fn === "add" && b.type === "apply" && b.nodes[0].type === "var" && b.nodes[0].name === "succ") {
                expand = true;
            }
            // mul xx n  => add (mul xx n-1) xx or succ (xxxxxxxx)
            if (fn === "mul" && b.type === "apply" && (b.nodes[0].nodes?.[0]?.name === "add" || b.nodes[0].name === "succ")) {
                expand = true;
            }
            // pow xx n  => mul (pow xx n-1) xx or add/succ (xxxxxxxx)
            if (fn === "pow" && b.type === "apply" && (b.nodes[0].nodes?.[0]?.name === "mul" || b.nodes[0].nodes?.[0]?.name === "add" || b.nodes[0].name === "succ")) {
                expand = true;
            }
            if (!expand || a.nodes[1].name === "0")
                return;
            const name = String(BigInt(a.nodes[1].name) - 1n) + "X";
            a.nodes[1].name = name;
            Core.assign(a.nodes[1], wrapApply(wrapVar("succ"), a.nodes[1]));
            this.whnf(a, context, true);
            this.replaceVar(a, name, -1, wrapVar(name.slice(0, -1)));
        }
    }
    static exactEqual(ast1, ast2) {
        if (ast1 === ast2)
            return true;
        if (ast1.type !== ast2.type)
            return false;
        if (ast1.type === "var" && (ast1.bondVarId || ast2.bondVarId) && ast1.bondVarId !== ast2.bondVarId) {
            return false;
        }
        if (ast1.name != ast2.name)
            return false; // undefined == null but !== null
        if (ast1.nodes?.length !== ast2.nodes?.length)
            return false;
        if (ast1.nodes?.length) {
            for (let i = 0; i < ast1.nodes.length; i++) {
                if (!this.exactEqual(ast1.nodes[i], ast2.nodes[i]))
                    return false;
            }
        }
        return true;
    }
    // count: [position to expand, current position]
    expandDef(ast, context, n, count = [0, 1]) {
        // Rechecking an expanded term builds a new InferTable. Reserve the
        // caller's holes, including those introduced by earlier expansions.
        const reserved = new InferTable(ast);
        for (const [, type] of context)
            if (type) reserved.findInferVal(type);
        let next = 0;
        const drafts = new Map();
        const isHole = node => node?.type === "var" && node.name[0] === "?";
        const rename = (name, body) => {
            // A missing term (a := _) or a wholly undetermined type is one
            // draft. Its uses must agree even when the cache accepts each
            // use separately. Parameters inside a template are per instance.
            const names = drafts.get(name) ?? new Map();
            if (isHole(body) || isHole(this.state.defTypes[name]?.[0]))
                drafts.set(name, names);
            InferTable.mapInferVal(body, {get(key) {
                if (!names.has(key)) {
                    while (reserved.list.has(String(next))) next++;
                    names.set(key, String(next++));
                }
                return names.get(key);
            }});
        };
        return this.#expandDef(ast, context, n, count, rename);
    }
    #expandDef(ast, context, n, count, rename) {
        let found = false;
        if (ast.type === "~=" && (n === "eqv" || (typeof n === "object" && n.has("eqv")))) {
            const expr = this.state.sysDefs["eqv"];
            if (count[0] === 0 || Math.abs(count[0]) === count[1]) {
                Core.assign(ast, wrapApply(Core.clone(expr), ...ast.nodes));
                count[1]++;
                this.#expandDef(ast.nodes[0].nodes[1], context, n, count, rename);
                this.#expandDef(ast.nodes[1], context, n, count, rename);
                return true;
            }
            else {
                count[1]++;
                found = this.#expandDef(ast.nodes[0].nodes[1], context, n, count, rename) || found;
                found = this.#expandDef(ast.nodes[1], context, n, count, rename) || found;
                return found;
            }
        }
        if (ast.type === "var" && !ast.bondVarId && (ast.name === n || (typeof n === "object" && n.has(ast.name))) && !context.find(e => e[0] === ast.name)) {
            const expr = this.state.sysDefs[ast.name] || this.state.userDefs[ast.name];
            if (count[0] === 0 || Math.abs(count[0]) === count[1]) {
                const body = this.#instantiateGlobal(expr);
                if (!this.state.sysDefs[ast.name]) rename(ast.name, body);
                Core.assign(ast, body, true);
                count[1]++;
                return true;
            }
            else {
                count[1]++;
                return false;
            }
        }
        if (ast.nodes?.length) {
            if (count[0] < 0) {
                if (ast.type === "P" || ast.type === "L" || ast.type === "W" || ast.type === "S") {
                    context = assignContext([ast.name, ast.nodes[0], 0], context);
                }
                found = this.#expandDef(ast.nodes[1], context, n, count, rename) || found;
                found = this.#expandDef(ast.nodes[0], context, n, count, rename) || found;
            }
            else {
                found = this.#expandDef(ast.nodes[0], context, n, count, rename) || found;
                if (ast.type === "P" || ast.type === "L" || ast.type === "W" || ast.type === "S") {
                    context = assignContext([ast.name, ast.nodes[0], 0], context);
                }
                found = this.#expandDef(ast.nodes[1], context, n, count, rename) || found;
            }
        }
        return found;
    }
    registConstType(name, ast) {
        this.state.errormsg = [];
        this.state.bondVarId = 1;
        this.state.bondVarRel = new DisjointSet();
        ast = this.markBondVars(this.desugar(Core.clone(ast), false), []);
        this.state.inferTable = new InferTable(ast); // it must add environment ctxt in infertable
        beginList(this.state.inferTable);
        const table = this.state.inferTable;
        nameCursors.set(table, 0);
        pendingRelations.set(table,new Set());
        try {
            if (ast.type === ":") {
                this.checkTypeAssertion(ast, []);
            }
            else {
                this.check(ast, [], false);
            }
        }
        catch (error) {
            nameCursors.delete(table);
            throw error;
        }
        finally {
            pendingRelations.delete(table);
        }
        try {
            this.markAndCheckInferedValue(ast, [], true);
        }
        finally {
            nameCursors.delete(table);
        }
        if (ast.checked)
            this.reduce(ast.checked, [], true);
        // remained : appear in ast type, not solved
        const remained = InferTable.findInferVals(ast.checked || ast.nodes[1]);
        // unsolved : not appear in ast type, but appear in rel of remained
        let unsolved = new Set;
        let fail = false;
        for (const k of remained) {
            if (this.state.inferTable[k])
                InferTable.findInferVals(this.state.inferTable[k], unsolved);
            if (this.state.inferTable[k + ":"])
                InferTable.findInferVals(this.state.inferTable[k + ":"], unsolved);
        }
        for (const k of unsolved) {
            if (remained.has(k))
                unsolved.delete(k);
        }
        for (const u of unsolved) {
            let val = this.state.inferTable.rel[u];
            if (!val)
                continue; // useless unsolved, abandon it
            let v = u;
            let end = false;
            while (val.type === "var" && val.name[0] === "?") {
                v = val.name;
                val = this.state.inferTable.rel[v];
                if (!val && !remained.has(v)) {
                    end = true;
                    break;
                }
            }
            if (end)
                continue;
            if (remained.has(v)) {
                for (const k of remained) {
                    if (this.state.inferTable[k])
                        this.replaceVar(this.state.inferTable[k], u, -1, wrapVar(v));
                    if (this.state.inferTable[k + ":"])
                        this.replaceVar(this.state.inferTable[k + ":"], u, -1, wrapVar(v));
                }
            }
            else {
                fail = true;
            }
        }
        // console.log("[" + name + "]", fail);
        if (!fail) {
            let todel = Object.keys(this.state.inferTable.rel).filter(e => !remained.has(e.replace(":", "")));
            for (const td of todel)
                delete this.state.inferTable.rel[td];
        }
        if (this.state.errormsg.length)
            throw this.state.errormsg[0].msg;
        this.state.defTypes[name] = [ast.type === ":" ? ast.nodes[1] : ast.checked, this.state.inferTable.clone(), this.state.bondVarRel.clone(), this.state.bondVarId];
        return ast;
    }
    loadConstTypeCache(context, ast, inferTable, bondVarRel, bondVarId) {
        ast = Core.clone(ast);
        // we remark all bondvar ids to make it different from current state
        const bondvarIdBase = this.state.bondVarId - 1;
        this.state.bondVarId = bondVarId + bondvarIdBase;
        this.increaseBondVarIdsBy(ast, bondvarIdBase);
        // find all non-resolved infer ids
        const dest = this.state.inferTable;
        const slots = privateLists.get(inferTable), receiving = privateLists.get(dest);
        const lazy = slots && receiving && nameCursors.has(dest) && dest!==inferTable;
        const newInfered = lazy ? [] : Array.from(inferTable.list.keys()).filter(e => !inferTable.solved.has("?" + e));
        const map = lazy ? new Renaming(slots,inferTable.solved,bondvarIdBase) : new Map();
        if(lazy)receiving.reserve(dest,map,context,map.length);
        const mapInv = new Map();
        // Each insertion takes the first free number. No name is removed during
        // this loop, so all numbers below the one just returned remain occupied.
        let nextName = 0;
        for (const inf of newInfered) {
            const ctxt = Core.cloneContext(inferTable.list.get(inf));
            // first we remark bondvar id in the context of infer vars
            for (let i = 0; i < ctxt.length; i++) {
                if (ctxt[i][1])
                    this.increaseBondVarIdsBy(ctxt[i][1], bondvarIdBase);
                ctxt[i][2] += bondvarIdBase;
            }
            // add it (list map) to current state
            const ninf = this.state.inferTable.addNewName(nextName, ctxt);
            nextName = Number(ninf) + 1;
            map.set(inf, ninf);
            mapInv.set(ninf, inf);
        }
        // A definition owns its own unknowns. Transfer every occurrence in
        // an equation and its context to the new namespace, never the source.
        for (const [a, b, ct] of inferTable.defered) {
            const ctxt = Core.cloneContext(ct);
            for (const entry of ctxt) {
                if (entry[1]) {
                    this.increaseBondVarIdsBy(entry[1], bondvarIdBase);
                    InferTable.mapInferVal(entry[1], map);
                }
                entry[2] += bondvarIdBase;
            }
            const na = Core.clone(a), nb = Core.clone(b);
            for (const side of [na, nb]) {
                this.increaseBondVarIdsBy(side, bondvarIdBase);
                InferTable.mapInferVal(side, map);
            }
            dest.defered.push([na, nb, ctxt]);
        }
        // map infervalues in list map, then merge environment context
        for (const [inf, ninf] of lazy ? [] : map.entries()) {
            let ct = listOf(dest).get(ninf);
            for (const [n, t, i] of ct) {
                if (t)
                    InferTable.mapInferVal(t, map);
            }
            // merge outter context
            ct.push(...context);
        }
        // then we remark bondvar id in rel, and add it to current state
        for (const [k, v] of Object.entries(inferTable.rel)) {
            const inf = k.replaceAll(":", "").slice(1);
            const ninf = map.get(inf);
            if (!ninf)
                continue;
            const nv = Core.clone(v);
            this.increaseBondVarIdsBy(nv, bondvarIdBase);
            InferTable.mapInferVal(nv, map);
            setRelation(this.state.inferTable, k.replace(/^\?[^\:]+(:*)$/, "?" + ninf + "$1"), nv);
        }
        // then we merge bondVarRel
        this.state.bondVarRel.merge(bondVarRel, bondvarIdBase);
        InferTable.mapInferVal(ast, map);
        return ast;
    }
    increaseBondVarIdsBy(ast, increment) {
        if (ast.bondVarId && isFinite(ast.bondVarId)) {
            ast.bondVarId += increment;
        }
        if (ast.nodes?.length) {
            for (const n of ast.nodes)
                this.increaseBondVarIdsBy(n, increment);
        }
    }
}
export class NatLiteral {
    static is(ast) {
        if (!ast)
            return false;
        return typeof ast === "string" ? ast === "0" || ast.match(/^[1-9][0-9]*$/) : ast.type === "var" && !ast.bondVarId && (ast.name === "0" || ast.name.match(/^[1-9][0-9]*$/));
    }
}
class UniverseLevel {
    static succ(ast) {
        const u = UniverseLevel.get(ast);
        if (typeof u === "bigint") {
            return wrapU("@" + String(u + 1n));
        }
        if (u === false)
            throw TR("尝试对非全类操作层级");
        return {
            type: "apply", name: "", nodes: [
                wrapVar("U"),
                {
                    type: "apply", name: "", nodes: [
                        wrapVar("@succ"), Core.clone(ast.nodes[1])
                    ]
                }
            ]
        };
    }
    static max(a, b) {
        const u = UniverseLevel.get(a);
        const v = UniverseLevel.get(b);
        if (typeof u === "bigint" && typeof v === "bigint") {
            return wrapApply(wrapVar("U"), wrapVar("@" + String(u > v ? u : v)));
        }
        if (u === false || v === false)
            throw TR("尝试对非全类操作层级");
        if (a.type === "var" || b.type === "var")
            return wrapApply(wrapVar("U"), wrapVar("?"));
        return {
            type: "apply", name: "", nodes: [
                wrapVar("U"),
                wrapApply(wrapVar("@max"), Core.clone(a.nodes[1]), Core.clone(b.nodes[1]))
            ]
        };
    }
    /** check whether ast is universe, return its level number, if level is not given return true, if it is not universe, return false */
    static get(ast) {
        if (!ast)
            return false;
        if (ast.type === "var" && ast.name === "U") {
            return 0n;
        }
        if (ast.type === "var" && (ast.name === "_" || ast.name.endsWith(":") || ast.name.startsWith("?"))) {
            // an unknown inffered type
            return true;
        }
        if (ast.type === "apply" && ast.nodes[0].name === "U") {
            if (ast.nodes[1].name[0] === "@") {
                const s = ast.nodes[1].name.slice(1);
                if (NatLiteral.is(s))
                    return BigInt(s);
            }
            return true;
        }
        return false;
    }
}

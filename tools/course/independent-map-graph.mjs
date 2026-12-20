// Native side only. No guided maps, catalog, toll audit or course assumptions.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
export const original=process.argv.includes('--base')?'deductrium-main':'deductrium-20261212/deductrium-main';
const base = new URL('../../original/'+original+'/js/',import.meta.url);
const {Polygon}=await import(new URL('hy/tiling.js',base));
const {blockMap,initMap,nameMap}=await import(new URL('hy/maploader.js',base));
const {mapData}=await import(new URL('hy/map.js',base));
const {genOrdTiles}=await import(new URL('hy/ordinal.js',base));
const source = path=>readFileSync(new URL(path,base),'utf8').replaceAll('\r','');
export const game = source('game.js');
const world = source('hy/hworld.js');
const [,p,q]=world.match(/new Polygon\((\d+), (\d+)\)/);
const atlas=new Polygon(+p,+q);
initMap(atlas);
// Instrument a second, in-memory copy of the actual loader to attach provenance
// to writes (including overrides and multi-tile roads). Keep the first as oracle.
const writes=new Map();
const loader=source('hy/maploader.js')
    .replaceAll('from "./','from "'+new URL('hy/',base).href)
    .replace('.forEach(e => {','.forEach((e,index) => {')
    .replaceAll('blockMap.set(t.join(","), tb);','blockMap.set(t.join(","),{...tb,line:index+1});');
const traced=await import('data:text/javascript;base64,'+Buffer.from(loader).toString('base64'));
traced.blockMap.set=function(key,b){
    if(!writes.has(key))writes.set(key,[]);
    writes.get(key).push(b.line??0);
    return Map.prototype.set.call(this,key,b);
};
traced.initMap(atlas);
assert.deepEqual([...traced.blockMap].map(([h,{line,...b}])=>[h,b]),[...blockMap]);
assert.deepEqual(traced.nameMap,nameMap);
assert.ok(mapData===(await import('data:text/javascript;base64,'+Buffer.from(source('../src/hy/map.ts')).toString('base64'))).mapData);
export const overrides=[...writes].filter(([,lines])=>lines.length>1);
export const staticCount=blockMap.size;
// On touching an ordinal HWorld grows a tree. Grow only the branches around
// fixed map destinations, one generation at a time. Leave the progression
// test symbolic (-1). The two long finite tails use the ordinals printed
// beside these destinations; no synthetic edge is added to any target.
const grown=new Map(traced.blockMap),ordinalNames=new Map(nameMap);
const grow=(hash,ord)=>genOrdTiles(grown,ordinalNames,atlas,hash.split(',').map(Number),ord,0);
for(const path of [
    [1,2,2,1,2,2,1,2,2,1,2,1,2,1,2,1,2,...Array(7).fill(1)],
    [1,2,2,2,1,2,2,1,2,2,1,2,2,1,2,1,2,1,2,1,2,1,2,...Array(7).fill(1)]
]){
    for(let i=1;i<path.length;i++){
        const ord=path.slice(0,i),hash=ordinalNames.get('O'+ord);
        assert.equal(grown.get(hash)?.name,'O'+ord);
        grow(hash,ord);
    }
}
const destinations=[...blockMap].filter(([h,b])=>h.startsWith('1,2,')&&b.type!==4).map(([h])=>h);
for(const [hash,t] of grown){
    if(t.type!==4||!t.name?.startsWith('O'))continue;
    const prefix=hash.split(',').slice(0,-2).join(',');
    if(destinations.some(h=>h.startsWith(prefix)))grow(hash,t.name.slice(1).split(',').map(Number));
}
for(const [hash,t] of traced.blockMap)assert.equal(grown.get(hash),t);
// Display both the physical source position and a stable label. The 20261212
// edition inserts the number chapter into the old blank before the experiments.
// Labels do not decide identity: compare the final coordinates on both sides.
const data=mapData.split('\n');
const start=data.findIndex(s=>s.startsWith(':infprm,2#'))+1;
const end=data.findIndex(s=>/获取9\.9{20,}g推理素/.test(s))+1;
const label=n=>!start||n<start?n:n<=end?n+2000:n-(end-start);
assert.ok(!start||end>start);
const money = new Function(game.match(/function parseDeductriumAmout\([^]*?\n\}/)[0]+'\nreturn parseDeductriumAmout')();
const specialPrice=+game.match(/tile.name === "mct2mdt"[^]*?needed = (\d+)/)[1];
const keys=new Map([...game.matchAll(/case "([^"]+)":\s*const (\w+) = this.hyperGui.world.getBlock\("([^"]+)"\);\s*\2.text[^;]*;\s*\2.type = 0;/g)].map(([,from,,to])=>[to,[from]]));
assert.equal(keys.size,game.match(/\.world.getBlock\(/g).length);
const three=game.match(/tile.name === "I1I2I3"[^]*?return \((.+)\);/)[1];
assert.ok(three.includes('&&')&&!three.includes('||'));
keys.set('I1I2I3',[...three.matchAll(/includes\("([^"]+)"\)/g)].map(m=>m[1]));
keys.set('mct2mdt',[game.match(/tile.name === "mct2mdt"[^]*?this.rewards.includes\("([^"]+)"\)/)[1]]);

export const tiles=[...grown].map(([hash,b])=>{
    const {name,text,type,line}=b;
    const kind=type===2&&text.match(/#(p|d|t|t:=)$/)?.[1];
    const fee=type===2&&text.match(/^通过此门需消耗推理素(.+)$/);
    const coin=type===3&&text.match(/^获取(.+)推理素$/);
    const cost=name==='mct2mdt'?specialPrice:fee?money(fee[1]):undefined;
    const amount=coin?money(coin[1]):undefined;
    if(cost!==undefined||amount!==undefined)assert.ok(Number.isFinite(cost??amount),line+' '+text);
    return {...b,hash,id:name??hash,kind:kind||undefined,cost,amount,keys:keys.get(name),adj:[],physical:line??0,line:label(line??0)};
});
export const at=new Map(tiles.map(t=>[t.hash,t]));
export const named=name=>at.get(nameMap.get(name));
export const byLine=new Map(tiles.filter(t=>t.line).map(t=>[t.line,t]));
for(const t of tiles){
    const path=t.hash?t.hash.split(',').map(Number):[];
    if(t.type===1)continue;
    for(let d=0;d<atlas.p;d++){
        const n=at.get(atlas.getNeighborAndDir(path,d,true)[0].join(','));
        if(n&&n.type!==1)t.adj.push(n);
    }
}
for(const t of tiles)for(const n of t.adj)assert.ok(n.adj.includes(t),'one-way edge '+t.hash);
for(const [id,conditions] of keys){
    assert.equal(named(id)?.type,2,id);
    for(const k of conditions)assert.equal(named(k)?.type,3,k);
}

// Reduced ordered binary decision diagram. Sorting input labels only changes
// representation size, never reachability. 0 is false and 1 true. An atom
// means that the individual challenge / fee can be met when reached.
const rank=new Map([-1,...new Set(tiles.map(t=>t.line))].map(n=>[n,n]));
export const yes=1,no=0;
const nodes=[{},{}],unique=new Map(),caches=[new Map(),new Map()];
export function stats(){return [nodes.length,...caches.map(c=>c.size),Math.round(process.memoryUsage().rss/1048576)];}
export function clearCache(){for(const c of caches)c.clear();}
function node(n,l,h){
    if(l===h)return l;
    if(!unique.has(n))unique.set(n,new Map());
    const table=unique.get(n),k=l*0x4000000+h;
    if(!table.has(k)){
        table.set(k,nodes.length);
        nodes.push({n,l,h,r:rank.get(n)});
    }
    return table.get(k);
}
export function atom(n){
    assert.ok(rank.has(n)&&n!==0,'unknown atom '+n);
    return node(n,0,1);
}
function apply(a,b,op){
    if(a===b)return a;
    if(a>b)return apply(b,a,op);
    if(!a)return op?b:0;
    if(a===1)return op?1:b;
    const c=caches[op],k=a*0x4000000+b;
    if(c.has(k))return c.get(k);
    const x=nodes[a],y=nodes[b],left=x.r<=y.r,right=y.r<=x.r;
    const f=node(left?x.n:y.n,apply(left?x.l:a,right?y.l:b,op),apply(left?x.h:a,right?y.h:b,op));
    c.set(k,f);
    return f;
}
export const and=(a,b)=>apply(a,b,0),or=(a,b)=>apply(a,b,1);
export const implies=(a,b)=>and(a,b)===a;
export const all=fs=>fs.reduce(and,yes),any=fs=>fs.reduce(or,no);
export function accepts(f,has){
    while(f>1){const {n,h,l}=nodes[f];f=has(n)?h:l;}
    return !!f;
}
export function restrict(f,values,memo=new Map()){
    if(f<2)return f;
    if(memo.has(f))return memo.get(f);
    const {n,h,l}=nodes[f],v=values.get(n);
    const sub=a=>restrict(a,values,memo);
    const result=v===undefined?node(n,sub(l),sub(h)):sub(v?h:l);
    memo.set(f,result);
    return result;
}
export function support(f){
    const todo=new Set([f]),inputs=new Set();
    for(const i of todo)if(i>1){
        const {n,l,h}=nodes[i];
        inputs.add(n);todo.add(l);todo.add(h);
    }
    return [...inputs].sort((a,b)=>rank.get(a)-rank.get(b));
}
// Minimum-cardinality assignment satisfying A and falsifying B. Explore the
// product directly, without building the complement or enumerating paths.
export function witness(a,b=0,memo=new Map()){
    if(a===0||b===1||a===b)return null;
    if(a===1)return [];
    const k=a*0x4000000+b;
    if(memo.has(k))return memo.get(k);
    const x=nodes[a],y=nodes[b],left=!b||x.r<=y.r,right=b&&y.r<=x.r;
    const l=witness(left?x.l:a,right?y.l:b,memo);
    const h=left?witness(x.h,right?y.h:b,memo):null;
    const result=h&&(!l||l.length>h.length+1)?[x.n,...h]:l;
    memo.set(k,result);
    return result;
}
export function must(f){
    return f?support(f).filter(n=>!accepts(f,m=>m!==n)):[];
}
// Existential projection of a monotone function. Keep all minimal paths on
// the requested inputs. Other capabilities are provisionally available.
export function project(f,keep){
    const memo=new Map([[0,[]],[1,[[]]]]);
    function visit(id){
        if(memo.has(id))return memo.get(id);
        const {n,l,h}=nodes[id];
        const a=visit(l),b=visit(h);
        const terms=keep.includes(n)?a.concat(b.filter(path=>!a.some(p=>p.every(x=>path.includes(x)))).map(p=>[n,...p])):b;
        memo.set(id,terms);
        return terms;
    }
    return visit(f);
}
export function show(f){
    if(f<2)return f?'✓':'×';
    const common=must(f),g=restrict(f,new Map(common.map(n=>[n,true])));
    return common.join(',')+(g===yes?'':' + ['+witness(g).join(',')+'] / '+support(g).length);
}
export function serialize(roots){
    const needed=new Set(roots),out={};
    for(const id of needed)if(id>1){
        const {n,l,h}=nodes[id];out[id]=[n,l,h];needed.add(l);needed.add(h);
    }
    return out;
}
export const special=t=>t.type===2&&!t.kind&&!t.cost&&!t.keys;
export const external=t=>t.type===4&&t.name?.startsWith('O')||special(t)&&
    (t.name==='preord'||t.name?.startsWith('JJZP-')||t.text.endsWith('#imm'));
export function solve(){
    const pending=new Set([at.get('')]),deps=new Map(tiles.map(t=>[t,[...t.adj]]));
    for(const t of tiles)for(const key of t.keys||[])deps.get(named(key)).push(t);
    for(const t of tiles)t.reach=no;
    for(const t of pending){
        pending.delete(t);
        if(special(t)&&!external(t))continue;
        const before=t.hash?any(t.adj.map(n=>n.reach)):yes;
        let f=before;
        if(t.kind||t.cost||special(t))f=and(f,atom(t.line));
        if(t.type===4&&t.name?.startsWith('O'))f=and(f,atom(-1));
        if(t.keys)f=and(f,all(t.keys.map(k=>named(k).reach)));
        if(f===t.reach)continue;
        t.reach=f;
        for(const n of deps.get(t))pending.add(n);
    }
    for(const t of tiles)t.before=restrict(t.reach,new Map([[t.line,true]]));
}
solve();
if(process.env.S9STATS)console.log('native',stats());
clearCache();

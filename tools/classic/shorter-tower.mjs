import {ASTParser} from '../../guided/engine/fs/astparser.js';
import assert from 'node:assert/strict';
import {towerOrderSheets} from './tower-order.mjs';
const parser=new ASTParser();

// The tower construction in classic-tower produces one derivation under
// ∀whole ∀fresh1 (choice → …). Work with the set, choice and tower fixed.
// A membership hypothesis lets every lemma use T without copying its
// separation expression. At the end d{@|} supplies the actual hypothesis.
const names={
    whole:'W',fresh1:'g',fresh10:'B',fresh11:'p',fresh12:'A',fresh13:'q',tower:'T',bound:'w0',candidate:'C',seed:'y0',
    nextPoint:'z',part:'F',residual:'z1',other:'D',goodSet:'j',checked:'h',
    unused:'j0',row:'k',missesBoth:'w1',avoid:'h0',candidatePoint:'z0',
    cut:'K',cut2:'K2'
};
function brief(s){
    return s.replace(/candidatePoint|whole|tower(?![a-zA-Z])|bound|candidate|seed|nextPoint|part|residual|other|goodSet|checked|unused|row|missesBoth|avoid|cut2?|fresh\d+/g,
        key=>names[key]??'u'+key.slice(5));
}

export function shortenTower(q,parts,verify){
    const {commands:c,results:r}=parts.at(-1);
    assert.equal(c.length,1276,'重新核对良序定理的引理边界');
    const choice=c[3].split(' ')[4], least=c[8].split(' ').at(-1);
    const tower='{bound@Pow(whole)|'+least+'}';
    const predicate='Vbound:((bound@tower)<>((bound@Pow(whole))&'+least+'))';
    const graph=c[1268].split(' ').at(-1).replaceAll(tower,'tower');
    const outer='(Vwhole:(Vfresh1:('+choice+'>';
    const body=i=>{
        assert(r[i].startsWith(outer)&&r[i].endsWith(')))'));
        return r[i].slice(outer.length,-3).replaceAll(tower,'tower');
    };
    const rest=parts.slice(0,-1);
    const results=new Map([['T',predicate],[3,choice]]);
    const projected=[];
    function lemma(name,title,why,premises,blocks,alias=false){
        const rows=[],links=new Map(),lifted=new Map();
        const add=(...args)=>rows.push(args.join(' '))-1;
        const aliasGraph=x=>alias?x.replaceAll(graph,'rr'):x;
        for(const id of premises)links.set(id,add('hyp',results.get(id)));
        const use=id=>{
            if(id===12&&!links.has(12))links.set(id,add('d','.&1',add('d','.&1',use(101))));
            assert(links.has(id),name+' 缺少前提 '+id);
            return links.get(id);
        };
        for(const [first,last] of blocks)for(let i=first;i<=last;i++){
            const [,op,...a]=aliasGraph(c[i].replaceAll(tower,'tower')).split(' ');
            assert(op.startsWith('vvc'));
            const rule=op.slice(3);
            if(a[0]==='whole'){
                // A prefixed axiom has explicit parameters for the outer context.
                assert.deepEqual(a.splice(0,3),['whole','fresh1',choice]);
                if(rule.endsWith(':vd{@|},<a4')&&a.at(-5)==='bound'){
                    // Lift the tower membership test through exactly the binders
                    // surrounding this use, then instantiate it at this set.
                    const scope=rule.slice(0,-':vd{@|},<a4'.length);
                    let d=use('T'),path='';
                    for(const [k,kind] of [...scope].entries()){
                        const key=[path,d,kind,a[k]].join(' ');
                        if(!lifted.has(key))lifted.set(key,add('d',path+(kind==='v'?'<a6':'<a1'),d,a[k]));
                        d=lifted.get(key);
                        path+=kind;
                    }
                    links.set(i,add('d',scope+'<a4',d,a.at(-3)));
                    continue;
                }
            }else{
                // The other steps cite one or two local rows. In particular the
                // third argument of <<a8 is an occurrence, never a row number.
                a[0]=use(+a[0]);
                if(a.length>=2&&/^\d+$/.test(a[1]))a[1]=use(+a[1]);
            }
            links.set(i,add('d',rule,...a));
        }
        const last=blocks.at(-1)[1];
        results.set(last,aliasGraph(body(last)));
        add('m',name);
        const part={title,why,commands:rows.map(brief)};
        rest.push(part);
        projected.push({part,links,alias});
    }
    lemma('towerClosed','证明最小塔自身封闭','假设 T 满足最小塔的成员判据。依次证明空集在 T 中，给成员添加选出的点仍在 T 中，任意子族的并也在 T 中。',['T'],[[4,101]]);
    lemma('towerStep','可比性在添点后保留','记 G 为 T 中与所有成员可比的集合组成的子族。给 G 的一个成员添加新点后，考察比它小或包含它的后继的集合。证明这个辅助族是塔，就能用 T 的最小性。',['T',3,101],[[104,424]]);
    lemma('towerChain','最小塔按包含关系成链','空集与所有成员可比。添点用上一条引理，再证明 G 对子族的并封闭，就能由最小性得到 T⊆G。',['T',101,424],[[102,103],[425,517]]);
    lemma('towerCover','塔中各集合的并覆盖 W','若塔的并还漏掉 W 中的点，就能在并集之外选一个新点。并集本身属于塔，添点后仍属于塔，这个新点便必须已经在并集中。',[3,101],[[518,587]]);
    lemma('towerRelation','把出现先后写成二元关系','从 W×W 筛出有序对。对任意两个点，若每个含第二个点的塔成员也含第一个点，就把这对点放进关系。',[],[[588,629]]);
    // For the next two proofs only the membership criterion of rr matters.
    results.set(629,results.get(629).replaceAll(graph,'rr'));
    const order=towerOrderSheets(...['T',101,517,587,629].map(key=>brief(results.get(key))));
    rest.push(...order);
    lemma('towerLeast','非空子集的第一个点','先把避开 s 的塔成员全部取并。再添一个点，这个点必在 s 中。将添点后的集合与每个遇到 s 的塔成员比较。',[3,101,517,629],[[1021,1265]],true);

    // Discharge the auxiliary relation first, then the tower. Keeping the
    // concrete separation terms out of the hypotheses below the witnesses
    // avoids capturing names in the two generalizations.
    const main=['hyp '+predicate,'hyp '+choice,'hyp '+results.get(629),
        'd towerClosed 0','d towerStep 0 1 3','d towerChain 0 3 4','d towerCover 1 3',
        'd towerOrder 0 3 5 6 2','d towerLeast 1 3 5 2',
        'd dWOrder','d <a4 9 whole','d <a4 10 rr','d .& 7 8','d <<.<>2 11 12',
        'd .Erp WellOrder(whole,r) r rr','d mp 14 13','m towerWitness'];
    rest.push({title:'用这个序作良序的见证',why:'现在只保留三个条件。T 按最小塔的成员条件给出，g 对非空子集作选择，rr 刻画点出现的先后。把前几张表录下的结论按依赖顺序接起来。',commands:main.map(brief)});
    rest.push({title:'代入实际的关系',why:'把关系的成员判据移到蕴含左边，对 rr 概括。再代入从 W×W 筛出的关系，towerRelation 正好给出所需的前件。',commands:[
        'hyp '+predicate,'hyp '+choice,'d <a6 0 rr','d <a6 1 rr','d v>towerWitness 2 3','d <a4 4 '+graph,'d towerRelation','d mp 5 6','m towerWell'
    ].map(brief)});
    rest.push({title:'代入最小塔，消去选择见证',why:'把 g 的选择条件移到蕴含左边，再把 T 的成员条件移到最外层，再代入最小塔的分离式。用选择公理得到的存在命题消去 g。',commands:[
        ...c.slice(0,2),'d vvv>>towerWell whole fresh1 tower','d vv<a4 2 '+tower,'d vvvd{@|} whole fresh1 bound bound Pow(whole) '+least,'d vvmp 3 4','d v.Emp 5 1','d v.Ee 6','d .Vcn 7 x'
    ].map(brief)});
    verify(q,rest,new Set(parts[0].tools.flat()),new Set(parts[0].requires));
    assert.equal(order.at(-1).results.at(-2),'Order(W,rr)');
    for(const {part,links,alias} of projected)for(const [id,line] of links){
        if(typeof id!=='number'||id<4)continue;
        const expected=brief(body(id).replaceAll(graph,alias?'rr':graph));
        assert.equal(part.results[line],parser.stringifyTight(parser.parse(expected)),`${part.title} 的第 ${line} 行与构造中的第 ${id} 行不符`);
    }
    return rest;
}

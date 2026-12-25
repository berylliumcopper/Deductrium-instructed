// Follow the argument across tables. The last table may just replay a
// recorded theorem, so locate the mathematical steps by their recordings.
const stops=new Map([
    [657,[
        ['towerClosed','从所有塔的交集出发。先检查这个交集本身是塔，往后才能在里面添点、取并。'],
        ['towerChain','想比较塔里的任意两个集合，可以固定其中一个，收集能同它比较的成员，再用最小性。'],
        ['towerCover'],
        ['towerRelation','怎样读出两个点出现的先后？如果每个含 b 的塔成员都含 a，就把 a 排在 b 前面，允许相等。'],
        ['towerNewPoint','两个点若总是同时出现，能不能在同一次添点时从都不在集合中变成同时出现？一次只添一个点。接下来把这个想法写成对塔的封闭性证明。'],
        ['towerEqual'],
        ['towerLeast'],
        ['towerWitness']
    ]],
    [770,[['book770L3'],['book770L22'],['book770L33'],['book770L38']]],
    [775,[['bookNatBase'],['book775L10'],['book775L37'],['book775L41'],['book775L43'],['book775L57']]],
    [777,[['bookNaturalCases'],['bookSevenOdd'],['bookNineBound'],['bookSevenFactor'],['bookInput777']]],
    [779,[['book779L2'],['bookNatProductBound'],['bookNatOne'],['bookNatCompare'],['bookNatAdjacent']]],
    [780,[
        ['bookNatFactorBase','直接对 m 归纳时，知道 m 有素因子，对 m+1 有什么帮助？改为假设区间内大于一的数都有素因子，才用得上新端点的真因子。'],
        ['bookNatPrimeSelf'],
        ['bookNatFactorSmaller'],
        ['bookNatFactorLift'],
        ['bookNatPrimeFactor'],
        ['bookNatNextPrimeFactor'],
        ['bookNatLargePrime']
    ]]
]);

export function classicStages(line,parts){
    return (stops.get(line)??[]).map(([name,why])=>{
        const index=parts.findIndex(part=>part.commands.at(-1)==='m '+name);
        if(index<0)throw Error('找不到攻略 '+line+' 的引理 '+name);
        const part=parts[index];
        return {index,title:part.title,why:why??part.why};
    });
}

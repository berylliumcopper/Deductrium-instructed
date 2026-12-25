// Extra *closed* calculations for the named exercises. The kernel still
// judges the type and every equality; no syntactic recursion test is used.
// what only asks for a single equality, with no prescribed result type.
const signatures={
    ftr:'nat->U', ftreq:'Px:nat,(ftr x)->U', Fin:'nat->U',
    code_nat:'nat->nat->U', Combin:'nat->nat->nat', factorial2:'nat->nat',
    fillList:'Pa:U,Px:a,Pn:nat,List a',
    firstList:'Pa:U,Pl:List a,Option a', lastList:'Pa:U,Pl:List a,Option a',
    lenList:'Pa:U,Pl:List a,nat', sumList:'(List nat)->nat',
    mapList:'Pa:U,Pb:U,Pf:a->b,List a->List b',
    count_0:'List nat->nat', del_0:'List nat->List nat',
    invList:'Pa:U,List a->List a', joinList:'Pa:U,List a->List a->List a'
};
export const definitionType=name=>signatures[name];
const samples=new Map(Object.entries(signatures).map(([name,type])=>[name,[name+' : '+type]]));
function example(name,input,result){
    samples.get(name).push(name+' '+input+' === '+result);
}

// Complement the original triangle 0 <= k <= n <= 8. Near the centre
// reduction grows rapidly, so use a few entries in larger rows rather
// than expanding all of them. An out-of-range column is zero.
for(const [n,k] of [[0,1],[1,2],[0,8],[2,3],[2,5],[4,5],[5,7],[8,9]])example('Combin',n+' '+k,0);
for(const [n,k,result] of [[9,1,9],[9,9,1],[12,0,1],[13,2,78]])example('Combin',n+' '+k,result);
const pascal=[
    'Combin 4 1 === add (Combin 3 0) (Combin 3 1)',
    'Combin 5 2 === add (Combin 4 1) (Combin 4 2)',
    'Combin 3 3 === add (Combin 2 2) (Combin 2 3)'
];

// The original double-factorial draws omit every multiple of three.
for(let n=0;n<=24;n+=3){
    let result=1;
    for(let i=n;i>1;i-=2)result*=i;
    example('factorial2',n,result);
}
for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
    if(i===j&&i<2||i===1&&j===0)continue;
    example('code_nat',i+' '+j,i===j?'True':'False');
}
for(const n of [6,12,16,19]){
    example('code_nat',n+' '+(n-1),'False');
    example('code_nat',(n-1)+' '+n,'False');
    if(n>=16)example('code_nat',n+' '+n,'True');
}
for(const n of [5,6,8,11]){
    example('Fin',n,'False'+'+True'.repeat(n));
}
for(const n of [5,7]){
    const args=Array.from({length:n},(_,i)=>'a'+i);
    example('ftr',n,'True'+'->True'.repeat(n));
    example('ftreq',n,'Lx:ftr '+n+','+args.map(x=>'P'+x+':True,').join('')+'eq (x '+args.join(' ')+') true');
}

// Keep the calculation problems finite. Longer inputs with distinct ends,
// repeated values and adjacent zeroes distinguish a recursive definition
// from a projection or a function that only looks at the first few cells.
const list=xs=>xs.reduceRight((tail,x)=>'(cons '+x+' '+tail+')','nil');
example('lenList','Bool (cons 1b (cons 0b nil))',2);
example('fillList','nat 7 5',list([7,7,7,7,7]));
example('joinList','nat '+list([3,0,5])+' '+list([2,1]),list([3,0,5,2,1]));
for(const xs of [[1,2,3,4],[0,0,2,0,3],[4,1,0,4,0,2],[0,7,0,2,0,0,0],[8,0,9,4,5,3,1,2]]){
    const input=list(xs);
    for(const [name,args,want] of [
        ['sumList','',xs.reduce((x,y)=>x+y,0)],
        ['lenList','nat ',xs.length],
        ['count_0','',xs.filter(x=>x===0).length],
        ['del_0','',list(xs.filter(x=>x!==0))],
        ['invList','nat ',list([...xs].reverse())],
        ['mapList','nat nat succ ',list(xs.map(x=>x+1))],
        ['firstList','nat ','some '+xs.at(-1)],
        ['lastList','nat ','some '+xs[0]]
    ])example(name,args+input,want);
}
example('sumList',list([6,0,6]),12);
example('count_0',list([0,0,0]),3);
example('del_0',list([0,0,0]),'nil');
example('joinList','nat '+list([4,0])+' '+list([5,4,9,0]),list([4,0,5,4,9,0]));
example('fillList','nat 0 1',list([0]));
example('fillList','Bool 1b 7',list(Array(7).fill('1b')));
example('mapList','nat nat (Lx:nat.3) '+list([0,4,1]),list([3,3,3]));
const pair=list([5,6]),one=list([0]),nested=list([pair,'nil',one]);
example('fillList','(List nat) '+pair+' 2',list([pair,pair]));
example('joinList','(List nat) '+list([pair])+' '+list(['nil',one]),nested);
example('mapList','(List nat) (List nat) (Lx:List nat.x) '+nested,nested);
example('firstList','(List nat) '+nested,'some '+one);
example('lastList','(List nat) '+nested,'some '+pair);
example('invList','(List nat) '+nested,list([one,'nil',pair]));
example('lenList','(List nat) '+nested,3);

export function definitionExamples(core,name){
    const rows=samples.get(name)??[];
    // Do not demand a new tool of a player who defined arithmetic by hand.
    if(name==='Combin'&&core.state.sysDefs?.add)return [...rows,...pascal];
    return rows;
}

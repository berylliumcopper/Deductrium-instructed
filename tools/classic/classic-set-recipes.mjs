import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {context,replay} from '../fixtures/fs-fixtures.mjs';

const parser=new ASTParser(), ast=new ASTMgr();
const parse=text=>parser.parse(text);
const tight=value=>parser.stringifyTight(value);


const manual={
  341:'a6 (Vx:#nf($1,y)) y',
  342:'a6 (Vx:x=z) y',
  344:'a6 (Vx:x@y) y',
  371:'>.<>rV $2 $0 $1',
  390:'.E|nf $0 $1 #nf($2,$0)',
  391:'.V&nf $0 $1 #nf($2,$0)',
  403:'v.Ecn<> x y f(x)=g(y) n;.<>rV 0;.Vcn<> x (En:f(x)=g(n)) m;.<>t 1 2',
  418:'.E| $0 $1 $2',
  420:'a7 #nf($1,$0);.Erp $0=#nf($1,$0) $0 #nf($1,$0);mp 1 0',
  431:'a4 $0 (V$1:$2) $0;a4 $1 $2 $1;.t 0 1',
  432:'>.Vs $0 $1 $2',
  433:'>.Es $0 $1 $2',
  435:'>.EV $0 $1 $2',
  472:'<a4 0 $y',
  504:'.apair',
  565:'.Pr2 x y;.=s 0',
};
function match(pattern,value,bindings,exact=false){
    if(exact&&ast.equal(pattern,value))return true;
    if(pattern.name==='#nf')return match(pattern.nodes[0],value.name==='#nf'?value.nodes[0]:value,bindings,exact);
    if(pattern.type==='replvar'&&pattern.name.startsWith('$')){
        if(!bindings.has(pattern.name))bindings.set(pattern.name,value);
        return ast.equal(bindings.get(pattern.name),value);
    }
    return pattern.type===value.type&&pattern.name===value.name&&
        (pattern.nodes?.length??0)===(value.nodes?.length??0)&&
        (!pattern.nodes||pattern.nodes.every((child,i)=>match(child,value.nodes[i],bindings,exact)));
}
export function classicSetRecipe(q,packs=[]){
    const n=q.sourceLine;
    if(!(n>=341&&n<=678||[1711,1719,1732].includes(n)))return null;
    const gui=context(q,packs),fs=gui.formalSystem;
    const a=parse(q.target), [hyps,target]=q.kind==='d'?[a.nodes[0].nodes,a.nodes[1].nodes[0]]:[[],a];
    if(manual[n]){
        try{
            const proof=manual[n].split(';').map(cmd=>{
                const [name,...args]=cmd.split(' ');
                const rule=gui.getDeduction(name);
                return [name,args.slice(0,rule.conditions.length).map(Number),args.slice(rule.conditions.length)];
            });
            replay(q,proof,packs);
            return proof;
        }catch(error){if(process.env.TRACE_SET)console.error(n,String(error).slice(-300));}
    }
    const source=context(q,packs).formalSystem;
    source.fastmetarules='cvuqe><:#zZQR';
    for(const exact of [true,false])for(const [name,rule] of Object.entries(source.deductions)){
        if(rule.conditions.length!==hyps.length)continue;
        const bindings=new Map();
        if(!rule.conditions.every((h,i)=>match(h,hyps[i],bindings,exact))||!match(rule.conclusion,target,bindings,exact))continue;
        const values=rule.replaceNames.map(k=>bindings.get(k));
        if(values.includes(undefined))continue;
        source.propositions=hyps.map(value=>({value}));
        let budget=1000;
        try{
            source.deduct({deductionIdx:name,conditionIdxs:hyps.map((_,i)=>i),replaceValues:values},step=>{
                if(--budget===0)throw Error('expansion limit');
                if(gui.getDeduction(step.deductionIdx))return null;
                if(!source.deductions[step.deductionIdx]?.steps?.length)throw Error('unavailable rule');
                return 'deep';
            });
            if(!ast.equal(source.propositions.at(-1).value,target))continue;
            const proof=source.propositions.slice(hyps.length).map(({from})=>
                [from.deductionIdx,from.conditionIdxs,from.replaceValues.map(v=>tight(v).replace(/##(?=[A-Za-z0-9])/g,'#'))]);
            replay(q,proof,packs);
            return proof;
        }catch(error){
            if(process.env.TRACE_SET)console.error(n,name,String(error).slice(-220));
        }
    }
    return null;
}



const emptySet=[
    'vva7 x y y',
    'vv<a1 0 ~(y@x)',
    'vv<.a31 1',
    '<a4 2 b',
    '.Erp (Vy:(~(y=y)>y@x)) x b',
    'mp 4 3',
    '.filter 5',
    'vv.<>1 x y y@x ~(y=y)',
    'vvc<.a32 7',
    'vv.cs 8',
    'vvmp 9 0',
    'vv.i x y ~(y@x)',
    'vv<.ni 0',
    'vv<a1 12 ~(y@x)',
    'vvc.<>FF 11 13',
    'vv.<> 10 14',
    'v.<>rV 15',
    '.<>rE! 16',
    '<<.<>1 17 6',
];
const sketches={
    371:['>.<>rV $2 $0 $1'],
    460:[...emptySet.map(command=>command.replace(/[xy]\b/g,name=>name==='x'?'y':'z')),'dE! y #w (Vz:~(z@y))','<<.<>1 19 18','.&1 20'],
    463:[
        'vvv>.&1 x y z z@x z@y',
        'vv.Erp x y (Vz:((z@x&z@y)>z@a)) a x',
        'vvmp 1 0',
        'vv.filter 2',
    ],
    445:[
        'vv.=< x y x y','vv<a1 0 x<y','vv>>.& x y x<y y<x','vvc.t 2 1',
    ],
    446:['.=< $x $y'],
    455:['>>.<t x y z'],
    479:[
        'vvvv.Vcn<> $4 $3 $2 $0 $x $1 $z',
        'vvv.<>rE 0',
        'vv.<>rV 1',
        'v.<>rE 2',
        '.<>rV 3',
        '<.<>1 4',
    ],
    494:emptySet,
    497:[
        'v.Enf& x y #nf($a,y) #nf($b,x)',
        '.<>rE 0',
        'v>.&s x #nf($a,y) (Ey:#nf($b,x))',
        'v>.&s x (Ey:#nf($b,x)) #nf($a,y)',
        'v.<> 2 3',
        '.<>rE 4',
        '.<>t 1 5',
        '.Enf& x (Ey:#nf($b,x)) #nf($a,y)',
        '.<>t 6 7',
        '>.&s (Ey:#nf($b,x)) (Ex:#nf($a,y))',
        '>.&s (Ex:#nf($a,y)) (Ey:#nf($b,x))',
        '.<> 9 10',
        '.<>t 8 11',
    ],
    530:[
        '>.{..}t a b c',
        '.{..}s a b',
        'a8 a c ({a,b}={b,a}) -1',
        '.cs 2',
        'mp 3 1',
        '.<> 0 4',
    ],
    532:[
        '.{..}1 {$a} {$a,$b}',
        '<<a8 0 1 1',
        'd{..} {$a} {$c} {$c,$d}',
        '<<.<>1 3 2',
        '.{.}=e $a $c',
        '.<>i {$a}={$c,$d}',
        '.<>r| 5 6',
        '<<.<>1 7 4',
        'd| $a=$c {$a}={$c,$d}',
        '<<.<>1 9 8',
        '>.{.=..} $a $c $d',
        '>.&1 $a=$c $a=$d',
        '.t 11 12',
        '.t 10 13',
        '<.mn 14',
        '<<a8 15 0 1',
        '.{..}s {$c} {$c,$d}',
        '.=t 16 17',
        '.=s 18',
        '.{..}t 19',
        '.=s 15',
        '<<a8 21 20 1',
        '.{..}s $d $a',
        '.=t 23 22',
        '.{..}t 24',
        '.=s 25',
        '.& 15 26',
    ],
    549:[
        'vdI $z $z #nf($x,$z) #nf($y,$z)',
        'vd{@|} $z $z #nf($x,$z) $z@#nf($y,$z)',
        'v.<>s 1',
        'v.<>t 0 2',
        '.ext $z (#nf($x,$z)I#nf($y,$z)) {$z@#nf($x,$z)|$z@#nf($y,$z)}',
        'mp 4 3',
    ],
    551:[
        'd\\ N t {0}',
        '.=s 0',
        'vd{@|} t t N ~(t@{0})',
        '<a4 2 0',
        '<<a8 1 3 0',
        '<.<>1 4',
        '>.&2 0@N ~(0@{0})',
        '.t 5 6',
        '<.a32 7',
        'd{.} 0 0',
        'a7 0',
        '<<.<>2 9 10',
        'mp 8 11',
    ],
    557:['.1@N','.2@N','.Xi 0 1'],
    572:[
        'apn1','.1@N','.Zr 0 0 1','.0+ 1','mp 3 1',
        'a8 (0+1) 1 (Z((0,0))=Z((0+1,0+1))) 0',
        'mp 5 4','mp 6 2',
    ],
    573:[
        'apn1','.1@N','.Zr 0 1 1',
        '.0+1',
        '<<a8 3 2 0',
        '.1+1',
        '<<a8 5 4 0',
        '.=s 6',
    ],
    598:[
        '.<=|>= $x $y','mp 2 0','mp 3 1',
        '.<>i $x<=$y','d>= $x $y','.<>s 6',
        '.<>r| 5 7','<<.<>1 8 4',
    ],
    663:unionSet(),
    666:[
        '.apow',
        'v.filter 0',
        'vdE! x y #w (Vz:(z@y<>z<x))',
        'v<<.<>1 2 1',
        'v.&1 3',
    ],
    1711:[
        'vva4 o n x (({}@x&Vy:(y@x>yU{y}@x))>n@x) o',
        'vv.cs 0',
        'v.Vnf> o n ({}@o&Vy:(y@o>yU{y}@o)) ((Vx:(({}@x&Vy:(y@x>yU{y}@x))>n@x))>n@o)',
        'v<<.<>1 2 1',
        '.ainf',
        '.Ecn 4 o',
        '.Emp 3 5',
        '.filter 6',
    ],
    505:[
        'vvvv>.=s x y z a a x',
        'vvvva8 x y z a x a x@z 0',
        'vvvv.t 0 1',
        'vvvv.cs 2',
        'vvvv>.&1 x y z a x@z y@z',
        'vvvv.t 4 3',
        'vvvv>.=s x y z a a y',
        'vvvva8 x y z a y a y@z 0',
        'vvvv.t 6 7',
        'vvvv.cs 8',
        'vvvv>.&2 x y z a x@z y@z',
        'vvvv.t 10 9',
        'vvvvc.|m 5 11',
        'vvv.Vnf> x y z a (x@z&y@z) ((a=x|a=y)>a@z)',
        'vvv<<.<>1 13 12',
        '.apair',
        'vv.Emp 14 15',
        'vv>.filter x y z a (a=x|a=y)',
        'vvmp 17 16',
    ],
};

function pairCoordinates(fs){
    const commands=[];
    const add=(rule,...args)=>(commands.push([rule,...args].join(' '))-1);
    const d='(x=(u,v))';
    const r='(u=m)', s='(v=n)', p='(x=(m,n))';
    const q=`(E!n:${p})`;
    const components=add('vvv.()=','x','m','n','u','v','m','n');
    const dHyp=add('vvv.i','x','m','n',d);
    const symmetry=add('vvvc.=s',dHyp);
    const forward=add('vvv<a1',components,d);
    const expanded=add('vvvc<<a8',symmetry,forward,1);

    const qGiven=add('vvvc.i','x','m','n',d,r);
    const rightGiven=add('vvv<a1',expanded,r);
    const equivPair=add('vvv.cs',rightGiven);
    const projection=add('vvv>.&2','x','m','n',r,s);
    const a=add('vvv<a1',projection,r);
    const b=add('vvv<a1',a,d);
    const sHyp=add('vvvcc.i','x','m','n',d,r,s);
    const rr=add('vvvcc<a1',qGiven,s);
    const conjunction=add('vvvccc.&',rr,sHyp);
    const simplified=add('vvvcc.<>',b,conjunction);
    const onlySecond=add('vvvcc.<>t',equivPair,simplified);
    const allSeconds=add('vv<:.Vnf>,<.<>1',onlySecond);
    const allUnderD=add('vvc<:.Vnf>,<.<>1',allSeconds);
    const witness=add('vv.Erp','x','m',`(Vn:(${p}<>(k=n)))`,'k','v');
    const witnessD=add('vv<a1',witness,d);
    const witnessDR=add('vvc<a1',witnessD,r);
    const ex=add('vvccmp',witnessDR,allUnderD);
    const def=add('vv.E!','x','m','n','k',p);
    const backward=add('vv<.<>2',def);
    const backD=add('vv<a1',backward,d);
    const backDR=add('vvc<a1',backD,r);
    const rToUnique=add('vvccmp',backDR,ex);

    const firstProjection=add('vvv<.<>1',components);
    const bothToFirst=add('vvv>.&1','x','m','n',r,s);
    const projectionChain=add('vvv.t',firstProjection,bothToFirst);
    const projectionFromD=add('vvv<a1',projectionChain,d);
    const corrected=add('vvvc<<a8',symmetry,projectionFromD,1);
    const projectionUnderD=add('vv<:.Vnf>,<.<>1',corrected);
    const eToR=add('vvc<:.V>nf,<.<>1',projectionUnderD);
    const uniqueness=add('vvdE!','x','m','n','k',p);
    const existsPart=add('vv<.<>1',uniqueness);
    const firstPart=add('vvc.&1',existsPart);
    const firstD=add('vv<a1',firstPart,d);
    const uniqueToR=add('vvc.t',firstD,eToR);
    const inner=add('vvc.<>',uniqueToR,rToUnique);
    const allFirst=add('v<:.Vnf>,<.<>1',inner);
    const firstWitness=add('v.Erp','x',`(Vm:(${q}<>(k=m)))`,'k','u');
    const eFirst=add('v.t',allFirst,firstWitness);
    const outerDef=add('v.E!','x','m','k',q);
    const outerBackward=add('v<.<>2',outerDef);
    add('v.t',eFirst,outerBackward);
    for(const [index,command] of commands.entries()){
        const [name,...args]=command.split(' ');
        const premise=fs.generateDeduction(name).conditions.length;
        commands[index]=['vv'+name,...args.slice(0,premise),...(premise?[]:['u','v']),...args.slice(premise)].join(' ');
    }
    const swapped=add('v.Vs',commands.length-1);
    const ordered=add('.Vs',swapped);
    const innerEx=add('vv<:.V>nf,<.<>1',ordered);
    const outerEx=add('v<:.V>nf,<.<>1',innerEx);
    const lifted=add('u<a6',outerEx,'b','a');
    const positions=new Map();
    const saved=fs.propositions;
    fs.propositions=[];
    let lines;
    try{
        fs.expandMacroWithDefaultValue('.X');
        lines=fs.propositions.map(({from})=>from);
    }finally{fs.propositions=saved;}
    const bindings={'$a':'a','$b':'b','$x':'x','#m#':'u','#n#':'v'};
    // The native product characterization derives existence of a pair
    // before it invokes the projection definition. Keep just that segment.
    for(let i=3;i<=32;i++){
        const step=lines[i];
        positions.set(i,commands.length);
        add('vvv'+step.deductionIdx,...step.conditionIdxs.map(ref=>positions.get(ref)),
            ...(step.conditionIdxs.length?[]:['a','b','x']),
            ...step.replaceValues.map(value=>tight(value).replace(/#[mn]#|\$[abx]/g,name=>bindings[name])));
    }
    const decomposition=add('vvvcee.=s',commands.length-1);
    add('vvv.t',decomposition,lifted);
    return commands;
}

function unionSet(){
    const bounded='(Vu:Vw:(w@u>(u@{x,y}>w@a)))';
    const rules=[
        'vv.aunion x y',
        'vvvv.Vcn<> x y x a y (Vz:(z@y>(y@x>z@a))) u',
        'vvv.<>rE 1',
        'vv.<>rV 2',
        'vv<<.<>1 3 0',
        'vvvvv.Vcn<> x y x a u z (z@u>(u@x>z@a)) w',
        'vvvv.<>rV 5',
        'vvv.<>rE 6',
        'vv.<>rV 7',
        'vv<<.<>1 8 4',
        'vv<a4 9 {x,y}',
    ];
    const branches=['x','y'].map((term,i)=>{
        const row=rules.length;
        rules.push(
            `vvvva4 x y a w u (Vw:(w@u>(u@{x,y}>w@a))) ${term}`,
            `vvvvc<a4 ${row} w`,
            `vvvvc.cs ${row+1}`,
            i===0?'vvvv.{..}1 x y a w x y':'vvvv.{..}2 x y a w y x',
            `vvvv<a1 ${row+3} ${bounded}`,
            `vvvvcmp ${row+2} ${row+4}`,
        );
        return row+5;
    });
    const row=rules.length;
    rules.push(
        `vvvvc.|m ${branches.join(' ')}`,
        `vvv.Vnf> x y a w ${bounded} ((w@x|w@y)>w@a)`,
        `vvv<<.<>1 ${row+1} ${row}`,
        `vv.Emp ${row+2} 10`,
        `vv.filter ${row+3}`,
        'vvdE! x y a #j (Vw:(w@a<>(w@x|w@y)))',
        `vv<<.<>1 ${row+5} ${row+4}`,
        `vv.&1 ${row+6}`,
        `vv.Ecn ${row+7} z`,
    );
    return rules;
}

export function classicSetSketch(q){
    const named=sketches[q.sourceLine]??(manual[q.sourceLine]&&![344,390,391].includes(q.sourceLine)?manual[q.sourceLine].split(';'):null);
    if(!named&&![519,559,576,578,581,594,596,646,674].includes(q.sourceLine))return null;
    const packs=q.sourceLine<399?['.prop']:['.prop','.1st'];
    if(q.sourceLine===519)packs.push('dsub','d{@|}');
    if(q.sourceLine===646)packs.push('aReg','d<=','peano','add-mul','dSd0');
    const fs=context(q,packs).formalSystem;
    fs.fastmetarules='cvuqe><:#zZQR';
    const goal=parse(q.target);
    if(q.kind==='d')for(const h of goal.nodes[0].nodes)fs.addHypothese(h);
    try{
        const commands=named??(q.sourceLine===559?pairCoordinates(fs):
            q.sourceLine===576?integerRepresentativeAddition():
            q.sourceLine===578?integerAdditionCommands(fs):
            q.sourceLine===581?integerOrderCommands(fs):
            q.sourceLine===646?naturalMembershipOrderCommands(fs):
            q.sourceLine===594||q.sourceLine===596?integerNormalFormCommands(fs,q.sourceLine===594):setIdentityCommands(fs,goal));
        const steps=commands.map(command=>{
            const [name,...args]=command.split(' ');
            const rule=fs.generateDeduction(name);
            const refs=args.slice(0,rule.conditions.length).map(Number);
            const values=args.slice(rule.conditions.length);
            try{fs.deduct({deductionIdx:name,conditionIdxs:refs,replaceValues:values.map(parse)});}
            catch(error){throw Error(command+' '+error);}
            return [name,refs,values];
        });
        if(!ast.equal(fs.propositions.at(-1)?.value,q.kind==='d'?goal.nodes[1].nodes[0]:goal))throw Error(tight(fs.propositions.at(-1).value));
        return {steps,packs};
    }catch(error){
        if(process.env.TRACE_SET)console.error(q.sourceLine,String(error));
        return null;
    }
}

function naturalMembershipOrderCommands(fs){
    const saved=fs.propositions;
    fs.propositions=[];
    const commands=[];
    try{
        fs.addHypothese(parse('i@N'));
        fs.addHypothese(parse('j@N'));
        function add(name,...args){
            const arity=fs.generateDeduction(name).conditions.length;
            try{return fs.deduct({deductionIdx:name,conditionIdxs:args.slice(0,arity),replaceValues:args.slice(arity).map(v=>parse(String(v)))});}
            catch(error){throw Error([name,...args].join(' ')+' '+error);}
        }
        const order='(i<=j)', neq='~(i=j)', member='(i@j)', lhs=`(${order}&${neq})`;
        const x='i',y='j', d='k',p='p';
        const difference=`(${d}@N&(${x}+${d})=${y})`;
        const nat=add('d<=');
        const def=add('<a4',add('<a4',nat,x),y);
        const specialized=add('mp',add('mp',def,0),1);
        const hasDifference=add('c.Ecn',add('<.<>1',specialized),d);
        const input=add('>.&1',order,neq);
        const existsDifference=add('.t',input,hasDifference);
        const neqFromInput=add('>.&2',order,neq);

        const sumFromD=add('v>.&2',d,`${d}@N`,`((i+${d})=j)`);
        const z=add('va8',d,d,'0',`((i+${d})=j)`,1);
        const reorder=add('v.cs',z);
        const ifZero=add('v.t',sumFromD,reorder);
        const addZero=add('mp',add('d+1',x),0);
        const eqI=add('<<a8',addZero,ifZero,1);
        const noDifZero=add('vc<.a30',eqI);
        const premiseNoEq=add('<a6',neqFromInput,d);
        const takeNoEq=add('vc<a1',premiseNoEq,difference);
        const kNotZero=add('vccmp',add('v<a1',noDifZero,lhs),takeNoEq);
        const kn=add('v>.&1',d,`${d}@N`,`((i+${d})=j)`);
        const predRule=add('.Vcn',add('.pred'),d);
        const predRenamed=add('vcc.Ecn',predRule,p);
        const knConditional=add('v<a1',kn,lhs);
        const shaped=add('v<a1',predRenamed,lhs);
        const shapeIn=add('vc<a1',shaped,difference);
        const hasPred=add('vccmp',add('vccmp',shapeIn,knConditional),kNotZero);

        const substitute=add('vva8',d,p,d,'S(p)',`((i+${d})=j)`,1);
        const subOrder=add('vv.cs',substitute);
        const either=add('vv>.&1',d,p,`${d}=S(p)`,'p@N');
        const closure=add('vv>.&2',d,p,`${d}=S(p)`,'p@N');
        const givenX=add('<a6',add('<a6',0,p),d);
        const theorem=add('vv.N@+',d,p,x,p);
        const induction=add('vvmp',theorem,givenX);
        const inShift=add('vv.t',closure,induction);
        const givenShift=add('vva1',d,p,`(i@(i+S(p)))`,`((i+${d})=j)`);
        const inShiftCtx=add('vv.t',inShift,givenShift);
        const newEq=add('vvc.t',add('vv<a1',either,`((i+${d})=j)`),subOrder);
        const inJ=add('vvcc<<a8',newEq,add('vv.cs',inShiftCtx),1);
        const escape=add('vc<:.V>nf,<.<>1',add('v<:.Vnf>,<.<>1',inJ));
        const conditional=add('v.t',sumFromD,escape);
        const condLift=add('v<a1',conditional,lhs);
        const actual=add('vccmp',condLift,hasPred);
        const pullInput=add('<:.Vnf>,<.<>1',actual);
        const forgetDifference=add('c<:.V>nf,<.<>1',pullInput);
        const forward=add('cmp',forgetDifference,existsDifference);

        const singletonMember=add('<<.<>2',add('d{.}',x,x),add('a7',x));
        const nonempty=add('.=n{}',singletonMember);
        const regular=add('vc.Ecn',add('.areg'),'b');
        const smaller=add('mp',add('<a4',regular,'{i}'),nonempty);
        const bFrom=add('v>.&1','b','b@{i}','(bI{i})={}');
        const bSlice=add('v>.&2','b','b@{i}','(bI{i})={}');
        const bEq=add('v.t',bFrom,add('v<.<>1',add('vd{.}','b','b',x)));
        const intoI=add('va8','b','b',x,'(bI{i})={}',1);
        const erase=add('vcmp',add('v.t',bEq,intoI),bSlice);
        const unique=add('.Ee',add('.Emp',erase,smaller));
        const intersection=add('dI',x,x,'{i}');
        const establish=add('c.&',add('.i','i@i'),add('<a1',singletonMember,'i@i'));
        const ints=add('c<<.<>2',add('<a1',intersection,'i@i'),establish);
        const emptyMem=add('c<<a8',add('<a1',unique,'i@i'),ints,1);
        const contradiction=add('<a4',add('d{}'),x);
        const outside=add('mp',add('<.a30',emptyMem),contradiction);
        const ifEqual=add('a8',y,x,member,1);
        const inv=add('.t',add('>.=s',x,y),ifEqual);
        const ifMember=add('.cs',inv);
        const membershipNoEq=add('mp',add('.cs',add('c<.a30',ifMember)),outside);
        const upper=add('mp',add('.N@<=',y,x),1);
        const backward=add('c.&',upper,membershipNoEq);
        add('.<>',forward,backward);
        fs.addMacro('guideNaturalMembershipOrder','攻略*');
        fs.propositions=[];
        fs.expandMacroWithDefaultValue('>>guideNaturalMembershipOrder');
        function localize(value){
            const name=value.type==='replvar'&&['i','j'].includes(value.name)?'#'+value.name:value.name;
            return {...value,name,...(value.nodes?{nodes:value.nodes.map(localize)}:{})};
        }
        for(const {from} of fs.propositions)commands.push(['vv'+from.deductionIdx,...from.conditionIdxs.map(i=>i+2),
            ...(from.conditionIdxs.length?[]:['#i','#j']),...from.replaceValues.map(v=>tight(localize(v)))].join(' '));
    }finally{fs.propositions=saved;}
    const end=commands.length+1;
    commands.push(`<a4 ${end} $x`,`<a4 ${end+1} $y`,`mp ${end+2} 0`,`mp ${end+3} 1`);
    return commands;
}

function integerOrderCommands(fs){
    const saved=fs.propositions;
    fs.propositions=[];
    let native;
    const commands=[];
    const x='Pr1(x)', y='Pr2(x)', a='Pr1(y)', b='Pr2(y)';
    try{
        for(const h of ['x@(NXN)','y@(NXN)','Z(x)<=Z(y)','Z(y)<=Z(x)'])fs.addHypothese(parse(h));
        function add(name,...args){
            const arity=fs.generateDeduction(name).conditions.length;
            try{return fs.deduct({deductionIdx:name,conditionIdxs:args.slice(0,arity),replaceValues:args.slice(arity).map(v=>parse(String(v)))});}
            catch(error){throw Error([name,...args].join(' ')+' '+error);}
        }
        function coordinates(pair,member){
            const found=add('<<.<>1',add('.X',pair,'N','N'),member);
            const asPair=add('.&1',found);
            const natural=add('.&2',found);
            return [asPair,add('.&1',natural),add('.&2',natural)];
        }
        const [left,nx,ny]=coordinates('x',0), [right,na,nb]=coordinates('y',1);
        const leftOrder=add('<<.<>1',add('mp',add('mp',add('dZ<=','x','y'),0),1),2);
        const rightOrder=add('<<.<>1',add('mp',add('mp',add('dZ<=','y','x'),1),0),3);
        const commuteLeft=add('<<.+s',na,ny),commuteRight=add('<<.+s',nb,nx);
        const rotated=add('<<a8',commuteRight,add('<<a8',commuteLeft,rightOrder,1),1);
        const ln=add('<<.+@N',nx,nb), rn=add('<<.+@N',ny,na);
        const same=add('mp',add('mp',add('mp',add('mp',add('.<=s',`(${x}+${b})`,`(${y}+${a})`),ln),rn),leftOrder),rotated);
        const lshift=add('.Zr',nx,ny,nb);
        const rshift=add('.Zr',na,nb,ny);
        const alignedLeft=add('<<a8',add('<<.+s',ny,na),add('<<a8',same,lshift,-1),-1);
        const alignedRight=add('<<a8',add('<<.+s',nb,ny),rshift,-1);
        const samePair=add('.=t',alignedLeft,add('.=s',alignedRight));
        add('<<a8',add('.=s',right),add('<<a8',add('.=s',left),samePair,1),1);
        fs.addMacro('guideIntegerOrder','攻略*');
        fs.propositions=[];
        fs.expandMacroWithDefaultValue('>>>>guideIntegerOrder');
        for(const {from} of fs.propositions)commands.push(['vv'+from.deductionIdx,...from.conditionIdxs,
            ...(from.conditionIdxs.length?[]:['x','y']),...from.replaceValues.map(tight)].join(' '));
        fs.propositions=[];
        fs.expandMacroWithDefaultValue('.Z+s');
        native=fs.propositions.map(({from})=>from);
    }finally{fs.propositions=saved;}
    const mapped=new Map([[18,commands.length-1],[0,commands.length]]);
    commands.push('dZ');
    for(let i=19;i<native.length;i++){
        const step=native[i];
        mapped.set(i,commands.length);
        commands.push([step.deductionIdx,...step.conditionIdxs.map(n=>mapped.get(n)),
            ...step.replaceValues.map(value=>tight(value).replace(/##/g,'#'))].join(' '));
    }
    const final=commands.length-1;
    commands.push(`.&m2 ${final}`,`.&m2 ${final+1}`,`.&m2 ${final+2}`);
    return commands;
}

function classMembership(add,sep,right,pair,nat,projections){
    const specialize=add('<a4',sep,pair);
    const definition=add('mp',specialize,nat);
    const reverse=add('.=s',definition);
    const filter=add('vd{@|}','#t','#t','(NXN)',`((Pr1(${pair})+Pr2(#t))=(Pr2(${pair})+Pr1(#t)))`);
    const withWitness=add('<a4',filter,right);
    let formula=add('<<a8',reverse,withWitness,1);
    for(const projection of projections)formula=add('<<a8',projection,formula,1);
    return formula;
}

function integerRepresentativeAddition(){
    const commands=[];
    const add=(rule,...args)=>(commands.push([rule,...args].join(' '))+9);
    const names=['x1a','x2a','x1b','x2b','y1a','y2a','y1b','y2b'];
    const natural=new Map(names.map((name,i)=>[name,i]));
    const sep=add(':#:vc.{@|}cn,vc.=t',add('dfZ'),'#t');
    const nat=name=>natural.get(name);
    function sum(a,b){
        const term=`(${a}+${b})`;
        if(!natural.has(term))natural.set(term,add('<<.+@N',nat(a),nat(b)));
        return term;
    }
    function pairInfo(a,b){
        return {
            term:`(${a},${b})`, membership:add('.Xi',nat(a),nat(b)),
            projections:[add('.=s',add('.Pr1',a,b)),add('.=s',add('.Pr2',b,a))],
        };
    }
    function cross(a,b,c,d,classEquality){
        const left=pairInfo(a,b),right=pairInfo(c,d);
        const self=classMembership(add,sep,right.term,right.term,right.membership,[...right.projections,...right.projections]);
        const selfArithmetic=add('<<.+s',nat(c),nat(d));
        const selfIn=add('<<.<>2',self,add('.&',right.membership,selfArithmetic));
        const crossMember=add('<<a8',add('.=s',classEquality),selfIn,1);
        const compare=classMembership(add,sep,right.term,left.term,left.membership,[...left.projections,...right.projections]);
        return add('.&2',add('<<.<>1',compare,crossMember));
    }
    function permute(a,b,c,d){
        const ab=sum(a,b), cd=sum(c,d), ac=sum(a,c), bd=sum(b,d);
        const expand=add('<<<.+a',nat(ab),nat(c),nat(d));
        const rearrange=add('<<<.+a',nat(a),nat(b),nat(c));
        const move=add('<<a8',rearrange,expand,-1);
        const commute=add('<<.+s',nat(b),nat(c));
        const swap=add('<<a8',commute,move,-1);
        const rejoin=add('.=s',add('<<<.+a',nat(a),nat(c),nat(b)));
        const nested=add('<<a8',rejoin,swap,-1);
        const target=add('<<<.+a',nat(ac),nat(b),nat(d));
        return add('.=t',add('.=s',nested),target);
    }
    const one=cross(...names.slice(0,4),8);
    const two=cross(...names.slice(4),9);
    const left=permute('x1a','y1a','x2b','y2b');
    const right=permute('x2a','y2a','x1b','y1b');
    const crossSum=add('.=t',add('.=t',left,add('.=r+',one,two)),add('.=s',right));
    const [a,b,c,d]=names.slice(0,4).map((x,i)=>sum(x,names[i+4]));
    const shiftLeft=add('.Zr',nat(a),nat(b),nat(d));
    const shiftRight=add('.Zr',nat(c),nat(d),nat(b));
    const rewriteFirst=add('<<a8',crossSum,shiftLeft,-1);
    const commuteFirst=add('<<.+s',nat(b),nat(c));
    const reordered=add('<<a8',commuteFirst,rewriteFirst,-1);
    const commuteSecond=add('<<.+s',nat(d),nat(b));
    const shifted=add('<<a8',commuteSecond,shiftRight,-1);
    add('.=t',reordered,add('.=s',shifted));
    return commands;
}

function integerNormalFormCommands(fs,positive){
    const commands=[];
    const saved=fs.propositions;
    fs.propositions=[];
    try{
        for(const variable of ['i','j','k'])fs.addHypothese(parse(`${variable}@N`));
        for(const source of integerNormalForm(positive)){
            const [name,...args]=source.replaceAll('$x','i').replaceAll('$y','j').replaceAll('$z','k').split(' ');
            const arity=fs.generateDeduction(name).conditions.length;
            try{
                fs.deduct({deductionIdx:name,conditionIdxs:args.slice(0,arity).map(Number),replaceValues:args.slice(arity).map(parse)});
            }catch(error){throw Error(source+' '+error);}
        }
        fs.addMacro('guideIntegerNormalForm','攻略*');
        fs.propositions=[];
        fs.expandMacroWithDefaultValue('>>>guideIntegerNormalForm');
        function localize(value){
            const name=value.type==='replvar'&&['i','j','k'].includes(value.name)?'#'+value.name:value.name;
            return {...value,name,...(value.nodes?{nodes:value.nodes.map(localize)}:{})};
        }
        for(const {from} of fs.propositions){
            commands.push(['vvv'+from.deductionIdx,...from.conditionIdxs.map(i=>i+3),
                ...(from.conditionIdxs.length?[]:['#i','#j','#k']),...from.replaceValues.map(v=>tight(localize(v)))].join(' '));
        }
    }finally{fs.propositions=saved;}
    const end=commands.length+2;
    commands.push(`<a4 ${end} $x`,`<a4 ${end+1} $y`,`<a4 ${end+2} $z`,
        `mp ${end+3} 0`,`mp ${end+4} 1`,`mp ${end+5} 2`);
    return commands;
}

function integerNormalForm(positive){
    const commands=[];
    const add=(rule,...args)=>(commands.push([rule,...args].join(' '))+2);
    const nat0=add('apn1');
    const x='$x', y='$y', z='$z';
    const a=positive?z:'0', b=positive?'0':z;
    const left=`(${x},${y})`, right=`(${a},${b})`;
    const at=positive?0:1;
    const atValue=positive?x:y;
    const rightNat=add('.Xi',positive?2:nat0,positive?nat0:2);
    const sep=add(':#:vc.{@|}cn,vc.=t',add('dfZ'),'#t');
    const aProjection=add('.Pr1',a,b);
    const bProjection=add('.Pr2',b,a);
    const projectA=add('.=s',aProjection), projectB=add('.=s',bProjection);
    const self=classMembership(add,sep,right,right,rightNat,[projectA,projectB,projectA,projectB]);
    const comm=add('.+s',a,b);
    const selfSum=add('mp',add('mp',comm,positive?2:nat0),positive?nat0:2);
    const inserted=add('.&',rightNat,selfSum);
    const selfIn=add('<<.<>2',self,inserted);
    const leftNat=add('.Xi',0,1);
    const xProject=add('.=s',add('.Pr1',x,y)), yProject=add('.=s',add('.Pr2',y,x));
    const relation=classMembership(add,sep,right,left,leftNat,[xProject,yProject,projectA,projectB]);
    const change=add('a8',`Z(${right})`,`Z(${left})`,`(${right}@Z(${right}))`,1);
    const transfer=add('mp',add('.cs',change),selfIn);
    const opposite=add('>.=s',`Z(${left})`,`Z(${right})`);
    const member=add('.t',opposite,transfer);
    const membership=add('<.<>1',relation);
    const arithmetic=add('.t',member,membership);
    let conclusion=add('c.&2',arithmetic);
    const noZero=add('mp',add('d+1',atValue),at);
    conclusion=add('<<a8',noZero,conclusion,-1);
    if(!positive)conclusion=add('c.=s',conclusion);

    const addend=positive?y:x;
    const shift=add('.Zr',positive?2:nat0,positive?nat0:2,positive?1:0);
    const zeroSum=add('mp',add('.0+',addend),positive?1:0);
    const normalized=add('<<a8',zeroSum,shift,-1);
    const swap=add('mp',add('mp',add('.+s',z,addend),2),positive?1:0);
    const reordered=add('<<a8',swap,normalized,-1);
    const substitute=add('a8',`(${addend}+${z})`,atValue,
        `(Z(${right})=Z((${positive?`(${y}+${z}),${y}`:`${x},(${x}+${z})`})))`,-1);
    const proofAtSym=add('mp',add('.cs',substitute),reordered);
    const premiseSym=add('>.=s',atValue,`(${addend}+${z})`);
    const backward=add('c.=s',add('.t',premiseSym,proofAtSym));
    add('.<>',conclusion,backward);
    return commands;
}

function integerAdditionCommands(fs){
    const saved=fs.propositions;
    fs.propositions=[];
    let native;
    try{
        fs.expandMacroWithDefaultValue('.Z+s');
        native=fs.propositions.map(({from})=>from);
    }finally{fs.propositions=saved;}
    const commands=[];
    const mapped=new Map();
    function record(index){
        const step=native[index];
        mapped.set(index,commands.length);
        commands.push([step.deductionIdx,...step.conditionIdxs.map(i=>mapped.get(i)),
            ...step.replaceValues.map(value=>tight(value).replace(/##/g,'#'))].join(' '));
    }
    // The commutativity proof already obtains four natural-number coordinates
    // and passes from representatives to arbitrary integers. Use closure on
    // the coordinates as the intermediate conclusion instead.
    for(const i of [0,1,4,5,6,7,8,9,10,11,12,13])record(i);
    const row=commands.length;
    commands.push(
        `vvcc<<.+@N ${mapped.get(10)} ${mapped.get(11)}`,
        `vvcc<<.+@N ${mapped.get(12)} ${mapped.get(13)}`,
        `vvcc.@Z ${row} ${row+1}`,
        `vvcc.=s ${mapped.get(1)}`,
        `vvcc<<a8 ${row+3} ${row+2} 0`,
    );
    mapped.set(18,commands.length-1);
    for(let i=19;i<native.length;i++)record(i);
    return commands.map(command=>command.replaceAll('$x','$1').replaceAll('$y','$2'));
}

function setIdentityCommands(fs,goal){
    const commands=[];
    function add(command){
        commands.push(command);
        return commands.length-1;
    }
    function unfold(tree){
        const term=tight(tree);
        if(!['U','I','\\'].includes(tree.name))return add(`v.<>i #w #w@${term}`);
        const [left,right]=tree.nodes;
        const a=tight(left),b=tight(right);
        const l=unfold(left);
        let r=unfold(right), top;
        if(tree.name==='\\'){
            const def=add(`vd\\ #w ${a} #w ${b}`);
            const eq=add(`v.=s ${def}`);
            const sep=add(`vd{@|} #w #w ${a} ~(#w@${b})`);
            top=add(`v<<a8 ${eq} ${sep} 0`);
            r=add(`v.<>rn ${r}`);
        }else{
            top=add(`vd${tree.name} #w #w ${a} ${b}`);
        }
        const op=tree.name==='U'?'|':'&';
        const combined=add(`v.<>r${op} ${l} ${r}`);
        return add(`v.<>t ${top} ${combined}`);
    }
    function propositional(tree){
        if(tree.name==='\\')return `(${propositional(tree.nodes[0])}&~${propositional(tree.nodes[1])})`;
        if(tree.name==='I'||tree.name==='U')return `(${propositional(tree.nodes[0])}${tree.name==='I'?'&':'|'}${propositional(tree.nodes[1])})`;
        return tight(tree);
    }
    const [a,b]=goal.nodes;
    const left=unfold(a),right=unfold(b);
    const saved=fs.propositions;
    fs.propositions=[];
    try{
        fs.metaCompleteTheorem(parse(`${propositional(a)}<>${propositional(b)}`),'guideSetTautology','攻略*');
        const r=fs.deductions.guideSetTautology;
        fs.propositions=[];
        fs.deduct({deductionIdx:'guideSetTautology',conditionIdxs:[],replaceValues:r.replaceNames.map(n=>parse(`#w@${n}`))},'inline');
        const offset=commands.length;
        for(const {from} of fs.propositions){
            add(['v'+from.deductionIdx,...from.conditionIdxs.map(i=>i+offset),
                ...(from.conditionIdxs.length?[]:['#w']),...from.replaceValues.map(tight)].join(' '));
        }
    }finally{fs.propositions=saved;}
    const chain=add(`v.<>t ${left} ${commands.length-1}`);
    const reverse=add(`v.<>s ${right}`);
    const equivalent=add(`v.<>t ${chain} ${reverse}`);
    const ext=add(`.ext #w ${tight(a)} ${tight(b)}`);
    add(`mp ${ext} ${equivalent}`);
    return commands;
}

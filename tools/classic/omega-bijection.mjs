// 649. The concrete graph is needed only to derive the pointwise
// criterion and to instantiate it at the end. Both directions use r.
const bigger='omegaU{omega}';
const rule='Va:Vb:(a@omega>b@omegaU{omega}>(Rel(a,r,b)<>a=0&b=omega|b@omega&a=S(b)))';
const test='Pr1(k)=0&Pr2(k)=omega|Pr2(k)@omega&Pr1(k)=S(Pr2(k))';
const graph=`{k@omegaX(omegaU{omega})|(${test})}`;
const image=y=>`${y}@${bigger}&Rel(x,r,${y})`;
const preimage=x=>`${x}@omega&Rel(${x},r,y)`;

function sheet(name,title,why,program,notes=[]){
    const commands=program.trim().split(/\s*;\s*|\n\s*/).map(row=>row.startsWith('hyp ')?row:'d '+row);
    if(name)commands.push('m '+name);
    const groups=notes.map(([start,title,why])=>({start,title,why}));
    return {title,why,commands,...(groups.length?{groups}:{})};
}

function graphLaw(){
    return [
        sheet('relationPair','用有序对检验关系',
            '展开 Rel(a,r,b)，要在 r 里找到等于 (a,b) 的成员 f。把 f 换成 (a,b) 就得到 (a,b)∈r。反过来，若这对已经在 r 中，就用它自己作 f。',
            `dRel; .Ve 0; .Ve 1; .Ve 2
            v.i f f@r&f=(a,b); vc.&2 4; vc.&1 4; vc<<a8 5 6 1
            .V>nf f (f@r&f=(a,b)) (a,b)@r; <<.<>1 8 7
            .i (a,b)@r; a7 (a,b); <a1 11 (a,b)@r; c.& 10 12
            .Erp (f@r&f=(a,b)) f (a,b); .t 13 14; .<> 9 15; .<>t 3 16`),
        sheet('shiftGraph','只在直积中留下零和后继的配对',
            '令 Y=ω∪{ω}。从 ω×Y 里挑出 (0,ω) 和每个 b∈ω 对应的 (S(b),b)。后面的证明只需知道，给定 a∈ω、b∈Y，什么时候 Rel(a,r,b) 成立。',
            `hyp a@omega; hyp b@${bigger}; vd{@|} k k omegaX(omegaU{omega}) ${test}
            <a4 2 (a,b); .Pr1 a b; .=s 4; <<a8 5 3 0; .Pr2 b a; .=s 7; <<a8 8 6 0
            .Xi 0 1; <.<>1 9; c.&2 11; .i a=0&b=omega|b@omega&a=S(b)
            <a1 10 a=0&b=omega|b@omega&a=S(b); c.& 14 13; <.<>2 9; .t 15 16; .<> 12 17
            vrelationPair r; <a4 19 ${graph}; .<>t 20 18`,[
                [0,'把两个投影换回坐标','在分离式中代入 k=(a,b)，再用两条投影等式。p9 的右边还保留了 (a,b)∈ω×Y。'],
                [10,'为什么只需检查配对条件','由两个假设知 (a,b) 已在直积里。正向只取分离条件的右项，反向把直积成员关系补回去。最后用 relationPair 把图的成员条件写成 Rel。']
            ]),
        sheet('omegaOutside','新增的 ω 与原来的自然数不同',
            '反向找原像时，必须排除 ω 既来自 {ω} 又来自 ω。对 {ω} 用正则公理，其中与它不相交的那个成员只能是 ω。',
            `d{.} omega omega; a7 omega; <<.<>2 0 1; d{}; <a4 3 omega
            a8 {omega} {} omega@{omega} 0; .cs 5; mp 6 2; <<.a30 7 4
            .areg; <a4 9 {omega}; mp 10 8; .Ecn 11 u
            v.i u u@{omega}&uI{omega}={}; vc.&1 13; vd{.} u u omega; v<.<>1 15; v.t 14 16
            vc.&2 13; vc<<a8 17 18 1; .Emp 19 12; .Ee 20
            dI omega omega {omega}; .i omega@omega; <a1 2 omega@omega; c.& 23 24
            <.<>2 22; .t 25 26; <<a8 21 27 1; <<.a30 28 4`,[
                [0,'给正则公理一个非空集合','由 ω∈{ω} 排除 {ω}=∅。对 {ω} 用正则公理，把所得成员称为 u。'],
                [13,'若 ω∈ω，交集里就有 ω','由 u∈{ω} 得 u=ω，所以 ω∩{ω}=∅。假如 ω∈ω，便有 ω∈ω∩{ω}，这与空集没有成员矛盾。']
            ])
    ];
}

function existence(){
    return [
        sheet('shiftImage','每个自然数都有像',
            '给定 x∈ω。若 x=0 就取 ω。若 x≠0，用自然数前驱定理找到 x=S(z)，取 z 作像。',
            `hyp ${rule}; hyp x@omega; <a4 0 x; <a4 2 omega; mp 3 1
            d{.} omega omega; a7 omega; <<.<>2 5 6; .|2 7 omega@omega; dU omega omega {omega}
            <<.<>2 9 8; mp 4 10; .i x=0; <a1 6 x=0; c.& 12 13; c.|1 14 omega@omega&x=S(omega)
            <.<>2 11; .t 15 16; <a1 10 x=0; c.& 18 17; .Erp (${image('y')}) y omega; .t 19 20
            .pred; <a4 22 x; dN; .=s 24; <<a8 25 1 1; mp 23 26
            v.i z x=S(z)&z@N; vc.&2 28; <a6 24 z; v<a1 30 x=S(z)&z@N; vc<<a8 31 29 1
            vc.|1 32 z@{omega}; vdU z z omega {omega}; v<.<>2 34; v.t 33 35
            vc.&1 28; vc.& 32 37; vc.|2 38 x=0&z=omega
            <a6 2 z; v<a4 40 z; <a6 1 z; vmp 41 42; v<a1 43 x=S(z)&z@N
            vcmp 44 36; vc<<.<>2 45 39; vc.& 36 46; vc.Ei 47 z; vc.Ecn 48 y
            <a1 49 ~x=0; c.Emp 50 27; c.Ee 51; .m2 21 52`,[
                [0,'ω 属于 Y','把配对判据用在 (x,ω)。由 ω∈{ω} 得 ω∈Y，因此只需证明两种配对条件之一。'],
                [12,'用 ω 作零的像','把 x=0 与 ω=ω 合取，这正是配对条件的左支。连同 ω∈Y，用 ω 引入存在量词。'],
                [22,'把前驱 z 放进 Y','前驱定理的前提是 x∈N。先用 N=ω 换成所需写法。得到 x=S(z) 与 z∈N 后，再把 z∈N 换回 z∈ω，由此得 z∈Y。'],
                [37,'用 z 作后继的像','z∈ω 与 x=S(z) 给出配对条件的右支。从判据得到 Rel(x,r,z)。先用 z 作见证，再把量词改成 y，便能与零的情形合并。']
            ]),
        sheet('shiftPreimage','每个目标都有原像',
            '给定 y∈Y。若 y∈ω，就用 S(y) 作原像。若 y∈{ω}，则 y=ω，用 0 作原像。',
            `hyp ${rule}; hyp y@${bigger}; dU y omega {omega}; <<.<>1 2 1
            dN; .=s 4; .i y@omega; <a1 5 y@omega; c<<a8 7 6 1; apn2; <a4 9 y; .t 8 10
            <a1 4 y@omega; c<<a8 12 11 1; <a4 0 S(y); <a4 14 y; .cs 15; mp 16 1; .t 13 17
            a7 S(y); <a1 19 y@omega; c.& 6 20; c.|2 21 S(y)=0&y=omega
            c<<.<>2 18 22; c.& 13 23; c<.Eirp 24 x S(y)
            apn1; <<a8 4 26 1; <a4 0 0; <a4 28 y; mp 29 27; mp 30 1
            d{.} y omega; <.<>1 32; a7 0; <a1 34 y@{omega}; c.& 35 33; c.|1 36 y@omega&0=S(y)
            <.<>2 31; .t 37 38; <a1 27 y@{omega}; c.& 40 39; c<.Eirp 41 x 0; .|m 25 42; mp 43 3`,[
                [0,'S(y) 仍在定义域里','由 y∈ω 推出 y∈N，对 y 取后继，再把 S(y)∈N 换回 S(y)∈ω。'],
                [14,'配对判据的右支','把 S(y) 和 y 代入判据。所需的两项是 y∈ω 和 S(y)=S(y)。所以 S(y) 是 y 的一个原像。'],
                [26,'配对判据的左支','先证 0∈ω，把判据用在 (0,y)。从 y∈{ω} 得 y=ω，配上 0=0，便可以 0 作见证。按 y 所在的并集分两种情况即可。']
            ])
    ];
}

function uniqueness(forward){
    const u=forward?'y':'x',v='z';
    const fixed=forward?'x@omega':'y@'+bigger;
    const prop=forward?image:preimage;
    const zero=a=>forward?'x=0&'+a+'=omega':a+'=0&y=omega';
    const next=a=>forward?a+'@omega&x=S('+a+')':'y@omega&'+a+'=S(y)';
    const lines=['hyp '+rule,'hyp '+fixed,'hyp ('+prop(u)+')&('+prop(v)+')'];
    const add=(op,...args)=>lines.push([op,...args].join(' '))-1;
    function read(value,side){
        const data=add('.&'+side,2);
        const at=add('<a4',add('<a4',0,forward?'x':value),forward?value:'y');
        const inside=add('.&1',data);
        const criterion=add('mp',add('mp',at,forward?1:inside),forward?inside:1);
        return add('<<.<>1',criterion,add('.&2',data));
    }
    const one=read(u,1),two=read(v,2);
    const bothZero=lines.length;
    let bothNext;
    function compare(leftZero,rightZero,left){
        const a=(leftZero?zero:next)(u), b=(rightZero?zero:next)(v);
        const right=add('c.i',a,b),given=add('c<a1',left,b);
        const first=h=>add('cc.&1',h),second=h=>add('cc.&2',h);
        const reverse=h=>add('cc.=s',h);
        if(leftZero!==rightZero){
            const [base,other]=leftZero?[given,right]:[right,given];
            if(forward){
                const clash=add('cc.=t',reverse(second(other)),first(base));
                const nonzero=add('cc<a4',add('ccapn3',a,b),leftZero?v:u);
                return add('cc.m',clash,nonzero,'y=z');
            }
            const self=add('cc<<a8',second(base),first(other),1);
            return add('cc.m',self,add('ccomegaOutside',a,b),'x=z');
        }
        if(leftZero||!forward){
            const coordinate=forward||!leftZero?second:first;
            return add('cc.=t',coordinate(given),reverse(coordinate(right)));
        }
        const same=add('cc.=t',reverse(second(given)),second(right));
        const inject=add('cc<a4',add('ccv<a4',add('ccapn4',a,b),v),u);
        return add('ccmp',inject,same);
    }
    function branch(isZero){
        const condition=(isZero?zero:next)(u);
        const h=add('.i',condition),other=add('<a1',two,condition);
        const base=compare(isZero,true,h);
        if(!isZero)bothNext=lines.length;
        const step=compare(isZero,false,h);
        return add('cmp',add('c.|m',base,step),other);
    }
    const base=branch(true);
    const secondCase=lines.length;
    add('mp',add('.|m',base,branch(false)),one);
    return sheet(forward?'shiftOneImage':'shiftOnePreimage',forward?'同一个输入不能有两个像':'同一个目标不能有两个原像',
        forward?'设 y 和 z 都是 x 的像。x 要么是零，要么是后继。若 x 是后继，消去 S(y)=S(z) 两边的 S 即可。':
            '设 x 和 z 都映到 y。若 y=ω，则两个原像都得是零。若 y∈ω，则两个原像都得是 S(y)。这里需要 ω∉ω 来区分这两种情形。',
        lines.join(';'),[
            [0,'读出两份配对条件',forward?'从假设分别取出 y∈Y 和 z∈Y。用同一个 x 代入配对判据，得到两条析取式。':'把 x、z 分别当作第一坐标，第二坐标都填 y。两次应用判据，得到两条析取式。'],
            [bothZero,forward?'若 y 配给零':'若 x 是零',forward?'当 z 也配给零时，y=ω=z。若另一对给出 x=S(z)，就会有 S(z)=0，与后继非零矛盾。':'当 z 也为零时，直接得到 x=z。若另一对给出 y∈ω，把 y 换成 ω 就会得到 ω∈ω。'],
            [secondCase,forward?'排除 z 配给零':'排除 z 为零',forward?'现在已知 x=S(y)。如果 z 来自零这一支，就有 S(y)=0，同样不可能。':'现在 y∈ω。若另一对给出 y=ω，再次与 omegaOutside 矛盾。'],
            [bothNext,forward?'同一个后继只有一个前驱':'两边都是同一个后继',forward?'剩下 x=S(y) 和 x=S(z)。消去共同的 x，再用 apn4 得 y=z。先合并 z 的两种可能，再合并 y 的两种可能。':'由 x=S(y) 和 z=S(y) 得 x=z。先按第二个原像的来源合并，再按第一个原像的来源合并。']
        ]);
}

export function omegaBijectionSheets(){
    return [...graphLaw(),...existence(),uniqueness(true),uniqueness(false),
        sheet('shiftBijection','由配对判据得到双射',
            '给定满足判据的 r。对每个 x，把像的存在性和唯一性合成 ∃!y。对每个 y 同样得到 ∃!x。两边共用 r，所以能以 r 为双射的见证。',
            `hyp ${rule}; <a6 0 x; v.i x x@omega; v<a1 1 x@omega; vcshiftImage 3 2
            vc<a6 3 y; vcv<a6 5 z; vc<a6 2 y; vcv<a6 7 z; vcvv>shiftOneImage 6 8
            vcdE! x x@omega y z ${image('y')}; vc.& 4 9; vc<<.<>2 10 11
            <a6 0 y; v.i y y@${bigger}; v<a1 13 y@${bigger}; vcshiftPreimage 15 14
            vc<a6 15 x; vcv<a6 17 z; vc<a6 14 x; vcv<a6 19 z; vcvv>shiftOnePreimage 18 20
            vcdE! y y@${bigger} x z ${preimage('x')}; vc.& 16 21; vc<<.<>2 22 23
            .& 12 24; .Ei 25 r; dEquiv; <a4 27 omega; <a4 28 ${bigger}; <<.<>2 29 26`,[
                [0,'给 x 找唯一的 y','shiftImage 给出至少一个像。取 y、z 两个候选，shiftOneImage 给出 y=z，正好补全 dE! 的第二项。'],
                [13,'给 y 找唯一的 x','反向用 shiftPreimage 和 shiftOnePreimage。两条全称式合起来后，直接用 .Ei 指明见证 r，再按等势的定义收尾。']
            ]),
        sheet(null,'把具体的关系图代入判据',
            'shiftGraph 在给定两个成员条件时刻画配对。把条件移到箭头左边，概括 a、b。用这张图作 r，交给 shiftBijection。',
            `vv>>shiftGraph a b; v>shiftBijection r; <a4 1 ${graph}; mp 2 0`)];
}

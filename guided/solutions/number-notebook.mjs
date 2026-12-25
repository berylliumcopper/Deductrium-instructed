import {recordedRule} from './classic-commands.mjs';

// Each replacement starts at a named source table and ends at the stated
// recording. Intermediate formulas are the old workbench's actual output.
// Keep the former table numbers for the independent proof's reading notes.
const lessons={
    2794:{
        bZshiftGiven:{
            through:'bZshiftGiven',title:'同加一个自然数不改变比较结果',
            why:'book745L4 允许在两边同加 c，book747L4 允许从两边消去 c。先固定 a、b、c 都是自然数，再把两个方向合成等价。',
            rows:[
                ['hyp ((a@N)&(b@N))&(c@N)','((a@N)&(b@N))&(c@N)'],
                ['d :book745L4,<.&m1 0','(a<=b)>((a+c)<=(b+c))'],
                ['d :book747L4,<.&m1 0','((a+c)<=(b+c))>(a<=b)'],
                ['d .<> 1 2','(a<=b)<>((a+c)<=(b+c))'],
                ['m bZshiftGiven','录得 ((a@N)&(b@N))&(c@N)⊢(a<=b)<>((a+c)<=(b+c))']
            ]
        },
        bZshiftForAllABC:{
            through:'bZshiftForAllABC',title:'把三个自然数条件分开',
            why:'将合取条件放到箭头左边，按 a、b、c 的次序全称概括。下次平移不等式时即可代入三个自然数。',
            rows:[
                ['d :vvv>bZshiftGiven,vvvbSplit3 a b c','(Va:(Vb:(Vc:((a@N)>((b@N)>((c@N)>((a<=b)<>((a+c)<=(b+c)))))))))'],
                ['m bZshiftForAllABC','录得 ⊢(Va:(Vb:(Vc:((a@N)>((b@N)>((c@N)>((a<=b)<>((a+c)<=(b+c)))))))))']
            ]
        },
        bZnatScaleGiven:{
            through:'bZnatScaleGiven',title:'自然数不等式两边同乘 c',
            why:'book751L4 的前提正是 p0。这里允许 c=0，因而只能保证乘积之间是非严格不等式。',
            rows:[
                ['hyp (((a@N)&(b@N))&(c@N))&(a<=b)','(((a@N)&(b@N))&(c@N))&(a<=b)'],
                ['d <book751L4 0','(a*c)<=(b*c)'],
                ['m bZnatScaleGiven','录得 (((a@N)&(b@N))&(c@N))&(a<=b)⊢(a*c)<=(b*c)']
            ]
        },
        bZnatScaleForAllABC:{
            through:'bZnatScaleForAllABC',title:'保留同乘时的大小条件',
            why:'依次给出 a、b、c 属于自然数以及 a≤b，就能得到 ac≤bc。',
            rows:[
                ['d :vvv>bZnatScaleGiven,vvvbSplit4 a b c','(Va:(Vb:(Vc:((a@N)>((b@N)>((c@N)>((a<=b)>((a*c)<=(b*c)))))))))'],
                ['m bZnatScaleForAllABC','录得 ⊢(Va:(Vb:(Vc:((a@N)>((b@N)>((c@N)>((a<=b)>((a*c)<=(b*c)))))))))']
            ]
        },
    },
    2810:{
        bPrMonoGiven:{
            through:'bPrMonoGiven',title:'把公共因子放在左边',
            why:'p6 用 book751L4 得到 ac≤bc。题中需要 ca≤cb，分别用乘法交换律改写两边。',
            rows:[
                ['hyp (((a@N)&(b@N))&(c@N))&(a<=b)','(((a@N)&(b@N))&(c@N))&(a<=b)'],
                ['d .&1 0','((a@N)&(b@N))&(c@N)'],
                ['d .&1 1','(a@N)&(b@N)'],
                ['d .&1 2','a@N'],
                ['d .&2 2','b@N'],
                ['d .&2 1','c@N'],
                ['d <book751L4 0','(a*c)<=(b*c)'],
                ['d <<.*s 3 5','(a*c)=(c*a)'],
                ['d <<.*s 4 5','(b*c)=(c*b)'],
                ['d <<a8 7 6 0','(c*a)<=(b*c)'],
                ['d <<a8 8 9 0','(c*a)<=(c*b)'],
                ['m bPrMonoGiven','录得 (((a@N)&(b@N))&(c@N))&(a<=b)⊢(c*a)<=(c*b)']
            ]
        },
        bPrUnitGiven:{
            through:'bPrUnitGiven',title:'自然数乘一不变',
            why:'把 book720L8 的自然数条件移到箭头左边，对 x 作全称概括，再代入本表的 a。',
            rows:[
                ['hyp a@N','a@N'],
                ['d :v>book720L8,<a4 x a','(a@N)>((a*1)=a)'],
                ['d mp 1 0','(a*1)=a'],
                ['m bPrUnitGiven','录得 a@N⊢(a*1)=a']
            ]
        },
        bIrrTwoFactorGiven:{
            through:'bIrrPrimeTwoImplies',title:'取出二的素性',
            why:'book770L38 已经证明 2 是素数。保留这条结论，下一表把素数平方根定理中的 p 取成 2。',
            rows:[
                ['d book770L38','Prime(2)'],
                ['m bIrrPrimeTwoImplies','录得 ⊢Prime(2)']
            ]
        },
    },
    2830:{
        bRootTestGiven:{
            through:'bRootTestForAllD',title:'复用分割判据',
            why:'用 bRcheckForAllA 检验候选集 d。它必须非空且不等于 Q。再对任意内点 k 证明 k 是有理数、所有不大于 k 的有理数都在 d 内，并且 k 上方还有内点。',
            rows:[
                ['d bRcheckForAllA','(Va:(~(a={})>(~(a=Q)>((Vk:((k@a)>(((k@Q)&(Vw:((w@Q)>((w<=k)>(w@a)))))&(Et:((t@a)&~(t<=k))))))>(a@R)))))'],
                ['d .Vcn 0 d','(Vd:(~(d={})>(~(d=Q)>((Vk:((k@d)>(((k@Q)&(Vw:((w@Q)>((w<=k)>(w@d)))))&(Et:((t@d)&~(t<=k))))))>(d@R)))))'],
                ['m bRootTestForAllD','录得 ⊢(Vd:(~(d={})>(~(d=Q)>((Vk:((k@d)>(((k@Q)&(Vw:((w@Q)>((w<=k)>(w@d)))))&(Et:((t@d)&~(t<=k))))))>(d@R)))))']
            ]
        },
        bRootZeroInGiven:{
            through:'bRootZeroInImplies',title:'哪些有理数属于实数零',
            why:'bRzeroInImplies 说明零分割恰好收入负有理数。把内点的名字从 k 换成 x，便于随后逐点比较。',
            rows:[
                ['d bRzeroInImplies','(Vk:((k@0r)<>((k@Q)&~(0q<=k))))'],
                ['d .Vcn 0 x','(Vx:((x@0r)<>((x@Q)&~(0q<=x))))'],
                ['m bRootZeroInImplies','录得 ⊢(Vx:((x@0r)<>((x@Q)&~(0q<=x))))']
            ]
        },
        bRootZeroGiven:{
            through:'bRootZeroImplies',title:'零分割是实数',
            why:'bRzeroImplies 已将零分割判为实数。后面用实数次序比较它和候选下集时，需要这条成员证明。',
            rows:[
                ['d bRzeroImplies','0r@R'],
                ['m bRootZeroImplies','录得 ⊢0r@R']
            ]
        },
    },
    2839:{
        bRingMulGiven:{
            through:'bRingMulForAllABXCDY',title:'乘积仍有正分母代表',
            why:'用 bOrdProductForAllABXCDY 读出两个正分母代表相乘的结果。分子是 ac，分母是 bd，原来的条件保证 bd 仍为正。',
            rows:[
                ['d bOrdProductForAllABXCDY','(Va:(Vb:(Vx:(Vc:(Vd:(Vy:((((a@Z)&((b@(Z\\{+0}))&~(b<=+0)))&(Q((a,b))=x))>((((c@Z)&((d@(Z\\{+0}))&~(d<=+0)))&(Q((c,d))=y))>((((a*c)@Z)&(((b*d)@(Z\\{+0}))&~((b*d)<=+0)))&(Q((a*c,b*d))=(x*y)))))))))))'],
                ['m bRingMulForAllABXCDY','录得 ⊢(Va:(Vb:(Vx:(Vc:(Vd:(Vy:((((a@Z)&((b@(Z\\{+0}))&~(b<=+0)))&(Q((a,b))=x))>((((c@Z)&((d@(Z\\{+0}))&~(d<=+0)))&(Q((c,d))=y))>((((a*c)@Z)&(((b*d)@(Z\\{+0}))&~((b*d)<=+0)))&(Q((a*c,b*d))=(x*y)))))))))))']
            ]
        },
    },
    2846:{
        bDiffSelfZGiven:{
            through:'bQsubSelfGiven',title:'用加法消去律求 a−a',
            why:'p2 说明 a−a 是有理数，且加回 a 得到 a。p7 把 a 也写成 a+0。比较 a+(a−a) 和 a+0，再用 p10 的消去律约去左边共同的 a。',
            rows:[
                ['hyp a@Q','a@Q'],
                ['d bQzeroImplies','0q@Q'],
                ['d :bRatRestoreForAllXY,bIn2 0 0','((a-a)@Q)&((a+(a-a))=a)'],
                ['d .&1 2','(a-a)@Q'],
                ['d .&2 2','(a+(a-a))=a'],
                ['d :bQaddCommForAllAB,bIn2 0 1','(a+0q)=(0q+a)'],
                ['d :bQzeroAddForAllA,bIn1 0','(0q+a)=a'],
                ['d .=t 5 6','(a+0q)=a'],
                ['d .=s 7','a=(a+0q)'],
                ['d .=t 4 8','(a+(a-a))=(a+0q)'],
                ['d :bRatCancelForAllYUV,bIn3 0 3 1','((a+(a-a))=(a+0q))>((a-a)=0q)'],
                ['d mp 10 9','(a-a)=0q'],
                ['m bookQDrop','录得 a@Q⊢(a-a)=0q']
            ]
        },
        bQsubSelfForAllA:{
            through:'bQsubSelfForAllA',title:'把自减等式用于任意有理数',
            why:'将 bookQDrop 的条件 a∈Q 移到箭头左边，再对 a 作全称概括。',
            rows:[
                ['d v>bookQDrop a','(Va:((a@Q)>((a-a)=0q)))'],
                ['m bQsubSelfForAllA','录得 ⊢(Va:((a@Q)>((a-a)=0q)))']
            ]
        },
        bGroupZeroSignGiven:{
            through:'bRzeroMulNNGiven',title:'把 x·0 写成两个 x·0 的和',
            why:'记 a=x·0。p3 展开 x·(0+0)，p5 把左边换成 a，得到 a=a+a。p6 给出 (a+a)+(0−a)=a。把括号里的 a+a 换成 a，左边就等于零。',
            rows:[
                ['hyp x@R','x@R'],
                ['d bRzeroImplies','0r@R'],
                ['d :bRmulForAllXY,bIn2 0 1','(x*0r)@R'],
                ['d :bRdistForAllXYZ,bIn3 0 1 1','(x*(0r+0r))=((x*0r)+(x*0r))'],
                ['d :bRaddZeroForAllX,bIn1 1','(0r+0r)=0r'],
                ['d <<a8 4 3 0','(x*0r)=((x*0r)+(x*0r))'],
                ['d :bRcancelPairForAllXY,bIn2 2 2','(((x*0r)+(x*0r))+(0r-(x*0r)))=(x*0r)'],
                ['d .=s 5','((x*0r)+(x*0r))=(x*0r)'],
                ['d <<a8 7 6 0','((x*0r)+(0r-(x*0r)))=(x*0r)'],
                ['d :bRaddNegForAllX,bIn1 2','((x*0r)+(0r-(x*0r)))=0r'],
                ['d .=s 8','(x*0r)=((x*0r)+(0r-(x*0r)))'],
                ['d .=t 10 9','(x*0r)=0r'],
                ['m bRmulZeroGiven','录得 x@R⊢(x*0r)=0r']
            ]
        },
        bRzeroMulNNForAllX:{
            through:'bRzeroMulNNForAllX',title:'任意实数乘零都得零',
            why:'上表只假定 x 是实数。分配律对任意实数成立，所以不用区分 x 的符号。',
            rows:[
                ['d v>bRmulZeroGiven x','(Vx:((x@R)>((x*0r)=0r)))'],
                ['m bRmulZeroForAllX','录得 ⊢(Vx:((x@R)>((x*0r)=0r)))']
            ]
        },
        bGroupOppositeZeroGiven:{
            through:'bRzeroMulGiven',title:'把零换到左边',
            why:'后面遇到的根号项是 0·√2。先用实数乘法交换律把 0·x 写成 x·0，再代入上表的结论。',
            rows:[
                ['hyp x@R','x@R'],
                ['d bRzeroImplies','0r@R'],
                ['d :bRmulCommForAllXY,bIn2 1 0','(0r*x)=(x*0r)'],
                ['d :bRmulZeroForAllX,bIn1 0','(x*0r)=0r'],
                ['d .=t 2 3','(0r*x)=0r'],
                ['m bRzeroMulGiven','录得 x@R⊢(0r*x)=0r']
            ]
        },
        bRzeroMulForAllX:{
            through:'bRzeroMulForAllX',title:'零乘任意实数都得零',
            why:'对 x 作全称概括。以后给出任意实数 t 的成员证明，就能把 0·t 换成 0。',
            rows:[
                ['d v>bRzeroMulGiven x','(Vx:((x@R)>((0r*x)=0r)))'],
                ['m bRzeroMulForAllX','录得 ⊢(Vx:((x@R)>((0r*x)=0r)))']
            ]
        },
        bQuadQSquareGiven:{
            through:'bQuadQSquareForAllAB',title:'把乘积的平方拆开',
            why:'bRootRegroupForAllXY 已证明 (xy)(xy)=(xx)(yy)。把有理数变量改名为 a、b，便能用在共轭乘积的分母上。',
            rows:[
                ['d bRootRegroupForAllXY','(Vx:(Vy:((x@Q)>((y@Q)>(((x*y)*(x*y))=((x*x)*(y*y)))))))'],
                ['d .Vcn 0 a','(Va:(Vy:((a@Q)>((y@Q)>(((a*y)*(a*y))=((a*a)*(y*y)))))))'],
                ['d v.Vcn 1 b','(Va:(Vb:((a@Q)>((b@Q)>(((a*b)*(a*b))=((a*a)*(b*b)))))))'],
                ['m bQuadQSquareForAllAB','录得 ⊢(Va:(Vb:((a@Q)>((b@Q)>(((a*b)*(a*b))=((a*a)*(b*b)))))))']
            ]
        },
    },
    2855:{
        bLimInnerGiven:{
            through:'bLimInnerForAllR',title:'分割的内点都是有理数',
            why:'由 bRootInsideForAllU 取得内点的成员条件。改用 r 表示分割、t 表示内点，后面就能对 t 使用有理数的运算律。',
            rows:[
                ['d bRootInsideForAllU','(Vu:((u@R)>(Vk:((k@u)>(k@Q)))))'],
                ['d .Vcn 0 r','(Vr:((r@R)>(Vk:((k@r)>(k@Q)))))'],
                ['d vc.Vcn 1 t','(Vr:((r@R)>(Vt:((t@r)>(t@Q)))))'],
                ['m bLimInnerForAllR','录得 ⊢(Vr:((r@R)>(Vt:((t@r)>(t@Q)))))']
            ]
        },
        bLimEdgeGiven:{
            through:'bLimEdgeForAllR',title:'外点不可能低于内点',
            why:'设 a 在分割 r 内，b 是外面的有理数。若 b≤a，向下封闭会推出 b∈r。p2 在这些条件下对最后一层蕴含取逆否。',
            rows:[
                ['d bRootDownForAllU','(Vu:((u@R)>(Va:(Vb:((a@u)>((b@Q)>((b<=a)>(b@u))))))))'],
                ['d .Vcn 0 r','(Vr:((r@R)>(Va:(Vb:((a@r)>((b@Q)>((b<=a)>(b@r))))))))'],
                ['d vcvvcc<.a30 1','(Vr:((r@R)>(Va:(Vb:((a@r)>((b@Q)>(~(b@r)>~(b<=a))))))))'],
                ['m bLimEdgeForAllR','录得 ⊢(Vr:((r@R)>(Va:(Vb:((a@r)>((b@Q)>(~(b@r)>~(b<=a))))))))']
            ]
        },
        bLimEndsGiven:{
            through:'bLimEndsForAllR',title:'选起点 s 和外点 o',
            why:'bRedgesForAllA 同时保证分割和补集非空。p4 留下内点 s。再用 bRcomplementGiven 把补集的成员条件展开，p9 保留原来的存在见证，p10 把它改名为 o。',
            rows:[
                ['d bRedgesForAllA','(Va:((a@R)>((Ek:(k@a))&(Ek:(k@(Q\\a))))))'],
                ['d bRcomplementGiven','(Va:(Vk:((k@(Q\\a))<>((k@Q)&~(k@a)))))'],
                ['d .Vcn 0 r','(Vr:((r@R)>((Ek:(k@r))&(Ek:(k@(Q\\r))))))'],
                ['d vc.&1 2','(Vr:((r@R)>(Ek:(k@r))))'],
                ['d vc.Ecn 3 s','(Vr:((r@R)>(Es:(s@r))))'],
                ['d vc.&2 2','(Vr:((r@R)>(Ek:(k@(Q\\r)))))'],
                ['d .Vcn 1 r','(Vr:(Vk:((k@(Q\\r))<>((k@Q)&~(k@r)))))'],
                ['d vv<.<>1 6','(Vr:(Vk:((k@(Q\\r))>((k@Q)&~(k@r)))))'],
                ['d v<a1 7 r@R','(Vr:((r@R)>(Vk:((k@(Q\\r))>((k@Q)&~(k@r))))))'],
                ['d vc.Emp 8 5','(Vr:((r@R)>(Ek:((k@Q)&~(k@r)))))'],
                ['d vc.Ecn 9 o','(Vr:((r@R)>(Eo:((o@Q)&~(o@r)))))'],
                ['d vc.& 4 10','(Vr:((r@R)>((Es:(s@r))&(Eo:((o@Q)&~(o@r))))))'],
                ['m bLimEndsForAllR','录得 ⊢(Vr:((r@R)>((Es:(s@r))&(Eo:((o@Q)&~(o@r))))))']
            ]
        },
        bLimNextGiven:{
            through:'bLimNextForAllRA',title:'在内点上方再找一个内点',
            why:'由 bRootHigherForAllUA 可知，对每个 a∈r 都有更大的内点 t。以后可以在 a 与 t 之间挑选足够细的网格。',
            rows:[
                ['d bRootHigherForAllUA','(Vu:(Va:((u@R)>((a@u)>(Et:((t@u)&~(t<=a)))))))'],
                ['d .Vcn 0 r','(Vr:(Va:((r@R)>((a@r)>(Et:((t@r)&~(t<=a)))))))'],
                ['m bLimNextForAllRA','录得 ⊢(Vr:(Va:((r@R)>((a@r)>(Et:((t@r)&~(t<=a)))))))']
            ]
        },
    },
};

// Use these readings only when earlier exercises actually supplied the
// required notes. A standalone worksheet still has to build its own lemmas.
export function numberNotebookSheets(line,parts){
    if(line===2813){
        const last=parts.at(-1);
        if(!last.commands.includes('d bSevenPrimeImplies'))return;
        return [{
            ...parts[0],...last,numberSources:parts.map((_,i)=>i),
            why:'bookInput777 给出 7 的素性。'+last.why,
            commands:last.commands.map(c=>c==='d bSevenPrimeImplies'?'d bookInput777':c),
        }];
    }
    const changes=lessons[line];
    if(!changes)return;
    const names=parts.map(part=>recordedRule(part.commands.at(-1)));
    const out=[];
    for(let i=0;i<parts.length;i++){
        const change=changes[names[i]];
        if(!change){
            out.push(i===out.length?parts[i]:{...parts[i],numberSources:[i]});
            continue;
        }
        const {through,title,why,rows}=change;
        const end=names.indexOf(through,i);
        if(end<0)throw Error('找不到数系证明表 '+through);
        out.push({
            ...parts[i],title,why,commands:rows.map(r=>r[0]),results:rows.map(r=>r[1]),
            numberShortcut:names[i],numberSources:parts.slice(i,end+1).map((_,j)=>i+j),
        });
        i=end;
    }
    return out;
}

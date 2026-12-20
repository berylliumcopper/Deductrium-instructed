import {den,denom,domain} from '../rationals/fractions.mjs';

const vars=['$a','$b','$c','$d'];
const inSet=(n,set)=>vars.slice(0,n).map(x=>x+'@'+set);
const naturals=n=>inSet(n,'N'),integers=n=>inSet(n,'Z'),rationals=n=>inSet(n,'Q');
const z=(a,b)=>'Z(('+a+','+b+'))',q=(a,b)=>'Q(('+a+','+b+'))';
const square=x=>'('+x+')*('+x+')';
const swapFormula=(a,b)=>square(a+'-'+b)+'='+square(b+'-'+a);
const left=z('$a','$b'),right=z('$c','$d'),x=q('$a','$b'),y=q('$c','$d');
const legal=['$a@Z','$b@'+denom,'$c@Z','$d@'+denom];

// 在像集里为每个数选取一个代表。先把每个原像写成投影对，再用对应的坐标引理。
function represent(p,kind,one,two,fn){
    const isZ=kind==='Z',set=isZ?'NXN':domain;
    const image=p.trans(p.ax('d'+kind),p.ax('.{|@}cn','x','#t',set,kind+'(x)'));
    const witnesses=(two?[one,two]:[one]).map((fact,i)=>{
        const member=p.to(p.use('.=r@',p.refl(vars[i]),image),fact);
        return p.to(p.ax('d{|@}',vars[i],'#t',set,kind+'(#t)'),member);
    });
    function pick(i,variable,next){
        return p.take(witnesses[i],variable,entry=>{
            const fields=p.to(p.ax('.X',variable,isZ?'N':'Z',isZ?'N':denom),p.left(entry));
            const [num,base]=p.split(p.right(fields),2);
            const eq=p.trans(p.sym(p.right(entry)),p.rw(p.left(fields),p.refl(kind+'('+variable+')'),-1));
            return next({num,base,eq,den:'Pr2('+variable+')'});
        });
    }
    return pick(0,'#t',a=>two?pick(1,'#s',b=>fn(a,b)):fn(a));
}

export function differences(p){
    const plus=(a,b)=>p.use('.=r+',a,b);
    const times=(a,b)=>p.use('.=r*',a,b);
    const minus=(a,b)=>p.use('bDiffEq',a,b);
    const lift=(term,eq)=>p.rw(eq,p.refl(term),-1);
    const addN=(a,b)=>p.use('<<.+@N',a,b);
    const mulN=(a,b)=>p.use('<<.*@N',a,b);
    const swapN=(a,b)=>p.use('<<.+s',a,b);
    const assocN=(a,b,c)=>p.use('<<<.+a',a,b,c);
    p.lemma('bDiffEq','用等式替换被减数和减数',
        '从 c−b=c−b 出发，在左边把 c 换成 a，在右边把 b 换成 d。即使两项相等，也只替换指定的位置。',
        ['$a=$c','$b=$d'],'$a-$b=$c-$d',(a,b)=>p.rw(b,p.rw(p.sym(a),p.refl('$c-$b'),1),-1));

    p.lemma('bZpairSub','用自然数对表示整数差',
        '从 a−b 中减去 c−d，正坐标增加 d，负坐标增加 c。把整数减法定义里的四个投影分别换成这些自然数。',
        naturals(4),left+'-'+right+'='+z('$a+$d','$b+$c'),(a,b,c,d)=>{
            const def=p.use('<<dZ-',p.use('.Xi',a,b),p.use('.Xi',c,d));
            const top=plus(p.fst('$a','$b'),p.snd('$c','$d'));
            const bottom=plus(p.snd('$a','$b'),p.fst('$c','$d'));
            return p.rw(p.use('.=r()',top,bottom),def,-1);
        });
    const zMul=(a,b)=>p.use('bZmul',a,b);
    const zComm=(a,b)=>p.use('bZcomm',a,b);
    const zAssoc=(a,b,c)=>p.use('bZassoc',a,b,c);
    const asInt=(t,h)=>den(p,t,h)[0];
    const ad='$a*$d',cb='$c*$b',bd='$b*$d',num=ad+'-'+cb;
    const common=q(num,bd);
    p.lemma('bQpairSub','通分后相减',
        '对 a/b 和 c/d，分母取 bd，分子按次序取 ad−cb。这里沿用减法定义中第二个乘积的次序。',
        legal,x+'-'+y+'='+common,(a,b,c,d)=>{
            const def=p.use('<<dQ-',p.use('.Xi',a,b),p.use('.Xi',c,d));
            const top=p.fst('$a','$b'),base=p.snd('$a','$b');
            const other=p.fst('$c','$d'),denominator=p.snd('$c','$d');
            const numerator=minus(times(top,denominator),times(other,base));
            return p.rw(p.use('.=r()',numerator,times(base,denominator)),def,-1);
        });
    const zeroProd=t=>'0q*'+t+'=0q',zeroSum=t=>'0q+'+t+'='+t;
    p.lemma('bDiffZeroSquare','用分母的平方表示零',
        '把 0/1 连乘两次 a/b。每次乘积都等于零，分子一直是零，分母依次变为 b 和 b²。',
        [...legal.slice(0,2),zeroProd(x)],'0q='+q('+0','$b*$b'),(a,b,zero)=>{
            const n=p.ax('.+0@Z'),mul=p.use('bZzeroMul',a),keep=p.refl(x);
            const by=t=>p.trans(p.sym(zero),times(t,keep));
            const eq=p.use('.=r()',mul,p.use('bZoneMul',asInt('$b',b)));
            const first=p.trans(by(p.ax('dQ0')),p.rw(eq,p.use('bQpairMul',n,p.ax('bDenOne'),a,b),-1));
            const twice=p.use('.=r()',mul,p.refl('$b*$b'));
            return p.trans(by(first),p.rw(twice,p.use('bQpairMul',n,b,a,b),-1));
        });
    p.lemma('bDiffSelfZ','整数减去自身等于零',
        '若 a 由 (u,v) 代表，a−a 的两个坐标就是 u+v 和 v+u。它们相等，所以从 (0,0) 同加 u+v 就得到这个代表。',
        integers(1),'$a-$a=+0',a=>represent(p,'Z',a,null,u=>{
            const n=p.ax('apn1'),sum=addN(u.num,u.base);
            const diff=p.use('bZpairSub',u.num,u.base,u.num,u.base);
            const start=p.rw(swapN(u.base,u.num),diff,-1);
            const clear=p.use('<.0+',sum);
            const zero=p.rw(p.use('.=r()',clear,clear),p.use('.Zr',n,n,sum),-1);
            return p.trans(minus(u.eq,u.eq),start,p.sym(zero),p.sym(p.ax('dZ0')));
        }));
    p.lemma('bQsubSelf','一个有理数减去自身等于零',
        '用同一对 (a,b) 代表两次出现的有理数。差的分子是 ab−ab，分母是 b²，恰好得到前面算出的零的代表。',
        rationals(1),'$a-$a=0q',a=>{
            const zero=p.use('bQzeroMul',a);
            return represent(p,'Q',a,null,u=>{
                const prod=p.trans(p.sym(times(p.refl('0q'),u.eq)),zero);
                const frac=p.use('bDiffZeroSquare',u.num,u.base,prod);
                const int=zMul(u.num,asInt(u.den,u.base));
                const sub=p.use('bQpairSub',u.num,u.base,u.num,u.base);
                return p.trans(minus(u.eq,u.eq),p.rw(p.use('bDiffSelfZ',int),sub,-1),p.sym(frac));
            });
        });
    if(p.q.sourceLine===2852)return;

    p.lemma('bDiffTurn','交换三项和的前两项',
        '把 a+(b+c) 写成 (a+b)+c，交换 a 和 b，再合并后两项。',
        naturals(3),'$a+($b+$c)=$b+($a+$c)',(a,b,c)=>
            p.trans(p.sym(assocN(a,b,c)),plus(swapN(a,b),p.refl('$c')),assocN(b,a,c)));
    p.lemma('bDiffRestoreZ','给整数差加回减数',
        '把 (c,d) 加回 (a+d,b+c)，得到 (c+(a+d),d+(b+c))。重排后，两个坐标都比原来的 (a,b) 多了 c+d，所代表的整数不变。',
        naturals(4),right+'+('+left+'-'+right+')='+left,(a,b,c,d)=>{
            const diff=p.use('bZpairSub',a,b,c,d);
            const add=p.use('bZpairAdd',c,d,addN(a,d),addN(b,c));
            const top=p.use('bDiffTurn',c,a,d);
            const bottom=p.trans(p.use('bDiffTurn',d,b,c),plus(p.refl('$b'),swapN(d,c)));
            const moved=lift(z('$c+($a+$d)','$d+($b+$c)'),p.use('.=r()',top,bottom));
            return p.trans(plus(p.refl(right),diff),add,moved,p.sym(p.use('.Zr',a,b,addN(c,d))));
        });
    p.lemma('bDiffMirror','对调整数的两个坐标，平方不变',
        '将 (a,b) 和 (b,a) 分别自乘。正坐标的两项是 a·a 和 b·b，负坐标的两项是 a·b 和 b·a。对调坐标只改变各自的相加次序。',
        naturals(2),square(left)+'='+square(z('$b','$a')),(a,b)=>{
            const top=swapN(mulN(a,a),mulN(b,b)),bottom=swapN(mulN(a,b),mulN(b,a));
            const eq=lift(z('$a*$a+$b*$b','$a*$b+$b*$a'),p.use('.=r()',top,bottom));
            return p.trans(p.use('bZpairMul',a,b,a,b),eq,p.sym(p.use('bZpairMul',b,a,b,a)));
        });
    p.lemma('bDiffSwapZ','交换两个整数做差，差的平方相同',
        '正向差的代表是 (a+d,b+c)，反向差的代表是 (c+b,d+a)。交换两个和里的加数，就能用坐标对调的结论。',
        naturals(4),swapFormula(left,right),(a,b,c,d)=>{
            const forward=p.use('bZpairSub',a,b,c,d);
            const flip=p.use('.=r()',swapN(c,b),swapN(d,a));
            const reverse=p.trans(p.use('bZpairSub',c,d,a,b),lift(z('$c+$b','$d+$a'),flip));
            return p.trans(times(forward,forward),p.use('bDiffMirror',addN(a,d),addN(b,c)),p.sym(times(reverse,reverse)));
        });
    p.lemma('bDiffZ','任意两个整数的差及其性质',
        '为 a、b 各取一对自然数。差的两个坐标都是自然数，所以差仍在整数集中。再把加回减数与交换次序的结论写回 a、b。',
        integers(2),'($a-$b)@Z&($b-$a)@Z&$b+($a-$b)=$a&'+swapFormula('$a','$b'),(a,b)=>
            represent(p,'Z',a,b,(u,v)=>{
                const args=[u.num,u.base,v.num,v.base];
                const closure=(i,j,eq)=>{
                    const result=p.trans(eq,p.use('bZpairSub',i.num,i.base,j.num,j.base));
                    const inside=p.use('.@Z',addN(i.num,j.base),addN(i.base,j.num));
                    return p.back(p.use('.=r@',result,p.refl('Z')),inside);
                };
                const diff=minus(u.eq,v.eq),reverse=minus(v.eq,u.eq);
                const restore=p.trans(plus(v.eq,diff),p.use('bDiffRestoreZ',...args),p.sym(u.eq));
                const swap=p.trans(times(diff,diff),p.use('bDiffSwapZ',...args),p.sym(times(reverse,reverse)));
                return p.and(closure(u,v,diff),closure(v,u,reverse),restore,swap);
            }));

    const back=(a,b)=>b+'+('+a+'-'+b+')='+a;
    const facts=(a,b)=>'('+a+'-'+b+')@Q&'+back(a,b)+'&'+swapFormula(a,b);
    p.lemma('bDiffDist','提取两个乘积的右公因子',
        '把 c 换到左侧，按分配律合并两个乘积，再将 c 换回右侧。',
        integers(3),'$a*$c+$b*$c=($a+$b)*$c',(a,b,c)=>
            p.trans(plus(zComm(a,c),zComm(b,c)),p.sym(p.use('bZdist',c,a,b)),zComm(c,p.use('bZadd',a,b))));
    p.lemma('bDiffCommon','在分母 d²b 上加回减数',
        '给差加回 c/d。分子 c(bd)+(ad−cb)d 化成 [cb+(ad−cb)]d，也就是 a·d²。另一方面，给 a/b 加上 0/d² 会得到同一分数。',
        [...legal,'('+num+')@Z',bd+'@'+denom,cb+'+('+num+')='+ad,zeroSum(x),zeroProd(y)],
        back(x,y),(a,b,c,d,top,base,restore,addZero,mulZero)=>{
            const ib=asInt('$b',b),id=asInt('$d',d),dd=p.use('bDenMul',d,d);
            const sub=plus(p.refl(y),p.use('bQpairSub',a,b,c,d));
            const add=p.use('bQpairAdd',c,d,top,base);
            const front=plus(p.sym(zAssoc(c,ib,id)),p.refl('('+num+')*$d'));
            const combine=p.use('bDiffDist',zMul(c,ib),top,id);
            const numerator=p.trans(front,combine,times(restore,p.refl('$d')),zAssoc(a,id,id));
            const bottom=p.trans(times(p.refl('$d'),zComm(ib,id)),p.sym(zAssoc(id,id,ib)));
            const sum=p.rw(p.use('.=r()',numerator,bottom),add,-1);
            const zero=p.use('bDiffZeroSquare',c,d,mulZero);
            const scale=p.use('bQpairAdd',p.ax('.+0@Z'),dd,a,b);
            const term=zMul(a,zMul(id,id));
            const simplify=p.trans(plus(p.use('bZzeroMul',ib),p.refl('$a*($d*$d)')),p.use('bZzeroAdd',term));
            const reduced=p.rw(p.use('.=r()',simplify,p.refl('($d*$d)*$b')),scale,-1);
            const same=p.trans(p.sym(addZero),plus(zero,p.refl(x)),reduced);
            return p.trans(sub,sum,p.sym(same));
        });
    const rev=cb+'-'+ad;
    p.lemma('bDiffReversed','把两个方向的差平方',
        '换序以后分母是 db，交换因子便得到同一个 bd。两个分子是方向相反的整数差，平方相同。',
        [...legal,'('+num+')@Z','('+rev+')@Z',bd+'@'+denom,swapFormula(ad,cb)],swapFormula(x,y),
        (a,b,c,d,top,other,base,swap)=>{
            const forward=p.use('bQpairSub',a,b,c,d);
            const reverse=p.rw(zComm(asInt('$d',d),asInt('$b',b)),p.use('bQpairSub',c,d,a,b),-1);
            const first=p.use('bQpairMul',top,base,top,base);
            const second=p.use('bQpairMul',other,base,other,base);
            return p.trans(times(forward,forward),p.rw(swap,first,-1),p.sym(second),p.sym(times(reverse,reverse)));
        });
    p.lemma('bDiffPair','检验两分数的差及其平方',
        '先确认 bd 非零，且 ad−cb 与 cb−ad 都是整数。用 bDiffCommonForAllABCD 把减数加回去，再用 bDiffReversedForAllABCD 比较两个差的平方。',
        [...legal,zeroSum(x),zeroProd(y)],facts(x,y),(a,b,c,d,addZero,mulZero)=>{
            const ac=zMul(a,asInt('$d',d)),ca=zMul(c,asInt('$b',b));
            const base=p.use('bDenMul',b,d);
            const [top,other,restore,swap]=p.split(p.use('bDiffZ',ac,ca),4);
            const closed=p.rw(p.sym(p.use('bQpairSub',a,b,c,d)),p.use('bQin',top,base),1);
            return p.and(closed,p.use('bDiffCommon',a,b,c,d,top,base,restore,addZero,mulZero),
                p.use('bDiffReversed',a,b,c,d,top,other,base,swap));
        });
    p.lemma('bDiffQ','把分数代表的结论用于任意两个有理数',
        '分别给 a、b 选一个合法代表。用等式把两个方向的差都换回 a、b，所得结论不再依赖所选分母。',
        rationals(2),facts('$a','$b'),(a,b)=>{
            const add=p.use('bQzeroAdd',a),mul=p.use('bQzeroMul',b);
            return represent(p,'Q',a,b,(u,v)=>{
                const identity=p.trans(p.sym(plus(p.refl('0q'),u.eq)),add,u.eq);
                const product=p.trans(p.sym(times(p.refl('0q'),v.eq)),mul);
                const data=p.use('bDiffPair',u.num,u.base,v.num,v.base,identity,product);
                const [inside,restore,swap]=p.split(data,3);
                const diff=minus(u.eq,v.eq),reverse=minus(v.eq,u.eq);
                const closed=p.back(p.use('.=r@',diff,p.refl('Q')),inside);
                const recovered=p.trans(plus(v.eq,diff),restore,p.sym(u.eq));
                return p.and(closed,recovered,p.trans(times(diff,diff),swap,p.sym(times(reverse,reverse))));
            });
        });

    const qSub=(a,b)=>p.use('bQsub',a,b),restore=(a,b)=>p.use('bQrestore',a,b);
    const qAdd=(a,b)=>p.use('bQadd',a,b),qMul=(a,b)=>p.use('bQmul',a,b);
    const zero=()=>p.ax('bQzero'),one=()=>p.ax('bQone');
    const comm=(a,b)=>p.use('bQaddComm',a,b);
    const shift=(a,b,c)=>p.use('bQaddShift',a,b,c);
    const total=(a,b)=>p.use('bQtotal',a,b),reflexive=a=>p.use('.|i',total(a,a));
    const le=(a,b,c,ab,bc)=>p.use('bQtrans',a,b,c,ab,bc);
    const congruent=(a,b)=>p.use('bZleCong',a,b);
    const addZero=a=>p.trans(comm(a,zero()),p.use('bQzeroAdd',a));
    const rightShift=(a,b,c,ab)=>p.to(congruent(comm(c,a),comm(c,b)),p.to(shift(a,b,c),ab));
    const pair=rationals(2);
    p.lemma('bQsub','两个有理数之差仍是有理数',
        '取出分母非零所保证的封闭性。后面要把差代入有理数的次序和乘法规则。',
        pair,'($a-$b)@Q',(a,b)=>p.left(p.left(p.use('bDiffQ',a,b))));
    p.lemma('bQrestore','有理数相减后加回减数',
        '从通分的结果中取出 b+(a−b)=a。这条等式能把有关差的比较还原成加法。',
        pair,back('$a','$b'),(a,b)=>p.right(p.left(p.use('bDiffQ',a,b))));
    p.lemma('bQsqSwap','两数交换位置后，差的平方不变',
        '取出平方相等这一项。估计两项之差时，可以把较大的数放在前面。',
        pair,swapFormula('$a','$b'),(a,b)=>p.right(p.use('bDiffQ',a,b)));

    p.lemma('bDiffSign','差非负当且仅当被减数不小于减数',
        '给 0≤a−b 两端同加 b。左边化成 b，右边加回减数后化成 a。',
        pair,'(0q<=$a-$b<>$b<=$a)',(a,b)=>p.use('.<>t',shift(zero(),qSub(a,b),b),
            congruent(addZero(b),restore(a,b))));
    p.lemma('bDiffLimit','把差的上界移到减数一侧',
        '给 a−b≤c 的两端同加 b，得到 a≤b+c。平移保持两个方向的推理。',
        rationals(3),'($a-$b<=$c<>$a<=$b+$c)',(a,b,c)=>
            p.use('.<>t',shift(qSub(a,b),c,b),congruent(restore(a,b),p.refl('$b+$c'))));
    p.lemma('bQsubBound','减去一个非负数，结果不超过原数',
        '由 b≤a 得 0≤a−b。再由 0≤b 得 a≤b+a，这就等价于 a−b≤a。',
        [...pair,'0q<=$b','$b<=$a'],'0q<=($a-$b)&($a-$b)<=$a',(a,b,nonneg,order)=>{
            const bound=p.to(congruent(addZero(a),comm(a,b)),p.to(shift(zero(),b,a),nonneg));
            const upper=p.back(p.use('bDiffLimit',a,b,a),bound);
            return p.and(p.back(p.use('bDiffSign',a,b),order),upper);
        });
    p.lemma('bQgap','严格有序的两点之间有正间距',
        '由 b≤a 不成立得 a≤b，所以 b−a 非负。若 b−a=0，把 a 加回去就有 b=a，与前提矛盾。',
        [...pair,'~$b<=$a'],'($b-$a)@Q&0q<=($b-$a)&~($b-$a)=0q',(a,b,strict)=>{
            const ab=p.mp(p.to(p.ax('d|','$b<=$a','$a<=$b'),total(b,a)),strict);
            const lower=p.back(p.use('bDiffSign',b,a),ab);
            const original=restore(b,a),collapse=addZero(a),same=reflexive(a);
            const nz=p.contra('$b-$a=0q',eq=>{
                const ba=p.trans(p.sym(original),plus(p.refl('$a'),eq),collapse);
                return [p.rw(p.sym(ba),same,1),strict];
            });
            return p.and(qSub(b,a),lower,nz);
        });
    const four=[...rationals(3),'$h@Q'];
    p.lemma('bQshiftLe','把较小的起点向右平移 h',
        '给 a≤b 两端同加 h，得到 a+h≤b+h。又因 h≤c−b，给两端同加 b 得 b+h≤c。',
        [...four,'$a<=$b','$h<=$c-$b'],'$a+$h<=$c',(a,b,c,h,ab,step)=>{
            const first=rightShift(a,b,h,ab);
            const second=p.to(shift(h,qSub(c,b),b),step);
            return le(qAdd(a,h),qAdd(b,h),c,first,p.rw(restore(c,b),second,-1));
        });

    p.lemma('bDiffSquareOne','平方不超过一的有理数也不超过一',
        '比较 t 和 1。若 1≤t，由 0≤1≤t 可得 t=t·1≤t·t≤1。另一种次序直接给出 t≤1。',
        ['$a@Q','$a*$a<=1q'],'$a<=1q',(a,bound)=>{
            const unit=one(),z0=zero(),positive=p.left(p.ax('bQonePos'));
            const prod=qMul(a,a),same=reflexive(a),identity=p.use('bQmulOne',a);
            return p.either(total(a,unit),done=>done,ge=>{
                const sign=le(z0,unit,a,positive,ge);
                const mono=p.use('bQmono',a,unit,a,a,sign,positive,same,ge);
                return le(a,prod,unit,p.rw(identity,mono,1),bound);
            });
        });
    p.lemma('bQsqOne','从差的平方得到上界 a+1',
        '把上一表的 t 取为 b−a，得到 b−a≤1。加回 a，就有 b≤a+1。',
        [...pair,'($b-$a)*($b-$a)<=1q'],'$b<=$a+1q',(a,b,le1)=>
            p.to(p.use('bDiffLimit',b,a,one()),p.use('bDiffSquareOne',qSub(b,a),le1)));
    const interval=[...four,'$c<=$b','$a<=$c+$h'];
    const sqBound=square('$a-$b')+'<=$h*$h';
    p.lemma('bDiffHalf','先估计 b≤a 时的差',
        '由 c≤b 得 c+h≤b+h。结合 a≤c+h，可知 a−b≤h。差非负，所以可以把两条相同的不等式相乘。',
        interval,'$b<=$a>('+sqBound+')',(a,b,c,h,cb,ah)=>{
            const bh=rightShift(c,b,h,cb);
            const end=le(a,qAdd(c,h),qAdd(b,h),ah,bh);
            const upper=p.back(p.use('bDiffLimit',a,b,h),end);
            const sign=p.use('bDiffSign',a,b),diff=qSub(a,b);
            return p.assume('$b<=$a',ba=>{
                const lower=p.back(sign,ba);
                return p.use('bQmono',diff,diff,h,h,lower,lower,upper,upper);
            });
        });
    p.lemma('bQsqInterval','同一区间内两点的差的平方不超过区间长度的平方',
        '已知 a、b 都在 [c,c+h] 内。若 b≤a，直接估计 a−b。若 a≤b，估计 b−a，再用两种差的平方相等换回原来的次序。',
        [...four,'0q<=$h','$c<=$a','$c<=$b','$a<=$c+$h','$b<=$c+$h'],sqBound,
        (a,b,c,h,nonneg,ca,cb,ah,bh)=>{
            const swap=p.sym(p.use('bQsqSwap',a,b));
            const forward=p.use('bDiffHalf',a,b,c,h,cb,ah);
            const reverse=p.use('bDiffHalf',b,a,c,h,ca,bh);
            const back=p.assume('$a<=$b',ab=>p.rw(swap,p.mp(reverse,ab),1));
            return p.mp(p.use('.|m',forward,back),total(b,a));
        });
}

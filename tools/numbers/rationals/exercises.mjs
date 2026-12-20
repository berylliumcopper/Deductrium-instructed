import {den,denom,domain,makeDen} from './fractions.mjs';
import {representatives} from './operations.mjs';

// 一次方程只用加减法。下一道平移题才用有理数次序。
export function exercise2803(p){
    return p.finish('消去共同的加数 x','将平移等价式中的 a、b、c 依次取为 y、z、x。题目要从平移后的比较推出原来的比较，取等价式的反向即可。',
        (x,y,z)=>p.use('<.<>2',p.use('bQaddShift',y,z,x)));
}

function positiveReps(p,facts,fn){
    const image=p.trans(p.ax('dQ'),p.ax('.{|@}cn','x','#t',domain,'Q(x)'));
    const witnesses=facts.map(fact=>{
        const term=fact.ast.nodes[0];
        const inside=p.to(p.use('.=r@',p.refl(term),image),fact);
        return p.to(p.ax('d{|@}',term,'#t',domain,'Q(#t)'),inside);
    });
    function pick(...entries){
        const i=entries.length;
        if(i===facts.length)return fn(...entries);
        return p.take(witnesses[i],['#t','#s','#r'][i],entry=>pick(...entries,p.use('bOrdRep',entry)));
    }
    return pick();
}

function square(p){
    p.lemma('bRatSquareZ','整数的平方非负',
        '若 a=0，平方就是零。若 a≠0，已有的整数平方定理给出 a²>0。',
        ['$a@Z'],'+0<=$a*$a',a=>{
            const zero=p.ax('.+0@Z'),self=p.use('.|i',p.use('bZtotal',zero,zero));
            const prod=p.use('bZzeroMul',a);
            return p.cases('$a=+0',eq=>p.rw(p.sym(eq),p.rw(p.sym(prod),self,-1),2),
                nz=>p.use('bOrdNonneg',p.use('bZmul',a,a),p.use('bZpos',a,nz)));
        });
    p.lemma('bRatSquare','从分子的平方判断有理数平方的符号',
        '给 x 取正分母代表 a/b。用这个代表自乘，分母 b² 仍为正，所以只需检验分子 a² 非负。',
        ['$x@Q'],'0q<=$x*$x',x=>positiveReps(p,[x],rep=>{
            const sign=p.left(p.use('bOrdSigns',p.use('bOrdProduct',rep,rep)));
            return p.back(sign,p.use('bRatSquareZ',p.left(p.left(rep))));
        }));
}

export function exercise2807(p){
    square(p);
    return p.finish('对任意有理数 x 写出 x²≥0','把 0≤x² 按大于等于号的定义换向，再对 x 作全称概括。',
        ()=>p.all('x',()=>p.assume('x@Q',x=>p.back(p.ax('d>=','x*x','0q'),p.use('bRatSquare',x)))));
}

export function exercise2809(p){
    square(p);
    return p.finish('排除平方等于负一的有理数','若有这样的 x，把 x²=−1 代入 0≤x²，便得到 0≤−1。这与负一的符号矛盾。',()=>{
        const neg=p.right(p.ax('bDenseNegOne'));
        return p.contra('Ex:(x@Q&x*x=-1q)',exists=>[
            p.take(exists,'x',entry=>p.rw(p.right(entry),p.use('bRatSquare',p.left(entry)))),neg
        ]);
    });
}

const positive=(a,b,x)=>'('+a+'@Z&('+b+'@'+denom+'&~'+b+'<=+0)&Q(('+a+','+b+'))='+x+')';

export function reverseOrder(p){
    const mul=(a,b)=>p.use('bZmul',a,b);
    const comm=(a,b)=>p.use('bZcomm',a,b);
    const shift=(a,b,c)=>p.left(p.use('bSumZ',a,b,c));
    const change=(left,right,le)=>p.to(p.use('bZleCong',left,right),le);
    const zero=()=>p.ax('.+0@Z');
    p.lemma('bRatReverseZ','整数不等式两边同乘非正数',
        '设 h=b−a。由 a≤b 得 0≤h，所以 c≤0 推出 ch≤0。两端同加 ca，左边合并成 c(a+h)=cb。',
        ['$a@Z','$b@Z','$c@Z','$a<=$b','$c<=+0'],'$b*$c<=$a*$c',(a,b,c,ab,sign)=>{
            const data=p.left(p.use('bDiffZ',b,a));
            const h=p.left(p.left(data)),restore=p.right(data),n=zero();
            const addZero=t=>p.trans(p.use('<<.Z+s',t,n),p.use('bZzeroAdd',t));
            const nonneg=p.back(shift(n,h,a),p.back(p.use('bZleCong',addZero(a),restore),ab));
            const scaled=p.rw(p.use('bZzeroMul',h),p.use('bZscale',c,n,h,sign,nonneg),-1);
            const ca=mul(c,a),sum=p.to(shift(mul(c,h),n,ca),scaled);
            const left=p.trans(p.sym(p.use('bZdist',c,a,h)),p.use('.=r*',p.refl('$c'),restore),comm(c,b));
            return change(left,p.trans(addZero(ca),comm(c,a)),sum);
        });
    const reps=[positive('$a','$b','$x'),positive('$c','$d','$y'),positive('$e','$f','$z')];
    p.lemma('bRatReversePair','给交叉积同乘 ef',
        '把 x、y、z 写成正分母分数 a/b、c/d、e/f。由 z≤0 得 e≤0，而 f>0，所以 ef≤0。给 ad≤cb 两边同乘 ef，反向后重排得 (ce)(bf)≤(ae)(df)。',
        [...reps,'$z<=0q','$x<=$y'],'$y*$z<=$x*$z',(x,y,z,sign,xy)=>{
            const [a,b0]=p.split(p.left(x),2),[c,d0]=p.split(p.left(y),2),[e,f0]=p.split(p.left(z),2);
            const base=(t,entry)=>den(p,t,p.left(entry))[0];
            const b=base('$b',b0),d=base('$d',d0),f=base('$f',f0);
            const cross=p.to(p.use('bOrdCompare',x,y),xy);
            const nonpos=p.to(p.right(p.use('bOrdSigns',z)),sign);
            const ef=p.rw(p.use('bZzeroMul',f),p.use('bZscale',e,zero(),f,nonpos,p.use('bOrdNonneg',f,p.right(f0))),-1);
            const reversed=p.use('bRatReverseZ',mul(a,d),mul(c,b),mul(e,f),cross,ef);
            const columns=(num,base)=>p.use('bOrdColumns',num,base,e,f);
            const test=p.use('bOrdCompare',p.use('bOrdProduct',y,z),p.use('bOrdProduct',x,z));
            return p.back(test,change(columns(c,b),columns(a,d),reversed));
        });
    p.lemma('bRatReverse','乘以非正有理数后次序反转',
        '给三个有理数各选一个正分母代表，应用交叉积比较。所得 yz≤xz 也包括 z=0 时两边相等的情形。',
        ['$x@Q','$y@Q','$z@Q','$z<=0q','$x<=$y'],'$x*$z>=$y*$z',(x,y,z,sign,xy)=>{
            const result=positiveReps(p,[x,y,z],(...entries)=>p.use('bRatReversePair',...entries,sign,xy));
            return p.back(p.ax('d>=','$x*$z','$y*$z'),result);
        });
}
export function exercise2806(p){
    reverseOrder(p);
    return p.finish('保留 z≤0 作为前提','只撤去最后一个假设 x≤y，把它放在箭头左边。',
        (...facts)=>p.use('>bRatReverse',...facts));
}

export function exercise2794(p){
    const add=(a,b)=>p.use('bQadd',a,b);
    const restore='($x-$y)@Q&$y+($x-$y)=$x';
    p.lemma('bRatRestorePair','在公分母 bd 上加回减数',
        '设 x=a/b，y=c/d，两个分母都为正。差的分子是 ad−cb。把 y 写成 cb/(bd) 后相加，分子变回 ad，正好得到 x。',
        [positive('$a','$b','$x'),positive('$c','$d','$y')],restore,(x,y)=>{
            const [a,s,u]=p.split(x,3),[c,t,v]=p.split(y,3);
            const bs=p.left(s),dt=p.left(t),b=den(p,'$b',bs)[0],d=den(p,'$d',dt)[0];
            const base=p.use('bOrdBaseMul',s,t);
            const first=p.use('bSumGrow',x,d,base,p.refl('$b*$d'));
            const second=p.use('bSumGrow',y,b,base,p.use('bZcomm',d,b));
            const data=p.left(p.use('bDiffZ',p.left(p.left(first)),p.left(p.left(second))));
            const num=p.left(p.left(data));
            const eq=p.trans(p.sym(p.use('bQpairSub',a,bs,c,dt)),p.use('bDiffEq',u,v));
            const inside=p.rw(eq,p.use('bQin',num,p.left(base)));
            const sum=p.use('bSumLike',second,p.and(num,base,eq));
            const same=p.rw(p.right(data),p.right(sum),1);
            return p.and(inside,p.trans(p.sym(same),p.right(first)));
        });
    p.lemma('bRatRestore','有理数相减后加回减数',
        '为 x、y 各取一个正分母代表。前表同时给出差属于 Q 和 y+(x−y)=x，所选的分母不出现在结论中。',
        ['$x@Q','$y@Q'],restore,(x,y)=>positiveReps(p,[x,y],(u,v)=>p.use('bRatRestorePair',u,v)));
    p.lemma('bRatCancel','有理数等式两边消去同一个加数',
        '若 y+u=y+v，给两边左加 0−y。由结合律，左边变成 ((0−y)+y)+u。交换括号内的两项，再用加回减数的等式，就只剩下 u。右边同理。',
        ['$y@Q','$u@Q','$v@Q','$y+$u=$y+$v'],'$u=$v',(y,u,v,eq)=>{
            const [neg,undo]=p.split(p.use('bRatRestore',p.ax('bQzero'),y),2);
            const zero=p.trans(p.use('bQaddComm',neg,y),undo);
            const cancel=(term,value)=>p.trans(p.sym(p.use('bRatAssoc',neg,y,value)),
                p.use('.=r+',zero,p.refl(term)),p.use('bQzeroAdd',value));
            return p.trans(p.sym(cancel('$u',u)),p.use('.=r+',p.refl('0q-$y'),eq),cancel('$v',v));
        });
    p.lemma('bRatSolve','把方程 x−y+x=w 化成两份 x 的和',
        '给左边加上 y，利用结合律把 y 与 x−y 合并，得到 x+x。若 x+x=y+w，就能用上一条引理消去共同加数 y，得到原等式。',
        ['$x@Q','$y@Q','$w@Q','$x+$x=$y+$w'],'$x-$y+$x=$w',(x,y,w,twice)=>{
            const [diff,back]=p.split(p.use('bRatRestore',x,y),2);
            const eq=p.trans(p.sym(p.use('bRatAssoc',y,diff,x)),p.use('.=r+',back,p.refl('$x')),twice);
            return p.use('bRatCancel',y,add(diff,x),w,eq);
        });
    const body='x-y+x=y+y+z';
    p.lemma('bRatWitness','取 y+((y+y)+z) 的一半',
        '令 w=(y+y)+z。若 y+w 由 u/v 表示，取 x=u/(2v)。分母 2v 非零，两份 x 相加就是 y+w。',
        ['y@Q','z@Q'],'Ex:('+body+')',(y,z)=>{
            const w=add(add(y,y),z);
            return representatives(p,[add(y,w)],entry=>{
                const [x,twice]=p.split(p.use('bDenseHalf',entry.num,entry.valid),2);
                const eq=p.use('bRatSolve',x,y,w,p.trans(twice,entry.eq));
                return p.exists('x',body,'Q(('+entry.a+','+entry.b+'*+2))',eq);
            });
        });
    return p.finish('对 y、z 作全称概括','依次撤去 z∈Q 和 y∈Q 两个假设，按题面的顺序量化 y、z。',
        ()=>p.ax('vv>>bRatWitness','y','z'));
}

export function exercise2790(p){
    p.lemma('bRatDenSucc','后继数可以作分母',
        '若数对 (n,0) 与 (0,0) 代表同一个数，交叉和相等就给出 n=0。已知 n=S(k)，这与后继不为零矛盾。',
        ['$n@N','$n=S($k)'],'Z(($n,0))@'+denom,(n,succ)=>{
            const zero=p.ax('apn1'),test=p.use('bZpairEq',n,zero,zero,zero);
            const impossible=p.spec(p.ax('apn3'),'$k');
            const nz=p.contra('Z(($n,0))=+0',eq=>{
                const cross=p.to(test,p.trans(eq,p.ax('dZ0')));
                return [p.trans(p.sym(succ),p.sym(p.use('<d+1',n)),cross,p.ax('.0+0')),impossible];
            });
            return makeDen(p,p.use('.@Z',n,zero),nz);
        });
    return p.finish('把千分之三百七十五化成八分之三',
        '0.375 的分母是 1000。确认 1000 和 8 非零后，比较交叉积 375×8 与 1000×3，两边都等于 3000。',()=>{
            const base=n=>p.rw(p.sym(p.ax('dZ'+n)),p.use('bRatDenSucc',p.ax('.'+n+'@N'),p.ax('d'+n)));
            const test=p.use('bQeq',p.ax('.+375@Z'),base(1000),p.ax('.+3@Z'),base(8));
            const cross=p.trans(p.ax('.+375*+8'),p.sym(p.ax('.+1000*+3')));
            return p.trans(p.ax('dQ0.375'),p.back(test,cross));
        });
}

export function exercise2800(p){
    const z=n=>'Z(('+n+',0))';
    const next=z('S($n)');
    const sign=t=>'('+t+'@'+denom+'&~'+t+'<=+0)';
    p.lemma('bRatNext','把 n 和它的后继放到整数轴上',
        '由 n≤n+1 得 n≤S(n)。比较 (S(n),0) 与 (0,0) 时，若前者不大于后者，就会有 0+S(n)≤0，与自然数加法的性质矛盾。',
        ['$n@N'],z('$n')+'<='+next+'&'+sign(next),n=>{
            const zero=p.ax('apn1'),succ=p.mp(p.spec(p.ax('apn2'),'$n'),n);
            const step=p.rw(p.use('<d+1',n),p.use('<<d+2',n,zero),-1);
            const one=p.mp(p.spec(p.ax('apn2'),'0'),zero);
            const le=p.rw(step,p.use('<<.<=+',n,one),-1);
            const test=p.use('bZpairLe',n,zero,succ,zero);
            const collapse=p.use('bZleCong',p.use('<d+1',n),p.use('<.0+',succ));
            const bound=p.back(test,p.back(collapse,le));
            const check=p.use('bZpairLe',succ,zero,zero,zero);
            const strict=p.use('<<.+n<=',zero,n);
            const no=p.rw(p.use('<.0+',succ),strict,1);
            const reduced=p.use('bZleCong',p.use('<d+1',succ),p.ax('.0+0'));
            const denied=p.back(p.use('.<>rn',p.use('.<>t',check,reduced)),no);
            const pos=p.rw(p.sym(p.ax('dZ0')),denied,-1);
            return p.and(bound,p.use('bOrdNZ',p.use('.@Z',succ,zero),pos));
        });
    const at=(n,prev)=>{
        const result=p.use('bRatNext',prev);
        return p.rw(p.sym(p.ax('dZ'+n)),p.rw(p.sym(p.ax('d'+n)),result));
    };
    p.lemma('bRatSeventh','把 1q/7q 写成正分母分数',
        '7 是 6 的后继，所以整数 +7 可作分母。把 (1,1) 和 (7,1) 代入除法定义，分子为 1×1，分母为 1×7。',
        [],positive('+1','+7','(1q/7q)'),()=>{
            const seven=p.right(at(7,p.ax('.6@N')));
            const one=p.ax('.+1@Z'),unit=p.left(p.ax('bOrdUnit'));
            const div=p.use('<<dQ/',p.use('.Xi',one,unit),p.use('.Xi',p.left(seven),unit));
            const top=p.trans(p.use('.=r*',p.fst('+1','+1'),p.snd('+7','+1')),p.ax('.+1*+1'));
            const base=p.trans(p.use('.=r*',p.snd('+1','+1'),p.fst('+7','+1')),p.ax('.+1*+7'));
            const raw=p.rw(p.use('.=r()',top,base),div,-1);
            const value=p.rw(p.sym(p.ax('dQ7')),p.rw(p.sym(p.ax('dQ1')),raw,1),1);
            return p.and(one,seven,p.sym(value));
        });
    p.lemma('bRatSixDigits','七份截断值还差百万分之一',
        '将 142857 写成 999×143。因为 143×7=1001，交叉积是 999×1001=999999。它的后继正是分母 1000000。',
        [],'(+142857@Z&'+sign('+1000000')+')&+142857*+7<=+1000000',()=>{
            const a=p.ax('.+999@Z'),b=p.ax('.+143@Z'),factor=p.ax('.+999*+143');
            const inside=p.rw(factor,p.use('bZmul',a,b));
            const cross=p.trans(p.use('.=r*',p.sym(factor),p.refl('+7')),p.use('bZassoc',a,b,p.ax('.+7@Z')),
                p.use('.=r*',p.refl('+999'),p.ax('.+143*+7')),p.ax('.+999*+1001'),p.ax('dZ999999'));
            const prev=p.rw(p.ax('.999*1001'),p.use('<<.*@N',p.ax('.999@N'),p.ax('.1001@N')));
            const step=at(1000000,prev);
            return p.and(inside,p.right(step),p.rw(p.sym(cross),p.left(step),1));
        });
    return p.finish('比较六位小数与七分之一',
        '展开小数得到 142857/1000000。两个分母都为正，可以直接比较交叉积。右边的 1×1000000 用整数乘一的性质化简。',()=>{
            const [a,base,le]=p.split(p.ax('bRatSixDigits'),3);
            const decimal=p.and(a,base,p.sym(p.ax('dQ0.142857')));
            const unit=p.use('bZoneMul',den(p,'+1000000',p.left(base))[0]);
            return p.back(p.use('bOrdCompare',decimal,p.ax('bRatSeventh')),p.rw(p.sym(unit),le,-1));
        });
}

import {denom,den,makeDen} from './fractions.mjs';
import {representatives} from './operations.mjs';

const fresh=formula=>formula.replace(/\$[ab]/g,term=>'#nf('+term+',t)');
const between='t@Q&~t<=$a&~$b<=t';
const half=(num,base)=>'Q(('+num+','+base+'*+2))';
const negative='-1q';

export function density(p){
    const congruent=(left,right)=>p.use('bZleCong',left,right);
    const zero=()=>p.ax('bQzero');
    const change=(iff,denied)=>p.to(p.use('.<>rn',iff),denied);
    p.lemma('bDenseNegOne','负一在零的左边',
        '用 (0,1) 表示整数负一。若 0≤−1，比较交叉和就会得到自然数不等式 0+1≤0。分母取正的一，分子的符号也就是分数的符号。',
        [],'-1q@Q&~0q<=-1q',()=>{
            const origin=p.ax('apn1'),unit=p.ax('.1@N');
            const test=p.use('bZpairLe',origin,origin,origin,unit);
            const sign=p.use('<<.+n<=',origin,origin);
            const impossible=p.rw(p.sym(p.use('<d+1',origin)),p.rw(p.sym(p.ax('d1')),sign),-1);
            const literal=congruent(p.sym(p.ax('dZ0')),p.sym(p.ax('dZ-1')));
            const strict=change(literal,change(p.use('.<>s',test),impossible));
            const num=p.ax('.-1@Z'),base=p.ax('bOrdUnit'),eq=p.sym(p.ax('dQ-1'));
            const pair=p.and(num,base,eq);
            const rat=p.rw(eq,p.use('bQin',num,p.left(base)));
            return p.and(rat,change(p.use('.<>s',p.left(p.use('bOrdSigns',pair))),strict));
        });
    p.lemma('bQneg','有理数中有负数',
        '取 −1 作见证。bDenseNegOneImplies 已经给出 −1∈Q 和 −1<0，正好是存在式要求的两个条件。',
        [],'Ea:(a@Q&~0q<=a)',()=>p.exists('a','a@Q&~0q<=a',negative,p.ax('bDenseNegOne')));
    p.lemma('bQlower','每个有理数下方都有有理数',
        '在 −1 和零上同时加 a。若 a≤a+(−1)，把左端写成 a+0，再消去 a，就会得到 0≤−1。',
        [fresh('$a@Q')],fresh('Et:(t@Q&~$a<=t)'),point=>{
            const [neg,strict]=p.split(p.ax('bDenseNegOne'),2);
            const translated=change(p.use('bQaddShift',zero(),neg,point),strict);
            const collapse=p.trans(p.use('bQaddComm',point,zero()),p.use('bQzeroAdd',point));
            const lower=change(congruent(collapse,p.refl(fresh('$a+-1q'))),translated);
            return p.exists('t',fresh('t@Q&~$a<=t'),fresh('$a+-1q'),p.and(p.use('bQadd',point,neg),lower));
        });
    p.lemma('bDenseTwo','整数二可以作分母',
        '若整数二等于零，比较 (2,0) 与 (0,0) 的交叉和就会得到 S(1)=0。',
        [],'+2@'+denom,()=>{
            const origin=p.ax('apn1');
            const test=p.use('bZpairEq',p.ax('.2@N'),origin,origin,origin);
            const nz=p.contra('+2=+0',same=>{
                const cross=p.to(test,p.trans(p.sym(p.ax('dZ2')),same,p.ax('dZ0')));
                return [p.trans(p.sym(p.ax('d2')),p.sym(p.ax('.2+0')),cross,p.ax('.0+0')),p.spec(p.ax('apn3'),'1')];
            });
            return makeDen(p,p.ax('.+2@Z'),nz);
        });
    const mul=(left,right)=>p.use('bZmul',left,right);
    const times=(left,right)=>p.use('.=r*',left,right);
    const assoc=(first,second,third)=>p.use('bZassoc',first,second,third);
    const swap=(left,right)=>p.use('bZcomm',left,right);
    p.lemma('bDenseDouble','同一个整数加两次等于乘二',
        '把二拆成一加一，分配乘法，再化简两份乘一的积。',
        ['$a@Z'],'$a+$a=$a*+2',num=>{
            const unit=p.ax('.+1@Z');
            const simple=p.trans(swap(num,unit),p.use('bZoneMul',num));
            return p.trans(p.sym(p.use('.=r+',simple,simple)),p.sym(p.use('bZdist',num,unit,unit)),
                times(p.refl('$a'),p.ax('.+1++1')));
        });
    const mid=half('$u','$v');
    p.lemma('bDenseHalf','把一个分数平分成两份',
        '把 u/v 的分母换成 h=2v。两份 u/h 相加得到 (uh+uh)/(hh)。只需验证 (uh+uh)v=(hh)u，左端的 2 与 v 正好合成 h。',
        ['$u@Z','$v@'+denom],mid+'@Q&'+mid+'+'+mid+'=Q(($u,$v))',(num,base)=>{
            const valid=p.use('bDenMul',base,p.ax('bDenseTwo'));
            const [original]=den(p,'$v',base),[bottom]=den(p,'$v*+2',valid);
            const add=p.use('bQpairAdd',num,valid,num,valid);
            const part=mul(num,bottom),twice=p.use('bZadd',part,part);
            const criterion=p.use('bQeq',twice,p.use('bDenMul',valid,valid),num,base);
            const two=p.ax('.+2@Z');
            const cross=p.trans(times(p.use('bDenseDouble',part),p.refl('$v')),assoc(part,two,original),
                times(p.refl('$u*($v*+2)'),swap(two,original)),assoc(num,bottom,bottom),swap(num,mul(bottom,bottom)));
            return p.and(p.use('bQin',num,valid),p.trans(add,p.back(criterion,cross)));
        });
    p.lemma('bDenseBetween','两份相加等于端点和的数必在中间',
        '设 h+h=a+b。给 h≤a 两边加 h，就得到 a+b≤a+h，即 b≤h。各步都可逆，所以只要有一边成立，就有 b≤h≤a，与 a<b 矛盾。',
        ['$a@Q','$b@Q','$h@Q','~$b<=$a','$h+$h=$a+$b'],'~$h<=$a&~$b<=$h',(left,right,point,strict,equal)=>{
            const shift=p.use('bQaddShift',point,left,point);
            const replace=congruent(equal,p.use('bQaddComm',point,left));
            const remove=p.use('.<>s',p.use('bQaddShift',right,point,left));
            const iff=p.use('.<>t',p.use('.<>t',shift,replace),remove);
            const lower=p.contra('$h<=$a',le=>[p.use('bQtrans',right,point,left,p.to(iff,le),le),strict]);
            return p.and(lower,change(iff,lower));
        });
    p.lemma('bQdense','两个不同的有理数之间还有有理数',
        '把 a+b 写成 u/v，取 t=u/(2v)。分母非零，所以 t 是有理数。用 t+t=a+b 排除 t≤a 和 b≤t。',
        ['$a@Q','$b@Q','~$b<=$a'].map(fresh),fresh('Et:('+between+')'),(left,right,strict)=>{
            const sum=p.use('bQadd',left,right);
            return representatives(p,[sum],entry=>{
                const [point,twice]=p.split(p.use('bDenseHalf',entry.num,entry.valid),2);
                const equal=p.trans(twice,entry.eq);
                const inside=p.use('bDenseBetween',left,right,point,strict,equal);
                return p.exists('t',fresh(between),half(entry.a,entry.b),p.and(point,p.left(inside),p.right(inside)));
            });
        });
}

import {denom,den} from './fractions.mjs';
import {representatives} from './operations.mjs';

const vars=['$a','$b','$c'];
const rationals=count=>vars.slice(0,count).map(term=>term+'@Q');
const shift='($a<=$b<>$c+$a<=$c+$b)';
const assoc='($a+$b)+$c=$a+($b+$c)';
const positive=base=>'('+base+'@'+denom+'&~'+base+'<=+0)';
const rep=(top,base,value)=>'('+top+'@Z&'+positive(base)+'&Q(('+top+','+base+'))='+value+')';

function withIntegers(p,facts,fn){
    const image=p.trans(p.ax('dZ'),p.ax('.{|@}cn','x','#t','NXN','Z(x)'));
    const entries=facts.map((fact,index)=>{
        const term=vars[index];
        const inside=p.to(p.use('.=r@',p.refl(term),image),fact);
        return p.to(p.ax('d{|@}',term,'#t','NXN','Z(#t)'),inside);
    });
    function take(...chosen){
        const index=chosen.length;
        if(index===entries.length)return fn(...chosen);
        const variable=['#t','#s','#r'][index];
        return p.take(entries[index],variable,entry=>{
            const fields=p.to(p.ax('.X',variable,'N','N'),p.left(entry));
            const tuple=p.rw(p.left(fields),p.refl('Z('+variable+')'),-1);
            const eq=p.trans(p.sym(p.right(entry)),tuple);
            const [pos,neg]=p.split(p.right(fields),2);
            return take(...chosen,{pos,neg,eq});
        });
    }
    return take();
}

export function sums(p,{additionOnly=false}={}){
    const plus=(left,right)=>p.use('.=r+',left,right);
    const times=(left,right)=>p.use('.=r*',left,right);
    const pair=(left,right)=>p.use('.=r()',left,right);
    const le=(left,right)=>p.use('bZleCong',left,right);
    const chain=(...steps)=>steps.reduce((left,right)=>p.use('.<>t',left,right));
    const mul=(left,right)=>p.use('bZmul',left,right);
    const comm=(left,right)=>p.use('bZcomm',left,right);
    const group=(one,two,three)=>p.use('bZassoc',one,two,three);
    const addNat=(left,right)=>p.use('<<.+@N',left,right);
    const swapNat=(left,right)=>p.use('<<.+s',left,right);
    const addRep=(left,right)=>p.trans(plus(left.eq,right.eq),
        p.use('bZpairAdd',left.pos,left.neg,right.pos,right.neg));
    p.lemma('bZzeroAdd','整数零加任意整数',
        '用 (0,0) 代表整数零。若 a 由 (u,v) 代表，和的两个坐标就是 0+u 和 0+v。',
        ['$a@Z'],'+0+$a=$a',value=>withIntegers(p,[value],entry=>{
            const zero=p.ax('apn1');
            const sum=addRep({pos:zero,neg:zero,eq:p.ax('dZ0')},entry);
            const collapse=pair(p.use('<.0+',entry.pos),p.use('<.0+',entry.neg));
            return p.trans(p.rw(collapse,sum,-1),p.sym(entry.eq));
        }));
    p.lemma('bQzeroAdd','有理数零加任意有理数',
        '把零写成 0/1，与 u/v 通分。分子 0·v+u·1 化为 u，分母 1·v 化为 v。',
        rationals(1),'0q+$a=$a',value=>representatives(p,[value],entry=>{
            const [base]=den(p,entry.b,entry.valid);
            const sum=p.use('bQpairAdd',p.ax('.+0@Z'),p.ax('bDenOne'),entry.num,entry.valid);
            const unit=p.trans(comm(entry.num,p.ax('.+1@Z')),p.use('bZoneMul',entry.num));
            const top=p.trans(plus(p.use('bZzeroMul',base),unit),p.use('bZzeroAdd',entry.num));
            const rewrite=pair(top,p.use('bZoneMul',base));
            return p.trans(plus(p.ax('dQ0'),p.sym(entry.eq)),p.rw(rewrite,sum,-1),entry.eq);
        }));
    p.lemma('bQaddComm','有理数加法交换律',
        '交换两个分数以后，分子里的两个交叉积交换位置，分母里的两个因子也交换位置。分别用整数加法和乘法交换律。',
        rationals(2),'$a+$b=$b+$a',(one,two)=>representatives(p,[one,two],(left,right)=>{
            const [first]=den(p,left.b,left.valid),[second]=den(p,right.b,right.valid);
            const top=p.use('<<.Z+s',mul(left.num,second),mul(right.num,first));
            const expand=(lhs,rhs)=>p.trans(plus(p.sym(lhs.eq),p.sym(rhs.eq)),
                p.use('bQpairAdd',lhs.num,lhs.valid,rhs.num,rhs.valid));
            return p.trans(p.rw(pair(top,comm(first,second)),expand(left,right),-1),p.sym(expand(right,left)));
        }));
    p.lemma('bSumZ','整数平移保序与加法结合律',
        '在比较 a、b 的两个交叉和中，加上整数 c 后两边都多了 c 的两个坐标之和，可以消去。再用这三对坐标逐项应用自然数加法结合律。',
        vars.map(term=>term+'@Z'),shift+'&('+assoc+')',(...facts)=>withIntegers(p,facts,(one,two,three)=>{
            const add=(left,right)=>({pos:addNat(left.pos,right.pos),neg:addNat(left.neg,right.neg),eq:addRep(left,right)});
            const compare=(left,right)=>chain(le(left.eq,right.eq),p.use('bZpairLe',left.pos,left.neg,right.pos,right.neg));
            const front=add(three,one),back=add(three,two);
            const first=addNat(one.pos,two.neg),second=addNat(one.neg,two.pos),extra=addNat(three.pos,three.neg);
            const top=p.trans(p.use('bZmiddle',three.pos,one.pos,three.neg,two.neg),swapNat(extra,first));
            const lower=p.trans(p.use('bZmiddle',three.neg,one.neg,three.pos,two.pos),
                plus(swapNat(three.neg,three.pos),p.refl(second.ast.nodes[0])),swapNat(extra,second));
            const shifted=chain(compare(front,back),le(top,lower));
            const same=chain(compare(one,two),p.use('bZshift',first,second,extra),p.use('.<>s',shifted));
            const component=key=>p.use('<<<.+a',one[key],two[key],three[key]);
            const left=addRep(add(one,two),three),right=addRep(one,add(two,three));
            const grouped=p.trans(p.rw(pair(component('pos'),component('neg')),left,-1),p.sym(right));
            return p.and(same,grouped);
        }));
    const first=rep('$a','$b','$x'),second=rep('$c','$b','$y'),third=rep('$e','$b','$z');
    // Both arguments use a common denominator. Before rational order is
    // available, project only the integer associativity law and never compare.
    const common=additionOnly?'bAssocCommon':'bSumCommon';
    const triple=additionOnly?'bAssocThree':'bSumThree';
    const result=additionOnly?'($x+$y)+$z=$x+($y+$z)':'($x<=$y<>$z+$x<=$z+$y)&(($x+$y)+$z=$x+($y+$z))';
    const baseOf=(sign,term)=>p.left(p.to(p.spec(p.ax('bDen'),term),p.left(sign)));
    p.lemma('bSumGrow','把一个分数改写到指定的正分母上',
        '若目标分母 d=bc，把 a/b 的分子乘以 c。交叉相乘时只需验证 a(bc)=b(ac)，分母 d 的正性由前提给出。',
        [first,'$c@Z',positive('$d'),'$b*$c=$d'],rep('($a*$c)','$d','$x'),(entry,factor,target,eq)=>{
            const [num,sign,value]=p.split(entry,3);
            const base=baseOf(sign,'$b'),top=mul(num,factor);
            const criterion=p.use('bQeq',num,p.left(sign),top,p.left(target));
            const cross=p.trans(times(p.refl('$a'),p.sym(eq)),p.sym(group(num,base,factor)),
                times(comm(num,base),p.refl('$c')),group(base,num,factor));
            return p.and(top,target,p.trans(p.sym(p.back(criterion,cross)),value));
        });
    p.lemma('bSumLike','同分母相加只需相加分子',
        '按加法定义得到 (ab+cb)/(bb)。把它与 (a+c)/b 交叉相乘。由分配律 b(a+c)=ab+cb，两边都等于 b(ab+cb)。',
        [first,second],rep('($a+$c)','$b','($x+$y)'),(one,two)=>{
            const [left,sign,from]=p.split(one,3),[right,,to]=p.split(two,3);
            const base=baseOf(sign,'$b'),valid=p.left(sign);
            const sum=p.use('bZadd',left,right),scaled=p.use('bZadd',mul(left,base),mul(right,base));
            const criterion=p.use('bQeq',sum,valid,scaled,p.use('bDenMul',valid,valid));
            const distribute=p.trans(p.use('bZdist',base,left,right),plus(comm(base,left),comm(base,right)));
            const cross=p.trans(comm(sum,mul(base,base)),group(base,base,sum),times(p.refl('$b'),distribute));
            const add=p.use('bQpairAdd',left,valid,right,valid);
            return p.and(sum,sign,p.trans(p.back(criterion,cross),p.sym(add),plus(from,to)));
        });
    p.lemma('bSumCompare','同正分母的分数按分子比较',
        '交叉比较得 ab≤cb。正因子 b 可以消去；反过来，给 a≤c 同乘 b 就得到原比较。',
        [first,second],'($x<=$y<>$a<=$c)',(one,two)=>{
            const [left,sign]=p.split(one,3),[right]=p.split(two,3);
            const base=baseOf(sign,'$b'),strict=p.right(sign);
            const nonneg=p.use('bOrdNonneg',base,strict);
            const forward=p.assume('$a*$b<=$c*$b',order=>p.use('bZposCancel',left,right,base,strict,order));
            const reverse=p.assume('$a<=$c',order=>p.use('bZscale',left,right,base,order,nonneg));
            return chain(p.use('bOrdCompare',one,two),p.iff(forward,reverse));
        });
    p.lemma(common,additionOnly?'在同一分母下验证结合律':'在同一正分母下验证平移和结合律',
        additionOnly?'把三数写成同分母的分数。两边的分母都不变，分子相等正是整数加法结合律。':'设三数的分子是 a、c、e。平移后比较 e+a 与 e+c，等价于比较 a 与 c。两种加法次序则分别给出 (a+c)+e 和 a+(c+e)。',
        [first,second,third],result,(one,two,three)=>{
            const add=(left,right)=>p.use('bSumLike',left,right);
            const compare=(left,right)=>p.use('bSumCompare',left,right);
            const laws=p.use('bSumZ',...[one,two,three].map(entry=>p.left(p.left(entry))));
            const combine=()=>{
                const lhs=p.right(add(add(one,two),three)),rhs=p.right(add(one,add(two,three)));
                const equal=p.rw(pair(p.right(laws),p.refl('$b')),lhs,1);
                return p.trans(p.sym(equal),rhs);
            };
            if(additionOnly)return combine();
            const shifted=compare(add(three,one),add(three,two));
            const order=chain(compare(one,two),p.left(laws),p.use('.<>s',shifted));
            return p.and(order,combine());
        });
    p.lemma(triple,'给三个有理数选同一个正分母',
        additionOnly?'用 (bd)f 作公分母，三个分子依次乘 df、bf、bd。这样就能直接用上一表。':'原分母为 b、d、f 时，取 (bd)f 为公分母。三个分子依次乘 df、bf、bd。三个分母都为正，所以通分后的比较方向不变。',
        [first,rep('$c','$d','$y'),rep('$e','$f','$z')],result,(one,two,three)=>{
            const signs=[one,two,three].map(entry=>p.right(p.left(entry)));
            const [base,mid,last]=signs.map((sign,index)=>baseOf(sign,['$b','$d','$f'][index]));
            const target=signs.reduce((left,right)=>p.use('bOrdBaseMul',left,right));
            const grow=(entry,factor,eq)=>p.use('bSumGrow',entry,factor,target,eq);
            const align=p.trans(p.sym(group(mid,base,last)),times(comm(mid,base),p.refl('$f')));
            const both=mul(base,mid);
            return p.use(common,grow(one,mul(mid,last),p.sym(group(base,mid,last))),
                grow(two,mul(base,last),align),grow(three,both,comm(last,both)));
        });
    p.lemma(additionOnly?'bRatAssoc':'bSumQ',additionOnly?'有理数加法结合律':'把任意三个有理数换成正分母代表',
        '为每个有理数取一个代表。若原代表是 u/v，改用 uv/v²，就不必区分 v 的正负。用这三个代表通分，所得结论只涉及原来的有理数。',
        rationals(3),additionOnly?assoc:shift+'&('+assoc+')',(...facts)=>representatives(p,facts,(...entries)=>{
            const normalize=entry=>{
                const square=p.use('bOrdSquare',entry.num,entry.valid);
                return p.and(p.left(square),p.trans(p.right(square),entry.eq));
            };
            return p.use(triple,...entries.map(normalize));
        }));
    p.lemma('bQaddShift','有理数不等式两边同加一数',
        '三数通分后，两端的分子增加同一个整数。这个整数可以为负，比较方向仍不变。',
        rationals(3),shift,(...facts)=>p.left(p.use('bSumQ',...facts)));
    p.lemma('bQaddAssoc','有理数加法结合律',
        '同一个公分母可以用到最后。无论先加哪两个分子，所得的分子相等。',
        rationals(3),assoc,(...facts)=>p.right(p.use('bSumQ',...facts)));
}

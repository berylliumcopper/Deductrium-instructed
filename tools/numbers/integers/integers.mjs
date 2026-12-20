const coords=['$a','$b','$c','$d','$e','$f'];
const naturals=count=>coords.slice(0,count).map(term=>term+'@N');
const integersIn=count=>coords.slice(0,count).map(term=>term+'@Z');
const pair=(first,second)=>`(${first},${second})`;

export function integers(p){
    const [first,second,third,fourth]=coords;
    const left=pair(first,second),right=pair(third,fourth);
    const cross='$a+$d=$b+$c';
    const same=`Z(${left})=Z(${right})`;
    const test=`${right}@Z(${left})`;
    p.lemma('bZtest','检验一个数对是否属于整数类',
        '把 (c,d) 代入 Z((a,b)) 的筛选条件。它已经属于 N×N，故只需比较 a+d 与 b+c。',
        naturals(4),`(${test}<>${cross})`,(pos,neg,otherPos,otherNeg)=>{
            const renamed=p.step(':#:vc.{@|}cn,vc.=t',[p.ax('dfZ')],'#t');
            const def=p.mp(p.spec(renamed,left),p.use('.Xi',pos,neg));
            const filter=p.ax('vd{@|}','#t','#t','NXN',`Pr1(${left})+Pr2(#t)=Pr2(${left})+Pr1(#t)`);
            const criterion=p.use('.<>t',p.use('.=r@',p.refl(right),def),p.spec(filter,right));
            const project=p.use('.=r=',p.use('.=r+',p.fst(first,second),p.snd(third,fourth)),
                p.use('.=r+',p.snd(first,second),p.fst(third,fourth)));
            const member=p.use('.Xi',otherPos,otherNeg);
            const projected=p.use('.<>r&',p.ax('.<>i',`${right}@NXN`),project);
            const drop=p.iff(p.ax('>.&2',`${right}@NXN`,cross),p.use('c.&',p.step('<a1',[member],cross),p.ax('.i',cross)));
            return p.use('.<>t',criterion,p.use('.<>t',projected,drop));
        });
    p.lemma('bZpairEq','整数的代表何时等价',
        '若两类相等，第二个数对也在第一类中。反过来，给第一对两项同加 c，给第二对同加 a，两对的第一项相同，第二项由交叉和相等得到。',
        naturals(4),`(${same}<>${cross})`,(pos,neg,otherPos,otherNeg)=>{
            const criterion=p.use('bZtest',pos,neg,otherPos,otherNeg);
            const member=p.back(p.use('bZtest',otherPos,otherNeg,otherPos,otherNeg),
                p.call('.+s',[third,fourth],otherPos,otherNeg));
            const forward=p.assume(same,eq=>p.to(criterion,p.back(p.use('.=r@',p.refl(right),eq),member)));
            const shifted=p.use('.Zr',pos,neg,otherPos);
            const other=p.use('.Zr',otherPos,otherNeg,pos);
            const swap=p.call('.+s',[third,first],otherPos,pos);
            const flip=p.call('.+s',[fourth,first],otherNeg,pos);
            return p.iff(forward,p.assume(cross,eq=>{
                const pairs=p.use('.=r()',swap,p.trans(flip,eq));
                const classes=p.rw(pairs,p.refl('Z(($c+$a,$d+$a))'),-1);
                return p.trans(shifted,p.sym(classes),p.sym(other));
            }));
        });
    const lift=(term,eq)=>p.rw(eq,p.refl(`Z(${term})`),-1);
    const plus=(one,two)=>p.use('.=r+',one,two);
    const times=(one,two)=>p.use('.=r*',one,two);
    const combine=(op,one,two)=>op==='+'?plus(one,two):times(one,two);
    const calc=(rule,...terms)=>p.use('<'.repeat(terms.length)+rule,...terms.map(item=>item.nat));
    const natural=(term,nat)=>({term,nat});
    function operation(op,one,two){
        let membership;
        return {
            term:`(${one.term}${op}${two.term})`,
            get nat(){return membership??=calc(`.${op}@N`,one,two);},
        };
    }
    const sum=(one,two)=>operation('+',one,two);
    const product=(one,two)=>operation('*',one,two);
    const rep=(pos,neg,eq)=>({pos,neg,eq});
    const represent=(fact,variable,fn)=>{
        const image=p.trans(p.ax('dZ'),p.ax('.{|@}cn','x',variable,'NXN','Z(x)'));
        const value=fact.text.slice(0,-2);
        const domain=p.to(p.use('.=r@',p.refl(value),image),fact);
        const exists=p.to(p.ax('d{|@}',value,variable,'NXN',`Z(${variable})`),domain);
        return p.take(exists,variable,entry=>{
            const fields=p.to(p.ax('.X',variable,'N','N'),p.left(entry));
            const eq=p.trans(p.sym(p.right(entry)),lift(variable,p.left(fields)));
            const components=p.right(fields);
            return fn(rep(natural(`Pr1(${variable})`,p.left(components)),natural(`Pr2(${variable})`,p.right(components)),eq));
        });
    };
    const withTwo=(one,two,fn)=>represent(one,'#r',leftRep=>represent(two,'#s',rightRep=>fn(leftRep,rightRep)));
    for(const op of ['+','*']){
        const add=op==='+';
        const label=add?'加法':'乘法';
        const formula=add?'$a+$c,$b+$d':'$a*$c+$b*$d,$a*$d+$b*$c';
        p.lemma(add?'bZpairAdd':'bZpairMul',`用数对计算整数${label}`,
            add?'分别相加两对的第一项和第二项。':'把 (a−b)(c−d) 中同号相乘的两项收在第一坐标，异号相乘的两项收在第二坐标。',
            naturals(4),`Z(${left})${op}Z(${right})=Z((${formula}))`,(pos,neg,otherPos,otherNeg)=>{
                const def=p.call('dZ'+op,[left,right],p.use('.Xi',pos,neg),p.use('.Xi',otherPos,otherNeg));
                const top=p.fst(first,second),bottom=p.snd(first,second);
                const head=p.fst(third,fourth),tail=p.snd(third,fourth);
                const project=(one,two)=>add?plus(top,one):plus(times(top,one),times(bottom,two));
                const projections=p.use('.=r()',project(head,tail),add?plus(bottom,tail):project(tail,head));
                return p.rw(projections,def,-1);
            });
    }
    function evaluate(op,one,two){
        const add=op==='+';
        const eq=p.trans(combine(op,one.eq,two.eq),p.use(add?'bZpairAdd':'bZpairMul',
            one.pos.nat,one.neg.nat,two.pos.nat,two.neg.nat));
        if(add)return rep(sum(one.pos,two.pos),sum(one.neg,two.neg),eq);
        const component=(head,tail)=>sum(product(one.pos,head),product(one.neg,tail));
        return rep(component(two.pos,two.neg),component(two.neg,two.pos),eq);
    }
    for(const op of ['+','*']){
        const add=op==='+';
        p.lemma(add?'bZadd':'bZmul',`整数${add?'和':'积'}仍是整数`,
            '为两个整数各取一个代表。运算所得的两个坐标都是自然数，因此这个数对代表一个整数。',
            integersIn(2),`($a${op}$b)@Z`,(one,two)=>withTwo(one,two,(lhs,rhs)=>{
                const result=evaluate(op,lhs,rhs);
                return p.back(p.use('.=r@',result.eq,p.refl('Z')),p.use('.@Z',result.pos.nat,result.neg.nat));
            }));
    }
    const atoms=facts=>facts.map((fact,index)=>natural(coords[index],fact));
    const identity=item=>p.refl(item.term);
    const comm=(one,two)=>calc('.*s',one,two);
    const swap=(one,two)=>calc('.+s',one,two);
    const assoc=(one,two,three)=>calc('.+a',one,two,three);
    const middle=(...items)=>p.use('bZmiddle',...items.map(item=>item.nat));
    p.lemma('bZmiddle','交换四项和的中间两项',
        '先把末项 d 放在括号外，再把 b 与 c 括在一起交换，最后恢复两两分组。',
        naturals(4),'($a+$b)+($c+$d)=($a+$c)+($b+$d)',(...facts)=>{
            const [one,two,three,four]=atoms(facts);
            const inner=p.trans(assoc(one,two,three),plus(identity(one),swap(two,three)),p.sym(assoc(one,three,two)));
            return p.trans(p.sym(assoc(sum(one,two),three,four)),plus(inner,identity(four)),assoc(sum(one,three),two,four));
        });
    const compare=(lhs,rhs,top,bottom)=>p.trans(lhs.eq,
        lift(pair(lhs.pos.term,lhs.neg.term),p.use('.=r()',top,bottom)),p.sym(rhs.eq));
    p.lemma('bZcomm','整数乘法交换律',
        '交换因子后，第一坐标只需交换各乘积的因子。第二坐标还需交换两个加数。',
        integersIn(2),'$a*$b=$b*$a',(one,two)=>withTwo(one,two,(lhs,rhs)=>{
            const top=plus(comm(lhs.pos,rhs.pos),comm(lhs.neg,rhs.neg));
            const bottom=p.trans(plus(comm(lhs.pos,rhs.neg),comm(lhs.neg,rhs.pos)),
                swap(product(rhs.neg,lhs.pos),product(rhs.pos,lhs.neg)));
            return compare(evaluate('*',lhs,rhs),evaluate('*',rhs,lhs),top,bottom);
        }));
    // Do not derive the full proofs of associativity and distributivity
    // inside a conditional with six additional binders. Close each law
    // once, at its own three variables, before using it on coordinates.
    const laws=[
        ['.*a','bNatGroup','自然数乘法结合律','($u*$v)*$w=$u*($v*$w)','把 (uv)w 改写成 u(vw)，使外面的因子 u 可以提出。'],
        ['.+*d','bNatRight','右乘时展开两项之和','($u+$v)*$w=$u*$w+$v*$w','把 (u+v)w 展开成 uw+vw。两项都有右因子 w。'],
        ['.*+d','bNatLeft','左乘时展开两项之和','$u*($v+$w)=$u*$v+$u*$w','把 u(v+w) 展开成 uv+uw。反向使用等式就能提出左因子 u。']
    ];
    for(const [rule,name,title,goal,why] of laws){
        p.lemma(name,title,why+'先对 u、v、w 作全称概括。三个自然数条件同时给出代入项，后面可以用 bIn3 直接代入。',
            [],'$u@N>$v@N>$w@N>'+goal,()=>p.ax(rule,'$u','$v','$w'));
    }
    const applyLaw=(name,...items)=>p.call(name,items.map(x=>x.term),...items.map(x=>x.nat));
    p.lemma('bZassocCoord','三对数相乘时重排一个坐标',
        '展开两边的乘积。左边按末因子 e、f 分组，右边按首因子 a、b 分组。把第二项 bde 移到末尾，两边便逐项相同。',
        naturals(6),'($a*$c+$b*$d)*$e+($a*$d+$b*$c)*$f=$a*($c*$e+$d*$f)+$b*($c*$f+$d*$e)',(...facts)=>{
            const [pos,neg,head,tail,one,two]=atoms(facts);
            const expand=(front,back,last)=>p.trans(applyLaw('bNatRight',product(pos,front),product(neg,back),last),
                plus(applyLaw('bNatGroup',pos,front,last),applyLaw('bNatGroup',neg,back,last)));
            const top=product(head,one),bottom=product(tail,two),other=product(head,two),end=product(tail,one);
            const group=sum(product(pos,top),product(pos,bottom));
            return p.trans(plus(expand(head,tail,one),expand(tail,head,two)),
                middle(product(pos,top),product(neg,end),product(pos,bottom),product(neg,other)),
                plus(identity(group),swap(product(neg,end),product(neg,other))),
                p.sym(plus(applyLaw('bNatLeft',pos,top,bottom),applyLaw('bNatLeft',neg,other,end))));
        });
    p.lemma('bZdistCoord','展开整数分配律的一个坐标',
        '把 a(c+e) 与 b(d+f) 各自展开，再把 ae 与 bd 交换，便能按原来的两个加数分组。',
        naturals(6),'$a*($c+$e)+$b*($d+$f)=($a*$c+$b*$d)+($a*$e+$b*$f)',(...facts)=>{
            const [pos,neg,head,tail,one,two]=atoms(facts);
            return p.trans(plus(applyLaw('bNatLeft',pos,head,one),applyLaw('bNatLeft',neg,tail,two)),
                middle(product(pos,head),product(pos,one),product(neg,tail),product(neg,two)));
        });
    for(const distribute of [false,true]){
        const name=distribute?'bZdist':'bZassoc';
        p.lemma(name,distribute?'整数乘法对加法的分配律':'整数乘法结合律',
            distribute?'第一坐标用自然数的分配律重排。把后两对的正负坐标同时互换，同一引理就给出第二坐标。':
                '逐坐标比较两种括号次序。末对的两个坐标互换后，第一坐标的计算便成为第二坐标的计算。',
            integersIn(3),distribute?'$a*($b+$c)=$a*$b+$a*$c':'($a*$b)*$c=$a*($b*$c)',
            (one,two,three)=>withTwo(one,two,(outer,inner)=>represent(three,'#t',last=>{
                const mul=(leftRep,rightRep)=>evaluate('*',leftRep,rightRep);
                const lhs=distribute?mul(outer,evaluate('+',inner,last)):mul(mul(outer,inner),last);
                const rhs=distribute?evaluate('+',mul(outer,inner),mul(outer,last)):mul(outer,mul(inner,last));
                const component=(head,tail,front,back)=>p.use(name+'Coord',outer.pos.nat,outer.neg.nat,head.nat,tail.nat,front.nat,back.nat);
                return compare(lhs,rhs,component(inner.pos,inner.neg,last.pos,last.neg),
                    component(distribute?inner.neg:inner.pos,distribute?inner.pos:inner.neg,last.neg,last.pos));
            })));
    }
    const zero=()=>natural('0',p.ax('apn1'));
    const addZero=item=>calc('d+1',item);
    p.lemma('bZnatCancel','消去非零自然数因子',
        '非零自然数 c 有前驱 k。把两个乘积的末因子都写成 S(k)，就能用后继因子消去律。',
        [...naturals(3),'~$c=0','$a*$c=$b*$c'],'$a=$b',(one,two,factor,nonzero,equality)=>{
            const local=p.step('vcc.Ecn',[p.ax('.pred')],'#j');
            const exists=p.mp(p.spec(local,third),factor,nonzero);
            return p.take(exists,'#j',entry=>{
                const successor=p.left(entry);
                const eq=p.trans(p.sym(times(p.refl(first),successor)),equality,times(p.refl(second),successor));
                return p.call('.*e',[first,second,'#j'],one,two,p.right(entry),eq);
            });
        });
    const balance='$a*$c+$b*$d=$b*$c+$a*$d';
    p.lemma('bZorderedCancel','两坐标有序时消去它们的差',
        '写 d=c+k。展开含 d 的两项，消去两边共有的 ac+bc，得到 bk=ak。若 k 为零就有 c=d，故可以消去 k。',
        [...naturals(4),'~$c=$d',balance,'$c<=$d'],'$a=$b',(one,two,small,big,distinct,equality,order)=>{
            const local=p.step(':#:vvcc.Ecn<>,vvcc.<>t',[p.ax('d<=')],'#k');
            const def=p.step('v.Vcn',[local],'#n');
            const gap=p.to(p.mp(p.spec(def,third,fourth),small,big),order);
            const [front,back,base]=atoms([one,two,small]);
            const common=sum(product(front,base),product(back,base));
            const baseZero=addZero(base);
            return p.take(gap,'#k',entry=>{
                const diff=natural('#k',p.left(entry)),offset=p.right(entry);
                const nonzero=p.contra('#k=0',eq=>[p.trans(p.sym(baseZero),p.sym(plus(identity(base),eq)),offset),distinct]);
                const expand=(lhs,rhs,reverse)=>{
                    const head=product(lhs,base),tail=product(rhs,base),extra=product(rhs,diff);
                    const distribute=p.trans(times(identity(rhs),p.sym(offset)),calc('.*+d',rhs,base,diff));
                    const grouped=p.trans(plus(identity(head),distribute),p.sym(assoc(head,tail,extra)),swap(sum(head,tail),extra));
                    return reverse?p.trans(grouped,plus(identity(extra),swap(head,tail))):grouped;
                };
                const aligned=p.trans(p.sym(expand(front,back,false)),equality,expand(back,front,true));
                const reduced=p.mp(calc('.+e',product(back,diff),product(front,diff),common),aligned);
                return p.use('bZnatCancel',one,two,diff.nat,nonzero,p.sym(reduced));
            });
        });
    p.lemma('bZbalance','消去不同自然数构成的差',
        '比较 c 和 d。若 d≤c，就把两边的加数交换，让较小的坐标排在前面。',
        [...naturals(4),'~$c=$d',balance],'$a=$b',(one,two,head,tail,distinct,equality)=>{
            const [front,back,top,bottom]=atoms([one,two,head,tail]);
            const reversed=p.trans(swap(product(front,bottom),product(back,top)),p.sym(equality),
                swap(product(front,top),product(back,bottom)));
            const neq=p.contra('$d=$c',eq=>[p.sym(eq),distinct]);
            return p.either(calc('.<=|>=',top,bottom),
                order=>p.use('bZorderedCancel',one,two,head,tail,distinct,equality,order),
                order=>p.use('bZorderedCancel',one,two,tail,head,neq,reversed,order));
        });
    p.lemma('bZcollect','按公共因子的坐标合并交叉和',
        '把 cf+de 交换成 de+cf，再把乘 e 的两项放在一起、乘 f 的两项放在一起，分别提出公因子。',
        naturals(6),'($a*$e+$b*$f)+($c*$f+$d*$e)=($a+$d)*$e+($b+$c)*$f',(...facts)=>{
            const [pos,neg,head,tail,one,two]=atoms(facts);
            const front=product(pos,one),back=product(neg,two),lower=product(head,two),upper=product(tail,one);
            return p.trans(plus(identity(sum(front,back)),swap(lower,upper)),middle(front,back,upper,lower),
                p.sym(plus(applyLaw('bNatRight',pos,tail,one),applyLaw('bNatRight',neg,head,two))));
        });
    const criterion=(one,two)=>p.use('bZpairEq',one.pos.nat,one.neg.nat,two.pos.nat,two.neg.nat);
    const origin=()=>{
        const nat=zero();
        return rep(nat,nat,p.ax('dZ0'));
    };
    const equalReps=(one,two,eq)=>p.trans(p.sym(one.eq),eq,two.eq);
    p.lemma('bZdistinct','非零整数的两个坐标不同',
        '若 a=b，则 a+0=b+0，与 (0,0) 比较便知该整数为零。',
        [...naturals(2),'~Z(($a,$b))=+0'],'~$a=$b',(one,two,nonzero)=>{
            const point=origin();
            const equal=p.use('bZpairEq',one,two,point.pos.nat,point.neg.nat);
            return p.contra('$a=$b',eq=>[p.trans(p.back(equal,plus(eq,p.refl('0'))),p.sym(point.eq)),nonzero]);
        });
    p.lemma('bZcancel','消去等式两边的非零整数因子',
        '设前两个整数的代表为 (u,v)、(w,t)，公共因子的代表为 (e,f)。令 x=u+t、y=v+w。两积相等给出 xe+yf=ye+xf，因 e≠f 得 x=y，这正是原来两对的等价条件。',
        [...integersIn(3),'~$c=+0','$a*$c=$b*$c'],'$a=$b',(one,two,factor,nonzero,equality)=>
            withTwo(one,two,(lhs,rhs)=>represent(factor,'#t',last=>{
                const leftMul=evaluate('*',lhs,last),rightMul=evaluate('*',rhs,last);
                const products=p.to(criterion(leftMul,rightMul),equalReps(leftMul,rightMul,equality));
                const collect=(top,bottom)=>p.use('bZcollect',lhs.pos.nat,lhs.neg.nat,rhs.pos.nat,rhs.neg.nat,top.nat,bottom.nat);
                const front=sum(lhs.pos,rhs.neg),back=sum(lhs.neg,rhs.pos);
                const aligned=p.trans(p.sym(collect(last.pos,last.neg)),products,collect(last.neg,last.pos),
                    swap(product(front,last.neg),product(back,last.pos)));
                const condition=p.use('.<>rn',p.use('.=r=',last.eq,p.refl('+0')));
                const distinct=p.use('bZdistinct',last.pos.nat,last.neg.nat,p.to(condition,nonzero));
                const sums=p.use('bZbalance',front.nat,back.nat,last.pos.nat,last.neg.nat,distinct,aligned);
                return p.trans(lhs.eq,p.back(criterion(lhs,rhs),sums),p.sym(rhs.eq));
            })));
    p.lemma('bZzeroMul','零乘任意整数等于零',
        '用 (0,0) 代表零。积的两个坐标都是 0 乘两个自然数所得的和，因而都等于 0。',
        integersIn(1),'+0*$a=+0',one=>represent(one,'#r',value=>{
            const point=origin(),result=evaluate('*',point,value);
            const top=calc('.0*',value.pos),bottom=calc('.0*',value.neg),collapse=addZero(point.pos);
            return compare(result,point,p.trans(plus(top,bottom),collapse),p.trans(plus(bottom,top),collapse));
        }));
    p.lemma('bZnz','两个非零整数的积非零',
        '若 ab 为零，就有 ab=0b。消去非零因子 b 得 a=0，矛盾。',
        [...integersIn(2),'~$a=+0','~$b=+0'],'~$a*$b=+0',(one,two,firstNZ,secondNZ)=>{
            const point=origin();
            const member=p.back(p.use('.=r@',point.eq,p.refl('Z')),p.use('.@Z',point.pos.nat,point.neg.nat));
            const zeroProduct=p.sym(p.use('bZzeroMul',two));
            return p.contra('$a*$b=+0',eq=>[p.use('bZcancel',one,member,two,secondNZ,p.trans(eq,zeroProduct)),firstNZ]);
        });
}

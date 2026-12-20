// Reduce the signed statement to two comparisons of natural numbers.
export function double(p){
    const zero=()=>p.ax('apn1'),one=()=>p.ax('.1@N'),three=()=>p.ax('.3@N');
    const nat=(a,b)=>p.use('<<.+@N',a,b),eq=(a,b)=>p.use('.=r+',a,b);
    const swap=(a,b)=>p.use('<<.+s',a,b),id=t=>p.refl(t);
    const assoc=(a,b,c)=>p.use('<<<.+a',a,b,c);
    const succ=(a,b)=>p.use('<<d+2',a,b);
    const notZero=t=>p.spec(p.ax('apn3'),t);
    function gap(a,b,x,y,le,fn){
        const local=p.step(':#:vvcc.Ecn<>,vvcc.<>t',[p.ax('d<=')],'#k');
        const def=p.step('v.Vcn',[local],'#n');
        const exists=p.to(p.mp(p.spec(def,a,b),x,y),le);
        return p.take(exists,'#k',h=>fn(p.left(h),p.right(h)));
    }
    p.lemma('bOddOne','自然数的两倍不能是一','若 k=0，两倍为零。否则 k=S(j)。剥去等式 k+k=S(0) 两边的一个后继，就会得到 k+j=0，与 k 非零冲突。',
        ['$k@N'],'~$k+$k=1',k=>p.contra('$k+$k=1',h=>{
            const first=p.trans(h,p.ax('d1'));
            const positive=p.contra('$k=0',isZero=>[p.trans(p.sym(first),eq(isZero,isZero),p.ax('.0+0')),notZero('0')]);
            const pred=p.step('vcc.Ecn',[p.ax('.pred')],'#j');
            const isZero=p.take(p.mp(p.spec(pred,'$k'),k,positive),'#j',entry=>{
                const j=p.right(entry);
                const sum=p.trans(p.sym(succ(k,j)),eq(id('$k'),p.sym(p.left(entry))),first);
                return p.left(p.use('<<<.+=0',k,j,p.use('<.=Se',sum)));
            });
            return [isZero,positive];
        }));
    const relation='$a+$a=($b+$b)+1';
    p.lemma('bOddGap','偶数与奇数无法相等','若 a≤b，写 b=a+k，等式右边比左边多 k+k+1。若 b≤a，写 a=b+k，消去 b+b 后得到 k+k=1。',
        ['$a@N','$b@N'],'~('+relation+')',(a,b)=>{
            const aa=nat(a,a),bb=nat(b,b);
            const order=p.use('<<.<=|>=',a,b);
            const move=(x,k,e)=>p.trans(p.use('bZmiddle',x,x,k,k),eq(e,e));
            const no=p.either(order,le=>gap('$a','$b',a,b,le,(k,e)=>{
                const kk=nat(k,k);
                const next=p.trans(eq(id('#k+#k'),p.ax('d1')),succ(kk,zero()),p.use('<.=Si',p.use('<d+1',kk)));
                const increased=p.trans(eq(id('$a+$a'),p.sym(next)),p.sym(assoc(aa,kk,one())),eq(move(a,k,e),id('1')));
                const deny=p.use('<<.+n<=',aa,kk);
                return p.contra(relation,h=>[p.rw(p.trans(h,p.sym(increased)),p.use('<.<=i',aa),1),deny]);
            }),ge=>gap('$b','$a',b,a,ge,(k,e)=>{
                const kk=nat(k,k);
                return p.contra(relation,h=>{
                    const same=p.trans(swap(kk,bb),move(b,k,e),h,swap(bb,one()));
                    return [p.use('<<<<.+e',kk,one(),bb,same),p.use('bOddOne',k)];
                });
            }));
            return no;
        });
    p.lemma('bOddPair','把七拆成三加三再加一','整数代表为 (a,b)。假若两倍等于 +7，比较交叉和就有 a+a=(b+b)+7，右边恰是 (b+3) 的两倍再加一。',
        ['$a@N','$b@N'],'~Z(($a,$b))+Z(($a,$b))=+7',(a,b)=>{
            const criterion=p.use('bZpairEq',nat(a,a),nat(b,b),p.ax('.7@N'),zero());
            const seven=p.trans(p.sym(p.ax('.6+1')),eq(p.sym(p.ax('.3+3')),id('1')));
            const rearrange=p.trans(eq(id('$b+$b'),seven),p.sym(assoc(nat(b,b),nat(three(),three()),one())),
                eq(p.use('bZmiddle',b,b,three(),three()),id('1')));
            return p.contra('Z(($a,$b))+Z(($a,$b))=+7',hyp=>{
                const sums=p.to(criterion,p.trans(p.sym(p.use('bZpairAdd',a,b,a,b)),hyp,p.ax('dZ7')));
                return [p.trans(p.sym(p.use('<d+1',nat(a,a))),sums,rearrange),p.use('bOddGap',a,nat(b,three()))];
            });
        });
    p.lemma('bOddInteger','从整数取出一对自然数','展开 Z 的像集定义，取表示 n 的数对。用 bReadZ 读出两个坐标，再代入 bOddPairForAllAB。它适用于任意两个自然数，无需先判断 n 的正负。',
        ['n@Z'],'~n+n=+7',n=>{
            const member=p.rw(p.ax('dZ'),n);
            const exists=p.to(p.ax('d{|@}','n','x','NXN','Z(x)'),member);
            return p.take(exists,'x',entry=>{
                const info=p.to(p.ax('.X','x','N','N'),p.left(entry));
                const [a,b]=p.split(p.right(info),2);
                const repr=p.trans(p.sym(p.rw(p.left(info),id('Z(x)'),-1)),p.right(entry));
                return p.rw(repr,p.use('bOddPair',a,b));
            });
        });
    return p.finish('概括任意整数','将 n∈Z 放到前件，再对 n 作全称概括。',()=>p.ax('v>bOddInteger','n'));
}

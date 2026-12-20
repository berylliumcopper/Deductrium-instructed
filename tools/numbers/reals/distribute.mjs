import {realNonnegative,realAddition,realCommutativity,realAddZero} from './additive.mjs';

const both=['u@R','v@R','u>=0r','v>=0r'];
const three=['u@R','v@R','r@R','u>=0r','v>=0r','r>=0r'];
const pair=(u,v,k)=>'m@'+u+'&n@'+v+'&0q<=m&0q<=n&~m*n<='+k;
const bounds=(u,v,k)=>'Em:En:('+pair(u,v,k)+')';
const read=(u,v,k)=>'('+k+'@('+u+'*'+v+')<>('+k+'@Q&(~0q<='+k+'|'+bounds(u,v,k)+')))';
const below=(x,b)=>'Vw:(w@Q>~'+b+'<=w>w@('+x+'))';
const ray=(p,name,terms,...h)=>p.mp(p.spec(p.ax(name),...terms),...h);
function apply(p,rule,terms,...args){
    for(let i=1;i<terms.length;i++)rule=p.step('v'.repeat(i)+'.Vcn',[rule],'#arg'+i);
    return p.mp(p.spec(rule,...terms),...args);
}
const all=(p,n,vars,count)=>p.ax('v'.repeat(vars.length)+'>'.repeat(count)+n,...vars);
const inst=(p,n,vars,terms,...args)=>apply(p,all(p,n,vars,args.length),terms,...args);
const point=(p,u,k,r,h)=>ray(p,'bRpoint',[u,k],r,h);
const inside=(p,u,k,r,h)=>ray(p,'bRmember',[u,k],r,h);
const neg=(p,u,k,...h)=>ray(p,'bRnegativeIn',[u,k],...h);
const sum=(p,u,v,k,...h)=>ray(p,'bRaddIn',[u,v,k],...h);
const addPair=(p,terms,...h)=>apply(p,p.ax('bRaddPairAll'),terms,...h);
const same=(p,q)=>p.use('.|i',p.use('bQtotal',q,q));
const le=(p,x,y,h)=>p.either(p.use('bQtotal',x,y),a=>a,b=>p.step('.m',[b,h],x.text.slice(0,-2)+'<='+y.text.slice(0,-2)));
const prod=(p,u,v,...h)=>apply(p,p.ax('bScaleAll'),[u,v],...h);
const extend=(p,u,v,k,...h)=>p.spec(p.right(prod(p,u,v,...h)),k);
const mul=(p,x,y)=>p.use('bQmul',x,y);
const add=(p,x,y)=>p.use('bQadd',x,y);

export function scale(p){
    if(p.fs.deductions.bScaleAll)return;
    realNonnegative(p);
    const ineq=(u,v)=>u+'*'+v+'@R&Vz:'+read(u,v,'z');
    p.lemma('bScaleCut','非负实数的乘积怎样收点',
        '用乘法定义把乘积换成前面构造的分割。留下两个结论，乘积是实数，以及每个内点满足的条件。',
        both,ineq('u','v'),(...h)=>{
            const def=ray(p,'dR*1',['u','v'],...h);
            return p.and(p.rw(p.sym(def),p.use('bProdCut',h[0],h[1]),1),p.rw(p.sym(def),p.ax('bProdIn'),1));
        });
    p.lemma('bScaleAll','把乘积分割的条件用于一对非负实数',
        '概括 u、v。以后遇到 v+r 这样的复合式，也可以整项代入。',
        [],'Vu:Vv:(u@R>v@R>u>=0r>v>=0r>('+ineq('u','v')+'))',()=>all(p,'bScaleCut','uv',4));
    p.lemma('bScaleWitness','把一对非负内点放回乘积定义',
        '只要 k 严格小于 m 和 n 的乘积，这两个内点就能作见证。这里没有要求 k 自己非负。',
        [...both,'k@Q',pair('u','v','k')],'k@(u*v)',(u,v,a,b,k,h)=>{
            const one=p.exists('n',pair('u','v','k'),'n',h);
            const two=p.exists('m','En:('+pair('u','v','k')+')','m',one);
            return p.back(extend(p,'u','v','k',u,v,a,b),p.and(k,p.step('.|2',[two],'~0q<=k')));
        });
    p.lemma('bScaleNegative','负有理数总在非负实数的乘积中',
        '乘积定义的第一个分支已经足够，不必为零分割寻找非负内点。',
        [...both,'k@Q','~0q<=k'],'k@(u*v)',(u,v,a,b,k,h)=>
            p.back(extend(p,'u','v','k',u,v,a,b),p.and(k,p.step('.|1',[h],bounds('u','v','k')))));
    p.lemma('bScaleSign','非负实数的乘积非负','零分割中的每个有理数都是负数，因而属于乘积。把包含关系翻译成实数次序。',
        both,'u*v>=0r',(...h)=>{
            const all=p.all('k',()=>p.assume('k@0r',k=>p.use('bScaleNegative',...h,...p.split(p.to(p.spec(p.ax('bRzeroIn'),'k'),k),2))));
            return p.back(p.ax('d>=','u*v','0r'),p.back(p.call('dR<=',['0r','u*v'],p.ax('bRzero'),p.left(prod(p,'u','v',...h))),
                p.back(p.ax('d<','0r','k','u*v'),all)));
        });
}
function addition(p){
    realAddition(p);realCommutativity(p);realAddZero(p);
    p.lemma('bScaleGrow','加上非负实数后，原来的内点仍在和里',
        '先写成 u+0r。拆出的第二个见证属于零分割，因而也属于 v。第一个见证保持不动。',
        ['u@R','v@R','v>=0r','k@u'],'k@(u+v)',(u,v,b,h)=>{
            const entry=p.to(sum(p,'u','0r','k',u,p.ax('bRzero')),p.rw(p.sym(p.use('bRaddZero',u)),h));
            const all=p.to(p.ax('d<','0r','n','v'),p.use('bRnonneg',v,b));
            return p.take(p.right(entry),'m',e=>p.take(e,'n',t=>{
                const [i,j,eq]=p.split(t,3);
                return p.rw(p.sym(eq),addPair(p,['u','v','m','n'],u,v,i,p.mp(p.spec(all,'n'),j)));
            }));
        });
    p.lemma('bScaleSumSign','两个非负实数的和非负',
        '从 0r 到 u，再从 u 到 u+v，逐个传递内点。',
        both,'u+v>=0r',(u,v,a,b)=>{
            const sub=p.to(p.ax('d<','0r','k','u'),p.use('bRnonneg',u,a));
            const all=p.all('k',()=>p.assume('k@0r',h=>p.use('bScaleGrow',u,v,b,p.mp(p.spec(sub,'k'),h))));
            return p.back(p.ax('d>=','u+v','0r'),p.back(p.call('dR<=',['0r','u+v'],p.ax('bRzero'),p.use('bRadd',u,v)),
                p.back(p.ax('d<','0r','k','u+v'),all)));
        });
    p.lemma('bScaleSplit','把一个严格不等式分给两个加数',
        '已知 k<i+j。先在 k−j 与 i 之间取 t。于是 t<i 且 k−t<j，而 t+(k−t)=k 恰好等于原数。',
        ['u@R','v@R','i@Q','j@Q','k@Q',below('u','i'),below('v','j'),'~i+j<=k'],'k@(u+v)',(u,v,i,j,k,l,r,h)=>{
            const d=p.use('bQsub',k,j),restore=p.use('bQrestore',k,j);
            const lo=p.contra('i<=k-j',a=>[p.rw(restore,p.rw(p.use('bQaddComm',j,i),p.to(p.use('bQaddShift',i,d,j),a))),h]);
            return p.take(p.use('bQdense',d,i,lo),'t',s=>{
                const [t,x,y]=p.split(s,3),other=p.use('bQsub',k,t),back=p.use('bQrestore',k,t);
                const hi=p.contra('j<=k-t',a=>{
                    const le=p.rw(p.sym(restore),p.rw(back,p.rw(p.use('bQaddComm',t,j),p.to(p.use('bQaddShift',j,other,t),a))));
                    return [p.back(p.use('bQaddShift',t,d,j),le),x];
                });
                return p.rw(back,addPair(p,['u','v','t','k-t'],u,v,p.mp(p.spec(l,'t'),t,y),p.mp(p.spec(r,'k-t'),other,hi)));
            });
        });
}
const rhs='(u*v+u*r)',lhs='(u*(v+r))';
const inSum=(p,u,v,r,a,b,c)=>[u,p.use('bRadd',v,r),a,inst(p,'bScaleSumSign','uv',['v','r'],v,r,b,c)];
const part=(p,u,v,r,a,b,c)=>[prod(p,'u','v',u,v,a,b),prod(p,'u','r',u,r,a,c)];
const sign=(p,u,v,a,b)=>inst(p,'bScaleSign','uv',[u.text.slice(0,-2),v.text.slice(0,-2)],u,v,a,b);
const pack=(p,u,v,k,i,j,...h)=>inst(p,'bScaleWitness','uvkmn',[u,v,k,i,j],...h);
function forward(p){
    p.lemma('bScaleBelow','乘数的内点可以是负数',
        '取 u 的非负内点 i 和 v 的任意内点 j。若 j 非负，直接用 i、j 作见证。若 j 为负，ij≤0，所以小于 ij 的每个数都已属于乘积分割。',
        [...both,'i@u','0q<=i','j@v'],below('u*v','i*j'),(u,v,a,b,i,h,j)=>{
            const qi=inside(p,'u','i',u,i),qj=inside(p,'v','j',v,j);
            return p.all('w',()=>p.assume('w@Q',w=>p.assume('~i*j<=w',lt=>p.cases('0q<=j',
                ge=>pack(p,'u','v','w','i','j',u,v,a,b,w,p.and(i,j,h,ge,lt)),no=>{
                    const z=p.ax('bQzero'),rev=p.use('bRatReverse',z,qi,qj,le(p,qj,z,no),h);
                    const upper=p.rw(p.use('bQzeroMul',qj),p.to(p.ax('d>=','0q*j','i*j'),rev));
                    const neg=p.contra('0q<=w',ge=>[p.use('bQtrans',mul(p,qi,qj),z,w,upper,ge),lt]);
                    return inst(p,'bScaleNegative','uvk',['u','v','w'],u,v,a,b,w,neg);
                }))));
        });
    p.lemma('bScaleExpand','展开一个乘积见证',
        '把第二个因子写成 j+h。由有理数分配律，k<i(j+h) 就是 k<ij+ih。分别对 i、j 和 i、h 用 bScaleBelowForAllUVIJ，得到低于 ij 的点在第一个乘积分割中，低于 ih 的点在第二个乘积分割中。',
        [...three,'k@Q','i@u','0q<=i','j@v','h@r','~i*(j+h)<=k'],'k@'+rhs,(u,v,r,a,b,c,k,i,g,j,h,lt)=>{
            const x=inside(p,'u','i',u,i),y=inside(p,'v','j',v,j),z=inside(p,'r','h',r,h);
            const l=p.use('bScaleBelow',u,v,a,b,i,g,j),w=inst(p,'bScaleBelow','uvij',['u','r','i','h'],u,r,a,c,i,g,h);
            const [s,t]=part(p,u,v,r,a,b,c);
            return inst(p,'bScaleSplit','uvijk',['u*v','u*r','i*j','i*h','k'],p.left(s),p.left(t),
                mul(p,x,y),mul(p,x,z),k,l,w,p.rw(p.use('bQdist',x,y,z),lt));
        });
    p.lemma('bScaleOpen','拆出第二个因子的两个加数',
        '由 n∈v+r 取得 j∈v 和 h∈r。用 n=j+h 替换严格不等式中的 n。',
        [...three,'k@Q','i@u&d@(v+r)&0q<=i&0q<=d&~i*d<=k'],'k@'+rhs,(u,v,r,a,b,c,k,t)=>{
            const [i,n,g,,lt]=p.split(t,5);
            const pair=p.right(p.to(apply(p,p.ax('bRaddIn'),['v','r','d'],v,r),n));
            return p.take(pair,'j',e=>p.take(e,'h',z=>{
                const [j,h,eq]=p.split(z,3);
                return p.use('bScaleExpand',u,v,r,a,b,c,k,i,g,j,h,p.rw(eq,lt));
            }));
        });
    p.lemma('bScaleForward','证明左边的每个内点也在右边',
        '负数属于右边的非负分割。其余内点都能从左边的乘积拆出一对见证。',
        [...three,'k@'+lhs],'k@'+rhs,(u,v,r,a,b,c,h)=>{
            const args=[u,v,r,a,b,c],entry=extend(p,'u','v+r','k',...inSum(p,...args));
            const [k,reason]=p.split(p.to(entry,h),2);
            const [s,t]=part(p,...args).map(q=>p.left(q));
            return p.either(reason,no=>neg(p,rhs,'k',p.use('bRadd',s,t),
                inst(p,'bScaleSumSign','uv',['u*v','u*r'],s,t,sign(p,u,v,a,b),sign(p,u,r,a,c)),k,no),
                e=>p.take(e,'i',f=>p.take(f,'d',pair=>p.use('bScaleOpen',...args,k,pair))));
        });
}
const witness=(u,v,i,j,k)=>i+'@'+u+'&'+j+'@'+v+'&0q<='+i+'&0q<='+j+'&~'+i+'*'+j+'<='+k;
const first=witness('u','v','m','n','i'),second=witness('u','r','d','e','j');
function reverse(p){
    p.lemma('bScaleLow','把一个乘积中的内点放进较大的乘积',
        '若 j<0 就直接收入。否则取见证 m、n。把 n 从 v 移入 v+r，原来的严格不等式仍然可用。',
        [...three,'j@(u*v)'],'j@'+lhs,(u,v,r,a,b,c,h)=>{
            const [q,reason]=p.split(p.to(extend(p,'u','v','j',u,v,a,b),h),2),args=inSum(p,u,v,r,a,b,c);
            return p.either(reason,no=>inst(p,'bScaleNegative','uvk',['u','v+r','j'],...args,q,no),
                x=>p.take(x,'i',y=>p.take(y,'t',z=>{
                    const [i,t,g,d,lt]=p.split(z,5);
                    const n=inst(p,'bScaleGrow','uvk',['v','r','t'],v,r,c,t);
                    return pack(p,'u','v+r','j','i','t',...args,q,p.and(i,n,g,d,lt));
                })));
        });
    p.lemma('bScaleMinus','把负数加到一个乘积内点上',
        '先把 j 放入扩大后的乘积。由 i<0 得 i+j≤j，向下封闭性保证 i+j 也在里面。',
        [...three,'i@Q','~0q<=i','j@(u*v)'],'i+j@'+lhs,(u,v,r,a,b,c,i,x,h)=>{
            const q=inside(p,'u*v','j',p.left(prod(p,'u','v',u,v,a,b)),h);
            const lo=p.rw(p.use('bQzeroAdd',q),p.back(p.use('bQrightShift',i,p.ax('bQzero'),q),le(p,i,p.ax('bQzero'),x)));
            const y=p.use('bScaleLow',u,v,r,a,b,c,h);
            const real=p.left(prod(p,'u','v+r',...inSum(p,u,v,r,a,b,c)));
            const down=p.right(p.left(point(p,lhs,'j',real,y)));
            return p.mp(p.spec(down,'i+j'),add(p,i,q),lo);
        });
    p.lemma('bScalePlus','两组严格比较可以逐项相加',
        '要排除 x+y≤i+j，先由 i<x 得 i+y≤x+y。若假设成立，消去公共项 i 就会得到 y≤j。',
        ['i@Q','j@Q','x@Q','y@Q','~x<=i','~y<=j'],'~x+y<=i+j',(i,j,x,y,l,h)=>
            p.contra('x+y<=i+j',s=>{
                const lo=p.back(p.use('bQrightShift',i,x,y),le(p,i,x,l));
                return [p.back(p.use('bQaddShift',y,j,i),p.use('bQtrans',add(p,i,y),add(p,x,y),add(p,i,j),lo,s)),h];
            }));
    p.lemma('bScaleRaise','增大一对非负因子中的第一个',
        '若 m≤d，则 mn≤dn。于是 i<mn 仍能推出 i<dn。',
        ['i@Q','m@Q','n@Q','d@Q','0q<=m','0q<=n','~m*n<=i','m<=d'],'~d*n<=i',(i,m,n,d,a,b,h,l)=>{
            const upper=p.use('bQmono',m,n,d,n,a,b,l,same(p,n));
            return p.contra('d*n<=i',s=>[p.use('bQtrans',mul(p,m,n),mul(p,d,n),i,upper,s),h]);
        });
    p.lemma('bScaleCommon','让两个乘积共用同一个因子',
        'm 和 d 都是 u 的非负内点，取其中较大的一个 t。这样 i<tn，j<te，再把 tn+te 写成 t(n+e)。',
        [...three,'i@Q','j@Q',first,second],'i+j@'+lhs,(u,v,r,a,b,c,i,j,l,h)=>{
            const [m,n,g,f,lt]=p.split(l,5),[d,e,w,t,gt]=p.split(h,5);
            const qm=inside(p,'u','m',u,m),qn=inside(p,'v','n',v,n),qd=inside(p,'u','d',u,d),qe=inside(p,'r','e',r,e);
            const joined=addPair(p,['v','r','n','e'],v,r,n,e);
            const z=p.ax('bQzero'),plus=p.rw(p.use('bQzeroAdd',qe),p.back(p.use('bQrightShift',z,qn,qe),f));
            const nn=p.use('bQtrans',z,qe,add(p,qn,qe),t,plus);
            const combine=(name,q,hit,ge,x,y)=>{
                const less=inst(p,'bScalePlus','xy',[name+'*n',name+'*e'],i,j,mul(p,q,qn),mul(p,q,qe),x,y);
                const strict=p.rw(p.sym(p.use('bQdist',q,qn,qe)),less);
                return pack(p,'u','v+r','i+j',name,'n+e',...inSum(p,u,v,r,a,b,c),add(p,i,j),p.and(hit,joined,ge,nn,strict));
            };
            return p.either(p.use('bQtotal',qm,qd),
                s=>combine('d',qd,d,w,p.use('bScaleRaise',i,qm,qn,qd,g,f,lt,s),gt),
                s=>combine('m',qm,m,g,lt,inst(p,'bScaleRaise','imnd',['j','d','e','m'],j,qd,qe,qm,w,t,gt,s)));
        });
    p.lemma('bScaleSecond','处理第二个乘积的内点',
        '若 j 为负，把它加到 i 上，再交换两个加数。否则从第二个乘积取见证 d、e。',
        [...three,'i@Q','i@(u*v)','j@(u*r)',first],'i+j@'+lhs,(u,v,r,a,b,c,i,x,y,t)=>{
            const [j,reason]=p.split(p.to(extend(p,'u','r','j',u,r,a,c),y),2);
            return p.either(reason,no=>{
                const result=inst(p,'bScaleMinus','ij',['j','i'],u,v,r,a,b,c,j,no,x);
                return p.rw(p.use('bQaddComm',j,i),result);
            },s=>p.take(s,'d',f=>p.take(f,'e',h=>p.use('bScaleCommon',u,v,r,a,b,c,i,j,t,h))));
        });
    p.lemma('bScaleFirst','处理第一个乘积的内点',
        '若 i 为负，交换 v 和 r，直接把 i 加到 j 上。否则提取 m、n，再检查 j。',
        [...three,'i@(u*v)','j@(u*r)'],'i+j@'+lhs,(u,v,r,a,b,c,x,y)=>{
            const [i,reason]=p.split(p.to(extend(p,'u','v','i',u,v,a,b),x),2);
            return p.either(reason,no=>{
                const result=inst(p,'bScaleMinus','vr',['r','v'],u,r,v,a,c,b,i,no,y);
                return p.rw(p.use('bRaddComm',r,v),result);
            },s=>p.take(s,'m',f=>p.take(f,'n',h=>p.use('bScaleSecond',u,v,r,a,b,c,i,x,y,h))));
        });
    p.lemma('bScaleReverse','证明右边的每个内点也在左边',
        '把和的内点写成 i+j。其中 i 来自 u*v，j 来自 u*r。代回上一表的结论。',
        [...three,'k@'+rhs],'k@'+lhs,(u,v,r,a,b,c,h)=>{
            const args=[u,v,r,a,b,c];
            const [s,t]=part(p,...args).map(q=>p.left(q));
            return p.take(p.right(p.to(apply(p,p.ax('bRaddIn'),['u*v','u*r','k'],s,t),h)),'i',f=>p.take(f,'j',z=>{
                const [x,y,eq]=p.split(z,3);
                return p.rw(p.sym(eq),p.use('bScaleFirst',...args,x,y));
            }));
        });
    p.lemma('bScaleDist','由两个方向的包含得到分配律',
        '对每个 k 合并两条蕴含，再用集合外延性得到两个实数相等。',
        three,lhs+'='+rhs,(...h)=>p.call('.ext',['k',lhs,rhs],p.all('k',()=>p.iff(
            p.use('>bScaleForward',...h),p.use('>bScaleReverse',...h)))));
}
export function nonnegativeDistribution(p){
    if(p.fs.deductions.bRdistPositive)return;
    scale(p);addition(p);forward(p);reverse(p);
    p.lemma('bRdistPositive','代入三个非负实数','三个实数先分别给出类型，再依次给出非负性。',
        ['$x@R','$y@R','$z@R','$x>=0r','$y>=0r','$z>=0r'],'$x*($y+$z)=$x*$y+$x*$z',
        (...h)=>inst(p,'bScaleDist','uvr',['$x','$y','$z'],...h));
}
export function exercise2839(p){
    nonnegativeDistribution(p);
    return p.finish('收录非负实数的分配律','三个实数满足上一表的全部条件。',(...h)=>p.use('bRdistPositive',...h));
}

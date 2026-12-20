import {realZero,realSubtraction} from './additive.mjs';

import {rootInverses} from './root-squares.mjs';

// After integers, fractions, integerOrder, operations, order, sums, density
// and differences. The real cut calculations require dRn, dR<=, dR* and dR-.
// Only the last tables use the universally quantified definition dQ2R.
const zero=p=>p.ax('bQzero');
const same=(p,a)=>p.use('.|i',p.use('bQtotal',a,a));
const mul=(p,a,b)=>p.use('bQmul',a,b);
const swap=(p,a,b)=>p.use('bQmulComm',a,b);
const weak=(p,a,b,no)=>p.mp(p.to(p.ax('d|',pTerm(b)+'<='+pTerm(a),
    pTerm(a)+'<='+pTerm(b)),p.use('bQtotal',b,a)),no);
const pTerm=h=>h.text.slice(0,-2);
const nn=(p,a,b,first,second)=>{
    const n=zero(p),ref=same(p,n);
    return p.rw(p.use('bQzeroMul',n),p.use('bQmono',n,n,a,b,ref,ref,first,second),1);
};
const inst=(p,name,terms,...facts)=>p.mp(p.spec(p.ax(name),...terms),...facts);

export function strictMultiplication(p){
    if(p.fs.deductions.bQmulStrict)return;
    rootInverses(p);
    p.lemma('bEmbPositive','正的差乘正数仍为正',
        '设 h≥0 且 h≠0。若 hz≤0，非负性迫使 hz=0。取 z 的倒数 r，等式两边乘 r 得 h=0。',
        ['h@Q','z@Q','0q<=h','~h=0q','~z<=0q'],'~h*z<=0q',(h,z,lower,nz,pos)=>{
            const n=zero(p),bound=nn(p,h,z,lower,weak(p,n,z,pos));
            const inverse=p.use('bRootInverse',z,pos);
            return p.contra('h*z<=0q',back=>{
                const eq=p.use('bQanti',mul(p,h,z),n,back,bound);
                return [p.take(inverse,'r',data=>{
                    const r=p.left(p.left(data));
                    return p.trans(p.sym(p.use('bRootUndo',h,z,r,p.right(data))),
                        p.use('.=r*',eq,p.refl('r')),p.use('bQzeroMul',r));
                }),nz];
            });
        });
    p.lemma('bQmulStrict','严格不等式两边同乘正有理数',
        '设 h=y−x。由 x<y 得 h>0，故 hz>0。两边加上 xz，用分配律将 xz+hz 合并为 yz。这里 x 可以为负。',
        ['$x@Q','$y@Q','$z@Q','~$y<=$x','~$z<=0q'],'~$y*$z<=$x*$z',(x,y,z,lt,pos)=>{
            const [h,lower,nz]=p.split(p.use('bQgap',x,y,lt),3);
            const rule=p.step('v.Vcn',[p.ax('vv>>>>>bEmbPositive','h','z')],'#z');
            const strict=p.mp(p.spec(rule,'$y-$x','$z'),h,z,lower,nz,pos);
            const xz=mul(p,x,z),hz=mul(p,h,z);
            const shifted=p.to(p.use('.<>rn',p.use('bQaddShift',hz,zero(p),xz)),strict);
            const sum=p.trans(p.use('.=r+',swap(p,x,z),swap(p,h,z)),p.sym(p.use('bQdist',z,x,h)),
                p.use('.=r*',p.refl('$z'),p.use('bQrestore',y,x)),swap(p,z,y));
            const right=p.trans(p.use('bQaddComm',xz,zero(p)),p.use('bQzeroAdd',xz));
            return p.to(p.use('.<>rn',p.use('bZleCong',sum,right)),shifted);
        });
}

const higher=(p,x,y,k,xy,yk)=>p.contra(pTerm(y)+'<='+pTerm(k),back=>[
    p.use('bQtrans',x,y,k,xy,back),yk]);
const whole=(p,name,vars,n)=>p.ax('v'.repeat(vars.length)+'>'.repeat(n)+name,...vars);
const ray=u=>'{a@Q|a<='+u+'&~a='+u+'}';
const image=(p,u,q)=>inst(p,'bRayAll',[u],q);
const below=(p,u,k,q)=>inst(p,'bRayIn',[u,k],q);
const left=ray('u'),right=ray('v'),result=ray('u*v');
const pair=['u@Q','v@Q'],nonnegative=[...pair,'0q<=u','0q<=v'];
const data='m@'+left+'&n@'+right+'&0q<=m&0q<=n&~m*n<=k';
const exists='Em:En:('+data+')';
const product=left+'*'+right,goal=product+'='+result;
const rhs='k@'+result,lhs='k@('+product+')';

function interiors(p){
    const input='u@Q&v@Q&k@Q&0q<=u&0q<=v&0q<=k&~u*v<=k';
    const output='Et:(t@Q&0q<=t&~u<=t&~t*v<=k)';
    p.lemma('bEmbShrinkBy','用倒数找出第一个内点',
        '已知 0≤k<uv，且 vr=1、r≥0。若 u≤kr，同乘 v 得 uv≤k。故 kr<u，可以在两者之间取 t。给 kr<t 同乘正数 v，得到 k<tv。',
        [input,'~v<=0q','r@Q&0q<=r&v*r=1q'],output,(facts,pos,inv)=>{
            const [u,v,k,nu,nv,nk,lt]=p.split(facts,7),[r,nr,eq]=p.split(inv,3);
            const kr=mul(p,k,r),lower=nn(p,k,r,nk,nr);
            const undo=p.use('bRootUndo',k,r,v,p.trans(swap(p,r,v),eq));
            const gap=p.contra('u<=k*r',le=>[
                p.rw(undo,p.use('bQmono',u,v,kr,v,nu,nv,le,same(p,v)),-1),lt]);
            return p.take(p.use('bQdense',kr,u,gap),'t',entry=>{
                const [t,gt,inside]=p.split(entry,3);
                const nt=p.use('bQtrans',zero(p),kr,t,lower,weak(p,kr,t,gt));
                const strict=p.rw(undo,p.use('bQmulStrict',kr,t,v,gt,pos),-1);
                return p.step('.Ei',[p.and(t,nt,inside,strict)],'t');
            });
        });
    p.lemma('bEmbShrink','固定 v，把 u 换成较小的非负数',
        '若 v=0，则 uv=0，与 0≤k<uv 矛盾。故 v>0，可以取非负倒数 r。选出的 t 满足 0≤t<u，并且 tv 仍大于 k。',
        [input],output,facts=>{
            const [u,v,,,nv,nk,lt]=p.split(facts,7);
            const pos=p.contra('v<=0q',le=>{
                const eq=p.use('bQanti',v,zero(p),le,nv);
                const collapse=p.trans(swap(p,u,v),p.use('.=r*',eq,p.refl('u')),p.use('bQzeroMul',u));
                return [p.rw(p.sym(collapse),nk,1),lt];
            });
            return p.take(p.use('bRootInverse',v,pos),'r',inv=>p.use('bEmbShrinkBy',facts,pos,inv));
        });
    p.lemma('bEmbTwo','再把 v 换成内点 n',
        '先取 m<u 使 k<mv。交换因子，把同一结论用于 v、m，得到 n<v 且 k<nm。把两个严格上界分别换成下集的成员条件。',
        [input],exists,facts=>{
            const [u,v,k,,nv,nk]=p.split(p.left(facts),6);
            const rule=p.step('v.Vcn',[whole(p,'bEmbShrink','uvk',1)],'#v');
            return p.take(p.use('bEmbShrink',facts),'m',entry=>{
                const [m,lower,lt,gt]=p.split(entry,4);
                const other=p.and(v,m,k,nv,lower,nk,p.rw(swap(p,m,v),gt,1));
                const next=p.mp(p.spec(rule,'v','m','k'),other);
                return p.take(next,'n',last=>{
                    const [n,bound,smaller,larger]=p.split(last,4);
                    const left=p.back(below(p,'u','m',u),p.and(m,lt));
                    const right=p.back(below(p,'v','n',v),p.and(n,smaller));
                    const result=p.and(left,right,lower,bound,p.rw(swap(p,n,m),larger,1));
                    return p.step('.Ei',[p.step('.Ei',[result],'n')],'m');
                });
            });
        });
}

function endpoints(p){
    realZero(p);
    p.lemma('bEmbNonnegative','非负有理数嵌入后仍非负',
        '设 0≤u。每个 k<0 都满足 k<u，所以零的下集包含在 u 的下集中。按实数次序定义，这就是 Q2R(u)≥0r。',
        ['u@Q','0q<=u'],left+'>=0r',(u,nu)=>{
            const all=p.all('k',()=>p.assume('k@0r',at=>{
                const [k,neg]=p.split(p.to(p.spec(p.ax('bRzeroIn'),'k'),at),2);
                return p.back(below(p,'u','k',u),p.and(k,higher(p,zero(p),u,k,nu,neg)));
            }));
            const sub=p.back(p.ax('d<','0r','k',left),all);
            const le=p.back(p.use('<<dR<=',p.ax('bRzero'),image(p,'u',u)),sub);
            return p.back(p.ax('d>=',left,'0r'),le);
        });
}

export function nonnegativeEmbedding(p){
    if(p.fs.deductions.bEmbNonnegMul)return;
    strictMultiplication(p);
    endpoints(p);
    interiors(p);
    p.lemma('bEmbProductIn','读出非负实数乘积的内点',
        '用非负乘法的定义。负有理数自动属于乘积，其余点 k 需要两个非负内点 m、n 满足 k<mn。',
        nonnegative,'('+lhs+'<>(k@Q&(~0q<=k|'+exists+')))',(u,v,nu,nv)=>{
            const ge=p.mp(p.spec(whole(p,'bEmbNonnegative','u',2),'v'),v,nv);
            const eq=inst(p,'dR*1',[left,right],image(p,'u',u),image(p,'v',v),p.use('bEmbNonnegative',u,nu),ge);
            const pred='~0q<=z|'+exists.replace('<=k','<=z');
            const inside=p.spec(p.ax('vd{@|}','z','z','Q',pred),'k');
            return p.use('.<>t',p.use('.=r@',p.refl('k'),eq),inside);
        });
    p.lemma('bEmbBound','内点乘积不超过端点乘积',
        '由 0≤m<u、0≤n<v 得 mn≤uv。如果 uv≤k，便有 mn≤k，与见证条件 k<mn 矛盾。',
        [...pair,'k@Q',data],rhs,(u,v,k,entry)=>{
            const [i,j,lo,hi,lt]=p.split(entry,5);
            const [m,sm]=p.split(p.to(below(p,'u','m',u),i),2);
            const [n,sn]=p.split(p.to(below(p,'v','n',v),j),2);
            const le=p.use('bQmono',m,n,u,v,lo,hi,weak(p,m,u,sm),weak(p,n,v,sn));
            const uv=mul(p,u,v);
            return p.back(below(p,'u*v','k',uv),p.and(k,higher(p,mul(p,m,n),uv,k,le,lt)));
        });
    p.lemma('bEmbForward','乘积分割中的点都小于 uv',
        '若 k<0，由 uv≥0 得 k<uv。若 k 由一对内点给出，就用内点乘积的上界。',
        [...nonnegative,lhs],rhs,(u,v,nu,nv,entry)=>{
            const [k,cases]=p.split(p.to(p.use('bEmbProductIn',u,v,nu,nv),entry),2);
            const uv=mul(p,u,v),bound=nn(p,u,v,nu,nv);
            return p.either(cases,neg=>p.back(below(p,'u*v','k',uv),
                p.and(k,higher(p,zero(p),uv,k,bound,neg))),
                ex=>p.take(ex,'m',other=>p.take(other,'n',h=>p.use('bEmbBound',u,v,k,h))));
        });
    p.lemma('bEmbReverse','端点乘积以下的有理数都在乘积分割内',
        '已知 k<uv。若 k 非负，先后缩小两个因子，找出所需的 m、n。若 k 为负，直接用定义的第一项。',
        [...nonnegative,rhs],lhs,(u,v,nu,nv,entry)=>{
            const [k,lt]=p.split(p.to(below(p,'u*v','k',mul(p,u,v)),entry),2);
            const proof=p.cases('0q<=k',
                nk=>p.step('.|2',[p.use('bEmbTwo',p.and(u,v,k,nu,nv,nk,lt))],'~0q<=k'),
                neg=>p.step('.|1',[neg],exists));
            return p.back(p.use('bEmbProductIn',u,v,nu,nv),p.and(k,proof));
        });
    p.lemma('bEmbNonnegMul','非负有理端点的下集相乘',
        '任取 k，两个方向的包含关系说明它同时属于这两个下集，或同时不属于它们。由外延性得到下集相等。',
        nonnegative,goal,(...facts)=>p.call('.ext',['k',product,result],p.all('k',()=>p.iff(
            p.use('>bEmbForward',...facts),p.use('>bEmbReverse',...facts)))));
}

const neg=t=>'0q-'+t;
const sub=(p,q)=>p.use('bQsub',zero(p),q);

function negativeRay(p){
    realSubtraction(p);
    const diff='0r-'+left,opp=ray(neg('u'));
    const body='m@0r&n@Q\\'+left+'&k=m-n';
    const read=u=>inst(p,'bRsubIn',['0r',left,'k'],p.ax('bRzero'),image(p,'u',u));
    const outside=t=>p.spec(p.ax('bRcomplement'),left,t);
    p.lemma('bEmbNegTest','给 k 与 −u 的比较加回 u',
        '将 −u 写成 0−u。平移 u 后，k<−u 等价于 u+k<0。',
        ['u@Q','k@Q'],'(~0q-u<=k<>~0q<=u+k)',(u,k)=>{
            const shift=p.use('bQaddShift',sub(p,u),k,u);
            const eq=p.use('bZleCong',p.use('bQrestore',zero(p),u),p.refl('u+k'));
            return p.use('.<>rn',p.use('.<>t',shift,eq));
        });
    p.lemma('bEmbNegBound','从差的两个见证读出严格上界',
        '写 k=m−n，其中 m<0，n 在 u 的下集外，所以 u≤n。于是 u+k≤n+k=m<0，故 k<−u。',
        ['u@Q','k@Q',body],'k@'+opp,(u,k,h)=>{
            const [i,j,eq]=p.split(h,3);
            const [m,lt]=p.split(p.to(p.spec(p.ax('bRzeroIn'),'m'),i),2);
            const [n,miss]=p.split(p.to(outside('n'),j),2);
            const le=p.absurd('u<=n',gt=>[p.back(below(p,'u','n',u),p.and(n,gt)),miss]);
            const restore=p.trans(p.use('.=r+',p.refl('n'),eq),p.use('bQrestore',m,n));
            const upper=p.rw(restore,p.back(p.use('bQrightShift',u,n,k),le),-1);
            const strict=p.contra('0q<=u+k',ge=>[
                p.use('bQtrans',zero(p),p.use('bQadd',u,k),m,ge,upper),lt]);
            return p.back(below(p,neg('u'),'k',sub(p,u)),p.and(k,p.back(p.use('bEmbNegTest',u,k),strict)));
        });
    p.lemma('bEmbNegForward','零分割减去 u 的下集，所得点都小于 −u',
        '按实数减法的定义取出两个见证，再应用刚才的上界。',
        ['u@Q','k@('+diff+')'],'k@'+opp,(u,at)=>{
            const [k,ex]=p.split(p.to(read(u),at),2);
            return p.take(ex,'m',more=>p.take(more,'n',h=>p.use('bEmbNegBound',u,k,h)));
        });
    p.lemma('bEmbNegBack','用端点 u 作减数',
        '若 k<−u，取 m=u+k，n=u。此时 m 是零分割的内点，n 恰好落在 u 的下集外，且 m−n=k。',
        ['u@Q','k@'+opp],'k@('+diff+')',(u,at)=>{
            const [k,lt]=p.split(p.to(below(p,neg('u'),'k',sub(p,u)),at),2);
            const lower=p.to(p.use('bEmbNegTest',u,k),lt);
            const m=p.back(p.spec(p.ax('bRzeroIn'),'u+k'),p.and(p.use('bQadd',u,k),lower));
            const miss=p.contra('u@'+left,h=>[same(p,u),p.right(p.to(below(p,'u','u',u),h))]);
            const n=p.back(outside('u'),p.and(u,miss));
            const inner=p.exists('n','u+k@0r&n@Q\\'+left+'&k=(u+k)-n','u',p.and(m,n,p.sym(p.use('bQundo',u,k))));
            const ex=p.exists('m','En:('+body+')','u+k',inner);
            return p.back(read(u),p.and(k,ex));
        });
    p.lemma('bEmbNeg','嵌入保持相反数',
        '两个下集包含的有理数相同，因此 0r−Q2R(u)=Q2R(0q−u)。',
        ['u@Q'],diff+'='+opp,u=>p.call('.ext',['k',diff,opp],p.all('k',()=>p.iff(
            p.use('>bEmbNegForward',u),p.use('>bEmbNegBack',u)))));
}

function signs(p){
    p.lemma('bEmbOpposite','给有理数乘积换两次符号',
        '将 x(−y)+xy 合并成 x((−y)+y)=0。从等式两端减去 x(−y)，得到 0−x(−y)=xy。',
        ['$x@Q','$y@Q'],'0q-($x*(0q-$y))=$x*$y',(x,y)=>{
            const n=zero(p),ny=sub(p,y),part=mul(p,x,ny);
            const cancel=p.trans(p.use('bQaddComm',ny,y),p.use('bQrestore',n,y));
            const sum=p.trans(p.sym(p.use('bQdist',x,ny,y)),p.use('.=r*',p.refl('$x'),cancel),
                swap(p,x,n),p.use('bQzeroMul',x));
            return p.trans(p.use('bDiffEq',p.sym(sum),p.refl('$x*(0q-$y)')),p.use('bQundo',part,mul(p,x,y)));
        });
    function turn(first){
        const x=first?neg('u'):'u',y=first?'v':neg('v'),term='('+x+')*('+y+')';
        const changed=ray(x)+'*'+ray(y)+'='+ray(term);
        const id=first?'bEmbLeft':'bEmbRight';
        p.lemma(id,first?'把左因子的负号移到积外':'把右因子的负号移到积外',
            first?'若已知 −u 与 v 的下集相乘得到 −uv 的下集，按实数乘法定义在积外再取相反数，就回到 uv 的下集。':
                '按实数乘法定义，把 v 换成 −v，在积外再取相反数。嵌入保持相反数，所以只需化简有理数端点。',
            [...pair,changed],goal,(u,v,known)=>{
                const def=inst(p,'dR*2',[left,right],image(p,'u',u),image(p,'v',v));
                const minus=(t,q)=>p.mp(p.spec(whole(p,'bEmbNeg','u',1),t),q);
                const change=first?p.use('.=r*',minus('u',u),p.refl(right)):p.use('.=r*',p.refl(left),minus('v',v));
                const start=p.trans(first?p.left(def):p.right(def),p.use('bDiffEq',p.refl('0r'),p.trans(change,known)));
                const nx=first?sub(p,u):u,ny=first?v:sub(p,v);
                const endpoint=first?p.trans(p.use('bDiffEq',p.refl('0q'),swap(p,nx,v)),
                    p.use('bEmbOpposite',v,u),swap(p,v,u)):p.use('bEmbOpposite',u,v);
                const back=p.rw(endpoint,minus(term,mul(p,nx,ny)));
                return p.trans(start,back);
            });
    }
    turn(false);
    turn(true);
    const flip=(q,le)=>p.back(p.use('bDiffSign',zero(p),q),le);
    p.lemma('bEmbFirst','只要求第一个因子非负',
        '若 v≥0，直接使用非负情形。若 v≤0，就用 −v≥0 得到一条乘积等式，再把右因子换回 v。',
        [...pair,'0q<=u'],goal,(u,v,nu)=>{
            const rule=whole(p,'bEmbNonnegMul','uv',4);
            return p.either(p.use('bQtotal',zero(p),v),nv=>p.use('bEmbNonnegMul',u,v,nu,nv),le=>{
                const known=p.mp(p.spec(rule,'u',neg('v')),u,sub(p,v),nu,flip(v,le));
                return p.use('bEmbRight',u,v,known);
            });
        });
    p.lemma('bEmbRays','任意两个有理端点的下集相乘',
        '第二个因子的符号已经没有限制。若 u≤0，将上一表用于 −u 与 v，再换回左因子。',
        pair,goal,(u,v)=>{
            const rule=whole(p,'bEmbFirst','uv',3);
            return p.either(p.use('bQtotal',zero(p),u),nu=>p.use('bEmbFirst',u,v,nu),le=>{
                const known=p.mp(p.spec(rule,neg('u'),'v'),sub(p,u),v,flip(u,le));
                return p.use('bEmbLeft',u,v,known);
            });
        });
    p.lemma('bEmbRaysAll','概括两个端点',
        '保留 u、v 都是有理数的条件，得到可代入的下集乘法公式。',
        [],'Vu:Vv:(u@Q>v@Q>'+goal+')',()=>whole(p,'bEmbRays','uv',2));
}

export function embeddingProduct(p){
    if(p.fs.deductions.bQ2RMul)return;
    nonnegativeEmbedding(p);
    negativeRay(p);
    signs(p);
    p.lemma('bQ2RMulAll','将三个下集写回 Q2R',
        '对有理数 u、v 展开嵌入定义，用下集乘法公式合并，再将端点 uv 的下集写回 Q2R(uv)。',
        [],'Vu:Vv:(u@Q>v@Q>Q2R(u)*Q2R(v)=Q2R(u*v))',()=>{
            const def=p.ax('dQ2R'),rays=p.ax('bEmbRaysAll');
            return p.all('u',()=>p.all('v',()=>p.assume('u@Q',u=>p.assume('v@Q',v=>{
                const expand=(t,q)=>p.mp(p.spec(def,t),q);
                const factors=p.use('.=r*',expand('u',u),expand('v',v));
                const eq=p.mp(p.spec(rays,'u','v'),u,v);
                return p.trans(factors,eq,p.sym(expand('u*v',mul(p,u,v))));
            }))));
        });
    p.lemma('bQ2RMul','代入任意两个有理数','将内层量词换名后，依次代入 x、y。',
        ['$x@Q','$y@Q'],'Q2R($x)*Q2R($y)=Q2R($x*$y)',(x,y)=>{
            const rule=p.step('v.Vcn',[p.ax('bQ2RMulAll')],'#v');
            return p.mp(p.spec(rule,'$x','$y'),x,y);
        });
}

export function exercise2843(p){
    embeddingProduct(p);
    return p.finish('有理数嵌入保持乘法','取题面给出的两个有理数，应用前表的乘积等式。',(x,y)=>p.use('bQ2RMul',x,y));
}

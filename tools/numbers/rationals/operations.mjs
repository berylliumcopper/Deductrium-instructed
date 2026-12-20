import {denom,domain,den,makeDen} from './fractions.mjs';

const legal=['$a@Z','$b@'+denom,'$c@Z','$d@'+denom];
const pair=(a,b)=>'('+a+','+b+')';
const q=(a,b)=>'Q('+pair(a,b)+')';
const term=r=>r.text.slice(0,-2);
const asQ=(p,t,eq)=>p.rw(eq,p.refl('Q('+t+')'),-1);
function literalDen(p,n){
    const name=n>0?'+'+n:String(n),num=Math.abs(n);
    const nat=p.ax('.'+num+'@N'),zero=p.ax('apn1'),one=p.ax('.'+name+'@Z');
    const unequal=p.spec(p.ax('apn3'),String(num-1));
    const nz=p.contra(name+'=+0',eq=>{
        const cls=p.trans(p.sym(p.ax('dZ'+n)),eq,p.ax('dZ0'));
        const test=p.use('bZpairEq',n>0?nat:zero,n>0?zero:nat,zero,zero);
        const sum=p.to(test,cls);
        const collapse=p.trans(p.sym(p.ax('.'+num+'+0')),n>0?sum:p.sym(sum),p.ax('.0+0'));
        return [p.trans(p.sym(p.ax('d'+num)),collapse),unequal];
    });
    return makeDen(p,one,nz);
}
export function twoSigns(p){
    return p.finish('比较两个有符号的分数','分母 +2 和 −4 都非零。两边交叉相乘都得到 −4，可以用分数相等的判据。',()=>{
        const test=p.use('bQeq',p.ax('.+1@Z'),literalDen(p,2),p.ax('.-2@Z'),literalDen(p,-4));
        return p.back(test,p.trans(p.ax('.+1*-4'),p.sym(p.ax('.+2*-2'))));
    });
}

export function representatives(p,facts,fn){
    const raw=p.trans(p.ax('dQ'),p.ax('.{|@}cn','x','#t',domain,'Q(x)'));
    const entries=facts.map(fact=>{
        const value=term(fact);
        const member=p.to(p.use('.=r@',p.refl(value),raw),fact);
        return p.to(p.ax('d{|@}',value,'#t',domain,'Q(#t)'),member);
    });
    function select(...chosen){
        const i=chosen.length;
        if(i===facts.length)return fn(...chosen);
        const name=['#t','#s','#r'][i];
        return p.take(entries[i],name,entry=>{
            const data=p.to(p.ax('.X',name,'Z',denom),p.left(entry));
            const [num,valid]=p.split(p.right(data),2);
            const eq=p.trans(p.sym(asQ(p,name,p.left(data))),p.right(entry));
            return select(...chosen,{num,valid,eq,a:'Pr1('+name+')',b:'Pr2('+name+')'});
        });
    }
    return select();
}

export function operations(p){
    const times=(x,y)=>p.use('.=r*',x,y),plus=(x,y)=>p.use('.=r+',x,y);
    const mul=(x,y)=>p.use('bZmul',x,y);
    p.lemma('bQin','合法数对给出有理数','Q 是取等价类这一映射的像集。要证明一个类在其中，把它的代表当作原像即可。',
        legal.slice(0,2),'Q(($a,$b))@Q',(x,y)=>{
            const t='($a,$b)',target='Q('+t+')';
            const image=p.trans(p.ax('dQ'),p.ax('.{|@}cn','x','#t',domain,'Q(x)'));
            const inside=p.exists('#t','#t@'+domain+'&Q(#t)='+target,t,p.and(p.use('.Xi',x,y),p.refl(target)));
            return p.back(p.use('.=r@',p.refl(target),image),p.back(p.ax('d{|@}',target,'#t',domain,'Q(#t)'),inside));
        });
    p.lemma('bDenOne','整数一可以作分母','若 +1=+0，比较两对自然数会得到 S(0)=0。',[],'+1@'+denom,()=>literalDen(p,1));
    for(const [n,word] of [[0,'zero'],[1,'one']]){
        p.lemma('bQ'+word,'有理数'+(n?'一':'零')+'的代表','把整数分子与分母 +1 配对，确认这个常量属于 Q。',[],n+'q@Q',()=>
            p.rw(p.sym(p.ax('dQ'+n)),p.use('bQin',p.ax('.+'+n+'@Z'),p.ax('bDenOne'))));
    }
    for(const op of ['*','+']){
        const prod=op==='*',label=prod?'乘':'加',suffix=prod?'Mul':'Add';
        const num=prod?'$a*$c':'$a*$d+$c*$b',out='Q(('+num+',$b*$d))';
        const target='Q(($a,$b))'+op+'Q(($c,$d))';
        p.lemma('bQpair'+suffix,'把分数'+label+'法写成坐标公式','分别检验两对坐标，再把定义中的四个投影化成分子和分母。',
            legal,target+'='+out,(x,y,z,w)=>{
                const def=p.call('dQ'+op,['($a,$b)','($c,$d)'],p.use('.Xi',x,y),p.use('.Xi',z,w));
                const a=p.fst('$a','$b'),b=p.snd('$a','$b'),c=p.fst('$c','$d'),d=p.snd('$c','$d');
                const numerator=prod?times(a,c):plus(times(a,d),times(c,b));
                return p.rw(p.use('.=r()',numerator,times(b,d)),def,-1);
            });
        p.lemma('bQclosed'+suffix,'在代表上检验'+label+'法封闭','所得分子是整数，分母是两个非零整数的积。把这两个条件合在一起，就能重新得到 Q 的成员。',
            legal,'('+target+')@Q',(x,y,z,w)=>{
                const numerator=prod?mul(x,z):p.use('bZadd',mul(x,den(p,'$d',w)[0]),mul(z,den(p,'$b',y)[0]));
                const member=p.use('bQin',numerator,p.use('bDenMul',y,w));
                return p.rw(p.sym(p.use('bQpair'+suffix,x,y,z,w)),member);
            });
        p.lemma(prod?'bQmul':'bQadd','任意有理数相'+label+'仍在 Q 中','用 bReadQ 读出两个分数的分子和非零分母。将这四个条件代入 bQclosed'+suffix+'ForAllABCD，再用代表等式换回 x、y。',
            ['$x@Q','$y@Q'],'($x'+op+'$y)@Q',(x,y)=>representatives(p,[x,y],(u,v)=>
                p.rw((prod?times:plus)(u.eq,v.eq),p.use('bQclosed'+suffix,u.num,u.valid,v.num,v.valid))));
    }
    p.lemma('bQmulOne','有理数乘一','乘以 1/1，分子和分母各乘一个整数一，原分数不变。',['$x@Q'],'$x*1q=$x',
        x=>representatives(p,[x],u=>{
            const [b]=den(p,u.b,u.valid),one=p.ax('.+1@Z');
            const simplify=t=>p.trans(p.use('bZcomm',t,one),p.use('bZoneMul',t));
            const product=p.use('bQpairMul',u.num,u.valid,one,p.ax('bDenOne'));
            const change=p.use('.=r()',simplify(u.num),simplify(b));
            return p.trans(times(p.sym(u.eq),p.ax('dQ1')),p.rw(change,product,-1),u.eq);
        }));
    p.lemma('bQzeroMul','零乘有理数','乘积的分子是零，合法分母可以变化。用交叉相乘把结果写回 0q。',['$x@Q'],'0q*$x=0q',
        x=>representatives(p,[x],u=>{
            const zero=p.ax('.+0@Z'),one=p.ax('.+1@Z'),valid=p.ax('bDenOne');
            const product=p.use('bQpairMul',zero,valid,u.num,u.valid);
            const bottom=p.use('bDenMul',valid,u.valid);
            const [d]=den(p,'+1*'+u.b,bottom);
            const eq=p.trans(p.use('bZzeroMul',one),p.sym(p.use('bZzeroMul',d)),p.use('bZcomm',zero,d));
            const cls=p.back(p.use('bQeq',zero,bottom,zero,valid),eq);
            return p.trans(times(p.ax('dQ0'),p.sym(u.eq)),p.rw(p.use('bZzeroMul',u.num),product,-1),cls,p.sym(p.ax('dQ0')));
        }));
}

export function inverse(p){
    p.lemma('bInvNum','非零分数的分子非零','假定 a=0。把 a/b 与 0/1 交叉相乘，两个乘积都等于零，这与分数本身非零矛盾。',
        [...legal.slice(0,2),'~Q(($a,$b))=0q'],'$a@'+denom,(x,y,nonzero)=>{
            const [b]=den(p,'$b',y),zero=p.ax('.+0@Z'),one=p.ax('.+1@Z');
            const test=p.use('bQeq',x,y,zero,p.ax('bDenOne'));
            return makeDen(p,x,p.contra('$a=+0',eq=>{
                const prod=p.trans(p.use('.=r*',eq,p.refl('+1')),p.use('bZzeroMul',one),
                    p.sym(p.use('bZzeroMul',b)),p.use('bZcomm',zero,b));
                return [p.trans(p.back(test,prod),p.sym(p.ax('dQ0'))),nonzero];
            }));
        });
    p.lemma('bInvPair','交换分子和分母','a、b 都非零。两分数相乘得到 ab/ba，利用交换律把它写成一。',
        [...legal.slice(0,2),'~Q(($a,$b))=0q'],'Q(($a,$b))*Q(($b,$a))=1q',(x,y,nz)=>{
            const [b]=den(p,'$b',y),valid=p.use('bInvNum',x,y,nz),one=p.ax('.+1@Z');
            const product=p.use('bQpairMul',x,y,b,valid);
            const ab=p.use('bZmul',x,b),bottom=p.use('bDenMul',y,valid);
            const test=p.use('bQeq',ab,bottom,one,p.ax('bDenOne'));
            const eq=p.use('.=r*',p.use('bZcomm',x,b),p.refl('+1'));
            return p.trans(product,p.back(test,eq),p.sym(p.ax('dQ1')));
        });
    p.lemma('bInvAny','给任意非零有理数找逆元','从 Q 的像集定义选一个代表 (a,b)。取 Q((b,a)) 作 y，消去代表选择时引入的临时变量。',
        ['x@Q\\{0q}'],'Ey:x*y=1q',fact=>{
            const set=p.to(p.use('.=r@',p.refl('x'),p.ax('d\\','Q','x','{0q}')),fact);
            const [x,ns]=p.split(p.to(p.ax('d{@|}','x','Q','~x@{0q}'),set),2);
            const ne=p.to(p.use('.<>rn',p.ax('d{.}','x','0q')),ns);
            return representatives(p,[x],u=>{
                const nz=p.back(p.use('.<>rn',p.use('.=r=',u.eq,p.refl('0q'))),ne);
                const prod=p.rw(u.eq,p.use('bInvPair',u.num,u.valid,nz),1);
                return p.exists('y','x*y=1q',q(u.b,u.a),prod);
            });
        });
    if(p.q.sourceLine!==2804)return;
    return p.finish('对 x 作全称概括','撤去 x 属于非零有理数集的假设，再概括 x。',()=>p.ax('v>bInvAny','x'));
}

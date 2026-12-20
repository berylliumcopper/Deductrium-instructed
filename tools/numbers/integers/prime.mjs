export function prime(p){
    const pair=['$a@N','$b@N'],triple=[...pair,'$c@N'];
    const zero=()=>p.ax('apn1');
    const succ=(term,nt)=>p.mp(p.spec(p.ax('apn2'),term),nt);
    const product=(left,right,nl,nr)=>p.call('.*@N',[left,right],nl,nr);
    const leSum=(left,right,nl,nr)=>p.call('.<=+',[left,right],nl,nr);
    function pred(term,nt,pos,fn){
        if(!term.startsWith('$'))return p.take(p.mp(p.spec(p.ax('.pred'),term),nt,pos),'#w',fact=>fn(p.left(fact),p.right(fact)));
        const rule=p.all('#u',()=>p.assume('#u@N',nu=>p.assume('~#u=0',nonzero=>
            p.step('.Ecn',[p.mp(p.spec(p.ax('.pred'),'#u'),nu,nonzero)],'#w'))));
        return p.take(p.mp(p.spec(rule,term),nt,pos),'#w',fact=>fn(p.left(fact),p.right(fact)));
    }
    function relation(op,left,right,nl,nr){
        const sign=op==='+'?'<=':'/|';
        if(!left.startsWith('$'))return p.mp(p.spec(p.ax('d'+sign),left,right),nl,nr);
        const rule=p.all('#u',()=>p.all('#v',()=>p.assume('#u@N',nu=>p.assume('#v@N',nv=>
            p.use('.<>t',p.mp(p.spec(p.ax('d'+sign),'#u','#v'),nu,nv),
                p.ax('.Ecn<>','z',`z@N&#u${op}z=#v`,'#w'))))));
        return p.mp(p.spec(rule,left,right),nl,nr);
    }
    function unpack(op,left,right,nl,nr,fact,binder,fn){
        const exists=p.to(relation(op,left,right,nl,nr),fact);
        return p.take(exists,binder,body=>fn(p.left(body),p.right(body)));
    }
    function divides(left,right,nl,nr,term,nt,eq){
        const exists=p.exists('z',`z@N&${left}*z=${right}`,term,p.and(nt,eq));
        return p.back(relation('*',left,right,nl,nr),exists);
    }
    p.lemma('bPrZero','零是下界','把自然数写成零加上它自己。',['$a@N'],'0<=$a',na=>
        p.rw(p.call('.0+',['$a'],na),leSum('0','$a',zero(),na)));
    p.lemma('bPrLess','添上正数后严格增大','把非零加数写成后继，应用加法的严格不等式。',
        [...pair,'~$b=0'],'~($a+$b)<=$a',(na,nb,pos)=>pred('$b',nb,pos,(eq,nw)=>
            p.rw(p.sym(eq),p.call('.+n<=',['$a','#w'],na,nw))));
    p.lemma('bPrNext','相邻自然数之间没有空隙','若 b 比 a 多了非零的一段，把这段写成后继，就有 S(a)≤b。',
        [...pair,'$a<=$b','~S($a)<=$b'],'$a=$b',(na,nb,le,lt)=>
            unpack('+','$a','$b',na,nb,le,'#r',(nr,eq)=>p.cases('#r=0',empty=>
                p.trans(p.sym(p.call('d+1',['$a'],na)),p.rw(empty,eq)),pos=>
                pred('#r',nr,pos,(next,nw)=>{
                    const total=p.trans(p.call('.S+',['$a','#w'],na,nw),p.sym(p.call('d+2',['$a','#w'],na,nw)),p.rw(next,eq));
                    return p.step('.m',[p.rw(total,leSum('S($a)','#w',succ('$a',na),nw)),lt],'$a=$b');
                }))));
    // Work with ordinary a,b,c in the local proof. A schematic replacement
    // inside an equality could otherwise leave a free witness. Record the
    // universally quantified rule once, just as for the integer lemmas.
    function general(name,title,why,inputs,goal,fn){
        const vars=[...new Set(inputs.join(' ').match(/\$[a-z]+/g))];
        const body=inputs.map(term=>'('+term.replaceAll('$','')+')').join('&');
        p.sheet(name+'Direct',title,why,[body],goal.replaceAll('$',''),joint=>fn(...p.split(joint,inputs.length)));
        p.sheet(name,title,why,inputs,goal,(...facts)=>{
            let all=p.ax('v'.repeat(vars.length)+'>'+name+'Direct',...vars.map(v=>v.slice(1)));
            for(let j=1;j<vars.length;j++)all=p.step('v'.repeat(j)+'.Vcn',[all],'#'+j);
            return p.mp(p.spec(all,...vars),p.and(...facts));
        });
    }
    general('bPrMono','同乘自然数保序','若 a+r=b，分配律给出 ca+cr=cb。',
        [...triple,'$a<=$b'],'$c*$a<=$c*$b',(na,nb,nc,le)=>unpack('+','a','b',na,nb,le,'#r',(nr,eq)=>{
            const order=leSum('(c*a)','(c*#r)',product('c','a',nc,na),product('c','#r',nc,nr));
            return p.rw(eq,p.rw(p.sym(p.call('.*+d',['c','a','#r'],nc,na,nr)),order));
        }));
    p.lemma('bPrCancel','约去正因子','已知 ca=cb，先交换两个积的因子，得到 ac=bc。用整数章已经证明的 bZnatCancelForAllABC 消去末尾的 c。这里用的是自然数消去律，c≠0 不能省。',
        [...triple,'~$c=0','$c*$a=$c*$b'],'$a=$b',(na,nb,nc,pos,eq)=>{
            const swapped=p.trans(p.use('<<.*s',na,nc),eq,p.use('<<.*s',nc,nb));
            return p.use('bZnatCancel',na,nb,nc,pos,swapped);
        });
    general('bPrUnit','乘一不变','把 1 写成零的后继，再用乘法递推式。',['$a@N'],'$a*1=$a',na=>{
        const expand=p.rw(p.sym(p.ax('d1')),p.call('d*2',['a','0'],na,zero()));
        return p.trans(p.rw(p.call('d*1',['a'],na),expand),p.call('.0+',['a'],na));
    });
    general('bPrDiff','两个倍数的差仍是倍数','设 a=cj，a+b=ck。若 k≤j，则 a+b≤a，只能有 b=0。若 j≤k，写 k=j+r，消去 a 就得到 b=cr。',
        [...triple,'$c/|$a','$c/|($a+$b)'],'$c/|$b',(na,nb,nc,first,both)=>{
            const total=p.call('.+@N',['a','b'],na,nb);
            return unpack('*','c','a',nc,na,first,'#j',(nj,part)=>
                unpack('*','c','(a+b)',nc,total,both,'#k',(nk,whole)=>{
                    const cancel=(term,nt,eq)=>p.call('.+e',[term,'b','a'],nt,nb,na,
                        p.trans(p.call('.+s',[term,'a'],nt,na),eq,p.call('.+s',['a','b'],na,nb)));
                    return p.either(p.call('.<=|>=',['#k','#j'],nk,nj),le=>{
                        const reverse=p.rw(part,p.rw(whole,p.use('bPrMono',nk,nj,nc,le)));
                        const same=p.call('.<=s',['a','(a+b)'],na,total,leSum('a','b',na,nb),reverse);
                        const empty=cancel('0',zero(),p.trans(p.call('d+1',['a'],na),same));
                        return divides('c','b',nc,nb,'0',zero(),p.trans(p.call('d*1',['c'],nc),empty));
                    },le=>unpack('+','#j','#k',nj,nk,le,'#r',(nr,eq)=>{
                        const expanded=p.call('.*+d',['c','#j','#r'],nc,nj,nr);
                        const rest=cancel('(c*#r)',product('c','#r',nc,nr),p.trans(p.sym(p.rw(part,expanded)),p.rw(p.sym(eq),whole)));
                        return divides('c','b',nc,nb,'#r',nr,rest);
                    }));
                }));
        });
    general('bPrAdd','给倍数再加一次除数','若 br=a，则 b·S(r)=a+b。',
        [...pair,'$b/|$a'],'$b/|($a+$b)',(na,nb,fact)=>unpack('*','b','a',nb,na,fact,'#r',(nr,eq)=>
            divides('b','(a+b)',nb,p.call('.+@N',['a','b'],na,nb),'S(#r)',succ('#r',nr),p.rw(eq,p.call('d*2',['b','#r'],nb,nr)))));
    const hit=term=>`h/|(a*${term})`;
    const positive=term=>`(~${term}=0&${hit(term)})`;
    const multiple=term=>`(${hit(term)}>d/|${term})`;
    const avoid=term=>`~${positive(term)}`;
    const impossible=term=>`(Va:(a@N>(~${term}=0>~a*a=h*(${term}*${term}))))`;
    const below=(prop,limit)=>`(Vt:(t@N>(~${limit}<=t>${prop('t')})))`;
    const premise=prop=>`Vn:(n@N>(${below(prop,'n')}>${prop('n')}))`;
    function strong(name,title,prop){
        p.lemma(name,title,'用皮亚诺归纳法证明界内的每个数都满足结论。界从 x 增到 S(x) 时，唯一新增的数是 x。',
            [premise(prop)],`Vn:(n@N>${prop('n')})`,step=>{
                const base=p.all('t',()=>p.assume('t@N',nt=>p.assume('~0<=t',lt=>p.step('.m',[p.use('bPrZero',nt),lt],prop('t')))));
                const next=p.all('x',()=>p.assume('x@N',nx=>p.assume(below(prop,'x'),ih=>{
                    const at=p.mp(p.spec(step,'x'),nx,ih);
                    return p.all('t',()=>p.assume('t@N',nt=>p.assume('~S(x)<=t',lt=>p.cases('x<=t',le=>
                        p.rw(p.use('bPrNext',nx,nt,le,lt),at),less=>p.mp(p.spec(ih,'t'),nt,less)))));
                })));
                const bounds=p.mp(p.ax('apn5',below(prop,'k'),'k'),base,next);
                return p.all('n',()=>p.assume('n@N',nn=>p.mp(p.spec(step,'n'),nn,p.mp(p.spec(bounds,'n'),nn))));
            });
    }
    strong('bPrStrongDiv','强归纳：逐次减去最小正数',multiple);
    strong('bPrStrongHit','强归纳：排除正的乘数',avoid);
    strong('bPrStrongDen','强归纳：排除正分母',impossible);
    p.lemma('bPrMinimal','最小正乘数整除所有可用的乘数','固定 a，考察满足 h 整除 an 的自然数 n。若 d 是其中最小的正数，正的 n 就可写成 d+r。由 h 同时整除 ad 和 an 得 h 整除 ar，再对 r 用归纳假设。',
        ['h@N','a@N','d@N',below(avoid,'d'),positive('d')],`Vn:(n@N>${multiple('n')})`,(nh,na,nd,min,good)=>{
            const [pos,first]=p.split(good,2);
            const step=p.all('n',()=>p.assume('n@N',nn=>p.assume(below(multiple,'n'),ih=>p.assume(hit('n'),both=>
                p.cases('n=0',empty=>divides('d','n',nd,nn,'0',zero(),p.trans(p.call('d*1',['d'],nd),p.sym(empty))),nonzero=>{
                    const bound=p.absurd('d<=n',less=>[p.and(nonzero,both),p.mp(p.spec(min,'n'),nn,less)]);
                    return unpack('+','d','n',nd,nn,bound,'r',(nr,total)=>{
                        const dist=p.call('.*+d',['a','d','r'],na,nd,nr);
                        const expanded=p.rw(dist,p.rw(p.sym(total),both));
                        const rest=p.use('bPrDiff',product('a','d',na,nd),product('a','r',na,nr),nh,first,expanded);
                        const swapped=p.trans(p.call('.+s',['r','d'],nr,nd),total);
                        const smaller=p.rw(swapped,p.use('bPrLess',nr,nd,pos));
                        const part=p.mp(p.spec(ih,'r'),nr,smaller,rest);
                        return p.rw(swapped,p.use('bPrAdd',nr,nd,part));
                    });
                })))));
            return p.use('bPrStrongDiv',step);
        });
    p.lemma('bPrFactor','最小正乘数只能是 1 或素数本身','h 本身就是可用的乘数，因为 ah=ha。于是 d 整除 h。把 d 和商代入素数定义，排除另外的因子。',
        ['h@N','Prime(h)','a@N','d@N',`Vn:(n@N>${multiple('n')})`],'d=1|d=h',(nh,primeH,na,nd,all)=>{
            const self=divides('h','(a*h)',nh,product('a','h',na,nh),'a',na,p.call('.*s',['h','a'],nh,na));
            const factor=p.mp(p.spec(all,'h'),nh,self);
            const noOther=p.right(p.to(p.spec(p.ax('dPrime'),'h'),primeH));
            return p.cases('d=1',unit=>p.step('.|1',[unit],'d=h'),notUnit=>{
                const same=p.absurd('d=h',different=>{
                    const witness=p.step('.Ecn',[p.to(relation('*','d','h',nd,nh),factor)],'y');
                    const other=p.exists('x','x@N&~x=1&~x=h&Ey:(y@N&x*y=h)','d',p.and(nd,notUnit,different,witness));
                    return [other,noOther];
                });
                return p.step('.|2',[same],'d=1');
            });
        });
    p.lemma('bPrSquare','素数整除平方就整除底数','假设 h 不整除 a。若 a 非零且 h 整除 a²，a 就是可用的正乘数。取最小的 d：若 d=1，则 h 整除 a；若 d=h，由 d 整除 a 也得到同一矛盾。',
        ['h@N','Prime(h)','a@N',hit('a')],'h/|a',(nh,primeH,na,sq)=>p.cases('a=0',empty=>
            divides('h','a',nh,na,'0',zero(),p.trans(p.call('d*1',['h'],nh),p.sym(empty))),pos=>
            p.absurd('h/|a',no=>{
                const step=p.all('d',()=>p.assume('d@N',nd=>p.assume(below(avoid,'d'),min=>p.contra(positive('d'),good=>{
                    const all=p.use('bPrMinimal',nh,na,nd,min,good);
                    const options=p.use('bPrFactor',nh,primeH,na,nd,all);
                    const result=p.either(options,unit=>p.rw(p.use('bPrUnit',na),p.rw(unit,p.right(good))),
                        same=>p.rw(same,p.mp(p.spec(all,'a'),na,sq)));
                    return [result,no];
                }))));
                const none=p.use('bPrStrongHit',p.step('.Vcn',[step],'n'));
                return [p.and(pos,sq),p.mp(p.spec(none,'a'),na)];
            })));
    const primeData=['h@N','Prime(h)','h>=2'];
    const one=()=>p.rw(p.sym(p.ax('d1')),succ('0',zero()));
    const two=()=>p.rw(p.sym(p.ax('d2')),succ('1',one()));
    const lower=bound=>p.to(p.ax('d>=','h','2'),bound);
    p.lemma('bPrPositive','大于等于二的数非零','若 h 为零，便有 2≤0，从而 2=0，与后继非零矛盾。',
        ['h@N','h>=2'],'~h=0',(nh,bound)=>p.contra('h=0',empty=>{
            const eq=p.call('.<=s',['2','h'],two(),nh,lower(bound),p.rw(p.sym(empty),p.use('bPrZero',two()),1));
            return [p.trans(p.sym(p.ax('d2')),eq,empty),p.spec(p.ax('apn3'),'1')];
        }));
    p.lemma('bPrReduce','约掉一份素因子','将 a=hc 代入 a²=hn²。用结合律和交换律把左边写成 h·(h·c²)，再消去 h。',
        ['h@N','h>=2','a@N','n@N','c@N','h*c=a','a*a=h*(n*n)'],'n*n=h*(c*c)',(nh,bound,na,nn,nc,factor,eq)=>{
            const cc=product('c','c',nc,nc),hc=product('h','c',nh,nc);
            const inner=p.trans(p.rw(p.call('.*s',['h','c'],nh,nc),p.refl('c*(h*c)'),-1),
                p.sym(p.call('.*a',['c','c','h'],nc,nc,nh)),p.call('.*s',['(c*c)','h'],cc,nh));
            const expand=p.rw(inner,p.call('.*a',['h','c','(h*c)'],nh,nc,hc));
            const same=p.trans(p.sym(p.rw(p.sym(factor),eq)),expand);
            return p.use('bPrCancel',product('n','n',nn,nn),product('h','(c*c)',nh,cc),nh,p.use('bPrPositive',nh,bound),same);
        });
    p.lemma('bPrSmaller','新分母严格变小','n²=hc² 且 n 非零，所以 c 非零。若 n≤c，则 n²≤nc≤c²。另一方面，h≥2 给出 n²≥c²+c²，矛盾。',
        ['h@N','h>=2','n@N','~n=0','c@N','n*n=h*(c*c)'],'~c=0&~n<=c',(nh,bound,nn,pos,nc,eq)=>{
            const cc=product('c','c',nc,nc),sq=product('n','n',nn,nn);
            const nonzero=p.contra('c=0',empty=>{
                const vanish=p.trans(p.rw(empty,eq),p.rw(p.sym(p.call('d*1',['0'],zero())),p.call('d*1',['h'],nh),1));
                return [vanish,p.call('.*n=0',['n','n'],nn,nn,pos,pos)];
            });
            const smaller=p.contra('n<=c',le=>{
                const first=p.use('bPrMono',nn,nc,nn,le);
                const second=p.rw(p.call('.*s',['c','n'],nc,nn),p.use('bPrMono',nn,nc,nc,le));
                const upper=p.use('.<=t',sq,product('n','c',nn,nc),cc,first,second);
                const twice=p.rw(p.use('bPrUnit',cc),p.rw(p.sym(p.ax('d2')),p.call('d*2',['(c*c)','1'],cc,one())));
                const right=p.trans(p.call('.*s',['(c*c)','h'],cc,nh),p.sym(eq));
                const bottom=p.rw(right,p.rw(twice,p.use('bPrMono',two(),nh,cc,lower(bound))));
                const sum=p.call('.+@N',['(c*c)','(c*c)'],cc,cc);
                return [p.use('.<=t',sum,sq,cc,bottom,upper),p.use('bPrLess',cc,cc,p.call('.*n=0',['c','c'],nc,nc,nonzero,nonzero))];
            });
            return p.and(nonzero,smaller);
        });
    p.lemma('bPrDesc','把反例变成更小的反例','若 a²=hn²，则素数 h 整除 a²，也整除 a。写 a=hc，得到 n²=hc²。此时 n 成了分子，c 成了更小的正分母，恰好可以用归纳假设。',
        [...primeData,'n@N',below(impossible,'n')],impossible('n'),(nh,primeH,bound,nn,ih)=>
            p.all('a',()=>p.assume('a@N',na=>p.assume('~n=0',pos=>p.contra('a*a=h*(n*n)',eq=>{
                const sq=divides('h','(a*a)',nh,product('a','a',na,na),'(n*n)',product('n','n',nn,nn),p.sym(eq));
                const factor=p.use('bPrSquare',nh,primeH,na,sq);
                const denied=unpack('*','h','a',nh,na,factor,'c',(nc,fact)=>{
                    const reduced=p.use('bPrReduce',nh,bound,na,nn,nc,fact,eq);
                    const [nonzero,less]=p.split(p.use('bPrSmaller',nh,bound,nn,pos,nc,reduced),2);
                    const all=p.mp(p.spec(ih,'c'),nc,less);
                    const no=p.mp(p.spec(all,'n'),nn,nonzero);
                    return p.step('.m',[reduced,no],'~a*a=h*(n*n)');
                });
                return [eq,denied];
            })))));
    p.lemma('bPrAll','排除所有正分母','对分母 n 作强归纳。归纳命题一次排除所有分子，所以下降时可以换分子。',
        [primeData.join('&')],`Vn:(n@N>${impossible('n')})`,data=>{
            const facts=p.split(data,3);
            const step=p.all('n',()=>p.assume('n@N',nn=>p.assume(below(impossible,'n'),ih=>p.use('bPrDesc',...facts,nn,ih))));
            return p.use('bPrStrongDen',step);
        });
    p.lemma('bNoSquare','素数不能是自然数之比的平方','将素数、分母和分子依次代入强归纳结论。分母必须非零，分子可以是零。',
        ['$p@N','Prime($p)','$p>=2',...pair,'~$b=0'],'~$a*$a=$p*($b*$b)',(np,primeP,bound,na,nb,pos)=>{
            const all=p.ax('v>bPrAll','h');
            const numerator=p.step('vcvc.Vcn',[all],'#j');
            const denominator=p.step('vc.Vcn',[numerator],'#k');
            const fixed=p.mp(p.spec(denominator,'$p'),p.and(np,primeP,bound));
            return p.mp(p.spec(p.mp(p.spec(fixed,'$b'),nb),'$a'),na,pos);
        });
}

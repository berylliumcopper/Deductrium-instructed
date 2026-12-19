import {Proof} from '../numbers/proof.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';

const parser=new ASTParser();

export function cartesianWalkthrough(q,coordinateProof){
    const p=new Proof(q);
    const earlier=structuredClone(coordinateProof);
    earlier.at(-1).title='532 的编码单射引理';
    // Include the proof for a reader opening 555 directly. The continuous
    // guide recognizes the same recordings and links back to 532.
    for(const part of earlier){
        p.fs.propositions=[];
        for(const command of part.commands){
            const [op,name,...args]=command.split(' ');
            if(op==='hyp')p.fs.addHypothese(parser.parse(name));
            else if(op==='m'){
                p.fs.addMacro(name,'攻略*');
                p.gui.addToDeductions(name);
            }else if(op==='d'){
                const arity=p.gui.getDeduction(name).conditions.length;
                p.fs.deduct({deductionIdx:name,conditionIdxs:args.slice(0,arity).map(Number),
                    replaceValues:args.slice(arity).map(arg=>parser.parse(arg))});
            }else throw Error('无法重放 532 的命令 '+command);
        }
    }

    let groups=[];
    const group=(title,why,start=p.commands.length)=>groups.push({start,title,why});
    const attachGroups=()=>{
        p.sections.at(-1).groups=groups;
        groups=[];
    };
    p.lemma('book555PairSubset','无序对的两项都在同一个集合里',
        '设 r、s 都属于 t。任取 w∈{r,s}，展开成员条件得到 w=r 或 w=s。两种情形都能把已知的成员关系改写成 w∈t。',
        ['$r@$t','$s@$t'],'{$r,$s}<$t',(rIn,sIn)=>{
            group('展开无序对的成员条件','先假设 r∈t、s∈t。固定 w，展开 w∈{r,s}，得到 w=r 或 w=s。',0);
            const elements=p.all('#w',()=>p.assume('#w@{$r,$s}',member=>{
                const either=p.to(p.ax('d{..}','#w','$r','$s'),member);
                group('分别代换，再读成子集关系','在两个分支中，分别把 r∈t、s∈t 改写成 w∈t。合并分支，对 w 概括，再用 d< 得到 {r,s}⊆t。');
                return p.either(either,eq=>p.rw(p.sym(eq),rIn,1),eq=>p.rw(p.sym(eq),sIn,1));
            }));
            return p.back(p.ax('d<','{$r,$s}','#w','$t'),elements);
        });
    attachGroups();

    p.lemma('book555DoublePower','给有序对找一个共同的容器',
        '先把 a∈x、b∈y 都放进 x∪y，再证 {a} 与 {a,b} 都是 x∪y 的子集。它们属于第一层幂集，所以把它们配成的集合属于第二层。最后用有序对的定义换回 (a,b)。',
        ['$a@$x','$b@$y'],'($a,$b)@Pow(Pow($xU$y))',(aIn,bIn)=>{
            const union='($xU$y)', power='Pow('+union+')';
            const singleton='{$a}', pair='{$a,$b}', code='{{$a},{$a,$b}}';
            group('把两个坐标都放进并集','分别用 a∈x 和 b∈y 引入析取，再用 dU 换成属于 x∪y。',0);
            const aInUnion=p.back(p.ax('dU','$a','$x','$y'),p.step('.|1',[aIn],'$a@$y'));
            const bInUnion=p.back(p.ax('dU','$b','$x','$y'),p.step('.|2',[bIn],'$b@$x'));
            group('检查编码里的两个内层集合','若 w∈{a}，就有 w=a，因此 w∈x∪y。对 {a,b} 直接用上一表的无序对引理。两者都是 x∪y 的子集。');
            const singletonElements=p.all('#w',()=>p.assume('#w@'+singleton,member=>{
                const equal=p.to(p.ax('d{.}','#w','$a'),member);
                return p.rw(p.sym(equal),aInUnion,1);
            }));
            const singleSubset=p.back(p.ax('d<',singleton,'#w',union),singletonElements);
            const pairSubset=p.use('book555PairSubset',aInUnion,bInUnion);
            group('对外层无序对再用一次引理','把两个包含关系用 dPow 换成第一层幂集的成员条件。外层无序对因此是第一层幂集的子集，用 dPow 得到第二层的成员条件。最后用 d() 改写编码。');
            const singleInPower=p.back(p.ax('dPow',singleton,union),singleSubset);
            const pairInPower=p.back(p.ax('dPow',pair,union),pairSubset);
            const codeSubset=p.use('book555PairSubset',singleInPower,pairInPower);
            const codeInDoublePower=p.back(p.ax('dPow',code,power),codeSubset);
            return p.rw(p.sym(p.ax('d()','$a','$b')),codeInDoublePower,1);
        });
    attachGroups();

    const matching=(element,x,y)=>`Em:En:((m@${x}&n@${y})&(${element}=(m,n)))`;
    const matchesPair=matching('(a,b)','x','y');
    const valid='a@x&b@y';
    p.lemma('book555ReadCoordinates','从筛选条件取回原坐标',
        '筛选条件只保证某两个坐标 m、n 合格。依次取出 m 和 n，把 (a,b)=(m,n) 展成编码等式。用 532 录下的 guide532 得到 a=m、b=n，再分别改写 m∈x、n∈y。',
        [matchesPair],valid,match=>{
            group('固定筛选条件中的两个见证','依次固定 m 和 n，保留 m∈x、n∈y 及 (a,b)=(m,n)。用 d() 展开等式两端，再交给 532 的编码单射引理。',0);
            return p.take(match,'m',forM=>p.take(forM,'n',forN=>{
                const bounds=p.left(forN);
                const codeEquality=p.trans(p.sym(p.ax('d()','a','b')),p.right(forN),p.ax('d()','m','n'));
                const coordinates=p.use('guide532',codeEquality);
                group('把成员关系转回 a、b','用 m=a、n=b 分别代换。结论 a∈x∧b∈y 已经不含 m、n，于是可依次消去两个存在量词。');
                return p.and(p.rw(p.sym(p.left(coordinates)),p.left(bounds),1),
                    p.rw(p.sym(p.right(coordinates)),p.right(bounds),1));
            }));
        });
    attachGroups();

    const bounded='Pow(Pow(xUy))';
    const separator=`Vz:(z@d<>(z@${bounded}&(${matching('z','x','y')})))`;
    const member='(a,b)@d';
    const product=`Va:Vb:((${valid})<>${member})`;
    p.lemma('book555ProductExists','在双幂集中筛出笛卡尔积',
        '对双幂集应用分离公理，暂把得到的集合记作 d。以任意 (a,b) 检查成员条件，证完两边互推后就能用 d 引入题目要求的存在量词。',
        [],`Ed:(${product})`,()=>{
            group('给分离公理指定容器和条件','容器是 Pow(Pow(x∪y))。筛选条件要求 z 能写成某个 (m,n)，其中 m∈x、n∈y。给分离式中的 z 代入 (a,b)，得到关于这一个有序对的成员判据。');
            const separation=p.ax('.asep','c','d','z',matching('z','x','y'));
            const witness=p.spec(separation,bounded);
            return p.take(witness,'d',criterion=>{
                p.check(criterion,separator);
                const forAll=p.all('a',()=>p.all('b',()=>{
                    const atPair=p.spec(criterion,'(a,b)');
                    group('用 a、b 见证有序对被筛入','由 a∈x、b∈y 知道 (a,b) 在双幂集里。取 m=a、n=b，由自反性得到 (a,b)=(m,n)。两条条件合起来给出 (a,b)∈d。');
                    const into=p.assume(valid,coordinates=>{
                        const inBound=p.use('book555DoublePower',p.left(coordinates),p.right(coordinates));
                        const self=p.refl('(a,b)');
                        const withB=p.exists('n','(a@x&n@y)&((a,b)=(a,n))','b',p.and(coordinates,self));
                        const withA=p.exists('m','En:((m@x&n@y)&((a,b)=(m,n)))','a',withB);
                        return p.back(atPair,p.and(inBound,withA));
                    });
                    group('从筛出的有序对读回归属','由 (a,b)∈d 取出筛选条件，再用 book555ReadCoordinates 得到 a∈x、b∈y。');
                    const out=p.assume(member,inProduct=>{
                        const satisfies=p.right(p.to(atPair,inProduct));
                        return p.use('book555ReadCoordinates',satisfies);
                    });
                    return p.iff(into,out);
                }));
                group('用筛选所得的 d 见证存在','关于 a、b 的互推已经成立。先以 d 引入存在量词，再消去对分离公理见证的临时假设。');
                return p.exists('d',product,'d',forAll);
            });
        });
    attachGroups();
    p.finish('概括两个集合','x、y 始终是任意集合。依次概括 y 和 x，得到题面上的存在性结论。',
        ()=>p.ax('vvbook555ProductExists','x','y'));
    delete p.sections[0].tools;
    return [...earlier,...p.sections];
}

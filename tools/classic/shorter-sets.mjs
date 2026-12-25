// Short routes that use earlier exercises and earned theorem packs.
// The caller checks each command against the listed permissions.
import {omegaSuccessors} from './omega-successors.mjs';

const sheet=(title,why,commands,groups)=>({title,why,commands,...(groups?{groups}:{})});
const group=(start,title,why)=>({start,title,why});
const d=s=>s.split(';').map(step=>'d '+step);
const logic={
    221:['交换两个前件','把交换前件的规则 .cs 用 > 写成一条蕴含式。前件给出 A→(B→C)，后件就是 B→(A→C)。','>.cs $0 $1 $2'],
    393:['给内层量词换名再取实例','若 $x 中含有自由的 y，直接代入会让这个 y 落在 ∀y 的作用域里。用 v.Vcn 把内层变量改成临时名 #v，再依次给 x、#v 代入 $x、$y。','v.Vcn 0 #v;<a4 1 $x;<a4 2 $y'],
    385:['从自反式只换左端','先写出 $0=$0。用 a8 把第一次出现的 $0 换成 $1，右端保持原样。把假设和自反式依次交给 mp，就得到 $1=$0。','a7 $0;a8 $0 $1 $0=$0 1;mp 2 0;mp 3 1'],
    402:['只换等号右边的一项','已有 $0=$1 和 $1=$2。用 a8 从右向左数第一次出现的 $1，代入第二个等式，就把第一个等式的右端换成 $2。','a8 $1 $2 $0=$1 -1;mp 2 1;mp 3 0'],
    682:['同时替换蕴含两端','两条假设分别保证前件、后件的真值不变。.<>r> 把这两组等价合成整个蕴含式的等价。','.<>r> 0 1'],
    684:['在互推式中同时替换两项','把两个互推式看作左右两项的替换依据。用 .<>r<> 把它们放回中间的 ↔ 两侧。','.<>r<> 0 1'],
    687:['替换合取的两项','把第一个等价式交给左项，第二个交给右项。.<>r& 得到两种合取写法的等价。','.<>r& 0 1'],
    689:['替换析取的两项','析取只要求至少一项为真。用 .<>r| 分别替换左右两项，整个析取的真值就保持不变。','.<>r| 0 1'],
    371:['分别概括互推的两个方向','先在 ∀ 下用 .<>1 和 .<>2 分别取出蕴含，再用 a5 把 ∀ 分给蕴含两端。最后用 c.<> 合并两个方向，保留共同前件。','v.<>1 $2 $0 $1;v.<>2 $2 $0 $1;<a5 0;<a5 1;c<a5 2;c<a5 3;c.<> 4 5'],
    390:['把无关的析取项移出存在量词','.E|nf 的第三个参数不含自由的 $0，所以选哪个见证都不会影响这一项。','.E|nf $0 $1 #nf($2,$0)'],
    403:['从内层开始改名','先用 v.Ecn<> 在 ∀x 下把 y 改成 n。.<>rV 把这个逐点等价提升成两个全称命题的等价。此时再把外层的 x 改成 m，用 .<>t 串联两次改名。','v.Ecn<> x y f(x)=g(y) n;.<>rV 0;.Vcn<> x (En:f(x)=g(n)) m;.<>t 1 2'],
    443:['将外延公理的前件写成互推','d<>1 给出展开互推的方向。用 a5 让整条逐点等价推出公理的前件，再接上 aExt。','aExt;vvvd<>1 x y z z@x z@y;vv<a5 1;vv.t 2 0'],
    513:['重复列出空集仍只有一种可能','若 a 属于 {{},{}}，则 a={} 或 a={}，两种情况都给出 a={}。把这个等式代入“a 有成员”，便与空集的定义矛盾。','vd{..} a a {} {};v<.<>1 0;v>.|i a a={};v.t 1 2;va8 a a {} (Ex:x@a) 0;v.t 3 4;vd{} a;v.nEVn a x x@{};v<<.<>2 7 6;v.cs 5;vc<.a30 9;v.cs 10;vmp 11 8'],
    518:['用 a 检验两个单集','a 属于 {a}。若两个单集相等，就有 a∈{b}，即 a=b。反向从 {a}={a} 出发，只把右端的 a 换成 b。','d{.} a a;a7 a;<<.<>2 0 1;a8 {a} {b} a@{a} 0;.cs 3;mp 4 2;d{.} a b;<.<>1 6;.t 5 7;a8 a b {a}={a} -1;.cs 9;a7 {a};mp 10 11;.<> 8 12'],
    463:['用 x 容纳所有公共元素','若 z 同时属于 x 和 y，就一定属于 x。以 x 为容器给出存在见证，最后在两个全称量词下用 vv.filter 得到唯一的交集。','vvv>.&1 x y z z@x z@y;vv.Erp x y (Vz:(((z@x)&(z@y))>(z@a))) a x;vvmp 1 0;vv.filter 2'],
    557:['把两个成员组成有序对','先分别验证 1∈N 和 2∈N。构造直积后得到的 .Xi 接收的正是这两条成员判断。','.1@N;.2@N;.Xi 0 1'],
    567:['取出第二个坐标的范围','用直积的成员条件 .X 读出两条坐标限制。连续取两次合取右项，得到 Pr2(x)∈{0,1}，再按无序对的定义展开。','v.X x x N {0,1};v.<>1 x x@(NX{0,1}) (x=(Pr1(x),Pr2(x)))&((Pr1(x)@N)&(Pr2(x)@{0,1}));vmp 1 0;vc.&2 2;vc.&2 3;vd{..} x Pr2(x) 0 1;v<.<>1 5;v.t 4 6'],
    666:['从幂集公理给的容器中筛选','简写 .apow 只保证每个子集都在某个 y 里。v.filter 把这个单向条件变成成员资格的充要条件。展开唯一存在，取出题目要求的存在性。','.apow;v.filter 0;vdE! x y #w (Vz:((z@y)<>(z<x)));v<<.<>1 2 1;v.&1 3'],
};

const bool=(name,formula,title,why)=>sheet(title,why,['mcpt '+formula+' '+name]);
function absorb(){
    return sheet('去掉已由右项保证的条件','若 B 推出 A，便能从 B 同时得到 A 和 B。反向只需取合取的右项。把这条规则录为 bookAbsorb，后面筛选集合时还要用。',
        ['hyp $b>$a',...d('.i $b;c.& 0 1;>.&2 $a $b;.<> 3 2'),'m bookAbsorb']);
}

function emptySet(){
    // The raw separation axiom spells out both conjunctions with > and ~.
    const left='(z@y)>~((z@b)>~~(z@b))',right='~(~((z@b)>~~(z@b))>(z@y))';
    return sheet('从 b 中挑出不属于 b 的元素','用 b 作母集，把分离条件取成 z∉b。若 z 留了下来，就必须同时属于 b 又不属于 b。',d(
        `aSep u y z ~(z@u);<a4 0 b;dE y (Vz:~((${left})>${right}));<<.<>2 2 1;vv.m&1 y z ${left} ${right};vvc<.a32 4;vv.cs 5;vv.ni y z z@b;vvmp 6 7;v<a5 8;.Emp 9 3`
    ),[
        group(0,'写出筛选所得的集合 y','u 是母集变量，代入任意的 b。分离公理把存在写成 ¬∀¬，用 dE 的反向蕴含得到 ∃y。'),
        group(4,'为什么没有一个 z 能留下','令 P 表示 z∈b。用 .m&1 只取成员判据的正向，得到 z∈y 会推出 ¬(P→¬¬P)。但 .ni 给出 P→¬¬P，所以 z∉y。'),
        group(9,'保留同一个见证','先用 a5 得到从 y 的成员判据到 ∀z ¬(z∈y) 的蕴含。再用 .Emp 接上 p3 的存在式，所求的集合就是分离得到的 y。')
    ]);
}

function extensionality(){
    const [title,why,program]=logic[443];
    return sheet(title,why,[...d(program),'m bookInput443']);
}

// Keep the same proof in the standalone copies, including those produced
// after .zfc is available. This lets the continuous guide use the first
// recording, which only assumes extensionality and the pair definition.
function swapPair(name){
    return sheet('交换无序对的两项','两个成员判据只有析取的次序不同。把同一个对象代入两式，用析取交换，再用外延性。',[
        ...d('vd{..} #x #x $0 $1;vd{..} #x #x $1 $0;v>.|s #x #x=$0 #x=$1;v>.|s #x #x=$1 #x=$0;'+
            'v.<> 2 3;v.<>t 0 4;v.<>s 1;v.<>t 5 6;aExt;vvvd<>1 x y z z@x z@y;vv<a5 9;vv.t 10 8;'+
            '.Vcn 11 #xx;v.Vcn 12 #yy;vv>.Vcn #xx #yy #x (#x@#xx)<>(#x@#yy) z;vv.t 14 13;'+
            '<a4 15 {$0,$1};<a4 16 {$1,$0};mp 17 7'),'m '+name
    ]);
}

function separation(name){
    const x='#nf($x,$y,$z)',y='#nf($y,$x,$z)',z='#nf($z,$x,$y)',p='#nf($0,$y)';
    const member=`(${z}@${y})`,inside=`(${z}@${x})`,both=`~(${inside}>~${p})`;
    const variables=`${x} ${y} ${z}`;
    return sheet('把分离公理读成成员判据','把分出的集合记为 y。对每个 z，先认出 z∈y 与筛选条件的互推，再将条件写成 z∈x 且 P(z)。',[
        ...d(`aSep $x $y $z $0;vdE ${x} ${y} (V${z}:~((${member}>${both})>~(${both}>${member})));v<<.<>2 1 0;`+
            `vvvd<>2 ${variables} ${member} ${both};vvv.<>i ${variables} ${member};vvvd& ${variables} ${inside} ${p};`+
            'vvv.<>r<> 4 5;vvv<.<>2 6;vvv.t 3 7;vv<a5 8;v.Emp 9 2'),
        'm '+name
    ]);
}

function pairContainer(name){
    return sheet('配对公理给出一个容器','用 .nVEn 将“并非对每个 z 都成立”写成“存在一个 z 使它不成立”。被否定的蕴含正是 x∈z 且 y∈z 的展开式。',[
        ...d('aPair;vv.nVEn x y z (x@z)>~(y@z);vv<<.<>1 1 0;vvvd& x y z x@z y@z;vv.<>rE 3;vv<<.<>2 4 2'),
        'm '+name
    ]);
}

// The first projection needs only the singleton in the encoding. Separate
// this lemma so its standalone proof can drop both cancellation arguments.
function coordinates(parts,prefix){
    const rule=i=>prefix+'L'+i;
    const equality='hyp {{$a},{$a,$b}}={{$c},{$c,$d}}';
    const first=sheet('在右边的编码里找 {a}','{a} 是左边的成员，所以在右边等于 {c} 或 {c,d}。前一种情况用单集的成员条件，后一种情况用无序对等于单集的引理。',[
        equality,...d(`${rule(1)} {$a} {$a,$b};<<a8 0 1 1;d{..} {$a} {$c} {$c,$d};<<.<>1 3 2;`+
            'd{.} $a $a;a7 $a;<<.<>2 5 6;a8 {$a} {$c} $a@{$a} 0;.cs 8;mp 9 7;d{.} $a $c;<.<>1 11;.t 10 12;'+
            `>${rule(4)} $a $c $d;>.&1 $a=$c $a=$d;.t 14 15;.|m 13 16;mp 17 4`),'m '+rule(2)
    ]);
    // The original tables for 559 and 668 have an extra recording before
    // the swap and cancellation rules. Keep the local names in each copy.
    const swap=rule(prefix==='book532'?6:7),cancel=rule(prefix==='book532'?8:9);
    const both=sheet('先对齐第一坐标，再消去公共项','先用单集确定 a=c。外层无序对有了共同的单集，内层无序对也有了共同的元素。两次消去公共项就能比较 b 和 d。',[
        equality,...d(`${rule(2)} 0;<<a8 1 0 1;${swap} {$c} {$c,$d};.=t 2 3;.=s 4;${cancel} 5;.=s 1;<<a8 7 6 1;`+
            `${swap} $d $a;.=t 9 8;${cancel} 10;.=s 11;.& 1 12`),'m guide532'
    ]);
    const read=i=>sheet('从编码读出第 '+i+' 个坐标',i===1
        ?'用 d() 展开等号两边的数对。第一坐标只用到编码里的单集，直接取出它的元素即可。'
        :'把数对展开后的等式交给 guide532。它同时给出两条等式，取合取右项即可。',[
        'hyp ($a1,$b1)=($a2,$b2)',...d('d() $a1 $b1;d() $a2 $b2;.=s 1;.=t 3 0;.=t 4 2'),
        ...d(i===1?rule(2)+' 5':'guide532 5;.&2 6'),
        'm '+rule(i===1?5:10)
    ]);
    return parts.flatMap(part=>{
        const end=part.commands.at(-1);
        if(end==='m '+rule(2))return [];
        if(end==='m '+rule(4))return [part,first];
        if(end==='m guide532')return [both];
        if(prefix==='book532')return [part];
        if(end==='m '+rule(5))return [read(1)];
        if(end==='m '+rule(10))return [both,read(2)];
        return [part];
    });
}

function uniqueEmptySet(){
    const exists=emptySet();
    exists.commands.push('m bookInput460');
    return [exists,extensionality(),sheet('两个没有成员的集合必相等','空集存在题已经给出了一个见证。若 x、z 都没有成员，则对任意 y，y∈x 和 y∈z 同为假，因而互推。',d(
        'bookInput460;.Ecn 0 x;v.Vcn<> x z ~(z@x) y;.<>rE 2;<<.<>1 3 1;'+
        'bookInput443;v.Vcn 5 #b;vv>.Vcn x #b y (y@x)<>(y@#b) z;vv.t 7 6;v.Vcn 8 z;vv>.&1 x z (Vy:~(y@x)) (Vy:~(y@z));vv>.&2 x z (Vy:~(y@x)) (Vy:~(y@z));vvcv.<>FF 10 11;vv.t 12 9;.& 4 13;dE! x z (Vy:~(y@x));<<.<>2 15 14'
    ),[
        group(0,'把存在式改成定义中的变量名','先把存在量词的 y 改成 x，腾出 y 给内层的全称量词。p4 就是展开唯一存在后所需的左项。'),
        group(5,'让外延性比较 x 和 z','外延公理本来用 y 表示第二个集合，用 z 检验成员。先把 y 暂改为 #b，换好成员变量后再把 #b 改成 z。'),
        group(10,'两个成员判断都为假','分别取出 x 和 z 都没有成员的断言。.<>FF 使两个为假的命题互推，外延性便给出 x=z。将它与 p4 合取，按 dE! 收回唯一存在。')
    ])];
}
function universalDisjunction(){
    const x='$0',p='$1',b='#nf($2,$0)';
    const h=`(V${x}:(${p}|${b}))`, allP=`(V${x}:${p})`;
    return sheet('把无关的析取项移出全称量词',
        '记 P 为 $1，B 为 #nf($2,$0)。B 不含自由的 $0，因此 a6 可以把 B 和 ~B 分别概括。',d([
            `v>.|s ${x} ${p} ${b}`, `vd| ${x} ${b} ${p}`, 'v<.<>1 1', 'v.t 0 2',
            '<a5 3', 'c<a5 4', `a6 ~${b} ${x}`, `<a1 6 ${h}`, 'c.t 7 5',
            `d| ${b} ${allP}`, '<.<>2 9', '.t 8 10', `>.|s ${b} ${allP}`, '.t 11 12',
            `>v.|1 ${x} ${p} ${b}`, `>v.|2 ${x} ${b} ${p}`, `a6 ${b} ${x}`, '.t 16 15', '.|m 14 17',
            '.<> 13 18',
        ].join(';')),[
        group(0,'在全称量词内把析取改成蕴含','先把 P∨B 交换成 B∨P，再用 d| 的正向定义得到 ¬B→P。四行都在 ∀ 下进行。'),
        group(4,'把与变量无关的否定提出量词','记 H 为 ∀x(P∨B)。两次用 a5 得到 H→(∀x¬B→∀xP)。用 a6 从 ¬B 取得 ∀x¬B，于是得到 H→(¬B→∀xP)。'),
        group(9,'将蕴含写回题面的析取','用 d| 的反向定义把 ¬B→∀xP 写成 B∨∀xP，再交换两项，得到正向箭头。'),
        group(14,'按析取的两个分支证明反向','从 ∀xP 可逐点引入 P∨B。从 B 出发先用 a6 得 ∀xB，再逐点引入同一析取。用 .|m 合并两支，最后把正反箭头合成互推。'),
    ]);
}

function setIdentity(line,last){
    const diff=line===519,name=diff?'bookDiffUnion':'joinMeet';
    const prep=bool(name,diff?'($c&~($a|$b))<>(($c&~$a)&($c&~$b))':'(($a&$b)|$c)<>(($a|$c)&($b|$c))',
        diff?'把差集的成员条件写成命题':'先证明命题逻辑的分配律',
        diff?'固定元素 w，用 A、B、C 表示它是否属于三个集合。属于 C 且不属于 A∪B，恰好等价于同时满足两个差集的条件。mcpt 只处理这三个命题。':'A、B、C 分别代表 w 属于三个集合。把交写成且，并写成或，两边只差一次分配律。先用 mcpt 给这个等价式命名。');
    const k=diff?20:10;
    const commands=[...last.commands.slice(0,k),...d(diff?
        'vbookDiffUnion #w #w@$c #w@$a #w@$b;v.<>t 8 20;v.<>s 19;v.<>t 21 22;book519L2 #w $c\\($aU$b) ($c\\$a)I($c\\$b);mp 24 23':
        'vjoinMeet #w #w@$a #w@$b #w@$c;v.<>t 4 10;v.<>s 9;v.<>t 11 12;book674L2 #w ($aI$b)U$c ($aU$c)I($bU$c);mp 14 13')];
    const groups=diff?[
        group(0,'展开左边的差集','用 dU 展开并集，再用差集和筛选式的定义。到 p8，左边的成员条件已写成 C 且非 (A 或 B)。'),
        group(9,'展开右边的两个差集','两次用同样的筛选条件，分别排除 A 和 B。p19 把右边交集的成员条件写成两个合取的合取。'),
        group(20,'接上命题等价，应用外延性','按 C、A、B 的顺序代入成员关系。把 p19 反向接到等价链末尾，得到两个集合对每个 w 的判断一致。')
    ]:[
        group(0,'分别写出两端的成员条件','左端先交后并，右端先并后交。p4 和 p9 分别给出两个集合的成员判断与逻辑式的等价。'),
        group(10,'在全称量词内使用分配律','v 前缀使刚生成的规则也在 ∀w 下工作。按 A、B、C 代入三条成员判断，再反向接上 p9。最后由外延性得到集合相等。')
    ];
    return [prep,sheet('从逐点等价得到集合相等','固定同一个元素，把集合运算改写成命题联结词。',commands,groups)];
}

export function shorterSets(line,parts,tools,requires){
    const last=parts.at(-1),add=(...names)=>names.forEach(t=>tools.add(t));
    if(line===511){
        add('macro');
        return [sheet('取无序对的第一项','第一项等于自身，满足成员判据的左支。',[...last.commands,'m book530L3']),
            sheet('把第一项代回题面','按无序对中两项的顺序给出参数。',d('book530L3 $0 $1'))];
    }
    if(line===509){
        add('macro');
        return [swapPair('book530L7'),sheet('给出两个无序对的等式','在后面比较有公共项的无序对时，也可以先交换两项的位置。',d('book530L7 $0 $1'))];
    }
    if([530,532,559,565,668].includes(line)){
        parts=parts.map(part=>part.results?.at(-1)==='录得 ⊢{$0,$1}={$1,$0}'
            ?swapPair(part.commands.at(-1).slice(2)):part);
    }
    if(line===344){
        add('iff');
        const property='(Vz:((z@r)<>((z@y)&~(z@z))))';
        return [separation('book344L1'),sheet('先排除 r∈r，再考察 y 能否包含一切集合',
            '从 y 中分出不属于自身的元素，记为 r。先只用成员判据证明 r∉r，最后才用到 y 包含一切集合的假设。',d(
                `book344L1 u r z ~(z@z);<a4 0 y;v.i r ${property};vc<a4 2 r;vc<.<>1 3;vc>.&2 r ${property} r@y ~(r@r);`+
                `vc.t 4 5;vc.ne r ${property} r@r;vc.t 7 6;vc<.mn 8;vc<.<>2 3;vca4 r ${property} x x@y r;`+
                'vc<a1 9 (Vx:x@y);vcc.& 11 12;vc.t 13 10;vcc.m 14 12 (Vy:(Vx:x@y));.Emp 15 1;.Ee 16'
            ))];
    }
    if(line===359)return [sheet('在两层全称量词里代入同一项','若任意两项都不等，就有 t≠t。等号自反性给出 t=t，所以题设的前件不可能成立。',
        d('.i (Vx:(Vy:~(x=y)));c<a4 0 t;c<a4 1 t;ca7 (Vx:(Vy:~(x=y))) t;c.m 3 2 (Vy:~(y=y))'))];
    if(line===445)return [parts[0],sheet('把两条包含关系分开','对 x、y 取实例。用 .&m1 把一个合取前件拆成两个先后给出的条件。',
        d('vvbook445L1 x y x y;vv.&m1 0'))];
    if(line===461){
        add('iff');
        return [separation('book461L1'),last];
    }
    if(line===504)return [pairContainer('book504L1'),last];
    if(line===653){
        add('hyp','macro');
        const image='y@Pow(omega)&Rel(t,r,y)';
        const condition='Vy:('+image+'>~t@y)';
        const diagonal='{t@omega|('+condition+')}';
        const law='Vt:(t@h<>t@omega&'+condition+')';
        const forward='Vx:(x@omega>E!y:(y@Pow(omega)&Rel(x,r,y)))';
        const onto='Vy:(y@Pow(omega)>E!x:(x@omega&Rel(x,r,y)))';
        return [
            sheet('对角线集合不可能是 t 的像','设 h 是对角线集合，且 t 的唯一像为 h。若 t∈h，成员判据就排除 t∈h。反过来，若 t∉h，唯一性又保证 t 不属于自己的任何像，所以 t∈h。',[
                'hyp '+forward,'hyp '+law,'hyp h@Pow(omega)','hyp t@omega&Rel(t,r,h)',
                ...d('.&1 3;.&2 3;.& 2 5;<a4 1 t;<.<>1 7;c.&2 8;c<a4 9 h;<a1 6 t@h;cmp 10 11;<.a30 12;<.mn 13'),
                ...d(`<a4 0 t;mp 15 4;dE! y z ${image};<<.<>1 17 16;.&2 18;<a4 19 h;<a6 20 y;v<a4 21 y`),
                ...d(`<a6 6 y;v<a1 23 ${image};v.i y ${image};vc.& 24 25;v.t 26 22;<a6 14 y;v<a1 28 ${image};vc<<a8 27 29 1`),
                ...d('.& 4 30;<<.<>2 7 31;.m 32 14 ~({}={})'),'m setDiagonalMiss'
            ],[
                group(0,'若 t∈h，把 h 代回判据','从 t∈h 取出“t 不属于自己的任何像”。把 y 取成 h，p6 已给出 h 是 t 的像。由 t∈h 推出了 t∉h，故 t∉h。'),
                group(15,'换一个像 y 也一样','展开 t 的像唯一存在，拿 h 与任意一个像 y 比较，得到 h=y。因此从 t∉h 便有 t∉y。'),
                group(31,'成员判据的反向给出矛盾','t∈ω 且 t 不属于自己的任何像，所以 t∈h，与 p14 矛盾。把矛盾写作 ∅≠∅，便可以消去 t。')
            ]),
            sheet('满射必须给对角线集合一个原像','先只假定 h 满足对角线的成员判据。由此就有 h⊆ω。若 r 是双射，h 必有原像 t，可用上一条引理。',[
                'hyp '+forward+'&'+onto,'hyp '+law,
                ...d('.&1 0;.&2 0;v<.<>1 1;vc.&1 4;d< h t omega;<<.<>2 6 5;dPow h omega;<<.<>2 8 7'),
                ...d('<a4 3 h;mp 10 9;dE! x z x@omega&Rel(x,r,h);<<.<>1 12 11;.&1 13;.Ecn 14 t'),
                ...d('<a6 2 t;<a6 1 t;<a6 9 t;v>setDiagonalMiss 16 17 18;.Emp 19 15;.Ee 20'),'m setDiagonalOnto'
            ],[
                group(0,'证明 h 属于幂集','把 h 的成员判据沿正向展开，只取 t∈ω。这就证明了 h⊆ω，因而 h∈Pow(ω)。'),
                group(10,'只需要原像存在','把 h 代入双射的第二项。展开唯一存在后只用存在性。将原像改名为 t，交给 setDiagonalMiss。')
            ]),
            sheet('对每个候选关系分别构造对角线集合','固定 r，把所有不属于自己任何像的 t∈ω 筛出来。用这个集合替换 setDiagonalOnto 里的 h。任意 r 都会导致矛盾，故不存在所需的双射。',
                d(`vv>>setDiagonalOnto r h;v<a4 0 ${diagonal};v.cs 1;vvd{@|} r t t omega ${condition};vmp 2 3;`+
                    'dEquiv;<a4 5 omega;<a4 6 Pow(omega);<.<>1 7;<a1 4 Equiv(omega,Pow(omega));c.Emp 9 8;c.Ee 10;'+
                    'a7 {};.ni {}={};mp 13 12;<<.a30 11 14'))
        ];
    }
    if(line===532)return coordinates(parts,'book532');
    if([559,564,565,668].includes(line)){
        add('aExt');
        parts=coordinates(parts,line===668?'book668':'book559');
        if(line===668)return [...parts.slice(0,-1),...omegaSuccessors()];
        if(line===559)return [...parts.slice(0,-1),sheet('从乘积中的元素恢复唯一的两个坐标',
            '先在 x=(u,v) 的条件下确定两个坐标。再展开直积，从 x 属于直积取到这样的一对 u、v。',
            [...last.commands.slice(0,75),...d('vvvce.&2 74;vvvcee.&2 75;vvvcee.=s 76;vvv.t 77 50')])];
    }
    if(line===431){
        tools.clear();
        add('.prop','1st');
        return [sheet('用原变量依次实例化', '令 x=$0、y=$1、P=$2。第一次用 x 自身取实例，得到 ∀y P。再用 y 自身取实例，得到 P。两次代入都保留了 P 中变量的名字。',d(
            'a4 $0 (V$1:$2) $0;a4 $1 $2 $1;.t 0 1'
        ))];
    }
    if(line===432){
        tools.clear();
        add('.prop','1st','mcvt');
        return [sheet('先在目标的量词次序下取实例', '记 H 为 ∀x∀y P。先在 ∀y∀x 下写出 H→∀y P 和 ∀y P→P，再用 a5 和 a6 把 H 提到两个量词外。',d(
            'vva4 $1 $0 $0 (V$1:$2) $0;vva4 $1 $0 $1 $2 $1;vv.t 0 1;va5 $1 $0 (V$0:V$1:$2) $2;vmp 3 2;va6 $1 (V$0:V$1:$2) $0;v.t 5 4;a5 $1 (V$0:V$1:$2) (V$0:$2);mp 7 6;a6 (V$0:V$1:$2) $1;.t 9 8'
        ),[
            group(0,'按原前件的次序去量词','两次 a4 先消去 H 原来的外层 x，再消去内层 y。两条箭头都放在目标次序 ∀y∀x 下，所以可以在同一对量词下接起来。'),
            group(3,'把 H 提出内层的 ∀x','a5 先给出 ∀x H→∀x P。H 里的 x 已被绑定，a6 给出 H→∀x H。把这两条箭头在 ∀y 下接起来。'),
            group(7,'把 H 提出外层的 ∀y','用 a5 得 ∀y H→∀y∀x P。H 里的 y 也已被绑定，a6 给出 H→∀y H，接起来就是目标。'),
        ])];
    }
    if(line===1732){
        // This sheet is included in full. Sharing its name does not require solving the universal-set exercise.
        add('mct','mdt','midt');
        const cut=sheet('容器有没有漏掉符合条件的元素','记 P 为筛选条件，Q 为属于容器，R 为属于筛出的集合。由 P→Q 得 (Q∧P)↔P，接在分离公理给出的 R↔(Q∧P) 后面，就消去了 Q。',
            ['hyp $p>$q','hyp $r<>($q&$p)','d bookAbsorb 0','d .<>t 1 2','m bookCut']);
        return [separation('book344L1'),absorb(),cut,extensionality(),sheet('从容器筛出唯一的集合','x 是题设给的容器，# 只在这张表里临时表示分离得到的集合。',[
            last.commands[0],
            ...d('vvv>>bookCut x # z #nf($0,x) z@x z@#;vv<a5 1;vvc<a5 2;v.Vnf> x # (Vz:(#nf($0,x)>(z@x))) ((Vz:((z@#)<>((z@x)&#nf($0,x))))>(Vz:((z@#)<>#nf($0,x))));v<<.<>1 4 3'),
            ...d('vbook344L1 x x # z #nf($0,x);v.Ve 6;v<a1 7 (Vz:(#nf($0,x)>(z@x)));vc.Emp 5 8;.Emp 9 0;.Ee 10;.Ecn 11 x'),
            ...d('dE! x # (Vz:((z@x)<>#nf($0,x)));bookInput443;v.Vcn 14 #'),
            ...d('vv>.&1 x # (Vz:((z@x)<>#nf($0,x))) (Vz:((z@#)<>#nf($0,x)));vv>.&2 x # (Vz:((z@x)<>#nf($0,x))) (Vz:((z@#)<>#nf($0,x)));vvcv.<>s 17;vvcv.<>t 16 18;vv.t 19 15;.& 12 20;<<.<>2 13 21'),'m guide1732'
        ],[
            group(0,'把单个元素的推理放到量词下','p1 在 x、#、z 三层量词下代入 P、Q、R。两次用 a5 后，先假定容器收齐了所有解，再由筛选条件推出准确的成员条件。这个假定与 # 无关，p5 把它提到 ∀# 外面。'),
            group(6,'依次用掉两个存在量词','先用分离公理得到筛选结果。p9 在给定容器的条件下用 .Emp 处理 ∃#，p10 再用题设的 ∃x。所得成员条件已经和容器无关，.Ee 可以去掉外层 ∃x。p12 把留下的见证改名为 x。'),
            group(13,'准备唯一性的判据','dE! 把唯一存在拆成存在性和任意两个候选者相等。取出已证的外延性，把第二个集合变量从 y 改成 #。'),
            group(16,'用同一个条件连接两个候选集合','p16、p17 分别读出两个成员条件。把第二个等价式反向接到第一个后面，就能用外延性得到相等。最后接上 p12 的存在性，收回唯一存在。')
        ])];
    }
    if(line===663){
        add('.zfc','.filter','mvt');
        return [parts[1],parts[2],sheet('找出能容纳两边元素的集合','用两个变量 r、s表示待求并集的两个集合，避免它们与公理内部的约束变量重名。',d(
            '.aunion;<a4 0 {r,s};va4 a y (Vz:((z@y)>((y@{r,s})>(z@a)))) r;vcv.cs 2;vbook663L2 a r s;v<a1 4 (Vy:(Vz:((z@y)>((y@{r,s})>(z@a)))));vc<a6 5 z;vcvmp 3 6;va4 a y (Vz:((z@y)>((y@{r,s})>(z@a)))) s;vcv.cs 8;vbook663L3 a s r;v<a1 10 (Vy:(Vz:((z@y)>((y@{r,s})>(z@a)))));vc<a6 11 z;vcvmp 9 12;vcv.|m 7 13;.Emp 14 1;.filter 15;dE! a #j (Vz:((z@a)<>((z@r)|(z@s))));<<.<>1 17 16;.&1 18;v.Vcn<> a z (z@a)<>((z@r)|(z@s)) w;.<>rE 20;<<.<>1 21 19;.Ecn 22 z'
        ).concat('m bookBinaryUnion'),[
            group(0,'把无序对交给并集公理','令公理中的集合为 {r,s}。p1 给出一个容器 a。把全称条件中的 y 取为 r，再代入 r 属于无序对这一事实，就知道 r 的每个元素都在 a 中。'),
            group(8,'合并左右两种来源','同理处理 s。p14 在容器条件下按元素来源分类。用 .Emp 接上 p1，得到一个容纳两边所有元素的集合。'),
            group(16,'用 .filter 排除多余的元素','p15 只说两边的元素都在 a 中。.filter 把它加强为精确的成员条件，并给出唯一性。题目只要存在性，所以展开 dE! 取左项，最后把元素改名为 w，集合改名为 z。')
        ]),sheet('概括两个集合变量','用 vv 给上表的结论加上 ∀r 和 ∀s，再依次把内层 s 和外层 r 改成题面的 y 和 x。',d('vvbookBinaryUnion r s;v.Vcn 0 y;.Vcn 1 x'))];
    }
    if(line===460||line===494){
        tools.clear();
        add('.1st','.prop','1st','aSep','dE','macro','mct','mcvt','mdt','midt');
        if(line===460)return [emptySet()];
        add('aExt','dE!','iff');
        requires.add(491);
        return uniqueEmptySet();
    }
    if(line===391){
        tools.clear();
        add('.prop','1st','andor','iff','mct','mdt','midt','mcvt');
        return [sheet('把不含自由 x 的合取项移出全称量词',
            '令 P 为左项，B 为右项。P 可以随 x 变化，B 没有自由的 x。分别检查从 ∀x(P∧B) 到 (∀x P)∧B 的两个方向。',
            d('v>.&1 $0 $1 #nf($2,$0);<a5 0;a4 $0 $1&#nf($2,$0) $0;c.&2 2;c.& 1 3;'+
              '.i (V$0:$1)&#nf($2,$0);c.&1 5;c.&2 5;a6 $2 $0;.t 7 8;'+
              'v>>.& $0 $1 #nf($2,$0);<a5 10;.t 6 11;c<a5 12;cmp 13 9;.<> 4 14'),[
                group(0,'先拆开全称合取','用 a5 把逐点的 P∧B→P 提到量词外，得到 ∀x P。再用 x 自身取一次实例，从中取得 B。把两项合起来。'),
                group(5,'反向把 B 送回量词内','暂记 H=(∀x P)∧B。从 H 可取出 ∀x P 和 B。这里才用到 B 没有自由的 x，因而 a6 给出 B→∀x B。'),
                group(10,'在同一个 x 处合并两项','给 P→(B→P∧B) 加上全称量词。接连两次用 a5，先用 ∀x P，再用 ∀x B，便从 H 得到 ∀x(P∧B)。')
            ])];
    }
    if(line===392){
        tools.clear();
        add('.prop','hyp','macro','a7','a8','midt','iff');
        requires.add(385);
        const [title,why,proof]=logic[385];
        return [
            sheet(title,why,['hyp $0=$1',...d(proof),'m guide385']),
            sheet('分别替换元素和集合','先用两条等式从左到右替换。反向要先对两条等式用对称性，再按同一次序替换。',[
                'hyp $a1=$a2','hyp $b1=$b2',
                ...d('<a8 0 $a1@$b1 1;<a8 1 $a2@$b1 -1;.t 2 3;guide385 0;guide385 1;'+
                    '<a8 5 $a2@$b2 1;<a8 6 $a1@$b2 -1;.t 7 8;.<> 4 9'),last.commands.at(-1)
            ])
        ];
    }
    if(line===398){
        tools.clear();
        requires.clear();
        add('.prop','1st','andor','mct','mcvt','mdt','midt');
        return [universalDisjunction()];
    }
    if(logic[line]){
        const [title,why,proof]=logic[line];
        const hyp=last.commands.filter(c=>c.startsWith('hyp '));
        if(line===385||line===402){
            tools.clear();
            add('a8','hyp','macro');
            if(line===385)add('a7');
        }else add('.prop');
        if(line===443)add('macro');
        if(line===393)add('.1st','mcvt');
        if(line===221)add('mdt');
        if([371,403,443,567].includes(line))add('midt');
        if([371,403,443,567].includes(line))add('mcvt','mct');
        if([371,403].includes(line))add('mvt','mdt');
        if(line===390)add('.1st');
        if(line===463||line===666)add('.filter');
        if(line===666)add('.zfc');
        if(line===557)requires.add(555);
        if(line===567)for(const l of [555,559,564,565])requires.add(l);
        return [sheet(title,why,[...hyp,...d(proof),...(hyp.length?[last.commands.at(-1)]:[])])];
    }
    if([686,698,700].includes(line)){
        add('.prop','hyp','macro','mdt','mct','midt');
        if(line===686)return [
            sheet('排除同假和同真','假定 A、B 不等价。若 A 为假，B 再为假就能用 .<>FF 得到等价，故 B 为真。若 B 为真，同理由 .<>TT 排除 A 为真。',
                ['hyp ~($0<>$1)',...d('>>.<>FF $0 $1;<a1 0 ~$1;<a1 2 ~$0;c.m1 3 1;>>.<>TT $0 $1;.cs 5;c<.a30 6;.cs 7;mp 8 0;.<> 4 9'),'m bookOpposite']),
            sheet('按 A 的真假分类','若 ¬A 与 B 等价，A 成立时 B 为假，¬A 成立时 B 为真。两支分别用 .<>TF 和 .<>FT 排除 A 与 B 等价，再用 .m2 合并。',
                ['hyp ~$0<>$1',...d('<.<>2 0;<.a32 1;.i $0;c.<>TF 3 2;<.<>1 0;.i ~$0;c.<>FT 6 5;.m2 4 7'),'m bookDifferent']),
            sheet('合并两条蕴含','用 > 把两张表各自的假设移入公式，再合成互推。',d('>bookOpposite $0 $1;>bookDifferent $0 $1;.<> 0 1'))
        ];
        if(line===698)return [absorb(),sheet('分别消去两个合取的左项','把 b→a、c→a 分别交给 bookAbsorb。两条等价式正好能替换 ↔ 左右两项。',
            ['hyp b>a','hyp c>a','d bookAbsorb 0','d bookAbsorb 1','d .<>r<> 2 3','m guide698'])];
        add('andor');
        return [
            sheet('从 B 推到 C','B 给出 A∨B，互推再给出 A∨C。由 B→¬A 排除 A，就只剩 C。这一步只用了一条限制，交换 B、C 后还能再用一次。',
                ['hyp $b>~$a','hyp $a|$b<>$a|$c',...d('<.<>1 1;>.|2 $b $a;.t 3 2;d| $a $c;<.<>1 5;.t 4 6;cmp 7 0'),'m bookOrTail']),
            sheet('交换两项再用一次','第二次调用前要把互推反向。合并 b→c 和 c→b 得到正向结论。反向保留 a↔a，用 .<>r| 替换析取的右项。',
                ['hyp b>~a','hyp c>~a',...d('>bookOrTail 0 c;>bookOrTail 1 b;>.<>s a|b a|c;.t 4 3;c.<> 2 5;.<>i a;<a1 7 b<>c;.i b<>c;c.<>r| 8 9;.<> 6 10'),'m guide700'])
        ];
    }
    if([519,674].includes(line)){
        add('mcpt');
        return [...parts.slice(0,-1),...setIdentity(line,last)];
    }
    if(line===505){
        add('.filter');
        return [pairContainer('book505L1'),sheet('用配对公理给出上界，再筛出无序对','配对公理允许容器 z 里还有别的元素。先证明 a=x 或 a=y 时 a 一定属于 z。p16 给出这样的容器后，vv.filter 一次得到成员条件和唯一性。',[...last.commands.slice(0,17),'d vv.filter 16'])];
    }
    if([564,565].includes(line)){
        const i=line===564?1:2;
        if(i===1){
            tools.clear();
            add('.1st','.prop','a7','a8','andor','d()','d()pr','d{.}','d{..}','hyp','macro','mdt','midt');
        }else add('.1st','dE','hyp','macro','iff','mcmt','met','d{|@}','dU');
        requires.add(559);
        return [...parts.slice(0,-1),sheet('比较第 '+i+' 个坐标','先用 x、y 作见证，说明 (x,y) 确实是一对。d()pr 给出它与两个投影组成的有序对相等。把这个等式交给前面证明的坐标相等规则，直接读出所需坐标。',
            d('a7 (x,y);.Erp (x,y)=(x,#v) #v y;mp 1 0;.Erp (E#v:((x,y)=(#u,#v))) #u x;mp 3 2;<d()pr 4;book559L'+(i===1?5:10)+' 5'))];
    }
    return parts;
}

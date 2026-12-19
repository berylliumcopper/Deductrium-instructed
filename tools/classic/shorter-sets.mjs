// Short routes that use earlier exercises and earned theorem packs.
// The caller checks each command against the listed permissions.
import {universalConjunction} from './early-quantifiers.mjs';

const sheet=(title,why,commands,groups)=>({title,why,commands,...(groups?{groups}:{})});
const group=(start,title,why)=>({start,title,why});
const d=s=>s.split(';').map(step=>'d '+step);
const logic={
    221:['交换两个前件','把交换前件的规则 .cs 用 > 写成一条蕴含式。前件给出 A→(B→C)，后件就是 B→(A→C)。','>.cs $0 $1 $2'],
    237:['从正向蕴含得到逆否命题','以 $0→$1 为假设，用 <.a30 对这条假设做一次分离，最后把假设和结论一起录下。','<.a30 0'],
    241:['把逆否关系写成公式','这里要的是整条蕴含式。.a30 已经把前提写在了箭头左边，依次填入原命题和它的后件。','.a30 $0 $1'],
    242:['交换两个相冲突的命题','若 A 成立就排除 B，那么 B 成立也排除 A。用 .a32 把前一种说法换成后一种。','.a32 $0 $1'],
    243:['交换否定前件','把 .a31 中的两个命题依次换成 $0 和 $1。两边的否定都留在各自蕴含式的前件。','.a31 $0 $1'],
    260:['把矛盾的一半留在前件','先把 .m 的最后一个前提 ¬A 移到箭头左边。在假设 A 下，就能得到 ¬A→B。','>.m 0 $1'],
    262:['合并重复的前件','用 .i 取得 A→A。它和假设 A→(A→B) 有相同的前件 A，交给 cmp 就能得到 A→B。','.i $0;cmp 0 1'],
    264:['把两个冲突的前提都移入公式','对 .m 连用两次演绎元定理。先移入 ¬a，再移入 a，结论 b 仍在最右端。','>>.m a b'],
    392:['分别替换元素和集合','把元素的等式放在前，集合的等式放在后。规则 .=r@ 同时替换两处，得到两个成员断言的互推。','.=r@ 0 1'],
    385:['把等式的两端交换','假设 $0=$1，把这一行交给一阶逻辑定理包的 .=s。录制时保留假设，就得到以等式为条件的规则。','.=s 0'],
    682:['同时替换蕴含两端','两条假设分别保证前件、后件的真值不变。.<>r> 把这两组等价合成整个蕴含式的等价。','.<>r> 0 1'],
    684:['在互推式中同时替换两项','把两个互推式看作左右两项的替换依据。用 .<>r<> 把它们放回中间的 ↔ 两侧。','.<>r<> 0 1'],
    687:['替换合取的两项','把第一个等价式交给左项，第二个交给右项。.<>r& 得到两种合取写法的等价。','.<>r& 0 1'],
    689:['替换析取的两项','析取只要求至少一项为真。用 .<>r| 分别替换左右两项，整个析取的真值就保持不变。','.<>r| 0 1'],
    371:['分别概括互推的两个方向','先在 ∀ 下用 .<>1 和 .<>2 分别取出蕴含，再用 a5 把 ∀ 分给蕴含两端。最后用 c.<> 合并两个方向，保留共同前件。','v.<>1 $2 $0 $1;v.<>2 $2 $0 $1;<a5 0;<a5 1;c<a5 2;c<a5 3;c.<> 4 5'],
    390:['把无关的析取项移出存在量词','先完成量词对偶，取得一阶定理包。.E|nf 的第三个参数不含自由的 $0，所以选哪个见证都不会影响这一项。','.E|nf $0 $1 #nf($2,$0)'],
    391:['把无关的合取项移出全称量词','一阶定理包里的 .V&nf 正好处理这种合取。#nf 保证右项不随 $0 变化，移出去后只需对左项作全称断言。','.V&nf $0 $1 #nf($2,$0)'],
    403:['从内层开始改名','先用 v.Ecn<> 在 ∀x 下把 y 改成 n。.<>rV 把这个逐点等价提升成两个全称命题的等价。此时再把外层的 x 改成 m，用 .<>t 串联两次改名。','v.Ecn<> x y f(x)=g(y) n;.<>rV 0;.Vcn<> x (En:f(x)=g(n)) m;.<>t 1 2'],
    443:['将外延公理的前件写成互推','d<>1 给出展开互推的方向。用 a5 让整条逐点等价推出公理的前件，再接上 aExt。','aExt;vvvd<>1 x y z z@x z@y;vv<a5 1;vv.t 2 0'],
    463:['用 x 容纳所有公共元素','若 z 同时属于 x 和 y，就一定属于 x。以 x 为容器给出存在见证，最后在两个全称量词下用 vv.filter 得到唯一的交集。','vvv>.&1 x y z z@x z@y;vv.Erp x y (Vz:(((z@x)&(z@y))>(z@a))) a x;vvmp 1 0;vv.filter 2'],
    557:['把两个成员组成有序对','先分别验证 1∈N 和 2∈N。构造直积后得到的 .Xi 接收的正是这两条成员判断。','.1@N;.2@N;.Xi 0 1'],
    567:['取出第二个坐标的范围','用直积的成员条件 .X 读出两条坐标限制。连续取两次合取右项，得到 Pr2(x)∈{0,1}，再按无序对的定义展开。','v.X x x N {0,1};v.<>1 x x@(NX{0,1}) (x=(Pr1(x),Pr2(x)))&((Pr1(x)@N)&(Pr2(x)@{0,1}));vmp 1 0;vc.&2 2;vc.&2 3;vd{..} x Pr2(x) 0 1;v<.<>1 5;v.t 4 6'],
    666:['从幂集公理给的容器中筛选','简写 .apow 只保证每个子集都在某个 y 里。v.filter 把这个单向条件变成成员资格的充要条件。展开唯一存在，取出题目要求的存在性。','.apow;v.filter 0;vdE! x y #w (Vz:((z@y)<>(z<x)));v<<.<>1 2 1;v.&1 3'],
};

const bool=(name,formula,title,why)=>sheet(title,why,['mcpt '+formula+' '+name]);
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

export function shorterSets(line,parts,tools,requires,source){
    const last=parts.at(-1),add=(...names)=>names.forEach(t=>tools.add(t));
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
    if(line===437){
        tools.clear();
        add('.prop','1st','andor','hyp','iff','macro','mct','neg');
        return universalConjunction();
    }
    if(line===1732){
        // This sheet is included in full. Sharing its name does not require solving the universal-set exercise.
        add('mcpt');
        const cut=bool('bookCut','($p>$q)>(($r<>($q&$p))>($r<>$p))','先看一个元素会不会被漏掉',
            '用 P 表示筛选条件，Q 表示元素在容器里，R 表示元素在筛出的集合里。若 P 已保证 Q，那么 R↔(Q∧P) 就等价于 R↔P。让 mcpt 处理这一步，量词和见证留到下一表。');
        return [source[344][0],cut,sheet('从容器筛出唯一的集合','x 是题设给的容器，# 只在这张表里临时表示分离得到的集合。',[
            last.commands[0],
            ...d('vvvbookCut x # z #nf($0,x) z@x z@#;vv<a5 1;vvc<a5 2;v.Vnf> x # (Vz:(#nf($0,x)>(z@x))) ((Vz:((z@#)<>((z@x)&#nf($0,x))))>(Vz:((z@#)<>#nf($0,x))));v<<.<>1 4 3'),
            ...d('vbook344L1 x x # z #nf($0,x);v.Ve 6;v<a1 7 (Vz:(#nf($0,x)>(z@x)));vc.Emp 5 8;.Emp 9 0;.Ee 10;.Ecn 11 x'),
            ...d('dE! x # (Vz:((z@x)<>#nf($0,x)));aExt;vvvd<>1 x y z z@x z@y;vv<a5 15;vv.t 16 14;.Vcn 17 #x;v.Vcn 18 #;.Vcn 19 x'),
            ...d('vv>.&1 x # (Vz:((z@x)<>#nf($0,x))) (Vz:((z@#)<>#nf($0,x)));vv>.&2 x # (Vz:((z@x)<>#nf($0,x))) (Vz:((z@#)<>#nf($0,x)));vvcv.<>s 22;vvcv.<>t 21 23;vv.t 24 20;.& 12 25;<<.<>2 13 26'),'m guide1732'
        ],[
            group(0,'把单个元素的推理放到量词下','p1 在 x、#、z 三层量词下代入 P、Q、R。两次用 a5 后，先假定容器收齐了所有解，再由筛选条件推出准确的成员条件。这个假定与 # 无关，p5 把它提到 ∀# 外面。'),
            group(6,'依次用掉两个存在量词','先用分离公理得到筛选结果。p9 在给定容器的条件下用 .Emp 处理 ∃#，p10 再用题设的 ∃x。所得成员条件已经和容器无关，.Ee 可以去掉外层 ∃x。p12 把留下的见证改名为 x。'),
            group(13,'准备唯一性的判据','dE! 把唯一存在拆成存在性和任意两个候选者相等。将外延公理改写为逐点互推的形式，再把两个集合变量对齐到 x 和 #。'),
            group(21,'用同一个条件连接两个候选集合','p21、p22 分别读出两个成员条件。把第二个等价式反向接到第一个后面，就能用外延性得到相等。最后接上 p12 的存在性，收回唯一存在。')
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
        add('.filter','mcpt');
        requires.add(470);
        const [x,z]=line===460?['y','z']:['x','y'];
        const zero=bool('bookVoid','($p>(($q<>~$p)<>~$q))','把不可能的成员条件写成否定','令 P 表示 z=z，Q 表示 z 属于候选集合。P 恒真，所以 Q↔¬P 等价于 ¬Q。');
        const lines=[...last.commands.slice(0,6),'d .filter 5',...d('vvbookVoid '+x+' '+z+' '+z+'='+z+' '+z+'@'+x+';vvmp 7 0;v.<>rV 8;guide470 9;<<.<>1 10 6')];
        if(line===460)lines.push(...d('dE! y #w (Vz:~(z@y));<<.<>1 12 11;.&1 13'));
        return [source[470][0],zero,sheet('用永远不成立的条件筛选','没有对象能满足 z≠z，所以任意集合 b 都容得下全部解。p6 用 .filter 得到唯一集合。利用自反性和刚才的命题等价，把成员条件改成没有元素，再用 guide470 将改写送进 ∃!。'+(line===460?'最后只取存在性。':''),lines)];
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
        add('.prop');
        if(line===262)add('mct');
        if([221,260,264].includes(line))add('mdt');
        if([237,371,403,443,567].includes(line))add('midt');
        if([371,403,443,567].includes(line))add('mcvt','mct');
        if([371,403].includes(line))add('mvt','mdt');
        if([385,390,391,392].includes(line))add('.1st');
        if(line===463||line===666)add('.filter');
        if(line===666)add('.zfc');
        if(line===557)requires.add(555);
        if(line===567)for(const l of [555,559,564,565])requires.add(l);
        return [sheet(title,why,[...hyp,...d(proof),...(hyp.length?[last.commands.at(-1)]:[])])];
    }
    if([686,698,700].includes(line)){
        add('mcpt','midt');
        const and=line===698,neg=line===686;
        const object=neg?'~($0<>$1)<>(~$0<>$1)':and?'($a&$b<>$a&$c)<>($b<>$c)':'($a|$b<>$a|$c)<>($b<>$c)';
        const assumption=and?'$a':'~$a';
        const name=neg?'flipIff':and?'bookMeet':'bookJoin';
        return [
            bool(name,neg?object:'($b>'+assumption+')>(($c>'+assumption+')>('+object+'))',
                neg?'比较两个真值相反的命题':'把共同限制放在公式的前件',
                neg?'两项真值不同时，把左项取反就会使两项真值相同。mcpt 生成这个两变量的恒真式。':
                and?'B、C 都能推出 A，所以 A∧B 与 B 等价，A∧C 与 C 等价。把两个前提依次写在最外层，交给 mcpt。':'当 A 为真时，两个前提迫使 B、C 同为假。当 A 为假时，析取只剩下 B、C。把两个前提也交给 mcpt，保留这两种情况。'),
            sheet(neg?'代入题目的两个命题':'用两条假设取出结论',neg?'把生成的规则用于 $0、$1，工作台末行就得到题设的等价式。':'前两个 < 依次用掉公式的两个前件。录制时，p0 和 p1 仍是这条规则的两个前提。',
                neg?['d flipIff $0 $1']:[...last.commands.slice(0,2),'d <<'+name+' 0 1',last.commands.at(-1)])
        ];
    }
    if([519,674].includes(line)){
        add('mcpt');
        return [...parts.slice(0,-1),...setIdentity(line,last)];
    }
    if(line===505){
        add('.filter');
        return [...parts.slice(0,1),sheet('用配对公理给出上界，再筛出无序对','配对公理允许容器 z 里还有别的元素。先证明 a=x 或 a=y 时 a 一定属于 z。p16 给出这样的容器后，vv.filter 一次得到成员条件和唯一性。',[...last.commands.slice(0,17),'d vv.filter 16'])];
    }
    if([564,565].includes(line)){
        const i=line===564?1:2;
        add('.1st','dE','hyp','macro','iff','mcmt','met','d{|@}','dU');
        requires.add(559);
        return [...parts.slice(0,-1),sheet('比较第 '+i+' 个坐标','先用 x、y 作见证，说明 (x,y) 确实是一对。d()pr 给出它与两个投影组成的有序对相等。把这个等式交给前面证明的坐标相等规则，直接读出所需坐标。',
            d('a7 (x,y);.Erp (x,y)=(x,#v) #v y;mp 1 0;.Erp (E#v:((x,y)=(#u,#v))) #u x;mp 3 2;<d()pr 4;book559L'+(i===1?5:10)+' 5'))];
    }
    return parts;
}

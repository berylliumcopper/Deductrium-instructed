import {electiveById} from './model.mjs';

export const symmetryChapter={
    id:'symmetry',label:'第十章',title:'对称性和群论',
    intro:['把动作当成数来算',
        '整数可以按奇偶分成两类。两个奇数相加，不管挑哪两个，结果总是偶数。现在把数换成可以撤销的动作，把加法换成接连做两个动作。怎样给动作分类，才能只凭两个类就确定乘积属于哪一类？']
};
const question=key=>electiveById.get('opt.symmetry.'+key);
const before=key=>question(key).sourceLine;
const concept=(key,title,text,example,rules)=>({before:before(key),title,text,example,rules});
const illustrated=(...args)=>({...concept(...args),illustrated:true});
export const symmetryPurposes=new Map();
function group(title,intro,items){
    const questions=items.map(([key,purpose])=>{
        const q=question(key);
        symmetryPurposes.set(q.id,purpose);
        return q;
    });
    return {title,intro,introFirst:true,questions,lines:questions.map(q=>q.sourceLine)};
}

const mappings={
    id:'symmetry-maps',title:'映射与函数值',entrance:[559],
    lead:'把正方形转过一个直角，四个角各有一个去处。要记录这次转动，可以把每个角的起点和终点写成一个有序对。反过来，拿到一张这样的表，怎样判断它能不能给每个输入指定一个输出？',
    visual:'symmetryMapping',figureBefore:before('graph'),
    blocks:[
        illustrated('graph','一名学生可以在两个班吗？',
            '沿用集合论里的配对表，这次登记学生所在的班。名单上有甲、乙两人，可选一班、二班。每人恰好分到一个班，允许同班。试试图中的「漏登乙」和「乙在两个班」，这两张表各出了什么问题？'),
        concept('graph','映射的定义',
            '给定集合 d 和 r。如果集合 f 同时满足下面两个条件，就称 f 是从 d 到 r 的映射（map），也叫函数（function）。d 叫定义域（domain），r 叫陪域（codomain）。有序对组成的集合 f 叫映射的图（graph）。本章直接用图表示映射。\n输入 Fn 时，F 要大写。推理层把含大写英文字母的名字留给系统。你自己定义的 fn 和这里的 Fn 可以同时使用。',
            'Fn(f,d,r) ⇔\n  f ⊆ d × r\n  且对每个 x∈d，恰有一个 y 使 (x,y)∈f。\n\n在工作台用 dvFn 展开，右侧为\n(f<(dXr)) & (Vu:(u@d>E!v:(u,v)@f))'),
        concept('graph','两个条件各管什么？',
            '第一条管表里的每一对。若表里多出一名不在名单上的学生，就算甲、乙都已分好班，第一条仍不成立。第二条管名单上的每个人。它排除了漏登和一人分到两个班。要用这张表证明两个集合等势，还得反过来检查每个班是否恰有一名学生。作为映射，下面这张表允许一班有两人，二班没有人。',
            'd = {甲, 乙}　　r = {一班, 二班}\nf = {(甲, 一班), (乙, 一班)}'),
        concept('graph','为什么可以写 f(x)',
            '对每个 x∈d，与 x 配对的唯一输出叫 x 的像（image），记作 f(x)。在上面的分班表中，f(甲)=f(乙)=一班。工作台里 f 是集合，取值写作 At(f,x)。',
            '若 ∃!y (x,y)∈f，则 (x,At(f,x))∈f。'),
        concept('graph','取值记号从哪里来？',
            '集合论的函数定义模式 mf 要求对任意 f、x 都能找到符合约定的值。若输出恰有一个，就取它。若有多个输出或根本没有输出，约定的前提不成立，任选一个集合都符合。于是可用 dfAt 规定怎样取值。遇到漏登的学生，单凭 At 无法断定他在哪个班。本章已给出 dfAt，使用它不必另买 mf。',null,'mapping'),
        concept('graph','展开定义要用哪些旧规则？',
            '本章在推理层做题。要照例子写下前提、录制规则，先在第一章学会用 hyp 和 m。下面从定义出发的写法还用到一阶逻辑定理包的 .Ve、命题逻辑定理包的 .<>1 和 .&2，以及逆演绎元定理的前缀 <。缺少这些工具时，可以直接看「从定义得到三条取值规则」。'),
        concept('graph','怎样查一个人？',
            '用 dvFn 读出映射的定义。沿用定义里的字母时，每用一次 .Ve 就能去掉开头的一个全称量词。把余下的双条件和第 0 行交给 <<.<>1，再用 .&2 取出第二条要求。它说名单上的每个人都恰好在一个班。m.bIn 还要用到第 1 行的 x∈d，才能把这条要求用到学生 x 身上。',
            'hyp Fn(f,d,r) $\nhyp x@d $\nd dvFn\nd .Ve 2\nd .Ve 3\nd .Ve 4\nd <<.<>1 5 0\nd .&2 6\nd m.bIn 7 1\n\n第 7 行　∀u (u∈d → ∃!v (u,v)∈f)\n第 8 行　∃!v (x,v)∈f'),
        concept('graph','从定义得到三条取值规则',
            '设分班表满足映射的定义，甲在名单上。表里一定有 (甲,f(甲)) 这一对，f(甲) 也一定是可选的班。若看到了 (甲,一班) 这条记录，凭唯一性就知道 f(甲)=一班。',
            '第 0 至 2 行依次为 Fn(f,d,r)、x@d、(x,y)@f\nd m.MapValue 0 1　得到 (x,At(f,x))@f\nd m.MapClose 0 1　得到 At(f,x)@r\nd m.MapEq 0 1 2　得到 At(f,x)=y'),
        concept('graph','代入的输出也是函数值时',
            '表中登记的 y 也可以是从另一张表查出的值 At(h,x)。把函数值或乘积代入引理时，工作台会复查引理的推导。如果用字母能成功，换成函数值却提示缺少规则，可在全书检索的「解锁方式」里逐项查找条件演绎 c、逆演绎 <、演绎 > 和条件概括 v。'),
        concept('graph','怎样提交一条推理规则',
            '题面以 ⊢ 为界，左边列出前提，右边是结论。按题面的字母和次序用 hyp 写下前提，推出结论后用 m 录制整张表，再验题。下面用命题逻辑定理包的 .& 合并两条取值规则的结论。录制时可以另取规则名，前缀 m. 留给本章提供的引理。',
            'Fn(f,d,r),x@d ⊢ ((x,At(f,x))@f)&(At(f,x)@r)\n\nhyp Fn(f,d,r) $\nhyp x@d $\nd m.MapValue 0 1\nd m.MapClose 0 1\nd .& 2 3\nm ReadValue'),
        concept('graph','哪些引理可以引用？',
            '已经取得的引理都可以用，包括付费取得的结论。回想第一章，若要从两条前提 $0 和 $1 推出 $0&$1，领到命题逻辑定理包后，可以直接用 .& 合取，再用 m 录制。这一章也一样。只领取引理还不算通过，补做时可以直接引用它。'),
        concept('ext','比较图，还是比较每个输出？',
            '两份分班表的行序可以不同。若逐个询问，每个人在两份表里都分到了同一个班，两份表作为集合是否相等？从逐个输入的比较推到函数相等，称为函数外延性（function extensionality）。这里的函数是集合，所问的是两张图是否有相同的成员。'),
        concept('ext','从乘积的成员读出坐标',
            '在「从集合编码有序对、积与投影」中，证明乘积存在、坐标唯一以及两个投影的取值后，就能用 .X。它处理的是一个还没写成数对的 p。两个投影把它还原成有第一项和第二项的记录。',
            'p∈d×r ⇔ p=(Pr1(p),Pr2(p)) 且 Pr1(p)∈d 且 Pr2(p)∈r')
    ],
    groups:[
        group('从图读出函数值','本节两道题都可以选做。读懂 Fn 和 At 后，就可以直接进入下一节。',[
            ['graph','若 f、h 从同一个 d 映到 r，且 f⊆h，证明两者对每个输入都给出相同的值。']
        ]),
        group('从函数值认出整张图','换个方向，假设已经比较过每个输入的输出。',[
            ['ext','证明定义域相同、逐点相等的两张映射的图相等。']
        ])
    ],
    related:['sets-pairs','sets-infinite','symmetry-actions']
};

const actions={
    id:'symmetry-actions',title:'群的公理与逆元',entrance:[559],
    lead:'把标了四个角的正方形旋转或翻转，使它仍盖住原来的区域。每一种这样的变换叫作正方形的一个对称（symmetry）。接连做两个对称，结果还是一个对称。能不能像算乘法那样计算这些动作？',
    visual:'symmetryOrder',figureBefore:before('right'),
    blocks:[
        illustrated('right','先做哪个动作？',
            '若先做 b 再做 a，点 x 就到了 a(b(x))。这叫映射的复合（composition），记作 ab。图中把甲记作 a，乙记作 b。上排先甲后乙，算的是 ba，下排算的是 ab。先跟着角 A 走一遍，再把反射换成旋转。'),
        concept('right','把两个动作当作一次输入',
            '记所有这些对称组成的集合为 g。从 g 里取 a、b，按次序排成一对 (a,b)，把复合的结果 ab 作为输出。这样就有了从 g×g 到 g 的映射 m，叫作 g 上的二元运算（binary operation）。例如两次顺时针转 90°，输出是转 180° 这个动作。',
            'Fn(m,gXg,g)　每一对 (a,b) 都有唯一的乘积，且乘积还在 g 中。\nab 写成 At(m,(a,b))。表 m 中相应的记录为 ((a,b),ab)。'),
        concept('right','换顺序和换括号',
            '若 ab=ba，就说 a 和 b 可交换（commute）。图中有些动作不能交换。可是做三个动作时，无论先把哪两个相邻的动作合成一步，做事的次序都是 c、b、a。这就是结合律（associative law）。',
            '((ab)c)(x) = a(b(c(x))) = (a(bc))(x)'),
        concept('right','群的定义',
            '给定集合 g、运算表 m 和元素 e。用 ab 简写 At(m,(a,b))。下列五个条件同时成立，就称 (g,m,e) 是一个群（group）。工作台用 dvGroup 定义记号 Group(g,m,e)。',
            'Group(g,m,e) ⇔ 以下各项同时成立\n  Fn(m,gXg,g)\n  e∈g\n  ∀a,b,c∈g，(ab)c=a(bc)\n  ∀a∈g，ea=a\n  ∀a∈g，∃b∈g，ba=e'),
        concept('right','为什么只写左边？',
            '在正方形的例子里，e 是保持原位的动作。先做 a 再保持原位，效果仍是 a，所以 ea=a。这样的 e 叫左单位元（left identity）。能在 a 之后撤销它的 b 满足 ba=e，称为 a 的左逆（left inverse）。如果先做 b 再做 a 也回到原位，即 ab=e，就说 b 是 a 的右逆（right inverse）。定义只要求左逆存在。',
            '整数加法也给出一个群。把 ab 读成 a+b，e 取 0。\n例如 (−3)+3=0，所以 −3 是 3 的一个左逆。','base'),
        concept('right','怎样使用定义',
            '和映射一样，用 d dvGroup 读出定义，依次用三次 .Ve 去掉全称量词。已有 Group(g,m,e) 时，<<.<>1 就能取出五个条件。实际计算时也可以直接用其中的性质。比如 a、b 都属于 g，那么 (a,b) 属于 g×g，乘法表给出的 ab 也属于 g。这就是乘法封闭性。',
            'hyp Group(g,m,e) $\nhyp a@g $\nhyp b@g $\nd m.Gclosed 0 1 2\n\n第 3 行　ab∈g'),
        concept('right','结合律用在哪三个元素上？',
            '要把 (ab)a 改写成 a(ba)，三个因子依次是 a、b、a。沿用上表，说明 a∈g 的第 1 行要用两次。',
            'd m.Gassoc 0 1 2 1　得到 (ab)a=a(ba)'),
        concept('right','存在量词里的 t 能直接拿来用吗？',
            '要说明 a 有左逆，只需群和 a∈g 这两条前提。命令末尾填一个新变量名 t。结论只说“存在这样的 t”。要把逆元当作确定的函数值来用，还得弄清它是否唯一。',
            'd m.GinvL 0 1 t　得到 ∃t(t∈g ∧ ta=e)'),
        concept('unit','给定二元运算和 e∈g，三条公理能少一条吗？',
            '自然数加法有结合律和左单位元 0，可是 1 没有左逆。若在 {0,1} 里规定任何乘积都等于 0，取 e=0，结合律和左逆条件都满足，左单位律却不成立。最后再试下面的乘法。它有左单位元 0，每个元素都有左逆，结合律却失效了。',
            '0·x=x，1·x=0\n(1·1)·1=0·1=1，1·(1·1)=1·0=0'),
        concept('unit','从右逆到右单位',
            '现在已知 ba=e 能推出 ab=e。这条规则叫 m.GinvR，依次接收群、a∈g、b∈g 和 ba=e 四条前提。还要检查 e 放到右边时会发生什么。生存模式下，也可以付费取得右单位律，留到以后再证明。'),
        concept('unique','比较两个候选',
            '若对每个 a∈g 都有 ea=a 和 ae=a，就称 e 为单位元（identity element）。若 e′ 也满足这两条，就可以把 e′e 分别算成 e′ 和 e。若 b 满足 ba=ab=e，就叫作 a 的逆元（inverse element）。如果两个候选各自只给出一边的等式，它们有可能不同吗？',
            '第 0 行为 Group(g,m,e)，第 1 行为 a@g 时\nd m.GunitL 0 1　得到 ea=a\nd m.GunitR 0 1　得到 ae=a'),
        concept('existence','从一个等式到唯一存在',
            '上一题比较了一个左逆和一个右逆。现在回到定义里的左逆，把“存在”加强成“恰好存在一个”。通过上一题后就能阅读本章其余各节。要动手做题，还要先证明或付费取得这条唯一存在定理，才能用 a⁻¹ 表示这个唯一的左逆。工作台写作 Ginv(g,m,e,a)。',
            '第 0 至 5 行依次为群、a∈g、b∈g、c∈g、ba=e、ac=e\nd m.CompareLR 0 1 2 3 4 5　得到 b=c'),
        concept('interchange','横着和竖着，分别怎么算？',
            '把四个数排成两行两列，先求每一行的和，再把两个和相加。换成先求列和，结果也一样。现在允许横向和纵向用不同的运算。设横向用 ·，纵向用 ∘。它们在同一集合上各自构成群，而且有同一个单位元 e。',
            'w　x\ny　z\n\n先横后竖　(w·x) ∘ (y·z)\n先竖后横　(w∘y) · (x∘z)'),
        concept('interchange','换个方向，结果总相同',
            '要求这两种算法对任意四格都得出相同的结果，称为互换律（interchange law）。这个条件直接比较两种运算，并没有说一种运算里能交换两个因子。下面试试它到底有多强。这个论证叫作埃克曼–希尔顿论证（Eckmann–Hilton argument）。',
            '横向用 m　w·x 写成 At(m,(w,x))\n纵向用 n　w∘y 写成 At(n,(w,y))')
    ],
    groups:[
        group('左边成立，右边呢？','在正方形上可以把一个动作倒过来做。把图形拿掉，只用运算的性质，还能说明从两边都可以撤销吗？',[
            ['right','给定 ba=e，证明 ab=e。'],['unit','证明 ae=a。']
        ]),
        group('能不能说“a 的那个逆元”？','定义只说至少有一个左逆。要给它一个固定记号，还得知道换个选择会不会得到不同结果。',[
            ['unique','给定 ba=e 和 ac=e，证明 b=c。'],['existence','证明每个元素恰有一个左逆。']
        ]),
        group('横算和竖算','有了右单位律就可以做这道题。两种乘法的单位元都是 e，乘在左边或右边都不改变结果。',[
            ['interchange','证明任取 a、b 都有 a∘b=a·b，而且 a·b=b·a。']
        ])
    ],
    related:['symmetry-maps','symmetry-equations','symmetry-classes']
};
const equations={
    id:'symmetry-equations',title:'群中的方程与变换',entrance:['opt.symmetry.unique'],
    lead:'已知两个动作的合成结果，能把其中一个动作找回来吗？在数轴上，把点向右移两格和把坐标加倍，哪一个先做会影响答案。',
    visual:'symmetryEquation',figureBefore:before('equation'),
    blocks:[
        illustrated('equation','最后一步相同，起点怎么找？',
            '令 a 把坐标加倍，b 把坐标加 2。要找一个变换 x，使得先做 x 再做 a 的效果恰好是 b。图里先试最简单的 x，让每个点留在原位。从 2 出发，两条路都到 4。换个起点试试，这个 x 还能满足要求吗？'),
        concept('equation','取逆的记号',
            '图中 a 把坐标加倍，a⁻¹ 就把坐标减半。取得「每个元素恰有一个左逆」后，对群 (g,m,e) 中的每个 a，定义规则 dfGinv 把满足 b∈g、ba=e 的唯一元素 b 记作 Ginv(g,m,e,a)。左逆也是右逆，所以还有 ab=e。',
            '若第 0 行为 Group(g,m,e)，第 1 行为 a@g\nd m.InvClosed 0 1　得到 a⁻¹∈g\nd m.InvLeft 0 1　得到 a⁻¹a=e\nd m.InvRight 0 1　得到 aa⁻¹=e'),
        concept('reverse','怎样认出一个逆元',
            '给了一个候选 b，要把它写成 a⁻¹，可以引用唯一性。m.InvEq 以群、a∈g、b∈g、ba=e 为前提，给出 a⁻¹=b。第四条前提中，候选 b 在左边。'),
        concept('commute','什么条件会迫使群交换？',
            '若任意两个元素都能交换，这个群称为阿贝尔群（abelian group），也叫交换群。把一排开关中的几个同时拨到另一边，再做同样的动作，就回到原来的状态。如果任何动作都有这个性质，交换它们的次序还会有影响吗？',
            '第 0 至 2 行为群、a∈g、b∈g 时，d m.Gproduct 0 1 2 得到 (ab)⁻¹=b⁻¹a⁻¹。'),
        concept('conjugate','同一件事，换一套坐标来看',
            '令 z 把数轴上的点向左移 3，a 把坐标加倍。从 5 出发，先减 3，得到 2，加倍后再加回 3，得到 7。这相当于把点到 3 的有向距离加倍。把 a 换成 z⁻¹az 叫作共轭（conjugation）。',
            'z(x)=x−3　　a(x)=2x\n(z⁻¹az)(x)=2(x−3)+3'),
        concept('translation','跟每一次左乘都能交换',
            '固定 u，把每个 v 送到 uv，这个变换叫作左平移（left translation）。在整数加法群里，它把每个整数 v 送到 u+v。现在考虑从群到自身的映射 f，要求它与每一次左平移都可交换。也就是说，先平移再用 f，或先用 f 再平移，结果总是一样。',
            '用加法写　f(u+v)=u+f(v)\n用乘法写　f(uv)=u f(v)'),
        concept('translation','有一个点留在原位',
            '如果 f(a)=a，就称 a 为 f 的不动点（fixed point）。普通映射可能只固定一个点。例如数轴上把坐标加倍，只固定 0。如果再要求 f 能和所有平移交换，情况会怎样？')
    ],
    groups:[
        group('从结果反推动作','先解只有一个未知数的方程，再试着把两个已知动作一起撤销。',[
            ['equation','证明 ax=b 当且仅当 x=a⁻¹b。'],['reverse','证明 (ab)⁻¹=b⁻¹a⁻¹。']
        ]),
        group('交换次序和换坐标','先问在什么条件下可以交换两个动作的次序。再保持次序不变，比较换坐标前后的乘积。',[
            ['commute','若每个元素的平方都是 e，证明这个群是交换群。'],['conjugate','固定 z，令 C(a)=z⁻¹az。证明 C(a)C(b)=C(ab)。']
        ]),
        group('从一个点看出整个映射','左平移能把群中的点从一处移到另一处。和所有左平移都能交换的映射 f，有多少自由？',[
            ['translation','若 f 与所有左平移都能交换，证明它只要有一个不动点，就固定每个点。']
        ])
    ],
    related:['symmetry-actions','symmetry-product','symmetry-orbits']
};
const classes={
    id:'symmetry-classes',title:'子群与陪集',entrance:['opt.symmetry.unique'],
    lead:'只知道一个整数除以 3 的余数，也能判断它加上 5 后余数是多少。原因是两个数起初同余，各加 5 后仍然同余。在任意群里，如果给同类元素同时左乘一个元素，它们仍然同类，能不能从一个类推知其余所有类？',
    visual:'symmetryCosets',figureBefore:before('coset'),
    blocks:[
        concept('coset','从一类得到其他类',
            '群里一些元素组成的集合 H，如果包含单位元，而且任意两个成员的乘积、任意成员的逆元都在 H 中，就叫作子群（subgroup）。整数加法群中，3 的所有倍数组成子群 3ℤ。把这些数各加 1，就得到余数为 1 的一类。',
            '3ℤ = {…, −3, 0, 3, …}\n1 + 3ℤ = {…, −2, 1, 4, …}'),
        illustrated('coset','左陪集和左乘',
            '固定群中的 a，把子群 H 里的每个 h 都换成 ah，得到的集合 aH 叫作左陪集（left coset）。这里的“左”指 a 乘在 h 的左边。图中选择「取 a = 1」，看看 1 + H 和 4 + H。它们都由除以 3 余 1 的整数构成，1 和 4 都可以作这一类的代表。',
            '乘法写作 aH = {ah | h∈H}\n加法写作 a + H = {a + h | h∈H}'),
        concept('coset','从任意一种分类出发',
            '现在还不知道给定的分类和子群有什么关系。用 a∼b 表示 a、b 同类。这是等价关系（equivalence relation），满足自反性、对称性和传递性。如果类和类能相乘，把左边的类固定，右边换个同类的代表就不该影响乘积的类。因此同时左乘 x 应当保持同类，这叫作左乘相容。',
            'a∼a　　 a∼b ⇒ b∼a　　 a∼b 且 b∼c ⇒ a∼c\n对任意 x，a∼b ⇒ xa∼xb'),
        concept('coset','怎样使用同类关系',
            '把每一对同类元素 (a,b) 记到表 r 中，a∼b 就写作 (a,b)@r。记号 Classes(g,m,r) 要求 r⊆g×g，并满足上面四条性质。m.Crefl、m.Csym、m.Ctrans 分别对应自反、对称、传递。用 m.Cshift 时，先给出左乘的元素。',
            '若第 0 至 4 行依次为 Classes(g,m,r)、x@g、a@g、b@g、(a,b)@r\nd m.Cshift 0 1 2 3 4　得到 xa∼xb'),
        concept('coset','怎样比较两个代表？',
            '整数 1 和 4 同类，可以看出它们的差 4−1 和 0 同类。换成群里的乘法，0 换成单位元 e，−a 换成 a 的逆元 a⁻¹，工作台写作 Ginv(g,m,e,a)。下面的题要检验用 a⁻¹b 来比较两个元素是否可行。'),
        concept('subgroup','怎样从一个类找回其余各类？',
            '把 e 所在的类记作 H。上一题的陪集判据 m.Ccriterion 把 a∼b 换成 e∼a⁻¹b。因为 a⁻¹b 也在 g 中，这正好说 a⁻¹b∈H。换句话说，与 a 同类的 b 恰好是所有能写成 ah 的元素，其中 h∈H。只要证明 H 是子群，就知道原来的每一类都是一个左陪集。',
            'H = {w∈g | e∼w}\nm.Hout 从 h∈H 得到 h∈g 且 e∼h，m.Hin 从这两个条件得到 h∈H。\n\na∼b ⇔ a⁻¹b∈H ⇔ b∈aH'),
        concept('subgroup','把哪个集合代入子群的定义？',
            '任取一个类未必得到子群。比如两个除以 3 余 1 的数相加，结果除以 3 就余 2 了。要证明 e 所在的类 H 是子群，得检查 H⊆g、e∈H，且 H 对乘法和取逆封闭。\n工作台用 Subgroup(g,m,e,s) 表示 s 是群 (g,m,e) 的子群。这里要把 s 换成表示 H 的整个筛选式 {w@g|(e,w)@r}。用 m.SubDef 展开时，还要用到条件概括 v 和逆演绎 <。',
            'd m.SubDef {w@g|(e,w)@r}')
    ],
    groups:[
        group('从子群到分类，再倒过来想','先看整数的例子。再从任意一个与左乘相容的分类出发，试着找出决定整个分类的那一类。',[
            ['coset','证明 a∼b 当且仅当 e∼a⁻¹b。']
        ]),
        group('找回子群','把与 e 同类的元素收集起来，逐项检查子群的条件。',[
            ['subgroup','证明单位元所在的类是子群。']
        ])
    ],
    related:['symmetry-actions','sets-int','symmetry-product','symmetry-orbits']
};
const product={
    id:'symmetry-product',title:'正规子群与陪集乘法',entrance:['opt.symmetry.unique'],
    lead:'两个动作换个顺序，结果可能会变。正规子群能帮我们认出哪些差别可以忽略。本节先问怎样给两个类做乘法，最后再问从两个子群中各取一个动作，什么时候可以交换顺序。取得逆元后，读过正规子群的定义就能直接做最后一题。',
    visual:'symmetryProducts',figureBefore:before('need'),
    blocks:[
        illustrated('need','同一个例子，分别在左边和右边乘',
            '考虑实数轴上的变换 x ↦ ux+v，其中 u≠0。复合后仍是这种形式，恒等变换对应 u=1、v=0，逆变换是 x ↦ (x−v)/u，所以它们组成一个群。把 0 送到同一点的变换归为一类。f(x)=x 和 g(x)=2x 都把 0 留在原处。再取一个平移 z(x)=x+1，把它接到这两个变换的同一侧试试。',
            'zf 表示先做 f，再做 z。　fz 表示先做 z，再做 f。'),
        concept('need','为什么要看单位元所在的类',
            '上图中，固定 0 就是 v=0。这样的变换 x ↦ ux 包括恒等变换，对复合和取逆也封闭，组成子群 H。若 f、g 把 0 送到了同一点，再接上同一个变换，0 的像仍相同。可要是在它们之前先平移，比较的起点就变了。能否只检查 H 在这种变化中会怎样，就知道这套分类能不能用来乘两个类？'),
        concept('need','什么是正规子群',
            '先做 z，再做 t，最后做 z⁻¹，得到的 z⁻¹(tz) 叫作 t 的共轭（conjugate）。在上图中，取 t 为加倍，z 为向右平移一格。0 依次变成 1、2、1。原来 t 固定 0，它的共轭却不再固定 0。若任取 t∈H 和 z∈g，结果都留在子群 H 中，就称 H 为正规子群（normal subgroup）。',
            'Subgroup(g,m,e,h) 表示 h⊆g，含有 e，且对乘法和取逆封闭。\nNormal(g,m,e,h) 还要求任取 t∈h、z∈g 都有 z⁻¹(tz)∈h。\n\nd m.NormalDef h　展开 h 是正规子群的条件\nd m.SubDef h　展开其中的子群条件','normal'),
        concept('need','换掉哪个代表？',
            '沿用上一节的记号，a∼b 表示 (a,b)∈r，H 是 e 所在的类。把 a 所在的类记作 [a]，试着定义 [a][b]=[ab]。把 b 换成同类的 b′，由左乘相容，ab 和 ab′ 仍然同类。可要是换掉 a 呢？这一次相同的 b 在右边。',
            '有了条件概括 v 和逆演绎 <，就可以把 e 所在的类代入正规子群的定义。\nd m.NormalDef {w@g|(e,w)@r}'),
        concept('need','要检验的两条性质',
            '同时右乘任意 x∈g 都保持同类，叫作右乘相容，写作 RightStable(g,m,r)。取得上一节的陪集判据和集合论的筛选式 d{@|} 后，就能使用下面的右乘规则。若还没证明单位元所在的类是子群，可以先做「正规性够不够？」这道题。它已经给定 H 正规。',
            '第 0 至 4 行依次为 Classes(g,m,r)、x∈g、a∈g、b∈g、a∼b\n第 5 行为 RightStable(g,m,r)\nd m.Cshift 0 1 2 3 4　得到 xa∼xb\nd m.Cright 5 2 3 1 4　得到 ax∼bx'),
        concept('indexTwo','怎样把两个类相乘',
            '当 H 正规时，若 a∼a′ 且 b∼b′，先用右乘相容得到 ab∼a′b，再用左乘相容得到 a′b∼a′b′。由传递性，两个代表都换掉，结果还在原来的类里。各个陪集因此可以相乘。结合律从原来的群继承，单位元是 [e]，而 [a] 的逆元是 [a⁻¹]。把原来的群 (g,m,e) 记作 G，陪集组成的群就叫作商群（quotient group），记作 G/H。工作台里我们证明的是更换代表的规则。',
            '例如，整数按奇偶分类。用 [1] 代表奇数类，用 [0] 代表偶数类。\n[1] + [1] = [2] = [0]'),
        concept('indexTwo','只分成两类',
            '一个子群的不同左陪集的个数叫作它的指数（index）。例如偶数在整数加法群中的指数是 2，每个整数或者与 0 同类，或者与 1 同类。换成不一定交换的群，若两个陪集就能覆盖全群，还能像奇偶数那样让类与类相乘吗？',
            '指定 s∈g。对每个 x∈g，e∼x 和 s∼x 至少有一个成立。\n两个陪集也可以相同，因此还包括 H 等于整个群的情形。'),
        concept('cross','只有单位元是共同的，够吗？',
            '回到数轴。所有平移组成一个子群，所有把坐标乘以非零实数的变换组成另一个子群。平移中只有恒等变换固定 0，所以两个子群的交集只有单位元。可是先平移再加倍，和先加倍再平移，结果可以不同。上图已经说明，固定 0 的那个子群不正规。',
            '从 0 出发，先加 1 再加倍，得到 2。\n从 0 出发，先加倍再加 1，得到 1。'),
        concept('cross','两个子群都正规时',
            '现在任取群 g 中的两个正规子群 H、K。题面用 h、k 表示它们。两个子群都含有单位元，所以要表达 H∩K={e}，只需写出每个同时属于两者的元素都等于 e。',
            'Normal(g,m,e,h)　H 是正规子群\nNormal(g,m,e,k)　K 是正规子群\nVu:(u@h>u@k>u=e)　若 u∈H 且 u∈K，则 u=e')
    ],
    groups:[
        group('右乘为什么比左乘多一个条件','沿用上一节的分类，记 H 为单位元所在的类。要让 a∼b 推出 az∼bz，除了已知的左乘相容，还需要什么？',[
            ['need','从右乘相容推出 H 是正规子群。'],
            ['enough','反过来，从 H 正规推出右乘相容。']
        ]),
        group('哪些子群能用来构造商群？','在交换群里，z⁻¹(tz)=t，所以每个子群都正规。乘法不交换时，还有哪些子群一定能让类与类相乘？',[
            ['indexTwo','证明两个左陪集能覆盖全群时，单位元所在的类一定正规。']
        ]),
        group('从两个子群各取一个元素','这道选做题只用群和正规子群的定义及逆元的性质。先前讨论的是换代表后乘积是否同类，这次问交换顺序后乘积是否相等。',[
            ['cross','设正规子群 H、K 的交集只有单位元。任取 a∈H、b∈K，证明 ab=ba。']
        ])
    ],
    related:['symmetry-classes','symmetry-actions','arith-fractions']
};

const maps={
    id:'symmetry-hom',title:'同态与核',entrance:['opt.symmetry.unique'],
    lead:'回到开头的奇偶性问题。一个整数只记奇偶，丢掉了多少信息？只看那些和 0 有相同记录的整数，能不能判断任意两个整数的记录是否相同？',
    visual:'symmetryKernel',figureBefore:before('homUnit'),
    blocks:[
        illustrated('homUnit','先相加再取余，还是先取余再相加？',
            '把整数送到它除以 2 的余数。在右边只用 0、1 两个数，相加后再取余。试着换掉左边的一个加数，看看两条路是否总会在右下角会合。'),
        concept('homUnit','同态保留什么？',
            '给定两个群 (g,m,e) 和 (k,n,j)。若映射 f 从 g 到 k，而且对任意 a、b∈g 都满足 f(ab)=f(a)f(b)，就称它为群同态（group homomorphism）。等式左边先在 g 中做乘法，右边的乘法在 k 中做。',
            'Hom(g,m,k,n,f)　要求 Fn(f,g,k) 以及下式对所有 a、b∈g 成立\nAt(f,At(m,(a,b))) = At(n,(At(f,a),At(f,b)))'),
        concept('homUnit','同一张表里有两种乘法',
            '工作台的 Group(g,m,e) 与 Group(k,n,j) 分别记录出发和到达的群。给出同态时并没有说 f(e) 是什么。先看看保持乘法这一个要求能决定多少事情。',
            '若第 0 至 2 行依次为 Hom(g,m,k,n,f)、a@g、b@g\nd m.HomMap 0　得到 Fn(f,g,k)\nd m.MapClose 3 1　得到 At(f,a)@k\nd m.HomMul 0 1 2　得到 f(ab)=f(a)f(b)'),
        concept('homInv','到哪个群里找逆元？',
            '取逆记号 Ginv 的前三个参数指明在哪个群里计算。到了 k，单位元是 j，乘法也要用 n。使用逆元的性质时，也要引用说明 (k,n,j) 是群的那一行。',
            'f(a⁻¹) 写作 At(f,Ginv(g,m,e,a))\nf(a)⁻¹ 写作 Ginv(k,n,j,At(f,a))\n\n若第 0 至 2 行为 Group(g,m,e)、Group(k,n,j)、Hom(g,m,k,n,f)\nd m.HomUnit 0 1 2　得到 f(e)=j'),
        concept('fiber','哪些差别在映射后消失了？',
            '把映到目标群单位元 j 的元素收在一起，得到同态的核（kernel），记作 K。工作台用集合论的筛选式 d{@|} 写出这个集合。按奇偶取余时，K 是全体偶数。3 和 7 的像相同，两个数的差 7−3 在 K 里。换到一般的群，应该怎样写这个差？',
            'K={x@g|At(f,x)=j}\nm.KerOut 从 a∈K 得到 a∈g 且 f(a)=j，m.KerIn 从这两个条件得到 a∈K。\n\n这些规则中 x 表示正在筛选的元素。若你把映射也叫作 x，写成 At(x,x) 后，两个 x 都会被筛选式约束。给映射另取一个名字，例如 h，就能写成 At(h,x)。'),
        concept('injective','从一对元素到整个类',
            '按奇偶取余时，把 3 加到每个偶数上，恰好得到与 3 同像的所有整数。一般地，与 a 同像的 b 都满足 a⁻¹b∈K。记这个元素为 u，就有 b=au。反过来，每个 u∈K 都给出这样一个 b。所以与 a 同像的元素恰好组成集合 aK。',
            '若前 3 行依次给出两个群和同态，第 3、4 行为 a@g、b@g，d m.Fiber 0 1 2 3 4 得到 f(a)=f(b) ↔ a⁻¹b∈K。'),
        concept('injective','什么时候没有损失？',
            '如果 f(a)=f(b) 总能推出 a=b，就说 f 是单射（injection）。例如把每个整数加倍是单射，只记奇偶就不是。单射要求比较所有可能的输入对，能否把其中一个输入固定下来？',
            'OneToOne(g,k,f)　表示 f 是从 g 到 k 的映射，且对任意 a、b∈g，f(a)=f(b) ⇒ a=b。'),
        concept('kernel','核是正规子群吗？',
            '按奇偶取余时，核是全体偶数。给一个偶数先加上任意整数，再减去同一个数，当然还得到偶数。在乘法不交换的群里，把 u 夹在 v⁻¹ 和 v 之间，结果可能已不是 u。如果 u 在核里，结果是否还在核里？',
            '子群（subgroup）要求 K⊆g、e∈K，且 K 对乘法和取逆封闭。\n正规子群（normal subgroup）还要求对每个 u∈K 和 v∈g 都有 v⁻¹(uv)∈K。'),
        concept('kernel','怎样展开核的正规性条件？',
            'm.SubDef 和 m.NormalDef 分别展开子群和正规子群的定义。只用一个字母表示集合时，可以先试 d m.NormalDef h。把这个字母换成表示核 K 的整个筛选式，还需要条件概括 v 和逆演绎 <。展开后，要逐项验证这些条件。',
            'd m.SubDef {x@g|At(f,x)=j}\nd m.NormalDef {x@g|At(f,x)=j}')
    ],
    groups:[
        group('只保留乘法，还能保留什么？','整数按奇偶分类时，0 和加法都有对应的记录。换成任意两个群，哪些条件可以由其他条件推出来？',[
            ['homUnit','证明 f(e)=j。'],['homInv','证明 f(a⁻¹)=f(a)⁻¹。']
        ]),
        group('用一个集合记录所有丢掉的信息','先找出两个元素有相同的像的条件。再看能否用核判断同态是不是单射，以及核是否正规。这两题可以分开做。还没取得单元素集记号时，可以先证明核是正规子群。',[
            ['fiber','证明 f(a)=f(b) 当且仅当 a⁻¹b 属于核。'],
            ['injective','证明 f 是单射当且仅当核为 {e}。'],
            ['kernel','证明同态的核一定是正规子群。']
        ])
    ],
    related:['symmetry-actions','symmetry-classes','symmetry-product']
};

const orbits={
    id:'symmetry-orbits',title:'群作用与稳定子',entrance:['opt.symmetry.unique'],
    lead:'一个正方形的四个角依次标上 A、B、C、D。让它旋转或翻转后重新盖住原来的区域。假如只告诉你 A 到了哪里，你能猜出 C 的位置吗？把 C 换成 B 呢？',
    visual:'symmetryMarkers',figureBefore:before('samePoint'),
    blocks:[
        illustrated('samePoint','盯住一个角',
            '图中列出所有能把 A 送到指定位置的对称变换。底色标出 A，方框圈出你要找的角。先让方框圈住与 A 相邻的 B，再换成与 A 斜对的 C。看哪一次两幅图给出的答案相同。'),
        concept('samePoint','动作和点是两种对象',
            '正方形有八种对称，角却只有四个。把动作组成的群记作 g，把可以移动的点组成的集合记作 s。给定动作 a 和点 x，用 a·x 表示移动后的点。可以从 x 到达的所有位置组成 x 的轨道（orbit）。在图中，每个角的轨道都包含四个角。',
            'a、b∈g　　ab 是合成的动作，仍在 g 中\nx∈s　　 　a·x 是移动后的点，仍在 s 中'),
        concept('samePoint','群作用的定义',
            '给定群 (g,m,e)。从 g×s 到 s 的映射 p 若满足下面两个等式，就称 p 是 g 在 s 上的左群作用（left group action），简称群作用。第一条说不做动作，点留在原处。第二条说把两个动作合成后再去移动点，和依次移动两次结果相同。',
            '对任意 a、b∈g 和 x∈s\n  e·x=x\n  (ab)·x=a·(b·x)\n\n工作台用 Action(g,m,e,s,p) 表示这些条件。\nab 写成 At(m,(a,b))，a·x 写成 At(p,(a,x))。','action'),
        concept('samePoint','怎样把连续的动作拆开？',
            '例如 a 是顺时针转 90°，b 是左右对调。要找 (ab)·A，先看 b 把 A 送到哪里，再从那里顺时针转 90°。工作台中，下面三条规则分别用来确认终点属于 s、消去单位元、拆开合成的动作。',
            '第 0 至 3 行依次为 Action(g,m,e,s,p)、a@g、b@g、x@s\nd m.ActClosed 0 1 3　得到 a·x∈s\nd m.ActUnit 0 3　得到 e·x=x\nd m.ActMul 0 1 2 3　得到 (ab)·x=a·(b·x)'),
        concept('samePoint','哪些动作看不出来？',
            '沿 AC 所在的对角线反射，A 没动，B 和 D 却交换了。把所有固定 x 的动作收在一起，叫作 x 的稳定子（stabilizer）。把图中的 A 送回左上角。此时图上列出的两种变换，正好就是 A 的整个稳定子。',
            't 固定 x　写作 t·x=x\nx 的稳定子是集合 {t∈g | t·x=x}。'),
        concept('predict','到达不同终点的动作为什么一样多？',
            '把 x 的稳定子记作 H。单位元固定 x，接连做两个固定 x 的动作也固定 x。一个动作若把 x 留在原处，沿原路退回时 x 也不动。所以 H 包含单位元，并且对乘法和取逆封闭，是 g 的子群（subgroup）。',
            '选定一个能把 x 送到目标位置的动作 a。\n按前题的判据，b 也能到那里 ⇔ a⁻¹b∈H ⇔ b=ah，其中 h∈H。'),
        concept('predict','按终点给动作分组',
            '先做任意一个固定 x 的动作 h，再做 a，就能列出所有到达同一终点的走法。不同的 h 会给出不同的 ah，因为左乘 a⁻¹ 就能找回 h。这样的一组叫作 H 的左陪集（left coset），记作 aH。x 的轨道上每个点对应一组，每组和 H 一样大。',
            '对有限群，把各组的大小相加，就得到轨道–稳定子定理（orbit–stabilizer theorem）给出的计数公式。\n群的元素数 = 轨道中的点数 × 稳定子中的元素数\n\n正方形的 8 个对称 = A 的 4 个可能终点 × 每个终点的 2 种走法'),
        concept('predict','只检查把 A 留在原位的动作，够吗？',
            '恒等变换和沿 AC 的反射都固定 A，却把 B 送到了不同的地方。它们都固定 C。若把 A 送往别处，会不会有两个动作把 C 送到不同的地方？假设真有这样的例外，看看能从中推出什么。',
            '两个动作在 x 上结果相同，在 y 上结果不同。\n能否找到一个动作，让 x 留在原处却移动 y？'),
        concept('changePoint','换坐标之后，什么才算同一个点？',
            '若用 b 把新坐标换回旧坐标，旧坐标中的点 x 在新坐标里应写作 y=b⁻¹·x。要在新坐标里做原来的动作 a，先用 b 换回去，做 a，再用 b⁻¹ 返回。新坐标中的动作 c=b⁻¹(ab) 就是 a 的共轭（conjugate）。',
            '旧坐标　点 x，动作 a\n新坐标　点 y=b⁻¹·x，动作 c=b⁻¹(ab)\n\n例如 b 为顺时针转 90° 时，旧图左上角在新图中是左下角。')
    ],
    groups:[
        group('先看两个动作把同一个点送到哪里','两个不同的动作可以把同一个点送到同一处。能否把比较两个终点的问题，换成检查一个动作是否固定了起点？',[
            ['samePoint','证明 a·x=b·x 当且仅当 a⁻¹b 固定 x。']
        ]),
        group('换一个点，换一套坐标','一个问题问能否固定 x 而移动 y，另一个比较换坐标前后的稳定子。两题都可以用前题的判据，任选其一先做。',[
            ['predict','若知道 x 的终点还不足以确定 y 的终点，证明一定有固定 x 却移动 y 的动作。'],
            ['changePoint','证明 a 固定 x 当且仅当共轭后的动作固定新坐标中的 y。']
        ])
    ],
    related:['symmetry-equations','symmetry-classes','symmetry-hom']
};

export const symmetrySections=[mappings,actions,equations,classes,product,maps,orbits].map((s,i)=>({
    ...s,chapter:symmetryChapter.id,number:i+1,questions:s.groups.flatMap(g=>g.questions),readings:[]
}));
export const symmetryGroupFor=new Map(symmetrySections.flatMap(s=>s.groups.flatMap(g=>g.questions.map(q=>[q.id,g]))));

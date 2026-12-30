import {symmetryProblems} from './symmetry-problems.mjs';

// Prerequisites describe mathematical dependencies, not the reading order.
const courses={
    graph:[1217,559,200,'图有包含关系，取值会不同吗？',
        '设 f 和 h 都是从 d 到 r 的映射。已知 f 中的每个有序对也在 h 中，写作 f<h。证明对每个 x∈d 都有 f(x)=h(x)。',
        '固定 x∈d。假如 h 里有两个第一项都是 x 的有序对，它们的第二项能不同吗？',[
            [40,'用 m.MapValue 得到 (x,f(x))∈f。按 d< 展开 f⊆h，就能把这个有序对放进 h。用 m.MapEq 读出 h(x)=f(x)。题面要求 f(x)=h(x)，还要把等号翻过来，再对 x 概括。']
        ]],
    ext:[1218,[555,559,564,565],500,'每个输入的像都一样，两个图就相等吗？',
        '设 f 和 h 都是从 d 到 r 的映射。对每个 x∈d，已知 f(x)=h(x)。证明 f=h。这里的等号表示两个有序对集合相等。',
        '外延公理要你比较任意集合 z 是否属于这两个图。若只知道 z∈f，怎样从 z 找到一个可以代入 f 的输入？',[
            [50,'展开 dvFn，取出 f⊆d×r。对 z∈d×r 用 .X，得到 z=(Pr1(z),Pr2(z)) 和 Pr1(z)∈d。试着只用第一项和 f 写出第二项。'],
            [80,'记 x=Pr1(z)、y=Pr2(z)。把 z=(x,y) 代入 z∈f，得到 (x,y)∈f。用 m.MapEq 读出 f(x)=y。又有 f(x)=h(x)，因此 z=(x,h(x))。m.MapValue 保证这个有序对在 h 中。交换 f 和 h 再用一次同样的推理。']
        ]],
    right:[1199,559,400,'能从左边撤销，就能从右边撤销吗？',
        '给定群中的 a、b，已知 ba=e。证明 ab=e。从结合律、左单位律和左逆的存在性出发，还不能假定 ae=a。',
        '群中每个元素都有左逆。除了 a，你还可以把这条公理用在哪个元素上？',[
            [40,'取 v∈g 使 vb=e。试从 ab=e(ab) 出发，用 vb 换掉 e。四个因子中有哪两个可以合并成 e？'],
            [80,'按结合律，(vb)(ab)=v(b(ab))。再算 (ba)b，把 b(ab) 化为 b。这段计算先在假设 v∈g 且 vb=e 下录成引理，再消去存在量词。']
        ]],
    unit:[1208,'right',300,'单位元放在右边还管用吗？',
        '群的定义只要求 ea=a。证明每个 a 也满足 ae=a。若 ba=e，上一题已经给出 ab=e。',
        '左单位律告诉你 ea=a。给定 a，能不能把 ae 和 ea 都看成同一串动作？',[
            [60,'取 b 使 ba=e。比较 a(ba) 和 (ab)a。右逆定理把 ab 换成 e，最后用左单位律。']
        ]],
    unique:[1200,'unit',200,'左逆和右逆一定相同吗？',
        '给定群中三个元素 a、b、c，已知 ba=e 且 ac=e。证明 b=c。可以分别使用 m.GunitL 和 m.GunitR。',
        '怎样在一个乘积里同时用上 ba 和 ac？',[
            [40,'比较 (ba)c 和 b(ac)。两边括号内的乘积都是 e，但消去单位元后各自留下的元素不同。']
        ]],
    existence:[1209,'unique',300,'每个元素恰有一个左逆',
        '对任意 a∈g，证明恰有一个 b∈g 使 ba=e。题面中的 E!b 要求存在性和唯一性。完成后，后面的题就可以用 Ginv(g,m,e,a) 表示 a 的逆元。',
        '现在拿到的是两个左逆。上一题比较的是哪两种逆？',[
            [60,'任取两个左逆 b、c。先把 ca=e 变成 ac=e，再用左右逆相等。把所得的唯一性和 m.GinvL 给出的存在性合起来，按 dE! 收回。']
        ]],
    interchange:[1219,'unit',500,'横竖两种算法，能一直不同吗？',
        '同一集合 g 上有两种群乘法，分别记作 · 和 ∘，共用单位元 e。任意四个元素排成方阵，先横算再竖算与先竖算再横算的结果总相同。证明任意 a、b 都满足 a∘b=a·b，而且 a·b=b·a。题面中 m 表示横向的 ·，n 表示纵向的 ∘。',
        '四格都可以自由填写。怎样让每一行和每一列算完后都只留下一个原来的元素？',[
            [50,'把 a、b 填在主对角线上，另两格都填 e。横着使用 m 的单位律，竖着使用 n 的单位律。两种顺序最后各剩哪种运算？'],
            [80,'换到另一条对角线，右上填 a，左下填 b。按行读仍是先 a 后 b，按列读却反过来了。将所得等式和第一次的等式接起来。']
        ]],
    equation:[1210,'existence',400,'怎样解方程 ax=b？',
        '对任意 a、b、x∈g，证明 ax=b 当且仅当 x=a⁻¹b。一个方向找出解必须是什么，另一个方向检验它确实能解方程。',
        '为了单独留下 x，乘上 a⁻¹ 时可以任选一边吗？',[
            [40,'从 (a⁻¹a)x 和 a⁻¹(ax) 开始。一个括号里是 e，另一个括号里是 b。'],
            [70,'代回去时改算 a(a⁻¹b)。这次需要 aa⁻¹=e。把两个方向各录为一条带条件的规则，再合成双条件。']
        ]],
    reverse:[1201,'existence',300,'怎样撤销两个动作？',
        'ab 表示先做 b，再做 a。证明 (ab)⁻¹=b⁻¹a⁻¹。这个结论应当对任意群都成立。',
        '若要认出一个元素是 ab 的逆元，只需检验哪个乘积？',[
            [30,'把 b⁻¹a⁻¹ 放在 ab 左边，先把最靠近的 a⁻¹ 和 a 括起来。'],
            [60,'记 t=b⁻¹a⁻¹。用 (ta)b=t(ab)，把 ta 化为 b⁻¹。检查 t 和 ab 都属于群后，用 m.InvEq。']
        ]],
    commute:[1211,'reverse',300,'做两次总能复原，次序还重要吗？',
        '假设群中每个 x 都满足 xx=e。任取 a、b，证明 ab=ba。注意假设说的是每个元素，远比只知道 aa=bb=e 强。',
        '若 xx=e，x 和 x⁻¹ 有什么关系？能这样处理的元素有哪些？',[
            [60,'除 a、b 外，ab 也在群里。把 (ab)⁻¹ 的两种写法放在一起比较。']
        ]],
    conjugate:[1202,'existence',300,'换坐标会改变乘法吗？',
        '固定群中的 z。把 a 换成 z⁻¹(az)，简写成 C(a)。证明 C(a)C(b)=C(ab)。题面将 C 全部展开，三处用的是同一个 z。',
        '给 a、b 各换一次坐标，比给整个 ab 换一次坐标多做了哪两个动作？',[
            [30,'把左边按次序写成六个因子的乘积。比较两边，哪两个相邻因子能合成单位元？'],
            [60,'用两次结合律得到 z⁻¹(a(z(z⁻¹(bz))))。再反用一次结合律，让 zz⁻¹ 结合。']
        ]],
    translation:[1220,'existence',300,'固定一个点，就得固定所有点吗？',
        '映射 f 把群 g 映到自身，且对任意 u、v∈g 都有 f(uv)=u f(v)。已知 f(a)=a。对任意 b∈g，证明 f(b)=b。注意等式右边只有 v 经过了 f。',
        '已知一个点 a 的去向。只允许在 a 左边乘一个群元素，你能到达哪些点？',[
            [60,'找 u 使 ua=b。试把 ba⁻¹ 代入，用结合律验算，再在题设的等式中取 v=a。']
        ]],
    coset:[1203,'existence',500,'只看单位元所在的类，够不够？',
        '设 r 是与左乘相容的等价关系。用 a∼b 表示 (a,b)@r。证明 a∼b 当且仅当 e∼a⁻¹b。',
        '整数里要判断 a、b 除以 3 的余数是否相同，可以只检查 b−a。换成乘法后，为什么 a⁻¹ 放在哪一侧会有区别？',[
            [50,'把 a 变成 e 时，b 要和它一起变。反过来从 e 回到 a 时，a⁻¹b 会变成什么？'],
            [80,'反向先证 a(a⁻¹b)=b。用这个等式和 ae=a 把目标还原成 ae∼a(a⁻¹b)，再用左乘相容。']
        ]],
    subgroup:[1204,'coset',600,'单位元所在的类为什么是子群？',
        '设 H={w∈g | e∼w}。证明 H 是 g 的子集，含有 e，且对乘法、取逆封闭。工作台写作 Subgroup(g,m,e,{w@g|(e,w)@r})。',
        '已知 e∼b，同时左乘什么能让右端变成 ab？左端和 e 有什么关系？',[
            [60,'自反性给出 e∼e。从 e∼b 得 ae∼ab。把 ae 换成 a，再想想 e∼a 可以接在哪里。'],
            [100,'求逆时，把 e∼a 反过来读成 a∼e。用陪集判据得到 e∼a⁻¹e，再消去右边的单位元。']
        ]],
    need:[1205,'subgroup',500,'能换代表，子群必须满足什么？',
        '设 H 为单位元所在的类。除了左乘相容，现在还假设同时右乘也保持同类关系。证明 H 是正规子群。',
        '在数轴的例子里，两个变换都固定 0。若同时右乘也能保持同类，先把 0 平移到 1 后，这两个变换还能把 1 送到不同的地方吗？',[
            [80,'上一节已证 H 是子群。将 e∼t 两侧同时右乘 z 得 ez∼tz。把左端的 ez 换成 z，再应用陪集判据。']
        ]],
    enough:[1206,'coset',800,'正规性够不够？',
        '反过来，已知单位元所在的类 H 是正规子群。证明 a∼b 时，对任何 c 都有 ac∼bc。这样，乘积左边的代表也能更换。',
        '在同一个左陪集里，b 可以写成 a 乘上 H 中的某个元素。这样写以后，ac 与 bc 有什么共同的因子？',[
            [80,'取 t=a⁻¹b。由陪集判据得 t∈H。把 b 写成 a·t 后，bc 就是 a(tc)。现在要比较 c 和 tc。'],
            [140,'正规性说明 c⁻¹(tc)∈H。用陪集判据把这句话改写成 c∼tc，再同时左乘 a。']
        ]],
    indexTwo:[1207,'subgroup',1000,'两个陪集就能覆盖全群，为什么子群一定正规？',
        '给定 s∈g。对每个 x∈g 都有 e∼x 或 s∼x。证明单位元所在的类 H 一定正规。两个代表也可以同类，此时 H 就是整个群。',
        '若 t∈H，左乘 t 能把 H 以外的元素送进 H 吗？只剩一个别的类时，这意味着什么？',[
            [100,'任取 t∈H 和 z∈g。由陪集判据，要证 z⁻¹(tz)∈H，只需证 z∼tz。先看 z 和 e 是否同类，再看 tz。若两者都与 s 同类，用对称性和传递性。'],
            [180,'若 e∼z，同时左乘 t 得 t∼tz。再用 e∼t，便有 z∼tz。若 e∼tz，由 e∼t 得 t∼tz。陪集判据给出 e∼t⁻¹(tz)，即 e∼z，回到了第一种情况。']
        ]],
    cross:[1224,'existence',800,'两个正规子群的元素何时可以交换？',
        '设 H、K 是群 g 的两个正规子群，且 H∩K={e}。任取 a∈H 和 b∈K，证明 ab=ba。这里没有假设 H 或 K 内部的乘法可交换。题面用 h、k 表示这两个子群。',
        '从 ab 换到 ba，相差了一个什么动作？如果能把这个差别同时看成 H 和 K 中的元素，会发生什么？',[
            [80,'比较 ab 和 ba 时，考虑 c=a⁻¹b⁻¹ab。把它写成 a⁻¹(b⁻¹(ab))，由 H 正规可知括号里的元素属于 H。要用 K 的正规性，应该把哪三个因子放在一起？'],
            [140,'在 K 中先取 b⁻¹，再用 a 共轭，最后右乘 b。用两次结合律把 (a⁻¹(b⁻¹a))b 改写为 c。由交集条件得 c=e。此时 a 和 b⁻¹(ab) 分别是 a⁻¹ 的左逆和右逆。']
        ]],
    homUnit:[1212,'existence',300,'同态把单位元送到哪里？',
        '设 f 是从群 (g,m,e) 到群 (k,n,j) 的同态。证明 f(e)=j。定义只要求 f 保持乘法。',
        '群中的元素如果满足 xx=x，能不能断定它是谁？',[
            [60,'令 x=f(e)。由 ee=e 和保持乘法得 xx=x。在目标群中考虑 (x⁻¹x)x=x⁻¹(xx)。']
        ]],
    homInv:[1213,'homUnit',300,'先取逆还是先映射？',
        '对任意 a∈g，证明 f(a⁻¹)=f(a)⁻¹。左边的逆在 g 中取，右边的逆在 k 中取。',
        '哪两个像相乘，应当得到目标群的单位元 j？',[
            [60,'把 a⁻¹a=e 映过去，得到 f(a⁻¹)f(a)=f(e)=j。在 k 中用 m.InvEq 认出 f(a) 的逆元。']
        ]],
    fiber:[1214,'homInv',600,'哪些元素有相同的像？',
        '把 f 的核记作 K={x∈g | f(x)=j}。对任意 a、b∈g，证明 f(a)=f(b) 当且仅当 a⁻¹b∈K。',
        '若暂且只看目标群里的两个元素，怎样把比较它们是否相等变成与 j 比较？',[
            [60,'先在任意群中证明 a=b 当且仅当 a⁻¹b=e。反向可比较 a⁻¹ 的一个左逆和一个右逆。'],
            [100,'在目标群中代入 f(a) 和 f(b)。用前题和同态的定义将 f(a)⁻¹f(b) 改写成 f(a⁻¹b)。']
        ]],
    injective:[1215,'fiber',1000,'只检查核，能判断是否为单射吗？',
        '证明 f 是单射当且仅当它的核等于单元素集 {e}。一个方向的结论是集合相等，另一个方向的结论要求比较任意两个原像。',
        '核中的每个元素都和哪个已知元素有相同的像？',[
            [100,'若 f 为单射，比较 f(a) 和 f(e) 即可判断核中的 a。用外延公理把成员条件变成集合等式。'],
            [180,'反过来用上一题把 f(a)=f(b) 换成 a⁻¹b∈K。把 K 换成 {e}，再把 a⁻¹b=e 换成 a=b。']
        ]],
    kernel:[1216,'fiber',1000,'核为什么一定正规？',
        '设 K={x∈g | f(x)=j}。证明 K 是正规子群。除了子群的各个条件，还要证明对每个 u∈K 和 v∈g 都有 v⁻¹(uv)∈K。',
        '把一个核中的元素乘到 v 的左边，它在目标群里会留下什么痕迹？',[
            [100,'若 u∈K，则 f(uv)=f(v)。让 v 也在核中，就得到乘法封闭。比较 f(u) 和 f(e) 则能用同像判据处理取逆。'],
            [180,'把 f(v)=f(uv) 代入同像判据。这样就能直接认出 v⁻¹(uv) 属于核，无需展开三个因子的像。']
        ]],
    samePoint:[1221,'existence',500,'两次移动的终点相同吗？',
        '群 g 作用在集合 s 上。给定 a、b∈g 和 x∈s，证明 a·x=b·x 当且仅当 (a⁻¹b)·x=x。题面中 m 合成两个动作，p 让一个动作移动一个点。',
        '从同一个终点倒着走，怎样才能回到 x？',[
            [50,'假设 a·x=b·x，把 a⁻¹ 作用到两边。用 m.ActMul 合并两次作用，再用 a⁻¹a=e。'],
            [80,'反过来，把 a 作用到 (a⁻¹b)·x=x 两边。先在群中算出 a(a⁻¹b)=b，再用这个等式替换作用里的群元素。']
        ]],
    predict:[1222,'samePoint',400,'能让一个点不动，另一个点换位置吗？',
        '动作 a、b 把 x 送到同一处，却把 y 送到不同的地方。证明存在 t∈g，使 t·x=x 且 t·y≠y。其他点的位置不受限制。',
        '给 a 和 b 接上相同的下一步，x 的两个终点仍会重合。y 的两个终点有没有可能也变成同一个点？',[
            [40,'对 x、y 各用一次终点相同的判据。两个判据里比较的是同一对动作。'],
            [70,'在 y 的双条件两边同时加上否定，用 .<>rn。把所得结论和 x 的结论合起来，补上 a⁻¹b∈g，再用 <.Eirp 引入存在量词。']
        ]],
    changePoint:[1223,'samePoint',400,'换了坐标，原来的不动点在哪里？',
        '用 b 把新坐标换回旧坐标。原来的点 x 在新坐标里写作 y=b⁻¹·x，原来的动作 a 写作 c=b⁻¹(ab)。证明 x=a·x 当且仅当 c·y=y。题面把 y 和 c 都展开了。',
        '新坐标里的 y 和旧坐标里的 x 表示同一个点。哪个动作能把 y 送回 x？',[
            [40,'先用 m.ActMul 和 bb⁻¹=e 证明 b·y=x。要认出 c=b⁻¹(ab)，试把终点判据中的两个动作分别取成 b 和 ab。'],
            [70,'判据左侧是 b·y=(ab)·y。把右边拆成 a·(b·y)，再把两处 b·y 一起换成 x。']
        ]]
};

const mapping=['mapping'], base=[...mapping,'base'];
const afterRight=[...base,'right'], afterUnit=[...afterRight,'unit'];
const inverse=[...afterUnit,'unique','inverse'];
const classes=[...inverse,'classes'], criterion=[...classes,'criterion','subgroupDefinition','sub'];
const subgroup=[...criterion,'subgroup'];
const normal=[...subgroup,'normal','stable'];
const hom=[...inverse,'hom'], kernel=[...hom,'homUnit','homInv','kernelDefinition'];
const setup={
    graph:mapping,ext:mapping,
    right:base,unit:afterRight,unique:afterUnit,existence:[...afterUnit,'unique'],
    interchange:afterUnit,equation:inverse,reverse:inverse,commute:[...inverse,'reverse'],conjugate:inverse,translation:inverse,
    coset:classes,subgroup:criterion,need:normal,enough:[...criterion,'normal','stable'],indexTwo:normal,
    cross:[...inverse,'subgroupDefinition','normal'],
    homUnit:hom,homInv:[...hom,'homUnit'],fiber:kernel,
    injective:[...kernel,'fiber','injectiveDefinition'],
    kernel:[...kernel,'fiber','subgroupDefinition','normal','kernelSubset'],
    samePoint:[...inverse,'action'],predict:[...inverse,'action','samePoint'],changePoint:[...inverse,'action','samePoint']
};

export function symmetryLessons(lesson){
    return symmetryProblems.map(({key,target,issuedRule})=>{
        const [number,parent,reward,title,intro,ask,hints]=courses[key];
        const requires=Array.isArray(parent)?parent:[typeof parent==='number'?parent:'opt.symmetry.'+parent];
        const q=lesson(number,'symmetry.'+key,559,requires,reward,title,target,intro,ask,hints);
        return {...q,group:'12',fsSetup:setup[key],issuedRule};
    });
}

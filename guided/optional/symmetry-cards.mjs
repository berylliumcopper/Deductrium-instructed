// The reference and the proof compiler share the same list of public rules.
// Proof construction may use more local recordings than the reader needs.
export const groupCards=[];
function card(key,title,description,example,pitfall,items){
    groupCards.push({key,title,description,example,pitfall,items});
}

card('mapping','映射与函数值','用一张有序对的表表示函数。Fn(f,d,r) 要求 f⊆d×r，且 d 中每个 x 都恰有一个 y 使 (x,y)∈f。把这个 y 写成 At(f,x)。',
    '第 0、1、2 行分别为 Fn(f,d,r)、x@d、(x,y)@f\nd m.MapValue 0 1　得到 (x,At(f,x))@f\nd m.MapClose 0 1　得到 At(f,x)@r\nd m.MapEq 0 1 2　得到 At(f,x)=y',
    '三条规则都需要 Fn(f,d,r) 和 x∈d。光写出 At(f,x)，不能断定这个值属于 r。把 y 换成另一个函数的值时，工作台还会复查这条引理的推导。若提示缺少规则，请检查能否使用 c、<、> 和 v 这四个前缀。',[
        ['dvFn','Fn(f,d,r)　f 是从定义域 d 到陪域 r 的映射。','Fn'],
        ['dfAt','At(f,x)　若 x 在 f 中恰有一个对应值，就取这个值。','At'],
        ['m.MapEntry','映射取值定理。每个输入与它的像配成图中的一对，且这个像属于陪域。m.MapValue 和 m.MapClose 分别取出这两个结论。'],
        ['m.MapValue','把函数值写回映射的图。'],
        ['m.MapClose','函数值属于陪域。'],
        ['m.MapEq','从图中的一对读出函数值。'],
        ['m.bIn','限域全称实例化。例如由 ∀x(x∈d → P(x)) 和 a∈d 得 P(a)。']
    ]);
card('base','群的定义与基本性质','Group(g,m,e) 表示 m 是 g×g 到 g 的映射，e∈g，乘法满足结合律、左单位律，且每个元素有左逆。记 ab=At(m,(a,b))。',
    '第 0 至 3 行分别为 Group(g,m,e)、a@g、b@g、c@g\nd m.Gmap 0　得到 Fn(m,gXg,g)\nd m.Gidentity 0　得到 e@g\nd m.Gclosed 0 1 2　得到 ab∈g\nd m.Gassoc 0 1 2 3　得到 (ab)c=a(bc)\nd m.GunitL 0 1　得到 ea=a\nd m.GinvL 0 1 t　得到 ∃t(t∈g ∧ ta=e)',
    'm.GinvL 末尾填新变量名。结论仍有存在量词，不能直接把 t 当作给定元素。',[
        ['dvGroup','Group(g,m,e)　集合 g、乘法 m 和左单位元 e 满足群的定义。','Group'],
        ['m.Gmap','群的乘法映射。'],['m.Gidentity','左单位元属于群。'],
        ['m.Gclosed','乘法封闭性。'],['m.Gassoc','结合律。'],
        ['m.GunitL','左单位律。'],['m.GinvL','左逆存在性。']
    ]);
card('right','左逆也是右逆','若 ba=e，就有 ab=e。',
    '依次给出群、a∈g、b∈g、ba=e\nd m.GinvR 0 1 2 3　得到 ab=e',
    '这里交换因子的依据是乘积等于单位元。任意两个因子未必能交换。',[['m.GinvR','右逆定理。']]);
card('unit','右单位律','左单位元也可以从右边消去。',
    '第 0、1 行为群、a∈g\nd m.GunitR 0 1　得到 ae=a',
    '与左单位律 m.GunitL 对照，注意 e 在哪一侧。',[['m.GunitR','右单位律。']]);
card('unique','左逆与右逆相等','若 ba=e 且 ac=e，则 b=c。',
    '依次给出群、a∈g、b∈g、c∈g、ba=e、ac=e\nd m.CompareLR 0 1 2 3 4 5　得到 b=c',
    '先给出 ba=e，再给出 ac=e。要把 b 和 c 比作同一元素的左逆、右逆，两条等式中的 a 必须相同。',[
        ['m.CompareLR','同一元素的左逆和右逆相等。']
    ]);
card('inverse','左逆的唯一存在性与取逆','群中每个 a 恰有一个左逆，记作 a⁻¹。工作台用 Ginv(g,m,e,a) 指明在哪个群里取逆。',
    '依次给出群、a∈g、b∈g、ba=e\nd m.InvClosed 0 1　得到 a⁻¹∈g\nd m.InvLeft 0 1　得到 a⁻¹a=e\nd m.InvRight 0 1　得到 aa⁻¹=e\nd m.InvEq 0 1 2 3　得到 a⁻¹=b',
    'm.InvEq 检查的是 ba=e。若只有 ab=e，要先把它换成 ba=e。',[
        ['m.Gunique','每个群元素恰有一个左逆。'],['dfGinv','Ginv(g,m,e,a)　a 在群 (g,m,e) 中的逆元。','Ginv'],
        ['m.InvDef','逆元的取值定理。由存在证明和 dfGinv 得到，m.InvClosed 和 m.InvLeft 分别取出所属集合和左逆等式。'],
        ['m.InvClosed','逆元属于原群。'],['m.InvLeft','逆元左乘原元素。'],
        ['m.InvRight','逆元右乘原元素。'],['m.InvEq','认出一个逆元。']
    ]);
card('reverse','乘积的逆元','撤销两个动作时，后做的要先撤销。',
    '依次给出 Group(g,m,e)、a@g、b@g\nd m.Gproduct 0 1 2　得到 (ab)⁻¹=b⁻¹a⁻¹',
    '留意右边两个因子的次序。',[['m.Gproduct','乘积取逆。']]);
card('classes','等价关系与左乘相容','记 a∼b 为 (a,b)∈r。要求 r⊆g×g，满足自反性、对称性、传递性，且同时左乘任一群元素保持同类。',
    '依次给出 Classes(g,m,r)、x∈g、a∈g、b∈g、a∼b\nd m.Crefl 0 2　得到 a∼a\nd m.Csym 0 2 3 4　得到 b∼a\nd m.Cshift 0 1 2 3 4　得到 xa∼xb',
    '左乘相容只允许把同一个元素乘到左边。',[
        ['dvClasses','Classes(g,m,r)　r 是与左乘相容的等价关系。','Classes'],
        ['m.Crefl','自反性。'],['m.Csym','对称性。'],['m.Ctrans','传递性。'],['m.Cshift','左乘相容。']
    ]);
card('criterion','陪集判据','比较 a 和 b 是否同类，可以改为比较 e 和 a⁻¹b。',
    '依次给出群、Classes(g,m,r)、a∈g、b∈g\nd m.Ccriterion 0 1 2 3　得到 a∼b ↔ e∼a⁻¹b',
    '规则给出的是 e∼a⁻¹b。要把它写成 a⁻¹b∈H，还需说明 a⁻¹b∈g，因为 H={w∈g | e∼w}。',[
        ['m.Ccriterion','左陪集的判据。']
    ]);
card('subgroupDefinition','子群的定义','群中的一个子集如果含有单位元，并且对乘法、取逆封闭，就叫作子群。',
    'd m.SubDef h　展开 h 是子群的四个条件',
    'm.SubDef 按群 (g,m,e) 展开。把 h 换成筛选式时，需要条件概括 v 和逆演绎 <。式中不能有自由的 u 或 v，因为它们已经用作定义里的约束变量。',[
        ['dvSubgroup','Subgroup(g,m,e,h)　h 是群 (g,m,e) 的子群。','Subgroup'],
        ['m.SubDef','给出一个集合，展开它成为子群的条件。']
    ]);
card('sub','单位元所在的类','把与 e 同类的元素收在一起，记作 H={w∈g | e∼w}。',
    '第 0、1 行为 a∈g、e∼a\nd m.Hin 0 1　得到 a∈H\nd m.Hout 2　得到 a∈g ∧ e∼a',
    'H 是纸上的简写。在工作台输入这个集合时写 {w@g|(e,w)@r}。',[
        ['m.Hin','证明属于 H。'],['m.Hout','拆开 H 的成员条件。'],['m.Hsubset','H 是 g 的子集。']
    ]);
card('subgroup','单位元所在的类是子群','只要分类与左乘相容，单位元所在的类 H 就是子群。',
    '第 0、1 行为 Group(g,m,e)、Classes(g,m,r)\nd m.Hsubgroup 0 1　得到 Subgroup(g,m,e,{w@g|(e,w)@r})',
    '这里选的是 e 所在的类，其他类不一定含有 e。',[
        ['m.Hsubgroup','单位元所在的类是子群。']
    ]);
card('normal','正规子群的定义','子群 h 中的每个元素经任意群元素共轭后都留在 h 中，就称 h 是正规子群。',
    '第 0 行为 Normal(g,m,e,h)\nd m.NormalDef h\nd <<.<>1 1 0\nd .&1 2　得到 Subgroup(g,m,e,h)\nd .&2 2　得到对任意 t∈h、z∈g，z⁻¹(tz)∈h',
    '共轭用的 z 可以取遍整个群。m.NormalDef 按群 (g,m,e) 展开，集合中不能有自由的 u 或 v。示例从第二条命令起还要用到逆演绎元定理和命题逻辑定理包。',[
        ['dvNormal','Normal(g,m,e,h)　h 是正规子群。','Normal'],
        ['m.NormalDef','给出一个集合，展开它成为正规子群的条件。']
    ]);
card('stable','右乘相容','若 a∼b 时，对任意 z∈g 都有 az∼bz，就称这个关系与右乘相容。',
    '依次给出 RightStable(g,m,r)、a∈g、b∈g、z∈g、a∼b\nd m.Cright 0 1 2 3 4　得到 az∼bz',
    'm.Cright 需要右乘相容，只有 Classes(g,m,r) 还不够。',[
        ['dvRightStable','RightStable(g,m,r)　r 与右乘相容。','RightStable'],
        ['m.Cright','同时右乘保持同类。']
    ]);
card('hom','群同态','群同态是保持乘法的映射。f(ab) 里的乘法用 m，f(a)f(b) 的乘法用 n。',
    '依次给出 Hom(g,m,k,n,f)、a∈g、b∈g\nd m.HomMap 0　得到 Fn(f,g,k)\nd m.MapClose 3 1　得到 f(a)∈k\nd m.HomMul 0 1 2　得到 f(ab)=f(a)f(b)',
    '两个群的单位元不在 Hom 的参数中。',[
        ['dvHom','Hom(g,m,k,n,f)　映射 f 从 g 到 k，保持乘法。','Hom'],
        ['m.HomMap','取出映射条件。'],['m.HomMul','保持乘法。']
    ]);
card('homUnit','同态保持单位元','单位元的像是目标群的单位元。',
    '依次给出 Group(g,m,e)、Group(k,n,j)、Hom(g,m,k,n,f)\nd m.HomUnit 0 1 2　得到 f(e)=j',
    '两个单位元分别来自两个群。若第 2 行把同态写成 Hom(g,m,k,n,h)，同一条命令就给出 h(e)=j。',[['m.HomUnit','单位元的像。']]);
card('homInv','同态保持取逆','先取逆再映射，等于先映射再取逆。',
    '依次给出两个群、同态、a∈g\nd m.HomInv 0 1 2 3　得到 f(a⁻¹)=f(a)⁻¹',
    '右边的逆元在目标群中取。',[['m.HomInv','逆元的像。']]);
card('kernelDefinition','同态的核','把映到目标群单位元 j 的元素收在一起，记为 K={x∈g | f(x)=j}。',
    '第 0、1 行为 a∈g、f(a)=j\nd m.KerIn 0 1　得到 a∈K\nd m.KerOut 2　得到 a∈g ∧ f(a)=j',
    '工作台把 K 写成 {x@g|At(f,x)=j}。这里的 x 是筛选式的约束变量。换用别的字母时，代入 g、f、j 的式子都不能含有自由的 x。被检验的元素 a 可以是 x。',[
        ['m.KerIn','证明属于核。'],['m.KerOut','拆开核的成员条件。']
    ]);
card('fiber','同像判据','两个元素的像相同，当且仅当 a⁻¹b 在核中。',
    '依次给出两个群、同态、a∈g、b∈g\nd m.Fiber 0 1 2 3 4　得到 f(a)=f(b) ↔ a⁻¹b∈K',
    '这里的 a⁻¹b 属于出发的群。核的筛选式用 x 作约束变量，代入 g、f、j 的式子里不能有自由的 x。若要比较两个元素本身是否相等，可用 m.Diff。',[['m.Fiber','同态的同像判据。'],['m.Diff','两元素相等当且仅当 a⁻¹b=e。']]);
card('injectiveDefinition','单射','映射是单射，当且仅当任意两个像相同的输入都相同。',
    '第 0 行为 OneToOne(g,k,f)\nd dvOneToOne\nd .Ve 1\nd .Ve 2\nd .Ve 3\nd <<.<>1 4 0\nd .&2 5　得到 ∀a∈g ∀b∈g (f(a)=f(b) → a=b)',
    '判据比较的是定义域中的元素。示例用到一阶逻辑定理包的 .Ve、命题逻辑定理包的 .<>1 和 .&2，以及逆演绎元定理的前缀 <。',[
        ['dvOneToOne','OneToOne(g,k,f)　f 是从 g 到 k 的单射。','OneToOne']
    ]);
card('kernelSubset','核是出发群的子集','核收集的是出发群中映到单位元的元素。',
    'd m.KerSubset g f j　得到 {x@g|At(f,x)=j}⊆g',
    '按顺序填入定义域、映射和目标群的单位元。三者都不能含有自由的 x，否则会被筛选式约束。要证明核正规，还要检验子群的其余条件和共轭条件。',[
        ['m.KerSubset','核是 g 的子集。']
    ]);
card('action','群作用','给定群 (g,m,e)，用 p 记录它在集合 s 上的作用。把 a 对点 x 的作用写成 a·x，工作台中写 At(p,(a,x))。',
    '第 0 至 3 行依次为 Action(g,m,e,s,p)、a@g、b@g、x@s\nd m.ActClosed 0 1 3　得到 a·x∈s\nd m.ActUnit 0 3　得到 e·x=x\nd m.ActMul 0 1 2 3　得到 (ab)·x=a·(b·x)',
    'ab 是群里的乘积，用 m 计算。让 ab 移动一个点才用 p。先做右边的 b，再做左边的 a。',[
        ['dvAction','Action(g,m,e,s,p)　p 从 g×s 映到 s，单位元固定每个点，乘积的作用等于依次作用。','Action'],
        ['m.ActClosed','移动后的点仍在 s 中。'],['m.ActUnit','单位元固定每个点。'],['m.ActMul','乘积对点的作用。']
    ]);
card('samePoint','终点相同的判据','从 x 出发，a 和 b 把它送到同一处，当且仅当 a⁻¹b 固定 x。',
    '依次给出 Group(g,m,e)、Action(g,m,e,s,p)、a@g、b@g、x@s\nd m.ActSame 0 1 2 3 4　得到 a·x=b·x ↔ (a⁻¹b)·x=x',
    '这只比较一个点的去向。两个动作可以把这个点送到同一处，却把别的点送到不同的地方。',[
        ['m.ActSame','两个动作在一点上有相同的结果。']
    ]);

// Supplementary lectures. Examples are written in the text's mathematical notation.
const bookSource={title:'The HoTT Book · 第 8 章',url:'https://homotopytypetheory.org/book/'};
export const readings=[
  {section:'tt-circle',title:'圆周递归器接收哪两项数据',paragraphs:[
    '对布尔类型定义函数，给出两个值的像就够了。圆周的生成数据换成了一点一环。若目标类型固定为 A，选定 b:A 以后，生成环的像就得属于 b=b。若能用圆周递归器 rec_S1，这两项就是它的参数。下例中 b 是自然数类型本身，因而环要连接两个类型，填自然数 0 上的自反路径就低了一层。'
  ],example:'rec_S1 nat (refl nat) : S1 -> U'},
  {section:'tt-circle',title:'计算递归函数送出的生成环',paragraphs:[
    '令 b:A，l:b=b。由这两项数据定义的函数 rec_S1 b l 把基点送到 b，这一点可以直接算出。生成环的像和 l 虽有相同的端点，却仍需要一条路径把它们联系起来。若已有环计算律 ap_loop，就能用它给出这条路径。'
  ],example:'ap_loop l : ap (rec_S1 b l) loop = l'},
  {section:'tt-circle',exercise:1425,title:'早期证明 · 用布尔翻转区分两条环',paragraphs:[
    '取得圆周 S1 时，工作台就有圆周归纳原理（circle induction）ind_S1 和环计算律 apd_loop。这条路线还需要泛等公理（univalence）ua 和往返律 id2eqv_ua。这份证明还用到布尔归纳、路径归纳（path induction）、依赖对及投影、等价、路径作用 ap 和 apd、传输 trans 与 transconst，以及路径的复合与取逆。通过本题「区分 loop 与自反环」后，可使用圆周递归器 rec_S1。',
    '先定义布尔翻转，交换 0b 和 1b。分别在两个布尔值上验证翻转两次会回到原值，这份往返证据可同时用于左逆和右逆。这样翻转就是 Bool 的自等价（self-equivalence），即一个从 Bool 到自身的等价。ua 把它变成 Bool=Bool 的路径。',
    '把翻转对应的自等价记作 e。用 ind_S1 定义类型族 C : S1→U。基点取 Bool。由于返回族恒为 U，环分支的起点是沿 loop 传输后的 Bool。先用 transconst 回到 Bool，再接上翻转对应的路径。apd_loop 算出同一条复合路径。用路径归纳把 apd 写成 transconst 接普通的 ap，再消去等式两端共有的前段，就得到 ap C loop = ua e。',
    'id2eqv_ua 把翻转对应的路径还原为原来的等价。取正向函数在 0b 处的值，就能算出沿 loop 在 C 中传输会把 0b 送到 1b。自反环送回 0b。若 p 说两条环相等，就能推出 0b=1b，让 True 的元素 true 沿这条等式传到 False。',
    '用这两条环分别作用在 0b 上。自反环让它留在原处，loop 把它翻到另一面。布尔翻转只能区分绕数的奇偶，后面的整数覆盖则能读出绕数。逐题攻略里列出了这份证明的完整命令。'
  ],example:'自反环　0b → 0b\nloop　　0b → 1b',walkthrough:[
    'guideCircleBoolEqv := La:U.Lb:U.Lf:a->b.Lg:b->a.Lp:(Px:a,x=g(f x)).Lq:(Py:b,y=f(g y)).pair (Lf:a->b,(Sg:b->a,Px:a,x=g(f x)) X (Sh:b->a,Py:b,y=f(h y))) f ((pair (Lg:b->a,Px:a,x=g(f x)) g p),(pair (Lh:b->a,Py:b,y=f(h y)) g q))',
    'guideCircleBoolFlip := ind_Bool (Lb:Bool.Bool) 1b 0b',
    'guideCircleBoolFlipTwice := ind_Bool (Lb:Bool.b=guideCircleBoolFlip(guideCircleBoolFlip b)) rfl rfl',
    'guideCircleBoolFlipEq := guideCircleBoolEqv Bool Bool guideCircleBoolFlip guideCircleBoolFlip guideCircleBoolFlipTwice guideCircleBoolFlipTwice',
    'guideCircleBoolBranch := (transconst loop Bool)*(ua guideCircleBoolFlipEq)',
    'guideCircleBool := ind_S1 (Lx:S1.U) Bool guideCircleBoolBranch',
    'guideCircleBoolCancel := Lx:U.Ly:U.Lp:x=y.ind_eq x (Lz:U.Ls:x=z.Pw:U,Pq:z=w,Pr:z=w,s*q=s*r->q=r) (Lw:U.Lq:x=w.Lr:x=w.Lh:q=r.h) y p',
    'guideCircleBoolApdAp := La:U.Lf:a->U.Lx:a.Ly:a.Lp:x=y.ind_eq x (Lz:a.Lq:x=z.apd f q=(transconst q (f x))*(ap f q)) rfl y p',
    'guideCircleBoolAp := guideCircleBoolCancel (trans (Lx:S1.U) loop Bool) Bool (transconst loop Bool) Bool (ap guideCircleBool loop) (ua guideCircleBoolFlipEq) ((inveq (guideCircleBoolApdAp S1 guideCircleBool base base loop))*(apd_loop guideCircleBoolBranch))',
    'guideCircleBoolValue := ap (Le:Bool~=Bool.pr0 e 0b) ((ap (Lq:Bool=Bool.id2eqv q) guideCircleBoolAp)*(id2eqv_ua guideCircleBoolFlipEq))',
    'guideCircleBoolApart := Lp:0b=1b.trans (ind_Bool (Lb:Bool.U) True False) p true',
    'guideCircleBoolDetect := (Lp:(refl base)=loop.guideCircleBoolApart ((ap (Lq:base=base.pr0 (id2eqv (ap guideCircleBool q)) 0b) p)*guideCircleBoolValue)) : (not (refl base = loop))'
  ].join('\n')},
  {section:'tt-trunc',title:'固定一个类型和对所有类型作选择',paragraphs:[
    '固定一个有指定元素 a 的类型 A，总可以把所有输入都送到 a。若 A 也由调用者提供，就不能事先选好这样一个常值。还有一层约束容易忽略，沿类型之间的路径传输输入后再作选择，所得结果应当与原选择沿同一路径传输的结果相等。'
  ]},
  {section:'tt-trunc',exercise:1375,title:'翻转与统一选择的矛盾',paragraphs:[
    '假设能从集合 A 的截断中选出一个 A 的值，把这个假设中的函数暂记为 choose。取 A=Bool，给出 h:isSet Bool，令 b=choose Bool h [0b]。再把交换 0b 和 1b 的函数记为 flip。翻转两次会回到原值，所以它给出一个自等价。有了泛等公理，就能用 ua 把这个自等价变成路径 p:Bool=Bool。',
    '沿 p 传输时，h 也要跟着变。传输后的 h 仍是 Bool 的集合性证明。要把它与 h 认作相等，还需用到“是集合”这个性质本身是纯命题。另一个输入 [0b] 传输后仍属于 [[Bool]]，也与原输入相等。',
    '因此对传输后的输入作选择，结果等于 b。另一方面，依赖函数与传输相容，结果又等于 flip b。对 b 的两个取值分别检查，就会得到 0b=1b 或它的逆。'
  ]},
  {section:'tt-levels',title:'固定基点以后，终点能动和不能动的差别',paragraphs:[
    '把起点 x 和终点 y 都钉住，两条路径 p,q:x=y 就像两根绳子。问 p=q 时，允许绳子的形状改变，但两头得始终留在原处。',
    '现在松开终点，仍然固定 x。把终点 y 和通向它的路径 p 记在一起，所有这样的依赖对 (y,p) 组成路径总空间（total space of paths）。在这个空间里移动，终点也可以跟着移动。',
    '即使要比较的是 (y,p) 和 (y,q)，两端写着同一个 y，也可能让终点绕一圈再回来。此时要比较的是沿这一圈传输后的 p 和 q。把终点重新钉住，就失去了这种选择。'
  ],example:'固定终点　p : x=y\n允许终点变化　(y,p) : Σy:A, x=y'},
  {section:'tt-transport',title:'当纤维里的值也是一条路径',paragraphs:[
    '给定 p:x₁=x₂。若纤维里放的是一条路径 q，图上就有两条路。p 说明下标怎么变，q 是随着下标移动的那项数据。把它们的角色分清，才能判断传输后的路径往哪边走。',
    '例如固定 x₀，让 B(x) 表示从 x₀ 到 x 的路径类型。把这个类型族交给 trans 时，写作 Lx:a,x0=x。q 原先到达 x₁，移动后应到达 x₂。若改让 B(x) 表示从 x 到 x₀ 的路径类型，移动后就得从 x₂ 出发，仍然回到 x₀。',
    '读一条路径的复合式时，可以从两头核对。整条路的起点和终点由目标纤维决定，中间每一处连接还要求前一段的终点等于后一段的起点。这个办法同样适用于两个端点一起移动的环。'
  ],example:'固定起点　B(x) = (x₀=x)\n固定终点　B(x) = (x=x₀)\n移动基点　B(x) = (x=x)'},
  {section:'tt-equivalence',title:'用两个布尔值检查一份等价证据',paragraphs:[
    '设 f:Bool→Bool 交换 0b 和 1b，候选左逆 g 把两个输入都送到 0b。从 0b 出发，去程到 1b，回程到 0b。这一次检查通过了。',
    '从 1b 出发，去程到 0b，回程却还是 0b。这说明 g 不能作左逆。至于 f 有没有别的左逆，刚才的失败没有给出结论。',
    '换成从和类型到 Bool 的映射，两个方向的检查就连输入类型也不同了。从和类型出发，要恢复原来的标签和其中的值。从 Bool 出发，要恢复原来的布尔值。'
  ]},
  {section:'tt-winding',title:'整数覆盖要满足什么',paragraphs:[
    '要把圆周上的一圈读成整数的变化，先要弄清变化发生在哪个类型里。题面要求构造一个类型族 f:S1→U。沿 loop 传输（transport）得到的是 f base 到自身的函数。若手上只有一条 p:f base=Z，这个函数的输入和输出还不一定能直接算成整数类型。',
    '题面里的 Lx:U.x->x 把每个类型 x 送到从 x 到自身的函数类型。沿 p 在这个族里传输，移动的是整个函数。这样才能把绕行一圈产生的变化和整数后继放在同一个函数类型中比较。'
  ],source:bookSource},
  {section:'tt-winding',title:'从一条环路读出整数',paragraphs:[
    '起点和终点都固定为 base 时，路径空间就成了环空间（loop space）。在整数覆盖中，从 0Z 出发沿环传输，回到基点时读到的整数就是绕数。即使一条环没有写成若干段生成环的复合，这个定义仍然适用。',
    '通常所说的基本群（fundamental group）还要对环空间取集合截断（set truncation），把环看成同伦类，群运算来自路径复合。这里先直接比较环空间与整数。若两者等价，环空间本身就是集合，再作集合截断也不会丢掉信息。'
  ],source:bookSource},
  {section:'tt-winding',exercise:1280,title:'从终点纤维还原路径',paragraphs:[
    '先看基点。这里 code_S1 base 就是 Z，可以把 0Z 送到常值路径，将正数送到反复复合的 loop，将负数送到反复复合的逆环。随后对圆周做归纳，把这张表推广到任意终点 x。此时要构造的解码函数从 code_S1 x 取一个编号，返回一条从 base 到 x 的路。',
    '环上的相容性要比较“先把整数移到后继再解码”和“先解码再接上环”。用路径复合和整数幂的递推律处理正、零、负之间的边界。'
  ],source:bookSource},
  {section:'tt-winding',exercise:1282,title:'检验编码和解码的两次往返',paragraphs:[
    '把构造出的编码和解码函数分别记作 e 和 d，两者的第一个参数都是终点 x。从路径 p:base=x 出发，要证 d x (e x p)=p。让终点 x 随 p 一起变化，再用路径归纳把问题化到 p 为自反路径的情形。',
    '从整数 n 出发，终点就取 base。要证 e base (d base n)=n，可以对 n 归纳，正向走一步用后继律，反向走一步用前驱律。若要推广到任意终点，还得用圆周归纳检验环分支。'
  ],source:bookSource},
  {section:'tt-levels',title:'自然数的相等证据为何唯一',paragraphs:[
    '比较 2 和 3，得到的是“不相等”。比较 2 和 2，得到的是“相等”。现在给出一条任意的 p:2=2。再运行一次比较程序，它仍然只看到了两个 2，根本没有读到 p。',
    '若用 code_nat 记录比较结果，前一种输入得到 False，后一种得到 True。后一格里的两份编码可以用 True 的纯性来比较。可是编码相同，也可能是因为编码过程丢掉了信息。',
    '这正是解码要经受的检验。设两条路径编码后相等，解码得到的两条路也相等。要让这个结论说到原来的路径上，还差解码结果与原路径之间的联系。'
  ]},
  {section:'tt-interval',title:'从端点数据定义区间上的函数',paragraphs:[
    '刚才从整个区间上的函数看两端的像。把问题倒过来，只有两端的值时，怎样说明它们来自同一个函数？区间归纳（interval induction）允许返回类型 C i 随参数 i 变化。',
    '若两端分别取 u:C 0I 和 v:C 1I，直接写 u=v 可能连类型都对不上。沿 segI 把 u 传到另一端，才能在 C 1I 中比较。下面的 h 正是两端数据相容的证据。'
  ],example:'h : trans C segI u = v\nind_I C u v h : Πi:I, C i'},
  {section:'tt-interval',exercise:1410,title:'把一族逐点路径合成一条函数路径',paragraphs:[
    '已知 m(x):f(x)=g(x)。固定 x，用区间消去定义 hₓ:I→B。左端点取 f(x)，右端点取 g(x)。若使用 ind_I，还要在路径分支中把常类型族的传输路径接在 m(x) 前面。',
    '把两个参数的顺序交换，定义 H(i)=λx.hₓ(i)。这样每个区间点都对应一个从 A 到 B 的函数。由端点计算规则，H(0I)(x) 化成 f(x)，H(1I)(x) 化成 g(x)。',
    '用 ap H segI 把区间本身的路径送入函数类型，就得到 f=g。这个构造可以在禁用内置 fnext 与 ua 的路线中使用。若要证明这两种路径等价，还得检查两个方向。逐点路径拼成函数路径再拆开，要恢复原来那族路径。函数路径拆开再拼回去，也要恢复原来的函数路径。'
  ],example:'hₓ(0I)=f(x)　 hₓ(1I)=g(x)\nH : I → (A → B)'},
  {section:'tt-higher',title:'两道球面题里的“三维”',paragraphs:[
    '在 S² 内，refl base2 是一条路径，refl (refl base2) 是一张面。把这张面同时当作起点和终点，连接它与自身的路径就是三维环（3-loop）。这里的维数来自反复取路径的次数。',
    '在映射 S³→S² 中，三维说的是定义域。把两种维数联系起来的一个几何例子是 Hopf 纤维化（Hopf fibration）。它以 S³ 为总空间（total space），以 S² 为底空间（base space），每个点上方的纤维都是圆周。从总空间到球面的 Hopf 投影（Hopf projection）也会把总空间中的路径送到底空间中，路径之间的路径也一样。'
  ]},
  {section:'tt-higher',exercise:1356,title:'用 Hopf 纤维化研究三维环还缺什么',paragraphs:[
    '把 S² 表示为圆周的悬挂。悬挂有南北两点，每个圆周点 z 给出一条从北到南的经线。要定义其上的类型族 H，可以在两极都取 S¹，而沿 z 对应的经线，用圆周上的乘以 z 这个自等价来粘合。把自等价交给 ua，才能得到在宇宙中粘合两份 S¹ 所需的等式。',
    '总空间的点是依赖对 (x,u)，其中 x:S² 且 u:H(x)。对 x 做投影就得到总空间到 S² 的函数。沿两极的粘合展开总空间，它由两份 S¹ 经一个 S¹×S¹ 的关系粘合而成。利用圆周乘法的可逆性换坐标，可将两张粘合映射化成两个投影，得到 Join S¹ S¹。接下来就能用本章的练习 Join S¹ S¹ ≃ Sus S² 辨认这个总空间。',
    '一种群论论证用到纤维序列（fiber sequence）的正合性，它把 π₃(S¹)、π₃(S³)、π₃(S²)、π₂(S¹) 连起来。两端的群平凡，故投影在中间诱导同构。若能给出代表 π₃(S³) 非零元的三维环，投影后的环就代表 π₃(S²) 的非零元。写成工作台证明时，仍须构造这条环并证明它非平凡。'
  ],source:bookSource},
  {section:'tt-higher',exercise:1359,title:'用三维环区分 Hopf 投影与常值映射',paragraphs:[
    '若已构造 Hopf 纤维化，并证明它的总空间与 S³ 等价，就可以把投影写成 S³→S² 的映射。要区分它和常值映射，可以比较二者在第三同伦群上的作用。若已证明投影把一个非零元送到非零元，而常值映射把它送到零，这两个函数便不可能相等。',
    '要把总空间到 S³ 的等价、环空间上的诱导映射、非零元及反设导出的等式分别证出，再合成最后的证明项。'
  ],source:bookSource},
  {section:'tt-finite',title:'函数表相等与排列相等',paragraphs:[
    '按你在笔记中给出的定义，Fin 3 有三个位置。纸上把它们依次标成 0、1、2。在工作台里，这三个位置分别写成 inl (inl (inr true))、inl (inr true)、inr true。',
    '按输入 0、1、2 的次序写下输出，(1,2,0) 和 (2,1,0) 用了完全相同的三个数，却表示不同的排列。要比较两个函数，必须在同一个输入处比较输出。',
    '即使每一格都相同，还有一个层次要考虑。类型 Fin x ~= Fin x 中的一项除了正向函数，还带有左右逆和往返证明。要让一张表唯一确定一份排列数据，就得说明这些附加数据的选择不会产生不同的排列。'
  ]},
  {section:'tt-finite',exercise:1582,title:'为何排列数的递推里多出一个因子',paragraphs:[
    '指定 Fin 3 中最后一个元素的像 j 有三个选择。即使选定 j，其余两个元素的像还可以互换，所以还要给出一个 Fin 2 的排列。要让这句话成为等价，必须说明怎样删除 j 后重新编号。',
    '记末位为 L。在原排列的输出端交换 j 和 L，就得到一个固定 L 的排列。其他位置若也映到 L，便违反单射性。逆排列也固定 L，同样能限制在其余位置上。这样才得到一对数据 (j,其余元素的排列)。',
    '解码时，先把给定的小排列延伸成固定末位的排列，再交换 j 和末位。同一个交换做两次是恒等。分别在末位、其余位置逐点验证两次往返，再用函数外延得到函数的等式。要比较完整的排列，还需说明同一个函数的等价证据彼此相等。用 Fin 的积与乘法等价，就把这个递推接到阶乘。'
  ]},
  {section:'tt-infinite',title:'两个方向的单射能直接用作逆函数吗',paragraphs:[
    '在经典集合论中，康托尔–伯恩斯坦定理（Cantor–Bernstein theorem）说，两个集合之间若有双向的单射，就存在双射。给定的两个单射却未必互逆。例如两个方向都用自然数的后继函数，0 走个来回就成了 2。',
    '单射保证不同的输入不会挤到同一个位置，却可能留下空位。两个方向各有一个单射，说明两边都能容纳对方。要从中得到等价，还得安排一套双方都不重复、也不遗漏的配对，并证明沿配对往返能回到原处。'
  ]},
  {section:'tt-infinite',exercise:1554,title:'从纸上的对角线变成一个矛盾',paragraphs:[
    '假设题中的等价存在，记从布尔序列到自然数的正向函数为 g，取它的左逆 f。于是第 n 行是 f(n)。构造新序列 d，令 d(n) 为 f(n)(n) 的布尔翻转。只用自然数参数 n 和布尔消去器就能定义它。',
    '令 j=g(d)。往返律给出 d=f(j)。在同一个输入 j 上求值，得到 d(j)=f(j)(j)。展开 d 的定义，左边正是右边那个布尔值的翻转。',
    '对 f(j)(j) 分类，两种情况都会给出 0b=1b 或其逆。将等式转到 0b=1b 的方向，用在 0b 处取 True、在 1b 处取 False 的类型族传输 true，便得到矛盾。写证明时要保留往返等式，只有编号函数 g 还得不到 d=f(j)。'
  ]}
];

// Examples use the notation accepted by the two original workbenches.
const ruleRows = [
  ['mp',null,'分离规则',['分离','modus ponens'],'一行是 P→Q，另一行恰好是 P，就可以写下 Q。','先选 a→(b→a)，再选 a，结论是 b→a。','前件可以是一整个复合式。只有它的一个子式还不够。'],
  ['a1',null,'保留已经知道的命题',['蕴含公理'],'证明了 A 以后，可以在额外假设 B 下继续使用 A。','a1 给出 A→(B→A)。将 A 取作 p∧q，B 取作 r，就有 (p∧q)→(r→(p∧q))。','B 可以和 A 完全无关。'],
  ['a2',null,'合并同一假设下的推理',['蕴含分配'],'从 A 可以推出 B→C，也可以推出 B。把这两条接起来，就能从 A 推出 C。','a2 的形式是 (A→(B→C))→((A→B)→(A→C))。把上面的两条推导依次交给 mp。','两处 A 必须是同一个式子。'],
  ['aExt','aExt','外延公理',['集合相等','外延性','axiom of extensionality'],'外延公理（axiom of extensionality）用来判定集合相等。想证明 A=B 时，任取元素 z，比较 z∈A 和 z∈B。','证明 A∩A=A 时，左边的成员条件展开为 z∈A 且 z∈A，两个方向都可以直接推。','逐元素比较需要两个方向。'],
  ['aSep','aSep','分离公理模式',['筛选','子集','分类公理','子集公理','separation','axiom schema of separation'],'已有集合 A，希望留下其中满足 P 的元素时，可以用分离公理模式（axiom schema of separation）。','从自然数集里筛出偶数，成员条件写成 n∈N 且存在 k∈N 使 n=k+k。','先给出母集。仅给一个性质不能让所有满足它的对象自动组成集合。'],
  ['aRepl','aRepl','替换公理模式',['像集','唯一输出','替代公理','replacement','axiom schema of replacement'],'替换公理模式（axiom schema of replacement）用关系 P(x,y) 描述输出。原公理要求同一输入至多对应一个输出；接着就能收集来自给定集合 A 的那些输出。','取 P(x,y) 为“y 是 x 的单点集”。对任意 x，外延公理保证这样的 y 至多一个。现在让 x 遍历 A，便得到由这些单点集组成的像集。','原式的单值条件量化了所有 x。若只在 A 内证过单值，可以把 x∈A 也写进关系。'],
  ['aPair','aPair','配对公理',['无序对','单点集','axiom of pairing'],'给定 a 和 b，配对公理（axiom of pairing）先保证有一个容器 u 同时装着 a 和 b。','在 u 中用分离公理留下满足 x=a 或 x=b 的元素，就得到 {a,b}。当 b=a 时这给出单点集。','原公理允许 u 含有别的元素。精确的成员条件来自分离。'],
  ['aUnion','aUnion','并集公理',['大并','两重成员','axiom of union'],'并集公理（axiom of union）用来收集一族集合中的元素。例如 A={{1,2},{2,3}}。想证 2∈⋃A，要在 A 里找一个含有 2 的集合。选 x={1,2}，就同时有 x∈A 和 2∈x。','一般地，t∈⋃A 的条件是 ∃x(x∈A 且 t∈x)。公理先给出一个集合 u，保证凡是满足这个条件的 t 都在 u 里。再用分离从 u 中留下恰好满足该条件的元素。','例子里要放进并集的是数 2。给存在量词填的是集合 {1,2}，填 {2,3} 也行。'],
  ['aPow','aPow','幂集公理',['子集','幂集','power set axiom'],'幂集公理（power set axiom）先给一个集合 u，A 的每一个子集都属于 u。','在 u 中按 B⊆A 筛选。筛过之后有 B∈𝒫(A) 当且仅当对每个 t∈B 都有 t∈A。','幂集的元素是 A 的子集，A 自身也在其中。'],
  ['aChoice','aChoice','选择公理',['选择函数','axiom of choice','choice function'],'选择公理（axiom of choice）允许你为一族非空集合各取一个成员，把所有选择写成一个函数。','若 f 是这族集合的选择函数，那么对族里的每个 A 都有 f(A)∈A。','对每个 A 分别知道有成员，还需要论证能同时作出这些选择。'],
];
const strategyRows = [
  ['intro','ttactic1','引入函数的参数',['λ','引入','前提'],'目标是函数类型时，先假定有一个输入，看看还要返回什么。','目标 True→True。执行 intro x 后，上下文中有 x : True，剩下的目标是 True，可交出 x。','依赖函数引入参数后，返回类型也可能出现这个参数。'],
  ['rfl','ttrfl','用自反性证明等式',['refl','定义相等','自反'],'等号两边都能算成同一个表达式时，rfl 就是这条等式的证明。','在目标 eq ((Lx:True.x) true) true 中，左边的函数把输入原样返回。两边都算成 true，用 rfl 就能完成。','如果等号两边是两个不同的变量，即便手里有证明它们相等的假设，rfl 也不会自动使用那条假设。'],
  ['destruct','ttdestruct','按构造子分情况',['分类讨论','Bool','分类'],'手里有一个布尔值或其他归纳数据，目标依赖它的取值时，可以对它分类。','对 b : Bool 作 destruct b，分别处理 0b 与 1b。','依赖这个数据的目标会随分支改变。'],
];
const typeRows = [
  ['ind_nat','ttindnat','自然数归纳',['ind_nat','归纳假设','自然数消去'],'要对每个 n 给出 P(n)，分别构造零和后继两种情况。','若 P(n) 表示 n 满足某个性质，需要先证 P(0)，再在已有 P(k) 时证 P(succ k)。','后继分支可以同时使用 k 和 P(k)。'],
  ['ap','ttap','沿函数映射路径',['函数保等','路径像'],'有 p : x=y，又要比较 f(x) 和 f(y) 时，用 ap 把 p 送过 f。','若 p : m=n，ap succ p 的类型是 succ m = succ n。','结果的端点与 f 的方向一致。反过来推出 x=y 还需要别的性质。'],
  ['inveq','ttinveq','反转路径',['逆路径','对称'],'有 p : x=y 而目标要求 y=x 时，把路径反向。','若 p : a=b，则 inveq p : b=a。','反转前先检查目标的两个端点。'],
  ['compeq','ttcompeq','拼接两条路径',['复合路径','传递'],'想从 x 到 z 时，可以在中间点 y 接上两条路径。','给出 p : x=y 和 q : y=z，便得到从 x 到 z 的路径。','第一条的终点必须能与第二条的起点对上。'],
  ['ind_S1','ttindS1','圆周的依赖消去',['S1','ind_S1','loop','基点'],'先选 b:B(base)，把它定为函数在基点的值。loop 从 base 出发又回到 base，所以还要检查，沿 loop 搬运 b 之后能否回到原先选的 b。','ind_S1 B b l 里的 l 要证明 trans B loop b = b。等号左边是走完一圈带回来的值，右边是出发时的 b。二者都属于 B(base)。','例如一个类型族在基点放着整数，每绕一圈就把整数加一。若想选 0Z 当基点值，这里就得证明 1=0。基点上有数可选，还不足以给整个圆周选值。'],
  ['ua','ttua','泛等公理',['单值公理','一价公理','univalence','等价'],'有了两个类型 A、B 之间的等价 e，可以用 ua 得到一条从 A 到 B 的路径，沿这条路径传输 A 中的值。','e : A≃B 时，ua e : A=B。把这条路径转回等价，得到的等价与 e 相等。','只写一个从 A 到 B 的函数还缺一步。要用 ua，还得证明这个函数给出等价。'],
  ['fnext','ttfnext','函数外延性',['逐点相等','函数相等'],'要比较同一函数类型中的 f 与 g，可以给每个输入 x 一条 f(x)=g(x) 的路径。','对任意 x 构造 p(x) : f(x)=g(x)。外延性把这一族路径变成 f=g。','只比较几个输入，通常无法得到所有输入上的等式。若题目要求证明函数外延性本身，也不能用这个原理来证明自己。']
];
export const mathReference=Object.entries({rules:ruleRows,assistant:strategyRows,types:typeRows})
  .flatMap(([category,rows])=>rows.map(([id,unlock,name,aliases,when,example,pitfall])=>({category,id,unlock,name,aliases,when,example,pitfall})));

export const terminology=[
  ['witness','见证（witness）',['见证','存在见证','见证项','existential witness'],
    '直接证明 ∃x P(x) 时，可以挑一个对象 a，再证明 P(a)。满足这个条件的 a 就是一个见证。',
    '要证“有个整数 k 使 3×k=12”，可以取 k=4。数 4 是见证，算出 3×4=12 说明它满足条件。',
    '如果 ∃x P(x) 是已知条件，可以给满足 P 的某个对象起一个临时名字。仅凭这句已知条件，未必能说出那个对象的具体值。'],
  ['scope','量词的作用域（scope）与自由出现（free occurrence）',['量词的作用域与自由出现','free occurrence','bound occurrence','辖域','作用域','自由变元','约束变元','自由出现','约束出现','bound variable','free variable'],
    '量词管到的那段公式叫它的作用域或辖域。同一个字母出现在不同位置，可以一次受约束，一次自由。',
    '在 P(x) ∧ (∀x Q(x)) 里，左边 P(x) 的 x 自由出现，右边 Q(x) 的 x 受 ∀x 约束。',
    '代入前先看要换的是哪一处 x。只把自由的 x 换成 a，结果是 P(a) ∧ (∀x Q(x))。'],
  ['variable capture','变量捕获（variable capture）',['变量捕获','变元捕获','捕获','避免捕获的代入'],
    '代入一个表达式时，如果其中原本自由的变量落到同名量词的管辖之下，它就被捕获了。',
    '在 ∀y R(x,y) 中用 y 代替 x。如果直接写 ∀y R(y,y)，新填进去的 y 也受 ∀y 约束了。',
    '先把原来的约束变量改成没用过的 z，得到 ∀z R(x,z)，然后代入，得到 ∀z R(y,z)。新填的 y 仍然自由。'],
  ['dependent pair','依赖对（dependent pair）',['依赖对','Σ','Σ 类型','依赖和','dependent sum'],
    'Σ x:A, B(x) 的一个值是一对 (a,b)。第一项 a 的类型是 A。选好 a，第二项 b 的类型就定为 B(a)。',
    '若第二项要求证明 n 是偶数，第一项选了 6，第二项就要证明 6 是偶数。',
    'B(a) 也可以是数据类型。例如先选长度 n，再给一列恰好 n 个数，第二项就是这列数。','types'],
  ['inhabitant','类型的元素（inhabitant）与证明项（proof term）',['类型的项与证明项','term','项','类型的元素','证明项','居民','居留','proof term'],
    '写 t : A 表示项（term）t 具有类型 A。从 A 这一边看，t 是它的一个元素。当 A 表示命题时，t 叫作这个命题的证明项。',
    '3 : nat 给出一个自然数。refl 3 : 3=3 给出等式 3=3 的一个证明项。',
    '看冒号右边就能分清这两种任务。目标写 nat 时可以填数，目标写等式时要填这个等式的证明。','types'],
  ['fiber','纤维（fiber）与沿路径传输（transport）',['纤维与沿路径传输','纤维','fibre','transport','运输','搬运','沿路径传输','传输'],
    '设 B 给每个 x 指定一个类型 B(x)。固定 x，这个 B(x) 叫作类型族 B 在 x 处的纤维。',
    '给定 p : x=y 和 u : B(x)，trans B p u 的类型是 B(y)。把起点处的 u 这样带到终点，叫作沿 p 传输。',
    '先写 B(x) 和 B(y)，可以看清传输的输入和输出。在常值类型族中，各处都是同一类型，沿路径传输得到的值等于原值。','types'],
  ['representative','等价类（equivalence class）与代表元（representative）',['等价类与代表元','equivalence class','等价类','代表元','representative','良定义','定义良好','well-defined'],
    '一个对象 a 所在的等价类记作 [a]。可以挑类里的任何一个元素来指明这个类，挑出来的元素就叫代表元。',
    '把整数按奇偶分成两类，1 和 3 都能代表奇数类。给这个类指定“代表元加一后的奇偶性”，选 1 或 3 都得到偶数类。',
    '在商集上用代表元定义运算，必须证明任意更换同一类中的代表元，结果仍落在原来的结果类里。这是这里说的“验证定义良好”。']
].map(([id,name,aliases,when,example,pitfall,category])=>({id,name,aliases,when,example,pitfall,category,term:true}));

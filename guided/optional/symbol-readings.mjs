// Keep prerequisites ahead of their uses. The text describes the mathematics,
// while the corresponding setup rows give the exact notebook definitions.
export const symbolReadings = {
    probeD: {
        title: '把探测器问的问题画成树',
        signature: 'probeD',
        definition: 'probeD 用 W 类型记录一棵对话树（dialogue tree）。节点的标记取自 Bool + nat。inl b 是叶子，直接返回 b。inr i 表示询问 i 号灯，按读数分成两支。',
        example: '例如先问 2 号灯。灯灭就问 5 号，灯亮就问 9 号，最后返回第二次的读数。根标记为 inr 2，沿 0b、1b 两条分支分别到达 inr 5、inr 9。'
    },
    quietD: {
        title: '所有灯都熄灭的灯列',
        signature: 'quietD',
        definition: '灯列是从 nat 到 Bool 的函数，灯号从 0 起算。quietD 把每个灯号 i 都送到 0b，表示灯灭。'
    },
    pulseD: {
        title: '只点亮一盏灯',
        signature: 'pulseD j',
        definition: 'pulseD j 只点亮 j 号灯。要看 i 号灯的状态，写 pulseD j i。i 与 j 相等时读到 1b，其余位置读到 0b。',
        example: '读 pulseD 2 的前四盏灯，从 0 号起依次得到 0b、0b、1b、0b。'
    },
    runD: {
        title: '沿对话树读出结果',
        signature: 'runD t s',
        definition: '给一棵对话树 t 和一列灯 s，runD t s 是探测器最后的输出。遇到叶子 inl b 就返回 b。遇到询问 inr i 就读 s i，沿分支函数 f 选出子树 f (s i)，继续在同一列灯上计算 runD (f (s i)) s。',
        example: '若 t 先看 2 号，灯灭就返回 5 号的读数，灯亮就返回 9 号的读数，那么 runD t (pulseD 5) = 1b，而 runD t (pulseD 9) = runD t quietD = 0b。最后两列灯不同，输出却相同。'
    },

    Board: {
        title: '公平游戏的局面',
        signature: 'Board',
        definition: 'Board 用良基树（well-founded tree）表示局面，保证每局都会结束。写成 treeB a f 时，小类型 a 给走法编号，双方都可以选任意 i : a。走完就轮到对方在 f i 先走。',
        example: 'a 取 False 时无路可走，轮到走的人输。取 Bool 时有 0b、1b 两个选择，走完留下的 f 0b 和 f 1b 可以相同。'
    },
    firstB: {
        title: '先手的必胜策略',
        signature: 'firstB x',
        definition: '设局面 x 是 treeB a f。构造 firstB x 时，要选一个门号 i，再给出自己在余局 f i 中后走取胜的策略。这两项组成一个依赖对。',
        equations: 'firstB (treeB a f) = Si:a,lastB (f i)'
    },
    lastB: {
        title: '后手的必胜策略',
        signature: 'lastB x',
        definition: '在 x = treeB a f 中，对方先选门号 i，你就得在门后的局面 f i 先走取胜。因此 lastB x 要求给一个函数，输入对方选的任意 i，输出一份在 f i 先走的胜法。',
        equations: 'lastB (treeB a f) = Pi:a,firstB (f i)'
    },
    sumB: {
        meaning: 'X ⊕ Y，每回合任选一盘走一步',
        title: '两盘合玩',
        signature: 'sumB x y',
        definition: '把局面 x 和 y 的并和（disjunctive sum）记作 X ⊕ Y，在工作台写 sumB x y。每回合重新选一盘，只在这一盘走一步。两盘都不能走时，轮到走的人输。',
        example: '若 x = treeB a f，y = treeB b g，走法就用 a + b 编号。选 inl i 动左盘，留下 sumB (f i) y。选 inr j 动右盘，留下 sumB x (g j)。'
    },
    heapB: {
        meaning: '一堆 n 颗石子的局面',
        title: '从一堆石子中取走几颗',
        signature: 'heapB n',
        definition: 'heapB n 表示一堆 n 颗石子。每次至少取一颗，可以整堆取完。一堆有 n+1 颗时，取完可以剩 0 到 n 颗。比起一堆 n 颗的情形，多了一种留下 n 颗的走法。',
        example: 'heapB 3 可以走到 heapB 0、heapB 1 或 heapB 2。空堆 heapB 0 没有走法。'
    },
    MiniB: {
        title: '每个局面都标出门数的游戏树',
        signature: 'MiniB',
        definition: '在 MiniB 中，根标签是自然数 n，表示这间屋子有 n 扇门。门号用「定义有限类型 Fin」中的 Fin n。每间屋子的门数可以不同。',
        equations: 'MiniB := Wn:nat,Fin n'
    },
    view: {
        meaning: '把 u 中的门数 n 换成门号类型 Fin n',
        title: '把门数换成门号类型',
        signature: 'view u',
        definition: '给定 u : MiniB，view u 是对应的局面，类型为 Board。根上的门数 n 换成门号类型 Fin n。若第 i 扇门后是子树 f i，走完这一步就到局面 view (f i)。',
        example: 'view 不改变走法。标明 0 扇门的房间，换成 Fin 0 作门号，仍然是终局。'
    },

    Tree: {
        meaning: '红蓝双方各有一栏走法的游戏树',
        title: '分别记录红蓝双方的走法',
        signature: 'Tree',
        definition: 'Tree 用良基树（well-founded tree）记录局面。每走一步就进入一棵子树，沿任何分支走都会结束。把当前局面写成 root m f。走法表 m 是一对类型 (a,b)，用 a 给蓝方的走法（蓝着）编号，用 b 给红方的走法（红着）编号。f 由走法给出余局。',
        equations: 'Menu := U X U\nports (a,b) = a + b\nTree := Wm:Menu,ports m\n蓝方走 i　余局为 f (inl i)\n红方走 j　余局为 f (inr j)',
        example: '一条蓝边托着一条红边时，双方各有一刀，可以用 (True,True) 做走法表。f (inl true) 是空局，f (inr true) 只剩蓝边。题目若要求“对任意 Tree”，就要考虑所有这样的走法树，包括无法用实际树枝摆出的局面。'
    },
    lead: {
        meaning: '在 x−y 中，蓝方先走能赢',
        title: '蓝方先走怎样赢',
        signature: 'lead x y',
        definition: '在差局 x−y 中，x 保留原色，y 整盘换色。要构造蓝方先走的胜法 lead x y，先选 x 的蓝着或 y 原来的红着。还要说明走完这一步，轮到红方时，蓝方怎样保证赢。'
    },
    hold: {
        meaning: 'x ≥ y，即在 x−y 中蓝方后走能赢',
        title: '蓝方后走怎样赢',
        signature: 'hold x y',
        definition: '在差局 x−y 中让红方先走，蓝方能保证赢就写 x ≥ y，工作台写 hold x y。策略由两份应答表组成，要覆盖红方在两盘上的所有走法。下面用 x′、y′ 表示按原色记录的余局。',
        equations: '红走 x 的红着，留下 x′　给出 lead x′ y\n红走 y 的原蓝着，留下 y′　给出 lead x y′',
        example: '红方一着也走不了时，蓝方已经赢了。只要有一着可走，就要为那一步之后的局面给出蓝方先走的胜法。'
    },
    plusR: {
        meaning: 'x+y，两盘按原色合玩',
        title: '两盘都保持原色',
        signature: 'plusR x y',
        definition: '两盘按原色合玩，得到并和（disjunctive sum）x+y，工作台写 plusR x y。每回合选一盘走一步，另一盘不动。双方都用 inl 选 x，用 inr 选 y。',
        example: '若两盘的蓝着分别用类型 a、c 编号，并和的蓝着就用 a + c 编号。走 inr j 只会改变 y。'
    },
    blank: {
        title: '空局',
        signature: 'blank',
        definition: '比较红蓝树时，空局记作 0，在工作台写 blank。双方都没有走法，走法表是 (False,False)。'
    },
    oneB: {
        title: '单独一根蓝边',
        signature: 'oneB',
        definition: '把一根接地蓝边记作 B，在工作台写 oneB。走法表是 (True,False)。蓝方只有一手，编号为 true，走完留下空局。红方没有走法。'
    },
    starR: {
        meaning: 'Sₙ，一根蓝干上挂 n 片红叶',
        title: '蓝干上挂红叶',
        signature: 'starR n',
        definition: '一根蓝干上挂 n 片红叶，记作 Sₙ，在工作台写 starR n。砍掉任一片红叶，余局都一样，所以这几刀共用一个编号。下式用 {蓝方能留下的局面 | 红方能留下的局面} 列出双方的选择。',
        equations: 'S₀ = B\nSₙ₊₁ = {0 | Sₙ}',
        example: 'S₂ 写作 starR 2。蓝方砍树干就留下空局，红方砍掉任一片叶都留下 S₁。'
    },
    capBlueR: {
        meaning: 'Tₙ，T₀ 为空局，T₁ 是蓝底红顶的链，此后每次添一片蓝叶',
        title: '红边上挂蓝叶',
        signature: 'capBlueR n',
        definition: 'Tₙ 在工作台写 capBlueR n。T₀ 是空局。Tₙ₊₁ 从地面向上依次接一条蓝边、一条红边，顶上挂 n 片蓝叶。蓝方用 0b 砍根。有蓝叶时，1b 表示砍掉其中一片。红方只能砍掉红边，留下单蓝边 B。',
        equations: 'T₀ = 0\nTₙ₊₁ = {0,Tₙ | B}',
        example: 'T₃ 写作 capBlueR 3，顶上有两片蓝叶，砍掉任一片都留下 T₂。T₁ 没有顶叶，表里的 1b 指向 T₀，和 0b 一样到空局。图上实际能砍的蓝边只有一条。'
    },
    oppo: {
        meaning: '−x，交换红蓝两色',
        title: '把整盘棋换色',
        signature: 'oppo x',
        definition: '把 x 中的红蓝两色互换，得到 −x，在工作台写 oppo x。若红方原来能走到 x′，换色后蓝方就能走到 −x′。原来蓝方能走的每一步也同样改归红方。'
    },
    bothR: {
        meaning: 'x ≈ y，即 (g x y) X (g y x)',
        title: '用给定的关系双向比较',
        signature: 'bothR a g x y',
        definition: '在类型 a 上，把关系 g x y 读作 x ≥ y。此时 x ≈ y 写成 bothR a g x y。要给出一对证据，第一项证明 g x y，第二项证明 g y x。',
        example: '例如用红蓝树作局面，按蓝方在差局中后走能否取胜来比较，两份证据就是蓝方在 x−y 和 y−x 中的后手胜法。即使 x ≈ y，两盘棋的走法也可能不同。'
    },
    transK: {
        meaning: '由 x ≥ y 和 y ≥ z 得到 x ≥ z',
        title: '把两次比较接起来',
        signature: 'transK a g',
        definition: 'transK a g 表示关系 g 的传递律。任给 a 中的 x、y、z，由 g x y 和 g y z 推出 g x z。'
    },
    keepK: {
        meaning: '由 x ≥ y 得到 x+z ≥ y+z',
        title: '在两边同添一盘',
        signature: 'keepK a g s',
        definition: '把运算 s x y 读作 x+y。keepK a g s 表示由 x ≥ y 可以推出 x+z ≥ y+z。两边新添的 z 都排在末尾，结论写成 g (s x z) (s y z)。'
    },
    commK: {
        meaning: 'x+y ≥ y+x',
        title: '交换两盘的位置',
        signature: 'commK a g s',
        definition: 'commK a g s 要求任意 x、y 满足 x+y ≥ y+x。这里给的是一个方向的比较。'
    },
    rotK: {
        meaning: '(x+y)+z ≥ (x+z)+y',
        title: '三盘棋怎样换座',
        signature: 'rotK a g s',
        definition: 'rotK a g s 要求任意 x、y、z 满足 (x+y)+z ≥ (x+z)+y。“换座”时第一项和括号的位置都不变，只交换第二、三项。'
    },
    unitK: {
        meaning: 'x+b ≈ x',
        title: '添上空局，强弱不变',
        signature: 'unitK a g s b',
        definition: 'unitK a g s b 要求任意 x 满足 x+b ≈ x。用在红蓝树上时，b 取空局。'
    },
    pairK: {
        meaning: 'z+f(z) ≈ b',
        title: '一盘棋和反色副本抵消',
        signature: 'pairK a g s b f',
        definition: 'pairK a g s b f 要求任意 z 满足 z+f(z) ≈ b。对红蓝树，f 把整棵树换色，b 取空局。并和 z+f(z) 在工作台写成 s z (f z)。',
        example: '一根蓝边和一根红边并排放，谁先砍，另一方都能砍掉剩下的一根。'
    },
    cancelK: {
        meaning: '由 x+z ≥ y+z 得到 x ≥ y',
        title: '消去两边共同的一盘',
        signature: 'cancelK a g s',
        definition: 'cancelK a g s 是消去律（cancellation law）。任给 x、y、z，由 x+z ≥ y+z 推出 x ≥ y。'
    },
    totalK: {
        meaning: 'u(n)+v(n) ≈ b',
        title: '同下标的两棵树抵一根蓝边',
        signature: 'totalK a g s b u v',
        definition: 'totalK a g s b u v 要求每个自然数 n 都满足 u(n)+v(n) ≈ b。对红蓝树，u n 表示 Sₙ，v n 表示 Tₙ，b 取单蓝边 B。这里的 b 与移项时用来表示空局的 b 含义不同。'
    },
    halveK: {
        meaning: 'u(n+1)+u(n+1) ≈ u(n)',
        title: '多添一片红叶，分量减半',
        signature: 'halveK a g s u',
        definition: 'halveK a g s u 要求每个自然数 n 都满足 u(n+1)+u(n+1) ≈ u(n)。在红蓝树的例子中，u n 表示 Sₙ，多添一片红叶后的 Sₙ₊₁ 写成 u (succ n)。'
    },

    raise: {
        meaning: '↑x，把一根蓝边接在 x 下方',
        title: '给树冠接一条蓝根',
        signature: 'raise x',
        definition: '在地面和树冠 x 之间接一根蓝边，得到 ↑x，工作台写 raise x。蓝方砍掉这根边会留下空局。若在树冠中走到 x′，就留下 ↑x′。',
        example: '若 x 只有一条红边，红方砍掉它后，↑x 留下 ↑0，也就是一根接地的蓝边。'
    },
    bury: {
        title: '给树冠接一条红根',
        signature: 'bury x',
        definition: 'bury x 在地面和树冠 x 之间接一根红边。工作台把它定义为 oppo (raise (oppo x))，即换色、接蓝根、再换色。'
    },
    sideR: {
        title: '红边、链尾和蓝边',
        signature: 'sideR',
        definition: '每格的标记取自类型 sideR，即 True + Bool。红边用 rSide，链尾用 stopSide，蓝边用 bSide。三个标记依次是 inr 0b、inl true 和 inr 1b。'
    },
    tipR: {
        meaning: '按标记 i 给 x 接根，读到“停”就取空局',
        title: '读一格，决定怎样接根',
        signature: 'tipR x i',
        definition: 'tipR x i 按标记 i 处理树冠 x。红边给出 bury x，蓝边给出 raise x。读到“停”就取空局 blank，舍去整个 x。'
    },
    compareR: {
        meaning: '九格表第 i 行、第 j 列，a 是比较树冠时要判断的命题',
        title: '用九格表比较两个标记',
        signature: 'compareR a i j',
        definition: 'compareR a i j 是从表里查到的命题。用左边的标记 i 选行，右边的标记 j 选列。按红 < 停 < 蓝 排列，“真”表示 True，“假”表示 False，“原”表示沿用比较两棵树冠的命题 a。',
        equations: '左／右　红　停　蓝\n　红　　原　假　假\n　停　　真　真　假\n　蓝　　真　真　原',
        example: '例如 compareR a rSide stopSide 取红行、停列，得到 False。两边同为蓝时，compareR a bSide bSide 得到 a，仍要比较树冠。'
    },
    paintAt: {
        meaning: '从格号到标记的函数，即 nat -> sideR',
        title: '从地面开始给标记编号',
        signature: 'paintAt',
        definition: 'paintAt 是从 nat 到 sideR 的函数类型。给定 p : paintAt，最靠近地面的一格编号为 0，标记是 p 0。去掉这一格，把其余标记从 0 重新编号，就得到 tailStalkR p。',
        equations: 'tailStalkR p i = p (succ i)'
    },
    stalkR: {
        meaning: '从 p 的前 n 格读出的链，遇到“停”就结束',
        title: '从一串标记搭出双色链',
        signature: 'stalkR n p',
        definition: 'stalkR n p 按 p 从地面向上读至多 n 格。读 0 格得到空局。读 n+1 格时，以 stalkR n (tailStalkR p) 为树冠，用 tipR 按 p 0 接根或停下。',
        example: '若前三格是蓝、停、红，stalkR 3 p 只含一条蓝边。'
    },
    lexR: {
        meaning: '最多读 n 格，p 的字典序不小于 q',
        title: '按字典序比较两串标记',
        signature: 'lexR n p q',
        definition: 'lexR n p q 表示最多读 n 格时，p 按字典序（lexicographic order）不小于 q。读 0 格取 True。读 n+1 格时，用 compareR 比较 p 0 与 q 0，只有同为红或同为蓝时才继续比较余下的 n 格。',
        example: '若 p 以蓝、红开头，q 以蓝、停开头，lexR 1 p q 是 True。读两格时，第二格红 < 停，lexR 2 p q 就是 False。'
    }
};

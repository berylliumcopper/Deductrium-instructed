import {electiveById} from './model.mjs';
import {symbolReadings} from './symbol-readings.mjs';

export const gameChapter={
    id:'game-theory', label:'第十一章', title:'组合游戏理论',
    intro:['把两盘棋放到一起',
        '一堆石子，先走的人可以一次取光。两堆石子，每次只能从一堆取，先走的人还一定能赢吗？组合游戏理论（combinatorial game theory）研究的一个问题，就是怎样从各盘的走法看出合玩时谁占优势。先看两人走法相同的取石子游戏，再看两人各砍一种颜色的树。']
};

const question=id=>electiveById.get('opt.'+id);
export const gameEntrance=question('game.clash').anchor;
const before=id=>question(id).sourceLine;
const concept=(id,title,text,example)=>({before:before(id),title,text,example});
const reading=(id,title,paragraphs,example)=>({before:before(id),title,paragraphs,example});
// Both branches accept the comparison laws as hypotheses. Either can be read first.
const law=name=>symbolReadings[name].signature+'　'+symbolReadings[name].meaning;
const comparisonLaws=['transK','keepK','commK','rotK'].map(law).join('\n');
const cancellation=law('cancelK');
export const gamePurposes=new Map();
function group(title,intro,items){
    const questions=items.map(([id,purpose])=>{
        const q=question(id);
        gamePurposes.set(q.id,purpose);
        return q;
    });
    return {title,intro,introFirst:true,questions,lines:questions.map(q=>q.sourceLine)};
}

const play={
    id:'games-play',previous:['games-piles','games-decision'],entrance:[gameEntrance],previousEntrance:[1092],
    title:'公平游戏的胜负',
    lead:'桌上有两颗石子。每次从一堆取走至少一颗，轮到谁时没得取，谁就输。堆在一起，先手能一次拿完。分成两堆，先手只能拿一颗，最后一颗就留给了后手。换成两堆各一百颗，后手还能保证赢吗？',
    blocks:[
        concept('game.clash','把一次选择画成一扇门',
            '石子的摆法叫局面（position）。同一局面下，双方可以选的走法完全相同，这叫公平游戏（impartial game）。把一个局面画成一间屋子，每种走法画成一扇门。两颗石子堆在一起时有两扇门，一扇通往剩一颗的房间，另一扇直通空房间。'),
        concept('game.clash','走一步，先后手就换了',
            '从起点把每扇门后的选择继续画出来，得到游戏树（game tree）。本题用 W 类型给这种树取了个短名 Board。根标签 a 是门号的类型，f i 是走过第 i 扇门后的局面。甲穿过这扇门，接下来就轮到乙了。在余下的游戏里，乙是先手，甲是后手。',
            'Board := Wa:U,a\nf : a → Board\ntreeB a f : Board'),
        concept('game.clash','一份胜法要交出什么',
            '如果你先走，要选一扇门，还要说明进去以后怎样后走取胜。选出的门号 i 和在 f i 后走的胜法合成一对。如果你后走，第一扇门由对方选。你得准备一个函数，无论收到哪个门号 i，都能交出在 f i 先走的胜法。把这两种策略的类型分别记作 firstB x 和 lastB x。',
            'firstB (treeB a f)　展开为 Si:a,lastB (f i)\nlastB (treeB a f)　 展开为 Pi:a,firstB (f i)'),
        concept('game.mirror','一手只动一盘',
            '在两间屋子里各放一枚棋子。每回合自己选一枚，移到一扇门后。两枚都动不了才算输。这样的合玩方式叫并和（disjunctive sum）。例如，两堆石子就是两个单堆游戏的并和。纸上用 X、Y 表示两盘棋，记它们的并和为 X ⊕ Y。工作台中用小写的 x、y 表示这两盘棋。',
            'X ⊕ Y　写作 sumB x y\ninl i　选左盘编号为 i 的走法\ninr j　选右盘编号为 j 的走法'),
        concept('game.piles','把一堆石子写成一盘棋',
            '用 heapB n 表示一堆 n 颗石子。比如从 heapB 3 可以走到 heapB 2、heapB 1 或 heapB 0。现在面前有两堆石子，分别有 3 颗和 2 颗。把这两堆看作一盘棋，就能像刚才一样用 firstB、lastB 写出先手和后手的胜法。',
            'firstB (sumB (heapB 3) (heapB 2))　两堆分别有 3、2 颗时的先手胜法\nlastB (sumB x y)　两盘合玩时的后手胜法'),
        concept('game.solve','每局都会结束，还缺什么',
            '想象起点有无穷多扇门，每扇都直通终点。随便走一步就结束了，逐扇查完却办不到。先限定每间屋子都标明门数 n，门号用第 9.1 节「定义有限类型 Fin」中的 Fin n。这样的树叫 MiniB。把每个 n 换成门号类型 Fin n，就能把它当作普通棋局来读。',
            'MiniB := Wn:nat,Fin n\nview u　把 u : MiniB 看成一盘 Board 中的棋')
    ],
    visual:'gameDoors',figureBefore:before('game.clash'),
    readings:[reading('game.clash','空局和只走一步的局面',[
        '空局 endB 没有门，门号类型是 False。后手只需对每个可能的门号作答。定义域是空类型，可以用 ind_False 给出这个函数，记作 stoppedB。',
        '在空局前面添一间只有一扇门的屋子，得到 stepB endB。门号类型是 True，唯一的门号是 true。先手选 true 后把空局留给对方。把 true 和 stoppedB 配成一对，就得到先手胜法 singleB。'
    ],'stoppedB : lastB endB\nsingleB : firstB (stepB endB)')],
    groups:[
        group('两盘相同的棋，谁能保证赢？','一份必胜策略（winning strategy）得保证对手怎样选都能赢。先问同一盘棋的双方能不能都作出这个保证，再回到两堆各一百颗的例子。第二题把两堆石子换成任意两盘完全相同的棋。',[
            ['game.clash','证明同一局面不可能同时有先手和后手的必胜策略。'],
            ['game.mirror','两盘都从 x 开始，构造后手的必胜策略。想试试双方走法不同的游戏，做完这题就可以直接去第 3 节「红蓝树的比较」。']
        ]),
        group('对方最后才选棋，你能先挑一盘稳赢吗？','对方给你一本棋谱，也就是一个按页码查棋局的函数 f。你先摆好一盘棋。对方看过你的摆法，再指定一个页码 i，拿那一页的棋 f i 跟你的合玩。即使书里只有空局和一步就结束的棋，你也得用同一盘棋应付两种选择。',[
            ['game.book','对任意棋谱 f，先交出一盘 x。再对每个页码 i，给出你在 x 和 f i 合玩时先走取胜的策略。']
        ]),
        group('多一张停手券，胜负会翻转吗？','先摆两堆石子，一堆 2 颗，另一堆 3 颗。然后在桌上多放一张共用的券。轮到谁，谁就可以用掉它，这一回合不取石子，把机会交给对方。哪怕石子已经取完，只要券还在，就还有一步能走。',[
            ['game.piles','不发券。左堆 n+k+1 颗，右堆 n 颗，给出先手胜法。'],
            ['game.ticket','发一张券。两堆分别有 2n 颗和 2n+1 颗，证明这次后手能赢。']
        ]),
        group('能写一个程序，替每盘棋找出赢家吗？','给程序一棵游戏树。它要选出获胜的一方，还得交出这一方怎样应对每一步的策略。能否做到，和每个局面有多少种选择有关。下面两题互不依赖。第一题用到第 9.1 节的有限类型，第二题用到第 8.4 节的「能否统一消去双重否定」。没学过的题可以先留着。',[
            ['game.solve','每间屋子都有一张完整的有限门号表。判断谁能赢，并给出策略。'],
            ['game.limit','允许任意门号类型。证明不存在一个通用函数，能把“先手没有必胜策略”的证明变成后手策略。']
        ])
    ],
    tools:[{name:'firstB / lastB',text:'先手要选一扇门，后手要应付每扇门。进入子局以后，两人的先后手对调。',example:'先手选 i，自己要在 f i 中后走取胜。'},
        {name:'sumB',text:'两盘合玩时，一手棋只动其中一盘。先用 sumB 把两盘合起来，再问谁能赢。',example:'firstB (sumB x y) 表示先手有胜法。'}],
    related:['tt-tree','tt-finite','tt-univalence','games-equivalence','games-trees']
};

const equivalence={
    id:'games-equivalence',previous:[],entrance:[gameEntrance],previousEntrance:[1092],
    title:'公平游戏的等价与消去',
    lead:'一盘棋只有一扇门，另一盘有两扇门，所有门都直通终点。两盘的走法数不同，合玩时却恰好轮到后手走完最后一步。能不能把这两盘看作等价？如果各自再添一盘棋，原先的差别会不会被遮住？',
    blocks:[
        concept('game.sym','用一场比赛定义等价',
            '在两盘公平游戏 x、y 中，每回合任选一盘走一步，记作 X ⊕ Y。若后手能保证赢，就写 X ≈ Y。这里的等价只看能否给出这份策略，允许两盘的游戏树长得不同。「摆两盘完全相同的棋」讨论的正是 X ≈ X。',
            'x、y 的类型都是 Board\nX ⊕ Y　写作 sumB x y\nX ≈ Y　写作 lastB (sumB x y)'),
        concept('game.assoc','一手棋为什么有两个标签',
            '在 (X ⊕ Y) ⊕ Z 中，动 Y 要先选左组，再选组内的右盘。改成 X ⊕ (Y ⊕ Z)，动 Y 就要先选右组，再选左盘。两边都选了 Y 中编号为 i 的走法，记录下来的走法却不同。',
            '(X ⊕ Y) ⊕ Z　inl (inr i)\nX ⊕ (Y ⊕ Z)　inr (inl i)')
    ],
    visual:'gameRelay',figureBefore:before('game.relay'),
    groups:[
        group('两次比较能接起来吗？','甲知道 X 和 Y 合玩时怎样后走取胜，乙知道 Y 和 Z 合玩时怎样后走取胜。现在桌上只有 X 和 Z。甲乙手里的策略还能派上用场吗？先试着调换两盘的位置，再处理少了中间那盘棋的情况。',[
            ['game.sym','证明 X ≈ Y 能推出 Y ≈ X。'],
            ['game.relay','已知 X ≈ Y 和 Y ≈ Z，构造 X ≈ Z 的策略。这就补齐了等价关系（equivalence relation）所需的传递性。']
        ]),
        group('拿走共同的一盘，等价还成立吗？','左桌摆 X 和 Z，右桌摆 Y 和另一份 Z。如果这两桌等价，能断定 X 和 Y 等价吗？难处在于给你的策略可能会在 Z 上走。先学会把同一手棋在不同分组间改写，再做消去。',[
            ['game.assoc','证明 (X ⊕ Y) ⊕ Z ≈ X ⊕ (Y ⊕ Z)。'],
            ['game.cancel','已知 X ⊕ Z ≈ Y ⊕ Z，去掉两份 Z，构造 X ≈ Y 的策略。']
        ])
    ],
    tools:[{name:'lastB',text:'X ≈ Y 表示两盘合玩时后手能赢。对手可以先动任一盘。',example:'lastB (sumB x y)'}],
    related:['games-play','games-trees']
};

const trees={
    id:'games-trees',previous:[],entrance:['opt.game.mirror'],
    title:'红蓝树的比较',
    lead:'左边只有一根接地的蓝边，右边的蓝边顶上还接着一根红边。两盘单独玩，蓝方都能赢。哪一盘对蓝方更有利？如果把右边那条蓝底红顶的链摆上两份，能抵得过左边的一根蓝边吗？',
    blocks:[
        concept('rb.mirror','每人只能砍自己的颜色',
            '红蓝砍树游戏（Red–Blue Hackenbush）里，两人轮流砍树。蓝方每次砍一条蓝边，红方每次砍一条红边。失去地面支撑的枝条跟着掉落。轮到自己时没有本方的边可砍，就输了。双方可选的走法可以不同，这叫非公平游戏（partizan game）。下文把蓝方能走的一步简称为蓝着，红方能走的一步简称为红着。',
            '蓝底红顶的链，蓝先走　砍底边，整条链消失\n同一条链，红先走　　　砍顶边，只剩蓝边'),
        concept('rb.mirror','两种颜色，怎样记录走法',
            '公平游戏只有一张门号表。现在要列两栏，左栏给蓝方的走法编号，右栏给红方的走法编号。把两栏的编号类型配成一对 m，再用函数 f 记录每一刀留下的局面。这样得到的游戏树记作 root m f，类型是 Tree。例如蓝底红顶的链上，双方各有一刀，两栏都可以用 True。',
            'Menu := U X U\nports (a,b)　展开为 a + b\nTree := Wm:Menu,ports m\nf (inl i)　蓝方走 i 后的局面\nf (inr j)　红方走 j 后的局面'),
        concept('rb.mirror','怎样摆出一场比较',
            '要看 x 是否至少和 y 一样有利于蓝方，把 x 原样放左边，把 y 的红蓝两色互换后放右边。每回合只在一边走一步。这样摆出的局面叫差局，记作 x−y。让红方先走，若蓝方能保证赢，就写 x ≥ y。若反过来也有 y ≥ x，就写 x ≈ y。公平游戏里的 ≈ 只要求合玩时后手能赢。这里要作两次比较，两次都让蓝方后走。',
            '蓝方能砍　左边原来的蓝边，右边原来的红边\n红方能砍　左边原来的红边，右边原来的蓝边'),
        concept('rb.mirror','先和空局比一比',
            '把一根接地蓝边记作 B，空局记作 0。在 B−0 中，红方一开始就无边可砍。在 0−B 中，红方可以砍掉换色后的那条边，留下空局给蓝方。因此 B ≥ 0 成立，0 ≥ B 不成立。只有说清谁先走，才能从胜负读出强弱。',
            'lead x y　蓝先走，蓝能赢 x−y\nhold x y　红先走，蓝能赢 x−y，即 x ≥ y'),
        concept('rb.lower','把两条短链推广成两族树',
            '在 B 的顶端挂 n 片红叶，得到 Sₙ。另一族从空局 T₀ 开始。T₁ 是蓝底红顶的链，此后每次在顶端的红边上多挂一片蓝叶。S₁ 和 T₁ 画出的枝条相同，走法的编号却可以不同。到下标 2，连树形也不同了。试在图中选 Sₙ + Tₙ，把下标从 1 拨到 2。',
            '0　写作 blank　　 B　写作 oneB\nSₙ　写作 starR n　　　S₂ 是蓝干上挂两片红叶\nTₙ　写作 capBlueR n　 T₂ 从地面往上依次是蓝、红、蓝'),
        concept('rb.lower','并排玩和比较有什么区别',
            '写 x+y 时，两棵树都保持原色，每回合只在一棵树上砍一刀。写 x−y 时，右边换色。举例说，在 (S₁+T₁)−B 里，左边两条链保持原色，右边变成一条红边。红方可以砍右边，也可以砍左边任意一条链的顶边。输入时注意，类型之间的加号表示和类型，两盘棋的并和用 plusR。',
            'x+y　写作 plusR x y\nS₁+T₁ ≥ B　写作 hold (plusR (starR 1) (capBlueR 1)) oneB\n红方在 x 上走 i，在并和的红着一栏里编号为 inl i。\n要把这一步交给去处函数 f，还要用 inr 选红着一栏，写成 f (inr (inl i))。'),
        concept('rb.reverse','把两种颜色对调',
            '把树 x 换色得到 −x，工作台写作 oppo x。比如 −B 只有一根红边。在原来 x−y 的右边，y 已经换过一次色。现在把它原样搬到左边，那里摆的就是 −y。',
            '(−y)−(−x) 中蓝方后走的胜法　hold (oppo y) (oppo x)'),
        concept('rb.opposite','两盘一样强要比两次',
            '要说两盘对蓝方同样有利，必须同时给出两个方向的比较。例如要说明 x ≈ y，先证 x ≥ y，再证 y ≥ x。用积类型把两份证明放在一起。',
            'x ≈ y　写作 (hold x y) X (hold y x)')
    ],
    visual:'gameCut',figureBefore:before('rb.mirror'),
    readings:[reading('rb.lower','同一条链，为什么会有两张走法表',[
        'S₁ 和 T₁ 都是一条蓝底红顶的链。S₁ 用 True 记录蓝方唯一的一刀，编号是 true。T₁ 沿用整族树的编号，0b 表示砍根，1b 表示留下 T₀。由于 T₀ 为空，这两个编号都指向同一刀的结果。',
        '图中按钮对应实际的边，证明处理的是走法表里的编号。即使两个编号给出的余局相同，定义一个以 Bool 为输入的函数仍要说明 0b 和 1b 两种情形。'
    ],'starR 1　蓝着用 True 编号\ncapBlueR 1　蓝着用 Bool 编号')],
    groups:[
        group('同一棵树和自己比，蓝方能后走取胜吗？','以前合玩两盘相同的棋，对方在一盘走了哪一步，你在另一盘也可以走。现在对方砍的是红边，你只能砍蓝边。要把同一招用在这里，先看看右边那棵树的颜色。',[
            ['rb.mirror','在差局 x−x 中让红方先走。构造蓝方的必胜策略，证明 x ≥ x。做完这题，可以接着比较两棵树和一根蓝边，也可以任选一个问题继续读。第 4 节讲怎样移项，第 5 节问一片叶子值多少，第 6 节教你比较两条链。']
        ]),
        group('两棵树合起来，能抵一根蓝边吗？','先把两条蓝底红顶的链摆在左边，一根蓝边摆在右边。比过一次，再把两边对调。要说两边分量相同，蓝方就得在两次比较中都能后走取胜。两条短链是 n = 1 的例子。下面两题要把这个结论推广到任意一对下标相同的 Sₙ 和 Tₙ。',[
            ['rb.lower','证明 Sₙ+Tₙ ≥ B。两棵树保留原色，右边的蓝边 B 变红，红方先走。'],
            ['rb.upper','证明 B ≥ Sₙ+Tₙ。这次两棵树都换色。两份策略合在一起，就有 Sₙ+Tₙ ≈ B。']
        ]),
        group('一棵树和它的反色副本会抵消吗？','把 x 的红蓝两色全部互换，记作 −x。一条接地蓝边和一条接地红边并排放，谁先砍谁就输，和空局一样。把单边换成有分叉的树，这个现象还在吗？也可以先看两棵树都换色后，哪棵更有利于蓝方。',[
            ['rb.reverse','从 x−y 到 (−y)−(−x)，分别把蓝方后走、先走的胜法搬到新局面。'],
            ['rb.opposite','证明 x+(−x) ≈ 0。把树和反色副本合玩，蓝方或红方当后手都能赢。']
        ])
    ],
    tools:[{name:'Node / Tree',text:'把局面写成一张走法表 m 和一个给出余局的函数 f。node m f 把两者配成一个 Node，draw 把它还原成游戏树 Tree。',example:'i : bl u　蓝方选走法 i，留下 bm u i\nj : re u　红方选走法 j，留下 rm u j'}],
    related:['games-play','games-comparison','games-halves','games-chains']
};

const comparison={
    id:'games-comparison',previous:['games-transfer'],entrance:['opt.rb.mirror'],
    title:'红蓝树的并和与移项',
    lead:'蓝方在 x−y 里后走能赢，写作 x ≥ y。给两边各添一根蓝边，差局里就多出一条蓝边和一条红边。它们能改变胜负吗？这一节先研究两边同添或同去一盘，再看能不能只把一盘从左边搬到右边。',
    blocks:[
        concept('rb.commute','看清是哪两盘在换位置',
            '并和 x+y 允许每回合任选一盘走一步。x+y 和 y+x 里面的边完全相同，记下来的走法却不同。比如只看蓝方的走法，原来在 x 上编号为 i 的走法，换位前用 inl i，换位后用 inr i。比较这两种摆法时，还要把右边整个并和换色。',
            'x、y 都是游戏树，类型为 Tree\nx+y　写作 plusR x y\nx ≥ y　写作 hold x y'),
        concept('rb.rotate','三盘棋里有两种改动',
            '从 (x+y)+z 出发，把 y 和 z 换座，得到 (x+z)+y。若保持座位不变，只把括号挪到右边，得到 x+(y+z)。前一种改动交换两盘，后一种改动只换分组。先分清这两件事，再看前一种规则能否帮我们证明后一种。'),
        concept('rb.associate','把已经知道的规则当作前提',
            '这题和后面的移项题把局面类型 a、比较关系 g、并和运算 s 当作参数。它们要求从指定的运算律推出新结论。譬如给你传递律，你就可以直接接起两次比较。即使没做前面的构造题，也可以在这里练习怎样使用这些规则。',
            'g x y : U　读作 x ≥ y\ns x y : a　读作 x+y\n(g x y) X (g y x)　同时给出 x ≥ y 和 y ≥ x\n'+comparisonLaws),
        concept('rb.shift','空局和反色有什么用',
            '想把 z 移到另一边，得先说明什么叫抵消。题面用 b 表示空局，用 f z 表示 −z。除刚才的四条规则外，这次还可以用以下三个条件。',
            'unitK a g s b　　 x+b ≈ x\npairK a g s b f　 z+f(z) ≈ b\n'+cancellation)
    ],
    visual:'gameShift',figureBefore:before('rb.shift'),
    readings:[reading('rb.associate','怎样把传递律用在一份具体的证明上',[
        '读到 transK a g → … 时，你会收到一份传递律的证明 t。若 p 证明 x ≥ y，q 证明 y ≥ z，那么 t x y z p q 就证明 x ≥ z。',
        '同样地，若 c 是交换规则，c x y 证明 x+y ≥ y+x。也可以给它一整盘并和。下面第二行交换的是 x+y 和 z，括号内的顺序不变。'
    ],'t : Px:a,Py:a,Pz:a,g x y -> g y z -> g x z\nc (s x y) z 证明 (x+y)+z ≥ z+(x+y)')],
    groups:[
        group('能像比较数的大小那样比较棋吗？','假设你已经知道 x 不弱于 y，y 又不弱于 z。现在对手只把 x 和 z 摆出来，你手里的两份策略各自都要用到 y。怎样让它们在少一盘棋的情况下仍能起作用？先从最简单的位置变动试起。',[
            ['rb.commute','把 x 和 y 并排放，再调换位置，证明 x+y ≥ y+x。'],
            ['rb.trans','已知 x ≥ y 和 y ≥ z，只在 x 和 z 上走棋，证明 x ≥ z。']
        ]),
        group('两边同添一盘，能改变强弱吗？','把节首的蓝边换成任意一盘 z。已知 x ≥ y，能否保证 x+z ≥ y+z？反过来，如果手上只有添盘后的胜法，删掉两份 z 之后有些步就没法走了。能找回原来的比较吗？',[
            ['rb.add','把 x ≥ y 的策略改成 x+z ≥ y+z 的策略。'],
            ['rb.cancel','从 x+z ≥ y+z 推出 x ≥ y。']
        ]),
        group('三盘合玩，先把哪两盘算成一组有区别吗？','把三盘分别想作一根蓝边、一根红边和一条蓝底红顶的链。不论怎样分组，每回合都只在一盘砍一刀。要让这个观察变成结合律，还得给出两个方向的比较。',[
            ['rb.rotate','留下第一盘，交换后两盘。证明 (x+y)+z ≥ (x+z)+y。'],
            ['rb.associate','用题设给出的四条比较规则证明 (x+y)+z ≈ x+(y+z)。']
        ]),
        group('从左边移到右边，为什么要换色？','试把 x+z ≥ y 中的 z 移到右边。若 z 原来是一根蓝边，直接搬过去，摆差局时它就变成了红边。怎样才能让蓝方仍然能砍这一刀？这题要把同样的道理用在任意一盘 z 上。',[
            ['rb.shift','由题设的运算律证明 x+z ≥ y 和 x ≥ y+(−z) 可以互推。']
        ])
    ],
    tools:[{name:'hold / plusR',text:'先读出比较号两边各摆了哪些树，再把右边所有树换色。',example:'hold (plusR x z) y　读作 x+z ≥ y。'}],
    related:['games-trees','games-halves']
};

const weights={
    id:'games-halves',previous:[],entrance:['opt.rb.mirror'],
    title:'红叶和蓝叶的分量',
    lead:'一根蓝干上挂一片红叶，另一根蓝干上挂两片红叶。单独玩这两盘，蓝方无论先走还是后走都能赢。可是两盘对蓝方一样有利吗？要是把第二棵树摆上两份，能抵得过第一棵吗？',
    blocks:[
        concept('rb.twins','用两份来说明一半',
            '把一根接地蓝边记作 B，在它顶端挂 n 片红叶，得到 Sₙ。要说 S₂ 恰好是 S₁ 的一半，需要比较两次。先把 S₁ 换色，和两份原色的 S₂ 合玩。再把两份 S₂ 换色，和原色的 S₁ 合玩。两次都让红方先走。若蓝方都有胜法，就记作 S₂+S₂ ≈ S₁。下图先画出原来的颜色，真正比较时才把右边换色。',
            'Sₙ　写作 starR n\nS₂+S₂ ≥ S₁　写作 hold (plusR (starR 2) (starR 2)) (starR 1)\nS₁ ≥ S₂+S₂　写作 hold (starR 1) (plusR (starR 2) (starR 2))'),
        concept('rb.gain','从红叶的变化读出蓝叶的变化',
            'T₀ 是空局，T₁ 是蓝底红顶的链。以后每次在红边顶端多挂一片蓝叶。在下方的树图中选 (Tₙ + Sₙ₊₁) − Tₙ₊₁，把 n 设为 1。左边是 T₁ 和 S₂，右边的 T₂ 已经换色。把右边换回原色，和 T₁ 比，多了哪一片叶子？',
            'S₁+T₁ ≈ B　　S₂+T₂ ≈ B'),
        concept('rb.gain','把树换成题面里的参数',
            '这题只用两族树满足的等式。用 a 表示局面的类型，g x y 表示 x ≥ y，s x y 表示 x+y。取 b 为单蓝边 B，u n 为 Sₙ，v n 为 Tₙ。要说明 x ≈ y，就要同时证明 x ≥ y 和 y ≥ x。结论中用 X 连接这两份证明的类型。',
            'totalK a g s b u v　 每个 n 都有 Sₙ+Tₙ ≈ B\nhalveK a g s u　　　每个 n 都有 Sₙ₊₁+Sₙ₊₁ ≈ Sₙ'),
        concept('rb.gain','比较时能用哪些规则',
            '例如，已知一棵树不弱于另一棵，给它们各添一条蓝边，这个比较仍然成立。在下面五条规则里，这是 keepK 取 z 为单蓝边的情形。',
            comparisonLaws+'\n'+cancellation)
    ],
    visual:'gameLeaves',figureBefore:before('rb.twins'),
    groups:[
        group('每添一片红叶，蓝方的优势就减半吗？','先让两棵多挂一片叶子的树一起挑战原树。再调过来，让原树挑战这两棵树。第二次比较还会用到一个较小的问题，单独添一片红叶，会不会让蓝方变得更强？',[
            ['rb.twins','先证 Sₙ₊₁+Sₙ₊₁ ≥ Sₙ，说明两份至少抵得上一份原树。'],
            ['rb.decrease','只比较单棵树，证明 Sₙ ≥ Sₙ₊₁。'],
            ['rb.half','再证 Sₙ ≥ Sₙ₊₁+Sₙ₊₁。结合第一个方向，就有了减半的结论。这一步还用到第 4 节的「中间那盘不在桌上」和「两边各添一盘相同的棋」。没做过这两题，也可以先往下看蓝叶。']
        ]),
        group('改在红边上添蓝叶，蓝方能多得到多少？','同样是添一片叶子，这次添的是蓝叶。要比较添叶前后差了多少，试找一棵树，把它和旧树并排放，恰好能抵新树。这道题把两族树的关系、减半规律和比较规则都列作前提，可以直接从这些条件出发。',[
            ['rb.gain','证明 Tₙ+Sₙ₊₁ ≈ Tₙ₊₁。比如 T₁ 上长出的第一片蓝叶，增加的分量相当于一棵 S₂。']
        ])
    ],
    tools:[{name:'starR / capBlueR',text:'两族树的下标从 0 起算，起点不同。',example:'starR 0 是单蓝边，capBlueR 0 是空局。'},
        {name:'双向比较',text:'两边互换位置，再比较一次。',example:'x ≈ y　写作 (g x y) X (g y x)'}],
    related:['games-trees','games-comparison','tt-nat']
};

const chains={
    id:'games-chains',previous:[],entrance:['opt.rb.mirror'],
    title:'双色链的比较',
    lead:'左边是一根蓝边，右边是一根蓝边顶上接一根红边。对蓝方来说，多一条边反而可能更差。如果两条链下半截一样长、颜色也相同，能不能直接跳过这一截，从第一处不同的地方比起？',
    blocks:[
        concept('rb.preserve','接在下方和并排放有何不同',
            '把一根蓝边接在地面和树 x 之间，得到 ↑x。试取 x 为一条红边。若把蓝边和红边并排放，砍掉蓝边，红边还在。若用蓝边托住红边，同样一刀会让红边跟着掉落。这条最靠近地面的蓝边叫蓝根，上面的部分叫树冠。',
            'B+x　砍掉 B，剩 x\n↑x　 砍掉蓝根，剩空局\nx、y 的类型都是 Tree。↑x ≥ ↑y 写作 hold (raise x) (raise y)'),
        concept('rb.table','链尾也要占一格',
            '从地面开始，把每条边的颜色依次写下来。链到头就写“停”。节首那两条链第一格都是蓝，第二格却是“停”对“红”。把三种标记放进类型 sideR。给定树冠 x 和标记 i，tipR x i 表示接上相应颜色的根。读到“停”就取空局，舍去整个树冠。',
            'sideR := True + Bool\n红　inr 0b　接红根，得到 bury x\n停　inl true　得到空局 blank\n蓝　inr 1b　接蓝根，得到 raise x'),
        concept('rb.table','每一格要比较什么',
            '如果两边都是蓝根，还得比较上面的树冠。先用 a 代表这次比较要判断的命题，例如“左树冠不弱于右树冠”。用左边的标记 i 选行，右边的标记 j 选列，格子里的命题写作 compareR a i j。“原”表示沿用 a，“真”和“假”分别表示 True 和 False。比如左边已经停了，右边还有一条红边，查停行红列，得到 True。',
            symbolReadings.compareR.equations),
        concept('rb.table','这张表能用来做什么',
            '以“蓝对红”为例，这一格写着 True。从胜法读表时，手里已经有一份蓝方的后手胜法，要交的是 True 的证明。从表构造胜法时，手里只有 true，却要说明红方无论先砍哪一刀，蓝方都能赢。两边同色时，格子里写的是 a。这时还要知道，怎样在树冠 x、y 的比较结果和 a 之间转换。两道题各给出一个方向。',
            '从胜法读表，已知 hold x y → a，求\nhold (tipR x i) (tipR y j) → compareR a i j\n从表构造胜法，已知 a → hold x y，求\ncompareR a i j → hold (tipR x i) (tipR y j)'),
        concept('rb.chain','什么时候可以停止比较',
            '像查字典一样比较两串标记，叫字典序（lexicographic order）。这里约定红 < 停 < 蓝。遇到第一处不同，就按这一格比较。两边同时停，或者读满给定的格数还没有不同，就在这次比较中算相等，后面的标记不参与比较。第一格编号为 0。',
            '蓝、停　比　蓝、红、停　大，因为第二格停 > 红。'),
        concept('rb.chain','从一格读到整条链',
            '用函数 p、q 记录两串标记。比如 p 从蓝、红开始，q 从蓝、停开始，读一格时两边一样，读两格时左边就小了。下面两题开头的圆括号里各写了九格表的一个方向。这里的 a 可以取成两条链去掉首格后的字典序比较。括号后的目标才是整条链的比较。',
            'p、q 的类型都是 nat -> sideR　用 p i 读取第 i 格\nstalkR n p　从 p 的前 n 格得到的树，遇到“停”就结束\nlexR n p q　最多读 n 格，p 的字典序不小于 q\n从胜法读表　已知 hold x y → a，就能从接根后的胜法读出表里的结果\n从表构造胜法　已知 a → hold x y，就能从表里的结果构造接根后的胜法')
    ],
    visual:'gameChain',figureBefore:before('rb.table'),
    groups:[
        group('能把两边相同的蓝根一起略去吗？','先只研究最下面一条边。已知两棵树冠的强弱，各接一条蓝根，原来的次序会变吗？反过来，若只知道接根后的比较，能推回树冠的比较吗？这里的树冠允许分叉。',[
            ['rb.preserve','从 x ≥ y 推出 ↑x ≥ ↑y。要注意在差局里右盘整棵树都换色。'],
            ['rb.reflect','从 ↑x ≥ ↑y 推回 x ≥ y。两道题合起来，就能略过一对相同的蓝根。']
        ]),
        group('第一格能告诉我们什么？','每边读一格，都可能遇到红、蓝或链尾，一共九种配对。先查表，看哪些配对还得比较上面的树冠。',[
            ['rb.table','已有蓝方在差局中后走的胜法，推出对应格子里的命题。'],
            ['rb.tableBack','已知格子里的命题成立，构造蓝方的后手胜法。']
        ]),
        group('只看第一处不同，真能分出高下吗？','接下来比较整条链。两道题各自给出所需的九格表规则，可以任选一个方向开始。',[
            ['rb.chain','从左链 ≥ 右链推出左链的字典序不小于右链。'],
            ['rb.chainBack','从左链的字典序不小于右链推出左链 ≥ 右链。']
        ])
    ],
    tools:[{name:'stalkR',text:'从编号 0 开始，最多读 n 个标记。若先遇到链尾，就在那里结束。',example:'p : nat -> sideR 时，stalkR n p : Tree'}],
    related:['games-trees','games-halves','tt-nat']
};

export const gameSections=[play,equivalence,trees,comparison,weights,chains].map((s,i)=>({
    ...s,chapter:gameChapter.id,number:i+1,questions:s.groups.flatMap(g=>g.questions),
    readings:(s.readings??[]).map(r=>({...r,section:s.id}))
}));
export const gameSectionById=new Map(gameSections.map(s=>[s.id,s]));
export const gameSectionFor=new Map(gameSections.flatMap(s=>s.questions.map(q=>[q.id,s])));
export const gameGroupFor=new Map(gameSections.flatMap(s=>s.groups.flatMap(g=>g.questions.map(q=>[q.id,g]))));
export const gameQuestions=gameSections.flatMap(s=>s.questions);
export const sectionLabel=s=>'第 '+s.number+' 节　'+s.title;

// The three-section edition put all fair games on the first page, and
// grouped the rules about sums and the tree families differently.
export function previousGameSection(id){
    if(id.startsWith('opt.game.'))return play.id;
    if(['opt.rb.associate','opt.rb.shift'].includes(id))return weights.id;
    if([trees.id,comparison.id].includes(gameSectionFor.get(id)?.id))return trees.id;
    return weights.id;
}

import {symmetryBoard,symmetryMarkers} from '../optional/symmetry-board.mjs';

const ink = 'var(--figure-ink,#245447)', amber = 'var(--figure-mark,#bb8239)', muted = 'var(--figure-line,#648371)';
function label(x,y,s,size=15,fill=ink) {
  return '<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+fill+'" font-size="'+size+'" font-family="Georgia, Microsoft YaHei, serif">'+s+'</text>';
}
function line(x,y,u,v,color=muted,dash='') {
  return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="'+dash+'"/>';
}
function ring(x,y,r,fill='var(--figure-node,#f8fbf3)',stroke=muted) {
  return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="2"/>';
}
function node(x,y,s,r=19) {return ring(x,y,r)+label(x,y+5,s);}
function box(x,y,w,h,s,accent=false) {
  return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7" fill="'+(accent?'var(--figure-highlight,#d9e9d5)':'var(--figure-node,#f9fcf4)')+'" stroke="'+(accent?ink:'var(--figure-line,#9ab09d)')+'"/>'+label(x+w/2,y+h/2+5,s);
}
// Short formulae contrast two choices. Each caption explains what changes
// when the reader switches the highlighted line.
function compare(title, states, rows, captions) {
  return [title,states,captions,i=>rows.map((text,j)=>box(25,11+j*55,330,41,text,i===j)).join('')];
}
function markOnAxis(x, points, labels){
  return line(34,64,346,64)+points.map((p,j)=>line(p,59,p,69)+label(p,91,labels[j])).join('')+
    ring(x,64,5,amber,amber);
}
function binaryTable(title,labels,captions,rows){
  return [title,labels,captions,i=>rows.map((row,j)=>label(74,31+j*33,row[0])+
    row[1].split('').map((b,k)=>box(125+k*53,10+j*33,45,29,b,i===j)).join('')).join('')];
}
const blueEdge='var(--blue,#245ca0)',redEdge='var(--danger,#bc3830)';
function branch(x,y,u,v,blue){
  return '<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+(blue?blueEdge:redEdge)+'" stroke-width="5" stroke-linecap="round"/>';
}
function colouredPair(x,flipped){
  return line(x-27,104,x+42,104)+branch(x,104,x,71,!flipped)+branch(x,71,x,38,flipped)+
    label(x+22,92,flipped?'红':'蓝')+label(x+22,59,flipped?'蓝':'红');
}
function redLeaves(x,count){
  return branch(x,101,x,65,true)+branch(x,65,x+23,37,false)+
    (count===2?branch(x,65,x-23,37,false):'');
}
function oneMoveBoard(x,name){
  const doors={X:[59],Y:[39,79],Z:[22,59,96]}[name];
  return doors.map(y=>line(x+25,59,x+81,y)+line(x+81,y,x+145,59)+box(x+66,y-13,30,26,'门')).join('')+
    node(x+25,59,name,17)+box(x+119,42,52,34,'终点');
}
const configs = {
  symmetryMapping:['每人恰好一个班吗？',['两人同班','漏登乙','乙在两个班','两人分班'],[
    '甲、乙都在一班，每个人各有一个去处。这是映射，即使二班没有学生。',
    '表里只有 (甲,一班)。乙没有对应的班，不满足存在性。',
    '表里同时有 (乙,一班) 和 (乙,二班)，不满足唯一性。',
    '每名学生恰有一个班，这也是映射。这一次每个班也恰有一名学生。'
  ],i=>{
    const arrow=(y,z,colour=muted)=>line(107,y,269,z,colour)+
      '<path d="M-9 -4 L0 0 L-9 4" fill="none" stroke="'+colour+'" stroke-width="2" transform="translate(269 '+z+') rotate('+(Math.atan2(z-y,162)*180/Math.PI)+')"/>';
    return box(28,13,79,36,'甲')+box(28,70,79,36,'乙',i===1||i===2)+
      box(273,13,79,36,'一班')+box(273,70,79,36,'二班')+arrow(31,31)+
      (i===0||i===2?arrow(88,37):'')+(i>=2?arrow(88,88,i===2?amber:muted):'');
  }],
  symmetryEquation:['试让 x 保持原位',['从 2 出发','从 0 出发','从 4 出发'],[
    '从 2 出发，加倍和加 2 都得到 4。只试一个起点，似乎什么也不用做。',
    '从 0 出发，保持原位再加倍仍是 0。要得到 2，第一步就应该移动。',
    '从 4 出发，两个终点又不相同。解方程要求找到对每个起点都合用的变换。'
  ],i=>{
    const x=[2,0,4][i];
    return [0,1].map(j=>{
      const y=28+j*62;
      return label(22,y+5,j?'b':'ax',18)+node(66,y,x)+line(85,y,278,y)+
        (j?label(181,y-8,'加 2'):node(181,y,x)+label(122,y-8,'不动')+label(239,y-8,'加倍'))+
        box(278,y-18,64,36,j?x+2:2*x,i===0);
    }).join('');
  }],
  symmetryKernel:['两条路都只记奇偶',['3 加 5','4 加 5','7 加 5'],[
    '3 和 5 都余 1。两个余数相加得到 2，再取余就是 0。',
    '把 3 换成 4，和的奇偶性也随之改变。',
    '3 和 7 相差 4。把 3 换成 7，右边的两条记录都没变。'
  ],i=>{
    const a=[3,4,7][i];
    return line(103,28,277,28)+line(103,91,277,91)+line(63,44,63,75)+line(317,44,317,75)+
      label(190,22,'分别取余')+label(190,84,'取余')+label(96,64,'相加')+label(257,64,'相加再取余')+
      box(23,12,80,32,a+'，5')+box(277,12,80,32,a%2+'，1')+
      box(23,75,80,32,a+5)+box(277,75,80,32,(a+5)%2,true);
  }],
  symmetryProducts:['看 0 被送到哪里',['同时左乘 z','同时右乘 z'],[
    '先做 f 或 g，再平移。两条路都把 0 送到 1，结果同类。',
    '先平移，0 就到了 1。此时 f 和 g 的作用不同，结果也不同类。'
  ],i=>[0,1].map(j=>{
    const y=28+58*j;
    const a=j?'g':'f',b=i?'z':a,c=i?a:'z';
    const arrow=(x,s)=>line(x-28,y,x+28,y)+line(x+20,y-6,x+28,y)+line(x+20,y+6,x+28,y)+label(x,y-7,s,18);
    return box(12,y-19,62,38,c+b)+node(111,y,0)+arrow(168,b)+node(225,y,i)+
      arrow(282,c)+ring(339,y,19,i&&j?amber:undefined)+label(339,y+5,1+i*j);
  }).join('')],
  symmetryCosets:['H = 3ℤ 的陪集',['取 a = 0','取 a = 1','取 a = 2'],[
    'H 由 3 的所有整数倍组成。把每个数都加 3，得到的还是 H。',
    '把 H 整体向右移一格或四格，亮起的点相同。比如，1 + (−3) 和 4 + (−6) 都是 −2。',
    '2 + H 和 5 + H 也重合。如果换成 −1 + H，亮起的点会变吗？'
  ],a=>{
    const values=Array.from({length:12},(_,i)=>i-3);
    const x=n=>155+n*25;
    const axis=(k,y)=>label(37,y+5,k+' + H',17)+line(69,y,368,y)+
      values.map(n=>(n-k)%3===0?ring(x(n),y,7,amber,ink):ring(x(n),y,2,muted)).join('');
    return axis(a,25)+axis(a+3,94)+values.map(n=>label(x(n),65,String(n).replace('-','−'),17)).join('');
  }],
  gameDoors:['两扇门通向同一间屋子',['走 0b','走 1b'],[
    '走法用 Bool 编号。选 0b 穿过上门，就到没有出口的终点。',
    '改选 1b，经过另一扇门，去处仍是同一个终点。走法有两种，余局只有一种。'
  ],i=>[0,1].map(j=>{
    const y=j?89:30,c=j===i?amber:muted;
    return line(83,59,156,y,c)+line(224,y,297,59,c)+box(156,y-17,68,34,j+'b',j===i);
  }).join('')+box(9,40,74,38,'起点')+box(297,40,74,38,'终点')],
  gameRelay:['三盘棋，每次只摆两盘',['摆 X 和 Y','摆 Y 和 Z','摆 X 和 Z'],[
    'X 有一扇门，Y 有两扇门，每扇都直通终点。先手只能走完其中一盘，后手走完另一盘就赢了。所以 X ≈ Y。',
    '重新开局，这次摆 Y 和 Z。Z 多了一扇门，走进去仍然只需一步。两盘合玩还是后手赢，所以 Y ≈ Z。',
    '再开一局，只摆 X 和 Z。这里也有 X ≈ Z。若三盘棋都换成更深的游戏树，知道前两场的后手胜法，还能保证这一场也有吗？'
  ],i=>oneMoveBoard(0,['X','Y','X'][i])+label(190,65,'⊕',21)+oneMoveBoard(200,['Y','Z','Z'][i])],
  gameCut:['同一条链的两种砍法',['蓝砍底边','红砍顶边'],[
    '蓝方砍最下方的蓝边。红边失去了地面支撑，两条边都消失。',
    '红方砍最上方的红边。蓝边仍接在地面上，留在原处。'
  ],i=>{
    const y=i?37:76;
    return line(25,97,145,97)+line(244,97,364,97)+branch(87,97,87,56,true)+branch(87,56,87,16,false)+
      label(54,42,'红')+label(54,82,'蓝')+line(77,y-6,97,y+6,ink)+line(77,y+6,97,y-6,ink)+
      label(185,48,i?'红砍':'蓝砍')+label(185,77,'→',27)+
      (i?branch(303,97,303,56,true)+label(273,82,'蓝'):label(303,68,'空局'));
  }],
  gameShift:['换边以后，树干归谁砍？',['看左边的 z','把 z 移到右边','摆出比较用的棋盘'],[
    '先看 x+z ≥ y。取一棵蓝干红顶的树作 z。它在比较号左边，蓝方能砍树干。',
    '把 z 移到右边，写成 −z。树的形状没变，树干变红，顶边变蓝。现在看到的是比较式，右边还没有按对局规则换色。',
    '比较 x 和 y+(−z) 时，要把右边整盘换色再合玩。y 变成 −y，−z 的红干又变回蓝干。蓝方现在能砍 z 的哪条边？'
  ],i=>label(190,20,['x + z ≥ y','x ≥ y + (−z)','x − (y + (−z))'][i],18)+
    box(38,52,60,40,'x')+(i===0?
      label(120,79,'+',21)+colouredPair(159,false)+label(236,79,'≥',21)+box(269,52,60,40,'y'):
      label(128,79,i===1?'≥':'+',21)+box(158,52,60,40,i===1?'y':'−y')+label(247,79,'+',21)+colouredPair(296,i===1))],
  gameLeaves:['一棵树和两棵树怎样比？',['看原局','红剪一片叶','改让蓝砍树干'],[
    '一根蓝干托着一片红叶，记作 S₁。右边两棵树各有两片红叶，记作 S₂ + S₂。先只看右边，两棵树都接在地面上。',
    '红方剪去右边第一棵树的一片叶子。它变成了 S₁，旁边还有一棵完整的 S₂。左边那棵 S₁ 留作对照。',
    '从原局重新开始。蓝方砍掉右边第一棵树的树干，两片红叶一起掉落。右边只剩一棵 S₂。为什么这一刀没有让另一棵树也消失？'
  ],i=>label(79,20,'S₁',18)+label(278,20,['S₂ + S₂','S₁ + S₂','只剩 S₂'][i],18)+
    line(164,8,164,110,muted,'5 4')+line(15,101,143,101)+line(181,101,367,101)+
    redLeaves(72,1)+(i===2?'':redLeaves(229,i===1?1:2)+label(277,81,'+',20))+redLeaves(321,2)],
  gameChain:['从地面往上读一条链',['读第一个标记','再读一个','读到链尾'],[
    '编号从 0 开始。第一个标记是蓝，蓝边直接接地。',
    '第二个标记是红。把红边接在第一条边的上端。',
    '第三格已经是“停”。即使第四格写着蓝，也不会再长出一条边。'
  ],i=>['蓝','红','停','蓝'].map((v,j)=>label(45+55*j,38,String(j))+box(23+55*j,49,44,36,v,i===j)).join('')+
    line(247,101,368,101)+branch(306,101,306,61,true)+label(343,86,'蓝')+
    (i>=1?branch(306,61,306,22,false)+label(343,47,'红'):'')+(i===2?label(306,15,'停',13):'')],
  contrapositive:compare('两次否定与箭头方向',['看前提','看结论'],['¬P → ¬Q','Q → P'],
    ['先读出两个否定分别作用于哪一整段公式。','去掉两端的否定后，Q 成为前件，P 成为后件。']),
  equivalent:compare('互推需要两个方向',['正向','反向'],['P → Q','Q → P'],
    ['第一个方向说明 P 成立时 Q 也成立。','反过来还需要一条从 Q 到 P 的证明。两条箭头合起来才是互推。']),
  assumption:compare('推理时保留同一个条件',['原来的推理','保留条件 H'],['P ⊢ Q','H → P  ⊢  H → Q'],
    ['先看从 P 得到 Q 的那一步。','把这一步放在条件 H 下，前提和结论都要带上 H。']),
  context:compare('只改公式的一部分',['原来的公式','换掉括号内的式子'],['C ∧ (P → Q)','C ∧ (R → Q)'],
    ['这里要改写的是括号里的前件 P。','知道 P 与 R 互推后，可以比较这两个式子。外层的 C 和箭头右边的 Q 都没变。']),
  witness:compare('选取对象的先后',['先选 x','先给 y'],['∃x ∀y  P(x,y)','∀y ∃x  P(x,y)'],
    ['先选好一个 x，之后无论给出哪个 y，都必须让 P(x,y) 成立。','拿到 y 以后才选 x。不同的 y 可以配不同的 x。']),
  substitution:compare('等号作用在哪个位置',['看第一个位置','看第二个位置'],['P(a, c)      P(b, c)','P(c, a)      P(c, b)'],
    ['给定 a=b，比较 P 的两次写法。第一个位置从 a 换成了 b，第二个位置还是 c。','这回把 c 固定在第一个位置。写代换条件时，如何标明要换的是哪一处？']),
  subsets:binaryTable('用一行记录一个子集',['看 A','看 B','看空集'],
    ['从第 0 列开始，1 表示属于，0 表示不属于。A 在这四个数中只含 0 和 2。','B 在这四个数中只含 1 和 2。第 2 列说明两个集合有公共元素。','空集的每一列都是 0。图里只画了最前面的四列。'],
    [['A','1010'],['B','0110'],['∅','0000']]),
  recursion:compare('固定左边，改变右边',['加一个单位','再加一个单位'],['3 + 1 = S(3 + 0)','3 + 2 = S(3 + 1)'],
    ['右边是 1。递归时先看 3 加 0 的结果。','右边变成 2 时，要先算出 3 加 1。每次都把右边的数减小一步。']),
  gap:['差多少能到达右端',['从 2 到 5','从 4 到 5'],['从 2 出发再走 3 步到 5，等式 2+3=5 给出 2≤5 的依据。','终点不变，起点移到 4，就只差 1 步。如果起点再靠右一步呢？'],i=>
    markOnAxis(i?226:82,[82,154,226,298],[2,3,4,5])+label(190,34,i?'4 + 1 = 5':'2 + 3 = 5')],
  factor:compare('同一个数的两种分解',['平凡分解','非平凡分解'],['15 = 1 × 15','15 = 3 × 5'],
    ['只找到 1 和这个数本身，尚不能判断是否还有别的因子。','3 和 5 都不同于 1 和 15。这一个分解就能排除 15 是素数。']),
  difference:['同一个差的不同写法',['看第一对','两个坐标各加一'],['(2,3) 代表 2−3，数轴上的位置在零左边一格。','(3,4) 代表 3−4，数轴上的位置没有变。'],i=>
    markOnAxis(126,[62,126,190,254,318],['−2','−1','0','1','2'])+label(126,39,i?'(3,4)':'(2,3)')],
  signs:compare('乘积中两类项的来源',['看同号项','看异号项'],['(a−b)(c−d)   左坐标   ac + bd','(a−b)(c−d)   右坐标   ad + bc'],
    ['ac 和 bd 来自符号相同的两项，放在结果数对的左边。','ad 和 bc 来自符号相反的两项，放在结果数对的右边。']),
  fractions:compare('整数对如何表示同一个分数',['看分子和分母','比较两个乘积'],['(2,3)　与　(6,9)','2 × 9 = 3 × 6'],
    ['把整数对的第二个数当分母。两对的分母都不为零。','两边的交叉乘积同为 18，所以两种写法代表同一个有理数。']),
  cut:['哪些有理数在分界点左边',['选 1','选 2','选 3'],['分界点是 2，左边的 1 属于这个下集。','即使分界点本身是有理数，下集也不把它收进去。','3 在分界点右边，不属于这个下集。'],i=>
    line(38,64,188,64,ink)+line(196,64,342,64,muted,'5 4')+ring(190,64,6,'none',ink)+
    [1,2,3].map((v,j)=>label(92+j*98,94,v)).join('')+ring(92+i*98,64,3,amber,amber)+label(115,32,'x < 2')],
  bound:compare('上界不止一个',['一个上界','更小的上界'],['{1, 3, 4}     1 ≤ 6,  3 ≤ 6,  4 ≤ 6','{1, 3, 4}     1 ≤ 4,  3 ≤ 4,  4 ≤ 4'],
    ['集合里的每个数都不超过 6，所以 6 是上界。','4 也是上界。再换一个更小的数，就挡不住集合中的 4 了。']),
  cases:compare('给两个构造子分别定值',['看 0b','看 1b'],['f 0b : B 0b','f 1b : B 1b'],
    ['如果返回类型 B 依赖输入，先把这个分支的输入 0b 代进 B。','输入换成 1b 时，目标也要跟着变。两种情况都给出结果，才能定义整个函数。']),
  recursor:compare('递归从哪里开始',['零分支','后继分支'],['f 0 : B 0','f n : B n   →   f (succ n) : B (succ n)'],
    ['输入为零，直接取零分支给定的值。','处理后继时，可以用上一步的结果。先看它的类型，再看这一分支要返回的类型。']),
  even:compare('偶数证据一次走两步',['向前看','回头看'],['Even n   →   Even (succ (succ n))','Even (succ (succ n))   →   Even n'],
    ['从 n 的偶数证据出发，可以构造再加二后的偶数证据。','反向读时要解释一份已有的证据能怎样构成。只把第一个箭头倒过来还不能算证明。']),
  multiply:compare('乘法递归看哪个位置',['右边有后继','左边有后继'],['mul x (succ y)','mul (succ x) y'],
    ['这里能直接看出第二个参数的构造，可以展开递归。','这里第二个参数仍是变量。即使知道第一个参数的构造，也不能按同一条计算规则展开。']),
  inverse:compare('从哪边出发，回到哪边',['从 A 出发','从 B 出发'],['x : A     x = g (f x)','y : B     y = f (h y)'],
    ['先用 f 把 x 送到 B，再用左逆 g 返回 A。要对每个 x 说明这次往返的结果。','从 B 出发时，先用右逆 h，再用 f。两次检查各有一个起点。']),
  paths:compare('路径和路径之间的相等',['比较两个点','比较两条路径'],['x, y : A     p, q : x = y','p, q : x = y     r : p = q'],
    ['给定 x 和 y，先看有没有路径把两点连起来。','如果 p 和 q 都连接这两个点，还可以追问两条路径是否相等。']),
  truncate:['截断还保留什么',['看原来的值','只看是否有值'],['Bool 有两个可以区分的值。','把值放进命题截断后，仍有存在的证据，却不能再凭这份证据判断原来是哪一个值。'],i=>
    box(29,14,72,36,'0b',!i)+box(29,69,72,36,'1b',!i)+line(101,32,205,59)+line(101,87,205,59)+box(205,39,140,41,'[[Bool]]',!!i)],
  sequences:binaryTable('一行是一条布尔序列',['看第 0 行','看第 1 行','看第 2 行'],
    ['只画出前四项。第 0 行从 0 开始，第 1 项是 1。','第 1 行和第 0 行的第 0 项相同，第 1 项不同。这就足以区分两条序列。','第 2 行和第 0 行的前四项一样。只看这四项，能断定整条序列都一样吗？'],
    [['f 0','0110'],['f 1','0010'],['f 2','0110']]),
  implication:['推理图解 · 分离规则',['辨认条件','对齐前件','读出结论'],['假设表里已有这两行。观察上面的公式出现在下面的哪个位置。','第一行的 a 与第二行箭头左端的 a 相同。','调用 mp 时，先选 a→b 所在的行，再选 a 所在的行，就能得到 b。'],i=>box(37,15,99,37,'a',i===1)+box(37,70,99,37,'a → b',i===1)+line(136,33,225,60)+line(136,88,225,60)+label(215,43,'mp',16,amber)+line(225,60,275,60)+box(275,40,75,40,i===2?'b':'?',i===2)],
  rules:compare('同一个结论，前提放在哪里',['无前提的定理','带前提的规则'],['⊢ A → (B → A)','A ⊢ B → A'],
    ['第一行的 A 写在结论里。将 A 和 B 换成公式后，无须提供其他推理行。','第二行的 A 在左边。调用这条规则时，要交出一行已经得到的 A。']),
  scope:['量词的作用域',['查看 x','查看 y'],['∀x 约束括号内部的 x；外面的 x 仍是自由出现。','y 在括号内自由出现。把它换成 x 会让原本自由的出现被捕获。'],i=>box(16,37,108,44,'P(x)  ∧')+box(142,27,222,64,'∀x. Q(x, y)',true)+label(i?291:180,109,i?'y 自由':'x 被 ∀x 约束',14,amber)],
  sets:['逐元素看集合',['选左侧点','选交集点','选右侧点'],['这个元素属于 A，未落在 B 中。','这个点在两块颜色重叠的地方，同时属于 A 和 B。','这个元素属于 B，未落在 A 中。'],i=>ring(160,59,49,'var(--figure-highlight,#d9e9cf)')+ring(226,59,49,'var(--figure-overlap,#c5decd99)')+label(135,29,'A')+label(249,29,'B')+ring([142,193,244][i],64,5,amber,amber)],
  pairs:['有序对的分量',['原来次序','交换次序'],['取第一投影得到 a，第二投影得到 b。','交换两个位置后，第一投影成为 b。'],i=>box(131,10,116,37,i?'(b, a)':'(a, b)',true)+line(156,48,87,82)+line(223,48,299,82)+label(83,101,i?'Pr1((b,a)) = b':'Pr1((a,b)) = a')+label(297,101,i?'Pr2((b,a)) = a':'Pr2((a,b)) = b')],
  integer:['整数的两种表示',['看 −1','看 0','看 +1'],['neg 0 表示 −1。它的后继是零。','0Z 表示零。它的后继和前驱分别由两种不同的构造子给出。','pos 0 表示 +1。它的前驱是零。'],i=>line(44,66,345,66)+[0,1,2,3,4].map((n)=>line(57+n*69,61,57+n*69,71)+label(57+n*69,92,String(n-2))).join('')+ring(126+i*69,65,6,amber,amber)+label(126+i*69,42,['neg 0','0Z','pos 0'][i])],
  ordinal:['从有限序数到第一个极限序数',['取后继','看极限'],['每个有限序数都有后继。','ω 收集所有有限序数，它没有一个紧挨着它的前驱。'],i=>line(38,62,352,62)+[0,1,2,3].map(n=>node(49+n*54,62,String(n),15)).join('')+label(268,56,'···',24)+node(335,62,i?'ω':'…')+label(i?334:104,106,i?'极限序数':'后继序数',15,amber)],
  induction:['数学归纳法的两步',['起点','后继步'],['归纳基础要证明 P(0)。','在归纳步，任取自然数 k，假设 P(k) 成立，再证明 P(S(k))。'],i=>box(12,43,74,38,'P(0)',!i)+line(97,62,123,62)+box(125,43,78,38,'P(k)',!!i)+line(204,62,245,62)+box(246,43,121,38,'P(S(k))',!!i)],
  values:['值、类型与宇宙',['看值','看类型'],['小写 true 是一个值，它的类型写作 True。','大写 True 本身是一个类型，属于宇宙 U。'],i=>box(16,42,96,39,'true',!i)+label(127,67,':',20)+box(142,42,96,39,'True',!!i)+label(253,67,':',20)+box(268,42,96,39,'U')],
  types:['从目标找证据',['引入参数','查找返回值'],['目标是 Πx:A, B(x)。给输入取名 x 后，可以在函数体里使用 x:A。','函数体必须给出一个 B(x) 的值。换一个 x，目标类型也可能跟着变。'],i=>box(18,42,99,40,'x : A',!!i)+line(119,62,170,62)+box(174,42,189,40,i?'? : B(x)':'λx:A. ?',true)],
  pairtype:compare('第二项的类型由第一项决定',['选一个数','换一个数'],['n = 2　选取 B 2 的元素','n = 3　选取 B 3 的元素'],
    ['设 B n 表示所有长度为 n 的字符串组成的类型。第一项选 2，第二项就要给出一个长度为 2 的字符串。','第一项改成 3，原来长度为 2 的字符串就不合适了。构造依赖对时，先选第一项，再看第二项需要什么。']),
  list:['按构造顺序读列表',['空表','先放入 0','再放入 1'],['空表由 nil 构造。','对 nil 使用 cons 0，表头是 0。','cons 把新元素加到表头。此时表头是 1，末尾元素是 0。对这个列表，firstList 给出 some 0，lastList 给出 some 1。'],i=>label(190,47,['nil','cons 0 nil','cons 1 (cons 0 nil)'][i],22)+[0,1,2].slice(0,i+1).map((_,n)=>box(190-((i+1)*32)+n*64,66,58,32,n===i?'nil':String(i-n-1),n===0)).join('')],
  tree:['W 类型与分支',['叶子','一层后继','两层后继'],['叶子的子树位置构成空类型。指定类型族和标签后，还要填一个子树函数，它以空类型为定义域。','后继标签有一个子位置，要在这个位置提供一棵已有的树。','每次增加一个后继节点，都还要给出它的子树。'],i=>Array.from({length:i+1},(_,n)=>(n?line(190,21+n*35-18,190,21+n*35-8):'')+node(190,21+n*35,n===i?'0':'s',13)).join('')],
  path:['路径的方向',['正向路径','逆路径'],['p 的起点是 x，终点是 y。','沿同一条路径反向走，起点换成 y，终点换成 x。'],i=>line(86,66,310,66)+node(76,66,'x')+node(319,66,'y')+label(197,54,i?'←  p⁻¹':'p  →',22)],
  circle:['起点和终点相同的路径',['停在基点','沿环绕行'],['沿自反路径停在基点。','沿生成环走一圈后，终点也是基点。两条路径的端点相同，路径本身是否相等还需要证明。'],i=>
    ring(138,61,44,'none',ink)+ring(182,61,6,amber,amber)+label(139,69,i?'↺':'·',31,ink)+label(261,67,i?'loop':'refl base',20)],
  winding:['绕行与整数',['停在基点','正向一圈','反向一圈'],['常值路径（constant path）停在 base，一圈也没有绕。','loop 回到同一个基点，对应绕数 +1。','反向走 loop 得到它的逆路径，对应绕数 −1。'],i=>ring(138,61,44,'none',ink)+ring(182,61,6,amber,amber)+label(139,69,['·','↺','↻'][i],31,ink)+label(258,55,['refl base','loop','反向绕行'][i],20)+label(258,82,'绕数  '+[0,1,-1][i],15,amber)],
  transport:['沿路径传输',['看起点纤维','沿 p 移动'],['u 的类型是 B(x)。','传输后的值 trans B p u 属于 B(y)，可以与同一纤维中的值比较。'],i=>box(18,26,118,44,i?'B(x)':'u : B(x)',!i)+box(217,26,155,44,i?'trans B p u : B(y)':'B(y)',!!i)+line(99,90,274,90)+label(185,84,'p  →')+label(77,96,'x')+label(292,96,'y')],
  parallel:['两次复合共用一个中间点',['先走 p 再走 r','先走 q 再走 s'],
    ['p 从 x 走到 y，r 接着从 y 走到 z。','换成 q 和 s 后，两条路仍在同一个 y 处相接。'],
    i=>{
      function arc(x1,x2,lower,name){
        const mid=(x1+x2)/2,colour=(i===Number(lower))?amber:muted;
        return '<path d="M'+x1+' 60 Q'+mid+' '+(lower?122:-2)+' '+x2+' 60" fill="none" stroke="'+colour+'" stroke-width="2"/>'+
          label(mid,lower?110:19,name,16,colour);
      }
      return arc(40,190,false,'p')+arc(40,190,true,'q')+arc(190,340,false,'r')+arc(190,340,true,'s')+
        node(40,60,'x',14)+node(190,60,'y',14)+node(340,60,'z',14);
    }],
  finite:['有限类型与和',['Fin 0','Fin 1','Fin 2'],['Fin 0 是空类型。','加入 True 的唯一元素，有了一个选择。','再加入一个元素，得到两种不同的选择。'],i=>label(191,44,'Fin '+i+'  ≃  '+['False','False + True','(False + True) + True'][i],18)+Array.from({length:i},(_,n)=>node(169+48*n,80,String(n),15)).join('')]
};
export function figure(key) {
  if(key==='symmetryOrder')return symmetryBoard();
  if(key==='symmetryMarkers')return symmetryMarkers();
  const config=configs[key];
  if(!config)return null;
  const [title,states,notes,draw]=config;
  const el=document.createElement('figure'); el.className='visual';
  const head=document.createElement('header'),name=document.createElement('span'),button=document.createElement('button');
  name.textContent=title; head.append(name,button);
  const diagram=document.createElementNS('http://www.w3.org/2000/svg','svg');
  diagram.setAttribute('viewBox','0 0 380 119');diagram.setAttribute('role','img');
  const caption=document.createElement('figcaption');caption.setAttribute('aria-live','polite');el.append(head,diagram,caption);
  let i=0; function paint(){diagram.innerHTML=draw(i);diagram.setAttribute('aria-label',states[i]);caption.textContent=notes[i];button.textContent=states[(i+1)%states.length]+' ›';}
  button.onclick=()=>{i=(i+1)%states.length;paint()};paint();return el;
}

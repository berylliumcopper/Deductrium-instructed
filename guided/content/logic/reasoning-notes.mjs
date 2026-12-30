// A line locates the example in the core course. Passing that particular
// exercise is never an extra requirement on a purchased or imported tool.
const empty='在推理层点表签旁的「＋」新建空表，选「局部推导」。';
const multiline='用 Shift+Enter 换行，写完可点「预览推导」。';
const positions='位置从 1 数起，负数从右数，0 表示全部。要同时换第一处和最后一处，填 {1,-1}。';

// The ordinary command must be submitted before the local derivation.
// Keep each input separate from the prose so either can be copied as is.
export const reasoningSetupHelp='在推理层点表签旁的「＋」新建空表。「普通命令」和「局部推导」都有本例的按键。先单独输入下面这行，按 Enter。hyp 依次加入各条假设，末尾的 $ 结束输入。第一条假设在 p0，第二条在 p1。接下来要填行号时，可以点表里的公式。点左边的 p0 则会打开这行的证明记录。';
export const reasoningLimit='纯命题逻辑的 cond 和 mcpt 可以保留 $0 这样的模板变量。若模板含有量词、项或以 # 开头的局部变量，请在「普通命令」中逐步推导。';
export const reasoningNotes=[
    {
        id:'cond',feature:'cond',line:219,name:'局部假设',commands:'cond、pop',
        usage:'cond 公式 开始一层假设，pop 收回最内层。',
        aliases:['pop','收回一层','临时假设','解除假设','收回假设','作用域','演绎元定理'],
        purpose:'已知 p→q 和 q→r，怎样证明 p→r？用 cond 临时假设 p，推出 r 后再解除这个假设。',
        when:empty+'把两个已知条件也写成局部假设，这样最后能把整段推理写成一条定理。'+multiline,
        example:'cond p>q\ncond q>r\ncond p\nd mp 1 3\nd mp 2 4\npop',
        result:[
            '草稿从 1 开始编号。头三行分别假设 p→q、q→r 和 p。第 4 行用第 1、3 行推出 q，第 5 行用第 2、4 行推出 r。写到 d mp 时，也可以依次点预览里蕴含式和前件旁的编号来填这两个前提。',
            '最后的 pop 相当于点「收回一层」。收回 p 后，第 3 行变成 p→r。要继续推导，就用 3 引用它。第 4、5 行属于刚收回的那一层，不能再单独引用。',
            '在输入框按 Enter，工作台会把剩下两层也收回，把推导录成宏。表中第 0 行得到 (p→q)→((q→r)→(p→r))。下一段草稿用 p0 引用它。',
            '若要证明通用规则，可把这个例子里的 p、q、r 在整段里分别改成 $0、$1、$2。收回假设后，结论会保留这些模板变量。',
            '工作台会给宏取名。例如，规则名是 Hscope1，来源就标为「局部推导 1*」。每解除一层假设，规则名前就加一个 >，表示使用演绎元定理。本例有三层假设，所以表中显示 >>>Hscope1。若这个名字已被占用，以表中实际编号为准。'
        ],
        pitfall:'草稿中的 pop 只收回一层，不占行号。提交后点「撤销末行」会撤掉推理表的最后一行，已录好的宏仍在规则库。要把表里的推导录成自己的规则，点「录制」，输入规则名，按 Enter。攻略中的 m 是 macro 的简写。'
    },
    {
        id:'name',line:37,name:'给推理行命名',commands:'name',
        usage:'name 行号 行名',
        aliases:['行名','行号','别名','最近一行','命题命名','引用前提'],
        purpose:'一条结论要在后面反复用，怎样才能不来回翻找行号？给它起个只在当前推理表里使用的名字。',
        when:'在推理层点表签旁的「＋」新建空表。把下面四行一起粘贴，按 Enter。也可以逐行输入，每行按一次 Enter。',
        example:'d a1 p q\nname p0 keep\nd a1 (p>(q>p)) r\nd mp . keep',
        result:[
            '第一行推出 p→(q→p)。第二行把它叫作 keep，表里仍然只有 p0。第三行把 p→(q→p) 当成一个整体 A，得到 A→(r→A)。',
            '最后一行的点号指刚推出的 p1。用 mp 和 keep 得到 r→(p→(q→p))。写 d mp p1 p0 也一样。',
            '行名以小写英文字母开头，后面可以用英文字母、数字和下划线。输入 name keep . 取消命名。引用前提时，. 指最后一行，.. 指倒数第二行，最多写五个点。也可写 -1、-2 等。'
        ],
        pitfall:'p 加数字留给行号。局部推导里，行名和倒数行号都指提交前的推理表。草稿从 1 编号。用普通命令时，d . 表示重复上一条规则。在同一段局部推导里要写完整的规则名，例如 d mp 1 3。'
    },
    {
        id:'mcpt-row',feature:'tautology',line:153,name:'直接证明重言式',commands:'mcpt',
        usage:'mcpt 公式',
        aliases:['命题骨架','命题推理','自动证明','命题逻辑自动推理'],
        purpose:'已经谈过 p 推出 q、q 推出 r。如果只想把蕴含的传递律用一次，可以直接把它写进推理表。',
        when:'在推理层点表签旁的「＋」新建空表。点「命题推理」会填入 mcpt，在后面补上公式即可。也可直接输入下面一整行，按 Enter。公式内部不要留空格。',
        example:'mcpt (p>q)>((q>r)>(p>r))',
        result:[
            'p0 就是 (p→q)→((q→r)→(p→r))。工作台自动录下证明。若要自己取规则名，可单独输入 mcpt ($0&$1)>$0 leftpart。它只把规则录入规则库。再输入 d leftpart p q，表中才会得到 (p∧q)→p。',
            '遇到较长的数学命题时，先看联结词把它分成了哪几块。例如 mcpt ((Vx:x@a)&(a=b))>(Vx:x@a) 把两处 ∀x(x∈a) 看作同一个 P，把 a=b 看作 Q。证明 (P∧Q)→P 后，再把原式代回。'
        ],
        pitfall:'mcpt 只使用命题逻辑。它把 a=b 看成一个整体，不能由此判定 a=b 为真。原子命题每多一个，要检查的真值组合就翻倍。很长的公式可以先拆成引理。'
    },
    {
        id:'mcnt',feature:'rename',line:403,name:'量词换名',commands:'mcnt',
        usage:'mcnt 行号或公式 换名表',
        aliases:['绑定变量','约束变元','变量捕获','换名元定理','改名换姓','改名'],
        purpose:'在 ∀u∃x(x∈u) 里，只想给第二个量词换名。怎样让它约束的每个 x 一起变成 z？',
        when:'在推理层点表签旁的「＋」新建空表。从外到内、从左到右数，u 是第一个量词的变量，x 是第二个。点号表示保留原名。输入下面一行，按 Enter。',
        example:'mcnt Vu:Ex:x@u {.,z}',
        result:[
            '直接给出公式，最后得到 ∀u∃x(x∈u) ↔ ∀u∃z(z∈u)。若已经在 p0 证明了原式，输入 mcnt p0 {.,z} 就能直接得到换名后的公式。',
            '也可以写 {{2,z}} 指定第二个量词，或写 {{-1,z}} 指定最后一个。要把两个变量互换，给出 {x,u}，工作台会在必要时先用临时变量过渡。'
        ],
        pitfall:'把第二个变量改成 u 会让原来属于外层的 u 被内层捕获，所以 {.,u} 不合法。给 ∃! 本身换名还要有唯一存在的定义 dE!。如果要改的是 ∃! 里面另一层量词的变量，生存模式还要取得「唯一存在量词内的替换」。给推理行起名用 name。'
    },
    {
        id:'match',feature:'match',line:326,before:true,name:'匹配前提',commands:'match',
        usage:'match 全称命题行号 前提行号…',
        aliases:['全称实例化','参数推断','全称消去','代入项','前提匹配','a4'],
        purpose:'已知对任意 x，若 x∈a 则 x∈b。现在有 t∈a，怎样得到 t∈b？用 match 把全称命题中的前件和手里的事实对照。',
        setup:'hyp Vx:(x@a>x@b) t@a $',
        when:'点「匹配前提」，先填全称命题所在的 p0，再填满足前件的 p1。也可以直接输入下面一行，按 Enter。',
        example:'match p0 p1',
        result:[
            '要让 p0 里的 x∈a 和 p1 的 t∈a 一样，就得用 t 代入 x。于是 p2 得到 t∈a→t∈b。对 p2 和 p1 用 mp，p3 就是 t∈b。下一段草稿用 p3 引用它。'
        ],
        pitfall:'按前件的顺序给出前提。match 不在量词或集合构造式内部猜代入项。若 x 只出现在这些位置或结论里，请先用 <a4 指定代入项。'
    },
    {
        id:'msbt',feature:'msbt',line:363,name:'用等式改写指定位置',commands:'d msbt>',
        usage:'d msbt> 等式行号 目标行号或公式 位置',
        aliases:['msbt>','msbt<','等号替换','等式代换','双向改写','正向改写','反向改写','多处改写','等式模板','a8'],
        purpose:'已知 a=b 和 f(a)=g(a)，想得到 f(a)=g(b)，只需把第二个 a 换成 b。',
        setup:'hyp a=b f(a)=g(a) $',
        when:'点「正向改写」，输入栏会填入 d msbt>，表示按等式从左往右换。先填等式所在的 p0，再填要改的 p1。末尾的 2 选中 g(a) 里的 a。填好后按 Enter。',
        example:'d msbt> p0 p1 2',
        result:[
            'p2 得到 f(a)=g(b)。若把末尾的 2 改成 1，换的就是 f(a) 里的 a，得到 f(b)=g(a)。'+positions,
            '把目标行号换成公式，例如 d msbt> p0 f(a)=g(a) 2，就会证明改写前后两个公式互推。这还需要一阶逻辑定理包中的等号对称律和命题逻辑定理包。'
        ],
        pitfall:'从 b 换回 a 要用 d msbt<，还需取得等号对称律 .=s。若换入的变量会受到量词约束，先给约束变元换名。像 a=b 这样一条关于特定 a 的等式，不能拿来替换 ∀a 绑定的 a。'
    },
    {
        id:'msbt-back',feature:'reverse',line:392,name:'用等式反向改写',commands:'d msbt<',
        usage:'d msbt< 等式行号 目标行号或公式 位置',
        aliases:['msbt<','等式代换','等号对称律','反向改写','.=s'],
        purpose:'手里只有 a=b，怎样把 f(a)=g(b) 右边的 b 换回 a？反向改写会先用对称律得到 b=a。',
        setup:'hyp a=b f(a)=g(b) $',
        when:'点「反向改写」。等式仍填 p0，目标仍填 p1。这次从等号右边的 b 开始找，目标里只有一处 b，所以位置填 1。输入下面一行，按 Enter。',
        example:'d msbt< p0 p1 1',
        result:[
            '工作台先用 .=s 从 p0 得到 p2 的 b=a，再用这条等式改写 p1，得到 p3 的 f(a)=g(a)。',
            '若要比较改写前后的公式，用 d msbt< p0 f(a)=g(b) 1。目标写公式时，需再有命题逻辑定理包，才能把两个方向合成 f(a)=g(b) ↔ f(a)=g(a)。',
            '以后遇到无前提的等式规则，还可以把规则名写在括号里。例如集合论中用 dS 定义后继 S(x)=x∪{x}。输入 d msbt>(dS) Vx:S(x)=S(b) 1，就能展开第一处 S(x)。这里能换 ∀x 绑定的项，是因为定义对每个 x 都成立。量词下的这一步还用到了概括规则。'
        ],
        pitfall:'方向决定换哪个项，位置决定换哪一次出现。负数只改变计数方向。'+positions
    },
    {
        id:'var',feature:'var',line:437,name:'任取变量',commands:'var、pop',
        usage:'var 变量名 任取一个变量，pop 收回后给结论加全称量词。',
        aliases:['pop','收回一层','任意变量','全称概括','条件概括','作用域'],
        purpose:'想证明一句话对每个 x 都成立，可以用 var 任取 x，先证明关于这个 x 的结论。',
        when:empty+'公理 a1 的一般形式是 A→(B→A)。把 A 换成 x∈a，输入 x@a。把 B 换成 x∈b，输入 x@b。这一步对任何 x 都成立。'+multiline,
        example:'var x\nd a1 x@a x@b',
        result:[
            '草稿第 1 行只选了变量，不能当作前提。第 2 行得到 x∈a→(x∈b→x∈a)。在输入框按 Enter，工作台录下推理宏，给结论加上 ∀x。表中 p0 就是 ∀x(x∈a→(x∈b→x∈a))。',
            '若还要在这段草稿里用全称结论，提交前另起一行写 pop 收回这一层，之后用 1 引用它。'
        ],
        pitfall:'若引用表里的前提，工作台要用 <a6 给它加上 ∀x。若 x 在这条前提里自由出现，例如 x∈a，就不能这样概括。应先解除这个假设，或另取一个新变量。'
    },
    {
        id:'msbt-iff',feature:'iff',line:678,name:'用互推式改写指定位置',commands:'d msbt>、d msbt<',
        usage:'d msbt> 互推式行号 目标行号或公式 位置，反过来换用 d msbt<。',
        aliases:['改写模板','多处改写','msbt>(mcpt)','msbt','msbt>','msbt<','等价替换','等价式改写','互推替换','双向改写','正向改写','反向改写','mifft'],
        purpose:'已知 p↔q、r↔s 和 p→s，怎样把 p→s 改写成 q→r？两条互推式都可以直接取自推理表。',
        setup:'hyp p<>q r<>s p>s $',
        when:'表中 p0 是 p↔q，p1 是 r↔s，p2 是要改写的 p→s。先用 p0 把前件 p 正向换成 q，再用 p1 把后件 s 反向换成 r。'+multiline,
        example:'d msbt> p0 p2 1\nd msbt< p1 1 1',
        result:[
            '第一行用 p0 改写 p2，得到 q→s。第二行里，p1 是表中的 r↔s，紧接着的 1 指草稿第 1 行 q→s，最后的 1 选中第一处 s。'+positions,
            '在输入框按 Enter，表中会列出中间推导。现在 q→s 在 p5，q→r 在 p9。下一段草稿用 p9 引用最终结论。',
            '若有无前提的规则，可以在括号里写规则名。例如 d msbt>(d&) ((p&q)>(r&s)) 0 分别匹配两处合取，得到原式和 ¬(p→¬q)→¬(r→¬s) 的互推式。把目标换成行号，得到的就是改写后的结论。',
            '有了 mcpt 后，还可以用重言式作模板。输入 d msbt>(mcpt) ($0&$1)<>($1&$0) ((p&q)>(r&s)) 0，两处合取都会交换次序。模板从外向内数，选中外层就整体替换，不再改它里面的部分。'
        ],
        pitfall:'mifft 用无前提的互推规则生成新规则。这里可以用表里的互推式，结果也写进表中。单向的蕴含不够。在 ∀、∃ 内改写还需一阶逻辑定理包和相应的概括规则。在 ∃! 内改写还要取得唯一存在的定义 dE! 和「唯一存在量词内的替换」。'
    }
];

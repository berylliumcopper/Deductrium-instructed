// IDs match the rules in the original formal system. Aliases include the names of
// generated rules, so a learner can look up the notation that appeared in a proof.
export const prefixHelp='在推理输入栏写 d，然后把已解锁的前缀和规则名连写，后面照常填行号或参数。工作台会当场生成并使用这条规则，无需先在规则列表里创建它。多个前缀可以连用。';
export const metatheorems = [
  {
    id:'cdt', unlock:'mct', alsoUnlocksWith:['mcpt'], name:'条件演绎元定理',prefix:'c',
    aliases:['mct','mcdt','cR','cmp','ccmp','共同前件','在假设下推理'],
    when:'手上的两行是 H→(A→B) 和 H→A。你想在 H 成立时用一次 mp，又希望结论保留 H。',
    example:'在空表试这三行\nhyp h>(p>q)\nhyp h>p\nd cmp 0 1\n\n得到 h>q。看共同前件 h 后面的两项，p>q 和 p 正好可以用 mp。把 c 写在 mp 前面，就能保留 h。要保留两层共同前件，可以直接写 ccmp。',
    pitfall:'检查各行最外层的 H 是否相同。H→A 和 K→(A→B) 缺少这个共同条件。'
  },
  {
    id:'dt', unlock:'mdt', name:'演绎元定理',prefix:'>',
    aliases:['mdt','>R','解除假设','最后一个前提','假设变蕴含'],
    when:'你在假设 B 下推出 C，希望把这段证明收成 B→C，供别处使用。',
    example:'先在空表录一条只有一个前提的规则。名字由你选，下面用 keepH 作例子。\nhyp $0\nd a1 $0 $1\nd mp 1 0\nm keepH\n\n这条规则从 p 推出 q>p。录好后，将 > 加在你实际录的规则名前。若用了示例名，可输入\nd >keepH p q\n\n得到 p>(q>p)。前缀 > 把原来要提供的 p 移到了箭头左边。',
    pitfall:'每次移走最后一条前提。要解除哪条假设，就把它排在最后。选一条有推导步骤且有前提的规则，不能直接对 mp 用 >。'
  },
  {
    id:'idt', unlock:'midt', alsoUnlocksWith:['mcpt'], name:'逆演绎元定理',prefix:'<',
    aliases:['midt','<R','<a1','拆蕴含','增加条件'],
    when:'一条规则的结论形如 A→B，而你的证明表里已经有 A。逆演绎会把 A 放在规则条件的末尾，今后可直接取 B。',
    example:'若 p0 是 p，直接输入 d <a1 0 q，就得到 q→p。这里 p 填的是 a1 结论最外层的前件，q 仍可自由选取。',
    pitfall:'先看结论最外层是不是箭头。一次只移出最外层的前件，原有条件仍须提供。'
  },
  {
    id:'cmt', unlock:'mcmt', name:'组合元定理',prefix:':',
    aliases:['mcmt',':a1,mp','串联规则','组合规则','中间结论'],
    when:'你反复先用一条规则，再把它的结论当作下一条规则的第一个前提。把两个规则名写在同一条命令里，就能一次完成这两步。',
    example:'若 p0 是 p，输入 d :a1,mp 0 q，就能得到 q→p。冒号后先写提供结论的 a1，再用逗号接上 mp。这样 a1 给出的 p→(q→p) 就填进了 mp 的第一个条件。',
    pitfall:'逗号后是接收结果的规则。::a,b,c 先组合 a、b，再把组合结果交给 c。:a,:b,c 则先把 b、c 合成接收规则。c 有两个前提时，:a:b,c 分别用 a、b 的结果填入。若第一个前提要用已有证明行，写 :#:<a1,c.t，只用 <a1 填第二个前提。'
  },
  {
    id:'cpt', unlock:'mcpt', name:'命题逻辑完备性元定理',
    aliases:['mcpt','重言式','真值表','命题演算','命题骨架','自动证明'],
    when:'命题逻辑完备性（completeness of propositional logic）保证每种真假取值都成立的命题公式有形式证明。这个工具可以把这样的证明保存成规则。',
    example:'规则名可自选。以 leftpart 为例，输入 mcpt ($0&$1)>$0 leftpart。再输入 d leftpart p q，证明表就会新增一行 (p∧q)→p。若选了别的名字，两条命令都使用你选的名字。',
    pitfall:'若输入 p>q，取 p 真、q 假就失败。带量词或等号的数学事实需要另证。可先用命题字母代表这些子式，只提交联结词构成的那一层。'
  },
  {
    id:'q', unlock:'1st', name:'一阶逻辑公理模式',prefix:'v',
    aliases:['mq','公理概括','量化公理','va1','vR','全称闭包'],
    when:'你要在任意 x 处使用同一个公理。给整条无前提公理加上 ∀x，就能在量词之内保留原有的命题结构。把所有自由变元都这样量化，所得公式叫全称闭包（universal closure）。',
    example:'输入 d va1 x x@a x@b，得到 ∀x (x∈a → (x∈b → x∈a))。把 v 加在 a1 前面时，先填量词变量 x，后面两个参数和 a1 一样。',
    pitfall:'这里的 v 只接受没有条件的公理模式。已经录好的定理要等学到条件概括或概括元定理后才能整体概括。'
  },
  {
    id:'cvt', unlock:'mcvt', alsoUnlocksWith:['mvt','met'], name:'条件概括元定理',prefix:'v',
    aliases:['mcvt','vc','vR','vmp','vcmp','逐点推理','全称条件','条件泛化'],
    when:'几条前提各自对所有 x 成立。要证明结论也对所有 x 成立，可以先想同一个 x 处该怎样推。',
    example:'在空表输入\nhyp Vx:(x@a>x@b)\nhyp Vx:x@a\nd vmp 0 1\n\n得到 Vx:x@b。看两行共同的 Vx 里面，正好能用 mp。若 Vx 里面还有共同前件，解锁 c 后可直接用 vcmp，先写外层的 v，再写内层的 c。',
    pitfall:'这里每一条条件也要带 ∀x。手里只有 P(t) 时，还缺少对任意 x 的保证。'
  },
  {
    id:'vt', unlock:'mvt', alsoUnlocksWith:['met'], name:'概括元定理',prefix:'u',
    aliases:['mvt','uR','u<a1','自由出现','#nf','全称概括','全称引入','任意对象'],
    when:'你在几个不依赖 x 的假设下推出 Q(x)。既然证明里没有对 x 作额外假定，结论就可以写成 ∀x Q(x)。',
    example:'已解锁逆演绎时，若 p0 是 y@a，输入 d u<a1 0 x x@a，得到 Vx:(x@a>y@a)。先读 <a1，它从 y@a 推出 x@a>y@a。再读最前面的 u，它只给结论加上 Vx。',
    pitfall:'逐条检查仍在使用的假设。若把 y@a 换成 x@a，假设就限制了 x。规则上的 #nf(A,x) 正是为了挡住这种概括。'
  },
  {
    id:'et', unlock:'met', name:'特称元定理',prefix:'e',
    aliases:['met','eR','e.&1','vce.&1','叠加前缀','存在量词','传递见证','存在命题','存在量词下的推理'],
    when:'已知有对象满足 P，且同一个对象满足 P 时必满足 Q，就能推出有对象满足 Q。用这条元定理得到的结论仍带存在量词。',
    example:'有合取消去规则 .&1 时，若 p0 是 Ex:(x@a&x@b)，输入 d e.&1 0 就得到 Ex:x@a。\n\n再试一次组合。已解锁条件演绎 c 时，在空表输入\nhyp Vx:(x@a>Ey:(y@x&y@b))\nd vce.&1 0\n\n结果是 Vx:(x@a>Ey:y@x)。从外往里读，v 保留 Vx，c 保留前件 x@a，e 保留 Ey。最里面用 .&1 取出 y@x。整条命令只引用 p0。',
    pitfall:'e 只能加在恰有一个前提的规则前。∃x P(x) 和 ∃x Q(x) 可能由不同对象满足，所以不能用 e.& 把它们合成 ∃x(P(x)∧Q(x))。'
  },
  {
    id:'ifft', unlock:'mifft', name:'互推替换元定理',
    aliases:['mifft','等价替换','等价置换','局部改写','出现位置','ifft-EU','唯一存在','唯一存在量词内的替换','在唯一存在量词内作互推替换'],
    when:'你已有一条无前提的 A↔B，想在一个较大公式中把 A 换成 B，同时保留整个公式改写前后的等价。',
    example:'规则 d& 给出 A∧B↔¬(A→¬B)。输入 mifft d& ((p&q)>r) 1 rewritten，规则库会新增 (p∧q)→r 与 ¬(p→¬q)→r 的互推定理。数字 1 选中第一处匹配。末尾的 rewritten 是示例名，可换成任意未占用的宏名。',
    pitfall:'mifft 要用规则库里无前提的互推规则，从左式向右式替换。序号 1 选第一处，0 表示全部。在量词内替换时，要检查变量会不会被捕获。要在 ∃! 内替换，还须取得「唯一存在量词内的替换」。'
  },
  {
    id:'c', unlock:'mc', name:'常数定义公理模式',
    aliases:['mc','新常量','常数定义','命名见证','存在性','dc'],
    when:'要用一个常量（constant）代表满足描述 P 的对象，先得知道至少有一个这样的对象。读带前提的定义公理时，先找里面的存在量词。',
    example:'输入 mc emptybox x Vy:~(y@x)，生成 dcemptybox。先证明存在没有元素的集合，再用 mp 将这个存在性结论和 dcemptybox 的蕴含式合起来，便可推出 emptybox 没有元素。分离公理能给出这个见证。',
    pitfall:'描述中可以自由出现 x。若还留下其他自由变量，得到的对象就依赖那些参数，应考虑函数定义。要把任何符合描述的对象都认作这个常数，还须另证唯一性。'
  },
  {
    id:'f', unlock:'mf', name:'函数定义公理模式',
    aliases:['mf','函数定义','选择见证','全称存在','函数值','df'],
    when:'对象随输入而变。你想把“对每个 x 选一个满足 P(x,y) 的 y”写成一个可反复使用的函数（function）。',
    example:'输入 mf sameval x y y=x，生成 dfsameval。自定义常量、函数和谓词的名字里都不能有大写英文字母，所以这里写 sameval，不能写 sameVal。规则的前件是 ∀x:∃y:y=x。任取 x，用 x 自己作见证，剩下 x=x。证出前件，再用 mp 就可推出 ∀x:sameval(x)=x。',
    pitfall:'这个模式给出带存在性前件的公理。若某个输入没有解，就不能据此断言函数处处满足性质。若有多个解，不能断言每个解都等于 f(x)。描述里的独立参数都要列在输入中。'
  },
  {
    id:'prd', unlock:'mprd', name:'谓词定义公理模式',
    aliases:['mprd','谓词定义','性质简写','关系定义','dv'],
    when:'同一个条件写了许多遍，希望用一个带参数的短名字代表它，以后仍能按谓词定义（predicate definition）展开。',
    example:'输入 mprd apart x,y ~(x=y)，生成 dvapart。用它可在 apart(x,y) 与 ¬(x=y) 之间改写。已经见过的 Prime(n) 也把一串因子条件收在一个名字里。',
    pitfall:'新名字在定义式中不能引用自己。定义式的自由变量要列在参数中。一个谓词只表达条件，∃x apart(x,y) 的见证仍需另找。'
  }
];

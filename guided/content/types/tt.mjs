import {sectionForLine} from '../curriculum.mjs';
import { sections as foundations } from './tt-sections.mjs';
import { spaceSections } from './tt-spaces.mjs';
import { basics } from './tt-basics.mjs';
import { computation } from './tt-computation.mjs';
import { homotopy } from './tt-homotopy.mjs';
import { higher } from './tt-higher.mjs';
import { counting } from './tt-counting.mjs';
import { prompts } from './tt-prompts.mjs';
import { milestones } from './tt-milestones.mjs';
import { explorationFor } from '../explorations.mjs';

export const sections = [...foundations, ...spaceSections];
const cases = new Map();
const sectionsById = new Map(sections.map(section => [section.id, section]));
for (const collection of [basics, computation, homotopy, higher, counting]) {
    for (const table of Object.values(collection)) {
        for (const row of table.trim().split('\n')) {
            const [lines, title, reading, hint, detail] = row.split('|');
            if (!detail) throw new Error('类型教材缺少分步说明：' + row);
            for (const key of lines.split(',')) {
                const line = Number(key);
                if (cases.has(line)) throw new Error('类型教材重复题：' + line);
                const section = sectionForLine.get(line);
                const unit = sectionsById.get(section);
                if (!unit) throw new Error('类型教材缺少小节：' + section);
                const prompt=prompts.get(line);
                const question=prompt?.reading||reading;
                cases.set(line, { section, title, reading, ...prompt,
                    steps: [{title:question.endsWith('？')?question:'从哪里入手', hint, detail}],
                    critical: unit.gate === line, challenge: !!explorationFor({sourceLine:line}) });
            }
        }
    }
}

// A learner can open an individual milestone without opening the rest of a long proof.
function extend(line, ...steps) {
    const lesson = cases.get(line);
    lesson.steps.push(...steps.map(([title,hint,detail]) => ({title,hint,detail})));
}

extend(849,
    ['检查应用的括号','为什么写成 f x g x 时，工作台会在 g 处报错？','应用向左结合。f x 等的是一个 b，g 却是 a→b 的函数。给 g x 加上括号，才会把算出的 b 作为整体交给 f x。']);
extend(1038,
    ['零分支','先对第一个分支单独提交证据。','add 0 0 由右零计算为 0。当前目标等同于 0=0，rfl 可完成这一支。'],
    ['后继分支','归纳假设的端点和后继分支的端点相差几层 succ？','若已有 ap，写 ap succ ih 即可。也可以用 ind_eq 对 ih:eq (add 0 k) k 归纳，返回类型取 eq (succ (add 0 k)) (succ y)，其中 y 是可变终点。']);
extend(1067,
    ['求出新的一半','先给 Σ 的第一项，随后检查剩下的等式。','若旧证据解出 (y,p)，请选择 succ y。新目标会化为 succ(succ(double y))=succ(succ x)。'],
    ['把旧等式移到新目标','你需要重复作用哪个函数？','若已有 ap，先写 ap succ p，看看两个端点各多了几个 succ。再把得到的路径交给 ap succ，两端就各多了两个 succ。']);
extend(1103,
    ['用深度编码','子树函数的定义域是 True，哪个参数能取出唯一的子树？','叶节点给 0。单孩子分支把 true 交给孩子函数，取出那棵子树，再把它的递归结果加一。'],
    ['反向解码','让自然数归纳的返回类型恒为 NW。','零对应一片叶子。后继对应只有一棵子树的节点，子树函数恒取递归得到的那棵树。检查两种节点的深度各是多少。']);
extend(1254,
    ['从正一支开始','先写成 y=pos 0，它在数学上等于 +1。','两边分别化为 negZ x 与 negZ x。该分支可以直接用 rfl，检查构造子方向后再进入归纳。'],
    ['后继索引的重写','记 h:mulZ (negZ x) (pos k)=negZ (mulZ x (pos k))。','左侧多加的是 negZ x。用 h 改写旧积后，目标形如 addZ (negZ a) (negZ x)=negZ(addZ a x)。它就是加法取负引理的反方向。'],
    ['处理负数的一步','当 y=neg 0 时分别把乘负一展开。','此时左边与右边都化为对 x 取两次负。对于 neg(succ k)，旧积之外又加一个相反数，需单独使用双重取负引理。']);
extend(1282,
    ['只做编码','沿 base=base 的路径，有没有可传输的值？','在基点纤维中取 0Z，沿给定环 p 传输它。先验证 p=rfl 时编号为 0Z。'],
    ['只做解码','什么路径与一次正向或反向的移动对应？','在 Z 上递归，0Z 给 rfl，正索引每步复合 loop，负索引每步复合 inveq loop。若已有 loop_pow，可直接用它把整数变成环。'],
    ['分别验证两个复合','固定基点的环不能直接按首尾都固定的方式归纳。','先推广终点 x，证每条 p:base=x 解码编码后回到 p，再以路径归纳完成自反分支。反向的复合在基点按整数分类，处理跨零时的抵消。']);
extend(1303,
    ['制作两个方块','先改左边与先改右边分别经过哪个中间值？','先改左段经过 q*r，先改右段经过 p*s。两种次序都从 p*r 到 q*s。用 ap 写出各段再复合，便能比较由 m、n 得到的两条路径。'],
    ['比较后再专化','为什么不应过早把 m 和 n 都归约掉？','先在所有端点可变的一般引理里证明两个构造一致，再取 x=y=z 且四条边均为 rfl。观察化简后的两个构造，次序分别为 m*n 与 n*m。']);
extend(1410,
    ['区间路线的端点','设 H(i)=λx.hₓ(i)，检查两端具体算出什么。','H(0I) 将 x 送到 f x，H(1I) 将 x 送到 g x。选用能在端点计算的区间消去器，这里还不能借用待证的函数外延。'],
    ['用泛等推出弱函数外延','把“逐点可缩”改写为带可缩纤维的投影。','对每个 x 的可缩类型 B x，第一投影 Σx,B x→A 为等价。用泛等把这个等价与恒等等价联系起来，证明逐点可缩的依赖积可缩。这就是弱函数外延。再把它用于 Σy,f x=y。']);
extend(1438,
    ['检查边界','先只计算 code_nat 0 0 和 code_nat 0 1。','前者应为 True，后者为 False。工作区用 === 查看计算结果；返回值是一个类型，不能在这里填布尔值 0b 或 1b。'],
    ['检查双后继','两个参数都非零时，需要上一行的哪一列？','当第一个参数为 succ n，旧结果 R 的类型是 nat→U。在第二参数的 succ k 分支返回 R k。']);
extend(1554,
    ['选出被漏掉的序列','先固定列号 k，确定对角序列的第 k 位。','取清单中第 k 个函数 f k，在参数 k 上计算一个布尔值。交换 0b 和 1b 得到 d k，这就对所有 k 定义了 d。'],
    ['使用满射','把题设等价的正向函数记作 g，逆函数记作 e。取 j=g d，往返律给出 d=e j。','把这条路径取逆，对 e j=d 作用“在 j 处求值”的函数，得到 e j j=d j。代入定义后，两种布尔值都与自己的翻转不等。']);
extend(1582,
    ['三个位置上，究竟删哪一项？','设 σ(0)=2、σ(1)=0、σ(2)=1。若直接删去末位 2，剩下的输出是 2、0，其中 2 已经超出小集合。','记 j=1，在输出端交换 1 和 2，得到 1、0、2。此时 2 送到自己，删掉最后一项便剩下 1、0。要重建原排列，把 2 添回去，再交换输出的 1 和 2。'],
    ['限制后的函数为什么仍然是双射？','令 f 是已经固定末位 L 的排列。若某个旧输入 inl x 也被送到 L，就有 f(inl x)=f(L)。','给两边作用逆函数，就会得到不可能的 inl x=L。对逆函数也作一次这个检查，就能把 f 与它的逆同时限制到旧位置。两个往返等式来自大集合里已有的逆律。']);
extend(1597,
    ['检查递归分支','尾部最早元素已经保存在递归结果里。','若结果 some v，则 v 比当前新添的 x 更早放入，直接保留 some v。若结果 none，当前 x 是唯一且最早的元素。'],
    ['找出顺序错误','取两个互不相同的元素，才能区分首尾。','用 firstList nat (cons 7 (cons 2 nil)) === some 2 检查。若得到 some 7，检查是否无条件返回了最外层 x。']);

extend(990,
    ['处理已知 a 的分支','左标签携带的值能直接交给哪个目标？','取出 inl x 中的 x:a。在这个分支中不需要调用 Peirce 律的前提。'],
    ['处理否定 a 的分支','前提 h:(a→b)→a 还缺一个函数。','给 x:a 与 n:¬a，可算 n x:False。将它空消去到 b，得到函数 a→b，最后应用 h。']);
extend(1044,
    ['选归纳器的返回类型','自然数 n 在返回类型中出现了几次？','令 C(n)=(ftr n)→U，使旧结果 r 接受的恰好是较小一级函数。'],
    ['只看后继一行','新参数 x 的类型是 True→ftr n。','先为每个 a:True 计算 x a，结果可交给 r。写出 Πa:True,r (x a) 后检查 n=1 处是否恢复题面所给的类型。']);
extend(1075,
    ['由半数证明偶性','得到 y 和 p:double y=x 后先处理 y。','「任意数的双倍为偶数」给出了 Even (double y) 的证明。对 p 作路径归纳，让返回类型是终点处的偶数证据，便得到 Even x。'],
    ['找回原来的半数','试着先比较 (y,refl(double y)) 与把标准偶数证据拆开后得到的那一对。','对 y 归纳。后继步让配对函数把半数加一，也把等式的两端加二。有了自反情形，再对 p:double y=x 作路径归纳，就能处理任意 (y,p)。']);
extend(1106,
    ['列表到树','先列 nil 对应的标签，以及 cons x 携带的标签。','叶子选 inl true，没有子树位置。cons x 选 inr x，在 True 的唯一位置放入由表尾递归得到的子树。'],
    ['从树读回列表','对根标签分类，注意孩子按位置查询。','inr x 标签时用 true 取唯一孩子的归纳结果 ys，返回 cons x ys。比较两棵树时，对孩子函数用函数外延。']);
extend(1176,
    ['投影一条路径','若 p:(x1,y1)=(x2,y2)，先做哪条较小路径？','用 ap pr0 p 取第一分量，再用 ap pr1 p 取第二分量。组合前先分别检查两个端点。'],
    ['从两个分量路径合成','设 u:x1=x2，v:y1=y2。','先固定 y1 并沿 u 改第一分量，再固定 x2 并沿 v 改第二分量。复合这两条对的路径。']);
extend(1194,
    ['证明左右逆逐点相等','令 g 为左逆、h 为右逆。找一项可同时与 g y 和 h y 比较的表达式。','用右逆等式连接 y 与 f(h y)，再作用 g。然后使用 x=h y 处的左逆等式（按题中方向取逆）。'],
    ['给同一个逆附两条规律','选 g 作共同逆，左逆律已知。','由 g y=h y 经 ap f 得 f(g y)=f(h y)，再接上已有的右逆律。记得让最终方向符合 naiveqv 的定义。']);
extend(1203,
    ['比较第一分量','将第一对拆成 x,u，第二对拆成 y,v。','对 p:x=y 作路径归纳时，y 以及依赖 y 的 v 应一同保持可变；让返回类型对 v 和第二条证据作 Π 抽象。'],
    ['比较传输后的第二分量','在 p=rfl 分支检查传输的值。','trans B rfl u 与 u 定义相等，因此条件成为 u=v。对这条路径归纳后，两边的依赖对完全相同。']);
extend(1231,
    ['先验证代数恒等式','把 (x−1)² 展开并比较题目左、右两端。','利用 predZ x=x−1 与整数分配、结合律，证明 (x−2)x+1=(x−1)²。这里的 1 是 pos 0。'],
    ['从平方非负回到 leZ','先使用已经建立的 0≤(x−1)²。','将右端换成 (x−2)x+1，在两端同时移去 1，得到 −1≤(x−2)x。若尚未建立平移保持次序，展开 leZ，原来的差值在平移后仍可用。']);
extend(1271,
    ['选基点纤维','f base=Z 也需要一项证据 p。','将归纳器的点分支直接取 Z，p 就能用 refl Z。沿 p 对函数类型所做的传输随之化简。'],
    ['指定沿圈的作用','要得到路径 Z=Z，先构造一个等价。','以 succZ 作正向映射，取 predZ 作逆。用先后继、先前驱的两条抵消公式装配恢复证据，再应用 ua。']);
extend(1286,
    ['路径端的复合','把 x 和 p:base=x 一同抽象。','对 p 作路径归纳，自反情形中 transport 的结果为 0Z，而 loop_pow 0Z 为 refl base。'],
    ['纤维端的复合','目标对 x:S1 的每个纤维中的数据成立。','在基点对整数归纳，先证编码一次正走和一次逆走分别执行后继和前驱；推广到任意 x 时给出圆周归纳要求的相容性。']);
extend(1314,
    ['先改左段','当前 p*r 的右段保持不动。','定义 u↦u*r，对 m:p=q 作 ap，得到 p*r=q*r。'],
    ['再改右段','现在固定左段 q。','定义 v↦q*v，对 n:r=s 作 ap，得到 q*r=q*s。两式共用 q*r，可以直接复合。']);
extend(1346,
    ['定义点和生成路径的像','交换 Join 的位置会把粘合箭头指到哪里？','原左点 a 送去目标右点，原右点 b 送去目标左点。原来的 a→b 粘合送到目标 b→a 粘合的逆。'],
    ['验证交换两次','对点的计算通常能直接完成，路径分支还剩什么？','在每条粘合上两次取逆。使用逆的逆等于原路径，并按高阶归纳消去原理给出这一相容证据。']);
extend(1356,
    ['给候选标明维数','数一数题中等式端点里的 refl 个数。','surf 是 S² 的二维生成元。这里要给一条三维环，两个端点都是 refl (refl base2)。直接写 surf 就少了一层。'],
    ['投影会不会抹掉这个环？','设你手里已有总空间的一条三重环 r，并已排除 r 等于自反。要让它的第一投影作答，还差哪一步？','试着反过来设投影是自反。数对的路径能拆成底空间和纤维两部分。在圆周纤维里，用绕数比较环，可知两条环之间的等式至多有一个。攻略的投影引理用这个条件把 r 也还原为自反，和输入矛盾。这条引理仍需要一条实际的非自反三重环作输入。']);
extend(1359,
    ['先提交映射的类型','Σ 的第一分量只是一个空间间的函数。','有了 Hopf 纤维族以后，从其总空间到 S² 取第一投影。再与 S³ 到总空间的等价的正向函数复合。'],
    ['用球面上的三重环构造映射','假设 r 是 S² 上一条非自反的三重环。怎样让一个函数记住 r？','把 S³ 写成 S² 的悬挂，把两极都送到 base2。每条经线的像都是 base2 上的环，所有经线的像合起来给出一个以 S² 为下标的环族。让这个族在球面基点取自反，在生成面处记下 r。若整个映射等于常值映射，这个环族也会变成常值族，比较生成面就得到 r 等于自反。要用这份条件证明，还得交出 r 和它不等于自反的证据。']);
extend(1414,
    ['建立两端的映射','从 f=g 到逐点相等可以直接做路径归纳。','当函数路径为 refl f，返回逐点的 refl(f x)。反方向可沿用本条实验路线中从逐点路径构造函数路径的证明。两条路线都停用 fnext。'],
    ['确认提升为等价','仅有双向映射，并不会自动给出等价数据。','从函数路径出发，要证拆成逐点路径再拼回去，得到原来的函数路径。从逐点路径出发，也要证明拼接后用 happly 拆开能恢复原来的一族路径。实验中不能调用 fnext_happly 或 happly_fnext。可以固定 f，把 g 和相应的路径组成依赖对，研究这个总空间的可缩性。']);
extend(1446,
    ['分清要比较的两个复合','先令 p:x=y，目标是 decode(encode p)=p。','对 p 归纳到 refl x，再对 x 归纳检查自反编码的解码。'],
    ['回到编码端','反方向比较发生在 code_nat x y 中。','它在四格递归后是 True 或 False，每格都为纯命题。于是任何两项编码都有路径，无需再比较原路径的写法。']);
extend(1524,
    ['从函数取出数据','固定 f:S1→a，生成点与生成环分别映到哪里？','选 f base 为第一项，ap f loop 为第二项，先检查它的起终点都等于 f base。'],
    ['证明从数据重建的函数相等','选择的函数表达式应当计算出规定的点和路径。','用 rec_S1 x p 建立反方向。验证恢复原函数需要函数外延和圆周归纳，环分支用消去器在 loop 上的路径计算律。']);
extend(1536,
    ['先固定一个目标纤维','对 y:b 看所有 (x,p:f x=y)。','若 f 有逆，就能选择一个中心及到中心的路径。存在两份“可缩”证明时，中心之间用第一份收缩连接，第二分量再沿此路径比对。'],
    ['把逐个比较组装起来','固定 f 后可逐个比较每个 y，但最终目标仍是一整份结构。','用函数外延组合各 y 的路径，借“全部纤维可缩”与“两侧逆数据”的等价把结果搬回原来的积与 Σ 结构。']);
extend(1551,
    ['写出前两层','按 x+y 从小到大，一层内部按 x 增序。','前几对可取 (0,0)、(0,1)、(1,0)、(0,2)、(1,1)、(2,0)。观察到层尾 (k,0) 后怎样进入下一层。'],
    ['构造往返引理','不能仅凭每层有限就跳过解码证明。','定义怎样由当前数对走到下一对，证明每走一步编号都加一。反过来，还要证明除了起点，每对都有编号小一的前一对。分别对编号和编码值归纳，得到两个往返等式。']);
extend(1562,
    ['假设的枚举如何取值','Σ 的输入形如 (n,x)，其中 x:Aleph n。','设 F 将每个输入映成一条逐层序列。F(n,x)(n) 属于 Aleph(succ n)，所以它是一个可以在 x 处取值的布尔谓词。'],
    ['找出枚举遗漏的函数','定义 D 的第 n 项为一个函数。','令 D(n)(x) 翻转 F(n,x)(n)(x)。若 F(k,y)=D，在层 k、参数 y 处求值，就得到一个布尔值等于其翻转。']);

export function lessonFor(question) {
    const line = Number(question.sourceLine);
    const lesson = cases.get(line);
    if (!lesson) throw new Error('暂时无法载入这道题的类型提示。');
    return lesson;
}

for (const {line,title,hint,detail} of milestones) {
    extend(line,[title,hint,detail]);
}


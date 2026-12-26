// Each sourceLine identifies a charged tile in the final native map. lines are
// the exercises reached through it; near only attaches an optional purchase
// to a relevant page. Native prices and receipts come from economy-map.mjs.
// A hintCost prices a book-only proof hint in micrograms.
import {groups,grouped} from './conditions.mjs';
import {groupSpecs} from '../content/curriculum.mjs';

const section = id => groupSpecs[id].flatMap(group => group.lines);
const toll = (sourceLine, title, lines, grants, options = {}) =>
    ({sourceLine, title, lines, grants, ...options});
const help = (sourceLine, hintCost, title, hintFor, ...paragraphs) =>
    toll(sourceLine, title, [], [], {hintFor, hint:paragraphs.join('\n\n'), hintCost});

// The native K key lies beyond 243. Tiles 231 and 239 bypass 226 and 241.
// L can be reached via the 154 reward from 153, or via the conjunction chain.
const keyK=[229,237,242,243];
// 120 touches 153. The long approach from iff and the conjunction
// corridor are independent paths. A single exit is not the whole walk.
const approachesToL=[[120,153],[137,139,141,143,145,147,149,151,153],
    [120,177,179,181,183,185,187,189,191,193]];

// Each of these exercises unlocks its named rule, independently of the wallet.
// Other source-mapped proof rewards already live in proof-unlocks and
// type-proof-unlocks, including construction of the integer operations.
const proof = (line, tools) => ({lines:[line], tools});
export const proofRoutesFromMap = [
    {lines:keyK,tools:['delK']},
    proof(37, ['type']),
    proof(210, ['mct']),
    proof(219, ['mdt']),
    proof(418, ['I2']),
    proof(437, ['mcvt']),
    grouped('mvt',431,432,437),
    grouped('aPair',403,479), grouped('met',403,479),
    proof(555, ['d{|@}']),
    grouped('ttfnext',1124,1154,1161,1162,[1163,1422],
        ...[1178,1181,1184].map(n=>[1176,n]),
        ...[1163,1164,1165,1166,1167,1168,1169,1170,1171].map(n=>[1176,1173,n])),
    grouped('dQop1',2790,2791), proof(2794,['dQ<=']),
    proof(2796, ['dQ*']),
    grouped('dR',[2802,2804],2803,2806,2807,2808,2809,2810,2812,2813,2814),
    grouped('ifft-EU',403,470),
    grouped('natop',[733,757],761),
];

export const courseTolls = [
    toll(2792,'有理数加减',[],['dQop1'],{after:[2790],near:[2791,2794,2803]}),
    toll(2797,'有理数乘法',[],['dQ*'],{after:[573],afterAny:[575,2790],near:[2796,2804,2807]}),
    // 2808, 2810 and 2813 touch the same toll from inside the chain.
    // Without 2802 the entrance to that chain is 2804 → 2803 → 2806.
    toll(2811,'戴德金分割与实数',[],['dR'],{after:[2804,2803,2806],afterAny:[2802],near:[2802,2806,2816,2819,2849,2850]}),
    toll(43, '录制推理宏', section('logic-macro'), ['macro'],{bypass:49}),
    toll(74, '否定公理与逆否推理', section('logic-neg'), ['neg','delgate'],{bypass:80}),
    toll(198, '命题逻辑自动推理', [], ['delL','mcpt'], {
        after:[...keyK,287,288,289,290],keyLines:keyK,proofKey:'delK',approaches:approachesToL,approachKey:'delL',near:[243,290,153,193],
        description:'mcpt 检查一个命题公式在每种真值指派下是否都成立。例如，两个命题同时为真时，第一个一定为真。把 ($0&$1)>$0 录成规则，以后就能用任意两个命题代入 $0 和 $1。'
    }),
    toll(216, '演绎元定理', [], ['mdt'], {requires:'mct',near:[219,221]}),
    toll(297, '一阶逻辑的量词与公理', [...section('first-scope'),...section('first-sub'),...section('first-eq')], ['1st']),
    toll(303, '在推演中用斜体区分项与公式', [], ['italic-item'], {requires:'1st',near:[374,392]}),
    toll(308, '逆演绎与规则组合', [], ['midt','mcmt'], {requires:'iff',near:[117,208,210,219,301]}),
    toll(406, '集合论与自然数的起点', [443,707], ['aExt','peano'], {after:[402],afterAny:[403],near:[443,707]}),
    toll(424, '在共同条件下概括', [], ['mcvt'], {requires:'1st',near:[397,398,437]}),
    toll(427, '全称概括与量词交换', [], ['mvt'], {after:[431],instead:'mcvt',requires:'1st',near:[431,432,433,435]}),
    toll(468, '配对公理', [], ['aPair'], {after:[460],afterAny:[494],requires:'aExt',near:[479,504,505],
        description:'配对公理给出的集合至少含有 x、y，也可能含有别的元素。无序对 {x,y} 的成员恰好是 x 和 y。证明这样的集合存在且唯一，就能使用这个记号。通过「容纳两个对象的集合」后，也可以直接购买无序对记号。'
    }),
    toll(474, '在唯一存在量词内作互推替换', [], ['ifft-EU'], {after:[472],requires:'mifft',near:[470,472]}),
    toll(480, '特称元定理', [], ['met'], {after:[403],requires:'1st',near:[472,479,678]}),
    toll(489, '唯一存在量词', [491,494], ['dE!'], {near:[470]}),
    help(495, 200, '从空集存在走到空集唯一', [494], '给 dE! 的性质参数填 Vy:~y@x，另一个候选集合用新变量 b。展开后的存在部分正是已经证过的空集存在。唯一部分可另录为 Vx:Vb:(((Vy:~y@x)&(Vy:~y@b))>x=b)。为了推出 x=b，把外延公理的成员变量取作 t。从 t@x 和 Vy:~y@x 得矛盾，即可推出 t@b，另一向对称。先对 t 概括，再解除关于 x、b 的两个条件。'),
    toll(499, '在推演中折叠系统函数的显示', [], ['omit-fn'], {requires:'dE!',near:[470,497],description:'当自由变量限制挤满一行时，可以切换 #nf 等系统函数的显示方式。推导时仍会检查相同的条件。'}),
    help(506, 500, '从装得下两件东西到恰好装这两件', [505], '把配对公理给的容器记为 C。先单独证 (t=x ∨ t=y) → t∈C，在两个分支分别用 x∈C、y∈C 替换等号。筛出 B，使 t∈B ↔ (t∈C ∧ (t=x ∨ t=y))。用刚证的蕴含删去右边的 t∈C，就得到了题面的双条件。另取满足同一条件的 B′，反转 B′ 的双条件并与 B 的那条拼接，最后对 t 概括、使用外延公理。'),
    toll(516, 'ZFC 公理简写包', [], ['.zfc'], {after:[460],afterAny:[494],near:[504,505,515,530]}),
    toll(535, '集合在函数下的像', [], ['d{|@}'], {requires:'d()',legacyProofs:[578,579,581],near:[555,674,578,579,581],description:'写 {f(x)|x@A}，就是把 A 中每个 x 送到 f(x)，收集所有输出。替换公理给出这样的集合，外延公理保证它唯一。集合论里的 ℤ 正是把自然数对送到整数等价类所得的像。有了这个记号，从 X∈ℤ 就能取出一对代表 X 的自然数。要证明两个整数的和也属于 ℤ，则反过来给它找一对代表元。'}),
    toll(543, '用新常量表示满足条件的对象', [], ['mc'], {after:[542],near:[494,542,1711]}),
    toll(560, '为每组输入选一个满足条件的输出', [], ['mf'], {after:[559],near:[559,564,565]}),
    help(625, 3000, '怎样用后继相等比较两个集合', [616],
        '从 x∈x∪{x} 出发，用题设的等号换掉右边，得到 x∈y∪{y}。展开并集和单元素集就有 x∈y 或 x=y。后一支已经证完了。前一支要用正则公理排除。'),
    {...help(629, 3000, '正则公理怎样排除两个集合互为成员', [616],
        '交换 x 和 y 再用同一个选择式。若 x≠y，就同时有 x∈y 和 y∈x。将正则公理 aReg 用在 T={x,y} 上。T 非空，故存在 t∈T 与 T 不交。若 t=x，则 y 同时属于 t 和 T。若 t=y，则 x 同时属于 t 和 T。两种选择都冲突。'),bookReceipt:true},
    {...help(642, 5000, '在 ω 里构造归纳子集', [618],
        '把 #rp(#nf($0,x),$1,t) 暂读作 P[t]，也就是把性质里的变量 $1 换成 t。用分离公理在 ω 里挑出满足性质的数，记作 B。把 n∈B ↔ (n∈ω ∧ P[n]) 留在单独一行，下面要来回用它。',
        '把 n 换成空集，用已证的 {}∈ω 配上题设 P[{}]，从右向左得到 {}∈B。任取 n∈B，从左向右读出 n∈ω 和 P[n]。题设的归纳步给 P[n∪{n}]，ω 的封闭性给 n∪{n}∈ω。把这两件事配在一起，从右向左推出 n∪{n}∈B。'),bookReceipt:true},
    help(638, 4000, '怎样用最小性把结论推广到每个自然数', [618],
        '设 B 是从 ω 中筛出的满足 P 的元素组成的归纳集。由 ω 的最小性得 ω⊆B，而筛选已经给出 B⊆ω。任取 k∈ω，先由前一个包含关系把 k 送入 B，再从成员刻画右边取出 P[k]。概括 k 得到所需的全称量词。'),
    toll(758, '自然数加法与乘法定理包', [], ['kit+*'], {after:[722],afterAny:[757,763],near:[722,757,763]}),
    toll(766, '自动计算具体自然数的加法与乘法', [], ['natop'], {requires:'add-mul',after:[712],afterAny:[713,733,757],near:[712,713,757,761]}),
    toll(919, '指定依赖对的第一项、引入中间结论', [], ['ttacticEx','tthyp'], {after:[918],near:[918,929]}),
    toll(927, '选择和类型左支或右支的策略', [], ['ttacticLR'], {after:[925,926],near:[925,926,929]}),
    toll(970, '分类讨论时自动带上依赖假设', [], ['ttelimcond'], {after:[929],requires:'ttindeq',near:[964,965,968,977]}),
    toll(974, '用多参数函数拆分目标', [], ['ttapply2'], {after:[929],requires:'ttindeq',near:[849,964,965,977]}),
    help(1004, 100, '布尔归纳的两个函数分支', [1008], '写下归纳的返回族 C(b)=(not (eq b 0b))→eq b 1b。零分支收到 h:not(eq 0b 0b)，h (refl 0b) 落在 False，用 ind_False 消到 eq 0b 1b。另一支的输入类型是 not(eq 1b 0b)，忽略它，交出 refl 1b。于是两支都只需接收一个假设，ind_Bool 把它们拼成题目要求的函数。'),
    toll(1087, '用 W 树编码自然数', [1089,1092,1094,1097,1100,1103,1106], [],{after:[1082],
        description:'先用标签决定每个节点有几个分支，再用没有分支的树表示零，用只有一个分支的节点表示后继。'}),
    help(1125, 290, '路径归纳时，哪些端点要保留为变量', [1143,1154,1155], '消去公共前缀时，给 p:x=y 和 h:p*m=p*n，令 k 把 q 送到 (inveq p)*q，对 h 取 ap k。用结合律将每边改成 ((inveq p)*p)*…，逆律与单位律就能去掉前缀。若你正要证明环的逆律本身，先固定 x、让 y 与 p:x=y 同时变化，另写目标 refl x=p*(inveq p) 或 inveq(inveq p)=p。两者在 p=refl x 都只要自反。完成路径归纳后才取 x=y=base、p=loop。'),
    toll(1174, '函数外延公理', [], ['ttfnext'], {after:[1124,1154,1161,1162],requirements:groups([1163,1422]),requires:'tteqv',near:[1176,1187,1410,1414]}),
    help(1216, 250, '用前驱和后继写整数加法的两个方向', [1217], '先写候选函数 az := Lx:Z.ind_Z (Ly:Z.Z) x (ind_nat (Ln:nat.Z) (succZ x) (Ln:nat.succZ)) (ind_nat (Ln:nat.Z) (predZ x) (Ln:nat.predZ))。验算 az x (neg 0)=predZ x。第二参数从 −1 到 0 时，目标化成 x=succZ(predZ x)，所以要把 succ_predZ x 取逆。第一参数改变时保持 x 任意，对 y 归纳。题目要你交出函数 az，并对任意 x、y 证明这两条等式。'),
    help(1258, 500, '负一、零、正一处怎样接上环幂的两条递推式', [1257],
        '先在纸上填三个值。负一是 neg 0，填 inveq loop。零是 0Z，填 refl base。正一是 pos 0，填 loop。再往正方向走一步，就在已有的环前面接 loop；再往负方向走一步，就在前面接 inveq loop。先照这两条规则写出候选函数 f。',
        '试第一条后继律时，专门代 x=neg 0。左边 f(0Z) 是 refl base，右边是 loop*(inveq loop)。这里需要一条从自反环到这个复合的等式。试前驱律时，代 x=pos 0，右边的次序正好反过来。把这两条逆律分别存好，后面就不用临时猜哪一条要取逆。',
        '例如从负二回到负一时，后继律的右边是 loop*((inveq loop)*(inveq loop))。用结合律把头两个环放到一起，用逆律消掉它们，再用单位律，结果就是 f(neg 0)。把末尾那个 inveq loop 换成任意已经算出的负次幂，这段推导仍能用。正数一侧同样处理前驱律，最后给每个 x 配好两条等式。'),
    toll(1269, '圆周的整数覆盖', [1271], [], {bypass:1152,near:[1257,1271],description:'证明绕两圈不等于原地不动，或支付一次入口费用。让基点上方的纤维是 ℤ，走一圈让整数前进一步，这正是第一道覆盖构造题要实现的事情。'}),
    help(1275, 500, '让绕圆一圈把纤维中的整数加一', [1271],
        '想象站在基点时，手里还记着一个整数。顺着 loop 绕一圈，0 要变成 1，−1 要变成 0。先在整数上做出这个动作。写一个等价 e:Z~=Z，正向函数用 succZ，两个逆函数都用 predZ。检查等式的朝向。第一个空位要 x=predZ(succZ x)，所以填 Lx:Z.inveq (pred_succZ x)。另一边对 succ_predZ x 也要取逆。',
        '把 ua e 交给圆周递归器，取 f=rec_S1 Z (ua e)。这样 f base 算出来就是 Z，接下来要证明 f base = Z，所以 p 可以取 refl Z。把 p 代回原题，最外层沿自反路径的传输消去，纸上的剩余目标是 trans f loop = succZ。这一步可以先检查，免得把在纤维里移动整数和在类型之间移动函数混在一起。',
        '另证一条小引理。对端点可变的路 r:x=y，trans f r 就是等价 id2eqv (ap f r) 的正向函数。用路径归纳，r 变成自反路径时两边都把输入原样送回。再把 r 取成 loop。圆周的计算律把 ap f loop 换为 ua e。如果卡在这里，回看「圆周、基点与环」里的「在生成环计算圆周递归」，先用布尔类型走一遍这条计算律。最后对 id2eqv_ua e 的两边取第一分量，右边就是你选的 succZ。把这几条函数等式接起来，便交出了最后一项。'),
    help(1418, 1000, '从依赖的环计算回到普通映射', [1419], '记 F=rec_S1 Bool cl，c=transconst loop Bool。将 F 展开，依赖的环计算律给 apd F loop=c*cl。另固定任意 p:x=y，对 p 做路径归纳，证 apd F p=(transconst p (F x))*(ap F p)。现在取 x=y=base、p=loop，将两式接成 c*(ap F loop)=c*cl，再用路径的左消去。'),
    toll(1649, '整数后继 succZ', [], ['ttsuccZ'], {requires:'ttZ',near:[1654,1655,1118,1120,1658],legacyEntrances:[1653]}),
    toll(1653, '整数前驱 predZ', [], ['ttpredZ'], {requires:'ttsuccZ',near:[1654,1118,1120,1658]}),
    help(1656, 1000, '自然数嵌入整数以后怎样读回来', [1655], '在类型层先写 f := ind_nat (Ln:nat.Z) 0Z (Ln:nat.Lz:Z.pos n) 和 g := ind_Z (Lz:Z.nat) 0 succ (Ln:nat.0)，各占一行。正整数 pos n 被 g 送到 succ n，负分支可统一取 0。对 n 分类后 g(f n)=n 的两边直接算成同一项。题面还要求在每个 n 的积里放入 f 0=0Z 的自反证据。'),
    help(1660, 1000, '把整数取反的等式按符号展开', [1658], '先写 f := ind_Z (Lz:Z.Z) 0Z neg pos。把后继等式分成四行验算。x=neg 0 时得到 0Z=0Z，x=0Z 时得到 neg 0=neg 0，x=neg(succ n) 时两边都成为 pos n，x=pos n 时两边都成为 neg(succ n)。每支都可用自反收尾，再配上 f 0Z=0Z 的证据。'),
    help(1734, 1200, '如何从一个上界构造唯一的筛选集', [1732], '假设 Ex:Vz:(#nf($0,x)>z@x)，消掉这个存在量词时，把容器另取名 A，保留前提中 $0 与容器名无关的条件。令 T(z) 代表题面的 #nf($0,x)，分离后有 z∈B ↔ (z∈A ∧ T(z))。正向得到 T(z)。反向先用前提的全称实例 T(z)→z∈A，和 T(z) 一起填入合取。若 B′ 也满足同一刻画，将 B 的双条件与 B′ 的反向双条件拼起来，对 z 概括后用外延公理。最后才展开 dE!，将这部分和存在证据合起来。'),
];

// Optional purchases never replace the proof or count as a completed exercise.
// Keep them separate from the fees budgeted by the continuous, proof-first guide.
export const shortcutRoutes=[
    toll(272,'命题逻辑定理包',[],['.prop'],{guidePurchase:true,near:[208,219,129]}),
    toll(401,'一阶逻辑定理包',[],['.1st'],{after:[363],requirements:groups([385,402]),requires:'1st',near:[397,398],guidePurchase:true}),
    toll(411,'分离公理模式与子集记号',[],['aSep','d<'],{extraTolls:[415],requires:'aExt',near:[443]}),
    toll(465,'交集记号',[],['dI'],{requires:'aSep',near:[463]}),
    toll(495,'空集常量',[],['d{}'],{after:[494],requires:'dE!',near:[494],guidePurchase:true}),
    toll(506,'无序对记号',[],['d{..}'],{after:[504],near:[505]}),
    toll(536,'筛选集记号',[],['d{@|}'],{requires:'d()',near:[1732,549,618],guidePurchase:true}),
    toll(599,'整数加减法',[],['dZ+'],{after:[572,573,575,594,596,598],near:[576]}),
    toll(694,'互推替换元定理',[],['mifft'],{requires:'iff',near:[371,418,678,687,689]}),
    toll(740,'整除记号',[],['ddiv'],{after:[739],afterAny:[757],near:[753]}),
    toll(959,'相等类型的归纳原理',[],['ttindeq'],{after:[929,956],near:[941,961]}),
    toll(1037,'等式改写策略',[],['ttrw'],{after:[1030,1034,1035],near:[1038]}),
    toll(1125,'用已有引理化简等式',[],['ttacticeq'],{after:[1124],near:[1124,1143,1154]}),
    toll(1216,'整数加法 addZ',[],['ttaddZ'],{after:[1118],near:[1217]}),
    toll(1241,'整数乘法 mulZ',[],['ttmulZ'],{after:[1120,1240],near:[1242]}),
    toll(1258,'环幂 loop_pow',[],['ttloop^'],{after:[1121],afterAny:[1235],requires:'ttS1',near:[1257]}),
    toll(1275,'圆周覆盖族 code_S1',[],['ttcode_S1'],{after:[1152],insteadToll:1269,requires:'ttS1',near:[1271]}),
    toll(1418,'圆周递归的环计算律',[],['ttaploop'],{after:[1417],near:[1419]}),
    toll(1472,'圆周递归 rec_S1',[],['ttrecS1'],{after:[1423,1471],near:[1471,1417,1425],guidePurchase:true}),
    toll(1609,'从列表练习进入 W 类型',[],['ttW'],{after:[1042,1610],near:[1042,1075,1610]}),
    toll(1673,'从乘法练习进入 Aleph',[],['ttAleph'],{requires:'ttrw',requirements:groups(1030,1034,1035),after:[1672],afterAny:[1680],near:[1064,1077,1672]}),
    toll(1656,'自然数嵌入整数 nat2Z',[],['ttnat2Z'],{requires:'ttZ',near:[1655]}),
    toll(1660,'整数取反 negZ',[],['ttnegZ'],{requires:'ttZ',near:[1658]}),
    toll(1734,'有界筛取引理 .filter',[],['.filter'],{requires:'aSep',near:[1732]}),
];

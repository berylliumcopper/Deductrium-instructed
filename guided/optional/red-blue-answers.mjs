import {redBlueApplications} from './red-blue-applications.mjs';
import {redBlueProofs} from './red-blue-commands.mjs';

const base = ['type','ttsimplFn','ttBool','ttProd','ttpr','ttindBool','ttindFalse','ttSum','ttindSum','ttnotFn','ttW'];
const natural = [...base, 'ttNat','ttindnat'];
function solve(id, tools, text, parts) {
    const {uses,rows} = redBlueProofs[id];
    let start = 0;
    const blocks = parts.map(([,,count]) => {
        const block = rows.slice(start,start+count);
        start += count;
        return block;
    });
    if (start !== rows.length) throw Error('攻略分段不符 '+id);
    return {tools,uses,prior:[],text,blocks,application:redBlueApplications['opt.rb.'+id],steps:parts.map(([label,explanation]) => [label,explanation])};
}
export const redBlueAnswers = {
    'opt.rb.mirror': solve('mirror', base,
        '红方在左盘砍一条红边，右盘相同的边已经变蓝，蓝方可以照砍。若红方从右盘开始，蓝方就到左盘照砍。两刀以后局面又是 x′−x′，但 x′ 已经是 x 的一棵子树。于是对 x 做 W 归纳，每次只需安排这一轮的两刀。', [
            ['两种第一刀', 'reflect x 就是 hold x x。设 h 给出每棵子树与自身比较的胜法。红方先动右盘的原蓝边 j 时，echoBlue 在左盘走 j。走完两刀后，两侧按原色记都是 f (inl j)，用 h (inl j) 接下去。红方先动左盘的红边 i 时，echoRed 在右盘走 i，接上 h (inr i)。', 3],
            ['按走法表的顺序配对', 'hold 的第一项应对左盘红着，第二项应对右盘原蓝着。所以 echoAtRoot 先放 echoRed，再放 echoBlue。最后由 ind_W 沿走法树归纳。', 2],
        ]),
    'opt.rb.lower': solve('lower', natural,
        '对 n 归纳。n=0 时是 B+0 ≥ B，红方只能砍右边，蓝方就砍左边。归纳步把 Sₙ 记作 u，Tₙ 记作 v。已知 u+v ≥ B，要证 {0 | u}+{0,v | B} ≥ B。红方有三处可动，其中只有剪掉 S 的叶子才需要归纳假设。', [
            ['把选择分成三类', 'pairBelow 收三份应答。splitRedR 合并前两份，分别对付红方动 S 和动 T。第三份应对右侧的 B 被砍掉。otherLow 和 startLow 分别证明 0+B ≥ B 和 B+0 ≥ B，蓝方都要在红方取走右侧的 B 后，砍掉左边剩下的 B。', 4],
            ['从哪棵树上回一刀', '红方剪 S 的叶子留下 u，keepValue 在 T 选 1b 留下 v，恰好回到 u+v ≥ B。红方若砍 T 的中段或右侧的 B，蓝方就砍 S 的根。前者留下 0+B ≥ B，leaveUnit 用 otherLow。后者留下 0+{0,v | B} ≥ 0，leaveCap 用 capPositive。pairSteady 按上述顺序给出三份应答。', 4],
            ['让两个下标一起变化', 'moreBlue n 写出 n 处的比较。归纳起点是 startLow。将 starR n、capBlueR n 传给 pairSteady 后，剩下的参数恰好是 ind_nat 提供的归纳假设。', 2],
        ]),
    'opt.rb.upper': solve('upper', natural,
        '归纳起点 B ≥ B+0 已有 startHigh。归纳步仍记 u=Sₙ、v=Tₙ，已知 B ≥ u+v。这次两棵树 Sₙ₊₁ 和 Tₙ₊₁ 都在右边，红方能选它们换色前的蓝着。若红方动 T，蓝方总能在 S 上剪一片原来的红叶。余下要证的比较取决于 T 留下了什么。', [
            ['按 T 的去处分支', '若红方砍掉 S，restoreOne 砍 T 的原红边，用 otherHigh 给出 B ≥ 0+B。若红方动 T，takeBack 在 S 上剪叶留下 u。redChoice 按 T 的两个编号分类，0b 留下空局，1b 留下 v。forceBack 因此需要 B ≥ u+0 和 B ≥ u+v 两份证据。', 4],
            ['合成反向比较', 'balanceBack 把应对 S 和 T 的两份策略交给 pairAbove。lessBlue 记录 n 处的目标。winBack 的归纳步先用 upperBlue n 给出 B ≥ u+0，再用归纳假设给出 B ≥ u+v。', 3],
        ]),
    'opt.rb.reverse': solve('reverse', base,
        '在 (−y)−(−x) 中，左盘 y 换了一次色，右盘 x 换了两次色。把旧差局 x−y 的两盘换个位置，就是新差局。每一步仍由原来的颜色走。要把整份策略搬过去，得考虑走完后轮到谁。', [
            ['把两种转换放在一起', 'anti 的第一项转换 hold，第二项转换 lead。对手先走时，原来的 hold 会给出子局中的 lead。自己先走时，原来的 lead 则附有走完这一步的 hold。', 1],
            ['先接新左盘，再接新右盘', '红方动新左盘时，砍的是 y 中原来的蓝边 j。guardR 就向旧策略 p 的第二项查应答。红方动新右盘时，砍的是 x 中原来的红边 i，guardL 向第一项查。两次查到的都是蓝方先走的胜法，都用子局假设的 pr1 转换。antiGuard 按新的盘序配对。', 3],
            ['把首着送到另一盘', 'redAfter 把原左盘蓝着 i 交给新右盘的 pickRed，blueAfter 把原右盘红着 j 交给新左盘的 pickBlue。两处都用子局的 pr0 转换后手证据。antiAttack 用 eitherPlay 读取原首着及其证据。', 3],
            ['对两棵局面树归纳', 'antiPair 把应答和首着两种转换交给同一个归纳步。reverseBoth 调用 bothRoots，得到任意两盘上的转换。', 2],
        ]),
    'opt.rb.opposite': solve('opposite', base,
        '镜像题直接比较两盘相同的棋。这里的 x 和 −x 已经合成一棵树，我们要在这棵树内部找到另一盘上的应答。两个比较方向都要证明，才能说明无论谁先走，后走的人都有胜法。', [
            ['给每个子局保留两个方向', '把题面中用 X 连起来的两个比较记作 balanced x。第一项是 x+(−x) ≥ 0，第二项是 0 ≥ x+(−x)。balanceBelow x 让我们在每个子局上都能用这两项。', 2],
            ['在尚未动过的那一盘应答', '并和在左时，copyBlueR 回应原树的红着 i，在副本上走蓝着 i。copyBlueL 回应副本的红着 j，回到原树走蓝着 j。两次都取子局的第一项。并和在右时，可选颜色对调，copyRedR、copyRedL 用第二项接续。', 4],
            ['辨认第一刀落在哪里', 'faceRed 拆开原树红着与副本红着的和类型，后者的编号来自原树蓝着。faceBlue 拆开原树蓝着与副本蓝着，后者的编号来自原树红着。', 2],
            ['补齐空局上的应答', 'ignoreR 排除右边空局的走法，ignoreL 排除左边空局的走法。symTree 缩写当前节点和它的反色副本组成的并和。', 3],
            ['让双方都有后手策略', 'faceBoth 把 faceRed 与 ignoreR 放在第一项，把 ignoreL 与 faceBlue 放在第二项。cancelColour 用 byRoot 对 x 归纳。', 2],
        ]),
    'opt.rb.commute': solve('commute', base,
        '这一题里有两种左右之分。差局左边是 x+y，右边是 y+x。每一边又有第一盘和第二盘。先看对方动的是 x 还是 y，再决定应答的编号要加 inl 还是 inr。', [
            ['写出交换后的比较', 'turnedR 是要求的后手策略。outerR 允许把 x 换成它的任意子局，innerR 允许把 y 换成它的任意子局。', 3],
            ['按树的名字配对', 'sameRedL、sameRedR 回应左边 x、y 的红着，分别在右边选第二盘和第一盘。sameBlueL、sameBlueR 回应右边 x、y 的原蓝着，分别在左边选第一盘和第二盘。动到 x 就用 outerR，动到 y 就用 innerR。', 4],
            ['按并和的顺序装回应答表', 'leftSumR 拆开左边的红着，先 x 后 y。rightSumR 拆开右边的原蓝着，先 y 后 x。因此 followLeftR 依次接收 sameRedL、sameRedR，而 followRightR 要把 sameBlueR 放在 sameBlueL 前面。', 4],
            ['对两盘归纳', 'commuteStepR 合并两份应答表。commuteR 用 byBoth 对两盘分别归纳，给出所有 x、y 的比较。', 2],
        ]),
    'opt.rb.trans': solve('trans', base,
        '甲管 x−y，乙管 y−z。若红方在 x 走了一步，先问甲怎样应答。甲要是选 y 上原来的红边，就在纸上走掉它。乙正好将它看成红方的进攻，轮到乙应答。乙也可能选 y，让甲继续。每次交接都进入 y 的一棵子树，沿良基树不可能一直走下去。最终给桌面的应答一定落在 x 或 z。', [
            ['记下轮到哪一份策略', 'h 表示 hold，l 表示 lead。hhr 让甲、乙都等红方走，得到蓝方在 x−z 后走的胜法。lhr 让甲主动、乙等候，hlr 让乙主动、甲等候，二者都要交出蓝方在 x−z 先走的胜法。joinTurns 把三者排成 hhr 与一对 lhr、hlr。', 4],
            ['为三盘分别准备子局结论', 'joinL、joinM、joinR 固定其余两盘，分别让 x、y、z 走一步。每份子局假设都能取出上述三种转换。', 3],
            ['接住桌面上的第一刀', '红方在 x 砍红边时，passRed 查甲的第一项，得到甲主动、乙等候的情形，取子局的 lhr。若红方在 z 砍原蓝边，passBlue 查乙的第二项，取 hlr。passBoth 合并两类应答。', 3],
            ['甲主动走', 'fromBlue 直接交出 x 的蓝着，余下两份后手胜法由较小 x 上的 hhr 合并。crossRed 把 y 的原红着送给乙的第一项，在较小 y 上调用 hlr。leadLeft 用 offerAt 分清这两种首着。', 3],
            ['乙主动走', 'fromRed 把 z 的原红着交到桌面上，在较小 z 上用 hhr。crossBlue 把 y 的蓝着送给甲的第二项，转到较小 y 上的 lhr。leadRight 按乙的首着分支。', 3],
            ['取出传递律', 'joinStep 依次交出 passBoth、leadLeft、leadRight。allTurns 用 byThreeR 完成归纳，holdTrans 取出 hhr 这一项。', 3],
        ]),
    'opt.rb.add': solve('add', base,
        '红方动了 z，就在另一份 z 上照走，这一轮没有碰到原先的 x−y。红方若动 x 或 y，原策略给出的是余局里蓝方先走的胜法。要把那份胜法也搬到添盘后的棋上，就要同时归纳后走和先走这两种转换。', [
            ['同时处理先手和后手', 'afterPlus 把任意比较 p 用在 x+z、y+z 上。holdLater 和 leadLater 分别取后手和先手。withBoth 把添加两份 z 的两个函数放成一对。', 4],
            ['区分哪一盘变小', 'actL、actR 对应 x、y 的子局，copyZ 对应 z 的子局。三份假设都把后手转换放在第一项，先手转换放在第二项。', 3],
            ['对手动了新添的棋', 'repeatRed 回应左边 z 的红着 j，在右边选 inr j。repeatBlue 回应右边 z 的原蓝着 j，在左边选 inr j。两份 z 一起变小，再用 copyZ 的第一项沿用原来的后手证据 p。', 2],
            ['对手也可能动原来的棋', 'waitL 拆开左边 x、z 的红着，waitR 拆开右边 y、z 的原蓝着。watchL、watchR 遇到旧盘时查 p，取 actL 或 actR 的第二项转换答复。新盘的分支沿用刚才的两种回应。waitBoth 把两张表配在一起。', 5],
            ['蓝方主动走时沿用原首着', 'tryBlue 在左边选 x 的蓝着，tryRed 在右边选 y 的原红着，都是第一盘，用 inl 标记。走完一步，再用相应子局假设的第一项添上两份 z。firstBoth 按旧策略选中的一盘分支。', 3],
            ['给出加法下的比较', 'sameStep 合并 waitBoth 与 firstBoth，sameBoth 用 byThreeR 归纳。keepOrder 取出从 x ≥ y 推到 x+z ≥ y+z 的函数。', 3],
        ]),
    'opt.rb.cancel': solve('cancel', base,
        '把多出来的两份 z 画在纸上，按给定策略替蓝方走。若它要动 z，就在纸上替红方也走一步，选另一份 z 的同一编号。策略既然承诺能应对红方任意一步，就必须对这一步给出下一手。每重复一次，z 都变成真子局。等策略选中 x 或 y，就在桌面上走出这一步。', [
            ['把两种消去操作一起归纳', '借用「两边各添一盘相同的棋」攻略开头的 holdLater、leadLater，分别表示添盘后蓝方后走、先走的胜法。withoutBoth 的两项分别把它们转成 hold 和 lead。undoFirst、undoSecond、undoThird 分别允许 x、y、z 走到任一子局。holdPlus 是三个节点上的添盘后手策略。', 5],
            ['把桌面上的攻击交给旧策略', 'noPlusL 对 x 的红着 i 查询 pr0 p (inl i)，noPlusR 对 y 的原蓝着 j 查询 pr1 p (inl j)。两份答复都是添盘后的先手策略，用对应子局假设的第二项消去 z。noPlusBoth 将它们装成应答表。', 3],
            ['旧策略选了 x 或 y', 'blueOption、redOption 分别记下从左、右选一步以后还要给出的后手证据。eraseL 与 eraseR 取出 inl 分支中的原编号，在桌面上走同一步，用 x 或 y 的子局假设的第一项消去余局里的 z。', 4],
            ['从应答表取出指定分量', '蓝方若在左边的 z 走了一步，右边的根仍是 addNode y z，但左边的新局面未必能直接展开。hold 要看清两边的根才能归约成一对函数。这时用 respondRight 打开左边，取 pr1 查右边的应答。反过来，respondLeft 打开右边，取 pr0。respondLeftAt 与 respondRightAt 写出这两次查询的类型。', 4],
            ['旧策略选了 z', 'eraseBlue 处理左边 z 的蓝着 k，用 respondRight 在右盘查询 inr k。eraseRed 处理右边 z 的原红着 k，用 respondLeft 在左盘查询 inr k。接着都取 undoThird 的第二项，在较小的 z 上消去两份副本。', 2],
            ['把四种首着归到两盘', 'stripL 在 x 和左边的 z 之间分支，stripR 在 y 和右边的 z 之间分支。stripBoth 再用 offerAt 拆开给定的首着，无论它来自哪里，都交出 x−y 中蓝方的先手胜法。', 3],
            ['完成消去', 'removeStep 把 noPlusBoth 和 stripBoth 配对。removeBoth 对三盘作归纳，cancelOrder 取出消去两份 z 后的后手胜法。', 3],
        ]),
    'opt.rb.rotate': solve('rotate', base,
        '红方在 (x+y)+z 选 inl (inr i) 就是在 y 上走。蓝方到 (x+z)+y 中照走时，应选 inr i。照抄 inl (inr i) 会选到 z，那里甚至未必有编号 i。先按树名找出同一刀，再按并和的括号组织应答。', [
            ['保留三棵树各自的子局假设', 'rotateR 写出两种摆法之间的比较。rotL、rotM、rotR 分别表示 x、y、z 换成子局后仍能作同样的比较。下文即使移动了 y 的位置，也始终用 rotM 处理 y。', 4],
            ['写清每一步之后要交什么', 'redWhere 接收左边的红着，要求在左边走完后的差局中交出先手胜法。blueWhere 接收右边的原蓝着，要求在右边走完后的差局中交出先手胜法。', 2],
            ['对手从左边动手', 'rrAtx、rrAty、rrAtz 在右边选原红着。对应 x、y、z 的编号依次为 inl (inl i)、inr i、inl (inr i)。两刀落在同名的树上，用这棵树的红着子局假设接续。', 3],
            ['对手从右边动手', 'bbAtx、bbAty、bbAtz 回到左边选蓝着。此时 x、y、z 的编号依次为 inl (inl i)、inl (inr i)、inr i。归纳假设也改用该树的蓝着分支。', 3],
            ['按两层括号合并应答', 'rrAtxy 合并左边内层 x、y 的两份应答，bbAtxz 合并右边内层 x、z 的两份应答。rrAll 与 bbAll 再各接入外层的那一盘，得到两张完整应答表。', 4],
            ['完成三盘比较', 'rotateStep 把左盘红着与右盘原蓝着的应答配成一对。rotate 用 byThreeR 完成三盘归纳。', 2],
        ]),
    'opt.rb.twins': solve('twins', natural,
        '记 u=Sₙ。左边两棵都是 Sₙ₊₁，各自被剪一片叶子就变成 u。右边原本是 u，换色后红方只能砍它的根。按红方第一刀落在哪一侧分类。', [
            ['应对左边剪叶', '若第一棵被剪，蓝方砍第二棵的根，剩下 u+0 ≥ u，用 unitRU u。若第二棵被剪，就砍第一棵的根，用 unitLU u。redOnLeft、redOnRight 中的 x 是 u 的节点，draw x 才是 u。splitRedR 按红方选中的树调用相应的答法。', 3],
            ['应对右边取根', '右边已空，蓝方砍掉左边的第一棵。红方只能剪第二棵的叶子，留下 0+u 对空局，蓝方先走。把此时所需的先手胜法记作 h。keepOne 用 h 守住 0+Sₙ₊₁ 对空局，loseBase 在这份策略前加上蓝方砍第一棵的那一刀。twinsWin 把左右两种应答配成一对。', 3],
            ['任意一层都有蓝根', '还欠 0+u 对空局的先手胜法 h。n=0 时，highAtZero 取 u=B，已有 oneAbove。n>0 时，highAtNext 取 u=draw (starN v)，蓝方照样一刀砍空。highStar 写下目标，aboveStar 用 ind_nat 分出这两种情况，无需调用上一层的胜法。', 4],
        ]),
    'opt.rb.decrease': solve('decrease', natural,
        '红方砍右盘的根，蓝方也砍左盘的根，两盘都空。红方剪左盘的叶子，蓝方就在右盘剪一片叶子，两棵树的下标一起减一，正好用归纳假设。', [
            ['先看没有红叶的 B', '要证 B ≥ S₁。左盘没有红着，firstDown 第一项用 noRedWait。若红方砍右盘的根，oneToZero 砍掉 B，再用镜像题的 mirror blank 守住空局。', 2],
            ['两种攻击分别处理', '设 u=Sₙ，p 是 Sₙ ≥ Sₙ₊₁ 的证明。要证 Sₙ₊₁ ≥ Sₙ₊₂。cutRoot 处理右盘被砍空的情况。左盘被剪成 u 时，cutTop 用 playRedR 在右盘剪一片换色前的红叶，余局就由 p 负责。oneDown 按左、右顺序配对。', 3],
            ['按叶数归纳', 'descendingR n 写下第 n 层目标。starFalls 从 firstDown 开始，每一步用 oneDown (starR n) 把第 n 层的证明变成第 n+1 层的证明。', 2],
        ]),
    'opt.rb.half': solve('half', natural,
        '以 S₂ ≥ S₃+S₃ 为例。红方剪左边，蓝方剪右边的第二棵，剩下 S₁ ≥ S₃+S₂。归纳假设给的是 S₁ ≥ S₂+S₂。还差一片叶子，恰好用上一题的 S₂ ≥ S₃ 补上。', [
            ['右盘失去一棵树', '若红方砍掉右盘的第一棵，蓝方就在第二棵上剪掉一片原本的红叶。blueOnLeft 留下 u ≥ 0+u，用 unitLD u。另一种走法交给 blueOnRight，用 unitRD u。blueOnTwins 按树分支，twinR 表示右盘的两棵树。起点左边是 B，没有红着，firstLow 只需处理这两种情形。', 5],
            ['把差一片的问题单列出来', '令 u=Sₙ、v=Sₙ₊₁、w=Sₙ₊₂。已有 u ≥ v+v 和 v ≥ w，想得到 u ≥ w+v。把这条推论记作 roomRule，其中 w 写作 draw (starN v)。先设 k 是它的证明，看看它能否补上归纳步。', 1],
            ['左盘失去一片叶子', '在 v ≥ w+w 中，红方把 v 剪成 u，replyToRed 就把第二棵 w 剪成 v，留下刚证的 u ≥ w+v。nextLow 合并左右两盘的应答。', 2],
            ['归纳并证明刚才的推论', 'lowStar n 写出第 n 层的目标。withRoom 对 n 归纳，starFalls (succ n) 给出 v ≥ w。最后一行把 roomRule 的证明交给 withRoom。先用 keepOrder 给 v ≥ w 两边都添 v，得到 v+v ≥ w+v。再用 holdTrans 把它接在 u ≥ v+v 之后。', 3],
        ]),
    'opt.rb.associate': solve('associate', base,
        '从 (x+y)+z 出发，依次得到 (y+x)+z、(y+z)+x、x+(y+z)。每一步都要保留两个方向，才能将最后的结论写成 ≈。', [
            ['准备双向操作', '下面常用的 bothR a g x y 就是 (g x y) X (g y x)，也就是 x ≈ y。thenK 把 x ≈ y 和 y ≈ z 连成 x ≈ z。反向要先走 z ≥ y，再走 y ≥ x。alsoK 给两个方向都添同一盘。若 c 是交换规则，acrossK 取 c x y 和 c y x 就得到双向比较。', 3],
            ['把 x 从括号里挪出去', 'firstK 先证 x+y ≈ y+x，再给两边都添 z。rotateK 用 r y x z 和 r y z x 得到 (y+x)+z ≈ (y+z)+x。circleK 把两步接起来。', 3],
            ['整盘交换', 'lawK 把 (y+z)+x 换成 x+(y+z)。一般命题到这里就证明完了。下方演示再把红蓝树上的四条规则代入。', 1],
        ]),
    'opt.rb.shift': solve('shift', base,
        '先证 (x+z)+(−z) ≈ x。正向移项要用这对比较的第二项，反向移回来要用第一项。', [
            ['把抵消的一对放在一起', '第一行给要反复用的中间结论取名，写成 oweK a g s f x z。leftK 用交换和 x+0 ≈ x 得到 0+x ≈ x。removeK 给 z+(−z) ≈ 0 两边同添 x，noneK 再接上 0+x ≈ x。结合律攻略中的 circleK 先交换括号里的两项，再换座。refundAll 用它把 (x+z)+(−z) 调整成 (z+(−z))+x，接上 noneK。', 5],
            ['移出与移回', 'bringK 从 x+z ≥ y 得到 (x+z)+(−z) ≥ y+(−z)，在左端接上 x ≥ (x+z)+(−z)。giveK 从 (x+z)+(−z) ≥ x ≥ y+(−z) 出发，两边消去共同的 −z，便得到 x+z ≥ y。', 2],
            ['交出双向函数', 'shiftK 把 bringK 和 giveK 配成一对。shiftAll 把 refundAll 给出的证明交给 shiftK。这里不需要假设 −(−z) 与 z 相同。', 2],
        ]),
    'opt.rb.gain': solve('gain', natural,
        '令 x=Tₙ、y=Sₙ₊₁、z=Sₙ、q=Tₙ₊₁。目标是 x+y ≈ q。右边 q 加上 y 恰好凑成 B。左边也加 y，就能把两份 y 换回一份 z，和 x 一起也凑成 B。', [
            ['把共同的终点用起来', 'bothR a g x y 表示 (g x y) X (g y x)，也就是 x ≈ y。eraseK 对每个方向分别用消去律。viaK 接收两份终点相同的比较。若已知 U ≈ B 和 V ≈ B，就调换第二份证据的两个分量，得到 B ≈ V，再用 thenK 推出 U ≈ V。', 2],
            ['把两边各凑成 B', '借用结合律攻略里的 circleK，先交换括号里的两项，再换座。doubleK 用它把 (x+y)+y 换成 (y+y)+x，再用 y+y ≈ z 和 alsoK 得到 z+x。wholeK 接上 z+x ≈ B，otherK 把 q+y 换成 y+q，接上 y+q ≈ B。', 3],
            ['消去共同的 y', 'sumStepK 通过 B 得到 (x+y)+y ≈ q+y，再用 eraseK 消去 y。riseAll 把 x、y、z、q 依次换回 v n、u (succ n)、u n、v (succ n)。传给 sumStepK 的最后三个参数依次是 h n、p n 和 p (succ n)，分别证明对半关系和下标为 n、n+1 的两份互补关系。', 2],
        ]),
    'opt.rb.preserve': solve('preserve', base,
        '蓝方先走可以照旧选一刀。蓝方后走却要多答一种走法，因为红方现在有权砍右盘的底边。还有一个麻烦，红方每走一步，余局就轮到蓝方先走。只会转换后手胜法，此时就没法调用归纳假设。因此把两种胜法一起归纳。下面给走法编号都按换色前的颜色来读。', [
            ['让归纳假设同时管先手和后手', 'carry 的第一项把后手胜法送到接根后的差局，第二项处理先手胜法。lhs 允许左盘走到任意子局，rhs 允许右盘走到任意子局。每次只有走过的那一盘变小。', 3],
            ['补上对手新添的那一刀', 'oldRed 向原策略的第一项索取左盘红着的答复，oldBlue 向第二项索取右盘蓝着的答复。两份答复都是子局的先手胜法，所以取归纳假设的 pr1。branch 拆开右盘的蓝着编号。若是新根，取 blueRoot 的先手分量，若是树冠，交给 oldBlue。defend 把左右两份应答装成一对。', 4],
            ['让蓝方走原先选好的那一步', 'betL 给左盘蓝着加上 inr，betR 沿用右盘红着的编号。两者都用 pr0 把走完后的后手证据送到新局面。leftPlay 和 rightPlay 用 applyAt 拆出首着及其证据，attack 再按首着来自哪一盘分支。', 5],
            ['归纳两盘，取出后手结论', 'carryBoth 合并 defend 和 attack。overAll 把右盘留作任意参数。overStep 用 byRoot 对右盘归纳，左盘子树的假设 h i 可以代入当前右盘 draw y。carryAll 完成左盘的 W 归纳，withTrunk 取第一项。', 5],
        ]),
    'opt.rb.reflect': solve('reflect', base,
        '若红方在原局的树冠上走一步，可以查带根时的应答表。难处在于表里给的是蓝方在带根局面上的先手胜法。假如这份胜法的第一刀就砍新根，回到原局根本没有这一步。先排除这种可能。', [
            ['排除砍掉自己底边的首着', 'noLead 拆开两盘空局中的先手策略。无论选左还是选右，首着的编号都属于 False。fatal 假设能守住 blank−↑y，向右盘应答表 pr1 p 送入 inl true，得到两盘空局中的先手胜法。用 noLead 得到矛盾，再用 ind_False 消去这个分支。', 2],
            ['只问原来就有的走法', 'recover 同时恢复后手和先手策略，backL、rbBackR 分别给出两边子树上的假设。undoRed 用原编号 i 查询左盘，undoBlue 用 inr j 查询右盘。两处都用子树假设的第二项，把应答变回原局里的先手胜法。undoWait 配成后手策略。', 6],
            ['从首着编号中去掉新根', 'oldPath 和 oldPathR 写下走完首着后还欠的后手证据。undoL、rbUndoR 用子树假设的第一项恢复它，再交回原来的首着。oldOnly 拆开左盘蓝着的编号。inl t 是砍新根，由 fatal 排除。inr i 是树冠里的旧着法，把 i 交给 undoL。', 5],
            ['恢复完整的先手策略', 'recoverL、recoverR 分别用 applyAt 读取首着和余局证据。undoAttack 看原策略选的是哪一盘，调用对应的函数。', 3],
            ['对任意两棵树消去蓝根', 'backBoth 同时交出两种转换。backAll 保留任意右盘，backStep 先处理右盘的子树，returnAll 再对左盘归纳。noTrunk 取出后手方向，即题目所需的函数。', 5],
        ]),
    'opt.rb.table': solve('table', [...base, 'ttindTrue'],
        '手里有一份蓝方的后手胜法，要从中读出九格表的结论。表里写 True 的格子只须交出 true。写 False 的格子要说明这份胜法根本不可能存在。只有左右同为红或同为蓝，才需要把树冠的比较交给题设的函数 h，得到 a。', [
            ['红根怎能胜过蓝根', 'readAt 把第 i 行第 j 列要给出的函数写下来。先看红行蓝列。若 p 证明红根 ≥ 蓝根，把它和 u 给出的蓝根 ≥ 空局交给传递律 t，就有红根 ≥ 空局。readCross 把这个结论交给 d 得出矛盾。', 2],
            ['按红、停、蓝的次序填每行', '每次 chooseSide 都按红、停、蓝的次序接收三格。readRed 先填红对红，用 r 去根，再交给 h。另两格还要等反驳红 ≥ 空、红 ≥ 蓝的函数。readStop 先填两个 True，余下的一格要反驳空 ≥ 蓝。readBlue 的前两格也填 True，最后一格用 b 去根再交给 h。', 3],
            ['把三行交给左边的标记', 'readRows 按左边的标记选一行。eraseRoots f 是去掉共同树根的规则。readTable 中的 r、b 分别去红根和蓝根。给红行补入 d x 和 readCross 的反驳，给停行补入 e y。蓝行已经填满，三行一起交给 readRows。', 3],
        ]),
    'opt.rb.tableBack': solve('tableBack', [...base, 'ttindTrue'],
        '从九格表构造蓝方的后手胜法。左右同色时，先把 a 的证据交给 h，得到两棵树冠的胜法，再接根。遇到 True，只知道这一格成立，得自己找出胜法。遇到 False 则用空类型消去。', [
            ['红行只有一格能走通', 'playAt 写出每格的目标。红对红时，playRed 把 h 给出的树冠胜法交给 r，接上两条红根。红对停、红对蓝两格的输入都是 False，分别用 ind_False 给出所需的函数。', 2],
            ['空局和蓝根怎样应对', 'playStop 用 d 应付停对红。停对停时两边都是空局，直接取镜像策略 mirror blank。停对蓝仍由 False 消去。playBlue 依次用蓝根 ≥ 红根的胜法 v、蓝根 ≥ 空局的胜法 u，以及把蓝根接回去的规则 b。', 2],
            ['补上蓝对红的一格', 'playRows 接收三行，addRoots f 记录接根规则。在 playTable 中，u x 证明蓝根 ≥ 空局，d y 证明空局 ≥ 红根。把这两份胜法交给传递律 t，就能把 playBlue 所缺的 v 补齐。', 3],
        ]),
    'opt.rb.chain': solve('chain', [...natural, 'ttindTrue'],
        '从蓝方的后手胜法读出字典序。最多能读 n+1 格时，暂时拿掉最靠近地面的标记。把两条尾链当作树冠，把它们的字典序比较当作命题 a。所需的函数从尾链的胜法得到 a，正好是读 n 格时的归纳假设。', [
            ['两串标记要能换成尾串', '第一行把题首括号里的读表规则简记为 readCell，方便在后面两行重复使用。readOrder n 只固定上界 n，仍要求对任意 p、q 都能从胜法得到字典序比较。这样才能把去掉第 0 格的两串代进去。', 2],
            ['把第一格接回去', 'readNext 把两条尾链交给题设的 u。下划线处的命题是 lexR n (tailStalkR p) (tailStalkR q)，可从 h 对两条尾串的应用推断出来。再交出 p 0、q 0 选定一格，就能从整条链的胜法读出比较。', 1],
            ['从零格开始归纳', '读零格时，lexR 的结果是 True。无论给出哪份空局胜法，返回 true 即可。readChain 用 ind_nat 合并这个起点和 readNext。', 1],
        ]),
    'opt.rb.chainBack': solve('chainBack', [...natural, 'ttindTrue'],
        '从字典序比较构造蓝方的后手胜法。读到两条同色的边，才用得上余下标记的比较。题目给出的规则已经处理了这一格的各种情形，只等你交给它一个函数，把两条尾串的比较变成两条尾链的胜法。', [
            ['固定上界，保留两串标记', '把题首括号里构造胜法的规则简记为 playCell。playOrder n 要求对任意 p、q，从 lexR n p q 构造左链与右链比较时蓝方的后手胜法。接下来把这两串换成去掉第一格后的两串。', 2],
            ['把尾链的胜法用于整条链', 'playNext 中的 h 接收两条尾串后，得到从尾串比较到尾链胜法的函数。把它交给 u，下划线处就能推断出尾串的字典序比较。用 p 0、q 0 选出一格，得到从这一格的比较到整条链胜法的函数。', 1],
            ['零格时两边都是空局', '读零格时输入为 True，目标是 hold blank blank。playChain 取镜像策略 mirror blank，再用 playNext 完成归纳。', 1],
        ]),
};

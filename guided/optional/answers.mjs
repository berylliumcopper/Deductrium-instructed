import {commands} from './answers-commands.mjs';
import {redBlueAnswers} from './red-blue-answers.mjs';
import {typeDependencies} from '../solutions/continuous-type.mjs';

// A proof may borrow only the notation or an induction principle from another
// solution. Show the definitions it actually uses, in notebook order. This
// affects the walkthrough and its replay only, never access or type checking.
export function borrowedNotes(answer){
    if(!answer.uses?.length)return [];
    const needed=new Set();
    const visit=row=>typeDependencies(row).forEach(name=>needed.add(name));
    answer.blocks.flat().forEach(visit);
    const notes=[];
    for(const id of [...answer.uses].reverse()){
        const rows=[];
        for(const row of answers[id].blocks.flat().reverse()){
            if(!needed.has(row.split(' := ')[0]))continue;
            rows.unshift(row);
            visit(row);
        }
        if(rows.length)notes.unshift({id,rows});
    }
    return notes;
}

function proof(id, text, steps, extra = {}) {
    return {...commands[id], text, steps, ...extra};
}

export const answers = {
    ...redBlueAnswers,
    'opt.pell': proof('opt.pell',
        '把 (3,2)、(17,12) 插进题面的三个数对，得到 (1,1)、(3,2)、(7,5)、(17,12)、(41,29)。每次从 (a,b) 出发，令 c=a+b，d=c+b，走到 (d,c)。例如从 (7,5) 出发，先算出 c=12、d=17，得到 (17,12)。现在 17² 比 2·12² 多 1。再走一步，41² 又比 2·29² 少 1。下面要证明每走一步，多出的 1 都会换到等式另一边，连走两步便回到题目要求的方向。\n全题可在第 7、11 表后停下来核对笔记。前七表只管方程。接着证明两坐标都能再长一步。最后六表才把解和下界一起放进归纳。估计下界时会用到「自然数次序的自反性」「把两段差合起来」「两侧同加一个数」中的结论。第一表的任务是把固定字母的加数换位公式推广到可以代入任意自然数的情形。',
        [
            ['交换末两个加数', '用「两侧同加一个数」里证明的 (a+c)+z=(a+z)+c。把 a、c、z 都是自然数这三条前提改写成蕴涵，再用三个新变量依次换名，就能把任意自然数的乘积代入这条等式。'],
            ['先算外侧的乘积', '记 c=a+b，d=c+b。展开 d·b，再把 a·b 与 a² 合并，得到 d·b+a²=a·c+2b²。'],
            ['再算含 c 的两项', 'd+a=c+c。把 d·c+a·c 提出公因子 c，就得到 2c²。'],
            ['合成总和恒等式', '在 d²+a² 中将 d² 展为 d·c+d·b。先用 rimP，再用 barP，得到 d²+a²=2c²+2b²。'],
            ['从总和里移出 1', '若 x+u=y+v 且 u+1=v，则 x+u=(y+1)+u。用加法消去律得 x=y+1。'],
            ['第一步，从 a²+1=2b² 到 d²=2c²+1', '给 a²+1=2b²，在 balanceP 中取 u=a²，v=2b²。shiftP 得 d²=2c²+1。'],
            ['第二步，从 a²=2b²+1 到 d²+1=2c²', '若 2b²+1=a²，先把 balanceP 左右互换，再用 shiftP 得 2c²=d²+1。把两个引理依次代入，方程的方向就恢复了。'],
            ['加上自然数，保留下界', '先用 b 作差证明 a≤a+b。再用「把两段差合起来」中的传递性，从 j≤a 和 a≤a+b 得到 j≤a+b。'],
            ['让下界引理能代入长式子', '把 j、a、b 全称化，借三个新名字避开原有字母，再代入 $r、$s、$t。后面可以把 c、d 等和式当作整体使用。'],
            ['把两个下界相加', '用「两侧同加一个数」分别给 S(x)≤a 两端加 S(x)，给 S(x)≤b 两端加 a。交换第二条的两对加数，得到 S(x)+S(x)≤a+S(x)≤a+b。用次序的传递性把这两段接起来。'],
            ['让界严格增大', '从自反性和 keepAllP 得到 S(S(x))≤S(S(x))+x。右端等于 S(x)+S(x)，因为两者都等于 S(S(x)+x)。接上上一表，得 S(S(x))≤a+b。'],
            ['两次变换，交出新解', '先后用 growP、shrinkP，注意两次接合的等式方向。由 boundP 得 c≥S(S(x))，用三次 keepAllP 延续到 d、y=d+c、u=y+c。先包装内层的 u，再包装 y。'],
            ['拆开归纳假设', '给定旧解 a、b，把自然数条件、方程、两条界分别取出。highP 给出下一层的整份存在命题。'],
            ['关掉旧解的第一项', '令旧解中的 u 改名为 a。上一表的结论已不含 a，因此可消去这个存在量词。'],
            ['关掉旧解的第二项', '同样将 y 改名为 b。现在归纳步只要求 x 为自然数和旧界下有解。'],
            ['从 (1,1) 出发', '用 .1*1 化掉一个 1·1。由 d1 和自然数次序的自反性得到 S(0)≤1。见证相同，所以显式写出两次存在引入要替换的位置。'],
            ['把界推广到所有自然数', '用 apn5，归纳性质是“存在满足方程且两坐标都超过 i 的解”。先给起点，再给上面已经去掉 a、b 的归纳步。'],
        ], {
            alternative: {
                title:'已取得自然数多项式化简时，合并第 2 至 4 表',
                text:'保留第 1 表。在自然数化简中输入下面的等式。若工具给出的名字不是 PolyN，把替代表中 vv 后的 PolyN 换成实际名字。先借 #a、#b 换名，再代入可替换项，交出两个自然数条件。录完 balanceP，从第 5 表继续。两个做法只选其一。',
                equation:'(((a+b)+b)*((a+b)+b))+(a*a)=(((a+b)*(a+b))+((a+b)*(a+b)))+((b*b)+(b*b))',
                replace:[2,4],
                block:['hyp $a@N','hyp $b@N','d vvPolyN #a #b','d vv<a4 2 #a','d vv<a4 3 #b','d <a4 4 $a','d <a4 5 $b','d mp 6 0','d mp 7 1','m balanceP'],
            },
        }),
    'opt.gap': proof('opt.gap',
        '从「逐个扩充非零公倍数」的归纳中取一个能被 1 到 x 中每个非零自然数整除的非零自然数 w。比如取 w=12，就有 14=2·7、15=3·5、16=4·4。每项都用偏移量本身作因子。\n「逐个扩充非零公倍数」最后的结论只说 w 非零且是公倍数。现在要交出 w 作为 m，还要证明 w@N。若当时没有留下中间宏，请先看下方的前题笔记。也可以用自己证明的加强版，只要在 x@N 的条件下能取出同时具备这三条性质的 w。',
        [
            ['商再走一步', '若 t·z=w，则 t·S(z)=w+t。把 S(z) 的自然数条件和这个等式合起来送入存在量词。'],
            ['从整除证据取出 z', '展开 t 整除 w 的定义，把给出商的存在命题交给 gapQuot。'],
            ['因子不等于整项', '若 w+t=t=0+t，消去 t 得 w=0，矛盾。将不等式翻成素数定义使用的方向。'],
            ['对照素数定义', '取因子 t，收齐 t 为自然数、异于 1、异于 w+t 和存在相应商的证据，反驳 Prime(w+t)。'],
            ['代入任意偏移量', '把公倍数保证中的 z 换为 t，用题面中对 t 的条件得到 t 整除 w。'],
            ['固定 w，推广 t', '现在关于 w 的假设不含 t，可以把 t 全称化。把 w 作为整段共用的 m。'],
            ['从非零公倍数的归纳证明取出 w', '用「逐个扩充非零公倍数」中保留了自然数条件的结论，把公倍数改名为 w。上一表已经给出所求的整段合数，结论里不再出现 w，因此可以消去这个存在量词。'],
            ['推广长度', '以自然数条件为前件，对 x 全称化。'],
        ]),
    'opt.game.clash': proof('opt.game.clash',
        '把先手甲手里的策略记作 p，后手乙的记作 q。甲在 treeB a f 选了 i，就轮到乙在 f i 先走。此时乙有 q i，甲有 prd1 p，双方仍然各有一份必胜策略。矛盾从原局面传到了真子树 f i，可以用 W 归纳。',
        [['在同一子局比较两份策略', 'clashAt x 是要证明的命题。clashStep 中，令 i = pr0 p。归纳假设 h i 的第一个参数要先手胜法，第二个要后手胜法，所以写 h i (q i) (prd1 p)。若 a 为空，连 p 的第一分量都取不到，归纳步也不需要单列终局。']]),
    'opt.game.mirror': proof('opt.game.mirror',
        '对方选一盘走 i，你就在另一盘走同一个 i。第二步一定合法，因为另一盘还在原来的起点。两步后，两边都是 f i，轮到对方先走。此时可用子树 f i 上的归纳假设。只要看见对方选的 i 就能回答，走法有无穷多种也没关系。',
        [['把两种开局分开', 'mirrorStep 用 ind_Sum 看对手的走法是 inl i 还是 inr i。若先动左盘，写 rightB (f i) a f i (h i)，第一个 f i 是这次应答时保持不动的左盘。若先动右盘，换成 leftB。h i 在两种情形中都给出两盘同在 f i 时的后手胜法。']]),
    'opt.game.book': proof('opt.game.book',
        '取 x = treeB a f。x 的每扇门都用一个页码编号，打开第 i 扇就走到 f i。对方翻到第 i 页，你先在 x 中走 i，两盘就都在 f i，轮到对方先走。这个 x 在看到页码前已经选好。第一手和后续策略都可以随页码变化。',
        [['先造棋，再应对页码', 'beatB 用 leftB 把走法 i 和「摆两盘完全相同的棋」里的 mirrorB (f i) 合成先手胜法。bookB 再把 treeB a f 和函数 beatB a f 配成一对。若 a 为空，就没有页码需要作答。这里用小类型 a 当根标签，不能直接拿更高一层的 Board 给所有棋局编号。']]),
    'opt.game.piles': proof('opt.game.piles',
        '先从左堆取走 k+1 颗，两边都剩 n 颗，轮到对手先走。「摆两盘完全相同的棋」给出的 mirrorB 已能保证这时后手赢。现在还要给出这一步的编号。\n例如左堆有 3 颗，想留下 2 颗，就走新添的 inr true。左堆增到 4 颗后，原来这手仍然留下 2 颗，但编号改为 inl (inr true)。每多一颗石子，给原编号再加一层 inl。',
        [['保留编号与胜法', 'canHit x d 由左堆的走法编号和走完后的后手策略组成。k=0 时 matchB 选 inr true，配上 mirrorB。k 增加时，keepB 只改编号，走完后的局面没变，原策略可以照用。gapWin 完成归纳，chooseB 用 takeL 把结果装成先手策略。']]),
    'opt.game.ticket': proof('opt.game.ticket',
        '券还在时，把 0 和 1 配成一对、2 和 3 配成一对，依此类推。对手用券，你就把长堆削到与短堆一样多。对手先削平两堆，你就取券。两种情况下都给对方留下相等的两堆和一张已用掉的券。\n还有一种可能，对手把一堆削到了更早的一对里。例如在 4、5 两堆中，把 5 颗取到剩 1 颗。你就把 4 颗取到 0 颗。下一轮对手面对 0、1 两堆，券仍在。若只留下 0 颗，则把另一堆取到 1 颗，左右就反过来了。\n所以要记住每个较小数的伙伴，还要为两种左右次序都准备好后手策略。归纳时把这些数据放在 2n 颗石子的全部走法上，下一轮一次添两种新走法。',
        [
            ['把券放入右盘', '先把 firstB (sumB x y) 和 lastB (sumB x y) 简写成 pairWin x y 和 pairLose x y。后一个名字里的 Lose 指先手输。withCoin 和 paid 表示券还在和券已取走。shotL、shotR 只动石堆，走右堆时须给内层走法加 inl。'],
            ['券已用完，空堆还在', '取券后右盘变成 X ⊕ E，E 是空堆。它和 X 的走法标签不同。即使已经证明了两盘相同的棋有后手胜法，拿来直接用也会卡在编号上。mirror0 把右盘的回复也加上 inl，E 的分支用空类型消去。两堆刚变成一样时 useCoin 拿走券。wait3 把取券、取左堆、取右堆三种应答组成后手策略。'],
            ['给每种剩余数保存伙伴', 'paired x 要为每种走法 i 找到另一种走法 j，使它们留下的两堆在有券时后手能赢，左右互换也能赢。who 取出 j，forward 和 backward 分别取出两种策略。extend 在已有的函数上补一个新编号的取值。'],
            ['两堆有 2n 和 2n+1 颗时怎样应答', 'forwardPair 处理短堆在左的情形，backwardPair 处理短堆在右。若长堆被削到与短堆相等，就用 useCoin。若对手把任一堆取到少于 2n 颗，就用 who 找旧伙伴。若他拿走券，就用 buyPair 或 buyPairR 削平。'],
            ['添上两个新终点，再归纳', '从 2n 颗增至 2n+2 颗后，kept 给旧编号和伙伴各加两层 inl。两个新终点 2n、2n+1 的编号分别是 inl (inr true)、inr true。evenLink、oddLink 用上一段的策略把它们配好。links 从 0 颗开始，每次用 newLinks 增加两种走法。twins 最后用 forwardPair 得到所求结论。'],
        ]),
    'opt.game.solve': proof('opt.game.solve',
        '假设每扇门后谁能赢都已算好。如果有一扇门通往后手能赢的子局，我就选这扇门，让对方在里面先走。如果所有门后都是先手能赢，我就等对方选门，把门后那份先手策略用在自己身上。\n证明分两层。先对门数归纳，说明怎样从各个子局的判定推出根的判定。再对整棵树作 W 归纳，门后所需的判定就来自各子树的归纳假设。',
        [
            ['无门的房间', 'judge a 要把各扇门后的判定合成整个房间的判定。give 和 wait 分别选择先手和后手一支。old 和 extra 分开旧门与新门。没有门时，scanNone 给出后手胜法，用空类型消去定义应答函数。'],
            ['多开一扇门', '旧门已有胜着就保留原着法，否则看新门。newWon 直接取新增的门，allFail 把新子局的先手策略添进应答表。scanFin 沿 Fin n 的定义递归。'],
            ['对子树递归', 'solveStep 接收全部子树的判定结果。交给 scanFin n，就能对根作出选择。'],
        ], {
            demo:{
                title:'读出程序选了哪扇门',
                text:'tip 表示终点，stick 在入口前添一步，fork 给出两扇门。入口的左门通往 amber，之后只要再走一步，先手走左门会输。右门通往 olive，之后恰好再走两步，先手走右门会赢。\nhintB 用 Fin 3 的前两个值记所选的门，第三个值 passB 表示后手有胜法。mazeMove 核对先手确实选了右门。readTwo 换了一个入口，两扇门后都只剩一步，核对返回的是 passB。',
                tools:['ttEq','ttsimplEq','ttrfl'],
                lines:[
                    'tip := sup Fin 0 (ind_False (Li:False.MiniB))',
                    'stick := Lu:MiniB.sup Fin 1 (Li:Fin 1.u)',
                    'fork := Lu:MiniB.Lv:MiniB.sup Fin 2 (ind_Sum (Li:Fin 2.MiniB) (Li:Fin 1.u) (Lt:True.v))',
                    'ticket := @inl _ _ (Fin 2) True',
                    'passB := @inr _ _ (Fin 2) True true',
                    'rightDoor := ticket (inr true)',
                    'gateB := Lu:MiniB.Lv:MiniB.view (fork u v)',
                    'hintB := Lu:MiniB.Lv:MiniB.ind_Sum (Lz:verdict (gateB u v).Fin 3) (Lp:firstB (gateB u v).ticket (pr0 p)) (Lq:lastB (gateB u v).passB) (solve (fork u v))',
                    'amber := fork tip tip',
                    'olive := fork (stick tip) (stick tip)',
                    'mazeMove := rfl : (hintB amber olive=rightDoor)',
                    'readTwo := rfl : (hintB (stick tip) (stick tip)=passB)',
                ],
            },
        }),
    'opt.game.limit': proof('opt.game.limit',
        '要反驳这样的恢复程序，沿用「能否统一消去双重否定」的结论，不能对所有小类型 a 统一地从 ¬¬a 取出 a 的元素。现在就给任意的 a 造一盘棋，让恢复程序不得不作出这样的选择。\n在 lock a 中，先手只有一扇门 true，走完来到 panel a。这里每个 i : a 都是一扇通向终局的门。先手若能必胜，就得保证每个 i 都能让自己在终局先走取胜，因而能推出 ¬a。反过来，后手若有策略，就得在 panel a 选出一个 i : a。',
        [['把后手的选择读成见证', '给定 k : ¬¬a。若 p 是先手胜法，对 i : a，prd1 p i 是终局的先手胜法，它选的门号 pr0 (prd1 p i) 类型为 False。这就给出了 ¬a，交给 k 得矛盾。locked 由此排除先手胜法。假想程序给出后手策略 q，takeKey 再从 q true 取出门号。这样 overreach 就能对所有 a 消去双重否定，与 guideNoDNE 矛盾。']]),
    'opt.game.sym': proof('opt.game.sym',
        '把两盘对调后，对手在新左盘走 j，正是原右盘的 inr j。原来的后手策略能回答这一手，但给出的是原次序下的子局先手策略。要把它用在新次序里，还得会交换先手策略。反过来，先手策略又带着后续的后手策略。所以把两种交换一起归纳。',
        [['两盘各归纳一次', '沿用两盘合玩时的简写 pairWin 和 pairLose。若 x、y 是两份 GameD 记录，再用 wd x y 和 ld x y 分别简写 pairWin (asD x) (asD y) 和 pairLose (asD x) (asD y)。symD 把后手和先手的交换分别放在第一、第二分量。sWait 从子局的第二分量取先手的交换。sPick 拆开原先手选的走法，sTakeL 和 sTakeR 把它换到另一侧，再用第一分量交换余下的后手策略。sStep 对第二盘归纳，symBoth 对第一盘归纳。最后取第一分量。']]),
    'opt.game.relay': proof('opt.game.relay',
        '把 Y 记在纸上。对方在 X 走了一步，甲若想走 Y，就把这一步交给乙，当作乙的对手在 Y 走了。乙若选 Z，桌上的应答就有了。乙若也选 Y，就把这步交给甲。每次交接都走到 Y 的真子树，交接不可能无限继续。\n要保留三种情形。开局时甲、乙都在等对方走。甲要作答时，甲手里有一份先手胜法，乙仍在等。乙要作答时则反过来。无论哪盘棋走到子局，这三种情形都可能用到。',
        [
            ['写一次三盘归纳', '令 p 是三盘棋上的任意小类型族。xT、yT、zT 分别允许缩小第一、第二、第三盘。runT 把前两盘的归纳假设代入当前局面。runU、runV、triD 再从内到外分别对第三、第二、第一盘做 W 归纳。结合律与消去律也能用这套写法。'],
            ['先回应桌上的落子', 'llD 把甲乙的两份后手胜法合成桌上的后手胜法。对方若走 X，轮到甲应答，乙仍在等。llLeft 取子局的 wlD，把甲的先手胜法和乙的后手胜法合成桌上的先手胜法。对方若走 Z，轮到乙应答，llRight 就改用 lwD。'],
            ['轮到一人主动出手', 'strikeA 拆开甲的先手胜法。若甲走 X，保留这一步，后续用 X 子树上的 llD。若甲走 Y，甲留下的是后手胜法，乙收到这步后给出先手胜法，正好能用 Y 子树上的 lwD。strikeB 处理乙先走的情形。'],
            ['取出传递性', '用 triD 同时交出三份函数。取第一投影就是要求的后手接力。'],
        ]),
    'opt.game.assoc': proof('opt.game.assoc',
        '对手只动了一盘，你就在另一桌的同一盘走同一步。只需改走法的左右标签。X 在左桌要选两次左，到右桌只选一次左。Y 从先左后右变成先右后左。Z 从选一次右变成选两次右。\n两步之后，仍是两桌各有一份相同的 X、Y、Z，只是其中一盘已经换成了它的子局。所以可以对这三盘棋作归纳。',
        [
            ['给走法配对', '用「不在桌上的那盘棋」开头的三盘归纳 triD。只需这段归纳，不用传递性结论。duelD 接收同一手棋在两桌的编号和走完两步后的后手策略。它同时给出先动左桌、先动右桌两种应答。meetA、meetB、meetC 分别写出 X、Y、Z 的编号对应关系。'],
            ['看清对手先动哪一桌', 'fromL 和 fromR 分别用 ind_Sum 拆开左桌、右桌的走法编号。groupL 和 groupR 继续拆内层标签，headL 和 tailR 处理成组的两盘。用 allL 和 allR 拼出两桌的完整应答，再交给 triD。'],
        ]),
    'opt.game.cancel': proof('opt.game.cancel',
        '原来有 X ⊕ Z ≈ Y ⊕ Z。再给两边各添一盘 Z，这样每边各有两份 Z，可以彼此抵消。用 E 表示空局，左边就有 (X ⊕ Z) ⊕ Z ≈ X ⊕ (Z ⊕ Z) ≈ X ⊕ E ≈ X。右边同理。\n这条思路还缺两个保证。第一，怎样证明添上空局不影响胜负、两盘相同的棋合起来与空局等价？第二，已知两盘等价，为什么给两边各添一盘相同的棋后仍等价？前两段分别构造所需的策略，后两段把它们与前题的结论连起来。',
        [
            ['拿走空盘，抵消一对相同的棋', 'unitGame 证明 X⊕E≈X。toZero 将一盘棋的后手或先手策略带到旁边多放 E 的局面，空盘的走法用空类型消去。twiceGame 把 mirrorB 用在这里，得到 X⊕X≈E。'],
            ['给等价的两盘各添 Z', 'extGame 从 X≈Y 造 X⊕Z≈Z⊕Y。两个 Z 对着放，copyL 和 copyR 负责照走。对手若走 X 或 Y，就沿原策略回应。和对称时一样，先后手策略一起归纳。'],
            ['把添上的 Z 移到同一侧', '在 extGame 中取 Y=X，用 mirrorB 给出 X≈X，就得到 swapG，即 X⊕Z≈Z⊕X。把这次交换接在 X⊕Z≈Z⊕Y 后面，得到 sameG，允许在两边同时右添 Z。把交换接在前面，得到 bothG，允许在两边同时左添 Z。'],
            ['添回一盘，再折回原局面', 'dnG 先用结合律改括号，upG 给 Z⊕Z≈E 左添 X，再用 X⊕E≈X。把题设右添 Z 后，两边都能这样化简。左边的化简方向要反过来，才能从 X 出发，经两边各带两份 Z 的局面到达 Y。cancelG 最后代入各条证明。'],
        ]),
    'opt.probe': proof('opt.probe',
        '题面那台探测器在全灭时只查 2 号和 5 号。只亮 9 号也走同一路线，因为第一问的回答仍是 0b。一般地，只要亮灯的位置越过了全灭时问过的每个编号，第一次回答就相同，下一次询问的位置也相同，直到输出。用 W 归纳从子树的界算出整棵树的界，就可以省去记录查询路径这一步。',
        [
            ['先排除过远的灯', 'offD 说只亮 n 号之后的一盏灯时，n 号仍是 0b。把一个探测器的输出函数记作 r。missAt r j 表示它分不出“只亮 j 号”和“全灭”。safeAt r i 要对每个 k 给出 missAt r (add k i)，safeD r 再把 i 和这份保证放在一起。若已经到了叶子，输出固定，界可取 0。'],
            ['让同一盏灯满足两个界', '设本次查 n 号灯，子树界为 i，新界取 (n+1)+i。先看编号 (k+(n+1))+i。jumpD 用 add_exc 和 add_ass 把它改写成 (i+k)+(n+1)，所以能用 offD 证明本次读数是 0b。子树沿用偏移 k+(n+1) 即可。最后 joinD 把灯号换回题面要求的 k+((n+1)+i)。'],
            ['只取全灭的分支', 'passD 调 h 0b 取得子树的界和证明。combineD 合并叶子和查询节点，再由 boundD 完成 W 归纳。'],
        ], {
            demo:{
                title:'让探测器重复查同一盏灯',
                text:'这台机器先查 2 号灯。若亮，就返回 9 号灯的读数。若灭，就查 0 号灯，再根据读数查 2 号或 1 号灯。全灭时走 2、0、2 这条路，程序给的界是 3+1+3=7。这个界只须保证安全，不必是最小值。最后三行分别核对算出的界、只亮 7 号灯时的输出和全部点亮时的输出。',
                tools:[],
                lines:[
                    'leafOutD := Lb:Bool.sup fanD (inl b) (ind_False (Lu:False.probeD))',
                    'peekD := Ln:nat.sup fanD (inr n) leafOutD',
                    'chooseD := Ln:nat.Lx:probeD.Ly:probeD.sup fanD (inr n) (ind_Bool (Lb:Bool.probeD) x y)',
                    'testD := chooseD 2 (chooseD 0 (peekD 2) (peekD 1)) (peekD 9)',
                    'indexD := rfl : (pr0 (boundD testD)=7)',
                    'lampD := rfl : (runD testD (pulseD 7)=0b)',
                    'allD := rfl : (runD testD (Li:nat.1b)=1b)',
                ],
            },
        }),
    'opt.poly.give': proof('opt.poly.give',
        '令 p 为一个纯命题。True+p 至少有左边那个点。若 p 成立，它就与 Bool 等价。让 f 在这个类型上作用一次，观察它是否把左边的点送到了右边，就能决定 p。最后取 p=[[a]]。',
        [
            ['沿等价比较同一个 f', '设 e 是 a 到 b 的等价，记 g=pr0 e。想把 f 在 a 上的行为带到 b，就要证明先应用 f 再用 g 与先用 g 再应用 f 得到同一个值，即 g(f a x)=f b (g x)。polyPath 先处理由类型相等得到的等价。对路径归纳后，两边都化成 f a x。再用 ua 和 id2eqv_ua 得到处理任意等价的 polyNat。'],
            ['用一个新分支表示未知命题', '给定 u:p，用 tagMap 把 0b 送到左边，1b 送到右边的 u。tagRead 只看标签。右支的任意证据都等于 u，所以 tagOut 的右支能闭合。'],
            ['观察输出落在哪一边', '若落在右边，直接取出 p。若在左边，假设有 u:p，就能沿 tagEq 比较两次作用，再用 tagRead 得 f Bool 0b=0b，矛盾。用依赖对消去拆开输入，再把判定用于截断命题。'],
        ]),
    'opt.poly.get': proof('opt.poly.get',
        '给定 x:a，把不同于 x 的 y 和一份 x≠y 的证明配成一对。把所有这样的对组成的类型记作 A。若直接问“有没有这样的 y”，肯定回答只给一个截断，仍然取不到 y。改问 A 是否可缩，也就是能否指定其中一对作为中心，证明每一对都等于它。肯定时用这个中心来选 y，否定时返回 x。这样既能在所有类型上定义函数，也能在 Bool 的指定点改变取值。',
        [
            ['证明 0b 恰有一个替代者', '笔记里用 others a x 表示候选对的类型 A。oneOther 把 1b 和 0b≠1b 的证明配成中心。对任意 w:others Bool 0b，mustOne 排除第一分量为 0b 的可能，得到路径 p:1b=pr0 w。沿 p 把 0b≠1b 的证明传输到 0b≠pr0 w。因为否定是纯命题，sameOther 可以证明它和 prd1 w 相等。于是 oneProof 给出 oneOther=w，oneUnique 给出可缩性。'],
            ['在允许的目标上消去截断', '「可缩性证据唯一」说明，同一类型 a 的任意两份可缩性证据都相等，也就是说 isContr a 是纯命题。takeCentre 因此能从 [[isContr a]] 得到 isContr a。pickFn 在肯定分支取中心的第一分量 y，在否定分支返回 x。对 0b 而言，noTest 把截断 [oneUnique] 交给否定分支就会得到矛盾。肯定分支的中心给出 0b≠y，要证的却是 y≠0b。因此 goodPick 先用 inveq 反转假设的路径 y=0b，再交给中心的第二分量。'],
        ]),
    'opt.circle': proof('opt.circle',
        '在圆周基点放两种颜色，规定沿 loop 走一圈就交换两种颜色。这样得到一个二重覆盖（double cover）C。它没有截面（section），也就是说，无法在每个位置选一种颜色，让这些选择沿路径彼此相容。换成新族 x↦C(D(x))，走一圈就相当于在原族里沿同一条闭路 w 走两次。从 0b 出发就会回到 0b，这让我们能为新族构造截面。若 D 有右逆，就能把这份截面带回原族，得到矛盾。\n若从本题开始，先补齐下方「前题笔记」中的定义和证明。点名称可查看它们在攻略中第一次出现的位置。',
        [
            ['原来的颜色族没有截面', '把两种颜色记作 0b、1b。交换两种颜色再换回来，就得到原来的颜色，所以翻转给出 Bool 的一个自等价。用 ua 把这个等价变成从 Bool 到 Bool 的路径，交给 rec_S1 定义类型族 coverR。按 ua 的计算规则，沿 loop 传输就是翻转。若有截面 s，apd s loop 却要求 s(base) 翻转后仍等于自身。0b 和 1b 都不满足这个条件。'],
            ['沿同一条闭路走两次，0b 回到哪里？', '把自等价 e 的函数 pr0 e 记作 g。squareR g 算的是 g(g(0b))。casesR 按第一次得到的颜色 b 分类，保留等式 p 说明 g(0b)=b。若 b 是 0b，再走一次仍是 0b，直接用 p。若 b 是 1b，假设还有 q 证明 1b=g(1b)，那么 p*q 就会把 g(0b) 和 g(1b) 连起来。等价把不同的点送到不同的值，keepApart 排除了这种可能。于是 awayFromOne 给出 g(1b)=0b。\nbackR 把 b 取成 g(0b)，此时 p 取 rfl 即可。沿 w 传输后再沿逆路径传输，会回到原来的值。因此沿 w 传输也给出一个自等价，undoR 就把上面的结论用在这个等价上。'],
            ['新族有截面', '在新族的基点选 0b。要用圆周归纳把这次选择延伸到整圈，还得证明沿 loop 传输后能回到 0b。pullR 把这次传输换成沿 D 的像路径在原族中传输。由 ap_loop，像路径是 w*w。沿拼接路径传输等于依次沿两段传输，这里就是沿 w 走两次。接上 undoR 就得到所需的等式 closeR，交给 ind_S1 得到截面 choiceR。'],
            ['右逆会把截面带回来', 'liftR 在 f(x) 取新族的值，再沿 D(f(x))=x 传输回 C(x)。obstructR 把这份截面交给原族的反证。'],
        ]),
    'opt.fixed': proof('opt.fixed',
        '题目要把 f 的输出和它的输入放在同一个格子里比较。先试着选一个格子 e i x。要让它成为不动点，就要找一行在第 x 列恰好填了 f(e i x)，而且这一行的行号还得是 i。\n让列号代替未知的行号，定义 h x=f(e x x)。把 h 交给题设的函数，得到行号 i 和证据，说明对所有 x 都有 e i x=h x。特别在第 i 列，e i i=h i=f(e i i)。',
        [['同一个 i 既作行号又作列号', 'findRow 记下题设的逐点保证。lawRow 找出行号和逐列等式。rowFixed 选取 y=e i i，用 inveq 反转该列的等式，lawvere 将两部分接起来。']]),
    'opt.stairs': proof('opt.stairs',
        '上五级的走法数是 C(5,0)+C(4,1)+C(3,2)+C(2,3)+C(1,4)+C(0,5)。末三项为零。保留它们，每条斜线都从第 0 列加到第 n 列。\n先把题面给出的四行辅助定义加入笔记。记 D(n,t) = diagFrom Combin n t。比如 D(3,2) 就是刚才那条斜线的前四项。diagSum Combin n 是 D(n,0)，要证明它等于 fib (succ n)。\n下文沿用「定义 Combin」攻略中的组合数函数，按行递归。若你用了别的递归顺序，仍可用自己的 Combin，先按你的定义证明要用的边界和递推等式，再用路径改写。', [
            ['先拆只有两项的斜线', 'diagLaw n 要求对任意 t 都有 D(n+1,t+1)=D(n,t)+D(n+1,t)。当 n=0，左边展开成 1+(C(t,0)+C(t,1))，右边是 C(t,0)+(1+C(t,1))。为什么要用 swapHead 交换最前面的两项？Combin 先对行号递归，t 还是变量时，C(t,0) 不能直接算成 1。交换两项就省去另证整列恒为 1 的麻烦。crossFour 留到归纳步，用它把 (a+b)+(c+d) 变成 (a+c)+(b+d)。'],
            ['多一项时挪动起点', 'D(n+2,t+1)=D(n+1,t+2)+C(t+1,n+2)。将归纳假设用在 t+1，第一项拆成 D(n,t+1) 和 D(n+1,t+1)。第二项拆成 C(t,n+1) 和 C(t,n+2)。diagMove 交换中间两项，把 C(t,n+1) 接在 D(n,t+1) 后面，得到 D(n+1,t)。剩下的 D(n+1,t+1) 和 C(t,n+2) 合成 D(n+2,t)。'],
            ['把两条相邻的等式一起往前推', 'C(0,n+2) 按定义算出 0，加在右端会直接消去。因此 D(n+2,0) 归约成 D(n+1,1)。把 diagSplit 用在 t=0，右边就是 D(n,0)+D(n+1,0)。sumPaths 把这两个加数分别换成 fib (succ n) 和 fib (succ (succ n))。它们的和正好是下一项。stairPair 从第 0、1 级起，每轮留下后一条等式，再添一条新等式。'],
        ], {
            demo:{
                title:'回到五级楼梯',
                text:'把已经证明的全称等式用于 5。右端从 (1,1) 走五轮到 (8,13)，取第一项得到 8。',
                tools:[],
                lines:['fiveSteps := (stairCount 5) : (diagSum Combin 5=8)'],
            },
        }),
};

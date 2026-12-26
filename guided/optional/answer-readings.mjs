// Short labels used when a later solution refers to a line of the notebook.
export const answerReadings = {
    'opt.pell': {
        turnP: '交换末两个加数', rimP: '展开 d·b+a²', barP: '合并 d·c+a·c', balanceP: '新旧坐标的平方和恒等式',
        shiftP: '用消去律移出 1', growP: '从差 −1 得到差 1', shrinkP: '从差 1 得到差 −1',
        keepP: '加上自然数后保留下界', keepAllP: '把下界推广到任意和式', growSumP: '把两个下界相加', boundP: '把下界增加 1',
        highP: '构造超过新下界的解', stepPairP: '从旧解取出方程和下界', stepOneP: '消去旧解的第一个坐标', stepBothP: '消去旧解的第二个坐标', startPairP: '初始解 (1,1)',
    },
    'opt.gap': {
        gapQuot: '把商增加 1', gapDiv: '由 t 整除 w 推出 t 整除 w+t', gapProper: '排除 t=w+t', gapBlock: '用非平凡因子排除素数',
        gapOne: '把公倍数条件用于 t', gapAll: '固定同一个起点', gapStart: '取非零公倍数作起点',
    },
    'opt.game.clash': {
        clashAt: '两份胜法互相矛盾的命题', clashStep: '在同一子局交换两份胜法', clashB: '先手和后手不能同时有胜法',
    },
    'opt.game.mirror': {
        mirrorAt: '两盘相同时后手赢的命题', mirrorStep: '在另一盘照走', mirrorB: '相同两盘的镜像策略',
    },
    'opt.game.book': {
        beatB: '在新棋中走向指定页的局面', bookB: '能应对任意页码的一盘棋',
    },
    'opt.game.piles': {
        goalB: '左堆走完一步后的后手胜法', canHit: '左堆上的胜着及其后续策略', matchB: '多一颗时削平两堆',
        keepB: '给旧编号加一层左标签', aboveB: '有 n+k+1 颗的左堆', gapB: '左堆能走到必胜余局的命题',
        gapWin: '对两堆的差归纳', chooseB: '把编号和策略合成第一步', pileWin: '两堆不等时的先手胜法',
    },
    'opt.game.ticket': {
        pairWin: '两盘合玩的先手胜法', pairLose: '两盘合玩的后手胜法', oneD: '一颗石子代表的券', addD: '把券放在右盘',
        withCoin: '券还在的右盘', paid: '券已取走的右盘', wi: '有券时的先手胜法', lo: '有券时的后手胜法',
        shotL: '有券时动左堆', shotR: '有券时动右堆', shield: '券用完后两堆相等的命题', replyL: '在右堆照走',
        replyR: '在左堆照走', shrug: '排除空堆的走法', mirror0: '券用完后的镜像策略', useCoin: '两堆相等时取券',
        coinTurn: '对手取券后的局面', onCoin: '应对取券的唯一编号', twoDoors: '区分动右堆和取券', wait3: '三种走法的应答',
        both: '两种次序下的后手胜法', mates: '两种走法的剩余数配对', partner: '伙伴编号和两份胜法', paired: '给所有编号找伙伴',
        who: '取伙伴的编号', forward: '原次序下的后手胜法', backward: '倒序下的后手胜法', extend: '给新增编号指定取值',
        onShort: '短堆在左时应对动短堆', onLong: '短堆在左时应对动长堆的旧走法', splitLong: '区分长堆的旧走法与削平',
        buyPair: '取券后削平右堆', forwardPair: '短堆在左的后手胜法', onShortR: '短堆在右时应对动短堆',
        onLongL: '短堆在右时应对动长堆的旧走法', splitLongL: '区分左堆的旧走法与削平', buyPairR: '取券后削平左堆', backwardPair: '短堆在右的后手胜法',
        grow: '添两颗石子', kept: '保留旧配对', evenLink: '给偶数配上后一项', oddLink: '给奇数配上前一项', exceptLast: '保留除末项外的配对',
        newLinks: '扩充整份配对', evenPile: '有 2n 颗的石堆', noMoves: '空堆的配对', links: '所有偶数堆的配对', twins: '有券时相邻两堆的后手胜法',
    },
    'opt.game.solve': {
        judge: '由子局判定根的胜负', give: '选先手胜法', wait: '选后手胜法', old: '旧门后的子局', extra: '新门后的子局',
        wider: '添门后的房间', narrow: '只有旧门的房间', scanNone: '没有门时后手赢', oldWon: '保留旧门中的胜着', newWon: '选新门作胜着',
        allFail: '给新门补上应答', testNew: '检查新门', combine: '合并旧房间和新门的判定', scanMore: '多一扇门时的判定',
        scanFin: '对门数归纳', solveStep: '从子树的判定得到根的判定', solve: '求有限分支游戏的胜法',
    },
    'opt.game.limit': {
        panel: '按类型元素编号的门', lock: '先添一扇必经的门', locked: '用双重否定排除先手胜法', takeKey: '从后手策略中取出元素',
        reviveB: '从先手无胜法恢复后手策略的命题', thinDNE: '由特定棋局恢复双重否定中的见证', overreach: '由通用程序消去双重否定', noRecover: '排除通用恢复程序',
    },
    'opt.game.sym': {
        wd: '两份局面记录的先手胜法', ld: '两份局面记录的后手胜法', symD: '先手和后手策略的交换命题',
        sLeft: '左盘变小后的交换', sRight: '右盘变小后的交换', sWait: '交换后手的两种应答',
        sTakeL: '把首着从左盘移到右盘', sTakeR: '把首着从右盘移到左盘', sPick: '交换先手的策略',
        symAt: '固定左盘的归纳性质', sPair: '把两种交换合在一起', sStep: '对右盘归纳', symBoth: '两种胜法的交换', symGame: '交换两盘的后手胜法',
    },
    'opt.game.relay': {
        propT: '三盘上的类型族', atT: '三份记录上的归纳目标', xT: '第一盘的子局假设', yT: '第二盘的子局假设', zT: '第三盘的子局假设',
        stepT: '三盘归纳的归纳步', argT: '后两盘任取的性质', argU: '第三盘任取的性质', ihT: '第一盘的归纳假设', ihU: '第二盘的归纳假设',
        runT: '把当前局面代入子局假设', runU: '对第三盘归纳', runV: '对第二盘归纳', triD: '三盘归纳',
        llD: '双方都等对手走', wlD: '甲先走，乙等候', lwD: '乙先走，甲等候', relayD: '合并三种先后手情形',
        hxD: 'X 变小后的接力', hyD: 'Y 变小后的接力', hzD: 'Z 变小后的接力', llLeft: '对手走 X 时由甲应答', llRight: '对手走 Z 时由乙应答',
        replyBoth: '合并两种后手应答', wlLeft: '保留甲在 X 上的一步', wlMid: '甲走 Y 后交给乙', strikeA: '甲先走的策略',
        lwRight: '保留乙在 Z 上的一步', lwMid: '乙走 Y 后交给甲', strikeB: '乙先走的策略', relayStep: '三种情形的归纳步',
        relay: '三种先后手的接力策略', bridgeGame: '两份后手策略的传递性',
    },
    'opt.game.assoc': {
        assocD: '两种括号下的局面等价', brL: '左桌的局面记录', brR: '右桌的局面记录', duelD: '把两桌的走法配对',
        meetA: 'X 在两桌的编号', meetB: 'Y 在两桌的编号', meetC: 'Z 在两桌的编号', axD: 'X 变小后的归纳假设',
        ayD: 'Y 变小后的归纳假设', azD: 'Z 变小后的归纳假设', ansA: '应对动 X', ansB: '应对动 Y', ansC: '应对动 Z',
        fromL: '分解左桌的外层走法', fromR: '分解右桌的外层走法', groupL: '区分左桌的 X 与 Y', groupR: '区分右桌的 Y 与 Z',
        headL: '应对左桌括号内的走法', tailR: '应对右桌括号内的走法', openL: '区分左桌的两组走法', openR: '区分右桌的两组走法',
        allL: '左桌的全部应答', allR: '右桌的全部应答', assocStep: '结合律的归纳步', assocGame: '并和的结合律',
    },
    'opt.game.cancel': {
        emptyD: '空局的记录', unitAt: '右添空局不变的命题', unitIH: '子局右添空局的假设', unitFirst: '应对左桌的 X', unitLast: '应对右桌的 X',
        unitVoid: '排除空局的走法', unitStep: '添空局的归纳步', unitGame: '右添空局不改变局面', twiceAt: '把两种胜法带到有空局的并和',
        twiceIH: '子局添空局后的策略', twiceWait: '在非空一侧应答', twiceVoid: '排除空局上的首着', twiceL: '添空局后保留后手胜法',
        twiceF: '添空局后保留先手胜法', twiceStep: '两种胜法的归纳步', toZero: '添空局后保留两种胜法', twiceGame: '两盘相同的棋抵消',
        extL: '添 Z 后保留后手胜法的命题', extF: '添 Z 后保留先手胜法的命题', extD: '添 Z 后两种胜法的转换',
        ixD: 'X 变小后的转换', iyD: 'Y 变小后的转换', izD: 'Z 变小后的转换', takeA: '保留 X 上的第一步', takeBbis: '保留 Y 上的第一步',
        pickAB: '添 Z 后的先手策略', copyL: '在右桌的 Z 上照走', copyR: '在左桌的 Z 上照走', extA: '应对左桌的 X 或 Z',
        extB: '应对右桌的 Z 或 Y', extWait: '添 Z 后的后手策略', extStep: '添 Z 的归纳步', extGame: '在两桌中间各添 Z',
        joinG: '传递性的类型', extG: '添盘规则的类型', copyG: '镜像策略的类型', swapG: '交换两盘的位置', sameG: '两边同时右添 Z', bothG: '两边同时左添 Z',
        addR: '右添规则的类型', addL: '左添规则的类型', flipG: '对称性的类型', linkG: '结合律的类型', unitG: '空局规则的类型', selfG: '两份副本抵消的类型',
        backG: '消去两份 Z 的目标', upG: '由 X ⊕ (Z ⊕ Z) 回到 X', dnG: '消去右添的两份 Z', preG: '从两份 Z 的比较接到 Y',
        movG: '化简比较的右端', revG: '反转左端的化简', midG: '从 X 接上余下比较', canG: '消去共同的 Z',
        cancelAt: '把抵消规则代入消去律', solveG: '用添盘和镜像导出同侧添盘', cancelG: '并和的消去律',
    },
    'opt.probe': {
        offD: '更远处的亮灯不影响当前读数', missAt: '分不出单灯与全灭的命题', safeAt: '从给定灯号起读数不变', safeD: '一个界和它的证明',
        jobD: '单个节点的归纳任务', stopD: '叶子取界 0', jumpD: '交换灯号的加法次序', outD: '本次查询的读数为 0b',
        sameD: '转入灯灭的分支', keepD: '用子树的界比较输出', joinD: '把灯号改回所求形式', shiftD: '给子树的界加上 n+1',
        passD: '取灯灭分支的归纳假设', combineD: '合并叶子和查询节点', boundD: '求探测器看不到的灯号范围',
    },
    'opt.poly.give': {
        polyPath: '沿类型相等比较 f 的作用', polySq: '等价与 f 交换次序的命题', polyNat: '沿任意等价比较 f 的作用',
        tagOff: '左边的点', tagOn: '右边的点', tagMap: '按颜色给出点', tagRead: '读出左右标签', tagIn: '先写入再读出颜色', tagOut: '先读出再还原点', tagEq: '命题成立时与 Bool 的等价',
        tagTest: '观察 f 在左边点的值', tagMatch: '沿等价比较 0b 的像', tagKeep: '左点不动时 0b 也不动', tagNo: '由左支排除命题',
        tagCase: '根据标签判定命题的目标', tagBranch: '按输出所在分支判定', tagDec: '判定任意纯命题', polyGive: '由改变 0b 的函数得到排中律',
    },
    'opt.poly.get': {
        otherP: '与 x 不同的条件', others: '替代点及其证明', oneOther: '0b 的候选替代者', mustOne: '排除替代者为 0b',
        sameOther: '比较传输后的不等证明', oneProof: '比较两个候选对', oneUnique: '0b 的候选类型可缩', smallLEM: '截断命题的排中律',
        tryPoint: '候选类型的可缩性', takeCentre: '消去可缩性上的截断', pointPick: '取出候选中心', pickFn: '按可缩性选点', freshFn: '在所有类型上选点的函数',
        goodPick: '所选替代者不同于 0b', goodTest: '在 Bool 上的检验目标', noTest: '排除没有中心的分支', freshMove: '证明函数改变 0b', polyGet: '由排中律构造所求函数',
    },
    'opt.circle': {
        coverR: '圆周的二重覆盖', stepR: '沿 loop 传输的函数', moveR: '走一圈交换颜色', stopR: '排除原族的截面',
        squareR: '对 0b 连续作用两次', casesR: '按第一次的颜色分类', backR: '自等价两次作用后回到 0b', undoR: '沿闭路传输两次回到 0b',
        twiceR: '由两段相同闭路定义的映射', fiberR: '沿映射拉回的颜色族', pullR: '把新族传输改成原族传输', laceR: '用像路径 w*w 改写传输',
        acrossR: '把拼接路径拆成两段', closeR: '基点选色满足闭路条件', choiceR: '新族上的截面', probeR: '两种截面条件', exhibitR: '给出满足条件的颜色族',
        rootR: '右逆及其等式', liftR: '由右逆还原原族的截面', obstructR: '用截面排除右逆', noRoot: '双绕映射没有右逆',
    },
    'opt.fixed': {
        findRow: '逐列相等的一行及其行号', rowFixed: '在第 i 列取不动点', lawRow: '找出对角线经 f 作用后所在的行', lawvere: '对角线不动点定理',
    },
    'opt.stairs': {
        diag: '组合数的斜线和', diagLaw: '任意起始行上的递推式', crossFour: '交换四项中的中间两项', swapHead: '交换最前面的两个加数',
        diagZero: '两项斜线的递推', diagMove: '重排斜线展开后的四项', diagNext: '由短斜线的递推得到长斜线的递推', diagSplit: '斜线和递推公式',
        compareS: '两种计数相等的命题', sumPaths: '用两条等式改写和式', stairNext: '由相邻两项得到下一项', adjacent: '相邻两项的计数等式',
        stairPair: '同时归纳相邻两项', stairCount: '楼梯走法的两种计数相等',
    },
    'opt.rb.mirror': {
        reflect: '同一盘与自身比较', echoBlue: '照走右盘的原蓝着', echoRed: '照走左盘的红着', echoAtRoot: '合并左右应答', mirror: '红蓝树的镜像策略',
    },
    'opt.rb.lower': {
        pairBelow: '红方三种走法的应答', otherLow: '左添空局后不小于 B', startReply: '应对右边的 B 被砍掉', startLow: '右添空局后不小于 B',
        keepValue: '把两棵树都退回上一层', leaveUnit: '在 T 变成 B 后砍掉 S', leaveCap: '在右边变空后砍掉 S', pairSteady: '互补下界的归纳步',
        moreBlue: 'Sₙ+Tₙ ≥ B 的命题', winPair: '互补关系的下界',
    },
    'opt.rb.upper': {
        restoreOne: 'S 被砍掉后把 T 还原成 B', takeBack: '在 S 上剪叶', redChoice: '按 T 的两个去处分支', forceBack: '应对红方动 T',
        balanceBack: '合并两棵树上的应答', lessBlue: 'B ≥ Sₙ+Tₙ 的命题', winBack: '互补关系的上界',
    },
    'opt.rb.reverse': {
        anti: '换色并交换两盘的两种策略', guardR: '应对新左盘的走法', guardL: '应对新右盘的走法', antiGuard: '换色后的后手胜法',
        redAfter: '把原左盘首着移到新右盘', blueAfter: '把原右盘首着移到新左盘', antiAttack: '换色后的先手胜法', antiPair: '两种策略的归纳步', reverseBoth: '换色后反向比较',
    },
    'opt.rb.opposite': {
        balanced: '局面与反色副本合玩等价于空局', balanceBelow: '子局与反色副本抵消', copyBlueR: '在反色副本上照走红着', copyBlueL: '在原树上照走蓝着',
        copyRedR: '反向比较时在副本照走', copyRedL: '反向比较时在原树照走', faceRed: '合并红着的两种应答', faceBlue: '合并原蓝着的两种应答',
        ignoreR: '排除右侧空局的走法', ignoreL: '排除左侧空局的走法', symTree: '原树与反色副本的并和', faceBoth: '抵消的归纳步', cancelColour: '原树与反色副本相抵消',
    },
    'opt.rb.commute': {
        turnedR: '交换两盘后的比较', outerR: 'x 变小后的比较', innerR: 'y 变小后的比较', sameRedL: '照走 x 的红着', sameRedR: '照走 y 的红着',
        sameBlueL: '照走 x 的原蓝着', sameBlueR: '照走 y 的原蓝着', leftSumR: '区分左边的两盘', rightSumR: '区分右边的两盘', followLeftR: '回应左边的红着',
        followRightR: '回应右边的原蓝着', commuteStepR: '交换律的归纳步', commuteR: '红蓝树并和的交换律',
    },
    'opt.rb.trans': {
        hhr: '甲乙都等红方先走', lhr: '甲主动，乙等候', hlr: '乙主动，甲等候', joinTurns: '合并三种先后手情形',
        joinL: 'x 变小后的转换', joinM: 'y 变小后的转换', joinR: 'z 变小后的转换', passRed: '红方动 x 后由甲应答', passBlue: '红方动 z 后由乙应答',
        passBoth: '合并两种后手应答', fromBlue: '保留甲在 x 上的蓝着', crossRed: '甲在 y 上走后交给乙', leadLeft: '甲主动时的先手胜法',
        fromRed: '保留乙在 z 上的原红着', crossBlue: '乙在 y 上走后交给甲', leadRight: '乙主动时的先手胜法', joinStep: '三种情形的归纳步', allTurns: '三种先后手的转换', holdTrans: '红蓝树比较的传递律',
    },
    'opt.rb.add': {
        afterPlus: '给两边各添 z 后的比较', holdLater: '添 z 后的后手胜法', leadLater: '添 z 后的先手胜法', withBoth: '同时转换两种胜法',
        actL: 'x 变小后的转换', actR: 'y 变小后的转换', copyZ: 'z 变小后的转换', repeatRed: '照走左边 z 的红着', repeatBlue: '照走右边 z 的原蓝着',
        waitL: '分解左侧红着', waitR: '分解右侧原蓝着', watchL: '合并 x 与 z 上的应答', watchR: '合并 y 与 z 上的应答', waitBoth: '添盘后的后手策略',
        tryBlue: '保留 x 上的蓝着', tryRed: '保留 y 上的原红着', firstBoth: '沿用原来的第一步', sameStep: '添盘的归纳步', sameBoth: '同时得到两种转换', keepOrder: '同添一盘保持比较',
    },
    'opt.rb.cancel': {
        withoutBoth: '从两种胜法中消去 z', undoFirst: 'x 变小后的消去', undoSecond: 'y 变小后的消去', undoThird: 'z 变小后的消去', holdPlus: '添 z 后的后手策略',
        noPlusL: '应对 x 的红着', noPlusR: '应对 y 的原蓝着', noPlusBoth: '去掉 z 后的后手策略', blueOption: '左边走完后的余局', redOption: '右边走完后的余局',
        eraseL: '保留 x 上的第一步', eraseR: '保留 y 上的第一步', respondLeftAt: '查询左侧应答的类型', respondRightAt: '查询右侧应答的类型', respondLeft: '查左盘的应答', respondRight: '查右盘的应答',
        eraseBlue: '左边走 z 后在右边照走', eraseRed: '右边走 z 后在左边照走', stripL: '区分左侧的 x 与 z', stripR: '区分右侧的 y 与 z', stripBoth: '去掉 z 后的先手策略',
        removeStep: '消去的归纳步', removeBoth: '同时消去两种策略中的 z', cancelOrder: '红蓝树比较的消去律',
    },
    'opt.rb.rotate': {
        rotateR: '交换后两盘的比较', rotL: 'x 变小后的比较', rotM: 'y 变小后的比较', rotR: 'z 变小后的比较', redWhere: '左边红着后的应答', blueWhere: '右边原蓝着后的应答',
        rrAtx: '照走 x 的红着', rrAty: '照走 y 的红着', rrAtz: '照走 z 的红着', bbAtx: '照走 x 的原蓝着', bbAty: '照走 y 的原蓝着', bbAtz: '照走 z 的原蓝着',
        rrAtxy: '合并左侧内层应答', bbAtxz: '合并右侧内层应答', rrAll: '左侧全部应答', bbAll: '右侧全部应答', rotateStep: '换座的归纳步', rotate: '交换后两盘的换座规则',
    },
    'opt.rb.twins': {
        redOnLeft: '应对剪左树的红叶', redOnRight: '应对剪右树的红叶', redOnTwins: '合并剪叶的两种应答', keepOne: '保留第二棵树的后手胜法', loseBase: '应对右侧的根被砍掉',
        twinsWin: '两棵树合玩的后手胜法', highAtZero: '单蓝边的情形', highAtNext: '带红叶的蓝根情形', highStar: '两份 Sₙ₊₁ 与 Sₙ 的比较', aboveStar: '对半关系的下界',
    },
    'opt.rb.decrease': {
        oneToZero: '两盘都砍空时的应答', firstDown: 'B 不小于 S₁', cutRoot: '应对砍右盘的根', cutTop: '应对剪左盘的叶', oneDown: '多一片叶时的比较',
        descendingR: '加一片红叶不增大的命题', starFalls: 'Sₙ 不小于 Sₙ₊₁',
    },
    'opt.rb.half': {
        blueOnLeft: '第一棵被砍掉后的应答', blueOnRight: '第二棵被砍掉后的应答', blueOnTwins: '区分被砍掉的两棵树', twinR: '两棵相同的树合玩', firstLow: '左边为 B 时的比较',
        roomRule: '把一棵树换成多一片叶的树', replyToRed: '应对剪左盘的红叶', nextLow: '合并左右应答', lowStar: 'Sₙ 与两份 Sₙ₊₁ 的比较', withRoom: '利用递减性归纳', belowStar: '对半关系的上界',
    },
    'opt.rb.associate': {
        thenK: '双向比较的传递律', alsoK: '同添一盘保留双向比较', acrossK: '交换两盘的双向比较',
        firstK: '交换括号内的两项', rotateK: '交换后两盘的双向比较', circleK: '把第一项移到末尾', lawK: '并和的双向结合律',
    },
    'opt.rb.shift': {
        oweK: '添上再抵消的命题', leftK: '从右添空局改为左添空局', removeK: '给抵消关系同添 x', noneK: '抵消后去掉空局', refundAll: '添 z 后再添 −z 回到原局',
        bringK: '把 z 移到右端', giveK: '把 −z 移回左端', shiftK: '合并移项的两个方向', shiftAll: '并和的移项法则',
    },
    'opt.rb.gain': {
        eraseK: '在两个方向上消去同一盘', viaK: '通过共同终点连接比较', doubleK: '将两个半份合并', wholeK: '把左边补成 B', otherK: '把右边补成 B',
        sumStepK: '消去共同的半份', riseAll: '一片蓝叶的增量',
    },
    'opt.rb.preserve': {
        carry: '接蓝根后两种胜法的转换', lhs: '左盘的子局假设', rhs: '右盘的子局假设', oldRed: '沿用左盘红着的应答', oldBlue: '沿用右盘原蓝着的应答',
        branch: '区分新根与树冠', defend: '接根后的后手策略', betL: '保留左盘的蓝着', betR: '保留右盘的原红着', leftPlay: '读取左盘首着', rightPlay: '读取右盘首着',
        attack: '接根后的先手策略', carryBoth: '合并两种转换', overAll: '右盘任取的归纳性质', overStep: '对右盘归纳', carryAll: '对两盘归纳', withTrunk: '接蓝根保持比较',
    },
    'opt.rb.reflect': {
        noLead: '空局没有先手胜法', fatal: '排除先砍新根', recover: '去根后两种胜法的转换', backL: '左盘的子局假设', rbBackR: '右盘的子局假设',
        undoRed: '恢复左盘红着的应答', undoBlue: '恢复右盘原蓝着的应答', undoWait: '恢复后手胜法', oldPath: '左盘首着后的后手策略', oldPathR: '右盘首着后的后手策略',
        undoL: '保留左盘树冠的首着', rbUndoR: '保留右盘树冠的首着', oldOnly: '排除左盘首着为新根', recoverL: '读出左盘首着', recoverR: '读出右盘首着', undoAttack: '恢复先手胜法',
        backBoth: '合并两种恢复方法', backAll: '右盘任取的归纳性质', backStep: '对右盘归纳', returnAll: '对两盘归纳', noTrunk: '去蓝根保持比较',
    },
    'opt.rb.table': {
        readAt: '从胜法读出一格的任务', readCross: '排除红根不小于蓝根', readRed: '读出红行', readStop: '读出停行', readBlue: '读出蓝行',
        readRows: '按左边的标记选行', eraseRoots: '同时去根的规则', readTable: '从后手胜法读出九格表',
    },
    'opt.rb.tableBack': {
        playAt: '从一格构造胜法的任务', playRed: '由红行构造应答', playStop: '由停行构造应答', playBlue: '由蓝行构造应答',
        playRows: '按左边的标记选行', addRoots: '同时接根的规则', playTable: '由九格表构造后手胜法',
    },
    'opt.rb.chain': {
        readCell: '从胜法读出首格的规则', readOrder: '给定长度上界的比较', readNext: '用尾串比较读出整串顺序', readChain: '由后手胜法读出字典序',
    },
    'opt.rb.chainBack': {
        playCell: '由首格构造胜法的规则', playOrder: '给定长度上界的胜法', playNext: '由尾链胜法构造整链胜法', playChain: '由字典序构造后手胜法',
    },
};

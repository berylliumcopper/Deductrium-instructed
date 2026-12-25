export default {
  '1305.2': [
    [0, '把 apd2 两端都写成普通路径的像', '设 r:m=n。guideBetaStart 把 apd f m 拆成 transconst m 和 ap f m。沿 r 把后段换成 ap f n 时，前段还停在 m。guideConstChange 补上 trans2，apdRegroup 把它留在最前面，后两段便可合成 apd f n。guideBetaChainLaw 说明这整条路径就是 apd2 f r。'],
    [6, '认出依赖计算律多出的后段', '现在 m、n 都取自反。faceShift 是沿 r 的二维传输，faceEnd 在它后面接自反。faceChange 记录常值传输的变化，faceRegroup 调整括号。把这些只依赖 r 和点 z 的项记作 guideBetaTail，下面两侧要接上同一段。'],
    [13, '从带后段的等式读出指定面 u', 'guideBetaFactor 把 apd2 f r 写成普通的面像接 guideBetaTail。构造 guideRecTwoNew 时，把面分支取为 u 接同一段尾路。guideApplyBeta 已经固定了待比较的两条面，只缺消去器的计算律。填入 apd_surf，guideCompareTail 消去公共后段，就能读出 surf 的像为 u。'],
  ],
  '1305.3': [
    [0, '先校准基准经线', '对同一条经线 p，可以先抵消 p*p⁻¹ 再映射，也可以先映射两段再抵消。divBaseLaw 比较这两份证明。即使把 p 化成自反，给它指定的像 n 仍带着一条等式。divReflImage 再对这条等式归纳，n 才也化成自反。'],
    [3, '把逐点比较变成对环的比较', '给定 h x:f x=g x，沿 p:x=y 可以先走 ap f p 再走 h y，也可以先走 h x 再走 ap g p。guideNaturalQ1305 证明两者相等。把 p 取为 loop，conjugateLoop 把 h base 移到同一侧。若基点处指定了另一条等于 h base 的路径 b，guideSurfaceCompare 再把它换成 b。'],
    [8, '把经线变成北极的环', '沿第 s 条经线南下，再沿基准经线倒回北极，把这个环映到球面就得到 guideMappedMer 的值。用经线计算律逐点比较它与 guideMerImage，在 base 处用上刚才的抵消等式。'],
    [17, '沿 loop 读出面的像', '让经线参数沿 loop 绕一圈，再用 guideRoundSuspension 映回球面，得到的面记为 meridianFaceImage。guideMerMapOne 拆出两端变换基点的路径，接上 guideMerTransfer 就得到 ap guideMerImage loop。圆周计算律把它认作 surf。'],
  ],
  '1305.6': [
    [0, '比较两个映射怎样作用在同一个面上', '先用 guideIdSurf 说明恒等映射把 surf 送回自身。沿 p 传输 h:f x=g x 时，guideEqBand 让我们倒走 ap f p，接 h，再走 ap g p。把这条公式用于两条路径间的等式，就能分别看见 f 和 g 对面做了什么。'],
    [6, '消去方向相反的两次变化', 'h 取自反时，若两边的面相同，一边倒走的变化恰好被另一边抵消。guideDoubleRefl 先处理同一个面出现两次的情形，guideEqDoubleRefl 再用一条等式把两个面认作同一个。'],
    [11, '把基点处的自反延伸到球面', '把往返映射和恒等映射的面像代入，guideRoundBandZero 说明方块中相反的变化抵消了。roundBandTransport 把沿 surf 的二维传输换成这个方块。接上前一条等式，再把结果反向，就得到了 ind_S2 需要的面分支。'],
  ],
  '1305.7': [
    [0, '从交换方块得到传输等式', '要让 h:f x=g x 沿 p:x=y 传成 k:f y=g y，可以先证明 ap f p * k = h * ap g p。guideHomFromSquare 用 transeq 把方块换成传输等式。给定两极的比较和每条经线上的方块，guideSusHom 便能用悬挂归纳把比较延伸到所有点。'],
    [3, '把北极处的环还原为经线往返', 'guideLiftedMer 把圆周上的环送到悬挂，guideMerNormalized 则沿经线去、从基准经线回。两者在 base 处相差一次去程与回程的抵消。meridianLoopSquare 核对绕一圈后这条比较仍然成立，因而可以用圆周归纳得到 guideNormalizeHom。'],
    [9, '在南极接回基准经线', '往返后的第 s 条经线是 merid s * guideBaseMer⁻¹。在南极把比较取为 guideBaseMer，guideUnwind 就将末尾的往返消去。把所得的 guideSuspendSquare 交给 guideSusHom，就得到了整个悬挂上的往返同伦。'],
  ],
  '1344.1': [
    [0, '两个 true 属于哪一侧', '两张常值映射都把 x:a 送到 true。推出里却有两个位置，guideL a true 在左，guideR a true 在右。每个 x 给出一条从左到右的粘合边 guideGlue a x。'],
    [5, '逐条配对经线和粘合边', 'guideToPush 把北极、南极送到左、右两个点，把第 x 条经线送到第 x 条粘合边。guideToSus 反向指定像。guideMeridOut 和 guideGlueOut 分别记录这两条计算律，往返时要把它们接起来。'],
  ],
  '1346.0': [
    [0, '一条边有两个下标', '联结中的 w=(x,y) 同时指定左端点 x 和右端点 y。guideFst、guideSnd 取出它们，guideJE a b w 是从 guideJL a b x 到 guideJR a b y 的粘合边。'],
    [5, '交换端点时反向走边', '原来的左端点现在落在右侧。交换下标得到的边却从新左侧出发，所以 guideReverseEdge 还要倒走这条边。guideSwap 用它规定映射，guideSwapEdge 记下映射对粘合边的作用。'],
  ],
  '1348.0': [
    [0, '把空间和基点一起移动', '单独知道 a≃b 还没指定粘合点的像。把 (a,x) 视为 guidePointed 的一个元素。guidePointPath 先沿类型路径移动 x，guidePointUaTransport 再把移动后的点认作等价 e 的正向函数在 x 处的值。'],
    [5, '检查球面的基点落在北极', '给定 pr0 e x=y，guidePointUa 就得到 (a,x)=(b,y)。对取楔和的函数做 ap，得出 guideWedgeCongruent。代入 jnSphere 时，base2 的像按定义就是 North S1，最后的基点等式可直接填自反。'],
  ],
  '1348.1': [
    [0, '从左南极走到右南极', '记北极间的粘合边为 g，左右基准经线为 l 和 r。南极间的桥取 l⁻¹ * g * r。guideBridgeLaw 核对先走 g 和 r，再沿桥返回，结果正是 l。'],
    [5, '分别标出两处粘合的端点', 'guideCircleType 先把两个圆周的基点粘起来，guideSuspendWhole 再取悬挂。另一边的 guideBothSusp 先分别取悬挂，再把两个北极粘起来。guideCircleGlue 属于第一个楔和，guideSuspGlue 属于第二个。'],
    [16, '把右侧经线的两端移到左侧', 'guideLeftMer 和 guideRightMer 的两个端点各不相同。给右经线前接 guideSuspGlue，后接 guideSouthBridge 的逆，就得到与左经线同端点的 guideRightMerShift。guideMerBridge 只需在 base 核对两族经线的值相等。'],
    [25, '用对齐的经线构造两个方向的映射', 'guideSuspFMer 沿圆周楔和的粘合边把两族经线拼起来，guideSuspF 用它规定悬挂的每条经线。反向的 guideSuspG 把左右北极都送到 guideWholeNorth，北极间的粘合边因而可以映成自反。'],
  ],
  '1348.2': [
    [0, '把往返复合限制在左右两侧', 'guideCompWhole 是先经 guideSuspG 再经 guideSuspF 的复合。把定义域分别限制到两个悬挂得到 guideCompLeft 和 guideCompRight。记下两边经线以及北极粘合边的计算律，下面要逐条代入。'],
    [8, '右侧南极要接一段桥', 'guideFollowEdge 把两次映射拆开。左侧得到原经线。右侧得到前接粘合边、后接桥的逆的经线，因此在右南极的同伦值取 guideSouthBridge。用 guideUnwind 抵消最后两段，左右两侧的方块就都能交给 guideSusHom。'],
    [15, '核对粘合边后用推出归纳', '往返将北极间的粘合边映成自反。左北极的比较是自反，右北极的比较是原粘合边，沿边传输正好从前者到后者。用 ind_True 从 true 推到全部粘合参数，再把这个条件和两侧同伦交给 ind_Pushout。'],
  ],
  '1348.5': [
    [0, '去掉右侧经线前的绕行', 'guideApJoin 把北极间的粘合路径和右侧经线分开映射，前一段映成自反，便只留下右侧经线。guideDropBridge 则说明，若一条路径接上桥的逆后不变，桥就等于自反。'],
    [5, '用基准经线确定桥的像', '先用 guideBaseMove 对齐两条基准经线，再映射 guideMerBridge，就会发现走完右侧基准经线后倒走 guideBridgeImage，结果仍是原经线。消去经线可知桥映成自反。'],
  ],
  '1350.1': [
    [0, '把两条粘合边接成一条经线', 'guideBOut 把左侧的 0b、1b 送到北极、南极，右侧的每个 z 都送到南极。反向的 guideBInv 沿 0b 到 z 的边出发，再倒走 1b 到 z 的边。这样每个 z 都给出一条从 0b 到 1b 的路径。'],
    [8, '把经线送出再送回', '用 guideMapDivBranch 分别算去程和回程的像。去程是 merid z，回程是南极处的自反。右单位律去掉自反，guideBSusEdge 就把往返后的经线认回原经线。两极都固定，用 guideEdgeUnit 补齐方块，交给 guideSusHom。'],
    [13, '右顶点要从 1b 走回去', '联结上往返后，右侧的 v 落在左侧的 1b。用边 guideBJoinR a v 从这里回到 v。现在还要检查从 0b 和 1b 出发的两条边各自怎样与这条比较相接。'],
    [16, '分开检查 0b 与 1b 两个方块', '从 0b 出发，joinBoolDetour 把往返的像写成先走 0b 边、倒走 1b 边，再正走 1b 边。guideUnwind 抵消最后两段。从 1b 出发则只剩 1b 边。两支都用 joinBoolEdgeId 把原边写成恒等映射的像，才与方块右侧一致。'],
  ],
  '1350.2': [
    [0, '按右端点收集粘合边', '对每个 y，jnRead 取右端点的像作锥顶，把所有通向它的边的像收在一起。反向构造 jnMake 时，右侧函数取各锥的第一分量，连接 x 和 y 的路径取第二分量在 x 处的值。'],
    [7, '用粘合边上的方块比较函数', '重建的函数在左右两侧都取原值。jnEtaBeta 比较每条粘合边的像。jnGlueTransport 在同一条边上接收两个端点的比较和一个交换方块，把它们换成推出归纳需要的传输等式。jnExt 因而能逐点比较整个函数。'],
    [12, '把锥族读回来', 'guideEta 把一个锥连到由锥顶和路径族重建的数对。锥顶没有变化，对每个左端点 x 用 jnBeta 还原通向锥顶的路径。jnConePath 把这些等式合成一对锥的等式，再对右端点 y 用函数外延，得到整族锥的等式。'],
  ],
  '1350.3': [
    [0, '把三项依赖数据拆开一次', 'jnThree 把 x、y、z 存成 (x,(y,z))，其中 y 的类型可以依赖 x，z 的类型还可以依赖 y。jnIndThree 连用两次数对归纳，让证明只需处理这三个参数。令它们依次为北极像 n、南极像 s 和经线族 k，就得到 jnPack 与 jnIndPoles。'],
    [5, '核对悬挂函数和经线数据的往返', 'jnOpen 从函数 f 读出两极的像和路径 x ↦ ap f (merid x)，jnClose 再用这些数据造出函数。由 guideApSus 逐条还原经线。函数这一侧用 guideSusHom，数据这一侧用 jnIndPoles 拆包，固定 n、s 后只需证明两族经线相等。'],
    [11, '让可逆变换作用在一族数据上', 'jnIso 为指定的函数记录逆函数和两条往返律。jnCompose 把两次变换的逆按相反次序复合，jnFamily 则在每个输入处分别取逆，再把逐点的往返律合起来。'],
    [16, '分别替换依赖数对的两个分量', 'jnFibers 保留第一分量 x，只在 x 对应的纤维里换掉第二分量。jnBase 则把 x 换成 f x，第二分量本来就在 f x 处的纤维里，用等价归纳即可验证往返。'],
  ],
  '1350.4': [
    [0, '先看依赖方块在自反路径上留下什么', '沿 p:x=y 比较两个依赖函数时，起点的等式 u:f x=g x 也得沿 p 传输。jnDepHom 对 p 归纳。即使 p 自反，方块中仍有恒等映射对 u 的作用和一个右单位。jnDepRefl 去掉这两项，便能从方块读出 u=v。'],
    [4, '函数这一侧逐条比较经线', 'jnDread 读出两端的值和 apd f (merid x)，jnDmake 把这些数据交回悬挂归纳器。两极处重建的值按定义相同。沿经线，jnDepEdge 先消去右单位，再用 apd_merid 还原原来的路径，最后借 jnDepHom 得到传输等式。'],
    [9, '数据这一侧固定两极的值', 'jnDround 用 jnIndThree 拆出 u、v、k。前两项不变，第三项由 apd_merid 逐条还原。把函数外延给出的等式反向，才能从原来的 k 走向重建的路径族。'],
  ],
  '1350.5': [
    [0, '把传输条件化成两条路径相等', '先令从南极像到锥顶的 v 自反，再对边 e 归纳。此时 jnWall 要求 u 等于自反，目标却要求自反等于 u。jnReverseIso 说明把等式反向是可逆的。恢复 e 和 v 后，便得到 jnNormIso。'],
    [7, '逐条比较经线与同一条路径', '固定锥顶 z，jnRawMap 从通向 z 的路径族中读出两极的路径 u、v 和每条经线上的传输条件。jnTidy 逐条改写这些条件，说明所有经线的像都等于先走 u 再倒走 v 的路径。'],
    [11, '把每条经线的条件合成一族', 'jnSide 的元素逐条给出传输条件。jnRim 的元素逐条证明经线的像等于同一条路径。把 jnNorm 和它的逆数据 jnNormIso 传给 jnFamily，便得到两族条件的整体变换 jnTidy。'],
  ],
  '1350.6': [
    [0, '锥顶中哪些数据可以忘掉', 'jnBox 依次记录锥顶 z、到达它的 u:n=z 与 v:s=z，以及证据 t:b z v u。jnIndBox 先拆 z 和 u，再拆 v 和 t。要忘掉锥顶，保留的路径应该从 n 到 s，也就是走 u 再倒走 v。'],
    [4, '重建时把锥顶选在南极像 s', 'jnBoxOut 只留下路径 jnDiv d n s z v u 和转换后的证据。反向给定路径 r:n=s，取 z=s、u=r、v=refl s，jnDiv 就算回 r。用证据变换的逆取回 t，得到 jnFill。jnBoxRight 固定 r，只对第二分量用往返律。'],
    [7, '为什么任意锥顶都能还原', '先把 v 取成自反，jnBoxBase 在固定的 z、u、v 上只比较最后的证据。再让 z 随 v 一起变，jnBoxAt 便覆盖任意锥顶。jnIndBox 把 (z,u,(v,t)) 拆开，最终可把 jnBoxAt 直接交给它。'],
  ],
  '1350.7': [
    [0, '把每个锥顶换成两极之间的路径', 'jnCode 先读出锥在两极和经线上的数据，再用 jnTrim 消去锥顶及南极到锥顶的边。jnFirst 对每个 y 都做这次变换，jnSecond 再把悬挂上的函数换成两极的像和经线族。'],
    [10, '把路径之间的等式当作联结的粘合边', 'jnMiddle 记录两极像 n、s，左侧每个 x 对应的经线，以及右侧每个 y 给出的锥。两侧的值都在 n=s 里，锥的边比较的是两条路径。jnUnpack 正好用这些比较构造 Join a b→(n=s)。'],
    [14, '沿用联结函数的两条往返律', 'jnMergeLaw 要把整份中间数据读回来。先按 jnExtra 拆出附加的锥族，再用 jnIndPoles 固定 n、s。这时只剩联结函数的读写往返，用 jnRound 即可。反方向则把 jnEta 的函数等式送进 jnPack。'],
  ],
  '1350.8': [
    [0, '把锥族改写成新悬挂的经线', 'jnPairMap 先转换各个锥，再取出两极和原来的经线。jnOuter 接着用 jnUnpack 把经线的索引从 a 扩充到 Join a b，两极的像保持不变。'],
    [5, '把三次变换合成函数空间的等价', 'jnReadIso 说明从原函数读出锥族后能重建原函数。接着用 jnOuterIso 把锥族换成新悬挂的两极和经线，jnCloseIso 再把这些数据还原成函数。按相反次序依次取逆，就得到 jnTransform 的逆函数。'],
  ],
  '1350.9': [
    [0, '映射一条经过锥顶的路径', '从 n 沿 u 到 z，再倒走 v 到 s。jnDivMap 说明这条路径在 h 下的像，可以直接用两段的像拼出。jnLaw 把这条经锥顶的路径与原来那条边的像相比较。'],
    [3, '为什么还要比较两份等式', '先用 jnLaw 再映射，或先映射两条边再用 jnLaw，都会给出路径间的等式。jnLawMap 证明这两份等式相容。对边 e 归纳后，锥顶 z 仍未固定，jnLawMapBase 再让 z 沿 t x 回到 f x，方块才完全化为自反。'],
  ],
  '1350.10': [
    [0, '联结的两端各有一条比较路径', '把 jnPostEdge 中的 r、v 看成两次消去指定的边像，s、t 是两端的比较。要核对的方块是 ap h r * t = s * v。jnPostGlue 代入联结的粘合边，jnPostJoin 再把每个 (x,y) 对应的方块交给 jnExt。'],
    [3, '悬挂的两极可以直接取自反', '现在两端的比较都是自反。左边 ap h (k x) 后面还接着自反，jnPostSusEdge 用右单位律去掉它，再接已知的 r x。把每条经线上的方块交给 guideSusHom，就能用函数外延得到 jnPostSus。'],
  ],
  '1350.11': [
    [0, '把锥变成新悬挂的一条经线', '固定 y 后，从北极像走到 g y，再倒走南极像通往 g y 的路径。jnArc 用这条路径作新锥顶，用 jnLaw 比较每条旧经线和它。jnNet 把经线以及这些锥拼成定义在 Join a b 上的函数。'],
    [2, '后接 h 以后，三处分别要比较什么', 'jnMapCones 指定两族锥，一族先换经线再映射，另一族先映射再换经线。按下标读 jnNetMap 的三个参数。固定 x，用复合映射的计算律比较经线。固定 y，用 jnDivMap 比较经过锥顶的路径。固定 (x,y)，用 jnLawMap 核对粘合边的方块。jnNatural 再把比较延伸到整个悬挂。'],
    [5, '代入联结自身的包含映射', '把左右函数取为两个包含映射，路径取生成边 jnGen，得到从 jnDest 到 jnSource 的映射 jnUniversal。代入 jnNatural 可知，先走这条映射再走 h，与直接用 jnTransform 变换 h 的结果相同。'],
  ],
  '1350.12': [
    [0, '用恒等函数找出逆映射', '给定 g:B→A，jnPull 把 h:A→D 变成 h∘g。取 D=B，预合成的逆把 id_B 送到 f:A→B，jnLeft 证明 id_B=f∘g。再取 D=A，id_A 和 g∘f 预合成后的值相等，jnInject 利用 guideInject 消去预合成。'],
    [5, '把结论用到 jnUniversal', '预合成 jnUniversal 的效果已经由 jnRepLaw 与 jnTransform 比较过。jnPreIso 将后者的逆数据移给前者，再把两边的恒等函数代入，便得到 Join (Sus a) b 与 Sus (Join a b) 的等价。'],
  ],
  '1356.0': [
    [0, '数对上的路径究竟记录什么', '设 p 从数对 X 走到 Y。hpFst 取第一分量，ap (hpFst a b) p 给出底空间路径 q。第二分量所在的类型可能变了，所以 hpFibre 给出的是沿 q 传输后的等式。把这两项配成 hpEncode。'],
    [4, '从两项数据还原路径', 'hpDecode 直接把底空间路径和传输等式交给 guidePairEq，得到从 X 到 Y 的路径。hpRound 让终点随 p 变化，归纳到 p 自反，便能检查这次还原确实保留了原路径。'],
    [6, '什么时候投影能检测非自反环', '假设数对上的环 p 投影后自反。hpLoopSecond 记录沿投影路径传输 u 后回到 u 的证明。把投影路径换成自反时，这份证明也得一起传输，才会落在 u=u 中。若 u=u 是纯命题，就能把它与 refl u 比较。hpLoopCodeRefl 由此认出自反环的编码。'],
  ],
  '1356.3': [
    [0, '把非自反见证送进编码空间', '把 f 对环的作用记作 hzJoinLoopMap。若 f 有左逆，环的像也能恢复原环。hzJoinLiftWitness 把环及其非自反证明一起送过去，hzJoinRaise 再把同一论证用于环空间。'],
    [3, '投影前先查纤维里还剩哪种路径', 'hzProjectLoop 取编码的第一分量。若它自反，hpDetect 需要第二分量的自环构成纯命题，才能排除原环非自反。hzLiftEncoding 先把环送到数对编码里，正是为了能应用这个判据。'],
    [6, '为什么需要编码两次', '对三重环先用 hzFirstEncoding，再把所得的二重环交给 hzSecondEncoding。此时投影需要比较的是 refl u 到自身的路径。假设 s 说明 u=u 是集合，所以 s (refl u) (refl u) 恰好给出所需的唯一性。'],
  ],
  '1356.5': [
    [0, '给数对上的环编码', '从点 (x,u) 出发，底空间中的环 p 还要满足沿 p 传输 u 后回到 u。hzMarkDecode 把这两项合成数对上的环，hzMarkRestore 证明再投影到第一分量就得到原来的 p。'],
    [9, '把二维环当成编码之间的路径', '取 r:refl x=refl x 作第一分量。第二分量要把 refl u 沿 r 传输后的值与 refl u 比较，由 u=u 的命题性给出。hzMarkLiftAt 组装这两个分量，hzMarkLift 再把这条路径送入解码函数。'],
    [11, '核对提升没有丢掉原环', 'hzLiftProjection 计算刚才那条编码路径的第一投影，结果是 r。若解码后的环自反，hzRecoverLoop 用投影等式和消去律就会推出 r 自反。hzMarkReflect 把这个推论留给后面的反证。'],
  ],
  '1356.6': [
    [0, '比较标记上的两条自环', '一个标记是 (s,p)，其中 p 给每个点选一条自环，s 说明这些自环族构成集合。由 guideSetProp，第一项也是纯命题。hzMarkPairSet 用已证的数对路径编码 guideProdCode，把比较自环化成分别比较两项的路径。'],
    [6, '把自环族提升到宇宙', '函数外延把 p 拼成恒等函数的自环。逆数据的唯一性给出 hzMarkInv，使这个环能提升到恒等等价上。再应用 ua，把基点从 ua (eqvrefl a) 换成 refl a，就得到类型 a 在宇宙中的二维环。'],
    [10, '为每个标记保存可供反证的条件', 'hzPackLift 保存一个提升后的环和一条蕴含式。若提升后的环自反，提升前的环也自反。hzMarkWithLaw 把它应用到所有带标记的点。末尾的 hzMarkPiSet 用函数外延把逐点的集合性传给整个函数类型。'],
  ],
  '1356.8': [
    [0, '先在基点取得逆数据的唯一性', '标记空间 hzMarkSpace 含有类型本身，住在 U1。这里要比较它上面的函数，前面以 a:U 为参数的引理无法直接代入。先在这个宇宙层把恒等函数的左逆和右逆分别缩到恒等，hzMarkBigBiId 再把两份唯一性配在一起。'],
    [7, '把经线计算律提高到所需的宇宙层', '为了把经线映成类型路径，悬挂递归的目标是 U1，本身属于 U2。hzMarkTopMeridian 用这一层的 apd_merid 计算经线的像。等式两端都以 transconst 开头，hzMarkTopApSus 消去它，得到指定的 k z。随后 hzMarkExtend 用逆数据的唯一性补齐面分支。'],
    [15, '让经线记录一族自等价', '把第 x 条经线映成 ua (e x)，若它等于基准经线，应用 id2eqv 就得到 e x 等于 e base2。所需的自等价由 hzMarkAction 构造，每个点 t 的二维环给出面分支，逆数据从基点的恒等函数延伸而来。'],
    [24, '在带旋转的圆周处导出矛盾', '若所有经线都相等，每个 t 在这族自等价下的像就恒等于 t，消去公共的常值面便知提升后的环自反。hzReadLift 取出随环保存的证明，推出圆周上的原环也自反，与 hzMarkCircleApart 矛盾。'],
  ],
  '1356.9': [
    [0, '先算常值函数的面像', '常值函数把每条路径送到自反。沿 surf 比较这些像时，hzConstSquare 把逐条计算得到的等式放进自然性方块。消去右单位，便得到面像也自反。一般函数 f 的这个面像记为 hzMarkFace。'],
    [4, '从面像自反推出函数逐点恒定', '比较 f 与常值函数 x ↦ f base2。若 f 的面像自反，两个函数在 surf 上作用相同，hzMarkBandZero 就消去了沿面的变化。以基点处的自反为起点，用球面归纳得到每个 f x 到 f base2 的路径。'],
    [7, '把见证移到北极的环空间', '取 f 为经线族，若 surf 的像自反，所有经线就都等于基准经线，与假设矛盾。hzMarkReturn 沿基准经线作路径归纳，把非自反见证从南北极之间的路径空间移到北极的环空间。'],
  ],
  '1356.11': [
    [0, '固定被旋转的点，让旋转参数变化', '记 t 对应的自等价为 hzJoinTurn t。固定 x，函数 hzJoinEval x 把 t 送到旋转后的 x。先取 x=base。rotationAtBase 用 guideSigmaFirst 投影到函数自环，hzJoinHapply 再在 base 求值，结果正是 loop。'],
    [8, '由基点推广到每个 x', 'hzJoinEval base 把 loop 送到 loop，因此圆周归纳给出它与恒等函数的同伦。沿这个同伦搬回逆数据，得到 hzJoinAtBase。现在对 x 做圆周归纳，利用逆数据的唯一性补上环分支。'],
    [12, '由南极的目标点反求经线', '两极的纤维都选 S¹。令第 t 条经线映成 ua (hzJoinTurn t)，用 guideTransportUA 算出沿它传输正好是旋转。hzJoinChoose 给出固定 x 时 t ↦ trans hzJoinFamily (merid t) x 的逆数据，因而可以从目标点 y 找回 t。'],
  ],
  '1356.12': [
    [0, '把逐点比较合成函数的传输等式', '沿 p:x=y 要比较 l:b x→d 与 r:b y→d。对每个 u，已知 l u=r (trans b p u)。把 transconst 接在前面就能用解码圆周时的 guideArrowMove。hzJoinTrace 反向读出每个 u 的比较，hzJoinTraceLaw 核对读回的正是原证据。'],
    [6, '先让终点等于传输结果', 'hpCode 中最容易处理的终点是 trans b p u，第二项可直接取自反。hzJoinReadPath 把这条数对路径的像写成 hzJoinTrace 的值。再代入经线分支的计算律，hzJoinReadBeta 就把它化为事先给定的比较。'],
    [8, '再把终点换成指定的 v', '给定 q:trans b p u=v，沿 q 作路径归纳即可把终点换成 v。hzLiftSeam 为每条经线选好要读回的比较，hzJoinLiftBeta 核对传输终点的情形，hzJoinLiftFull 再用 hzJoinReadEnd 得到指定的 h u v。'],
  ],
  '1356.13': [
    [0, '先写清楚要从哪里映到哪里', 'hzJoinJoin 是北极纤维和南极纤维的联结，hzJoinSum 是整族的总空间。hzJoinChoices 要求固定北极纤维的 x 后，经线索引到传输结果的函数有逆。前面已经为旋转构成的族准备了 hzJoinChoose。'],
    [5, '为两端的点选择一条经线', '给定 x 和 y，pr0 (pr1 (i x)) y 用右逆给出经线索引。右逆律从 y 指向传输结果，guideSigma 要求反方向，所以对它取逆。hzJoinEdge 把经线和这条等式配成总空间中的路径，jnMake 用它定义去程。'],
    [8, '总空间中的路径怎样回到原边', '北极和南极的纤维分别送到联结的左右两侧。hzJoinPath 指定从 x 到 y 的原生成边。hzJoinBackEdge 用 hzJoinLiftFull 核对沿刚选出的经线回去，得到的确实是这条边。'],
    [13, '由一条边推到整个联结', 'hzJoinForwardEdge 和 hzJoinBackEdge 分别处理两程，guideFollowEdge 把它们接成 hzJoinBeta。对数对归纳可覆盖任意边参数 w。两端的点都不动，guideEdgeUnit 补齐恒等映射一侧的方块，交给 jnExt 就得到左逆。'],
  ],
  '1356.15': [
    [0, '从三维球面的北极进入联结', '把 S² 经 jnSphere 和 guideBoolJoin 的逆换成 Join Bool S1，外层悬挂仍以北极为基点。jnUniversal 把这个北极送到联结左侧的 North Bool。预合成的逆给出左逆，hzJoinThroughNorth 因而保留非自反性。'],
    [4, '核对两次换空间后的基点', '沿等价改变联结左因子时，基点也要跟着正向函数移动。guideSuspensionCircle 把 North Bool 送到 base，所以可以使用 hzJoinOnSusp 将见证投影到圆周悬挂的北极。最后 guideRoundSuspension 将北极送到 base2，这就是 hzHopfWitness 的基点。'],
  ],
  '1582.6': [
    [0, '先看末位不动的情况', '令 L 表示末位。permPoint 读出排列在 L 处的值。permFixed a j 把一个排列和它将 L 送到 j 的等式放在一起。若 j 就是末位，permStay 用恒等排列。'],
    [4, '怎样把新末位送到旧位置', '设旧排列把旧末位送到 x。permAdvanceMap 先交换新旧末位，再应用扩展后的旧排列。于是新末位恰好被送到旧位置 x。permAdvance 把这条等式和排列一起保存。'],
    [6, '按位置数递推', '只有一个位置时，只能用 permStay。多一个位置后，按 j 的标签分类。旧位置由上一步的排列经 permAdvance 得到，新末位仍用 permStay。'],
  ],
  '1582.7': [
    [0, '把末位的像写在排列前面', '一般地，permGraphIn 把 x 记成 (f x,(x,refl))，permGraphOut 只读回 x。从 (y,(x,p)) 出发时，沿 p:f x=y 归纳，y 回到 f x，p 回到自反。取 f=permPoint，就能按末位的像给排列分组。'],
    [5, '同组的排列怎样判等', '同组两项除了排列还各带一份末位像为 j 的证明。若值域是集合，permFiberPath 可以在对齐排列后比较这两份证明。因此 permFixedExt 只需检查两排列在每个输入上的值相同。'],
  ],
  '1582.9': [
    [0, '从左侧的像中取回元素', '若左侧输入也映到末位，单射性就会让左右标签相等，和 permApart 矛盾。已知像不是末位，permTake 便能剥去左标签，permTakePath 保证贴回标签就得到原值。两次分类都用 permRightEnd 排除右支，因为右标签里的 t 总等于 true。'],
    [8, '逆函数也留在旧位置里', '若逆函数把左侧元素送到末位，正向函数就无法将它送回。permInvRemains 排除了这种可能，因此能用同一个 permTake 定义 permReadInv。permBackPath 说明，把取出的值贴回左标签就得到原来的逆像。'],
    [11, '在大集合里验证两条逆律', '记限制后的两个函数为 p、q。要证 x=q(p x)，先给两边贴上左标签。permInsideLaw 先在大集合里用逆律，再用两次贴回标签的等式换回小集合的函数，最后消去左标签。交换两个函数便得到另一条逆律。'],
  ],
};

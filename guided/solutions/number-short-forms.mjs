// Display only. Keyed by recording name, so the guide and a standalone
// worksheet see the same line even when earlier tables were imported.
// The middle field checks the rule before showing a cue at that offset.
export const shortForms={
    bIn4:[
        [0,'hyp','先读主干 ∀x₁…x₄ (x₁∈S → … → x₄∈S → P)。#nf 保留代入时的自由变量限制。'],
        [5,'bAt4','依次代入 a、b、c、d。现在还差 p1 至 p4 的四条成员证明。'],
        [6,'bUse4','四个前件都已用完。最外层的 #rp 是最后一次代入，把 x₄ 换成 d。']
    ],
    bIn3:[
        [0,'hyp','先读成 ∀x₁x₂x₃ (x₁∈S → x₂∈S → x₃∈S → P)。代入 a 时，x₂、x₃ 还在量词下。']
    ],
    bZassocGiven:[
        [107,'vcvcvca7','固定三对坐标。把 (ab)c 的代表记为 L，这一行只用自反性写出 Z(L)=Z(L)。'],
        [108,'vcvcvc<<a8','末尾的 −1 选中最后一次出现的 L。用 p106 换成 a(bc) 的代表。']
    ],
    bZdistGiven:[
        [118,'vcvcvca7','把 a(b+c) 的代表记为 L。三个 vc 保留代表的条件，a7 给出 Z(L)=Z(L)。'],
        [119,'vcvcvc<<a8','用 p117 的数对等式只改右端，换成 ab+ac 的代表。']
    ],
    bCubeIntegerGiven:[
        [45,'vcvc.i','前两个 vc 分别保留 m、n 的条件。末尾新加的假设是 a³=2b³。'],
        [57,'vcvccdZ2','在同一反设下把整数 +2 展开成 Z((2,0))，使 p56 能与 p44 直接比较。'],
        [61,'vcvc.i','回到 m、n 的条件下，另一支直接假设 a³≠2b³。']
    ],
    bProdCoverGiven:[
        [11,'vdU','记筛选集为 D。展开 k∈(Q∖D)∪D，得到 k∈Q∖D 或 k∈D。'],
        [12,'v.i','暂设 k 在并集中，目标是 k∈Q。'],
        [15,'vc.i','第一支取 k∈Q∖D，补集的成员条件里已有 k∈Q。'],
        [20,'vc.i','第二支取 k∈D，用 p6 推出 k∈Q。'],
        [41,'.ext','取两集合 (Q∖D)∪D 和 Q。p40 已给出任意 k 的成员等价式。']
    ],
    bProdOrderGiven:[
        [16,'.i','假设候选下集有最大元，即存在内点 x，使每个内点 y 都满足 x≥y。'],
        [30,'cvcvcd>=','保留最大元 x 和更大内点 t 的条件。d>= 只把 x≥t 换成 t≤x。'],
        [33,'cvcvc.m','p31 给出 t≤x，p32 给出 ¬(t≤x)。由矛盾推出“没有最大元”。'],
        [36,'c.m','p35 已消去 x 和 t，结论只与原来的最大元假设冲突。'],
        [37,'.i','另一支直接假设没有最大元，供下一行按两种情形合并。']
    ],
    bScaleAllGiven:[
        [1,'.i','把 p0 整条乘法判据记作 P。这一行只有 P→P，下一行再用 p0。']
    ],
    bRootInductGiven:[
        [65,'vcc.i','记下一格为 g=0+(x+1)/(n+1)。已知 g²≤b，暂设 ¬(g²≤a)。'],
        [73,'vccc.Erp','把 g 填入存在式。p72 已证明 g∈Q、0≤g、a<g²≤b。']
    ],
    bRootForwardGiven:[
        [43,'cvcvc.i','固定两个非负内点 m、n。第一支直接取 z≤mn。'],
        [44,'cvcvc.i','第二支假设 mn≤z，与乘积见证要求的 z<mn 冲突。']
    ],
    bRootReverseGiven:[
        [39,'cvc.Erp','先取内层 n=t。外层因子也已写成 t，故所需的比较是 z<t²。'],
        [41,'cvc.Erp','再取外层 m=t。p40 已经提供了内层存在式。']
    ],
    bDivUpperGiven:[
        [72,'cvcvc.i','固定 m、n，已有 k<mn<1。末尾才是新反设 1≤k。'],
        [77,'cvcvccd|','只看末尾的 1≤mn 和 mn≤1。p56 排除了前者，p86 就能取后者。'],
        [100,'cvcvc.i','另一支假设 ¬(1≤k)。p101 合并两支，随后撤去 n 和 m。']
    ],
    bDivShrinkGiven:[
        [134,'vc.Erp','把 t 放在倒数下集一侧，取 n=t。p133 已给出 k<st 及两个因子的条件。'],
        [136,'vc.Erp','再把 s 放在原分割一侧，取 m=s。p135 给出所需的内层存在式。']
    ],
    bDivOneUpperGiven:[
        [69,'cvcvcd|','对 1≤n 或 n≤1 用析取定义。n 是 1r 的内点，故能排除前者。'],
        [82,'cvcvcd|','这次比较 mn 和 k。见证条件排除了 mn≤k，因此能取 k≤mn。']
    ],
    bConstIndexGiven:[
        [24,'.Erp','末尾的 n 0 指定起点为 0。两个有序对的第二坐标都等于 m。']
    ],
    bRecipIndexGiven:[
        [19,'vc.Erp','末尾的 n k 表示取 n=k。量词里的 u、v 和两个项值都保留，起点对所有尾项相同。']
    ],
    bLimProperGiven:[
        [23,'vcdE!','在选出的 n 下展开“第 n 项唯一存在”。只需其中的存在性，就能取出项值。']
    ],
    bLimOrderGiven:[
        [49,'cvcvcd>=','x 是假设的最大元，t 是更大的内点。这里只展开 x≥t ⇔ t≤x。']
    ],
    bLimCrossGiven:[
        [26,'cvcc.i','已假设网格从不跨出 r。再设第 x 格在 r 内，下一格在 r 外，便能用 x 作越界见证。']
    ],
    bLimSampleGiven:[
        [23,'vc.Erp','已知第 k 格在内、下一格在外。先用 k 见证格号 i。'],
        [26,'vc.Erp','再把第 k 格的值 s+k/(n+1) 填入 c。前一次取格号，这一次取有理数。']
    ],
    bLimOnlyGiven:[
        [40,'vcvc.<=s','两组长条件只用来固定格号 i、j。对 i≤j 和 j≤i 用自然数反对称性。']
    ],
    bLimFirstGiven:[
        [14,'.Erp','取轮号 j=0，说明 a 确实来自允许的轮次。'],
        [16,'vv.i','任取轮号 j≤0 及该轮左端点 d，接下来只需证 d≤a。'],
        [21,'vvc.0+','保留 p16 的候选条件。先把 0+j 写成 j。'],
        [24,'vvc.<=+','0≤0+j 与 p22 合用便得到 0≤j。'],
        [28,'vvc.<=s','用反对称性把 j≤0 和 0≤j 合成 j=0。']
    ],
    bLimPastGiven:[
        [11,'vv.i','任取第 j 轮左端点 d，轮号限制改为 j≤S(x)。'],
        [16,'vvc.i','第一支取 j≤x。旧最大值 a 已经覆盖这一轮。'],
        [28,'vvc.i','第二支取 ¬(j≤x)。自然数中 x 与 S(x) 之间没有别的轮号。'],
        [40,'vvcc.<=s','用 j≤S(x) 和 S(x)≤j 确认 j=S(x)，再用新一轮左端点的唯一性。']
    ],
    bLimUpperGiven:[
        [12,'vcvv.i','设 t 是 a、b 的共同上界。任取第 j 轮左端点 d，其中 j≤S(x)。'],
        [18,'vcvvc.i','旧候选满足 d≤a，接下来用 a≤t。'],
        [50,'vcvvc.i','新候选满足 d=b，直接代入 b≤t。']
    ],
    bLimAppendGiven:[
        [36,'.Erp','取 j=S(x)，证明新左端点 b 也是扩大范围后的候选。'],
        [73,'c.Erp','在 a≤b 这支选 c=b。p72 同时给出 b 能取到、所有候选都不超过 b。'],
        [89,'c.Erp','在 b≤a 这支改选 c=a。与 p73 比较，存在式相同，末尾换了见证。']
    ],
    bLimBestGiven:[
        [2,'hyp','若 a 是第 0 到第 x 轮的最大值，b 是第 S(x) 轮的左端点，则扩大后的范围仍有最大值。'],
        [16,'vc.Erp','对第零轮的最大值存在式，选 c=a。'],
        [20,'vc.i','归纳假设 P(x) 只说截至第 x 轮有最大值，此时还没有选定它。'],
        [21,'vccapn2','长前件沿用 p20。apn2 只负责从 x∈N 推到 S(x)∈N。'],
        [54,'apn5','归纳谓词 P(w) 是“第 0 到第 w 轮有最大值”。p18 是起点，p53 是归纳步。']
    ],
    bLimGraphGiven:[
        [4,'vd{@|}','筛选条件读作“第二坐标是截至第一坐标的最大值”。别漏掉 z∈N×Q。']
    ],
    bLimRowGiven:[
        [19,'vv.i','反向假设 n∈N、t∈Q，且 t 是截至第 n 轮的最大值。目标是 (n,t)∈l。']
    ],
    bLimRiseGiven:[
        [35,'vvvvcbUse4','p27 和 p12 给出 v∈N 与 u≤v。p28、p29 分别说明 a、b 是截至这两轮的最大值，故 a≤b。']
    ],
    bLimTotalGiven:[
        [33,'vcvc.Erp','给定 n，用前段最大值 c 见证 q。p32 已证明 c∈Q 且 (n,c)∈l。']
    ],
    bLimTailGiven:[
        [30,'vcvv.i','固定同一个左端点 c，任取自然数 u、v，假定 u≥n 且 v≥n。']
    ],
    bLimReverseGiven:[
        [6,'vca7','把由 s 筛出的图像记作 G。自反性给出 G=G。'],
        [7,'vc.Erp','两个筛选式都是 G。前一个在条件 l=G 里，后一个是代入 l 的见证，得到 G=G ⇒ ∃l(l=G)。']
    ]
};

// Notes belong to the recorded argument, wherever it first appears in the
// continuous guide. Keep them after the original explanation in both views.
export const worksheetReadings={
    bIn4:'例如把同一个数对 (c,d) 与自己比较，四项依次是 c、d、c、d。p0 里的 #nf 限制哪些名字不能自由出现，p5 的四层 #rp 依次把这四项代入结论。p6 用掉成员条件后，代入顺序仍然不变。',
    bZassocGiven:'记左、右两种括号算出的数对为 L、R。p102 和 p105 各证一个坐标相等，p106 合成 L=R。p107 那一长串只是在写 Z(L)=Z(L)，供 p108 把右边换成 Z(R)。',
    bZdistGiven:'记先加后乘得到的数对为 L，分别相乘再相加得到的数对为 R。p113、p116 对应两个坐标。p117 得 L=R，p118 写 Z(L)=Z(L)，p119 只替换右边。这样就能接上 p80 与反向的 p106。',
    bookNumber2791:'把 a 这份写成 A/B、C/D，把 b 这份写成 A′/B′、C′/D′。目标是 (AD+BC)B′D′=BD(A′D′+B′C′)。p64 处理 AD 那一项，p72 处理 BC 那一项，p85 才把两项相加。',
    bRatSolveGiven:'记 t=(x−y)+x。p13 得 y+(x−y)=x，p19 接上 x+x=y+w，得到 y+t=y+w。p23 消去共同加数 y，得到 t=w。',
    bRatWitnessGiven:'命令中的 Pr1(#t)、Pr2(#t) 分别是 u、v。p31 验证两份相加的结果，p36 把它用回原方程。p37 末尾的 x 和分数指明用哪个值见证 x，p39 消去代表 #t。',
    bRatReversePairGiven:'p60 确认 ef≤0，p67 反转次序。这时四个因子仍按原来的交叉积排列。p91 只调整因子的配对，p92、p93 把结果读作 yz≤xz。',
    bPrMinimalGiven:'归纳目标是 h∣an ⇒ d∣n。p34 处理 n=0。正数分支中，p101 排除 n≤r，才允许在 p105 对 r 用归纳假设。p112 把 d∣(r+d) 换回 d∣n。',
    bCubeIntegerGiven:'p27 和 p30 各保留两条等式，分别读作 a²=m、a⁶=m³ 和 b²=n、b⁶=n³。这里把自然数写成了相应的整数。p45 才假定 a³=2b³，p49 把这条等式与自身相乘。',
    bRsumPairGiven:'p65 和 p103 的结论可以分开读。前者说任意有理数 w≤k 都能写成和，后者说至少有一个比 k 大的和。p105 再把它们与 k∈Q 合在一起。',
    bRdiffPairGiven:'这里 n 是第二个分割的外点。p50 确认 n+w≤m，p60 得 n+w∈u，p68 用这对点见证 w 入集。另一半在 p105 得到一个比 k 更大的差。',
    bProdCoverGiven:'记题设筛选出的集合为 D，记 (Q∖D)∪D 为 U。p8 先证 D⊆Q。p26、p39 分别给出 k∈U ⇒ k∈Q 和反向蕴含，p42 才得到 U=Q。',
    bProdOrderGiven:'把题设的筛选集记作 D。p16 的长假设只说 D 有最大元。p17 取出这个 x，p24 又取出一个更大的内点 t。p31 与 p32 对同一对点给出相反判断。',
    bProdCutGiven:'记候选分割为 D。p11 至 p15 依次给出非空、非全体、覆盖、严格分离和无最大元。p20 将 D 代入实数判据，p21 才补上 D⊆Q，所以 p23 可以由右向左推出 D∈R。',
    bScaleCommonGiven:'两个分支可以对照着读。p82 把 i 的上界改成 dn，p97 把上界相加，p132 用 d 和 n+e 见证入集。另一支保留 i<mn，改动 j 的上界，p165 得 i+j<m(n+e)，p196 用 m 和 n+e 作证。',
    bRootStepGiven:'命令里把当前点写作 u，步长 h=1/(n+1)，B=a+1。p118 和 p143 合起来是 0≤u+(u+h)≤B+(B+1)。p158 得 h·(u+(u+h))≤b−a。p167 把加回 u² 的结果写成 (u+h)²≤b。',
    bRootInductGiven:'把第 x 个格点记为 g(x)=0+x/(n+1)。p60 已有 0≤g(S(x)) 且 g(S(x))²≤b。p65 假设它的平方超过 a，p73 正好能用这个新格点作见证。矛盾让 p79 得到归纳所需的较强上界 a。',
    bRootForwardGiven:'用 D 表示由 u 筛出的候选平方根。p42 至 p49 只为把 z<mn 写成 z≤mn。p55 由此得到 z∈u，p56、p57 便能依次撤去 n、m。',
    bRootReverseGiven:'p34 得 t 属于候选平方根。p35 把同一行用两次，因为乘积定义要求两个成员证明。p39、p41 从内向外依次用 t 代入 n、m，p49 得到 z 属于乘积。',
    bRootMulGiven:'记 A=√u·√v，B=√(uv)。p43 证 z∈A ⇒ z∈B，p51 证 z∈B ⇒ z∈A。p52 先把两个方向合成逐点等价，p54 才能用外延性得到 A=B。',
    bQuadAddGiven:'把 Q2R(a)+Q2R(b)·√2 记成 F(a,b)。p31 是 F(a,b)+F(c,d)=F(a+c,b+d)。p32、p33 证明这两个新系数都在 Q 中，p34 才能用它们见证入集。',
    bQuadMultiplyGiven:'把 Q2R(a)+Q2R(b)·√2 记成 F(a,b)。p38 合并常数项，p49 合并 √2 的系数。p54 就是 F(a,b)F(c,d)=F(ac+(bd)·2,ad+bc)。',
    bDivUpperGiven:'设倒数下集为 D。在 m∈u、n∈D 这支，p72 暂设 1≤k。由 p56 的 mn<1 得 mn≤1，再接上反设，p97 就得到 mn≤k，与 p47 矛盾。',
    bDivShrinkGiven:'p123 已经把 t 放进倒数下集。p127 将 k<ts 改成 k<st，让因子顺序与分割顺序一致。p134、p136 的末尾依次是 n t、m s，表示取 n=t、m=s。',
    bQuadVanishGiven:'两次取逆元的目的不同。p30 得 (at)²=2，这时 bt=1，故 p40 排除了 b≠0。p80 得 a=0，这次用的是 at=1，p83 撤去反设后便能与 p40 合并。',
    bRecipIndexGiven:'可把长条件读成 T(n)，“任取 u、v≥n，两项之差的平方都不超过 e”。p18 已得 k∈N 且 T(k)。p19 末尾的 n k 把 k 填进存在式，p21 消去临时名字 k。',
    bLimFirstGiven:'记第 j 轮越界前的最后一个内点为 cⱼ。第零轮的候选 a=c₀ 已经取到。还要证明它是上界，故从 p16 起任取 j≤0 的候选 d，再用 j=0 和同一轮的唯一性证明 d=a。',
    bLimAppendGiven:'把“c 是第 0 到第 x 轮所有左端点的最大值”记成 M(x,c)。p73 和 p89 输入的是同一个目标 ∃c M(S(x),c)。若 a≤b 用 b 作证，若 b≤a 用 a 作证。p91 合并两支，p92 用可比性完成这一步。',
    bLimBestGiven:'记 M(x,c) 表示 c 是前 x+1 轮左端点的最大值，P(x) 表示 ∃c M(x,c)。p18 给出 P(0)。p20 假设 P(x)，p51 得 P(S(x))。p52、p53 撤去 b、a 后，p54 的 apn5 才能对 P 作归纳。',
    bLimGraphGiven:'记 M(n,t) 表示 t 是第 0 到第 n 轮左端点的最大值。把筛选式读作 G={z∈N×Q | M(Pr1(z),Pr2(z))}。p0 给出 l=G，p4 只展开成员条件，p5 把条件换回 l。',
    bLimRowGiven:'记 M(n,t) 表示 t 是截至第 n 轮的最大值。p11 已把两个投影换成 n 和 t。p18、p27 分别证明以下等价式的两个方向，(n,t)∈l ⇔ n∈N 且 t∈Q 且 M(n,t)。',
    bLimRiseGiven:'把“a 是截至第 u 轮的最大值”写作 M(u,a)。p28、p29 只留下 M(u,a)、M(v,b)，再把 p12 的 u≤v 交给 p35。录制式虽长，结论只有 p39 的 Rising(l)。',
    bLimBandGiven:'取 h=1/(n+1)。p41 用第 n 轮也是前 u+1 轮之一，得到 c≤b。p55 用 c+h 是外点，排除 c+h≤b。p62 合并两端，给出 b∈Q 且 c≤b≤c+h。',
    bLimTailGiven:'p29 把所有尾项放在同一个区间，p30 才引入 u、v。p49 得到的平方误差只含 e 和项值，p50 因而可以撤去区间左端点 c。',
    bLimReverseGiven:'记由起点 s 定出的图像为 G。p6 只证 G=G，p7 在 ∃l(l=G) 中取 l=G。p16 已经得到题设要求的存在式，故 p17、p18 可以先后消去 l、s。'
};

export function withWorksheetReadings(parts){
    return parts.map(part=>{
        const name=part.commands.at(-1).match(/^m (\w+)$/)?.[1];
        const note=worksheetReadings[name];
        return note&&!part.why.endsWith(note)?{...part,why:part.why+note}:part;
    });
}

// Hold the tower T, choice graph g and relation rr fixed. Each table
// exposes exactly the conditions used in that part of the order proof.
export function towerOrderSheets(minimum,closed,chain,cover,criterion){
    const pair='(a@W)&(b@W)', both='Rel(a,rr,b)&Rel(b,rr,a)';
    const distinct=`a b ${pair} ${both} ~(a=b)`;
    const before='(VK:((K@T)>((b@K)>(a@K))))';
    const avoid='{h@T|(~(a@h))}';
    const chosen=`(A@${avoid})&(Et:(((p@{z1@W|~(z1@A)})&({z1@W|~(z1@A)}@t))&((p@t)&(t@g))))`;
    const sheets=[];
    function record(name,title,why,hypotheses,passages){
        const commands=hypotheses.map(h=>'hyp '+h), groups=[];
        for(const [title,why,steps] of passages){
            groups.push({start:groups.length?commands.length:0,title,why});
            for(const step of steps.trim().split(/\s*;\s*|\n\s*/))commands.push('d '+step);
        }
        commands.push('m '+name);
        sheets.push({title,why,commands,groups});
    }
    record('towerNewPoint','找出新添的点',
        '若 a 原来不在 K 中，添上 p 后才出现，a 就只能是 p。记下这个判据，比较两个同时出现的点时要各用一次。',['~($a@$K)','$a@($KU{$p})'],[
        ['从二元并集中排除旧成员','由 a∈K∪{p} 得 a∈K 或 a∈{p}。d| 把它写成 a∉K→a∈{p}，单集的成员判据就给出 a=p。',
            `dU $a $K {$p}; <<.<>1 2 1; <:d|,<.<>1 3; mp 4 0; d{.} $a $p; <<.<>1 6 5`]
    ]);
    record('towerCompare','从集合的包含次序比较两个点',
        '记 L(a,b) 为每个含 b 的塔成员也含 a。要证 L(a,b) 或 L(b,a)，只用到塔成员按包含关系成链。',[chain],[
        ['假设 L(a,b) 不成立','若 L(a,b) 成立，直接取析取左支。否则要证明 L(b,a)。取 K∈T，设 a∈K，暂时再假定 b∉K。',
            `vv.i a b ${before}; vvc.|1 1 (VK:((K@T)>((a@K)>(b@K)))); vv.i a b ~${before}; vvc<a6 3 K; vvcv<a1 4 K@T
            vvcv.i a b ~${before} K K@T; vvcvc<a1 5 a@K; vvcvc<a1 6 a@K; vvcvc.i a b ~${before} K K@T a@K
            vvcvcc<a1 8 ~(b@K); vvcvcc<a1 9 ~(b@K); vvcvcc.i a b ~${before} K K@T a@K ~(b@K)`],
        ['考察任意含 b 的塔成员 K2','若能从 b∉K 推出每个含 b 的 K2 都含 a，就得到了刚刚否定的 L(a,b)。注意 K 与 K2 的角色不同。',
            `vvcvccc<a6 10 K2; vvcvccc<a6 11 K2; vvcvccc<a6 12 K2; vvcvcccv<a1 13 K2@T; vvcvcccv<a1 14 K2@T
            vvcvcccv<a1 15 K2@T; vvcvcccv.i a b ~${before} K K@T a@K ~(b@K) K2 K2@T; vvcvcccvc<a1 16 b@K2
            vvcvcccvc<a1 17 b@K2; vvcvcccvc<a1 18 b@K2; vvcvcccvc<a1 19 b@K2
            vvcvcccvc.i a b ~${before} K K@T a@K ~(b@K) K2 K2@T b@K2`],
        ['把链的条件用于 K 与 K2','从 T⊆G 得 K2∈G。展开 G 的成员条件，它可以和 T 的任何成员比较，特别是 K。',
            `<a6 0 a; v<a6 25 b; vv<a1 26 ~${before}; vvc<a6 27 K; vvcv<a1 28 K@T; vvcvc<a1 29 a@K
            vvcvcc<a1 30 ~(b@K); vvcvccc<a6 31 K2; vvcvcccv<a1 32 K2@T; vvcvcccvc<a1 33 b@K2
            vvcvcccvcc<<book657L9 34 23
            vvcvcccvcc:vd{@|},<a4 a b ~${before} K K@T a@K ~(b@K) K2 K2@T b@K2 j j K2 T (VD:((D@T)>((D<j)|(j<D))))
            vvcvcccvcc<<.<>1 36 35; vvcvcccvcc.&2 37; vvcvcccvcc<a4 38 K; vvcvcccvccmp 39 20`],
        ['逐一考虑两个包含方向','若 K⊆K2，则 a∈K2。若 K2⊆K，则 b∈K，与假设冲突。合并两支得到 L(a,b)，.a31 由此排除 b∉K，得到 L(b,a)。',
            `vvcvcccvcc<a1 21 K<K2; vvcvcccvcc.i a b ~${before} K K@T a@K ~(b@K) K2 K2@T b@K2 K<K2
            vvcvcccvccc<<book657L9 42 41; vvcvcccvcc<a1 22 K2<K; vvcvcccvcc<a1 24 K2<K
            vvcvcccvcc.i a b ~${before} K K@T a@K ~(b@K) K2 K2@T b@K2 K2<K; vvcvcccvccc<<book657L9 46 45
            vvcvcccvccc.m 47 44 a@K2; vvcvcccvcc.|m 43 48; vvcvcccvccmp 49 40; vvcvccc.Vcn 50 K; vvcvcc<<.a31 51 7
            vvc.|2 52 ${before}; vv.m2 2 53`]
    ]);
    record('towerTotal','把两点的比较写回关系',
        '用 rr(a,b) 简记 Rel(a,rr,b)。根据关系的成员判据，rr(a,b) 与 L(a,b) 等价。',[chain,criterion],[
        ['在 W 中取 a 和 b','塔成员成链给出 L(a,b) 或 L(b,a)。从 a、b 都属于 W 取出两项归属，准备把它们代入关系判据。',
            `towerCompare 0; vv.i a b ${pair}; vvc.&1 3; vvc.&2 3; vv<a1 2 ${pair}; <a6 1 a; v<a6 7 b
            vv<a1 8 ${pair}`],
        ['一次替换析取的两支','分别按 a、b 和 b、a 的顺序代入。用 .<>r| 合并两个互推，得到 rr(a,b) 或 rr(b,a)。',
            `vvc<a4 9 a; vvc<a4 10 b; vvcmp 11 4; vvcmp 12 5; vvc<a4 9 b; vvc<a4 14 a; vvcmp 15 5; vvcmp 16 4
            vvc.<>r| 13 17; vvc<<.<>2 18 6`]
    ]);
    record('towerAvoidAdd','添点后仍可避开 a',
        '若 rr(a,b) 和 rr(b,a) 同时成立，a、b 在塔中总一起出现。假设 a≠b，考虑只由不含 a 的塔成员组成的族 M。能否只添一个点就让这两个点同时出现？',[closed,criterion],[
        ['保留两个关系方向','取 a、b∈W，并假设 rr(a,b) 与 rr(b,a) 都成立。把 a、b 依次代入关系判据。',
            `vv.i a b ${pair}; vvc.&1 2; vvc.&2 2; <a6 1 a; v<a6 5 b; vv<a1 6 ${pair}; vvc.i a b ${pair} ${both}
            vvc<a1 7 ${both}; vvcc<a4 9 a; vvcc<a4 10 b; vvc<a1 3 ${both}; vvccmp 11 12; vvc<a1 4 ${both}
            vvccmp 13 14`],
        ['先取出两条全称式','p17 说明含 b 就含 a，p23 说明含 a 就含 b。前一条将用于添点前的集合，后一条将用于添点后的集合。',
            `vvcc.&1 8; vvcc<<.<>1 15 16; vvcc<a4 9 b; vvcc<a4 18 a; vvccmp 19 14; vvccmp 20 12; vvcc.&2 8
            vvcc<<.<>1 21 22`],
        ['取 M 中的 A 和选出的点 p','令 M={h∈T∣a∉h}。从 A∈M 得 A∈T。p 是从 W∖A 里选出的点。',
            `vvcc.i ${distinct}; vvccc<a6 24 A; vvcccv<a6 25 p; vvcccvv<a1 26 ${chosen}
            vvcccvv.i ${distinct} A p ${chosen}; vvcccvvc.&1 28; vvcccvvc.&2 28
            vvcccvvc:vd{@|},<a4 ${distinct} A p ${chosen} h h A T ~(a@h); vvcccvvc<<.<>1 31 29; vvcccvvc.&1 32`],
        ['先确认添点后的集合仍在塔中','把塔的添点条件用于 A 和 p，得到 A∪{p}∈T。只有这样，才能在新集合中使用 p23。',
            `<a6 0 a; v<a6 34 b; vv<a1 35 ${pair}; vvc<a1 36 ${both}; vvcc<a1 37 ~(a=b); vvccc<a6 38 A
            vvcccv<a6 39 p; vvcccvv<a1 40 ${chosen}; vvcccvvc.&1 41; vvcccvvc.&2 42; vvcccvvc<a4 43 A
            vvcccvvc<a4 44 p; vvcccvvc.& 33 30; vvcccvvcmp 45 46`],
        ['添点前 b 也不在 A 中','从 A∈M 取出 a∉A。将 p17 用在 A 上，取逆否便有 b∉A。假设 a 在 A∪{p} 中，再将 p23 用于这个集合。',
            `vvcccvvc.&2 32; vvcc<a1 17 ~(a=b); vvccc<a6 49 A; vvcccv<a6 50 p; vvcccvv<a1 51 ${chosen}
            vvcccvvc<a4 52 A; vvcccvvcmp 53 33; vvcccvvc<<.a30 54 48
            vvcccvvc.i ${distinct} A p ${chosen} a@(AU{p}); vvcc<a1 23 ~(a=b); vvccc<a6 57 A; vvcccv<a6 58 p
            vvcccvv<a1 59 ${chosen}; vvcccvvc<a1 60 a@(AU{p}); vvcccvvcc<a4 61 AU{p}`],
        ['两个新成员只能是同一个点','此时 b 也在 A∪{p} 中。两次用新点判据得到 a=p 和 b=p，与 a≠b 冲突。因此 a 仍未出现，新集合属于 M。',
            `vvcccvvc<a1 47 a@(AU{p}); vvcccvvccmp 62 63; vvcccvvccmp 64 56; vvcccvvc<a1 48 a@(AU{p})
            vvcccvvcctowerNewPoint 66 56; vvcccvvc<a1 55 a@(AU{p}); vvcccvvcctowerNewPoint 68 65; vvcccvvcc.=s 69
            vvcccvvcc.=t 67 70; vvcccvvc<<.a30 71 27
            vvcccvvc:vd{@|},<a4 ${distinct} A p ${chosen} h h AU{p} T ~(a@h); vvcccvvc.& 47 72
            vvcccvvc<<.<>2 73 74`]
    ]);
    record('towerAvoidUnion','避开 a 的条件对任意并封闭',
        '令 M={h∈T∣a∉h}。若 H⊆M，那么 ⋃H 仍不含 a。这一步与 b 和关系 rr 无关。',[closed],[
        ['先证 ⋃H 是塔成员','每个 M 中的集合都在 T 中。由 H⊆M⊆T 和塔对并集的封闭性，得到 ⋃H∈T。',
            `<a6 0 a; vv.i a H H<${avoid}; vvcv.i a H H<${avoid} B B@${avoid}
            vvcvc:vd{@|},<a4 a H H<${avoid} B B@${avoid} h h B T ~(a@h); vvcvc<<.<>1 4 3; vvcvc.&1 5
            vvcd< a H H<${avoid} ${avoid} B T; vvc<<.<>2 7 6; vvc<<book657L10 2 8; v<a6 1 H; vv<a1 10 H<${avoid}
            vvc.&2 11; vvc<a4 12 H; vvcmp 13 9`],
        ['若并集中出现 a','按并集定义，应当有 B∈H 且 a∈B。把 B∈H 和 H⊆M 合起来，得到 B∈M。',
            `vvc:vd{@|},<a4 a H H<${avoid} h h Union(H) T ~(a@h); vvc<a1 2 a@Union(H)
            vvc.i a H H<${avoid} a@Union(H); vvccdUnion a H H<${avoid} a@Union(H) a B H; vvcc<<.<>1 18 17
            vvcc<a6 16 B; vvccv<a1 20 (B@H)&(a@B); vvccv.i a H H<${avoid} a@Union(H) B (B@H)&(a@B); vvccvc.&1 22
            vvccvc.&2 22; vvccvc<<book657L9 21 23`],
        ['用 B 的成员条件排除这个见证','B∈M 给出 a∉B，与 a∈B 矛盾。消去 B 后得到 a∉⋃H，合入 ⋃H∈T 就能得到 ⋃H∈M。',
            `vvccvc:vd{@|},<a4 a H H<${avoid} a@Union(H) B (B@H)&(a@B) h h B T ~(a@h); vvccvc<<.<>1 26 25
            vvccvc.&2 27; vvccvc.m 24 28 ~({}={}); vvcc.Emp 29 19; vvcc.Ee 30; vvc.ni a H H<${avoid} {}={}
            vvca7 a H H<${avoid} {}; vvcmp 32 33; vvc<<.a30 31 34; vvc.& 14 35; vvc<<.<>2 15 36`]
    ]);
    record('towerEqual','总是同时出现的两点相等',
        '两向关系同时成立时，假设 a≠b 就能证明避开 a 的子族 M 也是塔。最小塔 T 的每个成员便都落在 M 里，这与 T 覆盖 W 冲突。',[minimum,closed,cover,criterion],[
        ['空集属于 M','从塔条件取得 ∅∈T。空集不含 a，因而也满足 M 的筛选条件。',
            `vv.i a b ${pair}; vvc.&1 4; vvc<a1 5 ${both}; vvccc:vd{@|},<a4 ${distinct} h h {} T ~(a@h)
            vvcccd{} ${distinct}; vvccc<a4 8 a; .&1 1; .&1 10; <a6 11 a; v<a6 12 b; vv<a1 13 ${pair}
            vvc<a1 14 ${both}; vvcc<a1 15 ~(a=b); vvccc.& 16 9; vvccc<<.<>2 7 17`],
        ['合成塔的三条条件','引用避开 a 的添点和取并引理。将变量名依次对齐到 y0、z 和 F，和空集这一项合起来，p34 给出 M 是塔。',
            `<a6 1 a; v<a6 19 b; vv<a1 20 ${pair}; vvc<a1 21 ${both}; vvcc<a1 22 ~(a=b); towerAvoidAdd 1 3
            towerAvoidUnion 1; v<a6 25 b; vv<a1 26 ${pair}; vvc<a1 27 ${both}; vvcc<a1 28 ~(a=b); vvccc.Vcn 24 y0
            vvcccv.Vcn 30 z; vvccc.Vcn 29 F; vvccc.& 18 31; vvccc.& 33 32`],
        ['把最小性用于 M','任取 D∈T。按最小塔的定义，D 属于每一个塔，特别属于 M。因此 T⊆M。',
            `vvcccv.i ${distinct} D D@T; <a6 0 a; v<a6 36 b; vv<a1 37 ${pair}; vvc<a1 38 ${both}; vvcc<a1 39 ~(a=b)
            vvccc<a6 40 D; vvcccv<a1 41 D@T; vvcccvc<a4 42 D; vvcccvc<<.<>1 43 35; vvcccvc.&2 44
            vvcccvc<a4 45 ${avoid}; vvccc<a6 34 D; vvcccv<a1 47 D@T; vvcccvcmp 46 48
            vvcccd< ${distinct} T D ${avoid}; vvccc<<.<>2 50 49`],
        ['塔的并不能同时包含又避开 a','由 T⊆T 得 ⋃T∈T，故 ⋃T∈M。如果 a≠b，就有 a∉⋃T。但 a∈W 且 W⊆⋃T，必有 a∈⋃T。因此 a=b。',
            `vvcccbook657L12 ${distinct} T; vvccc.&2 23; vvccc<a4 53 T; vvcccmp 54 52; vvccc<<book657L9 51 55
            vvccc:vd{@|},<a4 ${distinct} h h Union(T) T ~(a@h); vvccc<<.<>1 57 56; vvccc.&2 58; <a6 2 a; v<a6 60 b
            vv<a1 61 ${pair}; vvc<a1 62 ${both}; vvcc<<book657L9 63 6; vvcc<.ni 64; vvcc<<.a31 59 65`]
    ]);
    record('towerTransitive','同一塔成员中的两次蕴含',
        '若 rr(a,b)、rr(b,c) 成立，就在同一个 K∈T 中从 c∈K 推出 b∈K，再推出 a∈K。',[criterion],[
        ['为三个点准备归属条件','在 W 中取 a、b、c，拆出两个关系。先把 a、b 放进关系的成员判据。',
            `<a6 0 a; v<a6 1 b; vvv.i a b c (${pair})&(c@W); vvvc<a1 3 Rel(a,rr,b)&Rel(b,rr,c)
            vvvc.i a b c (${pair})&(c@W) Rel(a,rr,b)&Rel(b,rr,c); vvvcc.&1 4; vvvcc.&1 6; vvvcc.&2 6; vvvcc.&2 4
            vv<a6 2 c; vvv<a1 10 (${pair})&(c@W); vvvc<a1 11 Rel(a,rr,b)&Rel(b,rr,c); vvvcc<a4 12 a; vvvcc<a4 13 b
            vvvccmp 14 7`],
        ['将两条蕴含接在同一层量词下','p18 给出 b∈K→a∈K，p24 给出 c∈K→b∈K。对同一 K 和同一前件 K∈T，在其下用 .t 接成 c∈K→a∈K。再把这条判据写回 rr(a,c)。',
            `vvvccmp 15 8; vvvcc.&1 5; vvvcc<<.<>1 16 17; vvvcc<a4 12 b; vvvcc<a4 19 c; vvvccmp 20 8; vvvccmp 21 9
            vvvcc.&2 5; vvvcc<<.<>1 22 23; vvvccvc.t 24 18; vvvcc<a4 13 c; vvvccmp 26 7; vvvccmp 27 9
            vvvcc<<.<>2 28 25`]
    ]);
    record('towerOrder','合成序关系',
        '序的定义要求 rr(a,b) 与 rr(b,a) 同时成立恰好等价于 a=b。已有从两向关系到相等的证明，反向可直接用两点可比。',[minimum,closed,chain,cover,criterion],[
        ['从 a=b 恢复两个方向','把可比性中的 a 都换成 b，两支都成为 rr(b,b)。用 .|i 消去重复项，再分别把第一个、第二个 b 换成 a。',
            `towerTotal 2 4; towerEqual 0 1 3 4; vvc.i a b ${pair} a=b; vvc<a1 5 a=b; vvcc<<a8 7 8 0; vvcc.|i 9
            vvcc.=s 7; vvcc<<a8 11 10 1; vvcc<<a8 11 10 -1; vvcc.& 12 13`],
        ['核对序的定义','将相等与两向关系的互推配上可比性，再合入传递性。把 W 和 rr 代入 dOrder，便得到 Order(W,rr)。',
            `vvc.<> 6 14; vvc.& 5 15; towerTransitive 4; dOrder; <a4 18 W; <a4 19 rr; .& 16 17; <<.<>2 20 21`]
    ]);
    return sheets;
}

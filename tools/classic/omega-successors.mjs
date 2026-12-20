// 668. G(i,v) says some set of pairs records v at i. Neither the set
// nor its domain needs to be unique. apn3 and apn4 have no N premise.
const trace=(i,v)=>`Vg:((0,g)@t>g=omega)&Vj:Vz:((S(j),z)@t>Eq:((j,q)@t&z=qU{q}))&(${i},${v})@t`;
const entry=(i,v)=>`${i}@N&Et:(${trace(i,v)})`;
const only=(i,a)=>`Vv:(${entry(i,'v')}>v=${a})`;
const indexed=y=>`i@N&(${entry('i',y)})`;

// The offsets are the actual starts of the arguments, including hypotheses.
function page(title,why,program,notes=[]){
    const commands=program.trim().split(/\s*;\s*|\n\s*/).map(row=>/^(hyp|m) /.test(row)?row:'d '+row);
    const groups=notes.map(([start,title,why])=>({start,title,why}));
    return {title,why,commands,...(groups.length?{groups}:{})};
}

export function omegaSuccessors(){
    return [
        page('用一个有序对记下起点 ω',
            '把 (i,y) 读作“第 i 项是 y”。记录 t 要满足两条约定。第 0 项只能是 ω。若有 (S(j),z)，就得有 (j,q) 使 z=q∪{q}。取 t={(0,ω)}。比较第二坐标可知零号值是 ω。若还有后继项，比较第一坐标就会得到 S(j)=0，所以这份记录自动满足第二条约定。',
            `vd{.} g (0,g) (0,omega); v<.<>1 0; vcbook668L10 1
            vvd{.} j z (S(j),z) (0,omega); vv<.<>1 3; vvcbook668L5 4
            vvapn3 j z; vv<a4 6 j; vv<a1 7 (S(j),z)@{(0,omega)}
            vvc.m 5 8 (Eq:((j,q)@{(0,omega)}&z=qU{q}))
            .& 2 9; d{.} (0,omega) (0,omega); a7 (0,omega); <<.<>2 11 12
            .& 10 13; <.Eirp 14 t {(0,omega)}; m traceStart`),
        page('从后继项追到同一份记录里的前项',
            '设 i∈N，所有记录在 i 处的值都等于 b。一份记录在 S(i) 处写了 v。要证明 v=b∪{b}，只要在这份记录里找到前项 q，再对 q 用假设。',
            `hyp i@N; hyp ${only('i','b')}; hyp ${entry('S(i)','v')}
            v.i t ${trace('S(i)','v')}; vc.&1 3; vc.&2 4; vc<a4 5 i; vc<a4 6 v; vc.&2 3; vcmp 7 8
            <a6 0 t; v<a1 10 ${trace('S(i)','v')}; <a6 1 t; v<a1 12 ${trace('S(i)','v')}
            vcv.i t ${trace('S(i)','v')} q (i,q)@t&v=qU{q}
            vc<a6 4 q; vcv<a1 15 (i,q)@t&v=qU{q}; vcvc.&1 14; vcvc.& 16 17; vcvc.Ei 18 t
            vc<a6 11 q; vcv<a1 20 (i,q)@t&v=qU{q}; vcvc.& 21 19
            vc<a6 13 q; vcv<a4 23 q; vcv<a1 24 (i,q)@t&v=qU{q}; vcvcmp 25 22
            vcvc.&2 14; vcvc<<a8 26 27 0; vc.Emp 28 9; vc.Ee 29; .&2 2; .Emp 30 31; .Ee 32; m traceBack`,[
                [0,'在回溯条件里代入 i 和 v','从第三个假设取出记录 t。它的第二条约定给出某个 q，满足 (i,q)∈t 且 v=q∪{q}。'],
                [10,'为什么 q 也受归纳假设约束','用 t 原有的两条约定配上 (i,q)∈t。这里可直接用 .Ei，见证就是 t 本身。再配上 i∈N，便有了第二个假设所需的前件。'],
                [23,'把 q 换成 b','把第二个假设用在 q 上，得到 q=b。将 v=q∪{q} 中的两处 q 一起换掉。等式 v=b∪{b} 已经不含 q 和 t，依次消去这两个见证。']
            ]),
        page('把共同的前值 b 换成共同的后继值',
            '归纳假设只保证有这样的 b。先取出 b，用 traceBack 同时处理所有可能的 v，再用 b∪{b} 作为新见证。这样结论里就不再出现 b。',
            `hyp i@N; hyp Ea:${only('i','a')}; .Ecn 1 b
            v.i b ${only('i','b')}; <a6 0 b; v<a1 4 ${only('i','b')}
            vc<a6 5 v; vc<a6 3 v; vcv>traceBack 6 7; vc<.Eirp 8 a bU{b}
            .Emp 9 2; .Ee 10; m traceStep`),
        page('每个下标至多对应一个值',
            '记 R(i,v) 为“i∈N 且某份记录在 i 处写了 v”。替代公理要的是对任意 i 都能给出一个 a，使 R(i,v) 推出 v=a。它允许某个 i 在所有记录里都没有值。',
            `vv.i v t ${trace('0','v')}; vvc.&1 0; vvc.&1 1; vvc<a4 2 v; vvc.&2 0; vvcmp 3 4
            v.V>nf v t (${trace('0','v')}) v=omega; v<<.<>1 6 5; v>.&2 v 0@N Et:(${trace('0','v')}); v.t 8 7
            .Erp ${only('0','a')} a omega; mp 10 9
            v>>traceStep i; .Vcn 12 x; apn5 Ea:${only('i','a')} i; mp 14 11; mp 15 13; .Vcn 16 i
            v.i i ~(i@N); vc<a6 18 v; vcv<a1 19 ${entry('i','v')}
            vcv>.&1 i ~(i@N) v i@N Et:(${trace('i','v')}); vcvc.m 21 20 v={}
            vc<.Eirp 22 a {}; v.m2 17 23; m traceSingle`,[
                [0,'共同的零号值是 ω','任取一份记有 (0,v) 的记录。把它的第一条约定用在 v 上，就有 v=ω。等式与 t 无关，用 .V>nf 将“任意记录都如此”改写为“有这样的记录就如此”。这里用 .Erp 明写要量化的 a，记录约定中的 ω 必须保留。'],
                [12,'让归纳结论覆盖所有自然数','把 traceStep 的两个假设依次移到箭头左边，概括 i 后改名为 x，与 apn5 的归纳步对齐。'],
                [18,'下标不在 N 时也要给出 a','若 i∉N，R(i,v) 的第一项已与此矛盾，因此随便取 a=∅ 就满足蕴含式。合并两种情况，才得到替代公理要求的全称式。']
            ]),
        ...extension(),
        page('用替代公理收集记录值',
            '把 traceSingle 交给替代公理，输入集合取 N。所得集合的成员恰好是在某个自然数下标上出现的值。用 traceClosed 验证它含有 ω 且对取后继封闭。',
            `traceSingle; <.arepl 0; <a4 1 N; .Ecn 2 w; v>traceClosed w; .Emp 4 3; .Ee 5`)
    ];
}

function extension(){
    const p='(S(i),yU{y})',added=`{${p}}`,next=`tU${added}`;
    return [
        page('旧项在扩充后的记录里仍能回溯',
            '设 (S(j),z) 在旧记录里已有前项 q。往 t 里添入一个有序对后，(j,q) 仍在并集的左边，等式 z=q∪{q} 也没变。',
            `hyp Vj:Vz:((S(j),z)@t>Eq:((j,q)@t&z=qU{q}))
            v.i q (j,q)@t&z=qU{q}; vc.&1 1; vc.|1 2 (j,q)@${added}
            vdU q (j,q) t ${added}; v<.<>2 4; v.t 3 5; vc.&2 1; vc.& 6 7; vc.Ei 8 q
            <a4 0 j; <a4 10 z; <a1 9 (S(j),z)@t; c.Emp 12 11; c.Ee 13; m traceOldPair`),
        page('新项以 y 为前项',
            '若 (S(j),z) 来自新增的单集，比较第一坐标得 S(j)=S(i)，消去后继得 j=i。比较第二坐标得 z=y∪{y}，所以旧记录中的 (i,y) 就是要找的前一项。',
            `hyp (i,y)@t; hyp (S(j),z)@${added}; d{.} (S(j),z) ${p}; <<.<>1 2 1
            book668L5 3; apn4; <a4 5 j; <a4 6 i; mp 7 4; .=s 8; <<a8 9 0 1
            dU (j,y) t ${added}; .|1 10 (j,y)@${added}; <<.<>2 11 12; book668L10 3; .& 13 14
            .Erp ((j,q)@(${next})&z=qU{q}) q y; mp 16 15; m traceNewPair`),
        page('把记录从 i 延长到 S(i)',
            '在 t 中已有 (i,y)。添入 (S(i),y∪{y}) 后，先检查第 0 项，再给所有后继项找前项，最后才把并集当作记录的见证。',
            `hyp ${trace('i','y')}; .&1 0; .&1 1; .&2 1; .&2 0
            vdU g (0,g) t ${added}; v<.<>1 5; vd{.} g (0,g) ${p}; v<.<>1 7; vcbook668L5 8; vc.=s 9
            apn3; <a4 11 i; <a6 12 g; v<a1 13 (0,g)@${added}; vc.m 10 14 g=omega; v.|m 2 15; v.t 6 16
            <a6 3 j; v<a6 18 z; vvtraceOldPair 19; <a6 4 j; v<a6 21 z; vv>traceNewPair 22
            vv.|m 20 23; vvdU j z (S(j),z) t ${added}; vv<.<>1 25; vv.t 26 24
            d{.} ${p} ${p}; a7 ${p}; <<.<>2 28 29; .|2 30 ${p}@t; dU ${p} t ${added}; <<.<>2 32 31
            .& 17 27; .& 34 33; <.Eirp 35 u ${next}; .Ecn 36 t; m traceExtend`,[
                [0,'第 0 项仍是 ω','若 (0,g) 来自 t，沿用原记录的第 0 项约定。若它来自新增的单集，比较第一坐标就会有 S(i)=0，与 apn3 矛盾。'],
                [18,'按有序对来自哪一边找前项','对任意 j 和 z，分别用 traceOldPair 和 traceNewPair 处理旧记录与新单集。两个结论都在同一个并集里找前项，因而可以用 .|m 合并。'],
                [28,'用并集见证后继项','新增的有序对在单集中，所以也在并集中。把这条成员关系与两项约定合起来。旧记录已占用 t，先用 u 指代并集，再把量词改名为 t。']
            ]),
        page('收集到的值包含 ω，且对取后继封闭',
            '设 w 收齐所有自然数下标上的记录值。成员判据中 i∈N 出现两次，一次限制替代公理的输入，一次来自 R(i,y) 本身。',
            `hyp Vv:(v@w<>Ei:(${indexed('v')})); traceStart; apn1; .& 2 1; .& 2 3
            .Erp ${indexed('omega')} i 0; mp 5 4; <a4 0 omega; <<.<>2 7 6
            <a6 0 y; vvv>traceExtend y i t; vv.i y i ${indexed('y')}; vvc.&1 11; vvc.&2 11; vvc.&2 13
            vv<a1 10 ${indexed('y')}; vvc.Emp 15 14; vvc.Ee 16; vvapn2 y i; vv<a4 18 i; vv.t 12 19
            vvc.& 20 17; vvc.& 20 21; vvc<.Eirp 22 k S(i); vvc.Ecn 23 i
            v<a4 9 y; v<.<>1 25; v<a1 24 y@w; vc.Emp 27 26; vc.Ee 28; v<a4 9 yU{y}; v<.<>2 30; v.t 29 31
            .& 8 32; .Ei 33 w; .Ecn 34 x; m traceClosed`,[
                [0,'零号记录让 ω 成为成员','traceStart 给出一份在 0 处写有 ω 的记录。补齐两处 0∈N，取 0 作下标，得到 ω∈w。'],
                [9,'从下标 i 转到 S(i)','用 traceExtend 延长任一份记有 (i,y) 的记录。由 i∈N 得 S(i)∈N，连同延长后的记录，可用 S(i) 作 y∪{y} 的下标。'],
                [25,'从任意成员 y 得到它的后继','从 y∈w 取得一个下标，用上段结论得到 y∪{y} 也有下标。再把成员判据反向用于 y∪{y}。最后以 w 作题目所求的 x。']
            ])
    ];
}

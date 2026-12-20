// Alternative ending for checkers that expand both copies of the suspension homotopy.
// Keep the unchanged steps from the regular proof, including change of base point.
export function hopfEnding(original){
    const unchanged=original.slice(1,7);
    return [
        ['用左逆把整数的集合性带回来',
            '若 g(f x)=x，两条路径在 f 下的像相等，hpLiftInj 就能把这个相等带回原处。对圆周上的环，f 取编码，g 取解码。这里只要解码能还原一条环，无需再检查每个整数编码回来是什么。',[
            'hzRetractSet := La:U.Lb:U.Lf:a->b.Lg:b->a.Lh:Px:a,g(f x)=x.Ls:isSet b.Lx:a.Ly:a.Lp:x=y.Lq:x=y.hpLiftInj a b f g h x y p q (s (f x) (f y) (ap f p) (ap f q))',
            'hzLoopSet := hzRetractSet (base=base) Z (guideEncode base) (guideDecode base) (guidePathRound base) guideZSet',
            'hzCircle := guideCircleExtend (Lx:S1.isSet(x=x)) (guideSetProp (base=base)) hzLoopSet',
        ]],
        ['把北极的三重环带到两个圆周的联结',
            '把悬挂上的往返律记为 hzBackLaw。先保留这条假设 h，沿着 S²、圆周的悬挂、Join Bool S1 依次换空间。换左因子时还要带上基点，让北极最后落在 base 上。',[
            'hzBackLaw := Px:Sus S1,guideSuspendBack x=x',
            'hzJoinInner := Lh:hzBackLaw.@compeq @1 U S2 (Sus S1) (Join Bool S1) (ua (guideReturnEqv S2 (Sus S1) guideRoundSphereNew guideRoundSuspension guideRoundHomotopy h)) (inveq (ua (guideBoolJoin S1)))',
            ...unchanged,
        ]],
        ['投影时再用同一条往返律',
            '下面三个目标分别记下联结上的环、悬挂上的环和最终所求。读 hzAssemble 的末尾时，从 m s 开始。j 把这个环送进联结，f 再把它投影到球面。i 和 f 都接收 h，最后只需填一次 guideSuspendHom。',[
            'hzHopfProject := Lh:hzBackLaw.Ls:isSet(base=base).Lw:hpWitness (Join S1 S1) (guideJL S1 S1 base).hzJoinKeep (Sus S1) S2 guideRoundSuspension guideRoundSphereNew h (North S1) (hzJoinOnSusp s w)',
            'hzJoinGoal := hpWitness (Join S1 S1) (guideJL S1 S1 base)',
            'hzSphereGoal := hpWitness (Sus S2) (North S2)',
            'hzFinalGoal := Sr:refl(refl base2)=refl(refl base2),not(r=rfl)',
            'hzAssemble := Ls:Px:S1,isSet(x=x).Lh:hzBackLaw.Li:hzBackLaw->(S2=Join Bool S1).Lm:(Px:S1,isSet(x=x))->hzSphereGoal.Lj:(S2=Join Bool S1)->hzSphereGoal->hzJoinGoal.Lf:hzBackLaw->isSet(base=base)->hzJoinGoal->hzFinalGoal.f h (s base) (j (i h) (m s))',
            'hzHopfWitness := hzAssemble hzCircle guideSuspendHom hzJoinInner hzMarkSpherical hzJoinJoinWitness hzHopfProject : hzFinalGoal',
        ]]
    ];
}

export function hopfPanel(el,copy,original){
    const panel=el('details',null,'hopf-ending');
    panel.append(el('summary','合并三重环见证时超时？换用左逆证明'),
        el('p','保留 hzJoinOnSusp 及之前的代码。从 hzJoinInner 开始，用下面三段替换到 hzHopfWitness 为止。两种写法只选一种，后题仍使用同名见证。'));
    for(const [title,why,commands] of hopfEnding(original)){
        const text=commands.join('\n'),code=el('pre',text,'step-code');
        const button=el('button','复制本段代码','copy'),status=el('span','','copy-result');
        status.setAttribute('role','status');
        button.onclick=()=>copy(text,code,status);
        panel.append(el('h4',title),el('p',why),code,button,status);
    }
    return panel;
}

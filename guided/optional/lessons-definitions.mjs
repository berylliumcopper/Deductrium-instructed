export const positions = [
    'Board := Wa:U,a',
    'slotsB := La:U.a',
    'treeB := sup slotsB',
    'askB := La:U.Lh:a->(Bool->U).ind_Bool (Lb:Bool.U) (Si:a,h i 1b) (Pi:a,h i 0b)',
    'turnB := ind_W slotsB (Lx:Board.Bool->U) (La:U.Lf:a->Board.Lh:a->(Bool->U).askB a h)',
    'firstB := Lx:Board.turnB x 0b',
    'lastB := Lx:Board.turnB x 1b',
    'endB := treeB False (ind_False (Lu:False.Board))',
];

export const step = 'stepB := Lx:Board.treeB True (Lu:True.x)';
export const play = 'playB := La:U.Lf:a->Board.Li:a.Lq:lastB (f i).pair (Lj:a.lastB (f j)) i q';

export const game = [
    ...positions,
    step,
    'stoppedB := ind_False (Lu:False.firstB (ind_False (Lv:False.Board) u))',
    play,
    'singleB := playB True (Lu:True.endB) true stoppedB',
];

export const sum = [
    'splitB := La:U.Lb:U.Ll:a->Board.Lr:b->Board.ind_Sum (Lz:a+b.Board) l r',
    'sumStepB := La:U.Lh:a->Board->Board.Lb:U.Lg:b->Board.Lk:b->Board.treeB (a+b) (splitB a b (Li:a.h i (treeB b g)) k)',
    'sumB := ind_W slotsB (Lx:Board.Board->Board) (La:U.Lf:a->Board.Lh:a->Board->Board.ind_W slotsB (Ly:Board.Board) (sumStepB a h))',
    'moveB := La:U.Lf:a->Board.Lb:U.Lg:b->Board.splitB a b (Li:a.sumB (f i) (treeB b g)) (Lj:b.sumB (treeB a f) (g j))',
    'leftAt := Ly:Board.Pa:U,Pf:a->Board,Pi:a,lastB (sumB (f i) y)->firstB (sumB (treeB a f) y)',
    'leftStep := Lb:U.Lg:b->Board.Lh:Pj:b,leftAt (g j).La:U.Lf:a->Board.Li:a.playB (a+b) (moveB a f b g) (inl i)',
    'leftB := ind_W slotsB leftAt leftStep',
    'rightAt := Lx:Board.Pb:U,Pg:b->Board,Pj:b,lastB (sumB x (g j))->firstB (sumB x (treeB b g))',
    'rightStep := La:U.Lf:a->Board.Lh:Pi:a,rightAt (f i).Lb:U.Lg:b->Board.Lj:b.playB (a+b) (moveB a f b g) (inr j)',
    'rightB := ind_W slotsB rightAt rightStep',
];

export const pack = [
    'GameD := Sa:U,a->Board',
    'packD := La:U.Lf:a->Board.pair (Lb:U.b->Board) a f',
    'szD := Lx:GameD.pr0 x',
    'goD := Lx:GameD.prd1 x',
    'asD := Lx:GameD.treeB (szD x) (goD x)',
];

export const left = [
    'takeL := Lx:GameD.Ly:Board.leftB y (szD x) (goD x)',
];

export const pile = [
    'pileZero := packD False (ind_False (Lu:False.Board))',
    'pileMore := Ld:GameD.packD ((szD d)+True) (splitB (szD d) True (goD d) (Lu:True.asD d))',
    'pileDeck := ind_nat (Ln:nat.GameD) pileZero (Ln:nat.Ld:GameD.pileMore d)',
    'heapB := Ln:nat.asD (pileDeck n)',
];

export const rec = [
    'stepD := Lp:Board->U.Px:GameD,(Pi:szD x,p (goD x i))->p (asD x)',
    'recD := Lp:Board->U.Lq:stepD p.ind_W slotsB p (La:U.Lf:a->Board.q (packD a f))',
];

export const cases = [
    'gameMove := Lx:GameD.Ly:GameD.moveB (szD x) (goD x) (szD y) (goD y)',
    'waitD := Lx:GameD.Ly:GameD.ind_Sum (Lk:(szD x)+(szD y).firstB (gameMove x y k))',
    'takeR := Lx:Board.Ly:GameD.rightB x (szD y) (goD y)',
];

export const highRec = [
    'largeD := Lp:Board->U1.Px:GameD,(Pi:szD x,p (goD x i))->p (asD x)',
    'recHighD := Lp:Board->U1.Lq:largeD p.ind_W slotsB p (La:U.Lf:a->Board.q (packD a f))',
];

export const sym = [
    ...highRec,
    'casesD := La:U.Lb:U.Lp:a+b->U.Lc:U.Ll:Pi:a,p (inl i)->c.Lr:Pj:b,p (inr j)->c.Lz:Si:a+b,p i.ind_Sum (Lk:a+b.p k->c) l r (pr0 z) (prd1 z)',
    'pickD := Lx:GameD.Ly:GameD.casesD (szD x) (szD y) (Lk:(szD x)+(szD y).lastB (gameMove x y k))',
];

export const assoc = [
    'plusD := Lx:GameD.Ly:GameD.packD ((szD x)+(szD y)) (gameMove x y)',
];

export const verdict = [
    'verdict := Lx:Board.(firstB x)+(lastB x)',
    'MiniB := Wn:nat,Fin n',
    'view := ind_W Fin (Lu:MiniB.Board) (Ln:nat.Lf:Fin n->MiniB.Lh:Fin n->Board.treeB (Fin n) h)',
];

export const probe = [
    'streamD := nat->Bool',
    'quietD := Li:nat.0b',
    'prefixD := Ls:streamD.ind_nat (Li:nat.Bool) 0b (Li:nat.Lb:Bool.s i)',
    'pulseD := ind_nat (Li:nat.streamD) (ind_nat (Li:nat.Bool) 1b (Li:nat.Lb:Bool.0b)) (Li:nat.Ls:streamD.prefixD s)',
    'labelD := Bool+nat',
    'fanD := ind_Sum (Ll:labelD.U) (Lb:Bool.False) (Ln:nat.Bool)',
    'probeD := Wl:labelD,fanD l',
    'outputD := streamD->Bool',
    'caseD := Ll:labelD.(fanD l->outputD)->outputD',
    'leafD := Lb:Bool.Lf:False->outputD.Ls:streamD.b',
    'askD := Ln:nat.Lf:Bool->outputD.Ls:streamD.f (s n) s',
    'branchLamp := ind_Sum caseD leafD askD',
    'runD := ind_W fanD (Lt:probeD.outputD) (Ll:labelD.Lg:fanD l->probeD.branchLamp l)',
];

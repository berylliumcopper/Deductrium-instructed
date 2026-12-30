// Each block is a complete old-edition recording or a single definition.
// The compiler inlines local steps into the published recordings. Keep
// shared mathematical facts independent so their proofs need not be
// generalized again for each application to a compound term.
// The goal of each exercise is the recorded inference, checked by the old workbench.
export const groupBatches={
    mapping:[
        [
            'define prd Fn f,d,r (f<(dXr))&(Vu:(u@d>E!v:(u,v)@f))'
        ],
        [
            'hyp E!v:(x,v)@f $',
            'd dE! v z (x,v)@f',
            'd <<.<>1 1 0',
            'd .&1 2',
            'd .Ecn 3 y',
            'm Hunique'
        ],
        [
            'd .Enf> y E!v:(x,v)@f (x,y)@f',
            'd >Hunique',
            'd <<.<>2 0 1',
            'm Hsel'
        ],
        [
            'define f At f,x y (E!v:(x,v)@f)>((x,y)@f)'
        ],
        [
            'd dfAt',
            'd vvHsel x f',
            'd mp 0 1',
            'm Hread'
        ],
        [
            'hyp V$x:(($x@#nf($S,$x))>$P) $',
            'hyp $a@#nf($S,$x) $',
            'd <a4 0 $a',
            'd mp 2 1',
            'm m.bIn'
        ],
        [
            'hyp Fn(f,d,r) $',
            'd dvFn',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'd <<.<>1 4 0',
            'm MapDef'
        ],
        [
            'hyp Fn(f,d,r) $',
            'hyp x@d $',
            'd MapDef 0',
            'd .&2 2',
            'd m.bIn 3 1',
            'd Hread',
            'd .Ve 5',
            'd .Ve 6',
            'd mp 7 4',
            'm Fvalue'
        ],
        [
            'hyp Fn(f,d,r) $',
            'hyp x@d $',
            'd Fvalue 0 1',
            'd MapDef 0',
            'd .&1 3',
            'd d< f t (dXr)',
            'd <<.<>1 5 4',
            'd m.bIn 6 2',
            'd .Xe 7',
            'd .&2 8',
            'd .& 2 9',
            'm Fentry'
        ],
        [
            'hyp Fn(f,d,r) $',
            'hyp x@d $',
            'hyp (x,y)@f $',
            'd MapDef 0',
            'd .&2 3',
            'd m.bIn 4 1',
            'd dE! v z (x,v)@f',
            'd <<.<>1 6 5',
            'd .&2 7',
            'd <a4 8 At(f,x)',
            'd <a4 9 y',
            'd Fvalue 0 1',
            'd .& 11 2',
            'd mp 10 12',
            'm Fread'
        ],
        [
            'd vvvv>>Fentry f d r x',
            'm m.MapEntry'
        ],
        [
            'hyp Fn($f,$d,$r) $',
            'hyp $x@$d $',
            'd m.MapEntry',
            'd .Vcn 2 #f',
            'd v.Vcn 3 #d',
            'd vv.Vcn 4 #r',
            'd vvv.Vcn 5 #x',
            'd <a4 6 $f',
            'd <a4 7 $d',
            'd <a4 8 $r',
            'd <a4 9 $x',
            'd mp 10 0',
            'd mp 11 1',
            'd .&1 12',
            'm m.MapValue'
        ],
        [
            'hyp Fn($f,$d,$r) $',
            'hyp $x@$d $',
            'hyp ($x,$y)@$f $',
            'd vvvvv>>>Fread f d r x y',
            'd .Vcn 3 #f',
            'd v.Vcn 4 #d',
            'd vv.Vcn 5 #r',
            'd vvv.Vcn 6 #x',
            'd vvvv.Vcn 7 #y',
            'd <a4 8 $f',
            'd <a4 9 $d',
            'd <a4 10 $r',
            'd <a4 11 $x',
            'd <a4 12 $y',
            'd mp 13 0',
            'd mp 14 1',
            'd mp 15 2',
            'm m.MapEq'
        ],
        [
            'hyp Fn($f,$d,$r) $',
            'hyp $x@$d $',
            'd m.MapEntry',
            'd .Vcn 2 #f',
            'd v.Vcn 3 #d',
            'd vv.Vcn 4 #r',
            'd vvv.Vcn 5 #x',
            'd <a4 6 $f',
            'd <a4 7 $d',
            'd <a4 8 $r',
            'd <a4 9 $x',
            'd mp 10 0',
            'd mp 11 1',
            'd .&2 12',
            'm m.MapClose'
        ]
    ],
    base:[
        [
            'define prd Group g,m,e ((Fn(m,gXg,g))&((e@g)&((Vu:(u@g>Vv:(v@g>Vw:(w@g>At(m,(At(m,(u,v)),w))=At(m,(u,At(m,(v,w))))))))&((Vu:(u@g>At(m,(e,u))=u))&(Vu:(u@g>Ev:(v@g&At(m,(v,u))=e)))))))'
        ],
        [
            'hyp Group(g,m,e) $',
            'd dvGroup',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'd <<.<>1 4 0',
            'm Gdef'
        ],
        [
            'hyp Group(g,m,e) $',
            'd Gdef 0',
            'd .&1 1',
            'm FixedGmap'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'd vvv>FixedGmap g m e',
            'd .Vcn 1 #g',
            'd v.Vcn 2 #m',
            'd vv.Vcn 3 #e',
            'd <a4 4 $g',
            'd <a4 5 $m',
            'd <a4 6 $e',
            'd mp 7 0',
            'm m.Gmap'
        ],
        [
            'hyp Group(g,m,e) $',
            'd Gdef 0',
            'd .&2 1',
            'd .&1 2',
            'm FixedGidentity'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'd vvv>FixedGidentity g m e',
            'd .Vcn 1 #g',
            'd v.Vcn 2 #m',
            'd vv.Vcn 3 #e',
            'd <a4 4 $g',
            'd <a4 5 $m',
            'd <a4 6 $e',
            'd mp 7 0',
            'm m.Gidentity'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp c@g $',
            'd Gdef 0',
            'd .&2 4',
            'd .&2 5',
            'd .&1 6',
            'd m.bIn 7 1',
            'd m.bIn 8 2',
            'd m.bIn 9 3',
            'm FixedGassoc'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $c@$g $',
            'd vvvvvv>>>>FixedGassoc g m e a b c',
            'd .Vcn 4 #g',
            'd v.Vcn 5 #m',
            'd vv.Vcn 6 #e',
            'd vvv.Vcn 7 #a',
            'd vvvv.Vcn 8 #b',
            'd vvvvv.Vcn 9 #c',
            'd <a4 10 $g',
            'd <a4 11 $m',
            'd <a4 12 $e',
            'd <a4 13 $a',
            'd <a4 14 $b',
            'd <a4 15 $c',
            'd mp 16 0',
            'd mp 17 1',
            'd mp 18 2',
            'd mp 19 3',
            'm m.Gassoc'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'd Gdef 0',
            'd .&2 2',
            'd .&2 3',
            'd .&2 4',
            'd .&1 5',
            'd m.bIn 6 1',
            'm FixedGunitL'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'd vvvv>>FixedGunitL g m e a',
            'd .Vcn 2 #g',
            'd v.Vcn 3 #m',
            'd vv.Vcn 4 #e',
            'd vvv.Vcn 5 #a',
            'd <a4 6 $g',
            'd <a4 7 $m',
            'd <a4 8 $e',
            'd <a4 9 $a',
            'd mp 10 0',
            'd mp 11 1',
            'm m.GunitL'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'd Gdef 0',
            'd .&2 2',
            'd .&2 3',
            'd .&2 4',
            'd .&2 5',
            'd m.bIn 6 1',
            'm FixedGinvL'
        ],
        [
            'hyp Group(#nf($g,$z),#nf($m,$z),#nf($e,$z)) $',
            'hyp #nf($a,$z)@#nf($g,$z) $',
            'd vvvv>>FixedGinvL g m e a',
            'd vvvvcc.Ecn 2 #out',
            'd .Vcn 3 #g',
            'd v.Vcn 4 #m',
            'd vv.Vcn 5 #e',
            'd vvv.Vcn 6 #a',
            'd <a4 7 #nf($g,$z)',
            'd <a4 8 #nf($m,$z)',
            'd <a4 9 #nf($e,$z)',
            'd <a4 10 #nf($a,$z)',
            'd mp 11 0',
            'd mp 12 1',
            'd .Ecn 13 $z',
            'm m.GinvL'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'd m.Gmap 0',
            'd .Xi 1 2',
            'd m.MapClose 3 4',
            'm m.Gclosed'
        ]
    ],
    right:[
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp At(m,(b,a))=e $',
            'hyp v@g&At(m,(v,b))=e $',
            'd .&1 4',
            'd .&2 4',
            'd m.Gclosed 0 1 2',
            'd m.Gassoc 0 5 2 7',
            'd <<a8 6 8 0',
            'd m.GunitL 0 7',
            'd <<a8 10 9 0',
            'd m.Gassoc 0 2 1 2',
            'd <<a8 3 12 0',
            'd m.GunitL 0 2',
            'd <<a8 14 13 0',
            'd .=s 15',
            'd <<a8 16 11 0',
            'd .=t 17 6',
            'm GinvAux'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp At(m,(b,a))=e $',
            'd <a6 0 v',
            'd <a6 1 v',
            'd <a6 2 v',
            'd <a6 3 v',
            'd v>GinvAux 4 5 6 7',
            'd m.GinvL 0 2 v',
            'd .Emp 8 9',
            'd .Ee 10',
            'm FixedGinvR'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp At($m,($b,$a))=$e $',
            'hyp $v@$g&At($m,($v,$b))=$e $',
            'd .&1 4',
            'd .&2 4',
            'd m.Gclosed 0 1 2',
            'd m.Gassoc 0 5 2 7',
            'd <<a8 6 8 1',
            'd m.GunitL 0 7',
            'd <<a8 10 9 1',
            'd m.Gassoc 0 2 1 2',
            'd <<a8 3 12 1',
            'd m.GunitL 0 2',
            'd <<a8 14 13 1',
            'd .=s 15',
            'd <<a8 16 11 -1',
            'd .=t 17 6',
            'm GinvParamAux'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp At($m,($b,$a))=$e $',
            'd <a6 0 #v',
            'd <a6 1 #v',
            'd <a6 2 #v',
            'd <a6 3 #v',
            'd v>GinvParamAux 4 5 6 7 #v',
            'd m.GinvL 0 2 #v',
            'd .Emp 8 9',
            'd .Ee 10',
            'm m.GinvR'
        ]
    ],
    unit:[
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'hyp b@g&At(m,(b,a))=e $',
            'd .&1 2',
            'd .&2 2',
            'd m.GinvR 0 1 3 4',
            'd m.Gassoc 0 1 3 1',
            'd <<a8 4 6 0',
            'd <<a8 5 7 0',
            'd m.GunitL 0 1',
            'd <<a8 9 8 0',
            'd .=s 10',
            'm GunitAux'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'd <a6 0 b',
            'd <a6 1 b',
            'd v>GunitAux 2 3',
            'd m.GinvL 0 1 b',
            'd .Emp 4 5',
            'd .Ee 6',
            'm FixedGunitR'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g&At($m,($b,$a))=$e $',
            'd .&1 2',
            'd .&2 2',
            'd m.GinvR 0 1 3 4',
            'd m.Gassoc 0 1 3 1',
            'd <<a8 4 6 -1',
            'd <<a8 5 7 1',
            'd m.GunitL 0 1',
            'd <<a8 9 8 1',
            'd .=s 10',
            'm GunitParamAux'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'd <a6 0 #b',
            'd <a6 1 #b',
            'd v>GunitParamAux 2 3 #b',
            'd m.GinvL 0 1 #b',
            'd .Emp 4 5',
            'd .Ee 6',
            'm m.GunitR'
        ]
    ],
    unique:[
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp c@g $',
            'hyp At(m,(b,a))=e $',
            'hyp At(m,(a,c))=e $',
            'd m.Gassoc 0 2 1 3',
            'd <<a8 4 6 0',
            'd <<a8 5 7 0',
            'd m.GunitL 0 3',
            'd <<a8 9 8 0',
            'd m.GunitR 0 2',
            'd <<a8 11 10 0',
            'd .=s 12',
            'm Glr'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $c@$g $',
            'hyp At($m,($b,$a))=$e $',
            'hyp At($m,($a,$c))=$e $',
            'd m.Gassoc 0 2 1 3',
            'd <<a8 4 6 1',
            'd <<a8 5 7 -1',
            'd m.GunitL 0 3',
            'd <<a8 9 8 1',
            'd m.GunitR 0 2',
            'd <<a8 11 10 -1',
            'd .=s 12',
            'm m.CompareLR'
        ]
    ],
    inverse:[
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'hyp ((b@g&At(m,(b,a))=e)&(c@g&At(m,(c,a))=e)) $',
            'd .&1 2',
            'd .&2 2',
            'd .&1 3',
            'd .&1 4',
            'd .&2 3',
            'd .&2 4',
            'd m.GinvR 0 1 6 8',
            'd m.CompareLR 0 1 5 6 7 9',
            'm GtwoAux'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'd <a6 0 c',
            'd <a6 1 c',
            'd v>GtwoAux 2 3',
            'm GforC'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp a@g $',
            'd <a6 0 b',
            'd <a6 1 b',
            'd vGforC 2 3',
            'd m.GinvL 0 1 b',
            'd .& 5 4',
            'd dE! b c (b@g&At(m,(b,a))=e)',
            'd <<.<>2 7 6',
            'm m.Gunique'
        ],
        [
            'hyp (Group(g,m,e)&a@g) $',
            'd .&1 0',
            'd .&2 0',
            'd m.Gunique 1 2',
            'd dE! b c (b@g&At(m,(b,a))=e)',
            'd <<.<>1 4 3',
            'd .&1 5',
            'm Gexists'
        ],
        [
            'd >Gexists',
            'd .Enf> b (Group(g,m,e)&a@g) (b@g&At(m,(b,a))=e)',
            'd <<.<>2 1 0',
            'm Gchoose'
        ],
        [
            'define f Ginv g,m,e,a b (Group(g,m,e)&a@g)>(b@g&At(m,(b,a))=e)'
        ],
        [
            'd dfGinv',
            'd vvvvGchoose a e m g',
            'd mp 0 1',
            'm m.InvDef'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'd m.InvDef',
            'd .Vcn 2 #a',
            'd v.Vcn 3 #e',
            'd vv.Vcn 4 #m',
            'd vvv.Vcn 5 #g',
            'd <a4 6 $a',
            'd <a4 7 $e',
            'd <a4 8 $m',
            'd <a4 9 $g',
            'd .& 0 1',
            'd mp 10 11',
            'm Take'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'd Take 0 1',
            'd .&1 2',
            'm m.InvClosed'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'd Take 0 1',
            'd .&2 2',
            'm m.InvLeft'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'd m.InvClosed 0 1',
            'd m.InvLeft 0 1',
            'd m.GinvR 0 1 2 3',
            'm m.InvRight'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp At($m,($b,$a))=$e $',
            'd m.InvClosed 0 1',
            'd m.InvRight 0 1',
            'd m.CompareLR 0 1 2 4 3 5',
            'd .=s 6',
            'm m.InvEq'
        ]
    ],
    reverse:[
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'd m.Gclosed 0 1 2',
            'd m.InvClosed 0 1',
            'd m.InvClosed 0 2',
            'd m.Gclosed 0 5 4',
            'd m.Gassoc 0 6 1 2',
            'd m.Gassoc 0 5 4 1',
            'd m.InvLeft 0 1',
            'd <<a8 9 8 -1',
            'd m.GunitR 0 5',
            'd <<a8 11 10 -1',
            'd <<a8 12 7 -1',
            'd m.InvLeft 0 2',
            'd <<a8 14 13 1',
            'd .=s 15',
            'd m.InvEq 0 3 6 16',
            'm m.Gproduct'
        ]
    ],
    classes:[
        [
            'define prd Classes g,m,r ((r<(gXg))&((Vu:(u@g>(u,u)@r))&((Vu:(u@g>Vv:(v@g>((u,v)@r>(v,u)@r))))&((Vu:(u@g>Vv:(v@g>Vw:(w@g>((u,v)@r>(v,w)@r>(u,w)@r)))))&(Vu:(u@g>Vv:(v@g>Vw:(w@g>((v,w)@r>(At(m,(u,v)),At(m,(u,w)))@r)))))))))'
        ],
        [
            'hyp Classes(g,m,r) $',
            'd dvClasses',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'd <<.<>1 4 0',
            'm Cdef'
        ],
        [
            'hyp Classes(g,m,r) $',
            'hyp a@g $',
            'd Cdef 0',
            'd .&2 2',
            'd .&1 3',
            'd m.bIn 4 1',
            'm FixedCrefl'
        ],
        [
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'd vvvv>>FixedCrefl g m r a',
            'd .Vcn 2 #g',
            'd v.Vcn 3 #m',
            'd vv.Vcn 4 #r',
            'd vvv.Vcn 5 #a',
            'd <a4 6 $g',
            'd <a4 7 $m',
            'd <a4 8 $r',
            'd <a4 9 $a',
            'd mp 10 0',
            'd mp 11 1',
            'm m.Crefl'
        ],
        [
            'hyp Classes(g,m,r) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp (a,b)@r $',
            'd Cdef 0',
            'd .&2 4',
            'd .&2 5',
            'd .&1 6',
            'd m.bIn 7 1',
            'd m.bIn 8 2',
            'd mp 9 3',
            'm FixedCsym'
        ],
        [
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp ($a,$b)@$r $',
            'd vvvvv>>>>FixedCsym g m r a b',
            'd .Vcn 4 #g',
            'd v.Vcn 5 #m',
            'd vv.Vcn 6 #r',
            'd vvv.Vcn 7 #a',
            'd vvvv.Vcn 8 #b',
            'd <a4 9 $g',
            'd <a4 10 $m',
            'd <a4 11 $r',
            'd <a4 12 $a',
            'd <a4 13 $b',
            'd mp 14 0',
            'd mp 15 1',
            'd mp 16 2',
            'd mp 17 3',
            'm m.Csym'
        ],
        [
            'hyp Classes(g,m,r) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp c@g $',
            'hyp (a,b)@r $',
            'hyp (b,c)@r $',
            'd Cdef 0',
            'd .&2 6',
            'd .&2 7',
            'd .&2 8',
            'd .&1 9',
            'd m.bIn 10 1',
            'd m.bIn 11 2',
            'd m.bIn 12 3',
            'd mp 13 4',
            'd mp 14 5',
            'm FixedCtrans'
        ],
        [
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $c@$g $',
            'hyp ($a,$b)@$r $',
            'hyp ($b,$c)@$r $',
            'd vvvvvv>>>>>>FixedCtrans g m r a b c',
            'd .Vcn 6 #g',
            'd v.Vcn 7 #m',
            'd vv.Vcn 8 #r',
            'd vvv.Vcn 9 #a',
            'd vvvv.Vcn 10 #b',
            'd vvvvv.Vcn 11 #c',
            'd <a4 12 $g',
            'd <a4 13 $m',
            'd <a4 14 $r',
            'd <a4 15 $a',
            'd <a4 16 $b',
            'd <a4 17 $c',
            'd mp 18 0',
            'd mp 19 1',
            'd mp 20 2',
            'd mp 21 3',
            'd mp 22 4',
            'd mp 23 5',
            'm m.Ctrans'
        ],
        [
            'hyp Classes(g,m,r) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp c@g $',
            'hyp (b,c)@r $',
            'd Cdef 0',
            'd .&2 5',
            'd .&2 6',
            'd .&2 7',
            'd .&2 8',
            'd m.bIn 9 1',
            'd m.bIn 10 2',
            'd m.bIn 11 3',
            'd mp 12 4',
            'm FixedCshift'
        ],
        [
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $c@$g $',
            'hyp ($b,$c)@$r $',
            'd vvvvvv>>>>>FixedCshift g m r a b c',
            'd .Vcn 5 #g',
            'd v.Vcn 6 #m',
            'd vv.Vcn 7 #r',
            'd vvv.Vcn 8 #a',
            'd vvvv.Vcn 9 #b',
            'd vvvvv.Vcn 10 #c',
            'd <a4 11 $g',
            'd <a4 12 $m',
            'd <a4 13 $r',
            'd <a4 14 $a',
            'd <a4 15 $b',
            'd <a4 16 $c',
            'd mp 17 0',
            'd mp 18 1',
            'd mp 19 2',
            'd mp 20 3',
            'd mp 21 4',
            'm m.Cshift'
        ]
    ],
    criterion:[
        [
            'hyp Group($g,$m,$e) $',
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp ($a,$b)@$r $',
            'd m.InvClosed 0 2',
            'd m.Cshift 1 5 2 3 4',
            'd m.InvLeft 0 2',
            'd <<a8 7 6 1',
            'm Cdown'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp ($e,At($m,(Ginv($g,$m,$e,$a),$b)))@$r $',
            'd m.InvClosed 0 2',
            'd m.Gclosed 0 5 3',
            'd m.Gidentity 0',
            'd m.Cshift 1 2 7 6 4',
            'd m.GunitR 0 2',
            'd <<a8 9 8 1',
            'd m.Gassoc 0 2 5 3',
            'd m.InvRight 0 2',
            'd <<a8 12 11 1',
            'd m.GunitL 0 3',
            'd <<a8 14 13 1',
            'd .=s 15',
            'd <<a8 16 10 1',
            'm Cup'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp Classes($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'd >Cdown 0 1 2 3',
            'd >Cup 0 1 2 3',
            'd .<> 4 5',
            'm m.Ccriterion'
        ]
    ],
    subgroupDefinition:[
        [
            'define prd Subgroup g,m,e,h ((h<g)&(e@h))&((Vu:(u@h>Vv:(v@h>At(m,(u,v))@h)))&(Vu:(u@h>Ginv(g,m,e,u)@h)))'
        ],
        [
            'd dvSubgroup',
            'd .Ve 0',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'm Sall'
        ],
        [
            'd vSall h',
            'd <a4 0 #nf($h,u,v)',
            'm m.SubDef'
        ]
    ],
    normal:[
        [
            'define prd Normal g,m,e,h Subgroup(g,m,e,h)&(Vu:(u@h>Vv:(v@g>At(m,(Ginv(g,m,e,v),At(m,(u,v))))@h)))'
        ],
        [
            'd dvNormal',
            'd .Ve 0',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'm Nall'
        ],
        [
            'd vNall h',
            'd <a4 0 #nf($h,u,v)',
            'm m.NormalDef'
        ]
    ],
    sub:[
        [
            'd vd{@|} w w g (e,w)@r',
            'd <a4 0 $x',
            'm Htest'
        ],
        [
            'hyp $a@{w@g|(e,w)@r} $',
            'd Htest $a',
            'd <<.<>1 1 0',
            'm m.Hout'
        ],
        [
            'hyp $a@g $',
            'hyp (e,$a)@r $',
            'd Htest $a',
            'd .& 0 1',
            'd <<.<>2 2 3',
            'm m.Hin'
        ],
        [
            'hyp u@{w@g|(e,w)@r} $',
            'd m.Hout 0',
            'd .&1 1',
            'm Hcontained'
        ],
        [
            'd v>Hcontained u',
            'd d< {w@g|(e,w)@r} u g',
            'd <<.<>2 1 0',
            'm m.Hsubset'
        ]
    ],
    stable:[
        [
            'define prd RightStable g,m,r Vu:(u@g>Vv:(v@g>Vw:(w@g>((u,v)@r>(At(m,(u,w)),At(m,(v,w)))@r))))'
        ],
        [
            'hyp RightStable(g,m,r) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp c@g $',
            'hyp (a,b)@r $',
            'd dvRightStable',
            'd .Ve 5',
            'd .Ve 6',
            'd .Ve 7',
            'd <<.<>1 8 0',
            'd m.bIn 9 1',
            'd m.bIn 10 2',
            'd m.bIn 11 3',
            'd mp 12 4',
            'm FixedCright'
        ],
        [
            'hyp RightStable($g,$m,$r) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $c@$g $',
            'hyp ($a,$b)@$r $',
            'd vvvvvv>>>>>FixedCright g m r a b c',
            'd .Vcn 5 #g',
            'd v.Vcn 6 #m',
            'd vv.Vcn 7 #r',
            'd vvv.Vcn 8 #a',
            'd vvvv.Vcn 9 #b',
            'd vvvvv.Vcn 10 #c',
            'd <a4 11 $g',
            'd <a4 12 $m',
            'd <a4 13 $r',
            'd <a4 14 $a',
            'd <a4 15 $b',
            'd <a4 16 $c',
            'd mp 17 0',
            'd mp 18 1',
            'd mp 19 2',
            'd mp 20 3',
            'd mp 21 4',
            'm m.Cright'
        ]
    ],
    subgroup:[
        [
            'hyp Group(g,m,e) $',
            'hyp Classes(g,m,r) $',
            'hyp u@{w@g|(e,w)@r} $',
            'hyp v@{w@g|(e,w)@r} $',
            'd m.Hout 2',
            'd .&1 4',
            'd .&2 4',
            'd m.Hout 3',
            'd .&1 7',
            'd .&2 7',
            'd m.Gidentity 0',
            'd m.Gclosed 0 5 8',
            'd m.Cshift 1 5 10 8 9',
            'd m.GunitR 0 5',
            'd <<a8 13 12 1',
            'd m.Ctrans 1 10 5 11 6 14',
            'd m.Hin 11 15',
            'm Hmul'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp Classes(g,m,r) $',
            'hyp u@{w@g|(e,w)@r} $',
            'd <a6 0 v',
            'd <a6 1 v',
            'd <a6 2 v',
            'd v>Hmul 3 4 5',
            'm HmulV'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp Classes(g,m,r) $',
            'hyp u@{w@g|(e,w)@r} $',
            'd m.Hout 2',
            'd .&1 3',
            'd .&2 3',
            'd m.Gidentity 0',
            'd m.Csym 1 6 4 5',
            'd m.Ccriterion 0 1 4 6',
            'd <<.<>1 8 7',
            'd m.InvClosed 0 4',
            'd m.GunitR 0 10',
            'd <<a8 11 9 1',
            'd m.Hin 10 12',
            'm Hinv'
        ],
        [
            'hyp Group(g,m,e) $',
            'hyp Classes(g,m,r) $',
            'd m.Gidentity 0',
            'd m.Crefl 1 2',
            'd m.Hin 2 3',
            'd m.Hsubset',
            'd .& 5 4',
            'd <a6 0 u',
            'd <a6 1 u',
            'd v>HmulV 7 8',
            'd v>Hinv 7 8',
            'd .& 9 10',
            'd .& 6 11',
            'd m.SubDef {w@g|(e,w)@r}',
            'd <<.<>2 13 12',
            'm m.Hsubgroup'
        ]
    ],
    hom:[
        [
            'define prd Hom g,m,k,n,f Fn(f,g,k)&(Vu:(u@g>Vv:(v@g>At(f,At(m,(u,v)))=At(n,(At(f,u),At(f,v))))))'
        ],
        [
            'hyp Hom(g,m,k,n,f) $',
            'd dvHom',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'd .Ve 4',
            'd .Ve 5',
            'd <<.<>1 6 0',
            'm HomDef'
        ],
        [
            'hyp Hom(g,m,k,n,f) $',
            'd HomDef 0',
            'd .&1 1',
            'm FixedHomMap'
        ],
        [
            'hyp Hom($g,$m,$k,$n,$f) $',
            'd vvvvv>FixedHomMap g m k n f',
            'd .Vcn 1 #g',
            'd v.Vcn 2 #m',
            'd vv.Vcn 3 #k',
            'd vvv.Vcn 4 #n',
            'd vvvv.Vcn 5 #f',
            'd <a4 6 $g',
            'd <a4 7 $m',
            'd <a4 8 $k',
            'd <a4 9 $n',
            'd <a4 10 $f',
            'd mp 11 0',
            'm m.HomMap'
        ],
        [
            'hyp Hom(g,m,k,n,f) $',
            'hyp a@g $',
            'hyp b@g $',
            'd HomDef 0',
            'd .&2 3',
            'd m.bIn 4 1',
            'd m.bIn 5 2',
            'm FixedHomMul'
        ],
        [
            'hyp Hom($g,$m,$k,$n,$f) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'd vvvvvvv>>>FixedHomMul g m k n f a b',
            'd .Vcn 3 #g',
            'd v.Vcn 4 #m',
            'd vv.Vcn 5 #k',
            'd vvv.Vcn 6 #n',
            'd vvvv.Vcn 7 #f',
            'd vvvvv.Vcn 8 #a',
            'd vvvvvv.Vcn 9 #b',
            'd <a4 10 $g',
            'd <a4 11 $m',
            'd <a4 12 $k',
            'd <a4 13 $n',
            'd <a4 14 $f',
            'd <a4 15 $a',
            'd <a4 16 $b',
            'd mp 17 0',
            'd mp 18 1',
            'd mp 19 2',
            'm m.HomMul'
        ]
    ],
    homUnit:[
        // With parameters, a left-to-right #rp might have to search $f
        // before reaching ee. Approach it from the right and use the
        // equality of ordered pairs for the product on the other side.
        [
            'hyp Group($g,$m,$e) $',
            'hyp Group($k,$n,$j) $',
            'hyp Hom($g,$m,$k,$n,$f) $',
            'd m.Gidentity 0',
            'd :m.HomMap,m.MapClose 2 3',
            'd m.HomMul 2 3 3',
            'd m.GunitL 0 3',
            'd .=s 5',
            'd <<a8 6 7 -1',
            'd m.InvClosed 1 4',
            'd m.Gassoc 1 9 4 4',
            'd <<a8 8 10 -1',
            'd m.InvLeft 1 4',
            'd .=t 11 12',
            'd a7 At($f,$e)',
            'd .=r() 12 14',
            'd m.GunitL 1 4',
            'd .=s 16',
            'd :.=s,<<a8 15 17 -1',
            'd .=t 18 13',
            'm m.HomUnit'
        ]
    ],
    homInv:[
        [
            'hyp Group($g,$m,$e) $',
            'hyp Group($k,$n,$j) $',
            'hyp Hom($g,$m,$k,$n,$f) $',
            'hyp $a@$g $',
            'd m.InvClosed 0 3',
            'd m.HomMul 2 4 3',
            'd m.InvLeft 0 3',
            'd .=s 5',
            'd <<a8 6 7 -1',
            'd m.HomUnit 0 1 2',
            'd .=t 8 9',
            'd :m.HomMap,m.MapClose 2 3',
            'd :m.HomMap,m.MapClose 2 4',
            'd m.InvEq 1 11 12 10',
            'd .=s 13',
            'm m.HomInv'
        ]
    ],
    kernelDefinition:[
        // Only g, f and j enter the scope of the kernel's bound x.
        // The tested element a can itself contain a free x.
        [
            'd vd{@|} x x #nf($g,x) At(#nf($f,x),x)=#nf($j,x)',
            'd <a4 0 $a',
            'm KerTest'
        ],
        [
            'hyp $a@#nf($g,x) $',
            'hyp At(#nf($f,x),$a)=#nf($j,x) $',
            'd KerTest $a #nf($g,x) #nf($f,x) #nf($j,x)',
            'd .& 0 1',
            'd <<.<>2 2 3',
            'm m.KerIn'
        ],
        [
            'hyp $a@{x@#nf($g,x)|At(#nf($f,x),x)=#nf($j,x)} $',
            'd KerTest $a #nf($g,x) #nf($f,x) #nf($j,x)',
            'd <<.<>1 1 0',
            'm m.KerOut'
        ]
    ],
    fiber:[
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $a=$b $',
            'd m.InvLeft 0 1',
            'd .=s 4',
            'd <<a8 3 5 -1',
            'd .=s 6',
            'm DiffTo'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp At($m,(Ginv($g,$m,$e,$a),$b))=$e $',
            'd m.InvClosed 0 1',
            'd m.InvRight 0 1',
            'd m.CompareLR 0 4 1 2 5 3',
            'm DiffFrom'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'd >DiffTo 0 1 2',
            'd >DiffFrom 0 1 2',
            'd .<> 3 4',
            'm m.Diff'
        ],
        [
            'hyp Group(#nf($g,x),$m,$e) $',
            'hyp Group($k,$n,#nf($j,x)) $',
            'hyp Hom(#nf($g,x),$m,$k,$n,#nf($f,x)) $',
            'hyp $a@#nf($g,x) $',
            'hyp $b@#nf($g,x) $',
            'd :m.HomMap,m.MapClose 2 3',
            'd :m.HomMap,m.MapClose 2 4',
            'd m.Diff 1 5 6',
            'd m.InvClosed 0 3',
            'd m.HomMul 2 8 4',
            'd m.HomInv 0 1 2 3',
            'd a7 At(#nf($f,x),$b)',
            'd .=r() 10 11',
            'd <<a8 12 9 -1',
            'd .=s 13',
            'd a7 #nf($j,x)',
            'd .=r= 14 15',
            'd .<>t 7 16',
            'd m.Gclosed 0 8 4',
            'd >m.KerIn 18 #nf($f,x) #nf($j,x)',
            'd >:m.KerOut,.&2 At($m,(Ginv(#nf($g,x),$m,$e,$a),$b)) #nf($g,x) #nf($f,x) #nf($j,x)',
            'd .<> 19 20',
            'd .<>t 17 21',
            'm m.Fiber'
        ]
    ],
    injectiveDefinition:[
        [
            'define prd OneToOne g,k,f Fn(f,g,k)&(Va:(a@g>Vb:(b@g>(At(f,a)=At(f,b)>a=b))))'
        ]
    ],
    kernelSubset:[
        [
            'hyp $a@{x@#nf($g,x)|At(#nf($f,x),x)=#nf($j,x)} $',
            'd m.KerOut 0',
            'd .&1 1',
            'm KerCarrier'
        ],
        [
            'd v>KerCarrier #u #u #nf($g,x) #nf($f,x) #nf($j,x)',
            'd d< {x@#nf($g,x)|At(#nf($f,x),x)=#nf($j,x)} #u #nf($g,x)',
            'd <<.<>2 1 0',
            'm m.KerSubset'
        ]
    ],
    action:[
        [
            'define prd Action g,m,e,s,p Fn(p,gXs,s)&((Vw:(w@s>At(p,(e,w))=w))&(Vu:(u@g>Vv:(v@g>Vw:(w@s>At(p,(At(m,(u,v)),w))=At(p,(u,At(p,(v,w)))))))))'
        ],
        [
            'hyp Action(g,m,e,s,p) $',
            'd dvAction',
            'd .Ve 1',
            'd .Ve 2',
            'd .Ve 3',
            'd .Ve 4',
            'd .Ve 5',
            'd <<.<>1 6 0',
            'm ActionTerms'
        ],
        [
            'hyp Action(g,m,e,s,p) $',
            'd ActionTerms 0',
            'd .&1 1',
            'm FixedActMap'
        ],
        [
            'hyp Action($g,$m,$e,$s,$p) $',
            'd vvvvv>FixedActMap g m e s p',
            'd .Vcn 1 #g',
            'd v.Vcn 2 #m',
            'd vv.Vcn 3 #e',
            'd vvv.Vcn 4 #s',
            'd vvvv.Vcn 5 #p',
            'd <a4 6 $g',
            'd <a4 7 $m',
            'd <a4 8 $e',
            'd <a4 9 $s',
            'd <a4 10 $p',
            'd mp 11 0',
            'm ActionMap'
        ],
        [
            'hyp Action($g,$m,$e,$s,$p) $',
            'hyp $a@$g $',
            'hyp $x@$s $',
            'd ActionMap 0',
            'd .Xi 1 2',
            'd m.MapClose 3 4',
            'm m.ActClosed'
        ],
        [
            'hyp Action(g,m,e,s,p) $',
            'hyp x@s $',
            'd ActionTerms 0',
            'd .&2 2',
            'd .&1 3',
            'd m.bIn 4 1',
            'm FixedActUnit'
        ],
        [
            'hyp Action($g,$m,$e,$s,$p) $',
            'hyp $x@$s $',
            'd vvvvvv>>FixedActUnit g m e s p x',
            'd .Vcn 2 #g',
            'd v.Vcn 3 #m',
            'd vv.Vcn 4 #e',
            'd vvv.Vcn 5 #s',
            'd vvvv.Vcn 6 #p',
            'd vvvvv.Vcn 7 #x',
            'd <a4 8 $g',
            'd <a4 9 $m',
            'd <a4 10 $e',
            'd <a4 11 $s',
            'd <a4 12 $p',
            'd <a4 13 $x',
            'd mp 14 0',
            'd mp 15 1',
            'm m.ActUnit'
        ],
        [
            'hyp Action(g,m,e,s,p) $',
            'hyp a@g $',
            'hyp b@g $',
            'hyp x@s $',
            'd ActionTerms 0',
            'd .&2 4',
            'd .&2 5',
            'd m.bIn 6 1',
            'd m.bIn 7 2',
            'd m.bIn 8 3',
            'm FixedActMul'
        ],
        [
            'hyp Action($g,$m,$e,$s,$p) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $x@$s $',
            'd vvvvvvvv>>>>FixedActMul g m e s p a b x',
            'd .Vcn 4 #g',
            'd v.Vcn 5 #m',
            'd vv.Vcn 6 #e',
            'd vvv.Vcn 7 #s',
            'd vvvv.Vcn 8 #p',
            'd vvvvv.Vcn 9 #a',
            'd vvvvvv.Vcn 10 #b',
            'd vvvvvvv.Vcn 11 #x',
            'd <a4 12 $g',
            'd <a4 13 $m',
            'd <a4 14 $e',
            'd <a4 15 $s',
            'd <a4 16 $p',
            'd <a4 17 $a',
            'd <a4 18 $b',
            'd <a4 19 $x',
            'd mp 20 0',
            'd mp 21 1',
            'd mp 22 2',
            'd mp 23 3',
            'm m.ActMul'
        ]
    ],
    // Lift equality through At(f, x) once, then apply it in each argument.
    // This avoids generalizing a proof over eight parameters when a learner
    // first uses the criterion. All intermediate recordings are inlined.
    samePoint:[
        [
            'hyp u=v $',
            'd a7 At(p,u)',
            'd <<a8 0 1 -1',
            'm FixedValueEq'
        ],
        [
            'hyp $u=$v $',
            'd vvv>FixedValueEq p u v',
            'd .Vcn 1 #p',
            'd v.Vcn 2 #u',
            'd vv.Vcn 3 #v',
            'd <a4 4 $p',
            'd <a4 5 $u',
            'd <a4 6 $v',
            'd mp 7 0',
            'm ValueEq'
        ],
        [
            'hyp $u=$v $',
            'd a7 $x',
            'd .=r() 0 1',
            'd ValueEq 2 $p',
            'm MoveLeft'
        ],
        [
            'hyp $u=$v $',
            'd a7 $x',
            'd .=r() 1 0',
            'd ValueEq 2 $p',
            'm MoveRight'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp Action($g,$m,$e,$s,$p) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $x@$s $',
            'hyp At($p,($a,$x))=At($p,($b,$x)) $',
            'd m.InvClosed 0 2',
            'd m.ActMul 1 6 3 4',
            'd m.ActMul 1 6 2 4',
            'd m.InvLeft 0 2',
            'd MoveLeft 9 $p $x',
            'd m.ActUnit 1 4',
            'd .=t 10 11',
            'd .=s 8',
            'd .=t 13 12',
            'd MoveRight 5 $p Ginv($g,$m,$e,$a)',
            'd .=s 15',
            'd .=t 7 16',
            'd .=t 17 14',
            'm MatchTo'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp Action($g,$m,$e,$s,$p) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $x@$s $',
            'hyp At($p,(At($m,(Ginv($g,$m,$e,$a),$b)),$x))=$x $',
            'd m.InvClosed 0 2',
            'd m.Gclosed 0 6 3',
            'd m.ActMul 1 2 7 4',
            'd MoveRight 5 $p $a',
            'd .=t 8 9',
            'd m.Gassoc 0 2 6 3',
            'd m.InvRight 0 2',
            'd MoveLeft 12 $m $b',
            'd m.GunitL 0 3',
            'd .=t 13 14',
            'd .=s 11',
            'd .=t 16 15',
            'd MoveLeft 17 $p $x',
            'd .=s 10',
            'd .=t 19 18',
            'm MatchFrom'
        ],
        [
            'hyp Group($g,$m,$e) $',
            'hyp Action($g,$m,$e,$s,$p) $',
            'hyp $a@$g $',
            'hyp $b@$g $',
            'hyp $x@$s $',
            'd >MatchTo 0 1 2 3 4',
            'd >MatchFrom 0 1 2 3 4',
            'd .<> 5 6',
            'm m.ActSame'
        ]
    ]
};

export const symmetryProblems=[
    {key:'graph',target:'Fn(f,d,r),Fn(h,d,r),f<h⊢Vx:((x@d)>(At(f,x)=At(h,x)))'},
    {key:'ext',target:'Fn(f,d,r),Fn(h,d,r),Vx:((x@d)>(At(f,x)=At(h,x)))⊢f=h'},
    {key:'right',issuedRule:'m.GinvR',target:'Group(g,m,e),a@g,b@g,At(m,(b,a))=e⊢At(m,(a,b))=e'},
    {key:'unit',issuedRule:'m.GunitR',target:'Group(g,m,e),a@g⊢At(m,(a,e))=a'},
    {key:'unique',issuedRule:'m.CompareLR',target:'Group(g,m,e),a@g,b@g,c@g,At(m,(b,a))=e,At(m,(a,c))=e⊢b=c'},
    {key:'existence',issuedRule:'m.Gunique',target:'Group(g,m,e),a@g⊢(E!b:((b@g)&(At(m,(b,a))=e)))'},
    {key:'interchange',target:'Group(g,m,e),Group(g,n,e),a@g,b@g,(Vw:(w@g>Vx:(x@g>Vy:(y@g>Vz:(z@g>At(n,(At(m,(w,x)),At(m,(y,z))))=At(m,(At(n,(w,y)),At(n,(x,z)))))))))⊢(At(n,(a,b))=At(m,(a,b)))&(At(m,(a,b))=At(m,(b,a)))'},
    {key:'equation',target:'Group(g,m,e),a@g,b@g,x@g⊢(At(m,(a,x))=b)<>(x=At(m,(Ginv(g,m,e,a),b)))'},
    {key:'reverse',issuedRule:'m.Gproduct',target:'Group(g,m,e),a@g,b@g⊢Ginv(g,m,e,At(m,(a,b)))=At(m,(Ginv(g,m,e,b),Ginv(g,m,e,a)))'},
    {key:'commute',target:'Group(g,m,e),a@g,b@g,(Vx:((x@g)>(At(m,(x,x))=e)))⊢At(m,(a,b))=At(m,(b,a))'},
    {key:'conjugate',target:'Group(g,m,e),z@g,a@g,b@g⊢At(m,(At(m,(Ginv(g,m,e,z),At(m,(a,z)))),At(m,(Ginv(g,m,e,z),At(m,(b,z))))))=At(m,(Ginv(g,m,e,z),At(m,(At(m,(a,b)),z))))'},
    {key:'translation',target:'Group(g,m,e),Fn(f,g,g),Vu:(u@g>Vv:(v@g>At(f,At(m,(u,v)))=At(m,(u,At(f,v))))),a@g,b@g,At(f,a)=a⊢At(f,b)=b'},
    {key:'coset',issuedRule:'m.Ccriterion',target:'Group(g,m,e),Classes(g,m,r),a@g,b@g⊢((a,b)@r)<>((e,At(m,(Ginv(g,m,e,a),b)))@r)'},
    {key:'subgroup',issuedRule:'m.Hsubgroup',target:'Group(g,m,e),Classes(g,m,r)⊢Subgroup(g,m,e,{w@g|((e,w)@r)})'},
    {key:'need',target:'Group(g,m,e),Classes(g,m,r),RightStable(g,m,r)⊢Normal(g,m,e,{w@g|((e,w)@r)})'},
    {key:'enough',target:'Group(g,m,e),Classes(g,m,r),Normal(g,m,e,{w@g|((e,w)@r)})⊢RightStable(g,m,r)'},
    {key:'indexTwo',target:'Group(g,m,e),Classes(g,m,r),s@g,(Vx:((x@g)>(((e,x)@r)|((s,x)@r))))⊢Normal(g,m,e,{w@g|((e,w)@r)})'},
    {key:'cross',target:'Group(g,m,e),Normal(g,m,e,h),Normal(g,m,e,k),(Vu:(u@h>u@k>u=e)),a@h,b@k⊢At(m,(a,b))=At(m,(b,a))'},
    {key:'homUnit',issuedRule:'m.HomUnit',target:'Group(g,m,e),Group(k,n,j),Hom(g,m,k,n,f)⊢At(f,e)=j'},
    {key:'homInv',issuedRule:'m.HomInv',target:'Group(g,m,e),Group(k,n,j),Hom(g,m,k,n,f),a@g⊢At(f,Ginv(g,m,e,a))=Ginv(k,n,j,At(f,a))'},
    {key:'fiber',issuedRule:'m.Fiber',target:'Group(g,m,e),Group(k,n,j),Hom(g,m,k,n,f),a@g,b@g⊢(At(f,a)=At(f,b))<>(At(m,(Ginv(g,m,e,a),b))@{x@g|(At(f,x)=j)})'},
    {key:'injective',target:'Group(g,m,e),Group(k,n,j),Hom(g,m,k,n,f)⊢OneToOne(g,k,f)<>({x@g|(At(f,x)=j)}={e})'},
    {key:'kernel',target:'Group(g,m,e),Group(k,n,j),Hom(g,m,k,n,f)⊢Normal(g,m,e,{x@g|(At(f,x)=j)})'},
    {key:'samePoint',issuedRule:'m.ActSame',target:'Group(g,m,e),Action(g,m,e,s,p),a@g,b@g,x@s⊢(At(p,(a,x))=At(p,(b,x)))<>(At(p,(At(m,(Ginv(g,m,e,a),b)),x))=x)'},
    {key:'predict',target:'Group(g,m,e),Action(g,m,e,s,p),a@g,b@g,x@s,y@s,At(p,(a,x))=At(p,(b,x)),~(At(p,(a,y))=At(p,(b,y)))⊢Et:((t@g)&((At(p,(t,x))=x)&~(At(p,(t,y))=y)))'},
    {key:'changePoint',target:'Group(g,m,e),Action(g,m,e,s,p),a@g,b@g,x@s⊢(x=At(p,(a,x)))<>(At(p,(At(m,(Ginv(g,m,e,b),At(m,(a,b)))),At(p,(Ginv(g,m,e,b),x))))=At(p,(Ginv(g,m,e,b),x)))'}
];

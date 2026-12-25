// Used beside the actual definition on the type shelf and in statements.
export const typeAbbreviations={
    not:'not a　即 a -> False，给出从 a 的证据推出矛盾的函数',
    NW:'NW　根标签是布尔值的树。0b 没有子树，1b 恰有一棵子树。',
    leZ:'leZ x y　即 (x=y) + (Sk:nat,addZ x (pos k)=y)',
    naiveqv:'naiveqv a b　从 a 到 b 的函数，连同一个既是左逆又是右逆的函数和两份往返证明',
    isProp:'isProp a　即 Px:a,Py:a,x=y',
    isContr:'isContr a　即 Sx:a,Py:a,x=y',
    isSet:'isSet a　即 Px:a,Py:a,isProp (x=y)',
    loop_pow:'loop_pow n　沿圆周绕 n 圈的基点环。负数表示反向，零圈是 refl base。',
    code_S1:'code_S1 x　圆周的整数覆盖在 x 处的纤维。code_S1 base 算成 Z。',
    Join:'Join a b　即 Pushout (a X b) pr0 pr1',
    Wedge:'Wedge x y　即 Pushout True (Lu:True,x) (Lu:True,y)',
    S3:'S3　即 Sus S2，二维球面的悬挂',
    Aleph:'Aleph 0 算成 nat。Aleph (succ n) 算成 Aleph n -> Bool。'
};

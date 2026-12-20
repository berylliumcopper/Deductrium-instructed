// Reward IDs and rule names are save keys. Keep former exercise labels for search only.
const propRules = `
.i .t .ne .ni .cs .a30 .a31 .a32 .m .mn .m1 .m2 .m& .m&1 .m&2
.<> .<>1 .<>2 .<>i .<>s .<>t .<>& .<>r> .<>rn .<>r<> .<>r& .<>r|
.& .&1 .&2 .&n1 .&n2 .&s .&a .&m1 .&m2
.|i .|1 .|2 .|n .|n1 .|n2 .|s .|a .|m
.n|& .n&| .nn|& .nn&| .|nn& .&nn|
.n .a3<> .a31<> .a32<> .>TF .>FU .>| .<>TT .<>FF .<>TF .<>FT`;
const firstOrderRules = `
.nEVn .nVEn .nVVn .nEn .Ve .Vs .V&1 .V&2 .V& .Ee .Ei .Eirp .Erp .Es .EV .E|1 .E|2 .E|
.Vnf .Vnf> .V>nf .Vnf| .V|nf .Vnf& .V&nf .Enf .Enf> .E>nf .Enf| .E|nf .Enf& .E&nf
.Emp .Vcn .Ecn .Vcn<> .Ecn<> .=s .=t .=r= .=r@ .<>rV .<>rE`;
const arithmeticRules = `
.=Se .=Si .=S .=r+ .=r* .0+ .S+ .+@N .pred .+s .+a .+e .+=0 .0* .*@N .S* .*s .*+d .+*d .*a .*=0 .*n=0 .*e`;
const zfcAxioms = {
    '.aext':'aExt', '.apair':'aPair', '.areg':'aReg', '.asep':'aSep',
    '.aunion':'aUnion', '.apow':'aPow', '.arepl':'aRepl', '.ainf':'aInf', '.achoice':'aChoice'
};
const rules = list => list.trim().split(/\s+/);

export const theoremPacks = [
    {
        id:'.prop', title:'命题逻辑定理包', sourceLine:274,
        questionAlias:'在共同前提下使用分离规则',
        rules:rules(propRules), requires:{},
        purpose:'从合取中取出一项、把两条蕴含接起来，或在复合命题中替换等价的子式，都有现成的规则。规则名前的点也要输入。',
        example:'如果第 1 行是 P→Q，第 2 行是 Q→R，输入 d .t 1 2，得到 P→R。若手中的第 1 行是 (P→Q)∧R，可以先用 d .&1 1 取出 P→Q。',
    },
    {
        id:'.1st', title:'一阶逻辑定理包', sourceLine:399,
        questionAlias:'把全称量词移出蕴含的前件',
        rules:rules(firstOrderRules), requires:{},
        purpose:'可以给约束变量改名，把量词移过联结词，或在量词内部替换等价式。遇到 #nf，先检查指定变量是否在相应公式中自由出现。',
        example:'若第 1 行是 ∀x:x=a，输入 d .Vcn 1 y，得到 ∀y:y=a。若把新变量选成 a，原本自由的 a 也会被量词约束，换名就不成立。',
    },
    {
        id:'.zfc', title:'ZFC 公理简写包', sourceLine:517,
        questionAlias:'证明由两个元素组成的集合唯一存在',
        rules:Object.keys(zfcAxioms), requires:zfcAxioms,
        purpose:'每条简写只在取得相应公理后可用。例如已有配对公理，就能调用 .apair。以后取得并集公理时，.aunion 也会自动出现。',
        example:'已有外延公理时，给 .aext 的两个全称量词依次代入 A、B，得到 (∀z (z∈A↔z∈B))→A=B。把逐个比较成员的证明概括到所有 z，再用 mp 得出 A=B。',
    },
    {
        id:'kit+*', title:'自然数加法与乘法定理包', sourceLine:759,
        questionAlias:'证明自然数乘法对加法的分配律',
        rules:rules(arithmeticRules), requires:{},
        purpose:'包里有自然数的加法交换律、乘法分配律和消去律等。先看规则的前件，乘法消去要求公因子是后继数，不能把零消去。',
        example:'已有 x@N 和 y@N，想把 x+y 换成 y+x。用 .+s 指定 x、y，再用两次 mp，得到 x+y=y+x。对含负号的整数，还要先通过整数运算的定义转到自然数。',
    }
];

// Prerequisites of the displayed worked proof only. Choosing the exercise
// never grants these packs; learners can also write a different proof.
const walkthroughPacks = new Map([
    [397, ['.prop']], [398, ['.prop']],
    [437, ['.prop']], [564, ['.prop']], [575, ['.prop', '.1st', 'kit+*']],
    [609, ['.prop']], [682, ['.prop']], [739, ['.prop']], [763, ['.prop']], [772, ['.prop', 'kit+*']]
]);
export const walkthroughPacksFor = q => walkthroughPacks.get(q.sourceLine) || [];

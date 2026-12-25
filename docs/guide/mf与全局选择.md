# mf 能证明哪一种全局选择

在[良序定理攻略](../../guided/guide.html#q-657)展开「选读 · mf 与全局选择函数」。在空表输入以下七条命令。这里需要元规则 mf，并且 pick 是还没用过的函数名。

```text
d v.Ecn<> x y y@x z
d v<.<>1 0
d v.Enf> x z (Ey:y@x) z@x
d v<<.<>2 2 1
mf pick x z ((Ey:y@x)>z@x)
d dfpick
d mp 4 3
```

p5 得到

```text
Vx:((Ey:y@x)>pick(x)@x)
```

这里的全局选择函数（global choice function）对每个非空集合选出一个成员。同一个集合再次出现，函数值也相同。[类论中的全局选择](https://jdh.hamkins.org/the-global-choice-principle-in-godel-bernays-set-theory/)可以用类量词断言这样一个类函数（class function）存在。旧版工作台只有集合变量，采用了另一种表达方式，给语言增加一个一元函数符号 `pick`，再陈述它的性质。

## 从逐个有解到固定一个函数

令 P(x,z) 为 (∃y y∈x) → z∈x。若 x 有成员，就用该成员作 z。若 x 为空，取 z=x 即可。前四条命令用约束变量换名和量词移动证明 ∀x ∃z P(x,z)，到这里还没有引入任何选元函数。

第五条命令 `mf pick x z ((Ey:y@x)>z@x)` 调用[函数公理模式](../../guided/engine/fs/initial.js#L42)。[推理内核](../../guided/engine/fs/formalsystem.js#L1387)检查新名字、参数和自由变量等条件，生成公理 `dfpick`。它不要求证明解唯一。

```text
(∀x ∃z P(x,z)) → (∀x P(x,pick(x)))
```

最后两条命令读出公理，再用分离规则（modus ponens）取得后件。**p5 用到了新增的公理实例。** 它不依赖游戏里的 `aChoice`。

要论证原语言中的可定义性（definability），还需找出只用原语言写成、对每个非空 x 唯一指定一个成员的公式。P 做不到这一点。例如 x={1,2} 时，P(x,1) 和 P(x,2) 都成立。单靠 ZFC 不能证明存在可定义的全局选择函数，见 [Andrew Marks 的集合论讲义，第 14 页](https://math.berkeley.edu/~marks/notes/set_theory_notes_4.pdf#page=14)。

有正则公理、ZFC 公理简写包和特称元定理时，在同一张表接着输入这三行，就能把非空条件写成集合不等于空集。先由正则公理取出一个成员，再将这个存在结论接到 p5 前面。

```text
d .areg
d vce.&1 6
d v.t 7 5
```

p8 得到 `Vx:(~(x={})>pick(x)@x)`。

## 为什么不能省掉非空条件

`mf badpick x z z@x` 也能生成公理，但它的前件是 ∀x ∃z z∈x。把 x 取成空集就能否定这个前件。已取得空集定义 `d{}` 后，在另一张空表输入下面六条命令，末行得到 `~(Vx:Ez:z@x)`。

```text
d d{}
d .Vcn 0 z
d .nEVn z z@{}
d <<.<>2 2 1
d a4 x (Ez:z@x) {}
d <<.a30 4 3
```

前四行把“每个 z 都不属于空集”写成“不存在属于空集的 z”。第五行将全称式代入空集，最后一行用逆否推理。

## 集合族上的选择

在扩充语言里，给定由非空集合组成的集合 A，用像集记号写出 `{(x,pick(x))|x@A}`。这张集合图只记录 A 中的输入。工作台命令 `d d{|@} w x A (x,pick(x))` 展开的是图的成员判据，此处用到了允许新函数出现在像集中的规则。

良序题另有一份证明。`book657L6` 用 `.achoice` 对 Pow(a) 作选择，量词顺序是 ∀a ∃g ∀b。对于非空的 b⊆a，恰有一个 u∈b，使某个 t∈g 同时含有 b 和 u。g 在这里编码选择，未要求它恰好是由有序对组成的函数图。换一个 a 可以换一个 g，原证明没有引入 `pick`。

## 如何复核

在仓库根目录运行 `node tools/solutions/check-mf-choice.mjs`。若 Playwright 装在别处，可用 `PLAYWRIGHT_PACKAGE` 指定包目录。

- 导学版按新档推理题路线计算余额。通过「乘积元素的两个坐标为何唯一」后可花 20 mg 购买 `mf`。完成「提取第二坐标」才给 `aChoice`。「良序定理」仍需要这条公理。
- 原版在隔离的浏览器中重放「乘积元素的两个坐标为何唯一」，检查原地图的相邻格、20 mg 收费门和 `mf` 奖励。测试从原地图奖励格取款，未模拟从出生点走遍地图。原版逐行输入，导学版整表粘贴。两边各自检查 p5、用正则公理改写的 p8、错误前件及集合图的成员判据。

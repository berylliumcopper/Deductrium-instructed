// The lesson and the workbook share these definitions. The two entries
// students use in the statement have names for their intermediate states too.
export const stairNotes={
    fib:{
        title:'斐波那契数列（Fibonacci sequence）',
        signature:'fib : nat → nat',
        definition:'斐波那契数 F(i) 从编号 0 开始。前两项是 0 和 1，此后每项都是前两项的和。F(i) 在工作台写 fib i，下一项 F(i+1) 写 fib (succ i)。',
        equations:'fib 0 = 0，fib 1 = 1\nfib (i+2) = fib i + fib (i+1)',
        example:'上 0 级有一种走法，就是留在原地。上 1 级也只有一种走法。所以走法数从 1、1 开始，恰好对应 fib 1、fib 2。上 5 级要读 fib 6 = 8。',
        implementation:'笔记里的 fibPair i 保存相邻两项 (F(i+1), F(i+2))。从 (1,1) 开始，每轮把 (a,b) 换成 (b,a+b)。fib 直接给出第 0 项，求 F(i+1) 时用 pr0 (fibPair i) 取出这对数的第一项。'
    },
    diagSum:{
        title:'沿斜线的有限求和（finite summation）',
        signature:'diagSum : (nat → nat → nat) → nat → nat',
        definition:'给一张行号、列号都从 0 开始的数表 f，f m k 是第 m 行第 k 列的数。diagSum f n 把行号与列号之和等于 n 的格子加起来，每格恰好取一次。n=0 时只取 f 0 0。',
        equations:'diagSum f n = f n 0 + f (n−1) 1 + … + f 0 n\ndiagSum f 2 = f 2 0 + f 1 1 + f 0 2',
        example:'把 f 换成组合数函数 Combin。diagSum Combin 5 从 C(5,0) 加到 C(0,5)，得到 1+4+3+0+0+0 = 8。第 3、4、5 列的列号比行号大，选不出那么多位置。',
        implementation:'要用递推算出斜线和，可以先让最后一格停在任意一行 t。把从 (t+i,0) 加到 (t,i) 的和简记为 D(i,t)，工作台写 diagFrom f i t。例如 D(2,1) 从 (3,0) 加到 (1,2)。去掉最后一格后，余下两格从 (3,0) 到 (2,1)，和为 D(1,2)。这样递推就用不到自然数减法了。',
        recursion:'D(0,t) = f t 0\nD(i+1,t) = D(i,t+1) + f t (i+1)\ndiagSum f n = D(n,0)'
    }
};

export const stairLesson={
    intro:'每步可以跨一级或两级。上五级楼梯有多少种走法？把跨一级记作 1，跨两级记作 2。比如 122 和 212 是两种走法。',
    methods:[
        ['按最后一步分','最后跨两级，前面走到第三级，有 111、12、21 三种。最后跨一级，前面走到第四级，有 1111、112、121、211、22 五种。合起来有 3+5 = 8 种。一般地，走到第 i+2 级，去掉最后一步，就回到第 i 级或第 i+1 级。反过来，给这两组分别补上 2 或 1，就能走到第 i+2 级。'],
        ['按跨两级的次数分','一次也没有，就只有 11111。恰好一次，要在四步里选一个位置放 2，有 2111、1211、1121、1112 四种。恰好两次，要在三步里选两个位置，得到 122、212、221。合起来有 1+4+3 = 8 种。若每次只走一级，上 n 级要走 n 步。每跨一次两级就少走一步，所以跨两级恰好 k 次时共走 n−k 步。从这些步中选出 k 个位置放 2，其余位置全放 1。用 C(m,k) 表示从 m 个位置中选 k 个的选法数，也就是练习「定义 Combin」中构造的 Combin m k。本组有 C(n−k,k) 种走法。令 k 从 0 取到 n，若 k>n−k，相应的选法数就是 0。']
    ],
    legend:'diagSum Combin n 是杨辉三角的斜线和，fib (succ n) 是斐波那契数 F(n+1)。',
    claim:'证明任意高度的两种计数都相同。左边按跨两级的次数求和，右边按最后一步递推。工作台把 n+1 写作 succ n。',
    target:'Pn:nat, diagSum Combin n = fib (succ n)',
    setup:[
        'fibPair := ind_nat (Li:nat.nat X nat) (1,1) (Li:nat.Lp:nat X nat.(pr1 p,add (pr0 p) (pr1 p)))',
        'fib := ind_nat (Li:nat.nat) 0 (Li:nat.Lv:nat.pr0 (fibPair i))',
        'diagFrom := Lf:nat->nat->nat.ind_nat (Li:nat.nat->nat) (Lt:nat.f t 0) (Li:nat.Ld:nat->nat.Lt:nat.add (d (succ t)) (f t (succ i)))',
        'diagSum := Lf:nat->nat->nat.Ln:nat.diagFrom f n 0'
    ]
};

// Standalone solutions. No entries from a player's earlier notebook are
// assumed, and neither solution uses the polynomial command it unlocks.
const logic = ['macro','hyp','1st','a7','a8','.prop','.1st','mdt','midt','mct','mcvt','mcmt'];
const apply = d => [
    [
        'hyp Vx:Vy:(x@'+d+'>y@'+d+'>$P)',
        'hyp #nf($a,y)@'+d,
        'hyp $b@'+d,
        'd <a4 0 #nf($a,y)',
        'd <a4 3 $b',
        'd mp 4 1',
        'd mp 5 2',
        'm fit'+d+'2'
    ],[
        'hyp Vx:Vy:Vz:(x@'+d+'>y@'+d+'>z@'+d+'>$P)',
        'hyp #nf($a,y,z)@'+d,
        'hyp #nf($b,z)@'+d,
        'hyp $c@'+d,
        'd <a4 0 #nf($a,y,z)',
        'd <a4 4 #nf($b,z)',
        'd <a4 5 $c',
        'd mp 6 1',
        'd mp 7 2',
        'd mp 8 3',
        'm fit'+d+'3'
    ]
];
const applicationSteps = d => [
    ['把两个数代入通式','fit'+d+'2 先读一条形如 Vx:Vy:(x@'+d+'>y@'+d+'>$P) 的定理，再读两行成员证明。代入 x 时，y 还在量词下面，所以要用 #nf($a,y) 避免把第一项中的自由变量绑住。'],
    ['把三个数代入通式','分配律和结合律各带三个量词。fit'+d+'3 仍按 x、y、z 的顺序代入。代入 x 时，第一项里不能有自由的 y、z。代入 y 时，第二项里不能有自由的 z。最后三次 mp 用掉三个所属条件。']
];

const squareLaws = ['Add','Sub','Restore','Dist','MulComm','Mul','AddComm','AddAssoc','Cancel'];
const interpolationLaws = ['One','Sub','Restore','Dist','OneMul','MulComm','Mul','AddComm','AddAssoc'];

export const trials = {
    'opt.test.z': {
        tools: [...logic,'dZ','dZ+','dZ*'],
        readings: {fitZ2:'代入两个整数', fitZ3:'代入三个整数', liftIJ:'给运算律加上两个全称量词', squareDiffZ:'整数的平方差公式'},
        text: '记 U=(i+j)*(i-j)。要证 U=i*i-j*j，先证 j*j+U=i*i。把 j+(i-j)=i 两边同乘 i+j，展开后得到 (i*j+j*j)+U=i*i+i*j。只要把两边的 i*j 都移到开头，就可以用加法消去律。',
        steps: [
            ...applicationSteps('Z'),
            ['在闭式前补上两个量词','稍后要对 i、j 作全称概括。运算律中没有自由的 i、j，先录下给任意这样的公式加上 Vi:Vj: 的方法。'],
            ['先消去 i*j，再消去 j*j','先把九条运算律列为假设，最后一表再逐一代入整数包的定理。先把 (i+j)*j+U=(i+j)*i 的两边写成 i*j 加上另一项，再用消去律得到 j*j+U=i*i。最后用 j*j+(i*i-j*j)=i*i 确定 U。'],
            ['用整数包的定理解除假设','>> 把最后两条假设 i@Z、j@Z 移到蕴含号左边。vv 把整条推理都放在 Vi:Vj: 下，所以前九行也要先用 liftIJ 加上这两个量词。']
        ],
        blocks: [
            ...apply('Z'),
            ['hyp #nf($P,i,j)','d <a6 0 j','d <a6 1 i','m liftIJ'],
            [
                'hyp Vx:Vy:(x@Z>y@Z>(x+y)@Z)',
                'hyp Vx:Vy:(x@Z>y@Z>(x-y)@Z)',
                'hyp Vx:Vy:(x@Z>y@Z>y+(x-y)=x)',
                'hyp Vx:Vy:Vz:(x@Z>y@Z>z@Z>x*(y+z)=x*y+x*z)',
                'hyp Vx:Vy:(x@Z>y@Z>x*y=y*x)',
                'hyp Vx:Vy:(x@Z>y@Z>(x*y)@Z)',
                'hyp Vx:Vy:(x@Z>y@Z>x+y=y+x)',
                'hyp Vx:Vy:Vz:(x@Z>y@Z>z@Z>(x+y)+z=x+(y+z))',
                'hyp Vx:Vy:Vz:(x@Z>y@Z>z@Z>x+y=x+z>y=z)',
                'hyp i@Z',
                'hyp j@Z',
                'd fitZ2 0 9 10',
                'd fitZ2 1 9 10',
                'd fitZ2 2 9 10',
                'd fitZ3 3 11 10 12',
                'd <<a8 13 14 0',
                'd fitZ2 4 11 9',
                'd fitZ3 3 9 9 10',
                'd .=t 16 17',
                'd <<a8 18 15 0',
                'd fitZ2 4 11 10',
                'd fitZ3 3 10 9 10',
                'd fitZ2 4 10 9',
                'd <<a8 22 21 0',
                'd .=t 20 23',
                'd <<a8 24 19 0',
                'd fitZ2 5 9 10',
                'd fitZ2 5 10 10',
                'd fitZ2 5 9 9',
                'd fitZ2 5 11 12',
                'd fitZ2 6 28 26',
                'd <<a8 30 25 0',
                'd fitZ3 7 26 27 29',
                'd <<a8 32 31 0',
                'd fitZ2 0 27 29',
                'd fitZ3 8 26 28 34',
                'd mp 35 33',
                'd fitZ2 1 28 27',
                'd fitZ2 2 28 27',
                'd .=t 38 36',
                'd fitZ3 8 27 37 29',
                'd mp 40 39',
                'd .=s 41',
                'm squareDiffZ'
            ],
            [...squareLaws.map(law=>'d :kZ'+law+',liftIJ'),'d vv>>squareDiffZ 0 1 2 3 4 5 6 7 8']
        ]
    },
    'opt.test.q': {
        tools: [...logic,'dQ','dQn','dQop1','dQ*'],
        readings: {fitQ2:'代入两个有理数', fitQ3:'代入三个有理数', liftIJK:'给运算律加上三个全称量词', interpolateQ:'有理数线性插值的两种写法'},
        text: '把起点 i 拆成两份 k*i 和 (1q-k)*i。加上位移 k*(j-i) 后，第一份变成 k*j，第二份保持不动。用到的两次还原是 k+(1q-k)=1q 和 i+(j-i)=j。再用分配律、交换律和结合律整理各项。整个过程没有比较大小，所以 k 超出 0 到 1 的范围也无妨。',
        steps: [
            ...applicationSteps('Q'),
            ['在闭式前补上三个量词','对 i、j、k 作全称概括时，所用的运算律也要放在 Vi:Vj:Vk: 下。liftIJK 用 a6 从最里面的 k 开始补。'],
            ['拆开起点，合并位移','前九条假设会在末表用有理数包中的定理逐条证实。先分配 k*(i+(j-i))，得到 k*j=k*i+k*(j-i)。再分配 i*(k+(1q-k))，得到 i=(1q-k)*i+k*i。用一次结合律就能把 k*i 和位移放到同一对括号里。'],
            ['用有理数包的定理解除假设','>>> 把三个所属条件改写成蕴含式，vvv 引入三个全称量词。用 liftIJK 给有理数包中的九条运算律补上相同的量词，按上一表开头九条假设的顺序代入。']
        ],
        blocks: [
            ...apply('Q'),
            ['hyp #nf($P,i,j,k)','d <a6 0 k','d <a6 1 j','d <a6 2 i','m liftIJK'],
            [
                'hyp 1q@Q',
                'hyp Vx:Vy:(x@Q>y@Q>(x-y)@Q)',
                'hyp Vx:Vy:(x@Q>y@Q>y+(x-y)=x)',
                'hyp Vx:Vy:Vz:(x@Q>y@Q>z@Q>x*(y+z)=x*y+x*z)',
                'hyp Vx:(x@Q>1q*x=x)',
                'hyp Vx:Vy:(x@Q>y@Q>x*y=y*x)',
                'hyp Vx:Vy:(x@Q>y@Q>(x*y)@Q)',
                'hyp Vx:Vy:(x@Q>y@Q>x+y=y+x)',
                'hyp Vx:Vy:Vz:(x@Q>y@Q>z@Q>(x+y)+z=x+(y+z))',
                'hyp i@Q',
                'hyp j@Q',
                'hyp k@Q',
                'd fitQ2 1 10 9',
                'd fitQ2 2 10 9',
                'd fitQ3 3 11 9 12',
                'd <<a8 13 14 0',
                'd fitQ2 1 0 11',
                'd fitQ2 2 0 11',
                'd fitQ3 3 9 11 16',
                'd <<a8 17 18 0',
                'd fitQ2 5 9 0',
                'd <a4 4 i',
                'd mp 21 9',
                'd .=t 20 22',
                'd <<a8 23 19 0',
                'd fitQ2 5 9 11',
                'd <<a8 25 24 0',
                'd fitQ2 5 9 16',
                'd <<a8 27 26 0',
                'd fitQ2 6 11 9',
                'd fitQ2 6 16 9',
                'd fitQ2 6 11 12',
                'd fitQ2 7 29 30',
                'd .=t 28 32',
                'd fitQ3 8 30 29 31',
                'd .=s 15',
                'd <<a8 35 34 0',
                'd .=s 33',
                'd <<a8 37 36 0',
                'm interpolateQ'
            ],
            [...interpolationLaws.map(law=>'d :kQ'+law+',liftIJK'),'d vvv>>>interpolateQ 0 1 2 3 4 5 6 7 8']
        ]
    }
};

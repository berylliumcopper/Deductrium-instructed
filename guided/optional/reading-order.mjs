import {stairLesson,stairNotes} from './stair-counting.mjs';
import {symbolReadings} from './symbol-readings.mjs';
import {electiveById} from './model.mjs';
import {gameChapter,gameSections,gameGroupFor,gamePurposes,sectionLabel} from './game-chapter.mjs';
import {symmetryChapter,symmetrySections,symmetryGroupFor,symmetryPurposes} from './symmetry-chapter.mjs';

// The anchor on an exercise is its source in the original course. A reading
// group, in contrast, follows a complete unit, identified by its final line.
function unit(section,after,title,intro,items,blocks=[]){
    const questions=items.map(([id])=>electiveById.get('opt.'+id));
    const label=questions[0].option==='algebra'?'资格练习':'选修';
    for(const [id,purpose] of items)purposes.set('opt.'+id,purpose);
    return {section,after,title:label+' · '+title,intro,questions,lines:questions.map(q=>q.sourceLine),introFirst:!!blocks.length,
        blocks:blocks.map(block=>({...block,before:questions[0].sourceLine}))};
}
const probe=electiveById.get('opt.probe');
// A worked example can be read from the exercise alone, too. Keep the two
// counting arguments and the recurrences in the same order in both places.
const countingBlocks=[
    ...stairLesson.methods.map(([title,text])=>({title,text})),
    ...Object.values(stairNotes).map(({title,definition,equations,example,implementation,recursion})=>({
        title,text:definition,example:equations,continuation:[{text:example},{text:implementation,example:recursion}]
    }))
];
const detectorBlocks=[
    {title:'怎样把一次询问写进树里',text:symbolReadings.probeD.definition,
        example:'询问 2 号灯　标记为 inr 2，按 0b 和 1b 分成两支\n直接返回 1b　标记为 inl 1b，没有后续分支'},
    {title:'用同一台探测器试两列灯',
        text:'把灯列写成从 nat 到 Bool 的函数。quietD 表示灯全灭，pulseD j 表示只亮 j 号灯。给定一棵对话树 t，沿着灯列 s 给出的读数走到叶子，所得结果写作 runD t s。用刚才先问 2 号灯的探测器试一试。',
        example:'runD t quietD = 0b\nrunD t (pulseD 5) = 1b\nrunD t (pulseD 9) = 0b'}
];
export const purposes=new Map([...symmetryPurposes,...gamePurposes]);
export const additions=[
    unit('arith-order',733,'佩尔方程的解能有多大',
        '7² 是 49，2·5² 是 50。换一对数，41² 是 1681，2·29² 是 1682，又只差 1。把这种关系写成 u² + 1 = 2y²，就得到一道负佩尔方程（negative Pell equation）。如果要求两个数都大于 10，第二对就够了。无论把门槛提到多高，都能做到吗？',[
            ['pell','任给自然数 x，找一组解 u²+1=2y²，使 u、y 都大于 x。S(x)≤u 就是 u>x。']
        ]),
    unit('arith-prime',775,'素数之间的空隙',
        '14、15、16 都不是素数。再往后找，从 24 到 28 连着 5 个数都不是素数。要是想让这样的空隙有 100 个数那么长，该从哪里开始找？「逐个扩充非零公倍数」研究了怎样在有限范围内找出一个公倍数。把 14、15、16 写成 12+2、12+3、12+4，看看这里的 12 和三个偏移量有什么关系。',[
            ['gap','给定 x，找同一个非零自然数 m，使 m+2 到 m+x 全都不是素数。要连续 k 项就取 x=k+1。']
        ]),
    unit('arith-signed',763,'整数的平方差',
        '平方差公式说，两个数的和乘以它们的差，等于它们的平方之差。取 i=2、j=5，左边是 7 乘以 −3，右边是 4 减去 25，结果都是 −21。取得整数运算律包后，用它试着证明对任意整数 i、j 都有这个等式。通过这道资格练习，就能购买整数多项式化简器。',[
            ['test.z','证明任意两个整数都满足 (i+j)(i−j)=i²−j²。工作台把 i² 写成 i*i。']
        ]),
    unit('arith-fractions',2800,'有理数的两点插值',
        '从 2 向 8 走三分之一的路程，到达 2+(8−2)/3=4。给两端分别乘上 2/3 和 1/3 再相加，也得到 4。这是两点间的线性插值（linear interpolation）。取得有理数运算律包后，试着证明两种算法对任意有理数都给出相同的结果。通过这道资格练习，就能购买有理数多项式化简器。',[
            ['test.q','证明 i+k(j−i)=(1−k)i+kj。i、j、k 都是有理数，k 可以小于 0 或大于 1。']
        ]),
    unit('tt-algebra',1680,'同一段楼梯，两种数法',stairLesson.intro,[
        ['stairs',stairLesson.claim]
    ],countingBlocks),
    unit('tt-tree',1106,'对话树与探测盲区',
        probe.intro,[
            ['probe',probe.claim]
        ],detectorBlocks),
    unit('tt-winding',1523,'圆周上能否连续开平方',
        '设快针的角度总是慢针的两倍。快针指向 12 时，慢针既可能指向 12，也可能指向 6。现在遮住慢针，只看快针的当前位置。能否始终连续地选出一个可能的慢针位置？快针回到原处时，同一个输入必须得到同一个选择。在单位圆上，角度加倍就是取平方，所以这也是在问能否连续地选平方根。',[
            ['circle','把角度加倍推广为沿任意闭路 w 连走两次。对这样的映射 D，证明不存在连续的 f 使 D(f(x))=x。']
        ],[{title:'让快针沿哪条路走',text:'慢针转一圈，快针沿同一条闭路走两次。用 w 表示这条闭路，w*w 表示把它接在自己后面。为了在纸上少写一些字，把下面的映射叫作 D。题面直接写出右边的表达式。',example:'D(x)　写作 rec_S1 base (w*w) x\nD(f(x))　写作 rec_S1 base (w*w) (f x)'}]),
    unit('tt-trunc',1383,'多态函数与排中律',
        '给你任意小类型 a 和其中的 x，要求返回一个 a 的元素，最容易的办法是原样返回 x。现在多加一个要求，遇到 Bool 的 0b 时得换个值。这样的多态函数（polymorphic function）和排中律有什么关系？\n这里的排中律对任意 a 给出 [[a]] 或 not [[a]]。例如 [[Bool]] 只告诉你有布尔值，不透露选了 0b 还是 1b。两道题分别从一方构造另一方，可以任选一道先做。',[
            ['poly.give','给定在 Bool 上改变 0b 的多态函数 f，构造截断版排中律。证明中不能直接或间接使用 LEM。'],
            ['poly.get','给定截断版排中律，构造对所有小类型都适用的 f，证明 f Bool 0b ≠ 0b。']
        ],[{title:'先选类型，再给元素',text:'假设 f 对每个小类型 a 都给出一个从 a 到自身的函数。先把 Bool 交给 f，得到从 Bool 到 Bool 的函数，再交给它 0b。',example:'f : Pa:U,a->a\nf Bool : Bool->Bool\nf Bool 0b : Bool'}]),
    unit('tt-infinite',1558,'对角线与不动点',
        '每行写一个从 a 到 b 的函数，第 x 列填它在 x 处的值。行号和列号都从 a 中取。若 a、b 都只有一个元素，表里只需填一格，就列全了所有函数。若都取 Bool，只有两行，却有恒为 0b、恒为 1b、原样返回、翻转四个函数要列。翻转还恰好没有不动点（fixed point），也就是没有一个布尔值翻转后仍等于自己。这两件事有什么联系？',[
            ['fixed','假如表 e 列全了所有 a→b 的函数，证明任意 f:b→b 都有不动点 y，即 f(y)=y。']
        ])
];

// A full chapter goes in the same place in the reader, the quick index
// and the solutions page. The order here does not imply a prerequisite.
const chapters=[[symmetryChapter,symmetrySections],[gameChapter,gameSections]];
export const extraChapters=chapters.map(([chapter])=>chapter);
export const extraSections=chapters.flatMap(([,sections])=>sections);
export const chapterGroupFor=new Map([...symmetryGroupFor,...gameGroupFor]);
export const readingGroups=[
    ...additions,
    ...chapters.flatMap(([chapter,sections])=>sections.map(s=>({
        section:s.id,title:chapter.label+' '+chapter.title+' · '+sectionLabel(s),questions:s.questions
    })))
];
export const readingOrder=readingGroups.flatMap(g=>g.questions);
export const unitFor=new Map(readingGroups.flatMap(g=>g.questions.map(q=>[q.id,g])));

export const sectionDomain={
    'arith-ind':'N','arith-order':'N','arith-prime':'N',
    'sets-int':'Z','arith-signed':'Z','arith-fractions':'Q',
    'arith-cuts':'R','arith-limits':'R'
};

// Reading positions only. The offer itself defines the proof and price.
// The original kit+* card also introduces the natural-number extension.
export const offerAfter=new Map([
    [735,'polyN'],[763,'kitZ'],['opt.test.z','polyZ'],
    [2794,'kitQ'],['opt.test.q','polyQ'],[2848,'kitR'],[2846,'polyR']
]);

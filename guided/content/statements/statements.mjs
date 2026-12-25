import {formalStatementLayouts} from './statement-layout-fs.mjs';
import {earlyTypeStatementLayouts} from './statement-layout-tt-early.mjs';
import {lateTypeStatementLayouts} from './statement-layout-tt-late.mjs';

// Each row is one instruction, condition or complete example. The browser
// wraps within a row at the width of the reader's pane.
const definitionStatements = {
    1031: [
        '请定义一个常量 what，使得下面的定义相等成立',
        'what 0b === what 1b True'
    ],
    1042: [
        '请定义函数 ftr : nat->U，使得',
        'ftr 0 === True',
        'ftr n === True->...->True，其中的 True 有 n+1 个'
    ],
    1044: [
        '请定义函数 ftreq : Px:nat,(ftr x)->U，使得',
        'ftreq 0 === Lx:ftr 0,eq x true',
        'ftreq 1 === Lx:ftr 1,Pa:True,eq (x a) true',
        "ftreq 2 === Lx:ftr 2,Pa:True,Pa':True,eq (x a a') true",
        '....'
    ],
    1438: [
        '请定义函数 code_nat : nat->nat->U，使得输入两个自然数相等时计算值为 True，否则为 False'
    ],
    1569: [
        '请定义函数 Fin : nat->U，使得',
        'Fin(0) === False',
        'Fin(n+1) === Fin(n) + True'
    ],
    1595: [
        '请定义一个函数 fillList : Pa:U,Px:a,Pn:nat,List a，它输出 n 个 x 组成的列表',
        '如：fillList Bool 1b 2 === cons 1b (cons 1b nil)'
    ],
    1596: [
        '请定义一个函数 lastList : Pa:U,Pl:List a,Option a',
        '若列表非空则输出最后一个放入的值 some x',
        '若列表为 nil 则输出 none',
        '如 lastList Bool (cons 1b (cons 0b nil)) === some 1b'
    ],
    1597: [
        '请定义一个函数 firstList : Pa:U,Pl:List a,Option a',
        '若列表非空则输出第一个放入的值 some x',
        '若列表为 nil 则输出 none',
        '如 firstList Bool (cons 1b (cons 0b nil)) === some 0b'
    ],
    1602: [
        '请定义一个函数 lenList : Pa:U,Pl:List a,nat，输出列表中的元素个数',
        '如 lenList False nil === 0',
        'lenList Bool (cons 1b (cons 0b nil)) === 2'
    ],
    1603: [
        '请定义一个函数 sumList : (List nat)->nat，对列表的所有元素求和',
        '如 sumList (cons 1 (cons 2 (cons 3 nil))) === 6'
    ],
    1608: [
        '请定义一个函数 mapList : Pa:U,Pb:U,Pf:a->b,List a->List b',
        '通过函数 f 把 List a 中的元素一一映射构造 List b',
        '如 mapList (List nat) nat sumList (cons nil (cons (cons 3 nil) nil)) === cons 0 (cons 3 nil)'
    ],
    1614: [
        '请定义一个函数 count_0 : List nat -> nat，统计列表中 0 出现的次数。',
        '如 count_0 (cons 0 (cons 10 (cons 0 nil))) === 2'
    ],
    1616: [
        '请定义一个函数 del_0 : List nat -> List nat',
        '将列表中的所有 0 删去，其它元素顺序不变。',
        '如 del_0 (cons 10 (cons 0 (cons 8 nil))) === cons 10 (cons 8 nil)'
    ],
    1622: [
        '请定义一个函数 invList : Pa:U,Pl:List a,List a，将列表顺序颠倒',
        '如 invList nat (cons 1 (cons 2 (cons 3 nil))) === (cons 3 (cons 2 (cons 1 nil)))'
    ],
    1628: [
        '请定义一个函数 joinList : Pa:U,List a->List a->List a，连接两个列表生成新列表',
        '如 joinList nat (cons 1 nil) (cons 2 nil) === cons 1 (cons 2 nil)'
    ],
    1678: [
        '定义组合函数 Combin : nat->nat->nat，使得',
        'Combin n k === n!/k!/(n-k)!'
    ],
    1680: [
        '定义双阶乘函数 factorial2 : nat->nat，使得',
        '对奇数 n 有 factorial2 n = 1x3x5x..xn',
        '对偶数 n 有 factorial2 n = 2x4x6x..xn'
    ]
};

const layouts = {...formalStatementLayouts,...earlyTypeStatementLayouts,...lateTypeStatementLayouts,...definitionStatements};
export function questionStatement(q) {
    return (layouts[q.sourceLine]??q.targetLines)?.map(line=>line.trim()).join('\n') ?? q.statement ?? q.target;
}

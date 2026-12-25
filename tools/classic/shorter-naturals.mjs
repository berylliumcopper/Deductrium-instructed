import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {context} from '../fixtures/fs-fixtures.mjs';

const parser = new ASTParser();
const tight = tree => parser.stringifyTight(tree);
const core = '.1st .prop 1st a7 a8 mcmt mct mcvt mdt midt hyp macro peano add-mul';
const arithmetic = core + ' natop kit+*';

// Commands use local proposition numbers. A recording ends the sheet.
// Compute the displayed results with the same rules available to the reader.
function notebook(line, parts, tools = core, expected = parts.at(-1).results.at(-1)) {
    const ids = [...new Set([...parts.flatMap(p => p.tools?.flat() ?? []), ...tools.split(' ')])];
    const gui = context({sourceLine:line}, ids, undefined, true);
    const fs = gui.formalSystem, pages = [];
    const requires = [...new Set(parts.flatMap(p => p.requires ?? []))];
    function sheet(title, why, program, notes = []) {
        fs.propositions = [];
        const commands = [], results = [];
        const page = {title, why, commands, results};
        function emit(name, ...args) {
            const row = commands.length;
            const op = name === 'hyp' || name === 'm' ? name : 'd ' + name;
            const command = [op,...args].join(' ');
            try {
                if (name === 'm') {
                    if (!gui.unlockedMacro || fs.deductions[args[0]]) throw Error('无法录制');
                    fs.addMacro(args[0], '录制*');
                    gui.addToDeductions(args[0]);
                    page.statement = tight(fs.deductions[args[0]].value);
                    results.push('录得 ' + page.statement);
                } else {
                    if (name === 'hyp') {
                        if (!gui.unlockedHyp) throw Error('无法假设');
                        fs.addHypothese(parser.parse(args[0]));
                    } else {
                        const rule = gui.getDeduction(name);
                        if (!rule) throw Error('未解锁 ' + name);
                        const k = rule.conditions.length;
                        fs.deduct({deductionIdx:name, conditionIdxs:args.slice(0,k).map(Number),
                            replaceValues:args.slice(k).map(x => parser.parse(String(x)))});
                    }
                    results.push(tight(fs.propositions.at(-1).value));
                }
            } catch (err) {
                throw Error([line,title,row,command,err].join(' / '));
            }
            commands.push(command);
            return row;
        }
        if (typeof program === 'function') program(emit, gui);
        else for (const row of program.trim().split(/\s*;\s*|\n\s*/)) emit(...row.split(/\s+/));
        if (typeof notes[0]?.[0]==='number') {
            page.groups=notes.map(([start,title,why])=>({start,title,why}));
        } else if (commands.length > 18) {
            const count = Math.max(Math.ceil(commands.length/20), Math.min(notes.length, Math.floor(commands.length/10)));
            page.groups = Array.from({length:count}, (_,i) => {
                const [heading, detail] = notes[i] ?? [title, why];
                return {start:Math.floor(commands.length * i / count), title:heading, why:detail};
            });
        }
        pages.push(page);
    }
    function finish() {
        const actual = pages.at(-1).results.at(-1);
        if (actual !== expected) throw Error(line + ' 结论不符 ' + actual + ' / ' + expected);
        pages[0].tools = ids.sort().map(id => [id]);
        if (requires.length) pages[0].requires = requires;
        return pages;
    }
    return {sheet, finish};
}

const successor = '<:apn2,<a4';
const contract = n => '::d' + n + ',.=s,<<a8';

// Before 761 even small literals must be justified by d1,...,d10.
function digits(sheet, line) {
    const calculations = {710:[1,0],711:[1,1],712:[3,4],713:[4,3],717:[2,2]};
    const [a,b] = calculations[line];
    const product = line === 717;
    const title = product ? '把二的两倍化为加法' : '从加零算到 ' + a + '+' + b;
    sheet(title, product ? '先用乘法递推式把 2×2 化为 (0+2)+2。两次加二都可以从加零算起。'
        : '每把右边的加数增加一，和就取一次后继。数字定义可以反过来用，把后继写回数字。', d => {
        const n = [d('apn1')];
        for (let i=1; i<=Math.max(a,b-1); i++) n.push(d(contract(i), d(successor,n[i-1]), 0));
        function plus(x,y) {
            let eq = d('<d+1',n[x]);
            for (let k=1; k<=y; k++) {
                const step = d('<<d+2',n[x],n[k-1]);
                const sum = d('<<a8',eq,step,0);
                eq = d(contract(x+k),d(contract(k),sum,1),-1);
            }
            return eq;
        }
        if (!product) return plus(a,b);
        const zero = d('<d*1',n[2]);
        const one = d(contract(1), d('<<a8',zero,d('<<d*2',n[2],n[0]),0),0);
        const twice = d(contract(2),d('<<d*2',n[2],n[1]),1);
        const unit = d('.=t',one,plus(0,2));
        d('.=t',d('<<a8',unit,twice,0),plus(2,2));
    }, product ? [
        ['展开两次乘法','2×0=0。先写出 2×1 和 2×2 的递推式，保留其中的加法。'],
        ['从 0 加到 2','计算 0+2，把 2×1 换成 2。'],
        ['再从 2 加到 4','用 2+0=2 推出 2+1=3、2+2=4，再连接等式。']
    ] : [
        ['核对加数','从 0∈N 逐次取后继，给加法递推式准备前提。'],
        ['逐次加一','把上一步的和代到后继里面，再用数字定义认出新的和。']
    ]);
}

function zeroLeft(sheet) {
    sheet('零放在左边', '固定左加数 0。若 0+x=x，就有 0+S(x)=S(0+x)=S(x)。',
        'hyp x@N; hyp (0+x)=x; :apn1,<<d+2 0; <<a8 1 2 0; m book720L4');
    sheet('对右加数归纳', '用 0+0=0 起步。归纳后把全称命题中的变量换成任意项，后面算乘一时还要用它。',
        ':apn1,<d+1; v>>book720L4 x; apn5 (0+i)=i i; mp 2 0; mp 3 1; <a4 4 $0; m book720L6');
}
function unit(sheet) {
    zeroLeft(sheet);
    sheet('乘一等于自身', '递推式给出 x×S(0)=x×0+x。把 x×0 换成 0，剩下的正好是刚证的 0+x。',
        'hyp x@N; :apn1,<<:d*2,.cs 0; <d*1 0; <<a8 2 1 0; <book720L6 0; .=t 3 4; ::d1,.=s,<<a8 5 0; m book720L8');
}
function leftSuccessor(sheet, generalize=true) {
    sheet('左加数的后继也能提出', '固定 a，对右加数 x 归纳。递推式分别展开 S(a)+S(x) 与 a+S(x)，再用归纳假设。',
        `hyp a@N; hyp x@N; hyp S(a)+x=S(a+x); ${successor} 0; <<d+2 3 1; <<a8 2 4 0; <<d+2 0 1; :.=s,<<a8 6 5 -1; m bookNatRise`);
    sheet('核对右加数为零的情形', 'S(a)+0=S(a)，而 S(a+0) 也等于 S(a)。归纳后，只有 a∈N 这个前提还没撤去。',
        `hyp a@N; ${successor} 0; <d+1 1; <d+1 0; :.=s,<<a8 3 2 -1; <a6 0 x; v>>bookNatRise 5; apn5 S(a)+i=S(a+i) i; mp 7 4; mp 8 6; <a4 9 x; m bookNatRiseAll`);
    if(generalize)sheet('让两个加数都能代入', '把外层的 a 改成临时变量 #a，再依次代入 $1、$0。这样即使 $1 含有自由的 a，它也不会被外层量词约束。',
        'vv>bookNatRiseAll a x; .Vcn 0 #a; v<a4 1 $1; <a4 2 $0; m book722L24');
}
function commute(sheet) {
    sheet('把交换式推进一步', '从 a+x=x+a 出发，左边的 a+S(x) 与右边的 S(x)+a 分别提出一个后继。',
        'hyp a@N; hyp x@N; hyp a+x=x+a; <<d+2 0 1; <<a8 2 3 0; <<book722L24 1 0; :.=s,<<a8 5 4 -1; m bookNatSwap');
    sheet('交换两个自然数加数', 'a+0 与 0+a 都等于 a。在这个起点上对第二个加数归纳。',
        'hyp a@N; <d+1 0; <book720L6 0; :.=s,<<a8 2 1 -1; <a6 0 x; v>>bookNatSwap 4; apn5 a+i=i+a i; mp 6 3; mp 7 5; <a4 8 x; m bookNatSwapAll');
    sheet('录下加法交换律', '先把固定的 a 换成任意自然数，再解除两个量词，供后面交换复合算式。',
        'vv>bookNatSwapAll a x; .Vcn 0 #a; v<a4 1 $1; <a4 2 $0; m book720L18');
}
function closure(sheet) {
    sheet('和的后继仍在 N 中', '由 y+x∈N 得到 S(y+x)∈N。按递推式改写为 y+S(x)∈N。',
        `hyp y@N; hyp x@N; hyp (y+x)@N; <<d+2 0 1; ${successor} 2; :.=s,<<a8 3 4 0; m book720L20`);
    sheet('固定左加数', 'y+0=y 给出起点。把右加数从零逐次推进，得到加法封闭性。',
        'hyp y@N; <d+1 0; :.=s,<<a8 1 0 0; <a6 0 x; v>>book720L20 3; apn5 (y+i)@N i; mp 5 2; mp 6 4; <a4 7 x; m book720L21');
    sheet('录下加法封闭性','把 y 和 x 换成两项，便可用两个自然数前提证明它们的和属于 N。',
        'vv>book720L21 y x; .Vcn 0 #y; v<a4 1 $y; <a4 2 $x; m book720L23');
}

function early(line, parts) {
    const {sheet, finish} = notebook(line,parts,line===707 || line===709 ? '.1st .prop 1st a8 mcmt mdt midt peano' : core);
    switch (line) {
    case 707:
        sheet('一是零的后继','在后继非零公理中取 0，再把 S(0) 写成 1。',':apn3,<a4 0; ::d1,.=s,<<a8 0 0');
        break;
    case 709:
        sheet('消去一层后继','若 S(0)=S(1)，单射性会给出 0=1。交换两端后，这和后继非零矛盾。',
            ':apn3,<a4 0; ::d1,.=s,<<a8 0 0; >.=s 0 1; <<.a30 2 1; :apn4,v<a4 1; <a4 4 0; <<.a30 5 3; ::d2,.=s,<<a8 6 0; ::d1,.=s,<<a8 7 0');
        break;
    case 710: case 711: case 712: case 713: case 717:
        digits(sheet,line);
        break;
    case 719:
        unit(sheet);
        sheet('任意自然数乘一','撤去 x∈N 的假设，再代入题中的 $0。','v>book720L8 x; <a4 0 $0');
        break;
    case 720:
        unit(sheet);
        leftSuccessor(sheet);
        commute(sheet);
        closure(sheet);
        sheet('把三倍写成三个相同加数','展开到 x×1=x，得到 (x+x)+x。把整个 x+x 与末尾的 x 交换，便是所需的括号位置。',
            `hyp x@N; :apn1,<:apn2,<a4; ::d1,.=s,<<a8 1 0; ${successor} 2; ::d2,.=s,<<a8 3 0; <<d*2 0 2; ::d2,.=s,<<a8 5 1; book720L8 0; <<a8 7 6 0; <<d*2 0 4; ::d3,.=s,<<a8 9 1; <<a8 8 10 0; <<book720L23 0 0; <<book720L18 12 0; .=t 11 13; m book720L24`);
        sheet('撤去自然数假设','代入题中的 $0，保留它属于 N 的条件。','v>book720L24 x; <a4 0 $0');
        break;
    case 728:
        zeroLeft(sheet);
        sheet('对 y 全称化','让右加数遍历所有自然数。','vbook720L6 y y');
        break;
    case 729:
        sheet('在等式两边取后继','用已知交换式替换等号右边的 x+y，左边原样保留。',
            'vva7 x y S(x+y); vva8 x y x+y y+x S(x+y)=S(x+y) 2; vv.cs 1; vvmp 2 0; vv<a1 3 y@N; vv<a1 4 x@N');
        break;
    case 730: case 732:
        leftSuccessor(sheet,line===732);
        if (line===730) sheet('按题面排列变量','先对左加数 a 和右加数 x 作全称概括。.Vs 把 x 换到外层，再把内层的 a 改名为 y。最后用 .cs 交换两条自然数条件。','vv>bookNatRiseAll a x; .Vs 0; v.Vcn 1 y; vv.cs 2');
        else sheet('把后继提出和式','取 $0 为左加数，$1 为右加数。','book722L24 $0 $1');
        break;
    case 715:
        zeroLeft(sheet);
        leftSuccessor(sheet);
        commute(sheet);
        sheet('代入两个加数','把 $0、$1 依次代入交换律。','book720L18 $0 $1');
        break;
    }
    return finish();
}

// source is the caller's unmodified collection. The independent versions of
// 575 and 753/779/780 need the same recordings as 572 and 598 respectively.
export function shortenNaturals(line, parts, source) {
    if (line===777) return primeSeven(parts);
    if (line===774) return dividesSix(parts);
    if (line===763) return signedProduct(parts);
    if (line===770) return primeTwo(parts);
    if ([724,725,723,737,735,755,757,733,772].includes(line)) return divisibility(line,parts);
    if (line===779 || line===780) {
        const {sheet,finish}=notebook(line,parts,arithmetic+' met andor');
        if (line===780) commonMultiple(sheet,parts);
        adjacent(sheet,source,line===780);
        if (line===780) {
            reflexive(sheet);
            primeFactors(sheet);
        }
        return finish();
    }
    if (line===775) {
        const {sheet,finish}=notebook(line,parts,arithmetic);
        commonMultiple(sheet,parts);
        finishCommon(sheet);
        return finish();
    }
    if ([739,741,743,745,747,749,751,753].includes(line)) return order(line,parts,source);
    if ([572,573,575,576,579,581,594,596,598].includes(line)) return integers(line,parts,source);
    if (line===721 || line===722) return multiply(line,parts);
    if ([707,709,710,711,712,713,717,719,720,728,729,730,732,715].includes(line)) return early(line,parts);
    return parts;
}

// The route buys natop at 761, but kit+* only at 735, after both proofs.
function distributivity(sheet) {
    zeroLeft(sheet);
    leftSuccessor(sheet);
    commute(sheet);
    closure(sheet);
    sheet('积的后继步', 'y×S(x) 是 y×x 与 y 的和。用加法封闭性证明它也属于 N。',
        'hyp y@N; hyp x@N; hyp (y*x)@N; <<d*2 0 1; <<book720L23 2 0; :.=s,<<a8 3 4 0; m book722L7');
    sheet('固定左因子', 'y×0=0 给出了归纳起点。对右因子归纳，得到 y×x∈N。',
        'hyp y@N; <d*1 0; apn1; :.=s,<<a8 1 2 0; <a6 0 x; v>>book722L7 4; apn5 (y*i)@N i; mp 6 3; mp 7 5; <a4 8 x; m book722L8');
    sheet('乘法封闭性','后面要对 a×x、b×x 使用加法定理，先把两个因子都留作可代入的项。',
        'vv>book722L8 y x; .Vcn 0 #y; v<a4 1 $1; <a4 2 $0; m book722L10');
    sheet('把结合律推进到后继','从 (a+b)+S(x) 提出后继。用归纳假设改写，依次把后继放回 b+x 和 x。',
        'hyp a@N; hyp b@N; hyp x@N; hyp (a+b)+x=a+(b+x); <<book720L23 0 1; <<d+2 4 2; <<a8 3 5 0; <<book720L23 1 2; <<d+2 0 7; :.=s,<<a8 8 6 0; <<d+2 1 2; :.=s,<<a8 10 9 0; m book722L26');
    sheet('对第三个加数归纳','当第三项为零时，两边都等于 a+b。将 a、b 的自然数条件带入归纳步。',
        'hyp a@N; hyp b@N; <<book720L23 0 1; <d+1 2; <d+1 1; :.=s,<<a8 4 3 -1; <a6 0 x; <a6 1 x; v>>book722L26 6 7; apn5 (a+b)+i=a+(b+i) i; mp 9 5; mp 10 8; <a4 11 x; m book722L27');
    sheet('录下结合律','把三个加数留作参数，下一表要把乘积代入。',
        'vvv>>book722L27 a b x; .Vcn 0 #a; v.Vcn 1 #b; vv<a4 2 $2; v<a4 3 $1; <a4 4 $0; m book722L29');
    sheet('重排四个加数','归纳假设给出 (a×x+b×x)+(a+b)。把 a 移到 a×x 旁边，便能两次倒用乘法递推式。',
        `hyp a@N; hyp b@N; hyp x@N; hyp (a+b)*x=a*x+b*x
        <<book720L23 0 1; <<d*2 4 2; <<a8 3 5 0; <<book722L10 0 2; <<book722L10 1 2
        <<<book722L29 7 8 4; <<a8 9 6 0; <<book720L18 0 1; <<a8 11 10 2
        <<<book722L29 8 1 0; :.=s,<<a8 13 12 0; <<book720L23 8 1; <<book720L18 15 0; <<a8 16 14 0
        <<<book722L29 7 0 15; :.=s,<<a8 18 17 0; <<d*2 0 2; :.=s,<<a8 20 19 0
        <<d*2 1 2; :.=s,<<a8 22 21 0; m book722L30`, [
            ['分出两项旧积','展开 (a+b)×S(x)，代入归纳假设，再把右边写成 a×x+(b×x+(a+b))。'],
            ['配对旧积和新增的项','将 b×x+(b+a) 改写为 a+(b×x+b)。这样 a×x 能和 a 相加，b×x 能和 b 相加。']
        ]);
    sheet('对公共右因子归纳','右因子为零时，两边分别是 0 和 0+0。归纳步已经把两个乘积一起推进了一次。',
        `hyp a@N; hyp b@N; <<book720L23 0 1; <d*1 2; :apn1,<d+1; :.=s,<<a8 4 3 -1
        <d*1 0; <d*1 1; :.=s,<<a8 6 5 -2; :.=s,<<a8 7 8 -1; <a6 0 x; <a6 1 x
        v>>book722L30 10 11; apn5 (a+b)*i=a*i+b*i i; mp 13 9; mp 14 12; <a4 15 x; m book722L31`);
}

function multiply(line,parts) {
    const {sheet,finish} = notebook(line,parts,core+' natop');
    distributivity(sheet);
    if (line === 722) {
        sheet('录下分配律','解除 a、b 的假设，按从内向外的次序代入三个参数。',
            'vvv>>book722L31 a b x; .Vcn 0 #a; v.Vcn 1 #b; vv<a4 2 $2; v<a4 3 $1; <a4 4 $0; m book722L33');
        sheet('取题中的三个因子','将 $1、$2 代入和式，$3 代入公共右因子。','book722L33 $1 $2 $3');
    } else {
        sheet('零在左边的乘法','若 0×x=0，则 0×S(x)=0+0=0。',
            'hyp x@N; hyp (0*x)=0; :apn1,<<d*2 0; <<a8 1 2 0; :apn1,<d+1; .=t 3 4; m book721L2');
        sheet('得到 0×x=0','用 0×0=0 起步，对右因子归纳。',
            ':apn1,<d*1; v>>book721L2 x; apn5 0*i=0 i; mp 2 0; mp 3 1; m book721L3');
        sheet('一在左边的乘法','若 1×x=x，则 1×S(x)=x+1。把 1 展开为 S(0)，就得到 S(x)。',
            'hyp x@N; hyp (1*x)=x; :.1@N,<<d*2 0; <<a8 1 2 0; :apn1,<<:d+2,.cs 0; <d+1 0; <<a8 5 4 0; ::d1,.=s,<<a8 6 1; .=t 3 7; m bookNatUnitStep');
        sheet('得到 1×x=x','已购的数字运算给出 1×0=0。用上一表做归纳步。',
            '.1*0; v>>bookNatUnitStep x; apn5 1*i=i i; mp 2 0; mp 3 1; m bookNatUnitLeft');
        sheet('用分配律处理左因子的后继','把 S(t) 写成 t+1。上一题的分配律直接给出 (t+1)×a=t×a+1×a，末项就是 a。',
            `hyp a@N; hyp t@N; hyp a*t=t*a; vvv>>book722L31 a b x; <a4 3 t; <a4 4 1; <a4 5 a; mp 6 1; .1@N; mp 7 8; mp 9 0
            bookNatUnitLeft; <a4 11 a; mp 12 0; <<a8 13 10 0; :apn1,<<:d+2,.cs 1; <d+1 1; <<a8 16 15 0; ::d1,.=s,<<a8 17 1; <<a8 18 14 0
            <<d*2 0 1; <<a8 2 20 0; :.=s,<<a8 19 21 0; m book721L38`, [
                ['拆开 (t+1)×a','在分配律中取两个加数为 t、1，右因子为 a。'],
                ['比较两个递推式','把 1×a 化成 a，再用 t+1=S(t)。另一边展开 a×S(t) 后，只需代入 a×t=t×a。']
            ]);
        sheet('固定左因子 a','两边乘零都等于零。对 x 归纳，便可交换 a 与任意自然数。',
            'hyp a@N; book721L3; <a4 1 a; mp 2 0; <d*1 0; :.=s,<<a8 3 4 -1; <a6 0 t; v>>book721L38 6; .Vcn 7 x; apn5 a*i=i*a i; mp 9 5; mp 10 8; <a4 11 x; m book721L39');
        sheet('乘法交换律','撤去 a 的自然数假设，让两个因子都可以代入。',
            'vv>book721L39 a x; .Vcn 0 #a; v<a4 1 $1; <a4 2 $0; m book721L41');
        sheet('代入题中的因子','用 $1、$2 作两因子。','book721L41 $1 $2');
    }
    return finish();
}

// The literals here can be evaluated directly. There is no longer proof
// to recover from the generic derivation search before running this recipe.
export function factorial(q) {
    const {sheet,finish} = notebook(q.sourceLine,[],core+' natop',tight(parser.parse(q.target)));
    sheet('把连乘和十进位式算到同一个数','左边从 1×2 开始累乘。右边从最内层的 10×3 开始，每次乘十或加上一位数字。',d=>{
        let left = d('a7','1*2*3*4*5*6*7*8*9');
        for (let i=2,a=1; i<=9; a*=i++) left = d('<<a8',d('.'+a+'*'+i),left,-1);
        let right = d('a7','10*(8+10*(8+10*(2+10*(6+10*3))))');
        for (const op of ['10*3','6+30','10*36','2+360','10*362','8+3620','10*3628','8+36280','10*36288'])
            right = d('<<a8',d('.'+op),right,-1);
        d('.=t',left,d('.=s',right));
    },[
        ['逐项累乘','每次只替换等号右边的部分积，左边保留原来的连乘。'],
        ['从高位开始还原','算出 9!，再从 3 和 6 两个高位开始计算右边的数。'],
        ['比较两个结果','接着并入 2、8、8，最后乘 10 得到 362880。将这个等式反向使用。']
    ]);
    return finish();
}


// Keep the set-theoretic arguments in the source sheets. Substitute only
// rules with the same signature, and print only ancestors of the last row.
function reuse(source, names = {}, edits = {}) {
    return (d, gui) => {
        const rows = [], byValue = new Map();
        const fixed = /^m guide(576|594|596)$/.test(source.commands.at(-1));
        let macro;
        for (const [i, command] of source.commands.entries()) {
            // These three sheets work with fixed coordinates. No free y
            // occurs in them, so dfZ's own bound variable can be kept.
            const [op, original, ...args] = (fixed ? command.replaceAll('#t','y') : command).split(' ');
            if (fixed && /^v*:#:vcbook(576|594|596)L3,vc\.=t$/.test(original)) {
                rows.push(rows[args[0]]);
                continue;
            }
            const value = source.results[i];
            const name = original.replace(/book\d+L\d+/g, rule => names[rule] ?? rule);
            if (op === 'm') { macro = name; break; }
            if (op === 'hyp') {
                rows.push({rule:'hyp', refs:[], args:[original]});
                continue;
            }
            if (edits[i] === false) { rows.push(null); continue; }
            if (byValue.has(value)) { rows.push(byValue.get(value)); continue; }
            const [rule,...tokens] = edits[i]?.split(' ') ?? [name,...args];
            const deduction = gui.getDeduction(rule);
            if (!deduction) throw Error('缺少 ' + rule);
            const k = deduction.conditions.length;
            let row = {rule, refs:tokens.slice(0,k).map(j=>rows[j]), args:tokens.slice(k)};
            // Partial applications of the same arithmetic law can usually
            // consume their premises directly with inverse deduction.
            const mp = rule.match(/^([vc]*)mp$/);
            if (mp) {
                const [fn,input] = row.refs;
                const law = fn?.rule.slice(mp[1].length);
                if (fn?.rule.startsWith(mp[1]) && /^<*(?:[.]([+*](@N|s|a|e|=0|n=0|[+*]d)|0[+*]|S[+*]|=Si|=Se|<>[12]|a3[012])|d[+*][12]|a8|book\w+)$/.test(law)) {
                    const applied = mp[1] + '<' + law;
                    const short = gui.getDeduction(applied);
                    if (short?.conditions.length === fn.refs.length+1 && !short.replaceNames.length)
                        row = {rule:applied, refs:[...fn.refs,input], args:[]};
                }
            }
            rows.push(row);
            byValue.set(value,row);
        }
        function keep(row) {
            if (row.keep) return;
            row.keep = true;
            row.refs.forEach(keep);
        }
        keep(rows.at(-1));
        for (const row of rows) if (row && row.id === undefined && (row.keep || row.rule === 'hyp'))
            row.id = d(row.rule,...row.refs.map(r=>r.id),...row.args);
        if (macro) d('m',macro);
    };
}

const kit = new Map([
    ['⊢($x@N)>(($y@N)>(($x+$y)@N))','.+@N'],
    ['$a1=$a2,$b1=$b2⊢($a1+$b1)=($a2+$b2)','.=r+'],
    ['⊢($0@N)>((0+$0)=$0)','.0+'],
    ['⊢($0=$1)>(S($0)=S($1))','.=Si'],
    ['⊢($0@N)>(($1@N)>((S($0)+$1)=S($0+$1)))','.S+'],
    ['⊢($x@N)>(($y@N)>(($x+$y)=($y+$x)))','.+s'],
    ['⊢($x@N)>(($y@N)>(($z@N)>((($x+$y)+$z)=($x+($y+$z)))))','.+a'],
    ['⊢(S($x)=S($y))>($x=$y)','.=Se'],
    ['⊢($a@N)>(($b@N)>(($c@N)>((($a+$c)=($b+$c))>($a=$b))))','.+e'],
    ['⊢(Vx:((x@N)>(~(x=0)>(Ez:((x=S(z))&(z@N))))))','.pred'],
    ['⊢($x@N)>(($y@N)>((($x+$y)=0)>(($x=0)&($y=0))))','.+=0'],
]);
const equalityNotes = [
    ['展开两个代表','将两对自然数放入直积，按 dfZ 写出各自的等价类。'],
    ['还原坐标','用两个投影读出代表的分量。把等式代到交叉相加的条件里。'],
    ['移动公共加数','先交换加数，再用结合律把 z 移到两个和的末尾。'],
    ['消去 z','两个和都是自然数，因而可以消去共同加数 z。反方向用等式的相容性。'],
    ['比较成员条件','将化简后的等式代回成员条件。任意一边的成员都属于另一边，外延性给出集合相等。']
];
const representativeNotes = [
    ['取三个自然数','给代表的坐标分别命名。把含零的代表展开，用直积条件取得两个投影。'],
    ['写出交叉相加的条件','代表本身属于它的等价类，因为两个加数可以交换。'],
    ['代回原来的分量','用投影等式把集合的成员条件化成自然数等式。'],
    ['从代表相等推出等式','把同一成员换到另一个等价类，提出交叉相加得到的等式。'],
    ['去掉零项','用加零不变，再交换加数，使含 z 的一边与题面同序。'],
    ['从等式还原代表','反方向给两个分量同时加上同一个自然数，再代回已知等式。'],
    ['合成等价命题','把两个方向合并，最后代入 $x、$y、$z，录下带三个前提的规则。']
];
function integers(line,parts,source) {
    const {sheet,finish} = notebook(line,parts,arithmetic);
    const names = {};
    const last = parts.at(-1);
    if (line === 579) {
        const edits = Object.fromEntries(Array.from({length:100},(_,i)=>[i+14,false]));
        edits[106]='vvcc<<.+s 10 11';
        edits[113]='vvcc<<.+s 12 13';
        sheet('整数加法的交换律','两个代表相加时，第一分量和第二分量分别相加。对这两个和各用一次自然数加法交换律。',reuse(last,names,edits),[
            ['取两对坐标','将两个整数写成代表的形式。直积条件保证四个坐标都是自然数。'],
            ['分别交换两个和','代入两次加法交换律，再用整数加法的定义认出调换后的和。'],
            ['消去代表','按整数集合的定义消去两对代表，留下两个整数的任意取值。']
        ]);
        return finish();
    }
    if (line === 598) {
        comparison(sheet,parts[5],parts[6]);
        sheet('改写反向不等号','用 ≥ 的定义把 y≤x 改写成 x≥y，保留 x≤y 这一支。',reuse(last));
        return finish();
    }
    if (line===575) parts=source[572];
    const start = line===581 ? 13 : 1;
    for (const part of parts.slice(0,-1)) {
        const name = part.commands.at(-1).slice(2);
        if (kit.has(part.statement)) names[name] = kit.get(part.statement);
        else {
            const index = Number(name.split('L')[1]);
            if (line===581 && index===12) continue;
            const n = index-start+1;
            names[name] = 'book572L'+(n<=3 ? n : 13);
        }
    }
    const ext = [
        ['外延公理的双条件形式','对任意 z，若属于 x 和属于 y 等价，就可以用外延性证明 x=y。'],
        ['给测试成员改名','把测试成员取名为 $z，要求它在两个待比较的集合中都不自由出现。'],
        ['给集合中的约束变量改名','同时改写筛选条件和被约束的变量。两个集合有完全相同的成员。']
    ];
    ext.forEach(([t,w],i)=>sheet(t,w,reuse(parts[start-1+i],names)));
    sheet('给两个分量同时加 z','取一对任意的自然数作测试成员。新旧代表的交叉和只相差一个公共加数 z。',reuse(parts.at(-2),names),equalityNotes);
    if (line===575) sheet('录下整数代表的平移规则','把三个自然数假设交给前面证明的平移引理，录成题目要求的规则。','hyp $x@N; hyp $y@N; hyp $z@N; book572L13 0 1 2; m guide575');
    if (line===572) sheet('给两个零都加一','取 x=y=0、z=1，直接计算 0+1。','apn1; .1@N; book572L13 0 0 1; .0+1; <<a8 3 2 0');
    if (line===573) sheet('从 (0,1) 得到 (1,2)','给两个坐标都加一，再交换等号两边。',reuse(last,names));
    if (line===576) sheet('加法与代表的选取无关','把两对代表的相等条件写成交叉和相等。将两个等式相加，按第一、第二分量重新配对。',reuse(last,names),[
        ['取出第一对代表','两对代表各有两个坐标。先把第一对中的四个坐标放进相应的直积。'],
        ['比较第一对的成员','用 dfZ 展开集合。取代表本身作测试成员，交换加数得到它的成员资格。'],
        ['读出第一个交叉等式','用第一条代表等式替换集合，再把投影写回 x 的四个坐标。'],
        ['取出第二对代表','把 y 的两组坐标代入同一成员条件。'],
        ['读出第二个交叉等式','用第二条代表等式转移成员资格，把得到的等式写成坐标之和。'],
        ['合并两个等式','将 x 和 y 的交叉和相加。用结合律把要交换的两项放在同一个括号里。'],
        ['按分量重排','交换中间两项，把同一侧的第一分量和第二分量分别合并。'],
        ['平移到同一代表','给两边坐标分别加上公共项，代入合并后的等式，得到两个和的代表相等。']
    ]);
    if (line===594 || line===596) sheet(line===594?'与 (z,0) 比较':'与 (0,z) 比较',
        line===594?'交叉相加得到 x+0=y+z。反方向从 (z,0) 出发，两个分量同时加 y。':'交叉相加得到 x+z=y+0。反方向从 (0,z) 出发，两个分量同时加 x。',
        reuse(last,names),representativeNotes);
    if (line===581) integerOrder(sheet,last,names);
    return finish();
}

function comparison(sheet,logic,proof) {
    const name = logic.commands.at(-1).slice(2);
    sheet('分别改写两个选择','若两种情形各自都能推出一个新结论，就能把原来的析取换成这两个结论的析取。',reuse(logic));
    const names = {};
    if (name==='book598L6') Object.assign(names,{book598L1:'.0+',book598L2:'.+@N',book598L4:'.S+',book598L5:'.pred'});
    sheet('任意两个自然数都能比较','固定 a，对 x 归纳。若 a+k=x，把差改为 S(k) 即可。若 x+k=a，要看 k 是否为零。',reuse(proof,names),[
        ['把大小改写成差','用 d≤ 分别写出 a≤x 和 x≤a 的见证条件。起点 0≤a 的差就是 a。'],
        ['给差取后继','若 a+k=x，则 a+S(k)=S(x)。这就把第一个选择推进了一步。'],
        ['差为零时换方向','若 x+k=a 且 k=0，则 x=a，因而 a+1=S(x)。'],
        ['差为后继时减一','若 k=S(n)，则把 x+S(n) 改写成 S(x)+n，新的差就是 n。'],
        ['消去临时变量','用前驱定理合并 k=0 和 k≠0 两支，再消去差的具体取值。'],
        ['还原大小关系','对两个存在命题分别倒用 ≤ 的定义。把 a 和 x 换成任意自然数。']
    ]);
}


// Specialize the two bounded definitions without capturing the inner y.
function relation(d,def,a,b,na,nb) {
    let law = d(def);
    if (/\by\b/.test(a)) law = d('v.Vcn',law,'#second');
    return d('mp',d('mp',d('<a4',d('<a4',law,a),b),na),nb);
}
const le = (d,...args) => relation(d,'d<=',...args);
const div = (d,...args) => relation(d,'d/|',...args);
const both = (d,...args) => args.reduce((a,b)=>d('.&',a,b));
const left = (d,h) => d('.&1',h);
const open = (d,iff,h) => d('<<.<>1',iff,h);
const close = (d,iff,h) => d('<<.<>2',iff,h);
const lift = (d,v,...refs) => refs.map(r=>d('<a6',r,v));

function antisymmetric(sheet) {
    sheet('两个方向的差相加等于零','设 x+a=y、y+b=x。把第二式里的 y 换掉，消去共同的 x，得到 a+b=0。两个差都只能是零。',
        `hyp x@N; hyp y@N; hyp (a@N)&(x+a=y); hyp (b@N)&(y+b=x)
        .&1 2; .&2 2; .&1 3; .&2 3; :.=s,<<a8 5 7 0; <<<.+a 0 4 6; <<a8 9 8 0
        <<.+@N 4 6; <<.+s 0 11; <<a8 12 10 0; <.0+ 0; :.=s,<<a8 14 13 -1
        apn1; <<<<.+e 11 16 0 15; <<<.+=0 4 6 17; .&1 18; <<a8 19 5 0; <d+1 0; <<a8 21 20 0; m book741L3`, [
            ['合并往返两次的差','在 y+b=x 中代入 y=x+a。用结合律得到 x+(a+b)=x。'],
            ['消去公共项','将两边分别写成 (a+b)+x 和 0+x。消去 x，再用和为零的性质得到 a=0。']
        ]);
    sheet('消去回程的差 b','从 y≤x 得到某个差 b。上一表的结论不含 b，可以直接消去这个见证。',d=>{
        const x=d('hyp','x@N'), y=d('hyp','y@N'), h=d('hyp','a@N&(x+a=y)'), k=d('hyp','y<=x');
        const pair=d('.Ecn',open(d,le(d,'y','x',y,x),k),'b');
        d(':.Emp,.Ee',d('v>book741L3',...lift(d,'b',x,y,h)),pair);
        d('m','book741L5');
    });
    sheet('消去去程的差 a','将 x≤y 展开。对每个可能的差 a，上一表都能从 y≤x 推出 x=y。',
        'hyp x@N; hyp y@N; hyp x<=y; d<=; .Ve 3; .Ve 4; mp 5 0; mp 6 1; <<.<>1 7 2; .Ecn 8 a; <a6 0 a; <a6 1 a; v>>book741L5 10 11; :.Emp,.Ee 12 9; m book741L6');
    sheet('自然数次序的反对称性','将两个数留作参数，便能比较由整数代表得到的两个交叉和。',
        'vv>>>book741L6 x y; .Vcn 0 #x; v<a4 1 $y; <a4 2 $x; m book581L12');
}

function integerOrder(sheet,last,names) {
    antisymmetric(sheet);
    sheet('从两个方向的不等式恢复整数相等','把两组代表的交叉和记为 A、B。两条不等式给出 A≤B 和 B≤A，用自然数的反对称性得到 A=B。',reuse(last,names),[
        ['还原自然数对','对直积里的两个代表分别取投影，记下它们与原代表相等。'],
        ['确定交叉和的顺序','交换第二个交叉和的两个加数，使得反向比较时可以直接引用它。'],
        ['比较 A 与 B','由四个分量的自然数条件得到两和属于 N，用整数次序定义取得 A≤B。'],
        ['比较 B 与 A','将反向比较的两个和交换到同样的顺序，得到 B≤A，故 A=B。'],
        ['让两个代表重合','把两个代表各自平移，用交叉和相等对齐第一坐标，用交换律对齐第二坐标。'],
        ['解除代表的选择','把 Z(x)、Z(y) 换成它们代表的两个整数。结论与具体坐标无关。'],
        ['回到整数集合','按 Z 的集合定义消去代表，再将两个归属条件和两条不等式合并。']
    ]);
}

function monotoneProduct(sheet) {
    sheet('把差 p 乘以 c','若 a+p=b，直接对 (a+p)×c 用分配律。见证是 p×c，因子的位置与题面一致。',
        `hyp a@N; hyp b@N; hyp c@N; hyp (p@N)&(a+p=b); .&1 3; .&2 3
        <<<.+*d 0 4 2; <<a8 5 6 0; .=s 7; <<.*@N 4 2; .& 9 8; <.Eirp 10 z p*c
        d<=; <a4 12 a*c; <a4 13 b*c; <<.*@N 0 2; <<.*@N 1 2; mp 14 15; mp 17 16; <<.<>2 18 11; m book751L1`,[
            ['展开乘积','用分配律和 a+p=b 得到 b×c=a×c+p×c。'],
            ['写出新差','用乘法封闭性核对 p×c、a×c、b×c 都是自然数。代入差的定义。']
        ]);
    sheet('乘法保持次序','把 a≤b 给出的差改名为 p，消去它后只留下两积之间的不等式。',
        'hyp a@N; hyp b@N; hyp c@N; hyp a<=b; <a6 0 p; <a6 1 p; <a6 2 p; v>book751L1 4 5 6; d<=; <a4 8 a; <a4 9 b; mp 10 0; mp 11 1; <<.<>1 12 3; .Ecn 13 p; :.Emp,.Ee 7 14; m book751L2');
}

function reflexive(sheet) {
    const program='vd+1 x x; d<=; v<a4 1 x; v:#:.i,cmp 2; vapn1 x; v:<a1,c.& 4 0; vc<.Eirp 5 z 0; vc<<.<>2 3 6; <a4 7 $x';
    sheet('取零作差','由 x+0=x 直接引入差的存在命题，倒用 ≤ 的定义。留下这条规则，找素因子时可用它判断一个数落在以自身为上界的区间内。',program+'; m book739Le');
}

function translateOrder(sheet, cancel) {
    sheet('交换后两个加数','把 (a+c)+z 中的 c 和 z 对调。这样既能把差 z 送到 a 旁边，也能让公共加数 c 留在等号两侧的末尾。',
        'hyp a@N; hyp c@N; hyp z@N; <<<.+a 0 1 2; <<.+s 1 2; <<a8 4 3 0; <<<.+a 0 2 1; .=s 6; .=t 5 7; m bookNatSwapTail');
    if(cancel){
        sheet('消去共同加数','已知 (a+c)+z=b+c。用交换后两项的引理把左边写成 (a+z)+c，两边消去 c。原来的差 z 仍可用。',
            'hyp a@N; hyp b@N; hyp c@N; hyp z@N&((a+c)+z=b+c); .&1 3; .&2 3; bookNatSwapTail 0 2 4; <<a8 6 5 1; <<.+@N 0 4; <<<<.+e 8 1 2 7; .& 4 9; m book747L1');
    }else{
        sheet('同加 c 后仍取原来的差','把 (a+c)+z 写成 (a+z)+c。代入已知的 a+z=b，便有 (a+c)+z=b+c。',
            'hyp a@N; hyp b@N; hyp c@N; hyp z@N&(a+z=b); .&1 3; .&2 3; bookNatSwapTail 0 2 4; <<a8 5 6 0; .& 4 7; m book745L1');
    }
    sheet('把差的等式写回次序',cancel?'从 a+c≤b+c 取差，消去 c 后用同一个差证明 a≤b。':'从 a≤b 取差。对每个这样的差，上表都给出了同加 c 以后的等式。',d=>{
        const a=d('hyp','a@N'), b=d('hyp','b@N'), c=d('hyp','c@N');
        const h=d('hyp',cancel?'(a+c)<=(b+c)':'a<=b');
        const law=d('d<=');
        const original=()=>d('mp',d('mp',d('<a4',d('<a4',law,'a'),'b'),a),b);
        const shifted=()=>{
            const rule=d('<a4',d('<a4',law,'a+c'),'b+c');
            return d('mp',d('mp',rule,d('<<.+@N',a,c)),d('<<.+@N',b,c));
        };
        const gap=open(d,cancel?shifted():original(),h);
        const forward=d(cancel?'v>book747L1':'v>book745L1',...lift(d,'z',a,b,c));
        const witness=d('.Emp',forward,gap);
        close(d,cancel?original():shifted(),witness);
        d('m',cancel?'book747L2':'book745L2');
    },[
        [0,'展开题设的不等式','用 d<= 取得差 z。代入带加号的项时，先用加法封闭性说明两边仍是自然数。'],
        [cancel?12:10,'沿用 z 作见证','把上一表对 z 概括，用 .Emp 保留存在量词。新等式两边正好是目标中的两个数，倒用 d<= 即得所需的不等式。']
    ]);
}

function productBound(sheet) {
    sheet('乘后继不减小','将 a×S(b) 写为 a×b+a。交换加数，便可以用 a×b 作差。',
        `hyp a@N&b@N; .&1 0; .&2 0; <<d*2 1 2; <<.*@N 1 2; <<.+s 4 1; <<a8 5 3 0; .=s 6
        .& 4 7; <.Eirp 8 z a*b; ${successor} 2; <<.*@N 1 10
        d<=; <a4 12 a; <a4 13 a*S(b); mp 14 1; mp 15 11; <<.<>2 16 9; m book749L1`,[
            [0,'算出两数的差','用递推式写出 a×S(b)=a×b+a。交换加数，使 a 出现在和的开头。'],
            [8,'代入次序定义','乘法封闭性给出 a×b 和 a×S(b) 属于 N，差的见证取 a×b。']
        ]);
    sheet('对任意两个自然数录下下界','先换掉临时变量，再把题面中的两个参数代入。',
        'vvvv>book749L1 #a# #b a b; vv<a4 0 #a#; vv<a4 1 #b; <a4 2 $x; <a4 3 $y; m book749L2');
}

function order(line,parts,source) {
    const {sheet,finish}=notebook(line,parts,arithmetic+' d<='+(line===753?' met andor':''));
    const labels = {
        743:['不等式的传递性','把 a 到 b、b 到 c 的差 p 和 q 相加，得到 a 到 c 的差。'],
        745:['两边同加一个数','若 a+z=b，利用结合律和交换律把 (a+c)+z 化成 b+c。差仍是 z。'],
        747:['消去共同加数','把 (a+c)+z=b+c 改成 (a+z)+c=b+c，再消去 c。'],
        751:['两边同乘一个数','把差乘以 c 就得到两积的差。即使 c 为零也成立。'],
        753:['消去共同的正因子','先比较两个原数。若顺序相反，两积就互相不超过对方，只能相等。']
    };
    if (line===749) {
        productBound(sheet);
        sheet('提交乘积下界','把刚录下的规则用在题目指定的两个参数上。','book749L2 $x $y');
        return finish();
    }
    if (line===739) {
        reflexive(sheet);
        sheet('任意自然数都不超过自己','将自反性用在题面指定的项上。','book739Le $x');
    }
    else if (line===741) {
        antisymmetric(sheet);
        sheet('合并四个前提','依次把 x、y 属于 N 和两条不等式合并，得到题面中的合取。','book581L12 $x $y; .&m2 0; .&m2 1; .&m2 2; m book741L10');
        sheet('自然数的反对称性','代入题中的 $x 和 $y。','book741L10 $x $y');
    } else {
        const [title,why] = labels[line];
        if (line===753) cancelProduct(sheet,source[598]);
        else if (line===751) monotoneProduct(sheet);
        else if (line===745 || line===747) translateOrder(sheet,line===747);
        else {
            sheet(title,why,reuse(parts[0]),[
                ['取出差的等式',why],
                ['代回差的定义','验证新差是自然数，连同所得等式一起代入。']
            ]);
            sheet('消去差的取值',line===743?'从 b≤c 取出差 q。结论不含 q，可以消去这个见证。':'将已知不等式展开。对每个差 z 用上一表，所得的存在命题正好给出所求不等式。',reuse(parts[1]),[
                ['展开已知不等式','从 ≤ 取出差，连同三个数的自然数条件一起交给上一表。'],
                ['还原目标不等式','所得等式已经指出差的取值，两边的自然数条件由加法封闭性给出。']
            ]);
            if(line===743) sheet('消去第一个差','对 a≤b 给出的每个差 p，上一表都能从 b≤c 推出 a≤c。',reuse(parts[2]));
        }
        const end = parts.length-2;
        const count = line===743?4:3;
        const macro = line===743?'book743L3':line===753?'book753L17':'book'+line+'L2';
        sheet('合并自然数条件和不等式','按题面中的顺序合并前提，保留刚得到的不等式。',d=>{
            let h=d('>>>>'+macro);
            for(let i=0;i<count;i++) h=d('.&m2',h);
            d('m',parts[end-1].commands.at(-1).slice(2));
        });
        sheet('将变量换成任意项','先换掉临时的变量名，再逐个代入题目指定的参数。',line===753 ?
            'vvvbook753L19 a b c; .Vcn 0 #a; v.Vcn 1 #b; vv<a4 2 $z; v<a4 3 $y; <a4 4 $x; m book753L20' : reuse(parts[end]));
        sheet(title,why,reuse(parts.at(-1)));
    }
    return finish();
}


function cancelProduct(sheet, earlier) {
    comparison(sheet,earlier[5],earlier[6]);
    antisymmetric(sheet);
    monotoneProduct(sheet);
    sheet('先假设两数的次序相反','若 b≤a，同乘 S(c) 后得到反向的不等式。由反对称性两积相等，约去 S(c) 便有 a=b。',
        `hyp a@N; hyp b@N; hyp c@N; hyp a*S(c)<=b*S(c); hyp b<=a
        ${successor} 2; vvv>>>>book751L2 a b c; vv<a4 6 S(c); .Vs 7; .Vcn 8 #b; v<a4 9 b; <a4 10 a
        mp 11 1; mp 12 0; mp 13 5; mp 14 4; <<.*@N 0 5; <<.*@N 1 5; <<<<book581L12 16 17 3 15
        <<<<.*e 0 1 2 18; <<a8 19 4 0; :.=s,<<a8 19 20 1; m bookNatReverse`,[
            ['得到反向的不等式','用上一题的乘法保序，取左因子 b、a 和公共因子 S(c)。'],
            ['从积相等推回因子相等','用反对称性和乘法消去律得到 a=b。将 b≤a 的两端依次换成 a、b。']
        ]);
    sheet('合并两种次序','自然数可比较。若 a≤b，结论已经成立。若 b≤a，用上一表。',
        'hyp a@N; hyp b@N; hyp c@N; hyp a*S(c)<=b*S(c); <<book598L7 0 1; .i a<=b; >bookNatReverse 0 1 2 3; :.|m,mp 5 6 4; m book753L17');
}

function zeroBound(sheet) {
    sheet('和为零时取出第一项','若 a+z=0，两个加数都得是零，特别是 a=0。',
        'hyp a@N; hyp (z@N)&(a+z=0); .&1 1; .&2 1; <<<.+=0 0 2 3; .&1 4; m bookNatZero');
    sheet('不超过零的自然数只能是零','从 a≤0 得到自然数 z 使 a+z=0。上表的结论只涉及 a，消去 z 就得到 a=0。',
        'hyp a@N; hyp a<=0; d<=; <a4 2 a; <a4 3 0; mp 4 0; apn1; mp 5 6; <<.<>1 7 1; <a6 0 z; v>bookNatZero 9; :.Emp,.Ee 10 8; m bookNatLeZero');
}

function commonMultiple(sheet,parts) {
    const at = n=>parts[n-1];
    zeroBound(sheet);
    sheet('上界为零时取公倍数一','由 a≤0 得到 a=0，与 a≠0 矛盾。这个范围里没有需要检验的正因子，因此归纳起点可以取 1。',
        'hyp (a@N&~a=0)&a<=0; .&1 0; .&1 1; .&2 1; .&2 0; bookNatLeZero 2 4; .m 5 3 a/|1; m bookNatBase');
    sheet('把商乘以新因子','若 a×z=b，则 a×(z×c)=b×c。用 z×c 作新的商。',reuse(at(10)),[
        ['用结合律合并因子','将 b 换成 a×z，得到商 z×c。'],
        ['验证整除','核对 b×c 和 z×c 都属于 N，再把等式代入整除的定义。']
    ]);
    sheet('整除关系可以随被除数一起扩大','从 a 整除 b 的条件里取出商 z，再消去它。',reuse(at(11)));
    sheet('录下扩大被除数的规则','将 a、b、c 换成任意自然数，下一步要代入 z、y、S(x)。',reuse(at(12)));
    endpoint(sheet);
    extendMultiple(sheet,at);
}

function endpoint(sheet) {
    sheet('差有前驱时降低上界','若 c+S(t)=S(a)，两边消去一次后继就有 c+t=a，因此 c≤a。',
        `hyp a@N; hyp c@N; hyp c+z=S(a); hyp (z=S(t))&(t@N)
        .&1 3; .&2 3; <<a8 4 2 0; <<d+2 1 5; <<a8 7 6 0; <.=Se 8; .& 5 9; <.Eirp 10 w t; .Ecn 11 z
        d<=; <a4 13 c; <a4 14 a; mp 15 1; mp 16 0; <<.<>2 17 12; m bookNatDecrease`,[
            ['消去后继','在 c+z=S(a) 里写 z=S(t)，再用加法递推式和后继单射。'],
            ['取 t 作差','由 c+t=a 引入存在量词。先用 w 作变量，以免与原来的差 z 混淆。']
        ]);
    sheet('超过 a 的数只能取到端点','设 c+z=S(a)。若 z 非零，取它的前驱就能推出 c≤a，与假设矛盾。因此 z=0。',
        `hyp a@N; hyp c@N; hyp ~(c<=a); hyp (z@N)&(c+z=S(a)); .&1 3; .&2 3
        .pred; vcc.Ecn 6 t; <a4 7 z; mp 8 4; <a6 0 t; <a6 1 t; <a6 5 t; v>bookNatDecrease 10 11 12
        >:.Emp,.Ee 13; .t 9 14; <<.a31 15 2; <<a8 16 5 0; <d+1 1; <<a8 18 17 0; .=s 19; m bookNatEndpoint`,[
            ['设差非零','前驱定理给出 z=S(t)。对这个 t 用上一表，就能从 z≠0 推出 c≤a。'],
            ['排除正差','已知 c≤a 不成立，故 z=0。代回原式得到 c=S(a)。']
        ]);
    sheet('从不等式中消去差','把 c≤S(a) 的见证交给上一表。最后的等式不含这个差。',
        `hyp a@N; hyp c@N; hyp ~(c<=a); hyp c<=S(a); d<=; <a4 4 c; <a4 5 S(a); mp 6 1; ${successor} 0
        mp 7 8; <<.<>1 9 3; <a6 0 z; <a6 1 z; <a6 2 z; v>bookNatEndpoint 11 12 13; :.Emp,.Ee 14 10; m book775L33`);
}

function extendMultiple(sheet,at) {
    sheet('新加入的因子整除新乘积','若 z=S(x)，取 y 作商即可。只把等式左端的 S(x) 换成 z，保留被除数 y×S(x)。',
        `hyp x@N; hyp (y@N)&(~(y=0)&(Vz:((((z@N)&~(z=0))&(z<=x))>(z/|y)))); hyp ((z@N)&~(z=0))&(z<=S(x)); hyp S(x)=z
        .&1 1; ${successor} 0; <<.*s 5 4; .& 4 6; .Erp (z@N)&(S(x)*z=y*S(x)) z y; mp 8 7
        d/|; <a4 10 S(x); <a4 11 y*S(x); mp 12 5; <<.*@N 4 5; mp 13 14; <<.<>2 15 9; <<a8 3 16 1; m book775L35`,[
            ['取 y 作商','用乘法交换律证明 S(x)×y=y×S(x)。存在引入时要保留右边的 y。'],
            ['换回 z','用整除定义合上见证，只把除数 S(x) 换成 z。']
        ]);
    sheet('把原有的因子传下去','若 z≤x，归纳假设给出 z 整除 y。将被除数乘 S(x) 后它仍然整除。',`
        hyp x@N; hyp (y@N)&(~(y=0)&(Vz:((((z@N)&~(z=0))&(z<=x))>(z/|y)))); hyp ((z@N)&~(z=0))&(z<=S(x)); hyp z<=x
        .&1 2; .&1 4; .&1 1; .&2 1; .&2 7; <a4 8 z; .& 4 3; mp 9 10; ${successor} 0; <<<<book775L12 5 6 12 11; m bookNatOld`);
    sheet('合并旧因子和新因子','按 z≤x 是否成立分两种情况。若不成立，z≤S(x) 就迫使 z=S(x)。',`
        hyp x@N; hyp (y@N)&(~(y=0)&(Vz:((((z@N)&~(z=0))&(z<=x))>(z/|y)))); hyp ((z@N)&~(z=0))&(z<=S(x))
        .&1 2; .&1 3; .&2 2; vv>>>>book775L33 a c; <a4 6 x; <a4 7 z; mp 8 0; mp 9 4; .cs 10; mp 11 5
        >book775L35 0 1 2; .t 12 13; >bookNatOld 0 1 2; .m2 15 14; m book775L37`);
    sheet('乘积仍非零','若 y×S(x)=0，定理包中的 .*=0 直接给出 y=0。这与归纳假设冲突。',
        `hyp x@N; hyp (y@N)&(~(y=0)&(Vz:((((z@N)&~(z=0))&(z<=x))>(z/|y))))
        .&1 1; .&2 1; .&1 3; <a6 0 z; <a6 1 z; v>book775L37 5 6; <<.*=0 2 0; <<.a30 8 4
        .& 9 7; ${successor} 0; <<.*@N 2 11; .& 12 10; <.Eirp 13 w y*S(x); m book775L41`);
    sheet('消去旧的公倍数','只需知道有这样的 y。用它造出新的乘积后，重新引入存在量词。',reuse(at(42)));
    sheet('录下带自然数条件的公倍数定理','以 1 为起点完成归纳。特意保留 y∈N，后面要对 y+1 取素因子。',
        `v>bookNatBase a; .Vcn 0 z; :apn3,<a4 0; ::d1,.=s,<<a8 2 0; .1@N; .& 3 1; .& 4 5; <.Eirp 6 y 1
        apn5 Ey:(y@N&(~y=0&Vz:((z@N&~z=0&z<=i)>z/|y))) i; mp 8 7; v>>book775L42 x; mp 9 10; m book775L43`);
}

function finishCommon(sheet) {
    sheet('把 x 的条件放回前件','从题面的四个条件中取出 z 的三个条件，便能调用公倍数的性质。',`
        hyp (z@N&~z=0&z<=x)>z/|y; hyp x@N&z@N&~z=0&z<=x
        .&1 1; .&1 2; .&2 3; .&2 2; .&2 1; .& 4 5; .& 7 6; mp 0 8; m bookNatPremise`);
    sheet('保留非零条件','题面只问 y≠0 和整除性。把上表的推理放到全称量词 z 下。',`
        hyp (y@N)&(~(y=0)&(Vz:((((z@N)&~(z=0))&(z<=x))>(z/|y))))
        .&2 0; .&1 1; .&2 1; v>bookNatPremise 3; .& 2 4; m book775L49`);
    sheet('x 是自然数时','从归纳所得的存在命题里去掉额外的 y∈N。','hyp x@N; book775L43; <a4 1 x; mp 2 0; v>book775L49 y; .Emp 4 3; m book775L50');
    sheet('x 不属于 N 时','此时题面中整除条件的前件不成立，取任何非零数都可以。这里取 1。',
        'hyp ~x@N; hyp x@N&z@N&~z=0&z<=x; .&1 1; .&1 2; .&1 3; .m 4 0 z/|1; m book775L52');
    sheet('给出非零见证','用 1=S(0) 说明 1 非零，再将整除条件对 z 全称化。',
        'hyp ~x@N; <a6 0 z; v>book775L52 1; :apn3,<a4 0; ::d1,.=s,<<a8 3 0; .& 4 2; <.Eirp 5 y 1; m book775L54');
    sheet('合并两种情形','分别撤去 x∈N 和 x∉N 的假设，得到不带条件的存在命题。',
        '>book775L50; >book775L54; .m2 0 1; m book775L56');
    sheet('任意上界都有非零公倍数','结论对 x 没有额外限制，可以直接全称化。','vbook775L56 x; m book775L57');
    sheet('提交公倍数定理','用已经录好的全称命题验题。','book775L57');
}


function adjacent(sheet,source,record) {
    comparison(sheet,source[598][5],source[598][6]);
    sheet('比较相邻倍数的两个商','沿用先前的自然数可比性，保留公倍数与素因子两题共用的记号。','book598L7 $x $y; m book779L2');
    if(!record){
        endpoint(sheet);
        zeroBound(sheet);
    }
    productBound(sheet);
    sheet('把商写成后继','若 y=S(t)，由 c≤c×S(t) 可得 c≤c×y。',
        'hyp c@N; hyp y=S(t)&t@N; .&1 1; .&2 1; .& 0 3; <book749L2 4; :.=s,<<a8 2 5 0; m bookNatPositiveQuotient');
    sheet('非零乘积不小于因子','若 y=0，就有 c×y=c×0=0。排除了 y=0，就能取 y 的前驱 t，再用上一表。',
        `hyp c@N; hyp y@N; hyp ~(c*y=0); <d*1 0; :.=s,<<a8 3 2 -1; >:a7,.=r* y 0 c; <<.a30 5 4
        .pred; <a4 7 y; mp 8 1; mp 9 6; .Ecn 10 t; <a6 0 t; v>bookNatPositiveQuotient 12; :.Emp,.Ee 13 11; m bookNatProductBound`);
    sheet('让因子和商都能换元','将 c、y 概括后换成参数。接下来要用它比较 a 和 a×q，寻找素因子时还要比较真因子与原数。',
        'vv>>>bookNatProductBound c y; .Vcn 0 #c; v<a4 1 $y; <a4 2 $c; m bookNatPositiveProduct');
    sheet('积为一时确定正因子','若 a×q=1，就有 a≤1。a 非零，因而不能满足 a≤0。在零的后继以内只剩端点一。',
        `hyp a@N; hyp ~a=0; hyp q@N; hyp a*q=1; :apn3,<a4 0; ::d1,.=s,<<a8 4 0; :.=s,<<a8 3 5 1
        <<<bookNatPositiveProduct 0 2 6; <<a8 3 7 0; :d1,<<a8 8 0; >bookNatLeZero 0; <<.a30 10 1
        vv>>>>book775L33 a c; <a4 12 0; <a4 13 a; apn1; mp 14 15; mp 16 0; mp 17 11; mp 18 9
        .=s 19; ::d1,.=s,<<a8 20 0; m bookNatOne`,[
            [0,'把因子夹在零和一之间','非零乘积的下界给出 a≤S(0)。由 a≤0 会推出 a=0，故 a≤0 不成立。'],
            [12,'在上界一处应用端点引理','将端点引理的上界取作 0，待比较的自然数取作 a。由 p11 和 p9 得到 S(0)=a。']
        ]);
    const base='hyp a@N; hyp b@N; hyp ~a=0; hyp ~a=1; hyp (u@N)&(a*u=b); hyp (v@N)&(a*v=b+1)';
    sheet('若第二个商较大或相等','写 v=u+q。展开乘积后是 b+a×q=b+1，消去 b 可知 a×q=1。这会迫使 a=1。',
        base+`; hyp (q@N)&(u+q=v); .&1 4; .&2 4; .&2 5; .&1 6; .&2 6
        <<<.*+d 0 7 10; <<a8 11 12 0; <<a8 8 13 0; .=s 14; .=t 15 9
        <<.*@N 0 10; .1@N; <<.+s 1 17; <<.+s 1 18; <<a8 19 16 0; <<a8 20 21 0
        <<<<.+e 17 18 1 22; bookNatOne 0 2 10 23; .m 24 3 1=0; m bookNatForward`,[
            ['展开第二个倍数','由 a×u=b 和 v=u+q 得 a×v=b+a×q。和已知的 b+1 比较。'],
            ['消去公共项 b','将 b 交换到两边的末尾，消去 b。所得 a×q=1 与 a≠1、a≠0 冲突。']
        ]);
    sheet('若第一个商较大或相等','写 u=v+q。于是 b=b+1+a×q。消去 b 得到 1+a×q=0，这会推出 1=0。',
        base+`; hyp (q@N)&(v+q=u); .&1 5; .&2 5; .&2 4; .&1 6; .&2 6
        <<<.*+d 0 7 10; <<a8 11 12 0; <<a8 8 13 0; <<a8 9 14 0; <<.*@N 0 10; .1@N; <<<.+a 1 17 16; <<a8 18 15 0
        <<.+@N 17 16; <<.+s 1 20; <<a8 21 19 0; <.0+ 1; :.=s,<<a8 23 22 1; apn1
        <<<<.+e 25 20 1 24; .=s 26; <<<.+=0 17 16 27; .&1 28; m bookNatBackward`,[
            ['展开第一个倍数','将 u=v+q 代入 a×u，按分配律拆成 b+1 与 a×q 的和。'],
            ['和为零时取出第一项','交换加数，消去 b，得到 0=1+a×q。和的第一项只能是零。']
        ]);
    sheet('比较两个商','u≤v 和 v≤u 各给出一个自然数差 q。对这两个差分别用前两表，两边都推出 1=0。',d=>{
        const args=base.split('; ').map(row=>d('hyp',row.slice(4)));
        const u=left(d,4),v=left(d,5), lifted=lift(d,'q',...args);
        function branch(rule,x,y,nx,ny) {
            const step=d('v>'+rule,...lifted);
            const imp=d('<.<>1',le(d,x,y,nx,ny));
            return d('.t',d('c.Ecn',imp,'q'),d('>:.Emp,.Ee',step));
        }
        const f=branch('bookNatForward','u','v',u,v), b=branch('bookNatBackward','v','u',v,u);
        d(':.|m,mp',f,b,d('<<book779L2',u,v));
        d('m','bookNatCompare');
    },[
        ['准备两个商的条件','分别读出 u、v 的自然数条件。引入临时变量 q 表示两商的差。'],
        ['分别取差','在 u≤v 与 v≤u 两个方向展开次序定义，取出相应的 q。'],
        ['合并两种次序','由自然数的可比性，两种不等式至少成立一种。无论哪一种都推出 1=0。']
    ]);
    sheet('先消去第二个商','保留 a×u=b，把第二条整除关系展开得到 v，再用两商的比较结果。',
        base.slice(0,base.lastIndexOf(';'))+`; hyp a/|(b+1); .1@N; <<.+@N 1 6
        d/|; <a4 8 a; <a4 9 b+1; mp 10 0; mp 11 7; <<.<>1 12 5; .Ecn 13 v
        <a6 0 v; <a6 1 v; <a6 2 v; <a6 3 v; <a6 4 v; v>bookNatCompare 15 16 17 18 19; :.Emp,.Ee 20 14; m bookNatSecond`,[
            ['展开第二条整除关系','先用加法封闭性得到 b+1∈N，然后取 a 整除 b+1 的商 v。'],
            ['消去 v','把已有的第一个商与任意的第二个商一起交给比较引理。']
        ]);
    sheet('再消去第一个商','把 a 整除 b 的商改名为 u。消去 u 后，只需假设 a 还整除 b+1 就能推出 1=0。',
        `hyp a@N; hyp b@N; hyp ~a=0; hyp ~a=1; hyp a/|b
        d/|; <a4 5 a; <a4 6 b; mp 7 0; mp 8 1; <<.<>1 9 4; .Ecn 10 u
        <a6 0 u; <a6 1 u; <a6 2 u; <a6 3 u; v>>bookNatSecond 12 13 14 15; :.Emp,.Ee 16 11
        :apn3,<a4 0; ::d1,.=s,<<a8 18 0; <<.a30 17 19; m bookNatAdjacent`,[
            ['取出 u','a 与 b 都是自然数，可以从整除定义取出商 u。'],
            ['排除相邻倍数','第二条整除关系若成立就有 1=0，和后继非零矛盾。']
        ]);
    sheet('相邻两数不能有这样的公因子','合并 a、b 的自然数条件和 a≠0、a≠1，最后按题面将变量改为 x、y。',
        '>>>>>bookNatAdjacent; .&m2 0; .&m2 1; .&m2 2; m bookNatAdjacentAll');
    sheet('对两个自然数全称化','外层的 x 是除数，内层的 y 是第一个被除数。两条整除关系共用同一个 x。',
        'vvbookNatAdjacentAll a b; .Vcn 0 x; v.Vcn 1 y'+(record?'; m bookInput779':''));
}


// Only peel off as many successors as the small right-hand side needs.
function smallSum(sheet,n,k,swap=false,record=false) {
    const expression=swap?n+'+x':'x+'+n;
    sheet('排除 '+expression+'='+k,'两边每消去一个后继，右边就减一。右边减到零时，左边还有一层后继。',d=>{
        const x=d('v.i','x','x@N');
        let tail=d('vc:apn3,<a4','x','x@N','x+'+(n-k-1));
        for(let i=0;i<=k;i++) {
            const m=n-k+i;
            if (i) {
                const imp=d('vc.=Se','x','x@N','x+'+(m-1),i-1);
                tail=d('vc<<.a30',imp,tail);
                tail=d('vc'+contract(i),tail,-1);
            }
            const step=d('vc:'+(m===1?'apn1':'.'+(m-1)+'@N')+',<<:d+2,.cs',x);
            tail=d('vc:.=s,<<a8',step,tail,1);
            tail=d('vc'+contract(m),tail,1);
        }
        if(swap) d('vc:.=s,<<a8',d('vc:.'+n+'@N,<<.+s',x),tail,1);
        if(record) d('m','bookNatPlusFive');
    },[
        ['从后继非零出发','最里面的等式若成立，就会有某个后继等于零。'],
        ['逐层还原两个加数','用后继单射的逆否命题，再按加法递推式把后继移回右加数。']
    ]);
}

function fiveNotOne(sheet) {
    smallSum(sheet,5,1,false,true);
    sheet('五的倍数从零跳到至少五','若把乘数从 x 换成 S(x)，新积就是原积加五。把 x×5 代入加五不等于一的全称式，便能排除新积等于一。',
        'hyp x@N; hyp ~(x*5=1); :.5@N,<<:.*@N,.cs 0; bookNatPlusFive; <a4 3 x*5; mp 4 2; :.5@N,<<:.S*,.cs 0; :.=s,<<a8 6 5 0; m book757L50');
    sheet('没有自然数乘五等于一','起点 0×5=0。归纳步只需要知道前一个积是自然数。',
        ':apn3,<a4 0; ::d1,.=s,<<a8 0 0; >.=s 0 1; <<.a30 2 1; .0*5; :.=s,<<a8 4 3 1; v>>book757L50 x; apn5 ~(i*5=1) i; mp 7 5; mp 8 6; m book757L51');
}

function consecutive(sheet) {
    sheet('把两倍展开成两个加数','用左因子递推式得到 1×a=a，再用一次就得到 2×a=a+a。',
        'hyp a@N; :apn1,<<.S* 0; <.0* 0; <<a8 2 1 0; <.0+ 0; .=t 3 4; ::d1,.=s,<<a8 5 0; :.1@N,<<.S* 0; <<a8 6 7 0; ::d2,.=s,<<a8 8 0; m bookNatDouble');
    sheet('加一就是取后继','把 1 换成 S(0)，只须化简 a+0。','hyp a@N; :apn1,<<:d+2,.cs 0; <d+1 0; <<a8 2 1 0; ::d1,.=s,<<a8 3 1; m bookNatAddOne');
    sheet('让见证从 h 变成 h+S(x)','相邻两项的乘积从 x×S(x) 变为 S(x)×S(S(x))，恰好多出两个 S(x)。',
        `hyp x@N; hyp (h@N)&(x*(x+1)=2*h); .&1 1; .&2 1; ${successor} 0; v>bookNatAddOne a; <a4 5 x; mp 6 0; <<a8 7 3 0
        <a4 5 S(x); mp 9 4; <<d*2 4 4; :.=s,<<a8 10 11 1; <<.S* 0 4; <<a8 13 12 0; <<a8 8 14 0
        .2@N; <<.*@N 16 2; <<<.+a 17 4 4; <<a8 18 15 0; v>bookNatDouble a; <a4 20 S(x); mp 21 4; :.=s,<<a8 22 19 0
        <<<.*+d 16 2 4; :.=s,<<a8 24 23 0; <<.+@N 2 4; .& 26 25; <.Eirp 27 k h+S(x); m bookNatEvenStep`,[
            ['分别展开两个因子','用乘法的两条递推式拆出 x×S(x)。归纳假设给出它等于 2×h。'],
            ['合并两项增量','把两个 S(x) 合并成 2×S(x)，再用分配律把 2 提出来。']
        ]);
    sheet('消去旧见证','先对自然数见证 h 证明递推，再消去它。得出的新存在命题仍要求见证属于 N。',
        'hyp x@N; hyp Ek:(k@N&(x*(x+1)=2*k)); .Ecn 1 h; <a6 0 h; v>bookNatEvenStep 3; :.Emp,.Ee 4 2; m bookNatEven');
    sheet('从零开始归纳','取 0 为第一个见证。归纳结束后，题目只要求存在某个 x，可以去掉见证属于 N 的条件。',
        `apn1; .0+1; .0*1; :.=s,<<a8 1 2 1; .2*0; :.=s,<<a8 4 3 -1; .& 0 5
        .Erp k@N&(0*(0+1)=2*k) k 0; mp 7 6
        v>>bookNatEven x; apn5 Ek:(k@N&(i*(i+1)=2*k)) i; mp 10 8; mp 11 9; .Vcn 12 y
        vcv>.&2 y y@N k k@N (y*(y+1))=(2*k); vc.Emp 14 13; vc.Ecn 15 x`);
}

function divisibility(line,parts) {
    const {sheet,finish}=notebook(line,parts,arithmetic);
    if(line===735) consecutive(sheet);
    if([724,725,723].includes(line)) smallSum(sheet,4,line===724?0:line===723?3:1,true);
    if(line===737){
        smallSum(sheet,5,1,false,true);
        sheet('加五不能得到一','用刚录下的全称式提交本题。证明五的倍数不等于一时，还要把它用在 x×5 上。','bookNatPlusFive');
    }
    if(line===755) {
        sheet('一乘 x 仍是 x','直接把 1 写成 S(0)。左因子递推式给出 0×x+x，两个零项都可以消去。',
            'hyp x@N; :apn1,<<.S* 0; <.0* 0; <<a8 2 1 0; <.0+ 0; .=t 3 4; ::d1,.=s,<<a8 5 0; m bookNatOneTimes');
        sheet('分别取 x 和零作商','1×x=x 给出第一个商，x×0=0 给出第二个商。后一个等式中只能把乘数 0 换成变量。',d=>{
            const x=d('hyp','x@N'), one=d('.1@N'), zero=d('apn1');
            const h=close(d,div(d,'1','x',one,x),
                d('mp',d('.Erp','z@N&(1*z=x)','z','x'),both(d,x,d('bookNatOneTimes',x))));
            const k=d('mp',d('.Erp','z@N&(x*z=0)','z',0),both(d,zero,d('<d*1',x)));
            both(d,h,close(d,div(d,'x','0',x,zero),k));
            d('m','bookNatTwoDivisions');
        },[
            ['一整除任意自然数','用 x∈N 与 1×x=x 一起见证整除关系。'],
            ['任意自然数都整除零','取商为零，等式右侧的零仍是被除数。']
        ]);
        sheet('撤去自然数假设','在同一个 x∈N 条件下合并两条整除关系。','>bookNatTwoDivisions');
    }
    if(line===757 || line===733) {
        fiveNotOne(sheet);
        if(line===757) sheet('检验五的倍数','调用刚得到的全称命题。','book757L51');
        else {
            sheet('减去两边的五','若 S(x)×5=6，就有 x×5+5=1+5。消去 5 得到 x×5=1，上一题已经排除了它。',
                'hyp x@N; hyp ~(x*5=6); .5@N; .1@N; <<.*@N 0 2; <<<.+e 4 3 2; book757L51; <a4 6 x; mp 7 0; <<.a30 5 8; .1+5; <<a8 10 9 0; <<.S* 0 2; :.=s,<<a8 12 11 0; m bookNatFiveSix');
            sheet('检查零倍并归纳','0×5=0，而 6=S(5) 非零。所有后继倍数都已由上一表处理。',
                ':apn3,<a4 5; ::d6,.=s,<<a8 0 0; >.=s 0 6; <<.a30 2 1; .0*5; :.=s,<<a8 4 3 1; v>>bookNatFiveSix x; apn5 ~(i*5=6) i; mp 7 5; mp 8 6');
        }
    }
    if(line===772) {
        sheet('二是四的非平凡因子','用 2×2=4 作分解。二不等于一，二也不等于四，所以这个因子满足素数定义里要排除的全部条件。',
            `:apn3,<a4 0; ::d1,.=s,<<a8 0 0; .=Se 1 0; <<.a30 2 1; ::d1,.=s,<<a8 3 -1; ::d2,.=s,<<a8 4 1
            :apn3,<a4 1; ::d2,.=s,<<a8 6 0; >.=s 0 2; <<.a30 8 7; .=Se 0 2; <<.a30 10 9; ::d1,.=s,<<a8 11 1; ::d3,.=s,<<a8 12 -1
            .=Se 1 3; <<.a30 14 13; ::d2,.=s,<<a8 15 1; ::d4,.=s,<<a8 16 -1; .2@N; .2*2; .& 18 19; .Erp y@N&(2*y=4) y 2; mp 21 20
            .& 18 5; .& 23 17; .& 24 22; .Erp x@N&~x=1&~x=4&(Ey:(y@N&(x*y=4))) x 2; mp 26 25; <.ni 27
            .&n2 28 4@N; dPrime; <a4 30 4; <.<>1 31; <<.a30 32 29`,[
                ['排除二等于一','若 2=1，消去后继就有 1=0。接着为比较 2 与 4 准备 0≠2。'],
                ['排除二等于四并给出商','连续两次使用后继单射，再用数字运算给出 2×2=4 的证明。'],
                ['给出非平凡因子','将因子 2 和商 2 分开引入，得到与素数定义冲突的存在命题。']
            ]);
    }
    return finish();
}


function primeTwo(parts) {
    const {sheet,finish}=notebook(770,parts,arithmetic);
    sheet('零不能作因子','0×y 总是零，不能等于后继 2。',reuse(parts[0]));
    sheet('把自然数条件放回否定式','假设 y 是自然数且 0×y=2，就同时得到 0×y≠2。用这个矛盾排除整组条件。',
        'hyp y@N&(0*y=2); .&1 0; .&2 0; book770L1 1; .m 2 3 ~(y@N&(0*y=2)); m bookNatZeroTwo');
    sheet('排除因子零','撤去导致矛盾的假设。','>bookNatZeroTwo; ::.ne,.t,<.mn 0; m book770L3');
    sheet('把不能整除列作第一种情形','后面将依次补上因子等于 2 和等于 1 的情形。',reuse(parts[3]));
    sheet('至少三乘正数不等于二','展开右因子 S(x) 后，和的末项是 S(S(S(n)))。若积等于二，连续消去两次后继就会得到一个后继等于零。',
        `hyp n@N; hyp x@N; hyp S(S(S(n)))*S(x)=2
        ${successor} 0; ${successor} 3; ${successor} 4; <<d*2 5 1; <<.*@N 5 1
        <<d+2 7 4; <<d+2 7 3; <<d+2 7 0; <<a8 8 6 0; <<a8 9 11 0; <<a8 10 12 0; <<a8 13 2 0
        :d2,<<a8 14 0; :d1,<<a8 15 0; <.=Se 16; <.=Se 17; :apn3,<a4 S(S(S(n)))*x+n
        .m 18 19 ~(S(S(S(n)))*S(x)=2); m book770L22`,[
            ['提出三个后继','对乘积加上 S(S(S(n))) 的和，连续三次使用加法递推式。'],
            ['两边各消去两次后继','把 2 写成 S(S(0))。右边已是零，左边却还是后继。']
        ]);
    sheet('推进商的归纳','任意后继作商都已被排除，故归纳步成立。','hyp n@N; hyp x@N; hyp ~(S(S(S(n)))*x=2); >book770L22 0 1; ::.ne,.t,<.mn 3; m book770L24');
    sheet('商为零时也不行','起点的积是 0。把起点和后继步接起来，对任意自然数商都得到积不等于 2。',
        `hyp n@N; ${successor} 0; ${successor} 1; ${successor} 2; <d*1 3
        :apn3,<a4 1; ::d2,.=s,<<a8 5 0; >.=s 0 2; <<.a30 7 6; :.=s,<<a8 4 8 1
        <a6 0 x; v>>book770L24 10; apn5 ~(S(S(S(n)))*i=2) i; mp 12 9; mp 13 11; <a4 14 y; m bookNatLargeTwo`);
    sheet('排除自然数商的存在','若存在自然数商且积为 2，取出它的两个条件就能得到矛盾。',
        'hyp n@N; hyp y@N&(S(S(S(n)))*y=2); bookNatLargeTwo 0; .&1 1; .&2 1; mp 2 3; .m 4 5 ~(y@N&(S(S(S(n)))*y=2)); m bookNatLargePair');
    sheet('固定第一个因子','去掉引起矛盾的存在条件。','hyp n@N; >bookNatLargePair 0; ::.ne,.t,<.mn 1; m book770L25');
    const cases=[
        ['任意的偏移量','将 n 换成归纳变量 x。'],
        ['排除至少三的因子','所有自然数 y 都不能作商，所以不存在这样的 y。'],
        ['两个后继的归纳步','再取一次后继就至少是三，直接使用上一表。'],
        ['从二开始','S(S(0)) 就是二。加上归纳步，可知从二起的因子若存在就只能是二。'],
        ['加入因子一','对二及以上的情形保留原结论，并允许因子为一。'],
        ['从一开始','核对起点 S(0)=1，把刚才的结论推广到所有正数。'],
        ['最后纳入零','任意后继都是正数，沿用正数的分类。'],
        ['完成因子分类','起点 0 不能作因子。于是每个自然数要么不能作因子，要么等于二或一。']
    ];
    cases.forEach(([t,w],i)=>sheet(t,w,reuse(parts[25+i])));
    const bad='(((x@N)&~(x=1))&~(x=2))&(Ey:((y@N)&((x*y)=2)))';
    sheet('排除非平凡分解','若 x 不等于一或二，分类中只剩不存在商这一项，这与假设中的商矛盾。',
        `hyp ${bad}; .&1 0; .&1 1; .&1 2; .&2 2; .&2 1; .&2 0; book770L33; mp 7 3
        <.ni 6; .|n 9 5; .|n 10 4; .m 8 11 ~(${bad}); m bookNatTwoContradiction`);
    sheet('任意 x 都不能作反例','撤去非平凡分解的假设。','>bookNatTwoContradiction; ::.ne,.t,<.mn 0; m book770L35');
    sheet('二满足素数定义','用数字工具取得 2∈N，再把没有非平凡因子的结论代回素数定义。',reuse(parts[37],{book770L37:'.2@N'}));
    sheet('提交二的素性','使用刚录制的 Prime(2)。','book770L38');
    return finish();
}


function dividesSix(parts) {
    const {sheet,finish}=notebook(774,parts,arithmetic);
    endpoint(sheet);
    zeroBound(sheet);
    sheet('零以内没有正数','把上一表中的 a 换成 c。由 c≤0 得到 c=0，与 c 非零矛盾。',
        'hyp c@N; hyp ~c=0; hyp c<=0; v>>bookNatLeZero a; <a4 3 c; mp 4 0; mp 5 2; .m 6 1 c/|6; m bookNatSix0');
    for(const k of [1,2,3]) {
        const q=6/k;
        sheet('加入因子 '+k,'若 c 已经不超过 '+(k-1)+'，沿用上一表。否则 c 就是 '+k+'，商为 '+q+'。',d=>{
            const c=d('hyp','c@N'), nz=d('hyp','~c=0'), bound=d('hyp','c<='+k);
            const n=d('.'+k+'@N'), six=d('.6@N'), nq=k===1?six:d('.'+q+'@N');
            const multiple=close(d,div(d,String(k),'6',n,six),
                d('mp',d('.Erp','z@N&('+k+'*z=6)','z',q),both(d,nq,d('.'+k+'*'+q))));
            const na=d(k===1?'apn1':'.'+(k-1)+'@N');
            const step=d('vv>>>>book775L33','a','c');
            let end=d('<a4',d('<a4',step,k-1),'c');
            end=d('mp',d('mp',end,na),c);
            end=d(contract(k),end,0);
            const eq=d('mp',d('.cs',end),bound);
            const change=d('<:a8,.cs',multiple,k,'c',1);
            d('.m2',d('>bookNatSix'+(k-1),c,nz),d('.t',eq,change));
            d('m','bookNatSix'+k);
        },[
            ['算出商 '+q,'用 '+k+'×'+q+'=6 给出整除见证。'],
            ['检查新端点','在 c≤'+k+' 中，若 c 不超过前一个上界就沿用已有结论，剩下的情形直接换入 '+k+'。']
        ]);
    }
    sheet('合并条件','把自然数、非零和上界条件合为一个前件，再改名为 z。',
        'v>>>bookNatSix3 c; v.&m2 0; v.&m2 1; .Vcn 2 z');
    return finish();
}

function signedProduct(parts) {
    const {sheet,finish}=notebook(763,parts,arithmetic);
    sheet('以自然数对计算负数乘正数','把 −13 和 +23 分别写成 (0,13) 与 (23,0) 的代表。展开整数乘法后，只有 13×23 非零。',
        `:apn1:.13@N,.Xi; :.23@N:apn1,.Xi; <<dZ* 0 1
        ::.Pr1,.=s,<<a8 2 0 13 0; ::.Pr1,.=s,<<a8 3 23 0 0; ::.Pr2,.=s,<<a8 4 0 13 0; ::.Pr2,.=s,<<a8 5 23 0 0
        ::dZ-13,.=s,<<a8 6 0; ::dZ+23,.=s,<<a8 7 0; :.0*23,<<a8 8 0; :.13*0,<<a8 9 0; :.0*0,<<a8 10 0
        :.13*23,<<a8 11 0; :.0+0,<<a8 12 0; :.0+299,<<a8 13 0; ::dZ-299,.=s,<<a8 14 0`);
    return finish();
}


// The step only has to treat the endpoint. A proper factor lies in the
// previous interval by the very same endpoint rule used in 775.
function primeFactors(sheet) {
    const eligible=n=>n+'@N&~('+n+'=0)&~('+n+'=1)';
    const factor=(p,n)=>eligible(p)+'&Prime('+p+')&'+p+'/|'+n;
    const exists=n=>'Ep:('+factor('p',n)+')';
    const upto=n=>'Vm:('+eligible('m')+'&m<='+n+'>'+exists('m')+')';
    const step='hyp a@N; hyp '+upto('a');
    const proper='c@N&~(c=1)&~(c=S(a))';
    const product='y@N&c*y=S(a)';
    const multiple='b@N&(~(b=0)&Vz:(z@N&~(z=0)&z<=a>z/|b))';

    sheet('对上界归纳找素因子','要给每个不超过上界且异于 0、1 的自然数找一个大于 1 的素因子。上界为零时，若 a≤0，就能取自然数 z 使 a+z=0。于是 a=0，和 a≠0 冲突。',
        `hyp ${eligible('a')}&a<=0; .&1 0; .&1 1; .&1 2; .&2 2; .&2 0
        bookNatLeZero 3 5; .m 6 4 ${exists('a')}; m bookNatFactorBase`);

    sheet('素数可以选自己','现在把上界从 a 提高到 S(a)。若新加入的 S(a) 本身是素数，就取它作素因子，商取 S(0)。引入素因子 p 时，整除式右边的 S(a) 仍是被除数。',
        `hyp ${eligible('S(a)')}; hyp Prime(S(a)); .&1 0; .&1 2; apn1; ${successor} 4
        <<d*2 3 4; <d*1 3; <<a8 7 6 0; <.0+ 3; .=t 8 9; .& 5 10
        .Erp z@N&(S(a)*z=S(a)) z S(0); mp 12 11; d/|; <a4 14 S(a); <a4 15 S(a)
        mp 16 3; mp 17 3; <<.<>2 18 13; .& 0 1; .& 20 19
        .Erp ${factor('p','S(a)')} p S(a); mp 22 21; m bookNatPrimeSelf`,[
            [0,'验证商为一','由乘法递推式得到 S(a)×S(0)=0+S(a)=S(a)。'],
            [11,'给出素因子','先用 S(0) 见证整除，再用 S(a) 见证素因子的存在。']
        ]);

    sheet('真因子不超过 a','由 c×y=S(a) 知乘积非零，故 c≤S(a)。若 c 超过 a，端点引理就给出 S(a)=c，与真因子条件冲突。',
        `hyp a@N; hyp c@N; hyp ~(c=S(a)); hyp ${product}
        .&1 3; .&2 3; :apn3,<a4 a; :.=s,<<a8 5 6 1; <<<bookNatPositiveProduct 1 4 7; <<a8 5 8 0
        >>book775L33 0 1; .cs 10; mp 11 9; c.=s 12; <<.a31 13 2; m bookNatFactorSmaller`);

    sheet('把素因子传给乘积','若 r 整除 c，那么 r 也整除 c×y。这正是构造公倍数时录下的规则。素性和非零、非一条件都不变。',
        `hyp c@N; hyp ${product}; hyp ${factor('r','c')}; .&1 2; .&1 3; .&1 4; .&1 5; .&2 2
        .&1 1; .&2 1; <<<<book775L12 6 0 8 7; <<a8 9 10 0; .& 3 11; <.Eirp 12 p r; m bookNatFactorLift`);
    sheet('把归纳假设用在真因子上','从 c×y=S(a) 排除 c=0。真因子 c 还满足 c≠1、c≤a，因而有素因子 r。上一表把这个 r 传给 S(a)。',
        `${step}; hyp ${proper}; hyp ${product}
        .&1 2; .&1 4; .&2 4; .&2 2; .&1 3; .&2 3
        :apn3,<a4 a; :.=s,<<a8 9 10 1; <.0* 8; :.=s,<<a8 12 11 -1
        a7 y; >>.=r* c 0 y y; .cs 15; mp 16 14; <<.a30 17 13
        bookNatFactorSmaller 0 5 7 3; .& 5 18; .& 20 6; .& 21 19; <a4 1 c; mp 23 22
        .Ecn 24 r; <a6 5 r; <a6 3 r; v>bookNatFactorLift 26 27; :.Emp,.Ee 28 25; m bookNatFactorStep`,[
            [0,'排除零因子','从 c×y≠0 和 0×y=0 得出 c≠0。'],
            [19,'只对较小的数使用归纳假设','用 c≤a 取得 c 的素因子。最后消去 r，只留下 S(a) 有素因子的结论。']
        ]);
    sheet('先消去商','真因子条件已经给出了商 y 的存在性。把它交给上一表，结论就不再含 y。',
        `${step}; hyp ${proper}&Ey:(${product}); .&1 2; .&2 2
        <a6 0 y; <a6 1 y; <a6 3 y; v>bookNatFactorStep 5 6 7; :.Emp,.Ee 8 4; m bookNatProperFactor`);
    sheet('处理新端点','若 S(a) 是素数，取它自己。否则由素数定义取得真因子 c，交给上一表。这里不能从游戏的 Prime 定义直接读出非零和非一，因此归纳命题一直保留这两个条件。',
        `${step}; hyp ${eligible('S(a)')}; .&1 2; .&1 3
        dPrime; <a4 5 S(a); <.<>2 6; .&m1 7; mp 8 4; <.a31 9; c.Ecn 10 c
        <a6 0 c; <a6 1 c; v>bookNatProperFactor 12 13; >:.Emp,.Ee 14; .t 11 15
        >bookNatPrimeSelf 2; .m2 17 16; m bookNatFactorEnd`,[
            [0,'展开素数定义','S(a) 已经是自然数。若不存在真因子，按定义它就会是素数。取逆否命题。'],
            [12,'合并两种情形','非素数分支取出真因子 c。素数分支用自身作为见证。']
        ]);
    sheet('把上界从 a 提高到 S(a)','若 c≤a，直接用归纳假设。否则由 c≤S(a) 得 S(a)=c，可以把端点的结论换到 c。这里是第二次用同一个端点引理。',
        `${step}; hyp ${eligible('c')}&c<=S(a)
        .&1 2; .&1 3; .&1 4; .&2 2; <a4 1 c; .&m1 7; mp 8 3
        >>book775L33 0 5; .cs 10; mp 11 6; >bookNatFactorEnd 0 1; <:a8,.cs 13 S(a) c 0
        .t 12 14; .cs 15; mp 16 3; .m2 9 17; m bookNatFactorRange`,[
            [0,'先处理旧范围','暂把 c≤a 留作前件，结论是 c 有素因子。'],
            [10,'再处理唯一的新数','由 c 不满足旧上界推出 S(a)=c。把端点规则中的 S(a) 全部换成 c。']
        ]);
    sheet('让 c 遍历新区间','上表对任意 c 都适用。将它全称化，再把变量改回归纳假设里的 m。',
        `${step}; <a6 0 c; <a6 1 c; v>bookNatFactorRange 2 3; .Vcn 4 m; m bookNatFactorAll`);
    sheet('录下素因子的存在性','将上界为零的情形与归纳步代入 apn5。给定异于 0、1 的自然数 m，把上界也取成 m，就能得到它有素因子。',
        `v>bookNatFactorBase a; .Vcn 0 m; apn5 ${upto('i')} i; mp 2 1
        v>>bookNatFactorAll a; .Vcn 4 x; mp 3 5; m bookNatPrimeFactor`);

    euclid(sheet,multiple,factor('p','b+1'));
}

function euclid(sheet,multiple,prime) {
    sheet('公倍数加一有素因子','给定自然数 a，取一个非零自然数 b，让每个不超过 a 的正自然数都整除 b。若 b+1 等于零或一，都能推出 b=0。',
        `hyp ${multiple}; .&1 0; .&2 0; .&1 2; .1@N; <<.+=0 1 4; c.&1 5; <<.a30 6 3
        apn1; <<<.+e 1 8 4; :.0+1,<<a8 9 0; <<.a30 10 3
        <<.+@N 1 4; <book739Le 12; .& 12 7; .& 14 11; .& 15 13
        bookNatPrimeFactor; <a4 17 b+1; mp 18 12; <a4 19 b+1; mp 20 16; m bookNatNextPrimeFactor`,[
            [0,'排除零和一','若 b+1=0，两项都得是零。若 b+1=1，把右边的 1 写成 0+1，消去两边的 1 又得到 b=0。'],
            [12,'让 b+1 作自己的上界','由 b+1≤b+1 得到 b+1 有素因子。即使 b+1 是合数，这个素因子也能用来完成证明。']
        ]);
    sheet('新素因子超过原上界','设 p 是刚找到的素因子。若 p≤a，按公倍数的性质 p 整除 b。可是 p 已经整除 b+1，相邻两数的公因子定理排除了这种可能。',
        `hyp a@N; hyp ${multiple}; hyp ${prime}
        .&1 1; .&2 1; .&2 4; .&1 2; .&1 6; .&1 7; .&1 8; .&2 8; .&2 7; .&2 6; .&2 2
        <a4 5 p; .&m1 14; mp 15 8; bookInput779; <a4 17 p; <a4 18 b
        .& 9 3; .& 20 10; .& 21 11; mp 19 22; <<.a32 23 13; <<.a30 16 24
        <<book779L2 9 0; d| p<=a a<=p; <<.<>1 27 26; mp 28 25; d>= p a; <<.<>2 30 29
        .& 12 31; <.Eirp 32 y p; m bookNatLargePrime`,[
            [0,'分开两组条件','b 是非零公倍数，p 是 b+1 的非零且非一的素因子。'],
            [14,'排除 p≤a','若 p≤a 则 p 整除 b。用相邻两数的结论与 p 整除 b+1 推出 p 不整除 b。'],
            [26,'利用自然数可比性','只剩 a≤p。改写为 p≥a 后，用 p 作见证。']
        ]);
    sheet('消去素因子','对 b+1 的任一素因子都能推出存在满足要求的素数，因而可以消去这个 p。',
        `hyp a@N; hyp ${multiple}; bookNatNextPrimeFactor 1; <a6 0 p; <a6 1 p
        v>bookNatLargePrime 3 4; :.Emp,.Ee 5 2; m bookNatPrimeAbove`);
    sheet('消去公倍数','对每个自然数 a，公倍数定理都给出所需的 b。消去 b 后，结论只依赖上界 a。',
        'hyp a@N; book775L43; <a4 1 a; mp 2 0; .Ecn 3 b; <a6 0 b; v>bookNatPrimeAbove 5; :.Emp,.Ee 6 4; m bookNatPrimes');
    sheet('任给下界，都有不小于它的素数','对 a 全称化，再把 a 改成题面中的 x。','v>bookNatPrimes a; .Vcn 0 x');
}

function primeSeven(parts) {
    const {sheet,finish}=notebook(777,parts,arithmetic+' andor');
    sheet('把自然数分成四类','从 S(S(S(x)))=3+x 出发，依次补入 2、1 和 0。这样可以单独处理小因子，其余的因子都写成 3 加一个自然数。',d=>{
        const succ=(k,x)=>'S('.repeat(k)+x+')'.repeat(k);
        const cases=(k,x)=>{
            const t=succ(k,x);
            return t+'=0|('+t+'=1|('+t+'=2|(Eoffset:(offset@N&('+t+'=3+offset)))))';
        };
        const x=d('v.i','x','x@N');
        let sum=d('vc<.0+',x);
        for(let i=1;i<=3;i++) {
            const rise=d('vc:'+(i===1?'apn1':'.'+(i-1)+'@N')+',<<.S+',x);
            sum=d('vc'+contract(i),d('vc<<a8',sum,rise,0),1);
        }
        const introduce=d('vc.Erp','x','x@N','offset@N&(S(S(S(x)))=3+offset)','offset','x');
        let prev=d('vcmp',introduce,d('vc.&',x,d('vc.=s',sum)));
        for (let i=2;i>=0;i--) prev=d('vc.|2',prev,succ(3,'x')+'='+i);
        for(let i=2;i>=0;i--) {
            const t=succ(i,'0');
            let base=i ? d(':d'+i+',.=s') : d('a7','0');
            if(i===2) base=d(':d1,<<a8',base,1);
            const tail=['('+t+'=1|('+t+'=2|(Eoffset:(offset@N&('+t+'=3+offset)))))',
                '('+t+'=2|(Eoffset:(offset@N&('+t+'=3+offset))))','Eoffset:(offset@N&('+t+'=3+offset))'][i];
            base=d('.|1',base,tail);
            for(let j=i-1;j>=0;j--) base=d('.|2',base,t+'='+j);
            const step=d('vc<a1',prev,cases(i,'x'));
            prev=d('mp',d('mp',d('apn5',cases(i,'k'),'k'),base),step);
        }
        d('.Vcn',prev,'candidate');
        d('m','bookNaturalCases');
    },[
        [0,'三个后继以后的数','把 3+x 中的三个后继逐次提出，取 x 作偏移量。'],
        [18,'补入二和一','从 S(S(0))=2 起步，归纳得到所有至少为二的数的分类。再把 S(0)=1 加入。'],
        [34,'补入零','最后从 0=0 起步。每个后继的分类在前一次归纳中已经得到。']
    ]);
    sheet('二的倍数不可能等于一','先排除 2×x=1。以后每次把右边加二，都能沿用已经排除的情形。',
        `v.i x x@N; vc:.2@N,<<.*@N 0; vc:.2@N,<<d*2 0; .2*0
        vc:apn1,<<:d+2,.cs 1; vc:.1@N,<<:d+2,.cs 1; vc:apn3,<a4 x x@N 2*x+0
        vc:.=s,<<a8 4 6 0; vc::d1,.=s,<<a8 7 1; vc.=Se x x@N 2*x+1 0; vc<<.a30 9 8
        vc::d1,.=s,<<a8 10 -1; vc:.=s,<<a8 5 11 1; vc::d2,.=s,<<a8 12 1
        vc:.=s,<<a8 2 13 0; vc<a1 14 ~(2*x=1); :apn3,<a4 0; ::d1,.=s,<<a8 16 0
        >.=s 0 1; <<.a30 18 17; :.=s,<<a8 3 19 1; apn5 ~(2*k=1) k; mp 21 20; mp 22 15; m bookOneNotDouble`,[
            [0,'二乘后继至少是二','2×S(x)=2×x+2。把加二写成两次后继。若它等于一，消去一次后继，就会有 2×x+1=0。'],
            [16,'补上零倍','零倍等于零。把这个起点和刚才的后继步交给归纳公理，排除所有自然数倍。']
        ]);
    sheet('加二保留不能被二整除的性质','假设 k∈N，而且没有自然数 x 使 2×x=k。要对倍数的乘数 x 归纳，排除 2×x=k+2。',
        `hyp k@N; hyp Vx:(x@N>~(2*x=k)); v.i x x@N; vc:.2@N,<<.*@N 2; vc:.2@N,<<d*2 2
        vc.2@N x x@N; <a6 0 x; v<a1 6 x@N; vc<<<.+e 3 7 5; vc<<.a30 8 1; vc:.=s,<<a8 4 9 0; vc<a1 10 ~(2*x=k+2)
        :.1@N,<<:d+2,.cs 0; ::d2,.=s,<<a8 12 1; :apn3,<a4 k+1; :.=s,<<a8 13 14 1; >.=s 0 k+2
        <<.a30 16 15; .2*0; :.=s,<<a8 18 17 1; apn5 ~(2*i=k+2) i; mp 20 19; mp 21 11; m bookOddStep`,[
            [0,'后继倍数可以消去二','若 2×S(x)=k+2，就有 2×x+2=k+2。两边消去 2 会与 p1 冲突。因此后继步只用到 p1，连归纳假设都用不着。'],
            [12,'起点也不可能','k+2=S(k+1)，后继不等于零。因此零倍也不等于 k+2，归纳得到所求的全称式。']
        ]);
    sheet('让 k 可以取任意常量','结论中有 ∀x。若代入的项含自由的 x，就会被这个量词约束。用 #nf($k,x) 排除这种代入，常量 1、3、5 都满足条件。',
        'v>>bookOddStep k; <a4 0 #nf($k,x); m bookOddPlusTwo');
    sheet('从一逐次加二得到七','从二的倍数不等于一出发。每次用 bookOddPlusTwo 后，把 1+2、3+2、5+2 分别算成 3、5、7。',
        'bookOneNotDouble; :.1@N,<<bookOddPlusTwo 0; :.1+2,<<a8 1 0; :.3@N,<<bookOddPlusTwo 2; :.3+2,<<a8 3 0; :.5@N,<<bookOddPlusTwo 4; :.5+2,<<a8 5 0; .Vcn 6 t; m bookSevenOdd');
    sheet('两个因子都至少是三时，乘积不可能是七',
        '把 x、y 分别写成 3+a 和 3+b。乘积等于 9 加上一个自然数 r。若等于 7，就有 (2+r)+7=0+7，消去 7 后得到 2=0。',
        `hyp a@N&x=3+a; hyp b@N&y=3+b; .&1 0; .&1 1; .3@N; <<.+@N 4 2; <<.*@N 2 4; <<.*@N 5 3
        <<<.*+d 5 4 3; <<<.+*d 4 2 4; <<a8 9 8 1; .3*3; <<a8 11 10 1; .9@N; <<<.+a 13 6 7; .=t 12 14
        <<.+@N 6 7; .2@N; <<.+@N 17 16; .7+2; .=s 19; <<a8 20 15 1; .7@N; <<<.+a 22 17 16; .=t 21 23
        <<.+s 22 18; .=t 24 25; .&2 0; .&2 1; .=s 27; .=s 28; <<a8 29 26 1; <<a8 30 31 1
        .=s 32; .i x*y=7; <a1 33 x*y=7; c.=t 35 34; <.0+ 22; .=s 37; <a1 38 x*y=7; c.=t 36 39
        apn1; <<<.+e 18 41 22; .t 40 42; <<.+=0 17 16; .t 43 44; c.&1 45
        :apn3,<a4 1; ::d2,.=s,<<a8 47 0; <<.a30 46 48; m bookNineBound`,[
            [0,'展开 (3+a)(3+b)','先把第二个因子拆成 3 和 b，再展开 (3+a)×3。算出 3×3=9，剩下的两项 a×3 和 (3+a)×b 的和记作 r。'],
            [16,'把 9+r 写成 (2+r)+7','先证 r 和 2+r 都是自然数。把 9 换成 7+2，用结合律、交换律将 7 放到右边，再把两个因子换回 x 和 y。'],
            [33,'两边消去 7','若 x×y=7，就有 (2+r)+7=0+7。由加法消去律得 2+r=0，两个加数都是自然数，所以 2=0。这与 2=S(1) 矛盾。']
        ]);
    sheet('七的每个因子要么是一，要么至少是三',
        '给定 f×q=7。先排除 f=0，再用二的倍数不等于七排除 f=2。这个结论也可以用在交换后的乘积上。',
        `hyp f@N; hyp q@N; hyp f*q=7; bookNaturalCases; <a4 3 f; mp 4 0
        .i f=0; <a1 2 f=0; c<<a8 6 7 1; <.0* 1; <a1 9 f=0; c<<a8 10 8 1; c.=s 11
        :apn3,<a4 6; ::d7,.=s,<<a8 13 0; <<.a30 12 14
        .i f=2; <a1 2 f=2; c<<a8 16 17 1; bookSevenOdd; <a4 19 q; mp 20 1; <<.a30 18 21
        d| f=0 (f=1|(f=2|Eoffset:(offset@N&f=3+offset))); <<.<>1 23 5; mp 24 15
        d| f=2 Eoffset:(offset@N&f=3+offset); <.<>1 26; .cs 27; mp 28 22; .i f=1; c.|1 30 Eoffset:(offset@N&f=3+offset); c.|2 29 f=1; .|m 31 32; mp 33 25; m bookSevenSmall`,[
            [0,'排除零因子','分类引理给出四种可能。若 f=0，则 f×q=0，和已知的乘积比较得到 7=0。'],
            [16,'排除因子二','若 f=2，就有 2×q=7，与 bookSevenOdd 矛盾。按析取定义依次去掉 0 和 2，留下 f=1 或 f=3+offset。']
        ]);
    const large=t=>'Eoffset:(offset@N&'+t+'=3+offset)';
    sheet('交换两个因子，只做一次分类',
        '由 x×y=7 和 y×x=7，分别得到两个因子的范围。若二者都不为一，就与乘积至少为九矛盾。若 y=1，则 x=7。',
        `hyp x@N; hyp y@N; hyp x*y=7; vv>>>bookSevenSmall f q; <a4 3 x; <a4 4 y; mp 5 0; mp 6 1; mp 7 2
        <<.*s 0 1; <<a8 9 2 1; <a4 3 y; <a4 11 x; mp 12 1; mp 13 0; mp 14 10
        vv>>bookNineBound a b; v<a5 16; va6 a (a@N&x=3+a) b; v.t 18 17
        v.V>nf a b (b@N&y=3+b) ~(x*y=7); v<.<>1 20; v.t 19 21
        .V>nf a (a@N&x=3+a) (Eb:(b@N&y=3+b)>~(x*y=7)); <<.<>1 23 22; .ni x*y=7; mp 25 2
        c<.a30 24; <a1 26 Ea:(a@N&x=3+a); cmp 27 28; >.Ecn offset (offset@N&y=3+offset) b; <.a30 30; .t 29 31
        d| y=1 ${large('y')}; <<.<>1 33 15; <.a30 34; .t 32 35; .ne y=1; .t 36 37
        apn1; <<d*2 0 39; ::d1,.=s,<<a8 40 1; <d*1 0; <<a8 42 41 1; <.0+ 0; .=t 43 44
        <a1 2 y=1; .i y=1; c<<a8 47 46 1; <a1 45 y=1; c<<a8 49 48 1; .t 38 50
        >.Ecn offset (offset@N&x=3+offset) a; .t 52 51; .i x=1; c.|1 54 x=7; c.|2 53 x=1; .|m 55 56; mp 57 8; m bookSevenFactor`,[
            [0,'分类引理用两次','先取 f=x、q=y，再取 f=y、q=x。第二次的乘积等式由乘法交换律得到。'],
            [16,'排除两个大因子','bookNineBound 的前提给出了具体的 a 和 b。结论不含这两个变量，用 .V>nf 把两条前提都改成存在式。已知乘积是七，所以 x≥3 时，y 不能再写成 3+b。'],
            [30,'若 x 至少为三，y 只能是一','把 y 的偏移量从 offset 改名为 b。刚才已排除 y=3+b，从 y 的分类便得 y=1。'],
            [39,'乘一还原 x','由乘法递推式得 x×1=x×0+x=x。若 x 至少为三，代入 y=1 得 x=7。'],
            [52,'合并 x 的两种取值','将 x 的偏移量从 offset 改名为 a，接上刚证得的 x=7。另一支 x=1 可以直接保留。']
        ]);
    sheet('按素数定义验算七','若有非平凡因子 x，就存在自然数 y 使 x×y=7。由 bookSevenFactor，x 只能是一或七，与非平凡因子的两个限制矛盾。',
        `dPrime; <a4 0 7; v.i x x@N&~x=1&~x=7&Ey:(y@N&x*y=7); vc.&1 2; vc.&1 3; vc.&1 4
        vc.&2 4; vc.&2 3; vc.|n 6 7; vc.&2 2; vc<a6 5 y; vcv<a1 10 y@N&x*y=7
        vcv.i x x@N&~x=1&~x=7&Ey:(y@N&x*y=7) y y@N&x*y=7; vcvc.&1 12; vcvc.&2 12
        vcvcbookSevenFactor 11 13 14; vc.Emp 15 9; vc.Ee 16; vc.m 17 8 7=0
        .V>nf x (x@N&~x=1&~x=7&Ey:(y@N&x*y=7)) 7=0; <<.<>1 19 18
        :apn3,<a4 6; ::d7,.=s,<<a8 21 0; <<.a30 20 22; .7@N; .& 24 23; <<.<>2 1 25; m bookInput777`,[
            [0,'取出非平凡因子的条件','从反例中取出 x∈N、x≠1 和 x≠7。后两项说明 x=1 或 x=7 不成立。'],
            [10,'用乘积等式排除反例','任取一个合格的商 y。bookSevenFactor 给出 x=1 或 x=7，与前面的否定冲突。把矛盾写成 7=0，便可依次消去 y 和 x。最后合入 7∈N，用 dPrime 收尾。']
        ]);
    sheet('提交七的素性','调用刚才录下的 Prime(7)，把七的素性留给后面的证明。','bookInput777');
    return finish();
}

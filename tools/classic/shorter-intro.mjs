import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {RuleParser} from '../../guided/engine/fs/metarule.js';
import {context} from '../fixtures/fs-fixtures.mjs';

// Register sheets in notebook order. The dependency graph is made from the
// actual commands (also inside < and :), never from the numerical line order.
const parser = new ASTParser();
const rules = new RuleParser();
const recordings = new Map();
const answers = new Map();
const toolsByRule = {a3:'neg', 'd<>1':'iff', 'd<>2':'iff', 'd|':'andor', 'd&':'andor'};
function sheet(line, title, why, ...commands) {
    const dependencies = new Set(), tools = new Set();
    function visit([op, ...args]) {
        if (args.length) {
            if (op === '>') tools.add('mdt');
            else if (op === 'c') tools.add('mct');
            else throw Error('未开放的元规则 ' + op);
            args.forEach(visit);
        } else if (recordings.has(op)) dependencies.add(recordings.get(op));
        else if (toolsByRule[op]) tools.add(toolsByRule[op]);
        else if (op.startsWith('.')) tools.add('.prop');
        else if (!['mp', 'a1', 'a2'].includes(op)) throw Error('尚未录制 ' + op);
    }
    for (const command of commands) {
        const [op, name] = command.split(' ');
        if (op === 'd') visit(rules.parse(name));
        else if (op === 'hyp') tools.add('hyp');
        else if (op === 'm') tools.add('macro');
        else throw Error(command);
    }
    const entry = {line, title, why, commands, dependencies, tools};
    const name = commands.at(-1).match(/^m (\S+)$/)?.[1];
    if (name) {
        if (recordings.has(name)) throw Error('重复录制 ' + name);
        recordings.set(name, entry);
    }
    answers.set(line, entry);
}

// The first examples of a1, a2, a3 and the proof of A>A remain hand proofs.
// Include their recordings verbatim in standalone proofs that need them.
sheet(82, '录下恒等式', '把两次 a1 的第二个参数分别取成 $0>$0 和 $0。用 a2 消去中间的 $0>$0，留下 $0>$0。',
    'd a1 $0 $0>$0', 'd a1 $0 $0', 'd a2 $0 $0>$0 $0', 'd mp 2 0', 'd mp 3 1', 'm guide82');
sheet(86, '给 a2 第一个条件', '把假设交给 a2，余下的箭头说明还需要 $0>$1 才能推出 $0>$2。',
    'hyp $0>($1>$2)', 'd a2 $0 $1 $2', 'd mp 1 0', 'm guide86');
sheet(80, '在同一前件下使用分离规则', '两条假设都从 $0 出发。guide86 把第一条改写成以第二条为前件的蕴含，恰好可以用一次 mp。',
    'hyp $0>($1>$2)', 'hyp $0>$1', 'd guide86 0', 'd mp 2 1', 'm guide80');
sheet(111, '先给出 $0，再用 $0>$1', '令 H 为 $0>$1。把 H>H 送入 guide86，得到 (H>$0)>(H>$1)。给它添上前件 $0，再用 $0>(H>$0) 补齐条件。',
    'd guide82 $0>$1', 'd guide86 0', 'd a1 (($0>$1)>$0)>(($0>$1)>$1) $0',
    'd mp 2 1', 'd a1 $0 $0>$1', 'd guide80 3 4', 'm guide111');
sheet(84, '用 a3 去掉两端的否定', '把 ~$0>~$1 交给 a3。去掉两个否定后，箭头从 $1 指向 $0。',
    'hyp ~$0>~$1', 'd a3 $0 $1', 'd mp 1 0', 'm guide84');

sheet(210, '保留前件 A，逐次改写后件',
    '记 A 为 $0、B 为 $1。若已取得命题逻辑定理包，保留 p0 的假设，输入 d .ne $1、d .t 0 1、m guide210 即可。从本题取得条件演绎时，可用下面的基础证明。在 A 下先用 a1 添出 ¬¬¬¬B→¬¬B，两次用 a3 将它改写为 ¬¬B→B，最后用原假设给出 ¬¬B。',
    'hyp $0>~~$1', 'd a1 ~~$1 ~~~~$1', 'd a1 (~~$1>(~~~~$1>~~$1)) $0', 'd mp 2 1', 'd guide80 3 0',
    'd a3 ~~~$1 ~$1', 'd a1 ((~~~~$1>~~$1)>(~$1>~~~$1)) $0', 'd mp 6 5', 'd guide80 7 4',
    'd a3 $1 ~~$1', 'd a1 ((~$1>~~~$1)>(~~$1>$1)) $0', 'd mp 10 9', 'd guide80 11 8',
    'd guide80 12 0', 'm guide210');

const first219='($0>($1>$2))', second219='($0>($1>($2>$3)))';
sheet(219, '在四层共同前件下用分离规则',
    '记 H₁ 为 A→(B→C)，H₂ 为 A→(B→(C→D))。在共同前件 H₁ 下，用 a1、a2 的实例得到 H₂→H₂。另用 a1 得到 H₁→(H₂→H₁)。现在 H₁、H₂、A、B 是两行共同的四层前件，ccccmp 用余下的 C→D 和 C 得 D。',
    `d ca1 ${first219} ${second219} (${second219}>${second219})`,
    `d ca1 ${first219} ${second219} ${second219}`,
    `d ca2 ${first219} ${second219} (${second219}>${second219}) ${second219}`,
    'd cmp 2 0', 'd cmp 3 1', `d a1 ${first219} ${second219}`, 'd ccccmp 4 5');

// These exercises follow 208, which grants the propositional theorem pack.
sheet(253, "沿中间命题接起蕴含", ".t 先接收 $0>$1，再接收 $1>$2。录得从 $0 指向 $2 的规则，保留原来两条假设。",
    'hyp $0>$1', 'hyp $1>$2', 'd .t 0 1', 'm guide253');
sheet(252, "给三重否定添上前件", "把 .ni 的参数取成 ~a，得到 ~a>~~~a。用 a1 给整条蕴含添上前件 ~~a。",
    'd .ni ~a', 'd a1 ~a>~~~a ~~a', 'd mp 1 0');
sheet(255, "让双重否定多出现一次", ".ne a 给出 ~~a>a。用 a1 在整条蕴含之前添上 ~~a，得到题目所要的两层前件。",
    'd .ne a', 'd a1 ~~a>a ~~a', 'd mp 1 0');
sheet(257, "在恒等式之后写出消去律", "目标的后件是 ~~a>a，可直接用 .ne a。给它添上题面要求的前件 ~~a>~~a。",
    'd .ne a', 'd a1 ~~a>a ~~a>~~a', 'd mp 1 0');
sheet(226, "取双重否定消去的实例", "在 .ne 的命题槽填 a。最左边的 ~~ 由规则添上，结果是 ~~a>a。",
    'd .ne a');
sheet(229, "取双重否定引入的实例", "在 .ni 的命题槽填 a。这次原命题在箭头左边，两层否定出现在右边。",
    'd .ni a');
sheet(116, "否定蕴含时取后件的否定", ".m&2 给出 ~($0>$1)>~$1。将题设作为这条蕴含的前件，再把结论与原假设录在同一条规则里。",
    'hyp ~($0>$1)', 'd .m&2 $0 $1', 'd mp 1 0', 'm guide116');
sheet(120, "否定蕴含时取前件", ".m&1 给出 ~($0>$1)>$0。与题设作一次 mp，结论是前件 $0。",
    'hyp ~($0>$1)', 'd .m&1 $0 $1', 'd mp 1 0', 'm guide120');
sheet(117, "用前件和被否定的后件排除蕴含", ".>TF 依次接收 $0 和 ~$1。两条假设正好使 $0>$1 失败，录下 ~($0>$1)。",
    'hyp $0', 'hyp ~$1', 'd .>TF 0 1', 'm guide117');
sheet(267, "让爆炸规则推出否定目标", ".m 先接收 $0，再接收 ~$0。把任意结论的参数填成 ~$1，保留题面给出的两条假设。",
    'hyp $0', 'hyp ~$0', 'd .m 0 1 ~$1', 'm guide267');
sheet(269, "调换爆炸规则的输入行号", "题面先给 ~$0 再给 $0。.m 仍先取肯定行 p1，再取否定行 p0。录制时保留题面的假设顺序。",
    'hyp ~$0', 'hyp $0', 'd .m 1 0 ~$1', 'm guide269');

sheet(122, "用恒等式得到排中律", "把 d| 的右项取成 ~p，定义右边就是 ~p>~p。用 .<>2 取出返回析取的箭头，再交给它 .i 的结果。",
    'd d| p ~p', 'd .<>2 p|~p ~p>~p', 'd mp 1 0', 'd .i ~p', 'd mp 2 3');
sheet(125, "排除 p 和 ~p 同时成立", "用 d& 展开 p&~p，取得推出 ~(p>~~p) 的蕴含式。对它取逆否，再把 .ni 给出的 p>~~p 加上双重否定，便能排除原合取。",
    'd d& p ~p', 'd .<>1 p&~p ~(p>~~p)', 'd mp 1 0',
    'd .a30 p&~p ~(p>~~p)', 'd mp 3 2', 'd .ni p', 'd .ni p>~~p', 'd mp 6 5', 'd mp 4 7');
sheet(129, "把皮尔士律接到反证规则上", "记 H 为 (p>q)>p。先从 ~p 推出 p>q。交换 a2 的两个条件并代入这条蕴含后，只要有 ~p>H 就能推出 ~p>p。a1 从 H 给出 ~p>H，最后用 .mn 从 ~p>p 得 p。",
    'd a1 ~p ~q', 'd a3 q p', 'd .t 0 1', 'd a2 ~p p>q p', 'd .cs 3', 'd mp 4 2',
    'd a1 (p>q)>p ~p', 'd .t 6 5', 'd .mn p', 'd .t 7 8');

sheet(137, "把两条箭头合成互推", ".<> 先取正向的 $0>$1，再取反向的 $1>$0。录得的结论以 $0 为互推左端。",
    'hyp $0>$1', 'hyp $1>$0', 'd .<> 0 1', 'm guide137');
sheet(139, "取互推的恒等式", "把 a 填给 .<>i，互推两端都是 a。",
    'd .<>i a');
sheet(141, "从互推提取正向箭头", ".<>1 的后件是 $0>$1。把两端填进去，再用 p0 的互推消去前件。",
    'hyp $0<>$1', 'd .<>1 $0 $1', 'd mp 1 0', 'm guide141');
sheet(143, "从互推提取反向箭头", ".<>2 仍按 $0、$1 接收互推的两端，但它的后件从 $1 指向 $0。",
    'hyp $0<>$1', 'd .<>2 $0 $1', 'd mp 1 0', 'm guide143');
sheet(145, "交换互推的左右两端", ".<>s 接收一条 $0<>$1，给出 $1<>$0。录制时保留原互推作为唯一输入。",
    'hyp $0<>$1', 'd .<>s 0', 'm guide145');
sheet(147, "把互推交换写成一个互推式", "用演绎元定理把 .<>s 的输入移入公式。分别按 $0、$1 和 $1、$0 实例化，所得两条箭头由 .<> 合在一起。",
    'd >.<>s $0 $1', 'd >.<>s $1 $0', 'd .<> 0 1');
sheet(149, "经过共同的中间命题连接互推", ".<>t 的第一个输入以 $1 为右端，第二个输入以 $1 为左端。合成后留下 $0 和 $2。",
    'hyp $0<>$1', 'hyp $1<>$2', 'd .<>t 0 1', 'm guide149');
sheet(151, "取双重否定的互推式", ".n 的参数取 $0，左端是 $0，右端是 ~~$0。同一条公式给出双重否定的引入与消去。",
    'd .n $0');
sheet(153, "换掉蕴含的前件", "先用 .n 与题设接出 ~~$0<>$1，再给出后件的恒等互推 $2<>$2。.<>r> 同时接收前件和后件的互推。",
    'hyp $0<>$1', 'd .n $0', 'd .<>s 1', 'd .<>t 2 0', 'd .<>i $2', 'd .<>r> 3 4', 'm guide153');

sheet(157, "取析取定义的正向箭头", "d| 给出 $0|$1 与 ~$0>$1 的互推。用 .<>1 取从析取到蕴含的方向。",
    'd d| $0 $1', 'd .<>1 $0|$1 ~$0>$1', 'd mp 1 0');
sheet(159, "取析取定义的反向箭头", "d| 的右端是 ~$0>$1。用 .<>2 取得从这个箭头返回 $0|$1 的方向。",
    'd d| $0 $1', 'd .<>2 $0|$1 ~$0>$1', 'd mp 1 0');
sheet(161, "把已知命题放在析取左边", ".|1 从假设行读到 $0。另填 $1 作为右项，得到 $0|$1。",
    'hyp $0', 'd .|1 0 $1', 'm guide161');
sheet(163, "把已知命题放在析取右边", ".|2 从假设行读到 $1。另填 $0 作为左项，录得 $0|$1。",
    'hyp $1', 'd .|2 0 $0', 'm guide163');
sheet(165, "合并两个相同的析取项", ".|i 接收左右相同的析取。这里两项都是 $0，因此结果就是 $0。",
    'hyp $0|$0', 'd .|i 0', 'm guide165');
sheet(167, "交换析取的两个分支", ".|s 接收 $0|$1 并把 $1 换到左边。录制时保留原析取作为输入。",
    'hyp $0|$1', 'd .|s 0', 'm guide167');
sheet(169, "将析取的括号移到右边", ".|a 把 ($0|$1)|$2 中的 $1 与 $2 放进同一个内层析取，$0 仍在最左端。",
    'hyp ($0|$1)|$2', 'd .|a 0', 'm guide169');
sheet(171, "用两个否定排除析取", ".|n 按析取两项的顺序接收 ~$0、~$1。两支都不成立，所得结论否定整个 $0|$1。",
    'hyp ~$0', 'hyp ~$1', 'd .|n 0 1', 'm guide171');

sheet(177, "取合取定义的正向箭头", "d& 的定义右端否定了整个 $0>~$1。用 .<>1 取从合取指向这个否定式的箭头。",
    'd d& $0 $1', 'd .<>1 $0&$1 ~($0>~$1)', 'd mp 1 0');
sheet(179, "取合取定义的反向箭头", "用 .<>2 处理 d& 给出的互推。箭头从 ~($0>~$1) 出发，回到合取 $0&$1。",
    'd d& $0 $1', 'd .<>2 $0&$1 ~($0>~$1)', 'd mp 1 0');
sheet(181, "把两条假设合成合取", ".& 的两个输入分别成为左项 $0 和右项 $1。按题面顺序取两行再录制。",
    'hyp $0', 'hyp $1', 'd .& 0 1', 'm guide181');
sheet(183, "提取合取的左项", ".&1 接收完整的 $0&$1，输出左项 $0。",
    'hyp $0&$1', 'd .&1 0', 'm guide183');
sheet(185, "提取合取的右项", ".&2 接收完整的 $0&$1，输出右项 $1。",
    'hyp $0&$1', 'd .&2 0', 'm guide185');
sheet(187, "交换合取的两个分量", ".&s 给出从 $0&$1 到 $1&$0 的结论。录制时原合取仍是唯一假设。",
    'hyp $0&$1', 'd .&s 0', 'm guide187');
sheet(189, "将合取的括号移到右边", ".&a 将 ($0&$1)&$2 改写为 $0&($1&$2)。三个分量的顺序与原假设一致。",
    'hyp ($0&$1)&$2', 'd .&a 0', 'm guide189');
sheet(191, "用左项的否定排除合取", ".&n1 从假设读到 ~$0，还需填入右项 $1。它把否定加在整条合取上。",
    'hyp ~$0', 'd .&n1 0 $1', 'm guide191');
sheet(193, "用右项的否定排除合取", ".&n2 从假设读到 ~$1，还需填入左项 $0。结果同样是 ~($0&$1)。",
    'hyp ~$1', 'd .&n2 0 $0', 'm guide193');
sheet(173, "把德摩根律的两向合成互推", ".nn|& 从 ~$0|~$1 推出 ~($0&$1)，.n&| 给出回程。用演绎元定理把两条规则各写成蕴含，再用 .<> 合起来。",
    'd >.nn|& $0 $1', 'd >.n&| $0 $1', 'd .<> 0 1');

// Build only the prerequisite closure for this answer. Keeping the original
// registration order also gives continuousClassic byte-for-byte equal copies.
const original = new Set([82, 86, 84]);
export function shortenIntro(line, parts) {
    const final = answers.get(line);
    if (!final || original.has(line)) return parts;
    const needed = new Set();
    function include(entry) {
        if (needed.has(entry)) return;
        entry.dependencies.forEach(include);
        needed.add(entry);
    }
    include(final);
    const sheets = [...recordings.values()].filter(entry => entry !== final && needed.has(entry));
    sheets.push(final);
    const tools = new Set();
    const requires = new Set();
    for (const entry of sheets) {
        entry.tools.forEach(id => tools.add(id));
        if (entry.line === line) for (const dependency of entry.dependencies) {
            if (dependency.line !== line) requires.add(dependency.line);
        }
    }
    const gui = context({sourceLine:line}, [...tools], undefined, true);
    const fs = gui.formalSystem;
    const pages = sheets.map(({title, why, commands}) => {
        fs.propositions = [];
        const page = {title, why, commands:[...commands], results:[]};
        for (const command of commands) {
            const [op, name, ...args] = command.split(' ');
            try {
                if (op === 'm') {
                    if (!gui.unlockedMacro || fs.deductions[name]) throw Error('无法录制 ' + name);
                    fs.addMacro(name, '录制*');
                    gui.addToDeductions(name);
                    page.statement = parser.stringifyTight(fs.deductions[name].value);
                    page.results.push('录得 ' + page.statement);
                    continue;
                }
                if (op === 'hyp') {
                    if (!gui.unlockedHyp) throw Error('尚未开放假设');
                    fs.addHypothese(parser.parse(name));
                } else {
                    const rule = gui.getDeduction(name);
                    if (!rule) throw Error('不可用的规则 ' + name);
                    const n = rule.conditions.length;
                    if (args.length !== n + rule.replaceNames.length) throw Error('参数数目不符 ' + parser.stringifyTight(rule.value));
                    fs.deduct({deductionIdx:name, conditionIdxs:args.slice(0, n).map(Number),
                        replaceValues:args.slice(n).map(v => parser.parse(v))});
                }
                page.results.push(parser.stringifyTight(fs.propositions.at(-1).value));
            } catch (error) {
                throw Error([line, title, command, error].join(' / '));
            }
        }
        return page;
    });
    if (pages.at(-1).results.at(-1) !== parts.at(-1).results.at(-1)) {
        throw Error('验题结果不符 ' + line + ' ' + pages.at(-1).results.at(-1));
    }
    pages[0].tools = [...tools].sort().map(id => [id]);
    pages[0].requires = [...requires];
    return pages;
}

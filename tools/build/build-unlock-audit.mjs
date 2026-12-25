// Regenerate the reader-facing comparison with the bundled map.
import assert from 'node:assert/strict';
import {mapLine} from './map-lines.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {buildLibrary,chapters} from '../../guided/course/library.mjs';
import {sections as fsSections,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as ttSections,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {constructions,constructionKinds,namesAfterProof,sourceLines} from '../../guided/content/constructions.mjs';
import {tollAudit} from '../../guided/content/toll-audit.mjs';
import {proofSources} from '../../guided/course/proof-unlocks.mjs';
import {proofPaths as expandPaths} from '../../guided/course/conditions.mjs';
import {nativeTolls} from '../../guided/data/economy-map.mjs';
import {feeKind,hintStepsFor,rewardFor,shortcuts,tolls,workedHints} from '../../guided/course/economy.mjs';
import {mulZAssistance} from '../../guided/content/types/mulz-assistance.mjs';
import {mapData} from '../../original/deductrium-20261212/deductrium-main/js/hy/map.js';
import {allSources,checkBudgets,courseModel,routes,simulate,sourcesIncludingUpgrades} from '../course/route-budgets.mjs';

const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
const sections=[...fsSections,...ttSections];
const book=buildLibrary(catalog,sections,fsLesson,ttLesson);
const byLine=new Map([...book.byId.values()].map(q=>[q.sourceLine,q]));
const source=mapData.split('\n');
const mapLink=line=>String(line)+(mapLine(line)===line?'':'（地图第 '+mapLine(line)+' 行）');
const cell=value=>String(value).replaceAll('|','\\|').replaceAll('\n',' ');
const row=(...cells)=>'| '+cells.map(cell).join(' | ')+' |';
const money=n=>n>=1e9?n/1e9+' kg':n>=1e6?n/1e6+' g':n>=1000?n/1000+' mg':n+' µg';
const qlinks=lines=>lines.map(n=>{
  assert(byLine.has(n),'没有收录的练习 '+n);
  return byLine.get(n).title+' '+mapLink(n);
}).join('、');
const byPrice=new Map(nativeTolls.map(g=>[g.sourceLine,g]));
assert.deepEqual(tollAudit.map(g=>g.sourceLine).sort((a,b)=>a-b),nativeTolls.map(g=>g.sourceLine));
for(const entry of constructions){
  assert(entry.kind in constructionKinds,entry.kind);
  assert(entry.reason&&entry.symbol&&Array.isArray(entry.tools));
  assert(sourceLines(entry).includes(entry.line));
  for(const n of sourceLines(entry))assert(byLine.has(n),'未找到构造题 '+n);
  for(const id of entry.tools){
    const proof=proofSources.some(r=>r.tools.includes(id)&&sourceLines(entry).every(n=>r.lines.includes(n)));
    const purchase=shortcuts.some(g=>g.grants.includes(id)&&g.after?.includes(entry.line));
    assert(proof||purchase,'构造说明与取得条件不符 '+id+' '+entry.line);
  }
}
const fees=new Map(tolls.map(g=>[g.sourceLine,g]));
const shortcutFees=new Map(shortcuts.map(g=>[g.sourceLine,g]));
const tiers=mulZAssistance.levels;
const disposition={entry:'练习入口',tool:'工具与公理',hint:'选读提示',free:'随工具手册提供','lesson-hint':'随题付费讲解','merged-hint':'并入后续选读提示',proof:'由证明取得',merged:'通路合并或随教材提供',world:'仅涉及地图'};
const model=await courseModel();
checkBudgets(model);
const targets=allSources(model);
const foundations=simulate(model,targets),all=simulate(model,targets,{openAll:true});
const funded=simulate(model,targets,{openAll:true,practice:true});
const upgrades=simulate(model,sourcesIncludingUpgrades(model),{openAll:true});
// A sequence of independent choices is shorter in groups. A single long
// detour is shorter as two paths with their common exercises written once.
function showProof(route,link){
  const all=lines=>lines.map(link).join(' ＋ ');
  if(!route.requirements)return all(route.lines);
  const grouped=route.requirements.map(({lines})=>lines.length===1?link(lines[0]):'（'+lines.map(link).join(' 或 ')+'）').join(' ＋ ');
  const paths=expandPaths(route);
  const common=paths[0].filter(n=>paths.every(path=>path.includes(n)));
  const branches=paths.map(path=>all(path.filter(n=>!common.includes(n)))).filter(Boolean);
  const alternatives=branches.join(' 或 ');
  const factored=[all(common),common.length&&branches.length>1?'（'+alternatives+'）':alternatives].filter(Boolean).join(' ＋ ');
  return grouped.length<=factored.length?grouped:factored;
}
const proofPaths=(tool,link=String)=>[...new Set(proofSources.filter(route=>route.tools.includes(tool))
  .map(route=>showProof(route,link)))].join(' 或 ');
const proofsOf=gate=>[...new Set(gate.grants.map(tool=>proofPaths(tool,mapLink)).filter(Boolean))].join(' 或 ');
const conditions=gate=>{
  const options=[...(gate.after?.length?[gate.after.map(mapLink).join(' ＋ ')]:[]),
    ...(gate.afterAny||[]).map(mapLink),...(gate.instead?['持有 '+gate.instead]:[]),
    ...(gate.insteadToll?['已过收费门 '+mapLink(gate.insteadToll)]:[])];
  const prereqs=options.length?(gate.after?.length||gate.afterAny?.length?'通过 ':'')+options.join(' 或 '):'';
  const approach=gate.approaches?.map(path=>path.map(mapLink).join(' ＋ ')).join(' 或 ');
  const groups=(gate.requirements||[]).map(part=>part.lines.length===1?mapLink(part.lines[0]):'（'+part.lines.map(mapLink).join(' 或 ')+'）');
  return [prereqs,groups.length?'完成 '+groups.join(' ＋ '):'',approach?'通过以下一条完整路线（'+approach+'）':'',gate.requires?'持有 '+gate.requires:''].filter(Boolean).join('，并')||'随所在小节开放';
};
const result=route=>route.complete
  ?'完成后余额 **'+money(route.balance)+'**。'
  :'首次遇到资金缺口的位置是 '+mapLink(route.blockedAt)+'，当时还需 '+money(route.shortfall)+'。';
const samePlan=foundations.plan.length===all.plan.length&&foundations.planCost===all.planCost;
const reward=line=>rewardFor(byLine.get(line))?.amount??0;
const singleHints=tolls.filter(g=>g.hint),ordinaryFees=tolls.filter(g=>!g.hint);
const ordinary=model.questions.filter(q=>!q.challenge);
const freeLessons=ordinary.filter(q=>!q.hints.length);
const hintPrices=steps=>steps.length===1?money(steps[0].cost):
  steps.map(step=>money(step.cost)).join('、')+'（合计 '+money(steps.reduce((sum,step)=>sum+step.cost,0))+'）';
const primeHints=hintStepsFor(byLine.get(780));
const sourceNote='题号沿用教材编号。与 2026-12-12 生存地图行号不同时，括号里另列地图行号。';
const generated='根据[课程表生成脚本](../../tools/build/build-unlock-audit.mjs)及本轮路线条件更新。[更新方法](../engineering/项目结构与发布.md#更新课程对照表) · [返回首页](../../README.md)';
const report=[
  '# 推理素与收费','',
  '教材在练习入口、工具和提示旁分别标出金额。想知道完成一道题能用哪些新符号，请查[构造与记号](构造与记号.md)。'+sourceNote,'',
  '[新档预算](#从零余额推进需要做多少选题) · [讲解价格](#选读讲解的价格) · [入口费用](#哪些练习入口需要推理素) · [原收费格](#原版的全部-'+nativeTolls.length+'-个收费格)','',
  '## 从零余额推进，需要做多少选题','',
  '从生存新档开始，沿主线回溯开节题、题面所需工具和具名定义。攻略选用的额外引理和工具另计，见[章节入口与原图支路核查](章节入口与原图支路核查.md)。'+(samePlan?''
    :'开节与工具来源涉及 '+foundations.plan.length+' 题，所需费用 '+money(foundations.planCost)+'。'+result(foundations))+'让全书的主线练习可开始共涉及 '+all.plan.length+' 道前置题，预计收入 **'+money(all.planIncome)+'**，所需费用 **'+money(all.planCost)+'**。'+result(all),'',
  (funded.extra.length?'全书开节路线另做 '+funded.extra.length+' 题后抵达，支出 '+money(funded.spent)+'，余额 '+money(funded.balance)+'。':'')+'把可取得其他工具或选购资格的证明及其前置也算上，共 '+upgrades.plan.length+' 题，预计收入 '+money(upgrades.planIncome)+'。','',
  '连续攻略先证明 49 和 80，免去宏和否定的两道入口费。做完 264，前面的练习恰好凑齐 101 µg，足够在 116 之前购买命题逻辑定理包。如果每道题都先买当时付得起的讲解，走到这里还剩 24 µg，差 77 µg。可以先做类型层的 805，和 403 共享的 333 µg 奖金足以补上差额。','',
  '购买命题逻辑自动推理需要 130 µg。一支要完成 229、237、242、243 和 287 至 290，另一支可以从 120 直接做到 153，也可以从 137 起做完到 153 的九道互推题，或从 120 起做完 177 至 193 的九道合取题。两支先后不限。153 旁的 154 格提供 100 µg，193 提供 10 µg。旧档已付过 198 的费用，补齐逆否与分类讨论后即可领取，已有工具继续可用。','',
  '同一份共享奖金由最先完成的来源题领取一次。取得第一把钥匙要做 326 和 371。第二把从 418、678 中选一题。第三把从 682、684 中任选一题，另做 686，再从 687、689 中任选一题。三把钥匙齐全，发放互推替换、命题逻辑定理包和一次性 1 mg 奖金。单买其中一种工具不计作证明。下表按模拟中提交目标题时实际到账的金额列出目标奖励。','',
  row('新档目标','至目标的入口、工具和选购提示','遇到差额后补做题数','提交目标前的余额','目标本身的奖励'),row('---','---:','---:','---:','---:'),
  ...[...routes.map(([label,goals])=>[label,goals,false]),['素数无上界，读完强归纳讲解',[780],true],
    ['圆周的整数覆盖，选读沿路径传输的计算',[1271],true],['类型层整数乘法，读完三档提示',[1242],true]].map(([label,goals,hints])=>{
    const r=simulate(model,goals,{practice:true,hints});
    const step=r.ledger.find(e=>e.proof===goals[0]);
    assert(r.complete&&step);
    return row(label,money(r.spent),r.extra.length,money(step.balance-step.amount),money(step.amount));
  }),'',
  '表中每行独立从零起步。同一工具有多条取得路线时，模拟优先采用较早的主线证明。圆周覆盖路线包含 '+money(fees.get(1269).cost)+' 的练习入口，以及通过 1423 和 1471 后花 '+money(shortcutFees.get(1472).cost)+' 购买的普通递归器。1425 可免费取得递归器，1152 可免入口费，两题都可回访。模拟先做可进入的前置题，遇到差额再按已开放普通题的净收入挑选补做题。运行 `node tools/course/route-budgets.mjs` 可查看题号、支出和余额。','',
  '像集记号可由 555 取得，也可在取得有序对记号后用 '+money(fees.get(535).cost)+' 购买。整数集是自然数对在商映射下的像。从任意 X∈ℤ 取出代表元、再证明两个整数的和仍在这个像里，都会用到像集的成员刻画。比较给定的两对代表元可以更早开始。','',
  '按标价逐项相加，常规入口和工具共 '+money(ordinaryFees.reduce((s,g)=>s+g.cost,0))+'，其中包括可以自由选购的定理包、自动计算和显示工具。入口须满足前置条件，付费后一次开通。提示是选购项目，只在购买时扣款，练习的通过条件由题面和工作台决定。对应原收费格的 '+singleHints.length+' 个选读讲解共 '+money(singleHints.reduce((s,g)=>s+g.cost,0))+'，整数乘法的三档提示另计 1 mg。已购提示可以反复读，旧档认领相应的收据。导回原版时保留实际支出。','',
  '另有可选的工具购买路线。满足各自前置条件后，可以付费取得工具，练习的通过记录与奖金仍由验证证明取得。同格已买提示时抵扣已付金额，整数乘法按已购档累加。已持有工具时无须再次购买。购买分离公理或无序对记号后，也能进入原来由 443 或 505 打开的后续小节。707 仍须自己证明。','',
  '第一章可以在 272 花 101 µg 购买命题逻辑定理包。第三章的 494 证明空集唯一存在，随后支付 495 的 501 µg 才可使用空集常量。已付 200 µg 提示费时，只补交 301 µg。1732 给筛选引理，筛选集记号要完成五道归纳题或在取得有序对后花 20 mg 购买。','',
  '第五章的 2790 和 2791 给有理数加减法，2794 给次序，2796 给乘法。2810 可打开分割与极限两节。要取得实数记号，从 2802 和 2804 中选一题，再做 2803、2806 至 2810、2812 至 2814，也可以走 2811 的付费路线。实数次序仍要通过 2834。[数系证明与分表](数系证明与分表.md)',''
];
const symbols=[
  '# 构造与记号','',
  '在教材顶部检索框选择「解锁方式 → 构造与记号」可按章查找。入口、工具和提示的价格另见[推理素与收费](推理素与收费.md)。'+sourceNote,'',
  '## 辅助记号怎样写进教材',
  '',
  '先用一个具体问题交代为什么需要这个记号，再在正文中给出含义和例式。讲解中第一次写出简记时，就近给出对应的工作台写法。例如在红蓝树的差局中，让红方先走，蓝方仍能保证赢，就说左边对蓝方至少一样有利。书中写作 `x ≥ y`，类型工作区写作 `hold x y`。后文可以直接用简记。若一条支线允许独立进入，开头用本节的例子重新交代所需的记号。',
  '',
  '说明一种写法时要分清它的来源。',
  '',
  '| 来源 | 例子 | 读者怎样使用 |',
  '| --- | --- | --- |',
  '| 本段的数学简写 | 归纳中的 P(n)、楼梯计数中的 D(i,t) | 就地给出展开。D(i,t) 对应 `diagFrom f i t`，输入时不必另定义 D。 |',
  '| 已有的规则或定义 | `Prime(n)`、`isProp a`、`NW` | 说明何时可用。原版定义和常用数学定义有出入时，写清差别。 |',
  '| 读者在前题中定义的名字 | `Fin`、`Combin` | 引用原定义题，保留读者自己的实现。 |',
  '| 随题提供的定义 | `fib`、`diagSum`、`hold` | 正文讲数学含义和用法，递归对象写明起点和递推。完整定义收在类型工作区左侧，主动加入后才写进笔记。 |',
  '',
  '一段正文只讲读懂当前问题所需的记号。直接从搜索或攻略进入时，点题名可查本题用到的写法。列出若干相互依赖的条件时，可以用一张表或一条实例把它们连起来，例如双色链的九格比较表。',
  '',
  '## 哪些证明能解锁记号','',
  '下表列出证明路线。部分记号、规则和定理包也可以付费取得，详情见[原版收费格对照](推理素与收费.md#原版的全部-'+nativeTolls.length+'-个收费格)。付费后可用对应工具，练习的通过和奖励仍由验题结算。','',
  '证明条件只写教材题号。先看括号里的选择，「＋」连接的练习要全部通过，「或」两侧任选一条完整路线。关联题列出讲解所在位置，完整的证明条件以取得路线为准。','',
  row('记号、规则或定理包','授予工具的证明路线'),row('---','---'),
  ...[
    ['mct','条件演绎元定理'],['mdt','演绎元定理'],['mcvt','条件概括元定理'],['mvt','全称概括元定理'],
    ['aPair','配对公理'],['d{|@}','像集记号'],['.prop','命题逻辑定理包'],['.1st','一阶逻辑定理包'],['mifft','互推替换元定理'],
    ['d{..}','无序对'],['d{.}','单元素集'],['.filter','有界分离引理'],['d{@|}','筛选集记号'],['aChoice','选择公理'],
    ['ttW','良基树'],['ttList','列表'],['ttI','区间'],['ttTrunc','命题截断'],['ttLiftU','宇宙层级提升'],
    ['ttindS1','圆周归纳'],['ttcode_S1','圆周的整数覆盖'],['ttmulZ','类型层整数乘法'],
    ['ttindeq','相等类型的归纳原理'],['ttelimeq','等式消去策略'],['tteqv','等价记号'],
    ['ttfnext','函数外延公理'],['ttacticFnext','证明助手的函数外延策略'],['ttrecS1','普通圆周递归器'],
    ['dQop1','有理数加减'],['dQ<=','有理数次序'],['dQ*','有理数乘法'],['dR','戴德金分割与实数'],['dR<=','实数次序']
  ].map(([tool,label])=>row(label,proofPaths(tool))),'',
  '证明空集唯一存在后，还须在 495 支付 501 µg 才能使用空集常量，已付提示费可抵扣。命题逻辑定理包可在 272 单买，互推替换元定理可在 694 单买。两笔购买都不会发放 695 的合证奖金。','',
  '1136、1138 和 1139 共同解锁依赖圆周归纳。普通圆周递归器可通过 1425 免费取得，或通过 1423 和 1471 后购买。','',
  '通过 1654 可取得整数后继 `succZ` 和前驱 `predZ`。取得整数类型 `ttZ` 后也可先付 1649 买后继，再付 1653 买前驱。两条互逆律仍各有一道证明题。','',
  '集合论中要分清三件事。存在性给出一个对象，外延性常用来说明两个候选对象相等。在商集上定义运算，还要说明更换代表元不会改变结果。类型层用 Σ 表达存在时，要给出一个对象，再证明它满足列出的条件，函数满足题给规律通常还不能推出这个函数唯一。','',
  '下表逐项标出每道题究竟做了什么。有些题后的公理和运算是课程接下来引入的工具。标为「随后学习的工具」时，可以在说明中查到该题实际证明的结论。',''
];
const named=constructions.filter(namesAfterProof);
symbols.push('共有 '+named.length+' 组记号以存在、唯一性、编码或良定义证明为前提。部分记号另需付费，一组联合证明也可能含多道题。','');
for(const kind of ['unique','witness','well-defined']){
  symbols.push('- '+constructionKinds[kind]+'　'+named.filter(c=>c.kind===kind).map(c=>c.symbol+' '+mapLink(c.line)).join('、'));
}
symbols.push('');
for(const chapter of chapters){
  const chapterSections=sections.filter(s=>s.chapter===chapter.id);
  const items=chapterSections.flatMap(s=>constructions.filter(c=>byLine.get(c.line).section===s.id));
  if(!items.length)continue;
  symbols.push('## '+chapter.label+' · '+chapter.title,'',row('记号或对象','题目的作用','关联题','凭证明取得的条件','数学依据与用途'),row('---','---','---','---','---'));
  for(const c of items){
    const routes=[...new Set(c.tools.map(id=>proofPaths(id)||'另需付费'))];
    const condition=routes.length===1?routes[0]:c.tools.map(id=>id+' '+proofPaths(id)).join('，');
    symbols.push(row(c.symbol,constructionKinds[c.kind],sourceLines(c).map(mapLink).join('、'),condition||'—',c.reason));
  }
  symbols.push('');
}
report.push('## 选读讲解的价格','',
  '点开提示，先看本题的免费设问。生存模式的 '+ordinary.length+' 道普通题中，'+(ordinary.length-freeLessons.length)+' 道的具体做法按需购买，'+qlinks(freeLessons.map(q=>q.line))+' 的入门示范免费。'+(model.questions.length-ordinary.length)+' 道探索题可免费展开判断与理由。价格较低的讲解通常解决一次代入、一个分支或一次方向判断。较长的讲解参考实际展开的引理和所在章的原版收入。下表列出单独编写、单独定价的讲解。','',
  '有独立奖金时，先按本题奖金估价。一次代入、分步推导、关键构造和逐段详解通常分别取奖金的 50%、65%、80% 和 85%，再取整。没有独立奖金的题参考相近练习或同阶段的收费。原图单独出售同一提示时沿用原价。','',
  '每道提示都从零余额单独模拟，在目标题结算前付款。少数大奖题另按已能获得的收入定价。例如素数无上界的三档提示收费 '+hintPrices(primeHints)+'，先前公倍数题的 '+money(reward(775))+' 能付清。良序定理的讲解可用对角线题的奖金购买。第五章从 2819 起的多道高价讲解可用第三章 1719 的 '+money(reward(1719))+' 奖金购买。','',
  '同一节也会用不同的价格作参照。例如「给 4 的偶数证据」只要指出 evenss 两次分别接收哪个数字，收费 '+hintPrices(hintStepsFor(byLine.get(1059)))+'，比照的是 '+money(byPrice.get(1004).cost)+' 的原版单步提示。到「偶数与一半的等价」时，需要给出两个方向和往返证明，这份讲解收 '+hintPrices(hintStepsFor(byLine.get(1075)))+'，本题奖金为 '+money(reward(1075))+'。'+mapLink(1004)+'、'+mapLink(1059)+'、'+mapLink(1075),'',
  row('章节','题目','讲解','价格','原版定价参照'),row('---','---','---','---:','---'));
for(const section of sections){
  for(const q of book.bySection.get(section.id)){
    const hint=workedHints.find(h=>h.line===q.sourceLine)??(q.sourceLine>=2782?hintStepsFor(q)[0]:null);
    if(hint){
      const viaToll=hint.basis==='toll';
      const base=viaToll?byPrice.get(hint.reference).cost:reward(hint.reference);
      const label=viaToll?'原版收费':hint.reference===q.sourceLine?'本题奖金':'参照题奖金';
      report.push(row(section.title,qlinks([q.sourceLine]),hint.preview??hint.title,hintPrices(hintStepsFor(q)),
        label+' '+money(base)+' '+mapLink(hint.reference)+' × '+Math.round(100*hint.share)+'%（取整）'));
    }
  }
}
report.push('','## 哪些练习入口需要推理素','',
  '各入口一次开通。除此以外，有些题面会用到另外购买的工具。点题目中的「查看解锁条件」，或在页顶检索工具名称，选择「解锁方式」查阅证明条件和价格。','',
  row('课程入口','价格','开始练习','先决条件'),row('---','---:','---','---'));
for(const fee of tolls.filter(g=>g.lines.length)){
  const condition=fee.bypass===undefined
    ? conditions(fee)
    : '可直接付费。通过「'+byLine.get(fee.bypass).title+'」'+mapLink(fee.bypass)+'可免本入口费';
  const starts=fee.sourceLine===406?fee.lines:fee.lines.slice(0,1);
  report.push(row(fee.title,money(fee.cost),qlinks(starts),condition));
}
const counts=new Map();
const category=gate=>{
  const fee=fees.get(gate.sourceLine);
  return fee?(fee.hint?'hint':fee.lines.length?'entry':'tool'):gate.category;
};
for(const gate of tollAudit){
  const kind=category(gate);
  counts.set(kind,(counts.get(kind)||0)+1);
}
report.push('','## 原版的全部 '+nativeTolls.length+' 个收费格','',
  '按最终地图中实际生效的位置计数，同一处的原门名或坐标用于识别旧档。推理素不足 4 µg 时可进入的救济站只检查余额，不扣款，见 '+mapLink(97)+' 和 '+mapLink(103)+'。','',
  '按每个原格的常规处理计，'+Object.entries(disposition).filter(([key])=>counts.has(key))
    .map(([key,title])=>title+' '+counts.get(key)+' 处').join('，')+'。整数乘法三档提示计为一处。与这些处理并行的 '+shortcuts.length+' 条可选工具购买路线也列在对应原格的说明中。','',
  row('原门行','原门位置或用途','原价','导学版处理','关联练习'),row('---','---','---:','---','---'));
const updatedFees=new Set([198,216,424,427,468,535,1472,2797]);
for(const g of [...tollAudit].sort((a,b)=>a.sourceLine-b.sourceLine)){
  const original=byPrice.get(g.sourceLine),fee=fees.get(g.sourceLine);
  assert.match(source[mapLine(g.sourceLine)-1],/消耗推理素/);
  assert(g.category in disposition,g.category);
  let action=disposition[g.category]+'。';
  if(fee)action=feeKind(fee)+'「'+fee.title+'」，一次 '+money(fee.cost)+'。';
  else if(g.sourceLine===1241)action='整数乘法的选读提示，依次 '+tiers.map(t=>money(t.cost)).join('、')+'。';
  else if(g.category==='lesson-hint'){
    const [hint]=hintStepsFor(byLine.get(g.related[0]));
    action=disposition[g.category]+'，一次 '+money(hint.cost)+'。';
  }
  let reason=g.reason,related=g.related;
  if(updatedFees.has(g.sourceLine)){
    const purchase=fee??shortcutFees.get(g.sourceLine);
    const paths=proofsOf(purchase);
    action=feeKind(purchase)+'「'+purchase.title+'」，一次 '+money(purchase.cost)+'。';
    reason='购买条件为'+conditions(purchase)+'。'+(paths?'也可完成 '+paths+' 取得。':'');
    related=[...new Set([...(purchase.after||[]),...(purchase.afterAny||[]),...(purchase.approaches?.flat()||[]),...(purchase.requirements?.flatMap(p=>p.lines)||[]),...(purchase.near||[]),
      ...model.proofUnlocks.filter(route=>route.tools.some(tool=>purchase.grants.includes(tool))).flatMap(route=>route.lines)])];
  }
  const shortcut=shortcutFees.get(g.sourceLine);
  if(shortcut&&!updatedFees.has(g.sourceLine)){
    if(!fee&&g.category!=='lesson-hint'&&g.sourceLine!==1241)action='';
    action+='工具「'+shortcut.title+'」需 '+money(shortcut.cost)+'，'+conditions(shortcut)+'。';
  }
  report.push(row(mapLink(g.sourceLine),g.title,money(original.cost),action+reason,qlinks(related)||'—'));
}
for(const [name,lines] of [['构造与记号',symbols],['推理素与收费',report]]){
  if(process.argv.includes('--fees-only')&&name!=='推理素与收费')continue;
  const output=lines.join('\n').trimEnd()+'\n\n'+generated+'\n';
  const path=new URL('../../docs/course/'+name+'.md',import.meta.url);
  if(process.argv.includes('--check'))assert.equal((await readFile(path,'utf8')).replaceAll('\r\n','\n'),output,name+'需要重新生成');
  else await writeFile(path,output);
}
console.log(constructions.length+' 条数学说明，'+nativeTolls.length+' 个原版收费格。');

// Node 22+. Run from any directory:
// node tools/course/independent-map.mjs [--base] [--explain 695 --project 326,371,418,678,686,687,689] [--json]
// Writes only tmp/s9graph*. No browser, build, user profile or save required.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {tiles,at,byLine,original,overrides,game,accepts,must,support,witness,serialize,
    special,external,staticCount,project,named} from './independent-map-graph.mjs';
import {question,reward,fee,coins,payments,issues,courseRules,guided,hintReceipts} from './independent-map-course.mjs';
import {criticalMass} from '../../guided/course/achievements.mjs';
import {nativeAchievements} from '../../guided/data/economy-map.mjs';

const base=original==='deductrium-main';
const dir=new URL('../../tmp/',import.meta.url);
mkdirSync(dir,{recursive:true});
const stem='s9graph'+(base?'-base':'');
const save=(ext,s)=>writeFileSync(new URL(stem+ext,dir),s);
const arg=process.argv.indexOf('--explain'),focus=Number(process.argv[arg+1]);
const subjects=tiles.filter(t=>t.type===2||t.type===3).sort((a,b)=>a.line-b.line);
const meta=new Map(subjects.map(t=>[t,guided(t)]));
const keyFor=t=>t.kind?'Q'+question.get(t)?.sourceLine:t.type===3&&reward.get(t)?.name?'T'+reward.get(t).id:null;
const frozen=new Set([...question.keys(),...reward.keys()].map(keyFor).filter(Boolean));

// Independent check of every counterexample. Flood one tile at a time,
// resuming blocked entries only after all remotely located keys were collected.
function walk(set){
    const reached=new Map(),keys=new Set(),pending=new Set([at.get('')]),locked=new Set();
    for(const t of pending){
        pending.delete(t);
        if(reached.has(t))continue;
        if((t.kind||t.cost)&&!set.has(t.line))continue;
        if(t.type===4&&t.name?.startsWith('O')&&!set.has(-1))continue;
        if(special(t)&&(!external(t)||!set.has(t.line)))continue;
        if(t.keys&&!t.keys.every(k=>keys.has(k))){locked.add(t);continue;}
        reached.set(t,t.adj.find(n=>reached.has(n)));
        if(t.type===3&&t.name&&t.text){
            keys.add(t.name);
            for(const gate of locked)if(gate.keys.includes(t.name))pending.add(gate);
        }
        for(const n of t.adj)if(!reached.has(n))pending.add(n);
    }
    return reached;
}
const dependents=new Map(),initial=[];
for(const rule of courseRules){
    if(!rule.inputs.length)initial.push(rule);
    for(const k of rule.inputs){
        if(!dependents.has(k))dependents.set(k,[]);
        dependents.get(k).push(rule);
    }
}
function runRules(set,visited,local){
    const have=new Set(),done=new Set(),queue=new Set(initial),eligible=new Set();
    function grant(k){
        if(have.has(k))return;
        have.add(k);
        for(const r of dependents.get(k)||[])queue.add(r);
    }
    if(local)for(const t of visited.keys()){
        const k=keyFor(t);
        if(k)grant(k);
    }
    for(const r of queue){
        queue.delete(r);
        if(!r.inputs.every(k=>have.has(k)))continue;
        if(r.spend.every(n=>set.has(n)))eligible.add(r.id);
        if(done.has(r.id))continue;
        if(!r.spend.every(n=>local?visited.has(byLine.get(n)):set.has(n)))continue;
        done.add(r.id);
        if(!local||!frozen.has(r.id))grant(r.id);
    }
    return local?eligible:done;
}
let checks=0;
const verified=new Map();
function check(t,tokens,local,expected){
    if(!tokens)return;
    const k=+local+':'+tokens;
    if(!verified.has(k)){
        const input=new Set(tokens),walked=walk(input),result=runRules(input,walked,local);
        verified.set(k,subjects.map(n=>(walked.has(n)?1:0)+(meta.get(n).ids.some(id=>result.has(id))?2:0)));
    }
    assert.equal(verified.get(k)[subjects.indexOf(t)],expected,'counterexample mismatch '+t.line+' / '+tokens);
    checks++;
}
// Maximize the rejecting input. The remaining disabled gates are one minimal
// cut, so at least one member is needed even if every other gate is open.
function cut(f,example){
    if(!example||!f)return;
    const allowed=new Set(example),blocked=[];
    for(const n of support(f)){
        if(allowed.has(n))continue;
        allowed.add(n);
        if(accepts(f,k=>allowed.has(k))){allowed.delete(n);blocked.push(n);}
    }
    assert.ok(blocked.length&&!accepts(f,k=>!blocked.includes(k)));
    for(const n of blocked)assert.ok(accepts(f,k=>k===n||!blocked.includes(k)));
    return blocked;
}
function trace(t,example){
    if(!example)return;
    const reached=walk(new Set(example)),targets=new Set([t]),paths=[];
    for(const dest of targets){
        assert.ok(reached.has(dest));
        const path=[];
        for(let step=dest;step;step=reached.get(step)){
            path.unshift({n:step.line,hash:step.hash,name:step.name});
            for(const key of step.keys||[])targets.add(named(key));
        }
        paths.push(path);
    }
    return paths;
}
function diff(t,local){
    const g=meta.get(t),a=t.reach,b=local?g.local:g.full;
    if(a===b)return {relation:'同'};
    const more=witness(b,a),less=witness(a,b);
    check(t,more,local,2);check(t,less,local,1);
    return {relation:more&&less?'双向':more?'早':'晚',early:more,late:less,
        nativeCut:cut(a,more),guidedCut:cut(b,less)};
}
for(const tokens of [new Set(),new Set([-1,...subjects.map(t=>t.line)])]){
    const visited=walk(tokens),actual=runRules(tokens,visited,false);
    for(const t of subjects){
        assert.equal(visited.has(t),accepts(t.reach,n=>tokens.has(n)),'native '+t.line);
        assert.equal(meta.get(t).ids.some(k=>actual.has(k)),accepts(meta.get(t).full,n=>tokens.has(n)),'guided '+t.line);
    }
}

const type=t=>t.kind?'题':t.cost?'收费':t.amount?'奖金':t.type===2?'特殊门':'奖励';
const travel=/^(?:zh-en|cmpss|base-?\d+|stepw|highlightd|omega|w\^.|w4234|ww2|del-W|del-ttAleph|delAlw|mkdir|renameD|JJZ.*)$/;
function category(t,g,d){
    if(!t.reach||external(t)||/^(enable|disable)|-err-out$/.test(t.name||''))return '人工';
    if(t.type===2&&!t.kind&&!t.cost)return '特殊';
    if(travel.test(t.name)||support(t.reach).includes(-1)||[10,21,22,48,100,106,132,275,276].includes(t.line))return '设计/地图';
    if([1376,1380,1700].includes(t.line)&&!g.mapped)return '人工/未结算';
    if(t.name==='type')return '设计/并行';
    if(!g.mapped)return hintReceipts.has(t)?'设计/分级提示':'未映射';
    if(!g.full)return '确定/不可达';
    if(d.relation==='同')return '局部一致';
    if(t.amount)return d.early?'确定/奖励提前':'可能/漏入口';
    if(t.kind)return '可能/课程顺序';
    if(t.cost)return '可能/购入条件';
    if(d.early&&d.nativeCut)return '确定/跳过门组';
    return '可能/路径';
}
const rows=[];
for(const t of subjects){
    const g=meta.get(t),native=must(t.reach),book=must(g.full);
    const local=diff(t,true),full=diff(t,false);
    const prices=(payments.get(t)||[]).map(p=>({id:p.id,title:p.title,cost:p.cost,grants:p.grants,extra:p.extraTolls,hintFor:p.hintFor}));
    const row={
        n:t.line,source:t.physical,kind:type(t),name:t.name,hash:t.hash,text:t.text,
        adj:t.adj.map(a=>a.line),keys:t.keys,price:t.cost,amount:t.amount,prices,
        hint:hintReceipts.get(t),credit:coins.get(t)?.amount,
        roots:[t.reach,g.local,g.full],direct:g.rules,local,full,
        required:native,bookRequired:book,missing:native.filter(n=>!book.includes(n)),added:book.filter(n=>!native.includes(n)),
        category:category(t,g,local)
    };
    rows.push(row);
    if(arg>=0&&focus===t.line){
        const idx=process.argv.indexOf('--project');
        const keep=idx<0?undefined:process.argv[idx+1].split(',').map(Number);
        console.log(JSON.stringify({...row,projection:keep&&row.roots.map(f=>project(f,keep)),
            paths:trace(t,local.late??full.late??witness(t.reach))},null,2));
    }
}
const originalTable=Function('return '+game.match(/achievementsTable = (\{[^]*?\n    \});/)[1])();
const achievements=Object.entries(originalTable).map(([id,name])=>{
    const t=subjects.find(t=>(t.name??t.text)===id);
    const label=reward.get(t)?.id??question.get(t)?.id??id;
    return {id,name,line:t?.line,book:nativeAchievements[label],same:name===nativeAchievements[label]};
});
const closed=rows.filter(r=>r.kind==='题'&&!r.roots[2]).map(r=>r.n);
const tally=(list,by)=>Object.fromEntries([...new Set(list.map(by))].map(k=>[k,list.filter(r=>by(r)===k).length]));
const summary={original,tiles:staticCount,grown:tiles.length-staticCount,overrides:overrides.length,counts:tally(rows,r=>r.kind),
    kinds:tally([...question.keys()],t=>t.kind),coins:coins.size,fees:fee.size,priced:payments.size,
    achievements:achievements.length,achievementDifferences:achievements.filter(a=>!a.same),
    categories:tally(rows,r=>r.category),full:tally(rows,r=>r.full.relation),
    closed,checks,distinctInputs:verified.size,issues:tally(issues,r=>r[0])};
const label=n=>n===-1?'序数':(byLine.get(n)?.cost?'费':'')+n;
const fmt=a=>a?a.map(label).join(' '):'';
const compact=v=>String(v??'').replace(/\s+/g,' ').replaceAll('|','∣');
const title=r=>compact(r.name||r.text).slice(0,43);
const list=a=>a?.length?a.join('、'):'无';
const showRule=r=>r.direct.map(p=>p.map(s=>s.startsWith('F')?'付'+(s.startsWith('Fshortcut:')?s.slice(10):at.get(s.slice(1))?.line??s.slice(1)):s).join(' + ')||'初始').join(' 或 ');
const projections=[
    [274,[208,272,326,371,418,678,686,687,689]],
    [292,[198,229,237,242,243,287,288,289,290,153,193]],
    [407,[37,402,403,406]], [538,[536,618,1732]],
    [496,[494,495]], [622,[530,542,609,613,616,618]],
    [695,[326,371,418,678,686,687,689,694]], [708,[706,707]],
    [963,[929,934,941,956,959,961]], [1065,[1030,1034,1035,1064,1077,1673]],
    [1131,[1124,1125]], [1158,[934,941,1110,1112,1113,1124,1154]],
    [1175,[1163,1174,1176,1187,1290,1422,1184,1186]],
    [1277,[1152,1269,1271,1275,1278]], [1521,[1512,1520,1522,1523]],
    [1659,[1649,1653,1654,1658]], [1670,[1023,1668,1669]],
    [1733,[1732,1734]], [2795,[2790,2791,2792,2794,2802,2816,2830,2834,2838,2855]],
    [2815,[2802,2806,2808,2810,2811,2812,2813,2814,2816]]
].filter(([n])=>byLine.has(n)).map(([n,keep])=>{
    const r=rows.find(r=>r.n===n);
    const terms=f=>project(f,keep).map(p=>fmt(p)||'无需所列门').join(' 或 ')||'不可达';
    return '|'+[n,title(r),fmt(keep),terms(r.roots[0]),terms(r.roots[2])].join('|')+'|';
});
const md=[
    '# 两层地图对照',
    '', '原图取自 original/'+original+' 的 js/hy/maploader.js、tiling.js、hworld.js 和 game.js。坐标按加载完成后的哈希匹配。编号是教材的稳定标记，源码列为对应版本 src/hy/map.ts 的实际行。', '',
    '共 '+summary.tiles+' 格，'+question.size+' 题、'+fee.size+' 个收费格、'+rows.filter(r=>r.amount).length+' 个推理素格。'+(closed.length?'新档仍锁住 '+list(closed)+'。':'假定余额充足、所需证明均能通过，新档各题都能解锁。')+'两次逐格遍历校验全开和全闭情形，另复核 '+checks+' 个方向反例。', '',
    '局部比较把导学规则引用的已通过题、已持有工具和已过收费格换成原图取得它们的完整条件。待比较的题或收费格本身只假定有能力完成或付款。全程比较从新档算起，计入小节、工具、收费和替代路径。早表示有一组条件只在导学版满足，晚表示只在原图满足，双向表示各有反例。局部一致仍可能继承前序差异。', '',
    '确定指能从坐标和触发规则证明的差异。是否应保留课程改编另行决定。可能项中的反向绕行可能先要解出缺工具、不可证或使用受限公理的题。此处不据此认定能实际完成证明。', '',
    '## 数据与实际调用检查', '',
    ...Object.entries(summary.issues).map(([kind,count])=>'- '+kind+' '+count+' 项，见 '+list(issues.filter(r=>r[0]===kind).map(r=>r[1]+(kind.includes('异常')?'（'+r[2]+'）':'')))),
    '- 对照 '+achievements.length+' 个源码成就触发名，名称差异 '+summary.achievementDifferences.length+' 项。序数成就和累计金额阈值另算，原图临界质量为 50.1 kg，教材为 '+criticalMass/1e6+' g。','',
    '## 关键分岔与合证条件', '',
    '只观察第三列中的门，其他题与支付条件暂设为满足。同行空格连接的门要全部通过，写有“或”时任选一整条。完整条件保留在决策图中。', '',
    '|编号|目标|观察的门|原图|导学新档|','|---|---|---|---|---|',...projections,'',
    '## 局部触发确实绕过原图条件的工具和奖金', '',
    '末列列出一组拦路的门。即使其他门全部放行，这一组仍须至少通过一道。表内的触发可能还有其他前提，完整反例见 JSON。','',
    '|编号|源码|目标|导学版触发|原图至少要过其一|','|---|---|---|---|---|',
    ...rows.filter(r=>r.category.startsWith('确定')).map(r=>'|'+[r.n,r.source,title(r),compact(showRule(r)),fmt(r.local.nativeCut)].join('|')+'|'),
    '', '## 发奖时缺少的上游必经门','',
    '这些门在原图单独必经，导学版新档存在绕开的组合。列出全部时，各项可以来自不同路线。','',
    '|编号|奖励|导学版未强制的原图门|','|---|---|---|',
    ...rows.filter(r=>r.roots[2]&&r.missing.length&&(r.amount||r.kind==='奖励')&&!r.category.startsWith('设计')).map(r=>'|'+[r.n,title(r),fmt(r.missing)].join('|')+'|'),
    '', '## 奖金差异及未结算项','',
    '|编号|原图 µg|导学版触发|局部|原图可走而未触发的一组门|','|---|---|---|---|---|',
    ...rows.filter(r=>r.amount&&r.local.relation!=='同').map(r=>'|'+[r.n,Number(r.amount.toPrecision(13)),showRule(r)||'无',r.category,fmt(r.local.late)].join('|')+'|'),
    '', '## 收费与替代入口','',
    '一格同时有折价提示和工具时，列出两种价格，通行比较只看工具。分级提示只核对扣费和凭据。未映射的原图门须结合相邻奖励判断用途。','',
    '|编号|原价 µg|导学版实售 µg 与用途|局部|全程|提前例绕开的门组|','|---|---|---|---|---|---|',
    ...rows.filter(r=>r.price).map(r=>'|'+[r.n,r.price,[...r.prices.map(p=>p.cost+' '+p.title+(p.extra?'（合购）':'')),...(r.hint?[r.hint.paid+' 分级提示 Q'+r.hint.question]:[])].join(' / ')||'无',r.prices.length?r.local.relation:'未映射',r.prices.length?r.full.relation:'未映射',fmt(r.local.nativeCut)].join('|')+'|'),
    '', '## 其余工具和命名奖励','',
    '|编号|源码|目标|原图单独必经|导学版直接条件|局部|全程|','|---|---|---|---|---|---|---|',
    ...rows.filter(r=>r.kind==='奖励').map(r=>'|'+[r.n,r.source,title(r),fmt(r.required),compact(showRule(r))||r.category,r.local.relation,r.full.relation].join('|')+'|'),
    '', '## 特殊门','',
    '|编号|源码|门|远端奖励须集齐|','|---|---|---|---|',
    ...rows.filter(r=>r.kind==='特殊门'||r.keys).map(r=>'|'+[r.n,r.source,title(r),r.keys?.join(' + ')??(r.roots[0]?'动态判定':'无放行分支')].join('|')+'|'),
    '', '## 手动边界','',
    '原图按六边相邻关系计算。钥匙以实际奖励格为准，三锁合取和 mct2mdt 的 mct 另计。用原生成器补出固定目标附近的 '+summary.grown+' 个格子，序数通行合并为一个外部条件。序数进位、256 步、救济站往返、错误公理隔离、临时关闭外延公理与无限地图需手动核对。', '',
    '费表示可支付该门，金额按 µg。未模拟余额筹集、拆门前重复付费、旧档兼容或证明构造。导学版把通行、证明和领取拆开，原图上的随路拾取不等同于课后自动发奖。', '',
    '两层并行、移除地图探索、序数奖励改为教材题，以及折价提示按改编处理。另须手查 1375、1379 的截断消去目标是否可证，不能把门后的两笔 999 kg 计作日常筹款。数系的 763 和 2817 对应保留的旧哈希与补名。原图奖励文案与 game.js 的实际发放可能不同，特别是未命名的 Q2R、dR 和 dCauchy2R。', '',
    '全表见同名 TSV。JSON 保留每项的完整反例、坐标、课程规则与成就核对。Q 为通过题，T 为实际工具，H 为可替代工具，S 为小节，E 为可进门，F 为付款，C 为入账。每行条件内部合取，多行任选。用 --explain 编号 查看一项及逐格路径，--project 326,371,418,678,686,687,689 选取观察门，--json 在 JSON 内附完整决策图。'
];
save('.md',md.join('\n')+'\n');
save('.tsv','\ufeff'+[['编号','源码','对象','名称','分类','局部','全程','原图单独必经','导学少要求','导学多要求','局部提前例','局部漏发例','触发','全程提前例','全程漏发例','坐标'],
    ...rows.map(r=>[r.n,r.source,r.kind,title(r),r.category,r.local.relation,r.full.relation,fmt(r.required),fmt(r.missing),fmt(r.added),fmt(r.local.early),fmt(r.local.late),showRule(r),fmt(r.full.early),fmt(r.full.late),r.hash])].map(r=>r.map(compact).join('\t')).join('\n')+'\n');
const nodes=process.argv.includes('--json')?serialize(rows.flatMap(r=>r.roots)):undefined;
save('.json',JSON.stringify({summary,issues,achievements,overrides,rows,courseRules,
    encoding:'roots=[map,local,course]. 0=false, 1=true, nodes[id]=[label,falseChild,trueChild]. -1=ordinal',nodes})+'\n');
console.log(JSON.stringify(summary,null,2));
console.log('tmp/'+stem+'.{md,tsv,json}');

import {preferredSources} from '../../guided/course/conditions.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {buildLibrary,chapters} from '../../guided/course/library.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {groupSpecs} from '../../guided/content/curriculum.mjs';
import {hasProofTool,initialTools,proofUnlocks,requiredProofTools,visibleTools} from '../../guided/course/proof-unlocks.mjs';
import {compareFunding,directRewardsFor,gateReady,hintStepsFor,shortcuts,tolls,tollsFor} from '../../guided/course/economy.mjs';
import {revisits} from '../../guided/course/revisits.mjs';
import {nativeRewardGroups} from '../../guided/data/economy-map.mjs';

export async function courseModel(){
  const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url)));
  const book=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
  const available=[...new Set([...initialTools,...proofUnlocks.flatMap(p=>p.tools),...[...tolls,...shortcuts].flatMap(g=>g.grants)])];
  return {chapters,initialTools,proofUnlocks,tolls,shortcuts,rewardGroups:nativeRewardGroups,
    entranceAlternatives:Object.fromEntries(book.alternatives),
    tools:Object.fromEntries(available.map(key=>[key,available.filter(id=>hasProofTool(key,t=>t===id))])),
    sections:book.routeSections.map(s=>({id:s.id,title:s.title,chapter:s.chapter,
      prereqs:book.prerequisites.get(s.id).map(id=>book.byId.get(id).sourceLine),
      order:groupSpecs[s.id].flatMap(g=>g.lines)})),
    questions:[...book.byId.values()].map(q=>({line:q.sourceLine,title:q.title,section:q.section,challenge:q.challenge,
      revisitAfter:revisits.get(q.sourceLine)?.after,
      tools:requiredProofTools(q),inputs:(book.namedInputs.get(q.id)||[]).map(x=>x.sourceLine),
      rewards:directRewardsFor(q),fees:tollsFor(q).map(g=>g.sourceLine),
      hints:[...hintStepsFor(q),...tolls.filter(g=>g.hintFor?.includes(q.sourceLine))].map(h=>h.cost)}))};
}

export const routes=[
  ['录制推理宏',[45]],['一阶逻辑与换名',[403]],['构造无序对',[505]],
  ['整数加法的代表元无关性',[576]],['整数加法的封闭性',[578]],['从归纳到素数无上界',[780]],
  ['有理数的逆元',[2804]],['构造戴德金分割',[2814]],['常值柯西数列',[2852]],
  ['自然数上的依赖检验类型',[1044]],['用 W 类型构造两棵可区分的树',[1092]],
  ['构造类型层整数乘法',[1242]],['圆周的整数覆盖',[1271]],['有限和的一般加法公式',[1572]]
];

// These hints can be funded by the named proof before submitting the target.
const highCostHintSources=new Map([[780,775],[649,1719],[653,649],[657,653],...[2819,2821,2830,2832,2834,2836,2839,2841,2843,2844,2845,2846,2848,2855].map(line=>[line,1719])]);

const mainline=q=>!q.challenge&&q.revisitAfter===undefined;

function mainProofSources(model){
  const byLine=new Map(model.questions.map(q=>[q.line,q]));
  const order=new Map(model.sections.flatMap(section=>section.order).map((line,i)=>[line,i]));
  return preferredSources(model.proofUnlocks,order,line=>!byLine.has(line)||byLine.get(line).challenge,
    line=>byLine.get(line).revisitAfter!==undefined);
}

// Close only over the requested goals, their required tools, named definitions and section gates.
// Pick the direct source for a tool, so buying a more powerful optional shortcut is never assumed.
export function simulate(model,targets,{practice=false,hints=false,openAll=false}={}){
  const questions=new Map(model.questions.map(q=>[q.line,q]));
  const sections=new Map(model.sections.map(s=>[s.id,s]));
  const fees=new Map(model.tolls.map(g=>[g.sourceLine,g]));
  const shortcuts=model.shortcuts||[];
  const sources=mainProofSources(model);
  const plan=new Set(),shopping=new Set(),plannedTools=new Set(model.initialTools);
  function needTool(id){
    if(plannedTools.has(id))return;
    plannedTools.add(id);
    const source=sources.get(id);
    // The supplied induction proof already uses bounded separation.
    // Buying the symbol lets that proof run before the free award.
    if(source?.lines.every(line=>mainline(questions.get(line))&&!questions.get(line).tools.includes(id))){source.lines.forEach(needQuestion);return}
    const fee=[...model.tolls,...shortcuts].find(g=>g.grants.includes(id));
    if(fee){needFee(fee);return}
    if(source){source.lines.forEach(needQuestion);return}
    throw Error('找不到工具来源 '+id);
  }
  function needFee(g){
    if(shopping.has(g))return;
    shopping.add(g);
    if(g.after?.length)g.after.forEach(needQuestion);
    else if(g.afterAny?.length)needQuestion(g.afterAny[0]);
    else if(g.instead)needTool(g.instead);
    for(const part of g.requirements||[])needQuestion(part.lines.find(n=>plan.has(n))??part.lines[0]);
    if(g.approaches)(g.approaches.find(path=>path.every(n=>plan.has(n)))??g.approaches[0]).forEach(needQuestion);
    if(g.requires)needTool(g.requires);
  }
  function needQuestion(line){
    if(plan.has(line))return;
    const q=questions.get(line);assert(q&&!q.challenge,'无效的必做题 '+line);
    plan.add(line);
    sections.get(q.section).prereqs.forEach(needQuestion);
    q.inputs.forEach(needQuestion);
    q.fees.forEach(line=>needFee(fees.get(line)));
    q.tools.forEach(needTool);
  }
  targets.forEach(needQuestion);
  if(practice&&hints)for(const target of targets){
    const source=highCostHintSources.get(target);
    if(source!==undefined)needQuestion(source);
  }
  const ordinary=model.questions.filter(mainline);
  if(openAll)for(const q of ordinary){
    q.tools.forEach(needTool);
    q.fees.forEach(line=>needFee(fees.get(line)));
  }
  const targetSet=new Set(targets),done=new Set(),owned=new Set(model.initialTools),paid=new Set(),extra=[],ledger=[];
  const requiredChapters=new Set([...plan].map(line=>sections.get(questions.get(line).section).chapter));
  const readingOrder=model.sections.flatMap(s=>s.order).map(n=>questions.get(n));
  const positions=new Map(readingOrder.map((q,i)=>[q.line,i]));
  const start=q=>Math.max(positions.get(q.line),(positions.get(q.revisitAfter)??-1)+0.5);
  const order=readingOrder.sort((a,b)=>start(a)-start(b));
  const bridgeLines=new Set([...model.sections.flatMap(s=>s.prereqs),...order.flatMap(q=>q.inputs),
    ...model.proofUnlocks.flatMap(u=>u.lines),...[...model.tolls,...shortcuts].flatMap(g=>[...(g.after||[]),...(g.afterAny||[]),...(g.approaches?.flat()||[]),...(g.requirements?.flatMap(r=>r.lines)||[])])]);
  const accessible=id=>(model.tools[id]||[id]).some(t=>owned.has(t));
  const covers=(items,set)=>items.every(n=>set.has(n));
  const entered=gate=>paid.has(gate.id??gate.sourceLine)||done.has(gate.bypass)||
    (!gate.lines.length&&gate.grants.length>0&&gate.grants.every(accessible));
  const purchasable=gate=>!entered(gate)&&gateReady(gate,done,id=>accessible(id)||paid.has(id))&&(!gate.requires||accessible(gate.requires));
  function sectionOpen(section,passed,owns){
    return section.prereqs.every(line=>{
      const alternative=model.entranceAlternatives?.[line];
      return passed(line)||alternative?.lines?.some(passed)||Boolean(alternative?.tool&&owns(alternative.tool));
    });
  }
  function ready(q,withGate,withProof){
    const passed=line=>done.has(line)||line===withProof?.line;
    const owns=id=>accessible(id)||(model.tools[id]||[id]).some(t=>withGate?.grants.includes(t)||withProof?.tools.includes(t));
    return sectionOpen(sections.get(q.section),passed,owns)&&q.inputs.every(passed)&&q.fees.every(line=>{
      const gate=fees.get(line);
      return entered(gate)||line===withGate?.sourceLine||(gate.bypass!==undefined&&passed(gate.bypass));
    })&&q.tools.every(owns);
  }
  let balance=0,earned=0,spent=0;
  const claimed=new Set(),groupsByLine=new Map();
  for(const group of model.rewardGroups||[])for(const line of group.lines){
    if(!groupsByLine.has(line))groupsByLine.set(line,[]);
    groupsByLine.get(line).push(group);
  }
  function coinsFor(q,passed,receipts){
    const direct=q.rewards??(q.reward?[{id:q.line,amount:q.reward}]:[]);
    const groups=(groupsByLine.get(q.line)||[]).filter(g=>
      (g.requirements?.map(part=>part.lines)??g.lines.map(line=>[line])).every(lines=>lines.some(passed)));
    return [...direct,...groups].filter(coin=>!receipts.has(coin.id));
  }
  const sumCoins=coins=>coins.reduce((sum,coin)=>sum+coin.amount,0);
  const pendingCoins=(q,after,receipts=claimed)=>coinsFor(q,line=>done.has(line)||line===q.line||line===after,receipts);
  const rewardNow=q=>sumCoins(pendingCoins(q));
  function prove(q){
    const coins=pendingCoins(q),amount=sumCoins(coins);
    coins.forEach(coin=>claimed.add(coin.id));
    done.add(q.line);balance+=amount;earned+=amount;
    for(const p of model.proofUnlocks)if(p.lines.includes(q.line)&&covers(p.lines,done))p.tools.forEach(t=>owned.add(t));
    ledger.push({proof:q.line,amount,balance});
  }
  function charge(cost,fields){
    assert(balance>=cost);
    balance-=cost;spent+=cost;ledger.push({...fields,amount:-cost,balance});
  }
  const complete=()=>covers(targets,done)&&(!openAll||ordinary.every(q=>ready(q)));
  let shortfall=0,blockedAt=null,optionalIncome=0;
  const shortages=[];
  for(;;){
    // Delay the last target until its chosen hints have been bought; never finance a hint with its own reward.
    const open=order.filter(q=>plan.has(q.line)&&!done.has(q.line)&&ready(q));
    const free=open.find(q=>!hints||!targetSet.has(q.line)||!q.hints.length||paid.has('h'+q.line));
    if(free){prove(free);continue}
    if(complete())break;
    const gates=[...shopping]
      .filter(purchasable)
      .sort((a,b)=>a.cost-b.cost||a.sourceLine-b.sourceLine);
    // A target may already be readable while a funding proof still
    // needs a tool. Do not spend its budget on the target first.
    const gate=gates[0],hint=open.find(q=>targetSet.has(q.line)&&q.hints.length&&
      (!practice||!highCostHintSources.has(q.line)||done.has(highCostHintSources.get(q.line))));
    const cost=hint?hint.hints.reduce((s,n)=>s+n,0):gate?.cost;
    assert(cost,'路线存在未解释的依赖 '+[...plan].filter(n=>!done.has(n)).join('、'));
    if(balance>=cost){
      if(hint){paid.add('h'+hint.line);charge(cost,{hint:hint.line});continue}
      paid.add(gate.id??gate.sourceLine);gate.grants.forEach(t=>owned.add(t));charge(cost,{gate:gate.sourceLine});continue;
    }
    shortfall=cost-balance;blockedAt=hint?'h'+hint.line:gate.sourceLine;
    shortages.push({at:blockedAt,balance,shortfall});
    if(!practice)break;
    // Fund the route with ordinary exercises. A late jackpot would hide earlier shortages.
    const practicePool=order.filter(q=>mainline(q)&&!plan.has(q.line)&&!done.has(q.line)&&
      rewardNow(q)>0&&rewardNow(q)<100000&&!q.section.includes('experiment'));
    const related=hint?.section||questions.get((gate.lines[0]||gate.near?.[0]||gate.after?.[0]))?.section;
    const chapter=sections.get(related)?.chapter;
    const rank=(q,entrance)=>({q,entrance,amount:rewardNow(q)-(entrance?.cost||0),
      sameChapter:sections.get(q.section).chapter===chapter});
    const openExercises=practicePool.filter(q=>ready(q)).map(q=>rank(q));
    const nearby=openExercises.filter(({q})=>requiredChapters.has(sections.get(q.section).chapter));
    const compare=(a,b)=>compareFunding(a,b,shortfall);
    let choice=nearby.sort(compare)[0]??openExercises.sort(compare)[0];
    if(!choice||choice.amount<shortfall/4){
      const entrances=model.tolls.filter(g=>!g.hint&&g.cost<=balance&&purchasable(g));
      const behindEntrance=entrances.flatMap(g=>practicePool.filter(q=>!ready(q)&&ready(q,g)&&rewardNow(q)>g.cost)
        .map(q=>rank(q,g)));
      const candidates=[...openExercises,...behindEntrance];
      const useful=candidates.filter(c=>c.amount>=shortfall/4);
      // Try to cover the shortfall in a handful of exercises before settling for small payouts.
      // Use net proceeds so an entrance fee cannot make an exercise look more profitable.
      choice=useful.sort(compare)[0]??candidates.sort((a,b)=>b.amount-a.amount||compare(a,b))[0];
    }
    if(!choice||choice.amount<shortfall/4){
      const bridges=order.filter(q=>bridgeLines.has(q.line)&&!done.has(q.line)&&!plan.has(q.line)&&
        mainline(q)&&!q.section.includes('experiment')&&rewardNow(q)<100000&&ready(q));
      const bridgeChoices=bridges.flatMap(q=>{
        const tools=model.proofUnlocks.filter(u=>u.lines.includes(q.line)&&u.lines.every(n=>n===q.line||done.has(n)))
          .flatMap(u=>u.tools);
        const released=order.filter(candidate=>!candidate.challenge&&!candidate.section.includes('experiment')&&
          !plan.has(candidate.line)&&!done.has(candidate.line)&&candidate.line!==q.line&&!ready(candidate)&&
          ready(candidate,undefined,{line:q.line,tools}));
        const first=pendingCoins(q);
        const receipts=new Set([...claimed,...first.map(coin=>coin.id)]);
        return released.map(candidate=>{
          const reward=sumCoins(pendingCoins(candidate,q.line,receipts));
          return {q,amount:(sumCoins(first)+reward)/2,sameChapter:sections.get(candidate.section).chapter===chapter,reward};
        });
      }).filter(c=>c.reward>0&&c.reward<100000&&c.amount>(choice?.amount||0));
      const bridge=bridgeChoices.sort(compare)[0]?.q??((!choice||choice.amount<shortfall/8)?bridges[0]:undefined);
      if(bridge){
        extra.push(bridge.line);optionalIncome+=rewardNow(bridge);prove(bridge);
        continue;
      }
    }
    if(!choice)break;
    const {q:exercise,entrance}=choice;
    if(entrance){
      paid.add(entrance.id??entrance.sourceLine);entrance.grants.forEach(t=>owned.add(t));charge(entrance.cost,{gate:entrance.sourceLine});
    }
    extra.push(exercise.line);optionalIncome+=rewardNow(exercise);prove(exercise);
  }
  assert.equal(balance,earned-spent);
  const planReceipts=new Set();
  let planIncome=0;
  for(const line of plan){
    const coins=coinsFor(questions.get(line),n=>plan.has(n),planReceipts);
    planIncome+=sumCoins(coins);
    coins.forEach(coin=>planReceipts.add(coin.id));
  }
  const planCost=[...shopping].filter(g=>!plan.has(g.bypass)).reduce((sum,gate)=>sum+gate.cost,0)+(hints?targets.flatMap(n=>questions.get(n).hints).reduce((s,n)=>s+n,0):0);
  return {complete:complete(),plan:[...plan],done:[...done],extra,optionalIncome,earned,spent,balance,planIncome,planCost,
    shortfall:complete()?0:shortfall,blockedAt:complete()?null:blockedAt,shortages,ledger};
}

export function allSources(model){
  const ordinary=model.questions.filter(mainline),sources=mainProofSources(model);
  const entrances=new Set(ordinary.flatMap(q=>q.fees));
  const tools=new Set([
    ...ordinary.flatMap(q=>q.tools),
    ...model.tolls.filter(gate=>entrances.has(gate.sourceLine)&&gate.requires).map(gate=>gate.requires)
  ]);
  for(const tool of tools){
    if(sources.has(tool))continue;
    const requirement=model.tolls.find(gate=>gate.grants.includes(tool))?.requires;
    if(requirement)tools.add(requirement);
  }
  return [...new Set([...model.sections.flatMap(s=>s.prereqs),...ordinary.flatMap(q=>q.inputs),
    ...[...tools].flatMap(tool=>{
      const lines=sources.get(tool)?.lines??[];
      return lines.every(line=>ordinary.some(q=>q.line===line))?lines:[];
    })])];
}
export function sourcesIncludingUpgrades(model){
  const revisitLines=new Set(model.questions.filter(q=>q.revisitAfter!==undefined).map(q=>q.line));
  const toolSources=[...mainProofSources(model)].filter(([tool,route])=>
    visibleTools([tool]).length&&route.lines.every(line=>!revisitLines.has(line)))
    .flatMap(([,route])=>route.lines);
  const shopSources=model.tolls.filter(g=>!g.hint).flatMap(g=>[...g.after||[],...g.approaches?.[0]||[],...g.requirements?.map(r=>r.lines[0])||[]]);
  return [...new Set([...allSources(model),...toolSources,...shopSources])];
}
// Check both the dependency-only route and the route with ordinary exercises.
export function checkBudgets(model){
  const regularFunding=event=>event.amount<100000;
  const targets=allSources(model);
  for(const openAll of [false,true]){
    const strict=simulate(model,targets,{openAll});
    const optional=[657,780,1719,...model.questions.filter(q=>q.revisitAfter!==undefined).map(q=>q.line)];
    for(const line of optional)assert(!strict.plan.includes(line),'选做题变成必要条件 '+line);
    const funded=simulate(model,targets,{openAll,practice:true});
    assert(funded.complete,'普通练习未能补足路线差额');
    assert(funded.ledger.filter(e=>funded.extra.includes(e.proof)).every(regularFunding),'路线依赖未列明的大奖');
  }
  assert(simulate(model,[38,45]).complete,'新手录制第一个推理宏需要额外刷题');
  for(const [,goals] of routes){
    const funded=simulate(model,goals,{practice:true});
    assert(funded.complete,'已有选题仍无法到达 '+goals);
    assert(funded.ledger.filter(e=>funded.extra.includes(e.proof)).every(regularFunding),'入门路线依赖未列明的大奖 '+goals);
  }
  const basic=simulate(model,[1242],{practice:true}),helped=simulate(model,[1242],{practice:true,hints:true});
  assert(basic.complete&&helped.complete);
  assert.equal(helped.spent-basic.spent,1000,'整数乘法全套提示单独计费');
  const cover=simulate(model,[1271],{practice:true});
  assert(cover.plan.includes(1471)&&!cover.plan.includes(1425)&&!cover.plan.includes(1152),
    '圆周覆盖主线应经 1471 购买普通递归器');
  assert(cover.ledger.some(e=>e.gate===1472),'圆周覆盖主线应结算普通递归器');
  assert(cover.ledger.some(e=>e.gate===1269),'圆周覆盖主线应结算入口费');
  const cuts=simulate(model,[2852],{practice:true});
  assert([2791,2796,2810,2812,2813,2814].every(line=>cuts.done.includes(line))&&
    !cuts.ledger.some(e=>[2792,2797,2811].includes(e.gate)),'有理数至实数的主线应通过证明取得相应工具');
  for(const q of model.questions.filter(q=>!q.challenge&&q.hints.length)){
    const withHint=simulate(model,[q.line],{practice:true,hints:true});
    assert(withHint.complete,'在提交前无法为本题讲解攒够推理素 '+q.line);
    const paid=withHint.ledger.findIndex(e=>e.hint===q.line);
    assert(paid>=0&&paid<withHint.ledger.findIndex(e=>e.proof===q.line),'提示依赖本题奖金 '+q.line);
    const source=highCostHintSources.get(q.line);
    if(source!==undefined){
      const earlier=withHint.ledger.findIndex(e=>e.proof===source);
      assert(earlier>=0&&earlier<paid,'高价提示的指定练习必须在付款前完成 '+q.line);
    }
    assert(withHint.ledger.filter(e=>withHint.extra.includes(e.proof)).every(regularFunding),'购买提示依赖未列明的奖励 '+q.line);
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const m=process.argv[2]?JSON.parse(await readFile(process.argv[2])):await courseModel();
  if(!process.argv[2])checkBudgets(m);
  for(const [label,targets] of [...routes,['全书开节与记号来源',allSources(m)]]){
    for(const practice of [false,true]){
      const r=simulate(m,targets,{practice,openAll:label==='全书开节与记号来源'});
      console.log(label,practice?'可选做':'只做依赖',r.complete?'抵达':'受阻',r.done.length,r.extra.length,
        '收入',r.earned,'支出',r.spent,'余额',r.balance,'全程必做收入/开销',r.planIncome,r.planCost,'缺口',r.shortfall,'位置',r.blockedAt,'选题',r.extra.join(','));
    }
  }
}

import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GameSaveLoad} from '../../original/deductrium-20261212/deductrium-main/js/saveload.js';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {buildLibrary,newBook} from '../../guided/course/library.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {account,buyHintStep,hintStepsFor,workedHints,tolls,shortcuts,tollsFor,directRewardsFor,rewardFor,collectReward,buyToll,canEnter,recognizeLegacyAccess} from '../../guided/course/economy.mjs';
import {hasProofTool,initialTools,proofUnlocks,requiredProofTools,unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {nativeTolls,nativeRewards,nativeRewardGroups} from '../../guided/data/economy-map.mjs';
import {formalConstructions} from '../../guided/content/logic/formal-constructions.mjs';

const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
const rewards=JSON.parse(await readFile(new URL('../../guided/data/rewards.json',import.meta.url),'utf8'));
const index=rows=>new Map(rows.flatMap(r=>[[r.id,r],[r.hash,r]]));
const native=index(rewards),tasks=index(catalog);
const library=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const byLine=new Map(catalog.map(q=>[q.sourceLine,q]));
const ids=new Set();
for(const [line,coins] of nativeRewards)for(const coin of coins){
  assert(!ids.has(coin.id),'重复统计原图奖金 '+coin.id);ids.add(coin.id);
  assert(native.has(coin.id)&&Number.isFinite(coin.amount)&&coin.amount>0);
  assert.equal(coin.lines[0],line);
  assert.equal(new Set(coin.lines).size,coin.lines.length);
  for(const n of coin.lines)assert(byLine.has(n)&&directRewardsFor(byLine.get(n)).includes(coin));
}
for(const group of nativeRewardGroups){assert(!ids.has(group.id)&&native.has(group.id));ids.add(group.id);}
assert.equal(ids.size,267);
for(const [line,amount] of [[2782,999e9],[2800,142857],[2846,1414000],[2855,1e7]]){
  const question=byLine.get(line),wallet=[[],0,0,0];
  assert.equal(rewardFor(question).amount,amount);
  collectReward(wallet,question);
  collectReward(wallet,question);
  assert.equal(wallet[1],amount);
}
const mulZEntrance=nativeTolls.find(g=>g.sourceLine===1241);
assert.equal(new Set(workedHints.map(h=>h.line)).size,workedHints.length);
const stagedTotals=new Map([[576,4250],[646,25500],[780,120000],[1280,85],[1551,1850],[1582,16000]]);
const guidedCodec=new LegacyCodec('survival');
const originalCodec=Object.assign(Object.create(GameSaveLoad.prototype),{storageKey:'deductrium-save'});
for(const hint of workedHints){
  const q=byLine.get(hint.line),steps=hintStepsFor(q),staged=stagedTotals.has(hint.line);
  assert(q&&q.sourceLine!==1242&&hint.title&&Number.isSafeInteger(hint.cost)&&hint.cost>0);
  assert(hint.paragraphs.length>=2&&hint.paragraphs.every(p=>typeof p==='string'&&p.trim()));
  if(staged)assert(steps.length>1,'Expected multiple hint levels at '+hint.line);
  else assert.deepEqual(steps,[hint]);
  const total=steps.reduce((sum,step)=>sum+step.cost,0);
  assert.equal(total,stagedTotals.get(hint.line)??hint.cost);
  const g=[[],total,0,0,0,[],15];
  const initial=structuredClone(g),initialGates=tollsFor(q).map(gate=>canEnter(g,'survival',gate,tasks));
  const fullReceipt='[set]learning-hint:'+q.id+':1';
  if(staged){
    assert.throws(()=>buyHintStep(g,'survival',q,2),/先阅读/);
    assert.deepEqual(g,initial);
    const old=[[fullReceipt],0,total,0];
    assert.equal(account(old,native,tasks).hintLevels[q.id],steps.length);
    for(const [i] of steps.entries())assert(!buyHintStep(old,'survival',q,i+1));
    assert.deepEqual(old,[[fullReceipt],0,total,0]);
  }
  let spent=0;
  for(const [i,{cost}] of steps.entries()){
    const level=i+1;
    assert(Number.isSafeInteger(cost)&&cost>0);
    const short=structuredClone(g);
    short[1]=cost-1;
    const before=structuredClone(short);
    assert.throws(()=>buyHintStep(short,'survival',q,level),/不足/);
    assert.deepEqual(short,before);
    assert(!buyHintStep(short,'creative',q,level));
    assert.deepEqual(short,before);
    assert(buyHintStep(g,'survival',q,level));
    spent+=cost;
    const paid=structuredClone(g);
    assert(!buyHintStep(g,'survival',q,level));
    assert.deepEqual(g,paid);
    assert.deepEqual(g.slice(1,4),[total-spent,spent,0]);
    assert.deepEqual(account(g,native,tasks).hintLevels,{[q.id]:level});
    assert(!g[0].includes(q.id)&&!g[0].includes(q.hash)&&!g[0].includes(mulZEntrance.id));
    assert.deepEqual(tollsFor(q).map(gate=>canEnter(g,'survival',gate,tasks)),initialGates);
    if(staged){
      const receipt='[set]learning-part:'+q.id+':'+level;
      assert(g[0].includes(receipt));
      assert.equal(g[0].includes(fullReceipt),level===steps.length);
      if(level<steps.length){
        const game={rewards:[],fsGui:{},ttGui:{},finishAchievement(){},updateProgressParam(){}};
        const exported=guidedCodec.serializeStr(JSON.stringify(g));
        originalCodec.deserialize(game,originalCodec.deserializeStr(exported));
        const returned=originalCodec.serializeStr(originalCodec.serialize(game));
        const restored=JSON.parse(guidedCodec.deserializeStr(returned));
        assert(restored[0].includes(receipt)&&!restored[0].includes(fullReceipt));
        assert.equal(account(restored,native,tasks).hintLevels[q.id],level);
        assert.deepEqual(restored.slice(1,4),[total-spent,spent,0]);
        assert(!buyHintStep(restored,'survival',q,level));
        assert(buyHintStep(restored,'survival',q,level+1));
        const nextCost=steps[i+1].cost;
        assert.deepEqual(restored.slice(1,4),[total-spent-nextCost,spent+nextCost,0]);
      }
    }
  }
  const old=[[mulZEntrance.id],steps[0].cost,0,1];
  assert(buyHintStep(old,'survival',q,1));
  assert.deepEqual(old.slice(1),[0,steps[0].cost,1]);
}
const introLines=[37,811];
for(const line of introLines)assert.deepEqual(hintStepsFor(byLine.get(line)),[]);
const lessonCost=line=>hintStepsFor(byLine.get(line)).reduce((total,level)=>total+level.cost,0);
const basicTeaching=nativeTolls.find(gate=>gate.sourceLine===1004).cost;
assert(lessonCost(1058)<lessonCost(1059)&&lessonCost(1059)<basicTeaching,'一次构造和两次构造不应按章末等价证明收费');
assert(lessonCost(1075)>basicTeaching&&lessonCost(1075)<rewardFor(byLine.get(1075)).amount);
assert(lessonCost(657)>lessonCost(653)&&lessonCost(657)<rewardFor(byLine.get(653)).amount,'良序讲解应能用对角线题已发的奖金购买');
assert(lessonCost(780)<=rewardFor(byLine.get(775)).amount,'公倍数题的奖金应够买后续素数讲解');
assert(lessonCost(1356)>lessonCost(1359)&&lessonCost(1356)<rewardFor(byLine.get(1356)).amount/20,'部分引理按其覆盖程度定价');
for(const hint of workedHints){
  if(nativeRewards.has(hint.line))assert.equal(hint.reference,hint.line);
  assert.equal(lessonCost(hint.line),hint.cost);
}
const tollHintLines=new Set(tolls.flatMap(gate=>gate.hintFor||[]));
for(const q of catalog){
  const lesson=library.byId.get(q.id);
  if(!lesson||lesson.challenge||introLines.includes(q.sourceLine))continue;
  const steps=hintStepsFor(q);
  assert(steps.length||tollHintLines.has(q.sourceLine),'Missing paid lesson at '+q.sourceLine);
  if(!steps[0]?.local)continue;
  const price=steps[0].cost;
  assert(Number.isSafeInteger(price)&&price>0);
  const empty=[[],0,0,0];
  assert.throws(()=>buyHintStep(empty,'survival',q,1),/不足/);
  assert.deepEqual(empty,[[],0,0,0]);
  const funded=[[],price,0,0];
  assert(buyHintStep(funded,'survival',q,1));
  assert(!buyHintStep(funded,'survival',q,1));
  assert.deepEqual(funded.slice(1),[0,price,steps[0].nativeHint?1:0]);
}
for(const [line,gateLine] of [[609,634],[849,848],[1410,1406]]){
  const q=byLine.get(line),gate=nativeTolls.find(item=>item.sourceLine===gateLine);
  assert.equal(hintStepsFor(q)[0].cost,gate.cost);
  const fresh=[[],gate.cost,0,0];
  assert(buyHintStep(fresh,'survival',q,1));
  assert(fresh[0].includes(gate.id));
  for(const key of [gate.id,gate.hash]){
    const old=[[key],0,gate.cost,1];
    assert.equal(account(old,native,tasks).hintLevels[q.id],1);
    assert(!buyHintStep(old,'survival',q,1));
    assert.deepEqual(old.slice(1),[0,gate.cost,1]);
  }
}
const previousDiscount=tolls.find(gate=>gate.sourceLine===495);
const oldDiscount=[['[set]book-hint:495'],0,10,0];
assert(account(oldDiscount,native,tasks).paidTolls.includes(previousDiscount.id));
assert(!buyToll(oldDiscount,'survival',previousDiscount.id,native,tasks));
assert.deepEqual(oldDiscount,[['[set]book-hint:495'],0,10,0]);
// Save the native receipt through the original codec, read it in the guided
// course and verify that either proof route recognizes the payment.
function importNativeRewardSave(entries){
  const game={rewards:entries,deductriums:71,consumed:9,destructedGates:3,parcours:41,maxOrd:[1,2],ordBase:15};
  const saved=[entries,71,9,3,41,[1,2],15];
  const restored=JSON.parse(guidedCodec.deserializeStr(originalCodec.serializeStr(originalCodec.serialize(game))));
  assert.deepEqual(restored,saved);
  recognizeLegacyAccess(restored[0],tasks,native);
  return restored;
}
const additionCoin=nativeRewards.get(712).find(c=>c.sourceLine===714);
assert.deepEqual(additionCoin.lines,[712,713]);
for(const entry of [712,713]){
  const restored=importNativeRewardSave([byLine.get(entry).hash,additionCoin.id]);
  assert.deepEqual(account(restored,native,tasks).claimedRewards,[additionCoin.id]);
  for(const line of [712,713]){
    const q=byLine.get(line);
    assert(directRewardsFor(q).includes(additionCoin));
    assert.equal(rewardFor(q,restored[0]),null);
    collectReward(restored,q);
  }
  assert.deepEqual(restored.slice(1),[71,9,3,41,[1,2],15]);
}
assert.equal(rewardFor(byLine.get(653)).amount,12.3456789*1e6);
for(const line of [229,1042]){
  const q=byLine.get(line), {coins}=rewardFor(q), named=coins.find(c=>c.hash);
  assert(named?.hash);
  const old=[[named.hash],7,0,0];collectReward(old,q);
  assert.equal(old[1],7+coins.filter(c=>c!==named).reduce((sum,c)=>sum+c.amount,0));
  assert.equal(rewardFor(q,old[0]),null);
}
const hopf=byLine.get(1356), {coins:hopfCoins}=rewardFor(hopf);
assert.deepEqual(hopfCoins.map(c=>c.amount),[4e6,4e6]);
const overlap=hopfCoins.find(c=>c.lines.includes(1359));
assert.deepEqual(overlap.lines,[1356,1359]);
const nativeHopf=importNativeRewardSave([byLine.get(1359).hash,overlap.id]);
assert.equal(rewardFor(hopf,account(nativeHopf,native,tasks).claimedRewards).amount,4e6);
collectReward(nativeHopf,hopf);collectReward(nativeHopf,hopf);
assert.deepEqual(nativeHopf.slice(1),[4000071,9,3,41,[1,2],15]);
assert.deepEqual(new Set(account(nativeHopf,native,tasks).claimedRewards),new Set(hopfCoins.map(c=>c.id)));
assert.deepEqual(JSON.parse(originalCodec.deserializeStr(guidedCodec.serializeStr(JSON.stringify(nativeHopf)))),nativeHopf);
for(const coin of hopfCoins){
  const old=[[coin.id],71,0,0];assert.equal(rewardFor(hopf,old[0]).amount,4e6);
  collectReward(old,hopf);collectReward(old,hopf);assert.equal(old[1],4000071);
}
for(const group of nativeRewardGroups){
  for(const part of group.requirements)for(const last of part.tasks){
    const q=tasks.get(last.id),other=group.requirements.filter(p=>p!==part);
    const old=[[...other.map(p=>p.tasks[0].hash),...(rewardFor(q)?.coins.map(c=>c.id)??[])],3,0,0];
    collectReward(old,q);assert(!old[0].includes(group.id));
    old[0].push(last.hash);collectReward(old,q);collectReward(old,q);
    assert.equal(old[1],3+group.amount);
  }
  const q=byLine.get(group.lines.at(-1));
  const flags=group.legacyFlag?[group.legacyFlag]:group.requirements.map(part=>part.legacyFlag);
  for(const field of ['id','hash']){
    const old=importNativeRewardSave([...flags.map(flag=>flag[field]),...(rewardFor(q)?.coins.map(c=>c.id)??[])]);
    assert(!account(old,native,tasks).claimedRewards.includes(group.id));
    collectReward(old,q);collectReward(old,q);assert.equal(old[1],71+group.amount);
    assert(account(old,native,tasks).claimedRewards.includes(group.id));
    const claimed=importNativeRewardSave(old[0]);
    collectReward(claimed,q);assert.equal(claimed[1],71);
  }
}
const needs=line=>requiredProofTools(byLine.get(line));
for(const line of [208,210]){
  assert(!needs(line).includes('mct'));
  assert(unlocksAfter(byLine.get(line),new Set([line])).includes('mct'));
}
for(const second of [418,678])for(const third of [687,689]){
  const lines=[326,371,second,682,686,third];
  for(const last of lines){
    const earlier=new Set(lines.filter(n=>n!==last));
    for(const n of earlier)assert(!unlocksAfter(byLine.get(n),earlier).includes('mifft'));
    earlier.add(last);
    assert(unlocksAfter(byLine.get(last),earlier).includes('mifft'));
  }
}
for(const field of ['id','hash']){
  const imported=importNativeRewardSave(['I1','I2'].map(id=>native.get(id)[field]));
  const hasLegacy=flag=>imported[0].includes(flag.id)||imported[0].includes(flag.hash);
  assert(!unlocksAfter(byLine.get(687),new Set([687])).includes('mifft'));
  assert(unlocksAfter(byLine.get(687),new Set([684,686,687]),hasLegacy).includes('mifft'));
}
for(const [construction,later,name] of [
  [505,532,'d{..}'],[509,515,'d{.}'],[463,549,'dI'],[618,549,'d{@|}'],
  [549,519,'dsub'],[663,674,'dU'],[666,653,'dPow'],[1711,542,'dw'],[532,555,'d()'],
  [555,559,'dX'],[559,564,'d()pr'],[532,1719,'dEquiv'],[559,657,'dOrder'],[522,657,'aChoice'],[1425,1417,'ttrecS1'],
  [567,575,'dfZ'],[567,578,'dZ'],[575,763,'dZn'],[576,578,'dZ+'],[579,581,'dZ<='],
  [581,763,'dZ*'],[753,755,'ddiv'],
  [1662,1668,'ttmul'],[1672,1664,'ttpow'],[1682,1676,'tt!'],
  [1217,1242,'ttaddZ'],[1242,1244,'ttmulZ'],[1257,1260,'ttloop^'],[1271,1278,'ttcode_S1'],
  [1132,1154,'ttS1'],[1435,1436,'ttisSet']
]){
  assert(!needs(construction).includes(name),'construction requires its own reward: '+name);
  const source=proofUnlocks.find(r=>r.lines.includes(construction)&&r.tools.includes(name));
  assert(source&&unlocksAfter(byLine.get(construction),new Set(source.lines)).includes(name),'missing proof reward: '+name);
  assert(needs(later).includes(name),'missing prerequisite in exercise '+later+': '+name);
  assert(!tolls.some(t=>t.grants.includes(name)),'required entrance unexpectedly grants '+name);
}
for(const {line,lines=[line],tools} of formalConstructions){
  assert(lines.includes(line)&&lines.every(n=>byLine.has(n)));
  for(const tool of tools){
    assert(native.has(tool),'unknown construction reward '+tool);
    if(tool==='d{}'){assert(shortcuts.some(g=>g.grants.includes(tool)&&g.after.includes(494)));continue}
    const paths=proofUnlocks.filter(route=>route.tools.includes(tool));
    assert(paths.some(p=>lines.length===p.lines.length&&lines.every(n=>p.lines.includes(n))),'missing source '+tool+' at '+line);
    for(const path of paths)for(const last of path.lines){
      const q=byLine.get(last);
      assert(unlocksAfter(q,new Set(path.lines)).includes(tool));
      for(const required of path.lines)assert(!unlocksAfter(q,new Set(path.lines.filter(n=>n!==required))).includes(tool));
    }
  }
}
for(const [line,id] of [[663,'aUnion'],[666,'aPow'],[1711,'aInf'],[616,'aReg'],[657,'aChoice'],[646,'dSd0']]){
  assert(needs(line).includes(id),'missing underlying axiom or interpretation: '+line+' '+id);
}
assert(!unlocksAfter(byLine.get(460),new Set([460])).includes('d{}'));
assert(!unlocksAfter(byLine.get(461),new Set([461])).includes('dI'));
assert(!unlocksAfter(byLine.get(504),new Set([504])).includes('d{..}'));
assert(needs(576).includes('add-mul'),'pair representatives use natural addition');
assert(!needs(578).includes('add-mul'),'integer addition has its own notation');
assert(!needs(763).includes('add-mul'),'integer multiplication has its own notation');
assert(needs(1569).includes('ttSum'),'Fin must compute to a coproduct');
for(const line of [470,472,479,497])assert(!needs(line).includes('aExt'),'pure quantifier proof requires set theory: '+line);
for(const tool of ['dPow','dU','aSep'])assert(needs(555).includes(tool),'cartesian product construction needs '+tool);
for(const tool of ['ttua','ttrecS1','pred_succZ','succ_predZ'])assert(needs(1271).includes(tool),'circle cover needs '+tool);
assert.deepEqual(requiredProofTools({kind:'t',sourceLine:0,target:'Pmul:U,mul'}),['type']);
assert.deepEqual(new Set(requiredProofTools({kind:'t',sourceLine:0,target:'natXnat'})),new Set(['type','ttNat','ttProd']));
for(const [earlier,later] of [['ttsimplEq','ttap'],['mct','mcpt'],['midt','mcpt'],['mcvt','mvt'],['mcvt','met'],['mvt','met']]){
  assert(hasProofTool(earlier,id=>id===later),'legacy reward '+later+' supplies '+earlier);
  assert(!hasProofTool(later,id=>id===earlier),'earlier reward incorrectly supplies '+later);
}
for(const gate of tolls){
  const reference=nativeTolls.find(g=>g.id===gate.id);
  assert.equal(gate.nativeCost,reference.cost);assert.equal(gate.hash,reference.hash);
  assert.equal(gate.cost,gate.hintCost??reference.cost);
  for(const line of [...gate.lines,...gate.after||[],...gate.afterAny||[],...gate.approaches?.flat()||[]]){
    assert(byLine.has(line),gate.title+' 引用了未知题目 '+line);
  }
  for(const tool of gate.grants)assert(native.has(tool),'unknown native unlock '+tool);
  const prerequisites=[...gate.after||[],...(gate.after?[]:gate.afterAny?.slice(0,1)||[]),...gate.approaches?.[0]||[],...(gate.requirements??[]).map(r=>r.lines[0])].map(n=>byLine.get(n).hash);
  if(gate.requires)prerequisites.push(native.get(gate.requires).hash);
  if(gate.requiresToll)prerequisites.push(tolls.find(t=>t.sourceLine===gate.requiresToll).hash);
  const g=[prerequisites,gate.cost,0,0];
  assert.equal(buyToll(g,'survival',gate.id,native,tasks),true,gate.title);
  const nativePassages=Number(gate.cost===reference.cost);
  assert.equal(g[1],0);assert.equal(g[2],gate.cost);assert.equal(g[3],nativePassages);
  assert.equal(buyToll(g,'survival',gate.id,native,tasks),false,gate.title);
  assert.equal(g[2],gate.cost);assert.equal(g[3],nativePassages);
}
// Buy only the entrances needed to reach the remaining ordinary exercises.
// At each pass, collect all currently reachable proof rewards and try the next
// purchase. Any prerequisite cycle leaves named exercises in the report.
const book=newBook(),global=[[...initialTools],0,0,0],passedLines=new Set();
const questions=[...library.byId.values()].filter(q=>!q.challenge);
const done=new Set();
const coursePurchases=[...tolls,...shortcuts.filter(gate=>gate.guidePurchase)];
while(true){
  const before=done.size,balance=global[1];
  for(const q of questions){
    if(done.has(q.id)||!library.isOpen(library.sectionMap.get(q.section),book,global[0]))continue;
    const required=requiredProofTools(q);
    const owns=id=>global[0].includes(id);
    const purchases=new Set([...tollsFor(q),...coursePurchases.filter(t=>t.grants.some(id=>required.includes(id)&&!hasProofTool(id,owns)))]);
    for(const gate of purchases){
      if(!canEnter(global,'survival',gate,tasks)){
        if(global[1]<gate.cost)continue;
        try{buyToll(global,'survival',gate.id,native,tasks)}catch{continue}
        global[0].push(...gate.grants.filter(k=>!global[0].includes(k)));
      }
    }
    if(!tollsFor(q).every(g=>canEnter(global,'survival',g,tasks)))continue;
    if(!required.every(id=>hasProofTool(id,owns)))continue;
    done.add(q.id);passedLines.add(q.sourceLine);book.passed.push(q.id);global[0].push(q.id);
    collectReward(global,q);
    for(const id of unlocksAfter(q,passedLines))if(!global[0].includes(id))global[0].push(id);
  }
  if(done.size===before&&global[1]===balance)break;
}
const missing=questions.filter(q=>!done.has(q.id)).map(q=>q.sourceLine);
assert.deepEqual(missing,[],'ordinary exercises blocked by fees or access requirements');
const ordinaryLines=new Set(questions.map(q=>q.sourceLine));
const expectedIncome=[...nativeRewards.values()].flat().filter(coin=>coin.lines.some(n=>ordinaryLines.has(n)))
  .reduce((sum,coin)=>sum+coin.amount,0)+nativeRewardGroups.reduce((sum,g)=>sum+g.amount,0);
assert(Math.abs(global[1]+global[2]-expectedIncome)<1e-6,'逐格发放的奖励与课程总收入不一致');
console.log(ids.size+' 份推理素，'+tolls.length+' 个地图收费项目，'+workedHints.length+' 个新增付费讲解与整数乘法的三档提示，'+done.size+' 道普通练习可达。');

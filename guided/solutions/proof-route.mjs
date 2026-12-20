import {revisits} from '../course/revisits.mjs';
import {newBook} from '../course/library.mjs';
import {initialTools,hasProofTool,requiredProofTools,unlocksAfter,proofUnlocks} from '../course/proof-unlocks.mjs';
import {gateReady,allTolls,tollsFor,buyToll,canEnter,collectReward} from '../course/economy.mjs';
import {mathematicalRewardsAfter,recordAchievement,recordZFC,recoverAchievements} from '../course/achievements.mjs';

const index=rows=>new Map(rows.flatMap(row=>[[row.id,row],[row.hash,row]]));
const mode='survival';
const tolls=allTolls.filter(g=>!g.shortcut||g.guidePurchase);

export function planGuideRoute({library,catalog=[...library.byId.values()],rewards,solutions,order=[]}){
    const native=index(rewards),tasks=index(catalog);
    const grantable=new Set(rewards.map(row=>row.name).filter(name=>
        name&&!name.endsWith('-err-out')&&!/^(?:enable|disable)/.test(name)));
    const book=newBook(),done=new Set(),completed=new Set(),steps=[];
    let wallet=[[...initialTools],0,0,0];
    // A new survival notebook already owns progL. Match the workbench's
    // initial recovery before simulating the first purchase or proof.
    recoverAchievements(wallet,tasks,native);
    const owns=(id,entries)=>entries.includes(id)||entries.includes(native.get(id)?.hash);
    const missingTools=(required,entries)=>required.filter(id=>!hasProofTool(id,key=>owns(key,entries)));
    function grant(ids,target){
        const entries=target[0];
        const added=[];
        for(const id of ids)if(grantable.has(id)&&!owns(id,entries)){
            entries.push(id);
            if(['mnt','delAl','del-pn'].includes(id))target[3]++;
            recordAchievement(entries,id);
            added.push(id);
        }
        if(added.length)recordZFC(entries,id=>owns(id,entries));
        return added;
    }
    // Use the same section order as the reader. Within a section, respect the supplied exercise order.
    const sectionRank=new Map(library.routeSections.map((s,i)=>[s.id,i]));
    const rank=new Map(order.map((line,i)=>[line,i]));
    const questions=[...library.byId.values()].sort((a,b)=>
        (order.length && sectionRank.get(a.section)-sectionRank.get(b.section))||
        (rank.get(a.sourceLine)??Infinity)-(rank.get(b.sourceLine)??Infinity)||a.sourceLine-b.sourceLine);
    const candidates=[],partials=[],refuted=[],explorations=[];
    function requirements(question,record={}){
        const variants=[record,...(record.alsoProved||[])];
        const sectionGates=(library.prerequisites.get(question.section)||[])
            .map(id=>library.byId.get(id).sourceLine);
        const definitions=(library.namedInputs.get(question.id)||[]).map(q=>q.sourceLine);
        const prerequisites=[...new Set([...sectionGates,...definitions,...variants.flatMap(r=>r.requires||[])])];
        const required=[...new Set([...requiredProofTools(question),...variants.flatMap(r=>r.tools||[]).flat(Infinity)])];
        return {question,prerequisites,required,entrances:tollsFor(question)};
    }
    for(const question of questions){
        const line=question.sourceLine,record=solutions[line];
        if(record?.refutation){refuted.push(question);continue;}
        if(question.challenge){explorations.push(question);continue;}
        if(!record?.sections?.length){partials.push(question);continue;}
        candidates.push(requirements(question,record));
    }
    const provides=(ids,tool)=>ids.some(id=>grantable.has(id)&&hasProofTool(tool,key=>key===id));
    function feesFor(entrances,missing){
        // Required passages come first. Where several tools can perform a
        // step, buy the smaller prerequisite before its full extension.
        const options=tolls.filter(g=>missing.some(t=>provides(g.grants,t)));
        options.sort((a,b)=>a.cost-b.cost);
        return new Set([...entrances,...options]);
    }
    function prepare(candidate){
        const {question,prerequisites,required,entrances}=candidate;
        const section=library.sectionMap.get(question.section);
        if(!library.isOpen(section,book)||prerequisites.some(line=>!done.has(line)))return null;
        const trial=[[...wallet[0]],...wallet.slice(1)],purchases=[];
        // Test the fees together. Spend only when the notebook can use the
        // purchased tools immediately to attempt this particular proof.
        let changed;
        do{
            changed=false;
            const missing=missingTools(required,trial[0]);
            for(const gate of feesFor(entrances,missing)){
                // One purchase can supply the operation of another tool.
                // Re-check against this trial before paying for an alternative.
                if(!entrances.includes(gate)&&!missingTools(required,trial[0]).some(id=>provides(gate.grants,id)))continue;
                if(canEnter(trial,mode,gate,tasks)||trial[1]<gate.cost)continue;
                if(gate.requires&&missingTools([gate.requires],trial[0]).length)continue;
                if(!gateReady(gate,done,id=>owns(id,trial[0])))continue;
                const after=gate.after?.every(n=>done.has(n))?[...gate.after]:
                    (gate.afterAny||[]).filter(n=>done.has(n)).slice(0,1);
                // Cite the first completed alternative, never both paths.
                const approach=gate.approaches?.find(path=>path.every(n=>done.has(n)));
                const balanceBefore=trial[1];
                if(!buyToll(trial,mode,gate.id,native,tasks))continue;
                const grants=grant(gate.grants,trial);
                purchases.push({id:gate.id,title:gate.title,cost:gate.cost,requires:gate.requires,
                    after,...(approach?{approach}:{}),grants,balanceBefore,balanceAfter:trial[1]});
                changed=true;
            }
        }while(changed);
        if(missingTools(required,trial[0]).length||entrances.some(gate=>!canEnter(trial,mode,gate,tasks)))return null;
        return {trial,purchases};
    }
    // A return is a scheduling suggestion only. It does not replace or add
    // proof dependencies and buys nothing on the reader's behalf.
    const position=new Map(candidates.map(({question:q},i)=>[q.sourceLine,i]));
    function start({question:q}){
        const after=position.get(revisits.get(q.sourceLine)?.after);
        return Math.max(position.get(q.sourceLine),(after??-1)+0.5);
    }
    if(order.length)candidates.sort((a,b)=>start(a)-start(b));
    const pending=new Set(candidates);
    while(pending.size){
        let next;
        for(const candidate of pending){
            const ready=prepare(candidate);
            if(ready){next={candidate,...ready};break;}
        }
        if(!next)break;
        const {candidate,trial,purchases}=next;
        const {question,prerequisites,required,entrances}=candidate,sourceLine=question.sourceLine;
        const balanceBefore=wallet[1],balanceBeforeProof=trial[1];
        wallet=trial;
        pending.delete(candidate);
        done.add(sourceLine);
        completed.add(question.id);
        book.passed.push(question.id);
        wallet[0].push(question.id);
        wallet[3]++;
        recordAchievement(wallet[0],question.id,sourceLine);
        collectReward(wallet,question);
        const grants=grant([...unlocksAfter(question,done),...mathematicalRewardsAfter(question,completed)],wallet);
        steps.push({question,sourceLine,prerequisites,required,purchases,grants,
            entrances:entrances.map(gate=>gate.id),balanceBefore,balanceBeforeProof,
            reward:wallet[1]-balanceBeforeProof,balanceAfter:wallet[1]});
    }
    const missingAccess=({question,prerequisites,required,entrances})=>({
        question,sourceLine:question.sourceLine,
        prerequisites:prerequisites.filter(line=>!done.has(line)),
        tools:missingTools(required,wallet[0]),
        gates:entrances.filter(gate=>!canEnter(wallet,mode,gate,tasks)).map(gate=>gate.id)
    });
    const blocked=[...pending].map(missingAccess);
    // Diagnose the appendix against the same end-of-route wallet for every
    // entry. Purchases quoted for one entry never unlock or fund another.
    const appendixAccess=new Map([...partials,...refuted,...explorations].map(question=>{
        const candidate=requirements(question,solutions[question.sourceLine]);
        const access=missingAccess(candidate);
        const fees=[...feesFor(candidate.entrances,access.tools)]
            .filter(gate=>!canEnter(wallet,mode,gate,tasks))
            .map(gate=>({
                id:gate.id,title:gate.title,cost:gate.cost,
                entrance:candidate.entrances.includes(gate),
                tools:access.tools.filter(tool=>provides(gate.grants,tool)),
                prerequisites:(gate.after||[]).filter(line=>!done.has(line)),
                requiredTools:missingTools(gate.requires?[gate.requires]:[],wallet[0]),
                shortfall:Math.max(0,gate.cost-wallet[1])
            }));
        const toolSources=access.tools.map(tool=>({
            tool,exercises:proofUnlocks.filter(route=>provides(route.tools,tool))
                .map(route=>route.lines.filter(line=>!done.has(line))).filter(lines=>lines.length)
        }));
        const payable=prepare(candidate);
        return [question.sourceLine,{...access,fees,toolSources,readyAfterFees:Boolean(payable)}];
    }));
    const lockedSections=[...library.sectionMap.values()].filter(section=>!library.isOpen(section,book));
    return {steps,blocked,partials,refuted,explorations,appendixAccess,lockedSections,state:{
        done:[...done],tools:[...wallet[0]],balance:wallet[1],spent:wallet[2]
    }};
}

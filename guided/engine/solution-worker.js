import {hasProofTool} from '../course/proof-unlocks.mjs';
import {loadGuide} from '../solutions/catalog.mjs';
import {proofPlans,missingRows} from '../solutions/proof-plan.mjs';
import {replaySheets} from './replay-sheets.js';

self.window=self;
let plans,refuted;
const cache={};
self.onmessage=async({data:{line,permissions,existing,available}})=>{
    try{
        let plan;
        if(line<0){
            const {optionalPlan}=await import('../optional/completion.mjs');
            plan=await optionalPlan(line,permissions);
        }else if(!plans){
            const guide=await loadGuide();
            plans=proofPlans(guide);
            refuted=new Set(guide.route.refuted.map(q=>q.sourceLine));
        }
        plan??=plans?.get(line);
        if(!plan)throw Error(refuted.has(line)?'攻略给出了反例，无法证明原命题。可在攻略里查看反例。':'这道探索题还没有完整证明。可在攻略里查看已有的分析。');
        if(available){
            const missing=[...plan.tools].filter(id=>!hasProofTool(id,n=>available.includes(n)));
            if(missing.length){postMessage({result:{missing}});return}
        }
        let last=0;
        function report(at,total){
            const now=performance.now();
            if(now-last<80&&at!==total)return;
            last=now;
            postMessage({at,total});
        }
        const result=plan.formal
            ?replaySheets(plan,permissions,report,cache)
            :{rows:missingRows(plan,existing)};
        postMessage({result});
    }catch(e){postMessage({error:String(e?.message||e)})}
};

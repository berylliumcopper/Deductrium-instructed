import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {buildLibrary} from '../../guided/course/library.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';
import {proofPlans,missingRows} from '../../guided/solutions/proof-plan.mjs';
import {replaySheets} from '../../guided/engine/replay-sheets.js';

const read=id=>JSON.parse(readFileSync(new URL('../../guided/'+id+'.json',import.meta.url)));
const library=buildLibrary(read('data/catalog'),[...fs,...tt],fsLesson,ttLesson);
const guide=buildContinuousGuide(library,read('data/rewards'),assembleSolutions(
    typeSolutionFiles.map(name=>read('solutions/types/'+name)),read('solutions/types/type-partials'),read('content/classic-walkthroughs')));
const plans=proofPlans(guide);
assert.equal(plans.size,guide.route.steps.length);
globalThis.window=globalThis;
const fail=[],times=[],stored=new Map();
for(const [line,plan] of plans){
    try{
        if(!plan.formal){
            const all=missingRows(plan,[]);
            assert.deepEqual(missingRows(plan,all.map(text=>({text,verified:true}))),[]);
            continue;
        }
        const start=performance.now();
        const {rules}=replaySheets(plan);
        for(const [name,body] of rules){
            if(stored.has(name))assert.equal(JSON.stringify(body)===stored.get(name),true,name);
            stored.set(name,JSON.stringify(body));
        }
        times.push([Math.round(performance.now()-start),line,plan.units.length]);
    }catch(e){fail.push(line);console.log(line,String(e?.stack||e).slice(0,255))}
}
console.log({complete:plans.size,formal:times.length,slow:times.sort((a,b)=>b[0]-a[0]).slice(0,8),fail});
assert.equal(fail.length,0);

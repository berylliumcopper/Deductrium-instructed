// Run each attempt on a fresh workbench, including the attempts whose
// declarations look legal but whose first proof step needs funext.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {verifyTypeSolutions} from './verify-type-solutions.mjs';

const source=new URL('../../guided/solutions/types/type-late.json',import.meta.url);
const recipes=JSON.parse(await readFile(source,'utf8'));
const stages=[];
for(const line of [1410,1414]){
    const recipe=recipes[line];
    const add=entry=>stages.push({line,entry,resetNotebook:true});
    add({...recipe,tools:[...recipe.tools,'ttfnext']});
    add({...recipe,priorTools:['ttfnext']});
    add({...recipe,sections:[{commands:['fnext (Lx:True.refl x)']},...recipe.sections]});
    add({...recipe,sections:[{commands:['happly (refl (Lx:True.x))']},...recipe.sections]});
}
const results=[];
await verifyTypeSolutions({},{
    continuousOrder:stages,
    report:(line,error)=>results.push({line,error})
});
assert.equal(results.length,stages.length);
for(let i=0;i<results.length;i+=4){
    const [direct,inherited,step,legal]=results.slice(i,i+4);
    assert.equal(direct.error,'外延实验未开放 ttfnext');
    assert.equal(inherited.error,direct.error);
    assert.match(step.error,/^第 1 行 .*fnext/);
    assert.equal(legal.error,'',legal.line+' '+legal.error);
    console.log('PASS '+legal.line+' 禁用 fnext，保留 happly 并验题');
}

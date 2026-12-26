// Compare the reading links with the actual notebook rows, not just the
// exercise-level prerequisites (which allow several different proofs).
import assert from 'node:assert/strict';
import {guide} from '../fixtures/continuous-guide.mjs';
import {extendGuide} from '../../guided/optional/guide.mjs';
import {answers,borrowedNotes} from '../../guided/optional/answers.mjs';
import {trials} from '../../guided/optional/trials.mjs';
import {readingGroups,readingOrder} from '../../guided/optional/reading-order.mjs';
import {proofPlans} from '../../guided/solutions/proof-plan.mjs';
import {recordedRule} from '../../guided/solutions/classic-commands.mjs';
import {passages,passageRanges} from '../../guided/solutions/passages/index.mjs';

const full=extendGuide(guide),plans=proofPlans(full);
const original=line=>guide.positions.has(line);
assert.deepEqual(full.order.filter(original),guide.order);
assert.deepEqual(full.order.filter(line=>!original(line)),readingOrder.map(q=>q.sourceLine));
assert.equal(full.positions.size,full.order.length);
assert.deepEqual(full.order.slice(-guide.appendix.length),guide.appendix);
assert.equal(full.order[guide.route.steps.length+readingOrder.length-1],readingOrder.at(-1).sourceLine);
for(const group of readingGroups.filter(g=>g.after)){
    const at=full.positions.get(group.after)+1;
    assert.deepEqual(full.order.slice(at,at+group.questions.length),group.lines,group.title);
}
for(const [line,record] of Object.entries(guide.records)){
    assert.strictEqual(full.records[line].sections,record.sections);
    assert.strictEqual(full.records[line].imports,record.imports);
    assert(![...guide.consumers.get(+line)?.values()??[]].flat().some(l=>!original(l)));
    assert(!plans.get(+line)?.units.some(u=>!original(u.line)),line);
}
let direct=0,indirect=0,rows=0,split=0;
for(const q of readingOrder){
    const line=q.sourceLine,answer=answers[q.id]??trials[q.id];
    const record=full.records[line],plan=plans.get(line);
    assert(record.complete&&plan,q.id);
    const earlier=plan.units.filter(u=>u.line!==line),local=plan.units.filter(u=>u.line===line);
    const use=unit=>unit.name??unit.sheet?.commands.map(recordedRule).find(Boolean);
    const commands=unit=>unit.sheet?.commands??[unit.command];
    const prerequisite=[...(answer.prior??[]).flatMap(p=>p.blocks),...borrowedNotes(answer).map(g=>g.rows)].flat();
    assert.deepEqual(earlier.flatMap(commands).sort(),prerequisite.sort(),q.id+' prior notebook');
    assert.deepEqual(local.flatMap(commands),answer.blocks.flat(),q.id);
    const used=new Set(local.flatMap(u=>[...u.deps]).filter(u=>u.line!==line));
    assert.deepEqual(new Set(record.imports.map(r=>r.name)),new Set([...used].map(use)),q.id);
    for(const from of [q.anchor,...record.requires,...earlier.map(u=>u.line)]){
        assert(full.positions.get(from)<full.positions.get(line),q.id+' forward reference '+from);
    }
    for(const dep of used){
        const name=use(dep);
        assert(record.imports.some(r=>r.line===dep.line&&r.name===name),q.id+' '+name);
        assert(full.records[dep.line].exports.some(r=>r.name===name),name);
        assert(full.consumers.get(dep.line).get(name).includes(line),name);
    }
    for(const unit of local)if(use(unit))assert(record.readings[use(unit)],q.id+' '+use(unit));
    for(const [i,part] of record.sections.entries()){
        rows+=part.commands.length;
        if(plan.formal)assert.equal(part.results.length,part.commands.length);
        const groups=passages(line,i,part);
        if(part.commands.length>20){assert(groups.length>1,q.id+' table '+(i+1));split++}
        if(!groups.length)continue;
        assert.equal(groups[0].start,0);
        for(const g of passageRanges(part,plan.formal,groups)){
            assert(g.start<g.end&&g.end-g.start<=20&&g.title&&g.why,q.id+' '+g.start);
        }
    }
    direct+=used.size;indirect+=earlier.length-used.size;
}
console.log({solutions:readingOrder.length,rows,direct,indirect,split});

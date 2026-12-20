import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {hopfEnding} from '../../guided/solutions/passages/hopf.mjs';
import {verifyTypeSolutions} from './verify-type-solutions.mjs';

// The independent proof of the next exercise has the same definitions split
// across several sections. Replace the three changed rows at their own sites.
const file=new URL('../../guided/solutions/types/type-spheres.json',import.meta.url);
const input=JSON.parse(await readFile(file,'utf8'));
const original=input[1356].sections.at(-1).commands;
assert.equal(original.length,9);
const alt=hopfEnding(original).flatMap(group=>group[2]);
const replacements=new Map([[original[0],alt.slice(0,5)],[original[7],alt.slice(11,12)],[original[8],alt.slice(12)]]);
const entries={};
for(const line of [1356,1359]){
    const e=entries[line]=input[line];
    const rows=e.sections.flatMap(s=>s.commands);
    for(const key of replacements.keys())assert.equal(rows.filter(c=>c===key).length,1);
    for(const part of e.sections)part.commands=part.commands.flatMap(c=>replacements.get(c)??[c]);
    assert.deepEqual(e.sections.flatMap(s=>s.commands).filter(c=>alt.includes(c)),alt);
}
const errors=await verifyTypeSolutions(entries,{
    only:new Set([1356,1359]),reference:process.argv.includes('--reference-core'),
    budget:process.argv.includes('--default-budget')?10000:60000,
    report:(line,error)=>console.log(line,error||'PASS')
});
assert.deepEqual(errors,{});

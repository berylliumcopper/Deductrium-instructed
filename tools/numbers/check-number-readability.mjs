// Run directly, or pass --records tmp/s9num.json before integrating notes.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {mapData} from '../../original/deductrium-20261212/deductrium-main/js/hy/map.js';
import {mapLine} from '../build/map-lines.mjs';
import {courseTarget} from '../build/number-corrections.mjs';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';
import {sections as fs,lessonFor as fsLesson} from '../../guided/content/logic/fs.mjs';
import {sections as tt,lessonFor as ttLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {numberNotes} from '../../guided/solutions/number-notes.mjs';
import {shortForms} from '../../guided/solutions/number-short-forms.mjs';
import {passages} from '../../guided/solutions/passages/index.mjs';
import {hintSheets} from '../../guided/solutions/passages/hints.mjs';
import {worksheetReadings,withWorksheetReadings} from './worksheet-readings.mjs';

const read=async name=>JSON.parse(await readFile(new URL('../../guided/'+name+'.json',import.meta.url),'utf8'));
const [catalog,rewards,book,partials,...types]=await Promise.all([
    'data/catalog','data/rewards','content/classic-walkthroughs','solutions/types/type-partials',
    ...typeSolutionFiles.map(id=>'solutions/types/'+id)
].map(read));
const numbers=catalog.filter(q=>q.sourceLine>=2785);
assert.equal(numbers.length,39);
const idx=process.argv.indexOf('--records');
if(idx>=0){
    const edits=JSON.parse(await readFile(process.argv[idx+1],'utf8'));
    for(const [line,parts] of Object.entries(edits)){
        assert(numbers.some(q=>q.sourceLine===+line));
        // Deep equality also protects tools, proof rows and all existing notes.
        assert.deepEqual(parts,withWorksheetReadings(book[line]),'合并范围不符 '+line);
        book[line]=parts;
    }
}
const library=buildLibrary(catalog,[...fs,...tt],fsLesson,ttLesson);
const guide=buildContinuousGuide(library,rewards,assembleSolutions(types,partials,book));
const source=mapData.split('\n'),seen=new Map(),pending=new Set([...Object.keys(shortForms),...Object.keys(worksheetReadings)]);
let commands=0,worksheets=0,cues=0,recordings=0,updated=0,longestInput=0,longestResult=0;
const stats=[];
function references(s,text){
    for(const [,p] of text.matchAll(/\bp(\d+)\b/g)){
        assert(s.commands[p]&&!s.commands[p].startsWith('m '),s.title+' p'+p);
    }
}
function checkSheet(s,notes){
    const name=s.commands.at(-1).match(/^m (\w+)$/)?.[1];
    if(!name)return;
    if(worksheetReadings[name]){
        assert(s.why.endsWith(worksheetReadings[name]),name);
        references(s,worksheetReadings[name]);
    }
    for(const [j,rule,text] of shortForms[name]??[]){
        assert.equal(s.commands[j].startsWith('hyp ')?'hyp':s.commands[j].split(' ')[1],rule,name+' p'+j);
        assert(notes[j]?.text.endsWith(text),name+' p'+j);
        references(s,text);
        if(rule==='hyp'&&name.endsWith('Given'))assert(notes[j].source&&notes[j].supply!=null);
    }
    if(name.endsWith('Given')&&s.results.at(-1).length>500){
        assert(notes.at(-1)?.text.includes('结论见 p'+(s.commands.length-2)),name);
        assert(s.results.at(-1).endsWith('⊢'+s.results.at(-2)),name);
    }
}
for(const q of numbers){
    const line=q.sourceLine;
    const match=source[mapLine(line)-1].match(/#(?:\[\[.*?\]\])?(.*)\[n\]#(p|d)\s*$/);
    assert(match,'地图 '+line);
    assert.equal(match[2],q.kind);
    assert.equal(courseTarget(line,match[1].replaceAll('[n]','').replaceAll('||','|').trim()),q.target);
    assert(guide.stepByLine.has(line),'新档攻略不可达 '+line);
    const {sections,imports}=guide.records[line];
    const snapshot=JSON.stringify(sections);
    const notes=numberNotes(sections,imports);
    assert.equal(snapshot,JSON.stringify(sections),'读解不得改变证明 '+line);
    const inputs=sections.flatMap(s=>s.commands),results=sections.flatMap(s=>s.results);
    const maxInput=Math.max(...inputs.map(c=>c.length)),maxResult=Math.max(...results.map(r=>r.length));
    longestInput=Math.max(longestInput,maxInput);
    longestResult=Math.max(longestResult,maxResult);
    stats.push({line,tables:sections.length,commands:inputs.length,maxInput,maxResult});
    commands+=inputs.length;
    worksheets+=sections.length;
    for(const [i,s] of sections.entries()){
        checkSheet(s,notes[i]);
        const name=s.commands.at(-1).match(/^m (\w+)$/)?.[1];
        if(name){
            pending.delete(name);
            cues+=shortForms[name]?.length??0;
            if(worksheetReadings[name])updated++;
            if(name.endsWith('Given')&&s.results.at(-1).length>500)recordings++;
            if(s.numberShortcut){
                assert(s.why.trim()&&s.commands.length<=20,name);
                references(s,s.why);
            }else seen.set(name,passages(line,i,s));
        }
    }
}
for(const {sourceLine:line} of numbers){
    const hints=hintSheets(line,book[line]);
    for(const s of hints){
        checkSheet(s,s.rowNotes);
        if(seen.has(s.rule))assert.deepEqual(s.groups,seen.get(s.rule),line+' / '+s.rule);
    }
}
assert.deepEqual([...pending],[]);
if(process.argv.includes('--table'))console.table(stats);
console.log({questions:numbers.length,worksheets,commands,updated,cues,recordings,longestInput,longestResult});

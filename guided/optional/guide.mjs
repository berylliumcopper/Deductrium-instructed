import {buildReadingLibrary} from '../course/reading-library.mjs';
import {guideReferences} from '../solutions/continuous-guide.mjs';
import {recordedRule,calledRules} from '../solutions/classic-commands.mjs';
import {typeDependencies} from '../solutions/continuous-type.mjs';
import {answers,borrowedNotes} from './answers.mjs';
import {trials} from './trials.mjs';
import {results} from './guide-results.mjs';
import {guideOutline,guidePassages} from './guide-passages.mjs';
import {localTypes} from './guide-types.mjs';
import {typeTactics} from './tactics-types.mjs';
import {gameTactics} from './tactics-game.mjs';
import {treeTactics} from './tactics-tree.mjs';
import {traces} from './tactic-traces.mjs';
import {lessonShortcuts,offers} from './model.mjs';
import {readingGroups,unitFor,chapterGroupFor} from './reading-order.mjs';
import {notation} from './notation.mjs';
export {appendNotation,appendHelpers} from './notation.mjs';
export {illustrationShelf} from './illustrations.mjs';
const assistants={...typeTactics,...gameTactics,...treeTactics};

// The standalone replay fixture includes indirect dependencies. The reader
// lists only direct uses here. Each linked proof supplies its own earlier rows.
function references(q,answer,library){
    const available=new Map(),used=new Set();
    const formal=!q.kind.startsWith('t');
    for(const {sourceLine,blocks} of answer.prior??[]){
        for(const cmd of blocks.flat()){
            const name=formal?recordedRule(cmd):cmd.split(' := ')[0];
            if(name)available.set(name,sourceLine);
        }
    }
    for(const {id,rows} of borrowedNotes(answer)){
        for(const row of rows)available.set(row.split(' := ')[0],library.byId.get(id).sourceLine);
    }
    for(const cmd of [...q.setup??[],...answer.blocks.flat()]){
        for(const name of formal?calledRules(cmd):typeDependencies(cmd))used.add(name);
    }
    if(!formal)for(const name of typeDependencies(q.target))used.add(name);
    return [...available].filter(([name])=>used.has(name)).map(([name,line])=>({line,name}));
}

function solution(q,library){
    const a=answers[q.id]??trials[q.id];
    const sections=a.blocks.map((commands,i)=>{
        const [title,why]=a.steps[i];
        const rows=results[q.id]?.[i];
        return {title,why,commands,groups:guidePassages(q.id,i),
            results:rows,statement:rows?.at(-1).replace(/^录得 /,'')};
    });
    const kit=offers.find(item=>q.requires.includes(item.id));
    const shortcut=lessonShortcuts.find(item=>q.requires.includes(item.lesson));
    const required=[...q.requires,...kit?.requires??[]].map(key=>
        typeof key==='number'?key:library.byId.get(key)?.sourceLine).filter(n=>n!=null);
    return {
        complete:true,sections,insight:a.text,outline:guideOutline(q.id),tools:a.tools,kit,shortcut,requires:required,
        imports:references(q,a,library),exports:[],readings:a.readings,
        assistant:assistants[q.id],traceData:traces[q.id],
        terms:[unitFor.get(q.id).title,chapterGroupFor.get(q.id)?.title,q.intro,q.claim,...notation(q)?.rows.keys()??[]],
        alternative:a.alternative,application:a.application,demo:a.demo,
        note:q.id==='opt.poly.give'?'本题不能使用排中律。检查证明时也会检查引用的定义是否用到了 LEM。':undefined
    };
}

// Keep the original route (including every purchase and balance) intact.
// Insert each unit after its last textbook exercise, then the new chapters before
// the appendix. No mandatory proof can acquire a dependency on an elective.
export function extendGuide(base){
    const library=buildReadingLibrary(base.library);
    const records={...base.records},after=new Map();
    for(const group of readingGroups){
        const anchor=group.after??base.route.steps.at(-1).sourceLine;
        if(!base.stepByLine.has(anchor))throw Error('攻略中找不到题组位置 '+group.title);
        if(!after.has(anchor))after.set(anchor,[]);
        for(const q of group.questions){
            const recipe=solution(q,library);
            records[q.sourceLine]=recipe;
            after.get(anchor).push(q.sourceLine);
            for(const ref of recipe.imports){
                const source=records[ref.line];
                if(source.exports.some(item=>item.name===ref.name))continue;
                records[ref.line]={...source,exports:[...source.exports,ref]};
            }
        }
    }
    const order=base.order.flatMap(line=>[line,...after.get(line)??[]]);
    return {...base,library,chapters:library.chapters,records,order,localTypes,...guideReferences(order,records)};
}

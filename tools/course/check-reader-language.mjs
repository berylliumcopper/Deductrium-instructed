import assert from 'node:assert/strict';
import {guide,library as base} from '../fixtures/continuous-guide.mjs';
import {buildReadingLibrary} from '../../guided/course/reading-library.mjs';
import {groupSpecs,purposes} from '../../guided/content/curriculum.mjs';
import {reflectionQuestions} from '../../guided/content/questions/reflection-questions.mjs';
import {questionStatement} from '../../guided/content/statements/statements.mjs';
import {statementSymbols,statementExample} from '../../guided/course/notation.mjs';
import {notation} from '../../guided/optional/notation.mjs';
import {explorationFor} from '../../guided/content/explorations.mjs';
import {constructions} from '../../guided/content/constructions.mjs';
import {unlockItems} from '../../guided/content/unlock-items.mjs';
import {cardsByLine} from '../../guided/course/unlock-cards.mjs';
import {typeUnlockCards} from '../../guided/content/type-unlock-cards.mjs';
import {mulZMilestones} from '../../guided/content/types/mulz-assistance.mjs';
import {courseReadings} from '../../guided/course/readings.mjs';
import {reasoningNotes,reasoningSetupHelp,reasoningLimit} from '../../guided/content/logic/reasoning-notes.mjs';
import {groupBatches} from '../../guided/optional/symmetry-problems.mjs';
import {groupCards} from '../../guided/optional/symmetry-cards.mjs';
import {metatheorems} from '../../guided/content/logic/metatheorems.mjs';
import {mathReference} from '../../guided/content/reference/math-reference.mjs';
import {extraReference} from '../../guided/content/reference/reference-extra.mjs';
import {strategyReference} from '../../guided/content/reference/strategy-reference.mjs';
import {fsReference} from '../../guided/content/reference/reference-fs.mjs';
import {chapterIntros} from '../../guided/course/library.mjs';
import {recordedRule} from '../../guided/solutions/classic-commands.mjs';
import {playHelpers} from '../../guided/optional/lessons.mjs';
import {treeHelpers,weightHelpers} from '../../guided/optional/red-blue-lessons.mjs';
import {answers} from '../../guided/optional/answers.mjs';
import {symbolReadings} from '../../guided/optional/symbol-readings.mjs';
import {stairNotes} from '../../guided/optional/stair-counting.mjs';
import {extraSections,purposes as optionalPurposes} from '../../guided/optional/reading-order.mjs';
import {lessonDefinitions} from '../../guided/optional/type-families.mjs';

const library=buildReadingLibrary(base,()=>[]);
const questions=[...library.byId.values()];
const privateNames=new Set(),publicNames=new Set();
function names(commands){
    for(const command of commands){
        const name=recordedRule(command)??/^\s*([A-Za-z_]\w*'*)\s*:=/.exec(command)?.[1];
        if(name)privateNames.add(name);
    }
}
// The scripts used to record course lemmas have their own intermediate
// names. Those do not appear in the published walkthrough or rule list.
for(const tables of Object.values(groupBatches))names(tables.flat());
for(const record of Object.values(guide.records)){
    for(const part of record.sections??[])names(part.commands??[]);
}
for(const answer of Object.values(answers)){
    names(answer.blocks.flat());
    for(const part of answer.prior??[])names(part.blocks.flat());
}
for(const q of questions){
    if(q.kind==='t:=')publicNames.add(q.name.slice(2));
    if(q.setup?.length){
        const definitions=lessonDefinitions(q);
        for(const rule of definitions){
            // An unknown symbol falls back to its own ID as a folder title.
            // It looks plausible in the list but has no family search aliases.
            assert(definitions.some(r=>r.id===rule.prefix),'Folder must use a symbol: '+rule.id);
            assert.match(rule.aliases??'',/\p{Script=Han}/u,'Unclassified definition '+rule.id);
            publicNames.add(rule.id);
        }
    }
}
for(const id of publicNames)privateNames.delete(id);
const odd=new Map();
let count=0;
function review(label,entry){
    if(Array.isArray(entry)){for(const v of entry)review(label,v);return}
    if(entry&&typeof entry==='object'){
        for(const [key,v] of Object.entries(entry)){
            if(!['id','section','before','unlock','related','requires','hash','sourceLine','href','aliases','links','from','lines','walkthrough'].includes(key))review(label,v);
        }
        return;
    }
    if(typeof entry!=='string')return;
    count++;
    const flag=word=>{
        if(!odd.has(word))odd.set(word,[label,entry.slice(Math.max(0,entry.indexOf(word)-22),entry.indexOf(word)+40)]);
    };
    for(const m of entry.matchAll(/第\s*\d{2,4}\s*题|\d{3,4} ?(?:题|的(?:引理|证明))|\bopt\.|#q-\d+|\b(?:book|guide)[A-Z0-9]\w*|^[ABC]\s*·|选修章|\bifft-EU\b/g))flag(m[0]);
    for(const word of entry.replace('叶子（leaf）','叶子').match(/[A-Za-z_][A-Za-z0-9_']*/g)??[])if(privateNames.has(word))flag(word);
}
for(const q of questions){
    const {title,reading,steps,ask,intro,hints,legend,methods,claim,sourceLine:n}=q;
    assert.doesNotMatch(title,/^[A-Z]\s*[·、.．]|^第\s*\d+\s*题|\bopt\./);
    const symbols=statementSymbols(q,library),example=statementExample(q,symbols);
    for(const [name,{source,card,entry,line}] of symbols){
        assert.equal([source,card,entry].filter(Boolean).length,1,'source of '+name+' in '+title);
        assert(line&&!line.includes('undefined'),title+' '+name);
        if(source)assert(library.namedInputs.get(q.id)?.includes(source)&&source!==q);
        if(entry)assert(entry.title&&entry.signature.includes(name)&&entry.definition);
        review(title,line);
    }
    for(const name of notation(q)?.direct??[])assert(symbols.get(name)?.entry,title+' '+name);
    review(title,[title,reading,steps,ask,intro,hints,legend,methods,claim,purposes[n],reflectionQuestions[n],
        optionalPurposes.get(q.id),explorationFor(q),questionStatement(q),example]);
}
for(const s of library.routeSections){
    review(s.title,[s.title,s.lead,s.blocks,s.readings,s.tools]);
    for(const g of s.groups??groupSpecs[s.id])review(g.title,[g.title,g.intro,g.blocks]);
}
for(const entry of [...Object.values(symbolReadings),...Object.values(stairNotes)])assert(entry.title&&entry.signature&&entry.definition);
review('推理辅助命令',[reasoningSetupHelp,reasoningLimit,reasoningNotes]);
review('第十章推理规则',groupCards.map(({title,description,example,pitfall,items})=>[title,description,example,pitfall,items]));
review('章首',[library.chapters,chapterIntros]);
const unlockCards=new Set([...cardsByLine.values()].flat());
review('构造与解锁',[constructions,unlockItems,typeUnlockCards,[...unlockCards].map(({title,purpose})=>[title,purpose])]);
review('整数乘法示范',mulZMilestones.map(({title,text})=>[title,text]));
review('工作台写法与用例',[playHelpers,treeHelpers,weightHelpers]);
review('讲义和工具',[courseReadings,metatheorems,mathReference,fsReference,extraReference,strategyReference,symbolReadings,stairNotes]);
for(const s of extraSections){
    for(const g of s.groups){
        assert(g.introFirst&&g.title.trim(),s.title);
        if(s.chapter==='game-theory')assert(g.title.endsWith('？'),g.title);
        assert(g.intro.trim()&&g.questions.length);
        assert(g.questions.every(q=>optionalPurposes.get(q.id)?.trim()),g.title);
    }
}
assert.deepEqual([...odd],[],'请检查教材中是否出现攻略专名、原题编号或支线代号');
console.log(questions.length,'exercises in',library.routeSections.length,'sections,',count,'texts compared with',privateNames.size,'walkthrough names');

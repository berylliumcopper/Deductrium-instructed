import {recordedRule} from '../classic-commands.mjs';
import keys from './hint-index.mjs';
import {numberMeaning,numberNotes} from '../number-notes.mjs';
import {sharedRuleLabel} from '../classic-lemma-readings.mjs';
import {sheetPassages} from './index.mjs';

// The textbook starts from empty notes. Its fourth table may be the
// continuous guide's second, or a lemma proved in another question.
export function hintSheets(line,sheets){
    const notes=line>=2785?numberNotes(sheets):null;
    return sheets.map((sheet,i)=>{
        const rule=recordedRule(sheet.commands.at(-1));
        return {...sheet,rule,rowNotes:notes?.[i],groups:sheetPassages(keys[rule||line],sheet)};
    });
}

// Interpret references against this exercise's tables. Names on the continuous
// guide's shelf and even its table numbers can be different. Leave commands,
// proposition numbers and names of built-in rules untouched.
export function hintReferences(sheets){
    const recorded=new Map();
    for(const [index,sheet] of sheets.entries()){
        for(const [row,command] of sheet.commands.entries()){
            const name=recordedRule(command);
            if(!name)continue;
            const title=numberMeaning(name)||sharedRuleLabel(name,sheet.results[row])||
                sheet.groups.findLast(g=>g.start<=row)?.title||sheet.title;
            recorded.set(name,{index,title});
        }
    }
    // Number-system explanations sometimes name the underlying lemma without
    // the Given suffix used for its version with explicit hypotheses.
    function parts(text){
        const result=[];
        let start=0;
        for(const match of text.matchAll(/\b[A-Za-z]\w*\b/g)){
            const name=match[0],ref=recorded.get(name)??recorded.get(name+'Given');
            if(!ref)continue;
            result.push(text.slice(start,match.index),ref);
            start=match.index+name.length;
        }
        result.push(text.slice(start));
        return result;
    }
    const titles=sheets.map(s=>/^引理 \d+$/.test(s.title)?
        sharedRuleLabel(s.rule,s.statement)||(s.groups.length===1&&s.groups[0].title)||s.title:s.title);
    return {parts,titles};
}

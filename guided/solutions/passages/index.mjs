import {recordedRule} from '../classic-commands.mjs';
import logic from './logic.mjs';
import sets from './sets.mjs';
import arithmetic from './arithmetic.mjs';
import integers from './integers.mjs';
import choice from './choice.mjs';
import types from './types.mjs';
import numbers from './numbers.mjs';
import {numberPassages} from '../number-reading.mjs';

// Keys refer to the guide after dropping repeated tables and definitions.
// When an entire proof is replaced in the number notebook, keep these keys
// for the independent hints. A shifted table keeps its original notes.
// A passage never starts a new workbench. Its index counts commands (including m).
export const readings={
    ...logic,...sets,...choice,...arithmetic,...integers,...types,...numbers,
};

export function passages(line,index,part){
    if(part.numberShortcut)return [];
    return sheetPassages(line+'.'+(part.numberSources?.at(-1)??index),part);
}

export function sheetPassages(key,part){
    const notes=readings[key];
    const stages=numberPassages(part);
    if(!notes)return stages??part.groups??[];
    const groups=notes.map(([start,title,why])=>({start,title,why}));
    return stages?[...stages,...groups].sort((a,b)=>a.start-b.start):groups;
}

// The command ordinal and the displayed proposition number can differ. A
// recording has no proposition number, and the next row starts again at p0.
export function passageRanges(part,formal,notes){
    let row=formal?0:1;
    return notes.map(({start,title,why},i)=>{
        const end=notes[i+1]?.start??part.commands.length,firstRow=row;
        const spans=[];
        let first=row;
        for(let j=start;j<end;j++){
            if(formal&&recordedRule(part.commands[j])){
                if(row>first)spans.push([first,row-1]);
                if(part.commands[j].startsWith('m '))row=0;
                first=row;
            }else row++;
        }
        if(row>first)spans.push([first,row-1]);
        const label=n=>formal?'p'+n:String(n);
        const rows=spans.map(([a,b])=>a===b?label(a):label(a)+'–'+label(b)).join('、');
        const range=formal?rows||'录制':'第 '+rows+' 行';
        return {start,end,firstRow,range,title,why};
    });
}

import {commandText,commandWords,isMetaShortcut} from './fs/proof-names.js';
import {ASTParser} from './fs/astparser.js';

// The 1.0 save keeps the source when a user renames a macro. A matching
// name alone is never evidence that the local proof editor created it.
export const scopeSerial=from=>/^局部推导 ([1-9]\d*)\*$/.exec(from)?.[1];

// A plain "pop" in the classic workbench still undoes a proof row. Only
// opt into block syntax when a line explicitly uses a forward operation.
export function isAssistSource(text) {
    return typeof text==='string' && /(?:^|[;\n])\s*(?:(?:cond|var|match|mcnt)(?=\s|;|$)|mcpt[ \t]+\S*[ \t]*(?=;|\n|$)|d[ \t]+msbt[<>](?=\(|\s|;|$))/.test(text);
}

export function canStartAssist(tokens){
    return !tokens?.length || (tokens.length===1&&tokens[0]==='hyp') || tokens.at(-1)==='## error';
}

// Repeated hyp takes a formula. 1.0 handles "d " and "hyp " explicitly,
// but "m > p" is a hypothesis, just like "var" or "cond > p".
export function hypothesisInput(tokens,text,system){
    if(tokens?.length!==1||tokens[0]!=='hyp'||/[;\n]/.test(text)||
        !/^\s*(?:m|name|cond|var|match|mcnt|mcpt)(?=\s|$)/.test(text))return false;
    try{
        const formula=new ASTParser().parse(text.trim());
        system.assert.checkGrammer(formula,'p');
        return true;
    }catch{return false;}
}

// The same text can mean different things on two sheets: "d ." repeats
// that sheet's last rule, and a pending hyp expects a formula.
function currentDraft({cmd,actionInput,optionalEnabled,parkedAssist}){
    return {pending:cmd.cmdBuffer,input:actionInput.value,lastDeduction:cmd.lastDeduction,
        optionalDraft:optionalEnabled||parkedAssist};
}

// Ordinary Enter can run several commands on a single line. Read arities
// from the workbench, never from argument spellings (e.g. name or m).
function* calls(gui,text,{rowNames=false,shorthand=true,resolve,lastDeduction}={}){
    for(const {0:line,index} of text.matchAll(/[^\n]+/g)){
        let cursor=0;
        const words=commandWords(line).map(word=>{
            // The lexer only removes whitespace (e.g. in "A > B").
            // Keep original source ranges so a rename preserves formatting.
            while(line[cursor]===' ')cursor++;
            const start=index+cursor;
            for(const c of word){
                while(line[cursor]!==c&&/\s/.test(line[cursor]))cursor++;
                cursor+=c.length;
            }
            return {word,start,end:index+cursor};
        });
        let last=lastDeduction;
        for(let i=0;i<words.length;){
            const op=words[i].word,bare=op!=='d';
            if(op==='name'&&rowNames){
                yield {...words[i],label:true};
                i+=3;
                continue;
            }
            if(op==='clear'||op==='pop'){i++;continue}
            if(op==='hyp'){
                const end=words.findIndex((w,j)=>j>i&&w.word==='$');
                if(end<0)break;
                i=end+1;
                continue;
            }
            if(bare&&(isMetaShortcut(gui,op)||/^(?:copy|meta|metamacro|meta-macro|meta-m|mm|macro|m|del|inln|entr|rename|mkdir|op-dir)$/.test(op))){
                // Interactive commands can take a new name containing a
                // semicolon. A one-argument mcpt is still a local proof.
                for(const arg of words.slice(i+(op==='mcpt'?2:1)))
                    if(arg.word.includes(';'))yield {...arg,argument:true};
                break;
            }
            if(bare&&!shorthand&&!i)break;
            const name=words[bare?i:i+1];
            if(!name)break;
            yield {...name,bare};
            const id=commandText(name.word);
            if(id!=='.')last=id;
            if(!last||last==='.'||name===words.at(-1))break;
            const key=resolve?resolve(last):last;
            // For a first use such as cBright, lookupRule derives its
            // signature on an isolated table. No command is run or saved.
            const rule=gui.formalSystem.deductions[key]??gui.lookupRule(key);
            if(!rule?.conditions||!rule.replaceNames)break;
            i+=(bare?1:2)+rule.conditions.length+rule.replaceNames.length;
        }
    }
}

// A semicolon can be part of a 1.0 rule name. Mask it only for detecting
// local commands. The original input goes to the actual parser unchanged.
export function commandProbe(gui,text,syntax){
    if(!text.includes(';'))return text;
    const system=gui.formalSystem;
    let out='',pos=0;
    for(const {word,start,end,argument} of calls(gui,text,syntax)){
        if(!word.includes(';'))continue;
        if(!argument){
            const atoms=[];
            try{system.getAtomDeductionTokens(commandText(word),atoms);}
            catch{continue}
            if(!atoms.some(n=>n.includes(';')&&Object.hasOwn(system.deductions,syntax.resolve?.(n)??n)))continue;
        }
        out+=text.slice(pos,start)+text.slice(start,end).replaceAll(';','_');
        pos=end;
    }
    return out+text.slice(pos);
}

// An unfinished command may share its spelling with a 1.0 user macro.
// Remember the syntax in which it was entered, independently of the tab.
export function optionalDraft(gui,{pending:tokens,input:text,lastDeduction}=currentDraft(gui)){
    if(tokens?.[0]==='name')return true;
    if(!canStartAssist(tokens)||!text||hypothesisInput(tokens,text,gui.formalSystem))return false;
    const syntax={rowNames:true,lastDeduction};
    if(isAssistSource(commandProbe(gui,text,syntax)))return true;
    if(text.includes('name'))for(const site of calls(gui,text,syntax))if(site.label)return true;
    return false;
}

// The original "name" macro and a row label can have identical arguments.
// Make only actual shorthand calls explicit before turning row names on.
export function explicitMacroCalls(gui,{pending:tokens,input:text,lastDeduction}=currentDraft(gui)){
    const system=gui.formalSystem;
    if(!text?.includes('name')||!system.deductions.name?.from?.endsWith('*')||
       !canStartAssist(tokens)||hypothesisInput(tokens,text,system))return text;
    const edits=[...calls(gui,text,{lastDeduction})].filter(site=>site.bare&&site.word==='name');
    for(const {start} of edits.reverse())text=text.slice(0,start)+'d '+text.slice(start);
    return text;
}

function* localRules(text){
    for(const match of text.matchAll(/(?:^|[;\n])([ \t]*d[ \t]+)([^\s;]+)/g)){
        const word=match[2],end=match.index+match[0].length;
        yield {word,start:end-word.length,end};
    }
}

// Slots share a copy of the original pieces. This keeps repeated uses on
// the same line independent, even if the new names have different lengths.
export function* draftRules(gui,sheet,resolve) {
    const {input:source,pending,optionalDraft:rowNames,lastDeduction,name:label}=sheet??currentDraft(gui);
    if(typeof source!=='string'||!source||!canStartAssist(pending))return;
    const owner=sheet??gui.actionInput,field=sheet?'input':'value';
    const syntax={shorthand:!pending?.length,rowNames,lastDeduction,resolve};
    const local=isAssistSource(commandProbe(gui,source,syntax));
    const sites=local?localRules(source):calls(gui,source,syntax);
    const parts=[],slots=[];
    let pos=0,rendered=source;
    for(const {word,start,end,bare,argument,label:row} of sites){
        if(argument||row||['.','msbt>','msbt<'].includes(word))continue;
        const inner=/^msbt[<>]\((.+)\)$/.exec(word);
        if(inner?.[1]==='mcpt')continue;
        const original=commandText(inner?.[1]??word);
        try{gui.formalSystem.getDeductionTokens(original);}catch{continue;}
        const from=start+(inner?'msbt>('.length:0),to=end-(inner?1:0);
        const raw=source.slice(from,to);
        const slot=parts.push(source.slice(pos,from),raw)-1;
        pos=to;
        let value=original;
        slots.push({
            canRename(name){
                return name===original||!/\s/.test(name)&&(!local||!name.includes(';'));
            },
            get rule(){return value},
            set rule(name){
                if(value===name&&owner[field]===rendered)return;
                value=name;
                parts[slot]=name===original?raw:(bare?'d ':'')+name;
                owner[field]=rendered=parts.join('');
            }
        });
    }
    parts.push(source.slice(pos));
    for(const slot of slots)yield [slot,'rule',label];
}

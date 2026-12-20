import {numberLabels} from './number-labels.mjs';
import {shortForms} from './number-short-forms.mjs';

// "ForAllXYZ" describes how to call the lemma. Its mathematical content
// is the title of the local proof, including when several orders are used.
export function numberMeaning(name){
    const base=name?.replace(/(?:ForAll[A-Z]+|Implies)$/,'Given');
    return numberLabels[base]||numberLabels[name];
}

// Each local worksheet lists the closed theorems it needs as hypotheses.
// Identify them by the actual supplying rows in its closing proof. Matching
// just the text of a hypothesis would confuse equal theorems and assumptions.
export function numberNotes(sheets,imports=[]){
    const origins=new Map(imports.map(({name,line})=>[name,{line}]));
    const supply=new Map();
    for(const [index,sheet] of sheets.entries()){
        for(const cmd of sheet.commands){
            const name=cmd.match(/^d v*>?(b\w+Given)(?: |$)/)?.[1];
            if(name&&!supply.has(name))supply.set(name,{sheet,index});
        }
    }
    return sheets.map(({commands,results},index)=>{
        const record=commands.at(-1).match(/^m (b\w+)$/)?.[1];
        const close=supply.get(record);
        const rows=[],facts=[];
        for(const [j,cmd] of commands.entries()){
            if(cmd.startsWith('hyp ')&&close?.index>index){
                const name=close.sheet.commands[j]?.match(/^d (b\w+)$/)?.[1];
                if(name&&origins.has(name)&&close.sheet.results[j]===results[j]){
                    rows[j]={text:'已证引理 · '+numberMeaning(name),name,source:origins.get(name),supply:close.index};
                    facts[j]=name;
                }else rows[j]={text:'本表的局部条件，证明结束时移到箭头左边。'};
                continue;
            }
            if(!cmd.startsWith('d '))continue;
            const [,id,...args]=cmd.split(' ');
            if(!args.length&&origins.has(id)){
                facts[j]=id;
                rows[j]={text:numberMeaning(id),name:id,source:origins.get(id)};
                continue;
            }
            const rule=id.replace(/^[vc]*/,'');
            if(['bWithWitness','bAssuming'].includes(rule))facts[j]=facts[args[1]];
            else if(/^(?:v*\.Vcn|<a[16]|u<a1|u?bLift\d+|:<a1,<a1)$/.test(rule))facts[j]=facts[args[0]];
            else if(/^bIn[1-4]$/.test(rule)&&facts[args[0]]){
                const refs=args.slice(1).map(x=>'p'+x).join('、');
                rows[j]={text:'用「'+numberMeaning(facts[args[0]])+'」，从 '+refs+' 取出代入项和成员证明。'};
            }else if(/^(?:bAt[2-4]|<a4)$/.test(rule)&&facts[args[0]]){
                facts[j]=facts[args[0]];
                rows[j]={text:'代入「'+numberMeaning(facts[j])+'」'};
                if(results[j].length>160){
                    const terms=args.slice(1).join('、');
                    if(terms.length<=48)rows[j].text+='，按顺序取 '+terms+'。';
                }
            }
        }
        // Reuse the same rows for the hint stepper and the continuous guide.
        // Retain provenance and links when an imported theorem has a short form.
        for(const [j,rule,text] of shortForms[record]??[]){
            const cmd=commands[j];
            if(!(rule==='hyp'?cmd?.startsWith('hyp '):cmd?.startsWith('d '+rule+' ')))continue;
            const note=rows[j];
            rows[j]=note?{...note,text:note.text+'　'+text}:{text};
        }
        if(record?.endsWith('Given')&&results.at(-1).length>500){
            const n=commands.findIndex(c=>!c.startsWith('hyp '));
            const goal=results.at(-2);
            const from=n===1?'p0':'p0 至 p'+(n-1);
            if(n>0)rows[commands.length-1]={text:from+' 是前提，结论见 p'+(commands.length-2)+
                (goal.length<=64?' 的 '+goal:'')+'。'};
        }
        if(record)origins.set(record,{index});
        return rows;
    });
}

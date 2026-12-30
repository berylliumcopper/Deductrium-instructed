import {ASTParser} from './fs/astparser.js';
import {AssertionSystem} from './fs/assertion.js';
import {courseSymbols} from './fs/course-symbols.js';
import {initFormalSystem} from './fs/initial.js';
import {SavesParser} from './fs/savesparser.js';
import {questionProof} from './question-drafts.js';
import {separateSquareRoot} from './legacy-square-root.js';

// Original meta commands reserve uppercase names. Older versions nevertheless
// allowed an *undeclared* application in a formula. If it has the wrong arity
// or result sort for a new textbook symbol, keep it as a separate opaque
// symbol. No definition, premise or deduction is added by this conversion.
// Names added between the first 1.0, the December update and this book.
// These entries are for reading old formulas, not for declaring symbols.
const signatures=new Map([...courseSymbols,
    ...['Q2R','Cauchy2R','sqrt'].map(s=>[s,{arity:1,predicate:false}]),
    ...['Cauchy','Rising'].map(s=>[s,{arity:1,predicate:true}])]);
const possible=new RegExp('Qsqrt2|(?:'+[...signatures.keys()].join('|')+')\\s*\\(');
const parser=new ASTParser();
const grammar=new AssertionSystem();

// The same substitution At(f,x) can be a term in one step and a formula
// in another. Only the called rule determines which. Use a detached system:
// no rule generated to read the signature is added to the saved library.
function parameterTypes(rules,convertStep){
    let fs;
    const codec=new SavesParser(),pending=new Set();
    function prepare(name,derived=false){
        const atoms=[];
        fs.getAtomDeductionTokens(name,atoms);
        for(const id of atoms){
            if(!Object.hasOwn(rules,id))continue;
            const body=rules[id];
            if(!fs.deductions[id])fs.addDeduction(id,parser.parse(body[0]),'');
            const rule=fs.deductions[id];
            // A direct call needs only its statement. For >Intro, cIntro,
            // vIntro etc. the kernel transforms a conditional proof step by
            // step. Read its dependencies first, regardless of save order.
            if((!derived&&id===name)||rule.steps||!rule.conditions.length||!body[2]?.length)continue;
            if(pending.has(id))throw Error('宏循环引用');
            pending.add(id);
            try{
                for(const entry of body[2]){
                    prepare(entry[0],true);
                    convertStep(entry);
                }
                rule.steps=body[2].map(entry=>codec.deserializeDeductionStep(entry));
                rule.tempvars=new Set(body[3]);
            }finally{pending.delete(id)}
        }
    }
    return (name,index)=>{
        try{
            if(!fs){
                fs=initFormalSystem(false).fs;
                fs.fastmetarules='cvuqe><:';
                // At this point both the player's old predicate/function and
                // the later unary real function are still spelled sqrt.
                // Read argument roles from the formula in this scratch system.
                // The real importer checks both declarations after separation.
                if(rules.dvsqrt||rules.dfsqrt)fs.fns.delete('sqrt');
            }
            if(!fs.deductions[name])prepare(name);
            const rule=fs.deductions[name]??fs.generateDeduction(name);
            return rule?.replaceTypes[rule.replaceNames[index]];
        }catch{
            // Leave unknown or invalid rules to the normal importer.
            return undefined;
        }
    };
}

function convert(record,drafts,alias){
    let data,declared,parameter,legacyConstant;
    function readSystem(){
        if(data)return;
        data=record.fs?JSON.parse(record.fs):[];
        const modern=data.length>=7;
        declared=new Set([...(data[1]??[]),...(modern?data[2]:[])]);
        legacyConstant=!!data[0]&&!data[0].includes('Qsqrt2');
        parameter=parameterTypes(data[modern?4:2]??{},step);
    }
    function visit(node,isItem){
        let changed=false;
        if(legacyConstant&&node.type==='replvar'&&node.name==='Qsqrt2'){
            node.name=alias(node.name);
            return true;
        }
        const spec=node.type==='fn'&&signatures.get(node.name);
        const undeclared=spec&&!declared.has(node.name);
        const wrongArity=spec&&spec.arity!==node.nodes.length;
        const wrongRole=spec&&isItem!=null&&spec.predicate===isItem;
        if((undeclared&&(wrongArity||wrongRole))||(wrongArity&&courseSymbols.has(node.name))){
            node.name=alias(node.name);
            changed=true;
        }
        node.nodes?.forEach((child,i)=>{
            if(visit(child,grammar.getSubAstType(node,i,isItem)))changed=true;
        });
        return changed;
    }
    let edited=false;
    function field(owner,key,rule,index=key){
        const text=owner?.[key];
        if(typeof text!=='string'||!possible.test(text))return;
        readSystem();
        let ast;
        try{ast=parser.parse(text)}catch{return}
        // Outside substitutions, a complete row is a formula. Only the
        // transparent #nf/#rp wrappers pass the outer sort to a child.
        let isItem=false;
        if(rule&&ast.type==='fn'&&(ast.name.startsWith('#')||
            signatures.has(ast.name)&&!declared.has(ast.name)))isItem=parameter(rule,index);
        if(visit(ast,isItem)){
            owner[key]=parser.stringifyTight(ast);
            edited=true;
        }
    }
    function step(entry){
        const args=entry?.[2];
        if(Array.isArray(args))args.forEach((_,i)=>field(args,i,entry[0]));
    }
    function row(entry){
        field(entry,0);
        step(entry?.[1]);
    }
    // Resolve user rule signatures before reading any of their callers.
    if(possible.test(record.fs)){
        readSystem();
        const index=data.length>=7?4:2,rules=data[index]??{};
        for(const rule of Object.values(rules))field(rule,0);
        for(const rule of Object.values(rules))rule[2]?.forEach(step);
        data[index+2]?.forEach(row);
    }
    const sheets=[...(record.hsTable?.classic?.sheets??[]),...drafts.map(questionProof)].filter(Boolean);
    for(const proof of sheets){
        proof.rows?.forEach(row);
        proof.inline?.forEach(([,entry])=>row(entry));
        field(proof,'lastFormula');
        // The d prompt already accepted a rule, numeric premises and zero
        // or more substitutions. The text still being edited is separate.
        const tokens=proof.pending;
        if(!Array.isArray(tokens)||tokens[0]!=='d'||tokens.length<3)continue;
        const rule=tokens[1]==='.'?proof.lastDeduction:tokens[1];
        let start=2;
        while(Number.isInteger(tokens[start]))start++;
        for(let i=start;i<tokens.length;i++)field(tokens,i,rule,i-start);
    }
    if(data?.length){
        const rules=data[data.length>=7?4:2];
        if(rules?.dfsqrt||rules?.dvsqrt){
            if(data.length===5)data.splice(2,0,[],[]);
            const failed=separateSquareRoot(record,data,sheets,alias);
            record.fs=JSON.stringify(data);
            return failed;
        }
        if(edited)record.fs=JSON.stringify(data);
    }
    return [];
}

// Run on the incoming copy only, before the first macro is loaded. The
// ordinary importer and proof replay still validate the converted records.
export function separateOldSymbols(entries,drafts={}){
    const names=new Map(),isolated=[];
    let prior;
    function alias(name){
        if(names.has(name))return names.get(name);
        prior??=JSON.stringify([entries,drafts]);
        const base=name==='sqrt'?'oldsqrt':'Old'+name;
        let next=base;
        for(let i=2;prior.includes(next);i++)next=base+i;
        names.set(name,next);
        return next;
    }
    const seen=new Set();
    for(const [zone,record] of entries){
        if(!record)continue;
        const local=seen.has(zone)?[]:Object.values(drafts).filter(d=>(d?.zone||'')===zone);
        isolated.push(...convert(record,local,alias));
        seen.add(zone);
    }
    return {symbolChanges:[...names],isolatedMacros:isolated};
}

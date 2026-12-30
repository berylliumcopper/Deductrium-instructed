import {ASTParser} from './fs/astparser.js';
import {ASTMgr} from './fs/astmgr.js';
import {RuleParser} from './fs/metarule.js';
import {SavesParser} from './fs/savesparser.js';
import {isFolder} from './library/rule-tree.mjs';
import {link,propagate} from './macro-dependencies.js';
import {replaySystem,checkRecordings,isolateRecordings} from './returned-macros.js';

const parser=new ASTParser(),ast=new ASTMgr(),rules=new RuleParser();

// Early 1.0 let the user define sqrt. Later 1.0 and the published guide
// also assign sqrt a built-in meaning (dsqrt and dQsqrt2). A rule's name
// and its final statement alone cannot reveal which meaning it used.
export function separateSquareRoot(record,data,sheets,alias){
    const old=data[4],id=old.dfsqrt?'dfsqrt':old.dvsqrt?'dvsqrt':null;
    if(!id)return [];
    const next=alias('sqrt'),newId=id.slice(0,2)+next;
    const rename=rules.renameReferences(id,newId);
    // An unused line must still replay, but it does not decide what the
    // last line means. Follow the recording's negative relative references
    // backwards from that line when identifying the source of the result.
    const consumers=new Map(),results=new Map();
    for(const [name,body] of Object.entries(old)){
        const list=body[2]??[],used=new Set([list.length-1]);
        for(let i=list.length-1;i>=0;i--){
            const [rule,refs]=list[i];
            if(used.has(i))for(const n of refs)if(n<0)used.add(i+n);
            for(const atom of rules.atoms(rule)){
                link(consumers,atom,name);
                if(used.has(i))link(results,atom,name);
            }
        }
    }
    const sources=['dsqrt','dQsqrt2'];
    const official=propagate(new Set(sources),results),personal=propagate(new Set([id]),results);
    const usesSystem=name=>rules.atoms(name).some(n=>official.has(n));
    // A proof can use dsqrt and also have a premise supplied by the user's
    // definition, or vice versa. Follow the actual arguments of direct calls
    // separately. A hypothesis alone supplies no evidence for either reading.
    const PRIVATE=1,REAL=2,inputs=new Map();
    function provenance(name,refs,rows,i){
        let origin=0;
        for(const atom of rules.atoms(name)){
            if(personal.has(atom))origin|=PRIVATE;
            if(official.has(atom))origin|=REAL;
        }
        const observe=refs.length&&old[name]?.[2]&&old[name][0].includes('sqrt(');
        if(observe&&!inputs.has(name))inputs.set(name,[]);
        refs.forEach((n,j)=>{
            const value=rows[n<0?i+n:n]??0;
            if(observe)inputs.get(name)[j]|=value;
            origin|=value;
        });
        rows[i]=origin;
        return origin;
    }
    // Only function applications are renamed. Bare variables, constants,
    // macro names and occurrences inside a longer name keep their meaning.
    function substitute(value,from,to){
        let changed=false;
        function visit(node){
            if(node.type==='fn'&&node.name===from){node.name=to;changed=true}
            node.nodes?.forEach(visit);
        }
        visit(value);
        return changed;
    }
    function formula(text){
        if(!text?.includes('sqrt('))return text;
        const value=parser.parse(text);
        return substitute(value,'sqrt',next)?parser.stringifyTight(value):text;
    }
    // A substitution can mention sqrt before either definition has been
    // invoked. Keep its private reading unless replay actually fails and
    // the later steps using this argument point only to the real function.
    const alternatives=new Map();
    function steps(list,key,count=0){
        const origins=[],neutral=[];
        const converted=list.map((step,i)=>{
            if(!step)return step;
            const [name,refs,args]=step,origin=provenance(name,refs,origins,count+i);
            const values=origin&REAL?args:args.map(formula);
            if(!origin&&values.some((v,j)=>v!==args[j]))neutral.push(i);
            return [rename(name),refs,values];
        });
        if(neutral.length&&origins.some(v=>v&REAL)){
            // Positive references are absolute, negative references are
            // relative to this step. Never change a declared origin.
            const uses=origins.slice();
            for(let i=list.length-1;i>=0;i--){
                if(!list[i]||!uses[count+i])continue;
                for(const ref of list[i][1]){
                    const j=ref<0?count+i+ref:ref;
                    if(!origins[j])uses[j]|=uses[count+i];
                }
            }
            const real=neutral.filter(i=>uses[count+i]===REAL);
            if(real.length)alternatives.set(key,real.map(i=>({
                step:converted[i],original:list[i][2],renamed:converted[i][2]
            })));
        }
        return {converted,origins};
    }
    function tryOriginalArguments(key){
        const changes=alternatives.get(key);
        if(!changes)return;
        for(const {step,original} of changes)step[2]=original;
        return ()=>{for(const {step,renamed} of changes)step[2]=renamed};
    }
    const slot=id==='dfsqrt'?1:2;
    data[slot]=data[slot].map(s=>s==='sqrt'?next:s);
    const fresh=Object.create(null);
    for(const [name,body] of Object.entries(old)){
        const copy=body.slice();
        if(!official.has(name))copy[0]=formula(body[0]);
        if(body[2])copy[2]=steps(body[2],name,parser.parse(body[0]).nodes[0].nodes.length).converted;
        fresh[name===id?newId:name]=copy;
    }
    data[4]=fresh;
    data[5]=data[5].map(name=>isFolder(name)?name:rename(name));
    function rows(list){
        const {converted,origins}=steps(list.map(row=>row[1]),list);
        for(const [i,row] of list.entries()){
            if(!(origins[i]&REAL))row[0]=formula(row[0]);
            row[1]=converted[i];
        }
        return origins;
    }
    const tables=new Map([[data[6],rows(data[6])]]);
    for(const sheet of sheets){
        if(sheet.rows&&!tables.has(sheet.rows))tables.set(sheet.rows,rows(sheet.rows));
        for(const [,row] of sheet.inline??[])rows([row]);
        const pending=sheet.pending;
        if(Array.isArray(pending)&&pending[0]==='d'&&pending.length>1){
            const name=pending[1]==='.'?sheet.lastDeduction:pending[1];
            const origins=tables.get(sheet.rows);
            const realInput=pending.some(n=>Number.isInteger(n)&&(origins?.[n]&REAL));
            if(typeof name==='string'&&!usesSystem(name)&&!realInput){
                for(let i=2;i<pending.length;i++)if(typeof pending[i]==='string'){
                    try{pending[i]=formula(pending[i])}catch{/* Keep unfinished input. */}
                }
            }
            if(typeof pending[1]==='string')pending[1]=rename(pending[1]);
        }
        if(sheet.lastDeduction){
            if(!usesSystem(sheet.lastDeduction))sheet.lastFormula=formula(sheet.lastFormula);
            sheet.lastDeduction=rename(sheet.lastDeduction);
        }
    }
    if(record.hsTable)(record.hsTable.nativeRenames??=[]).push([id,newId]);
    if(record.favorites)record.favorites=record.favorites.map(rename);
    const proposals=new Map();
    for(const [name,origins] of inputs){
        const header=parser.parse(fresh[name][0]);
        let changed=false;
        header.nodes[0].nodes.forEach((premise,i)=>{
            // With mixed or absent evidence, leave the statement alone.
            if(origins[i]===PRIVATE&&substitute(premise,'sqrt',next))changed=true;
            if(origins[i]===REAL&&substitute(premise,next,'sqrt'))changed=true;
        });
        if(changed){
            proposals.set(name,fresh[name][0]);
            fresh[name][0]=parser.stringifyTight(header);
        }
    }
    // Do not trust the result of an old macro invocation: the statement
    // can have NO sqrt left after transitivity. Expand every affected
    // recording in an isolated system, then remove dependents of failures.
    const affected=propagate(new Set([...sources,...proposals.keys()]),consumers);
    if(affected.size===sources.length&&![...tables.keys()].some(list=>
        list.some(([,step])=>step&&usesSystem(step[0]))))return [];
    const codec=new SavesParser();
    // A conjunction can legitimately mention BOTH meanings. Let the
    // actual inference choose each occurrence. Never change the statement
    // unless erasing just this fresh distinction recovers it exactly.
    function sameOriginal(left,right){
        const a=ast.clone(left),b=ast.clone(right);
        substitute(a,next,'sqrt');substitute(b,next,'sqrt');
        return ast.equal(a,b);
    }
    function replay(){
        const fs=replaySystem(record,data);
        const corrected=new Map();
        const invalid=checkRecordings(fs,fresh,affected,(name,macro,result)=>{
            if(!sameOriginal(result,macro.conclusion))return false;
            ast.assign(macro.conclusion,result);
            corrected.set(name,parser.stringifyTight(macro.value));
            return true;
        });
        return {fs,invalid,corrected};
    }
    let {fs,invalid,corrected}=replay();
    // A caller cannot change the meaning required by the proof itself.
    // Revert failed proposals together and replay once, with no cached
    // derived rules from the first pass and no search over premise subsets.
    let retry=false;
    for(const name of invalid){
        if(proposals.has(name)){fresh[name][0]=proposals.get(name);retry=true}
        if(tryOriginalArguments(name))retry=true;
    }
    if(retry)({fs,invalid,corrected}=replay());
    for(const [name,header] of corrected)fresh[name][0]=header;
    function replayTable(list){
        fs.propositions=[];
        const changes=[];
        for(const row of list){
            try{
                const {value,from}=codec.deserializeProposition(row);
                if(!from){fs.addHypothese(value);continue}
                if(rules.atoms(from.deductionIdx).some(k=>invalid.has(k)))return false;
                const result=fs.propositions[fs.deduct(from)].value;
                if(ast.equal(result,value))continue;
                if(!sameOriginal(result,value))return false;
                changes.push([row,parser.stringifyTight(result)]);
            }catch{return false}
        }
        for(const [row,value] of changes)row[0]=value;
        return true;
    }
    for(const list of tables.keys()){
        if(replayTable(list))continue;
        const undo=tryOriginalArguments(list);
        if(undo&&!replayTable(list))undo();
    }
    return isolateRecordings(record,data,old,propagate(invalid,consumers));
}

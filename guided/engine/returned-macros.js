import {ASTParser} from './fs/astparser.js';
import {ASTMgr} from './fs/astmgr.js';
import {RuleParser} from './fs/metarule.js';
import {SavesParser} from './fs/savesparser.js';
import {filterShelf} from './library/rule-tree.mjs';
import {changedDefinition,installAlgebra} from './algebra/library.js';
import {macroDependencies,propagate} from './macro-dependencies.js';
import {guidedRealRules,restoreDecimals} from './number-definitions.js';

const parser=new ASTParser(),ast=new ASTMgr(),rules=new RuleParser();

function preserve(record,rows,old,invalid){
    const table=record.hsTable??={active:true};
    const book=table.classic??={index:0,sheets:[{id:'original',name:'推理表 1',input:'',rows}]};
    const commands=[];
    for(const id of invalid){
        const [formula,,steps]=old[id],conditions=parser.parse(formula).nodes[0].nodes;
        for(const premise of conditions)commands.push('hyp '+parser.stringifyTight(premise)+' $');
        steps.forEach(([rule,refs,args],i)=>commands.push(['d',rule,
            ...refs.map(n=>n<0?conditions.length+i+n:n),...args].join(' ')));
        commands.push('m '+id);
    }
    let id='old-macros';
    while(book.sheets.some(s=>s.id===id))id+='_';
    book.sheets.push({id,name:'未通过复核的旧宏',input:'',rows:[],originalCommands:commands.join('\n')});
}

// The native client can delete or redefine a rule referenced only by a
// recording carried outside its editable notebook. Verify those recordings
// in dependency order, even if no row currently invokes them.
export function checkRecordings(fs,records,affected,reconcile){
    const invalid=new Set(),done=new Set(),pending=new Set();
    function check(name){
        if(!affected.has(name)||done.has(name)||!records[name]?.[2])return;
        if(pending.has(name)){invalid.add(name);return}
        pending.add(name);
        try{
            for(const [rule] of records[name][2])for(const atom of rules.atoms(rule)){
                check(atom);
                if(invalid.has(atom)){invalid.add(name);return}
            }
            fs.expandMacroWithDefaultValue(name);
            const result=fs.propositions.at(-1).value,macro=fs.deductions[name];
            if(!ast.equal(result,macro.conclusion)&&!reconcile?.(name,macro,result))invalid.add(name);
        }catch{invalid.add(name)}
        finally{pending.delete(name);done.add(name)}
    }
    for(const name of affected)check(name);
    return invalid;
}

export function isolateRecordings(record,data,old,invalid){
    if(!invalid.size)return [];
    preserve(record,data[6],old,invalid);
    for(const name of invalid)delete data[4][name];
    data[5]=filterShelf(data[5],key=>!rules.atoms(key).some(k=>invalid.has(k)));
    return [...invalid];
}

// Replays may create derived rules. Each attempt gets its own system and
// no permissions, symbols or conclusions are published to the live desk.
export function replaySystem(record,data,rewards){
    const {fs}=new SavesParser().readSystem(JSON.stringify(data));
    const has=id=>record.mode==='creative'||record.global?.[0]?.some(k=>k===id||rewards?.get(k)?.name===id);
    restoreDecimals(fs,record.hsTable?.classic?.decimals,(has('dQn')?'Q':'')+(has('dRn')?'R':''));
    fs.fastmetarules='cvuqe><:#zZQR';
    if(record.hsTable?.algebra)installAlgebra({formalSystem:fs},record.hsTable.algebra);
    return fs;
}

// A new recording made under a deleted kit name can call ordinary
// recordings, and only the kit proofs actually present in the 1.0 file.
// Check the whole chain, including cycles, before accepting its header.
function replacementDependencies(fs,records,references,{reused,verified,restored}){
    const personal=new Set(reused),parked=new Set(restored);
    for(const name of personal){
        const body=records[name];
        if(!body?.[2]?.length)throw Error('原版宏 '+name+' 已被改动，找不到录制步骤。');
        if(!body[1]?.endsWith('*')&&!name.endsWith('x'))
            throw Error('原版宏 '+name+' 已被改动，重新保存会丢失这条规则。');
        for(const [step] of body[2])for(const id of references(step)){
            if(parked.has(id)||(fs.deductions[id]?.packaged&&!verified.has(id)))
                throw Error('原版宏 '+name+' 已被改动，原版中没有可调用的 '+id+'。');
            // Native symbol declarations and the two experimental axioms
            // are stored without steps. A personal helper must have a proof.
            if(Object.hasOwn(records,id)&&!/^d[cfv]|^(?:apn5x|asepx)$/.test(id))personal.add(id);
        }
    }
    return personal;
}

export function reviewReturnedMacros(record,review,rewards){
    if(!record.fs)return [];
    const {restored=[],reused=[]}=review??{};
    const data=JSON.parse(record.fs);
    if(data.length===5)data.splice(2,0,[],[]);
    const records=data[4],{references,users}=macroDependencies(records);
    // The meaning of a real definition can change in either direction.
    // Follow its callers regardless of the name given to the proof in 1.0.
    const affected=new Set(restored);
    for(const [rule,callers] of users)if(changedDefinition(rule)||guidedRealRules.has(rule))
        for(const name of callers)affected.add(name);
    if(!affected.size&&!reused.length)return [];
    propagate(affected,users);
    const fs=replaySystem(record,data,rewards);
    const personal=reused.length?replacementDependencies(fs,records,references,review):[];
    const invalid=checkRecordings(fs,records,new Set([...affected,...personal]));
    if(!invalid.size)return [];
    // Incompatible definitions and lost dependencies stay as notes.
    // A changed tool with no such dependency must prove its new statement.
    for(const name of invalid)if(!affected.has(name))
        throw Error('原版宏 '+name+' 已被改动，重新推导的结果与记录不符。请保留原件。');
    const removed=isolateRecordings(record,data,records,invalid);
    record.fs=JSON.stringify(data);
    return removed;
}

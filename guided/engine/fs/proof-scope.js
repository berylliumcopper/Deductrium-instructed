import {AssertionSystem} from './assertion.js';
import {ASTMgr} from './astmgr.js';
const ast = new ASTMgr();

// Workbench-only provenance. The native save format and proof terms stay
// unchanged. An inline proof may contain steps not individually unlocked.
// Inspecting a user macro may show the call, its parameters and result.
// Stop there, including when a metarule was applied to the kit theorem.
export function packaged(system,id){
    if(!id)return false;
    const atoms=[];
    system.getAtomDeductionTokens(id,atoms);
    return atoms.some(name=>system.deductions[name]?.packaged);
}
export function requireExpandable(system,id){
    if(packaged(system,id))throw Error('数系工具只展示公式、参数和引用。');
}
const origins = new WeakMap();
// Commands can be staged on a shallow copy of the table. Replace only the
// labelled wrapper so a rejected command never renames the live row.
export function nameProofRow(rows,index,name){
    const old=rows[index],next={...old};
    if(name)next.proofName=name;
    else delete next.proofName;
    if(origins.has(old))origins.set(next,origins.get(old));
    rows[index]=next;
}
export function inlineProof(trial,index) {
    const invocation=trial.propositions[index];
    const length=trial.propositions.length;
    trial.inlineMacroInProp(index);
    origins.set(trial.propositions[index],invocation);
    // An expanded call's conclusion is its final step, not its first.
    if(invocation.proofName)trial.propositions[index+trial.propositions.length-length].proofName=invocation.proofName;
}
export function saveOrigins(rows,codec) {
    const records=[];
    rows.forEach((row,index)=>{
        const origin=origins.get(row);
        if(origin)records.push([index,codec.serializeProposition(origin)]);
    });
    return records;
}
export function attachOrigins(rows,records,codec) {
    for(const [i,record] of records??[])if(rows[i])origins.set(rows[i],codec.deserializeProposition(record));
}

// Treat saved provenance as a hint only. Require the original call under
// current permissions, then compare the entire independently expanded proof.
export function replayInline(gui,trial,records,start,source,codec) {
    const scope=stageRules(trial,trial.propositions.slice());
    const call=codec.deserializeProposition(source);
    if(!call.from || !gui.unlockedMacro)return 0;
    replayRow(scope,call,name=>gui.getDeduction(name,scope));
    scope.fastmetarules='cvuqe><:#zZQR';
    inlineProof(scope,start);
    const count=scope.propositions.length-start;
    for(let i=start;i<start+count;i++){
        if(JSON.stringify(codec.serializeProposition(scope.propositions[i]))!==JSON.stringify(records[i]))return 0;
    }
    publishRules(trial,scope);
    trial.propositions=scope.propositions;
    return count;
}

// Recheck a saved command against the exact prefix of its own sheet. A macro
// name alone does not establish that its premises, binders and result agree.
export function replayRow(trial,{value,from},resolve=name=>trial.generateDeduction(name)) {
    const rows=trial.propositions, index=rows.length;
    if (!from) {
        if (rows.at(-1)?.from) throw Error('假设应放在推理步骤之前。');
        trial.addHypothese(value);
    } else {
        const {deductionIdx:name,conditionIdxs:inputs,replaceValues:args}=from;
        const rule=resolve(name);
        if (!rule) throw Error('当前无法使用规则「'+name+'」。');
        if (inputs.length!==rule.conditions.length || args.length!==rule.replaceNames.length ||
            !inputs.every(i=>Number.isInteger(i)&&i>=0&&i<index))
            throw Error('规则「'+name+'」的前提或参数不符。');
        trial.deduct(structuredClone(from));
    }
    if (rows.length!==index+1 || !ast.equal(rows[index].value,value))
        throw Error('按当前规则重算的结论与记录不同。');
}

// A rule application can recursively derive helpers. Resolve existing rules
// through the parent and collect only additions until the command succeeds.
// An ordinary deduction appends its conclusion only after its last check.
export function stageRules(system, propositions = system.propositions) {
    return Object.assign(Object.create(system), {
        propositions, deductions: Object.create(system.deductions),
        parsedRules: new Set(), checkingBinders: new Set()
    });
}

const symbols = ['consts', 'fns', 'verbs'];

// Definition checking must enumerate ALL existing rules, and temporarily
// extends the language. Views and definition trials own both dictionaries.
export function previewSystem(system, propositions) {
    const view = stageRules(system, propositions);
    view.deductions = {...system.deductions};
    view.assert = new AssertionSystem(view.deductions);
    for (const key of symbols) view[key] = view.assert[key] = new Set(system[key]);
    return view;
}

// Commands here can only add rules and symbols. Keep the live collections
// themselves intact for the shelf, other sheets and the assertion checker.
export function publishRules(system, trial) {
    Object.assign(system.deductions, trial.deductions);
    for (const name of trial.parsedRules) system.parsedRules.add(name);
    if (trial.assert !== system.assert) {
        for (const key of symbols) for (const name of trial[key]) system[key].add(name);
    }
}

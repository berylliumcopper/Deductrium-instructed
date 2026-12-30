import {groupRecords} from './group-records.js';
import {ASTParser} from './fs/astparser.js';
import {ASTMgr} from './fs/astmgr.js';
import {SavesParser} from './fs/savesparser.js';
import {previewSystem,publishRules,stageRules} from './fs/proof-scope.js';
import {RuleTree} from './library/rule-tree.mjs';

const parser=new ASTParser(),ast=new ASTMgr(),codec=new SavesParser();
const parse=text=>parser.parse(text);
// 1.0 saves only starred macros. Course rules must survive a round trip,
// but like native built-ins they are tools, not submissions in themselves.
const courseSource='课程引理*';
const definitions=new Map();
for(const entries of Object.values(groupRecords)){
    for(const [name,record] of entries){
        if(record[2])continue;
        const symbol=name.slice(2);
        definitions.set(symbol,{name,record,symbol,kind:name.startsWith('df')?'f':'prd'});
    }
}

// A solution worker receives only these verified textbook recordings, never
// the contents of a player's save. Definitions use the same native grammar.
export function lessonRecords(q){
    return q.fsSetup.flatMap(key=>groupRecords[key]);
}
function sameDefinition(fs,{name,record,symbol,kind}){
    const rule=fs.deductions[name];
    return rule&&!rule.steps?.length&&parser.stringifyTight(rule.value)===record[0]&&
        fs.fns.has(symbol)===(kind==='f')&&fs.verbs.has(symbol)===(kind==='prd')&&!fs.consts.has(symbol);
}
function define(trial,gui,key){
    const def=definitions.get(key.slice(2));
    if(sameDefinition(trial,def))return;
    const {kind,symbol,record}=def;
    if(trial.deductions[key]||trial.isDeclaredSymbol(symbol))
        throw Error('「'+symbol+'」已有不同定义。请先核对同名符号，原有定义已保留。');
    // Only the checked textbook record is installed here. A student's
    // meta command must never gain the ability to declare uppercase names.
    (kind==='f'?trial.fns:trial.verbs).add(symbol);
    codec.deserializeDeduction(key,trial,record);
    trial.isNameCanBeNewFnOrVerb(symbol);
    gui.validateDefinition?.(trial,symbol);
    if(!sameDefinition(trial,def))throw Error('「'+symbol+'」与本题需要的定义不同。');
}

// A returned save can contain an equivalent recording. Validate any
// differing proof body on a disposable table before reusing the name.
export function reusableLemma(fs,name,record){
    const prior=fs.deductions[name];
    if(!prior?.steps?.length||parser.stringifyTight(prior.value)!==record[0])return false;
    if(JSON.stringify(codec.serializeDeduction(prior).slice(2))===JSON.stringify(record.slice(2)))return true;
    try{
        const trial=stageRules(fs,[]);
        trial.expandMacroWithDefaultValue(name);
        return ast.equal(trial.propositions.at(-1).value,prior.conclusion);
    }catch{return false}
}

// Use the same collapsed native folders as the other creative topics.
const subjects=[
    ['#映射与函数值',['mapping']],
    ['#群的公理与逆元',['base','right','unit','unique','inverse']],
    ['#群中的方程与变换',['reverse']],
    ['#子群与陪集',['classes','criterion','subgroupDefinition','sub','subgroup']],
    ['#正规子群与陪集乘法',['normal','stable']],
    ['#同态与核',['hom','homUnit','homInv','kernelDefinition','fiber','injectiveDefinition','kernelSubset']],
    ['#群作用与稳定子',['action','samePoint']]
];
function arrange(shelf,additions,{creative,newChapter}){
    const records=[...shelf,...additions.keys()];
    if(!creative)return records;
    const tree=new RuleTree(records);
    const folder=(parent,title)=>parent.children.find(n=>n.children&&n.title===title);
    function create(parent,title){
        const node=tree.addFolder(parent,title);
        node.state='+';
        return node;
    }
    const prior=folder(tree.root,'#对称性和群论');
    if(!prior&&!newChapter)return records;
    const root=prior??create(tree.root,'#对称性和群论');
    for(const [title,batches] of subjects){
        const names=Array.from(additions).filter(([,batch])=>batches.includes(batch)).map(([name])=>name);
        if(!names.length)continue;
        const to=folder(root,title)??(newChapter?create(root,title):root);
        tree.move(names,to);
    }
    return tree.serialize();
}

// This is a display check, never a grant. A macro with the same name
// and a different statement must still show the conflict/reclaim entry.
const statements=new WeakMap();
export function courseBatches(gui){
    const fs=gui.formalSystem,shelf=new Set(gui.deductions);
    return Object.keys(groupRecords).filter(batch=>groupRecords[batch].every(([name,record])=>{
        if(!shelf.has(name))return false;
        const rule=fs.deductions[name];
        if(!rule)return false;
        if(!statements.has(rule))statements.set(rule,parser.stringifyTight(rule.value));
        return statements.get(rule)===record[0]&&(!record[2]?sameDefinition(fs,definitions.get(name.slice(2))):!!rule.steps?.length);
    }));
}

// No temporary commands on the active table. Check every definition against
// that table and the other sheets before publishing a single shared rule.
export function addCourseRules(q,gui,state={}){
    const fs=gui.formalSystem,trial=previewSystem(fs,fs.propositions);
    const additions=new Map(),omitted=new Set(),shelfNames=new Set(gui.deductions);
    const missing=name=>Error('先前移除了「'+name+'」。补领这组规则时会一并恢复。');
    let existing=0;
    for(const batch of q.fsSetup){
        for(const [name,record] of groupRecords[batch]){
            // A later grant reuses earlier batches. Do not put a deleted
            // rule back just because the learner finished another exercise.
            // Definitions also affect the meaning of symbols in statements.
            if(state.issued?.has(batch)&&!shelfNames.has(name)){
                if(!record[2])throw missing(name);
                omitted.add(name);
                continue;
            }
            if(!record[2])define(trial,gui,name);
            else if(trial.deductions[name]){
                if(!reusableLemma(trial,name,record))
                    throw Error('规则库中的「'+name+'」与课程引理不符。请先核对规则，原有证明已保留。');
            }else{
                for(const key of omitted){
                    if(record[2].some(([step])=>trial.getdependency(key,step)))throw missing(key);
                }
                const copy=structuredClone(record);
                copy[1]=courseSource;
                codec.deserializeDeduction(name,trial,copy);
            }
            if(!shelfNames.has(name))additions.set(name,batch);
            else existing++;
        }
    }
    const shelf=additions.size&&arrange(gui.deductions,additions,state);
    publishRules(fs,trial);
    if(shelf)gui.deductions.splice(0,gui.deductions.length,...shelf);
    return {added:additions.size,existing};
}

// Check the mathematical language of the statement, not which library of
// lemmas the learner used. This also covers e.g. map inside group.
function checkCourseDefinitions(q,fs){
    const seen=new Set();
    function visit(node){
        const def=node.type==='fn'&&definitions.get(node.name);
        if(def&&!seen.has(def)){
            seen.add(def);
            if(!sameDefinition(fs,def))throw Error('请先用「补领记号和引理」核对「'+def.symbol+'」的定义。');
            visit(fs.deductions[def.name].value);
        }
        node.nodes?.forEach(visit);
    }
    visit(parse(q.target));
}

// As for the native .prop pack, the player can apply any unlocked rule
// and record the result. Only the supplied rule itself is excluded.
export function checkCourseProof(q,table){
    checkCourseDefinitions(q,table.gui.formalSystem);
    return table.check(q,(_name,rule)=>rule.from!==courseSource);
}

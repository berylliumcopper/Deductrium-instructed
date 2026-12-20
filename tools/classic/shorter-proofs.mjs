import {universalConjunction} from './early-quantifiers.mjs';
import {shortenNaturals} from './shorter-naturals.mjs';
import {shortenSuccessor} from './shorter-successor.mjs';
import assert from 'node:assert/strict';
import {context} from '../fixtures/fs-fixtures.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {RuleParser} from '../../guided/engine/fs/metarule.js';
import {recordedRule} from '../../guided/solutions/classic-commands.mjs';
import {shorterSets} from './shorter-sets.mjs';
import {shortenTower} from './shorter-tower.mjs';
import {omegaBijectionSheets} from './omega-bijection.mjs';

const parser=new ASTParser(),rules=new RuleParser();
const print=value=>parser.stringifyTight(value);
const record=sheet=>recordedRule(sheet.commands.at(-1));

// Record only the lemmas actually cited by the final table. Look inside
// prefixes and both arguments of a composition, never in formula arguments.
function needed(parts,aliases){
    const required=new Set(),keep=[];
    function visit([op,...args]){
        if(args.length)return [op,...args.map(visit)];
        const name=aliases.get(op)??op;
        required.add(name);
        return [name];
    }
    for(let i=parts.length-1;i>=0;i--){
        const part=parts[i];
        if(i!==parts.length-1&&!required.has(record(part)))continue;
        const commands=part.commands.map(cmd=>cmd.replace(/^d (\S+)/,(_,name)=>
            'd '+rules.stringify(visit(rules.parse(name)))));
        keep.push({...part,commands});
    }
    return keep.reverse();
}

// A theorem with exactly the same ordered variables and conditions can be
// used under a prefix without changing either its inputs or the printed row.
const zfcRules=['.aext','.areg','.apair','.ainf','.apow','.aunion','.asep','.arepl','.achoice'];
const zfcStage=new Set([530,522,663,666,549,551,519,674,532,566,1711,542,609,613,616,618,668,671,646,555,559,565,567,572,573,575,576,578,579,598,594,596,581,1719,649,653,657]);
const filterStage=new Set([463,505,663,666,1711]);
function verify(q,parts,tools,requires){
    const gui=context(q,[...tools],null,true),fs=gui.formalSystem;
    if(requires.has(555)&&gui.deductions.includes('dX'))gui.addToDeductions('.Xi');
    if(gui.deductions.includes('d()pr')){
        if(requires.has(564))gui.addToDeductions('.Pr1');
        if(requires.has(565))gui.addToDeductions('.Pr2');
        if(gui.deductions.includes('.Xi')&&[555,559,564,565].every(n=>requires.has(n)))gui.addToDeductions('.X');
    }
    for(const part of parts){
        fs.propositions=[];
        const results=[];
        for(const cmd of part.commands){
            try{
                const [kind,name,...args]=cmd.split(' ');
                if(kind==='m'||kind==='mcpt'){
                    const id=recordedRule(cmd);
                    assert(id&&!/^[0-9<>acdempuv#.]/.test(id)&&!fs.deductions[id],id);
                    if(kind==='mcpt'){
                        assert(gui.metarules.includes('cpt'));
                        fs.metaCompleteTheorem(parser.parse(name),id,'元规则生成*');
                    }else{
                        assert(gui.unlockedMacro);
                        fs.addMacro(id,'录制*');
                    }
                    gui.addToDeductions(id);
                    part.statement=print(fs.deductions[id].value);
                    results.push('录得 '+part.statement);
                }else{
                    if(kind==='hyp'){
                        assert(gui.unlockedHyp);
                        fs.addHypothese(parser.parse(name));
                    }else{
                        const rule=gui.getDeduction(name);
                        assert(kind==='d'&&rule,'未取得 '+name);
                        const k=rule.conditions.length;
                        fs.deduct({deductionIdx:name,conditionIdxs:args.slice(0,k).map(Number),
                            replaceValues:args.slice(k).map(v=>parser.parse(v))});
                    }
                    results.push(print(fs.propositions.at(-1).value));
                }
                if(part.results)assert.equal(results.at(-1),part.results[results.length-1]);
            }catch(error){throw Error(q.sourceLine+' '+part.title+' p'+results.length+' '+cmd+' '+error);}
        }
        if(!part.results)part.results=results;
    }
    const expected=(q.kind==='d'?'录得 ':'')+print(parser.parse(q.target));
    assert.equal(parts.at(-1).results.at(-1),expected,'目标 '+q.sourceLine);
}

// A proof that grants generalization must be built without that rule.
// The old milestone for 437 already used it, so start with the direct proof.
export function conjunctionProof(q){
    const parts=universalConjunction();
    const ids=['.prop','1st','andor','hyp','iff','macro','mct','neg'];
    parts[0].tools=ids.map(t=>[t]);
    verify(q,parts,new Set(ids),new Set());
    return parts;
}

export function shortenClassic(q,original,source){
    const line=q.sourceLine;
    // These are reading dependencies, not unlock conditions.
    if(line===491){
        const [first,...rest]=original;
        return [{...first,requires:[...new Set([...(first.requires||[]),460])]},...rest];
    }
    const successor=shortenSuccessor(line,original,source);
    if(successor!==original)return successor;
    const arithmetic=shortenNaturals(line,original,source);
    if(arithmetic!==original&&line!==770&&!(line>=572&&line<=596))return arithmetic;
    if(!(line>=210&&line<=780||[1711,1719,1732].includes(line)))return original;
    const tools=new Set(arithmetic.flatMap(p=>(p.tools||[]).flat()));
    const requires=new Set(arithmetic.flatMap(p=>p.requires||[]));
    let parts=arithmetic;
    if(line===564||line===565)parts=[...source[559].slice(0,-1),original.at(-1)];
    parts=shorterSets(line,parts,tools,requires);
    // The full arithmetic pack is taught after this chapter. Keep the same
    // predecessor lemma as 566 so the continuous notebook reuses its recording.
    if(line===649){
        const [predecessor]=source[566];
        const name=record(predecessor);
        tools.delete('kit+*');
        tools.add('peano');
        tools.add('.zfc');
        for(const line of [555,564,565])requires.add(line);
        parts=[{...predecessor,title:'非零自然数有自然数前驱',why:'沿用前面证明过的前驱引理。要给非零的 x 找搭档，还需要知道这个前驱也属于自然数。'},
            ...omegaBijectionSheets().map(part=>({...part,commands:part.commands.map(cmd=>cmd.replace(/\.pred(?= |$)/,name))}))];
    }
    const system=context(q,[],null,true).formalSystem;
    const aliases=new Map(),choices=new Map();
    if(line===770){
        for(const t of parts[0].tools.flat())tools.add(t);
        tools.add('mcpt');
        const i=parts.findIndex(p=>record(p)==='bookNatTwoContradiction');
        assert(i>=0);
        parts.splice(i,2,{
            title:'把因子分类写成反证',
            why:'A 表示是自然数，B 表示存在一个自然数商，C、D 表示等于二、等于一。有了上表的三种情形，就不可能同时满足 A、B 而又排除 C、D。用 mcpt 检验这个逻辑步骤。',
            commands:['mcpt ($a>((~$b|$c)|$d))>~((($a&~$d)&~$c)&$b) bookTwoCases']
        },{
            title:'把分类结论代回因子条件',
            why:'先取出关于 x 的分类。< 消去刚生成的公式的唯一前件，四个命题字母都能从这一行读出，无需再输入。',
            commands:['d book770L33','d <bookTwoCases 0','m book770L35']
        });
    }
    function candidate(id,grant){
        choices.set(print(system.deductions[id].value),[id,grant]);
    }
    if(zfcStage.has(line))for(const id of zfcRules)candidate(id,'.zfc');
    if(filterStage.has(line))candidate('.filter','.filter');
    if(line===578)candidate('.+@N','kit+*');
    if(line===646)candidate('.pred','kit+*');
    if([649,657].includes(line))for(const rule of ['.Xi','.Pr1','.Pr2'])candidate(rule,null);
    for(const part of parts.slice(0,-1)){
        const match=choices.get(part.statement);
        if(!match)continue;
        const [id,grant]=match;
        if(grant)tools.add(grant);
        else requires.add(({'.Xi':555,'.Pr1':564,'.Pr2':565})[id]);
        aliases.set(record(part),id);
    }
    if(parts===arithmetic&&line!==770&&!aliases.size)return line===657?shortenTower(q,parts,verify):arithmetic;
    parts=needed(parts,aliases);
    for(const part of parts){delete part.tools;delete part.requires;}
    parts[0].tools=[...tools].sort().map(t=>[t]);
    if(requires.size)parts[0].requires=[...requires];
    verify(q,parts,tools,requires);
    return line===657?shortenTower(q,parts,verify):parts;
}

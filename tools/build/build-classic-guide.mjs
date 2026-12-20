import {introProof} from '../classic/shorter-intro.mjs';
import {conjunctionProof,shortenClassic} from '../classic/shorter-proofs.mjs';
import {factorial} from '../classic/shorter-naturals.mjs';
import {sectionForLine} from '../../guided/content/curriculum.mjs';
﻿import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {ASTMgr} from '../../guided/engine/fs/astmgr.js';
import {SavesParser} from '../../guided/engine/fs/savesparser.js';
import {openLegacyWorkspace} from '../../guided/engine/legacy-workspace.js';
import {walkthroughPacksFor,theoremPacks} from '../../guided/content/logic/theorem-packs.mjs';
import {classicProofTools,context,discover} from '../fixtures/fs-fixtures.mjs';
import {reconstruct} from '../classic/classic-derivation.mjs';
import {propositionalRecipes,propositionalExplanation} from '../classic/classic-propositional.mjs';
import {classicArithmetic,arithmeticSketch} from '../classic/classic-arithmetic.mjs';
import {classicSetRecipe,classicSetSketch} from '../classic/classic-set-recipes.mjs';
import {cartesianWalkthrough} from '../classic/classic-cartesian.mjs';
import {quantifierSketch} from '../classic/classic-quantifier-recipes.mjs';
import {setApplication} from '../classic/classic-set-applications.mjs';
import {infinitySketch} from '../classic/classic-infinity.mjs';
import {towerSketch} from '../classic/classic-tower.mjs';

const read=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const [catalog,fixtures,formal,sketches]=await Promise.all([
    read('../../guided/data/catalog.json'),read('../../guided/data/milestones.json'),read('../../guided/solutions/formal.json'),read('../fixtures/classic-lemma-sketches.json')
]);
const parser=new ASTParser(),ast=new ASTMgr();
// Candidate derivations are authoring input only. No player progress or
// pre-recorded rule is installed in the workspace that verifies a worksheet.
const source=openLegacyWorkspace(true);
const codec=new SavesParser();
for(const [name,sketch] of Object.entries(sketches))codec.deserializeDeduction(name,source.formalSystem,sketch);

const ruleNames={
    'd/\\':'d&','d\\/':'d|','d\\e':'dE','d\\c':'d<','d\\u':'dU','d\\i':'dI',
    dpow:'dPow',dunion:'dUnion','d\\x':'dX','./\\':'.&','./\\1':'.&1','./\\2':'.&2',
    '.\\/1':'.|1','.\\/2':'.|2',aext:'aExt',asep:'aSep',apair:'aPair',aunion:'aUnion',
    apow:'aPow',arepl:'aRepl',ainf:'aInf',areg:'aReg',achoice:'aChoice'
};
// Shape matching determines each old rule's replacement order. Replaying the
// result and checking the original target guards against notation changes.
const classic=text=>parser.parse(text.replace(/\b([A-WY])\b/g,(_,letter)=>letter.toLowerCase())
    .replace(/\b(pr1|pr2|pow|union)\(/g,(_,name)=>name[0].toUpperCase()+name.slice(1)+'(')
    .replaceAll('#sb(','#rp(').replaceAll('＼','\\'));
const tight=value=>parser.stringifyTight(value);
function bind(pattern,value,bindings){
    if(!value)return false;
    if(pattern.type==='replvar'&&pattern.name.startsWith('$')){
        if(!bindings.has(pattern.name))bindings.set(pattern.name,value);
        return ast.equal(bindings.get(pattern.name),value);
    }
    return pattern.type===value.type&&pattern.name===value.name&&
        (pattern.nodes?.length??0)===(value.nodes?.length??0)&&
        (!pattern.nodes||pattern.nodes.every((child,i)=>bind(child,value.nodes[i],bindings)));
}

function generate(q,packs,steps){
    const gui=context(q,packs),fs=gui.formalSystem,goal=parser.parse(q.target);
    const assumptions=q.kind==='d'?goal.nodes[0].nodes:[];
    const target=q.kind==='d'?goal.nodes[1].nodes[0]:goal;
    const commands=[],results=[];
    for(const hypothesis of assumptions){
        assert(gui.unlockedHyp);
        const text=tight(hypothesis);
        fs.addHypothese(parser.parse(text));
        commands.push('hyp '+text);results.push(tight(fs.propositions.at(-1).value));
    }
    function deduct(name,conditionIdxs,args){
        assert(gui.getDeduction(name),q.sourceLine+' 未取得 '+name);
        assert(args.every(arg=>!(/\s|##/.test(arg))),'第 '+q.sourceLine+' 题 '+name+' 含无法输入的参数 '+args.join(' '));
        fs.deduct({deductionIdx:name,conditionIdxs,replaceValues:args.map(arg=>parser.parse(arg))});
        commands.push(['d',name,...conditionIdxs,...args].join(' '));
        results.push(tight(fs.propositions.at(-1).value));
    }
    if(steps){
        const locals=new Map();
        function printable(arg){
            return arg.replace(/#[\w#$]*/g,token=>{
                if(!token.includes('##'))return token;
                if(!locals.has(token))locals.set(token,'#bookLocal'+(locals.size+1));
                return locals.get(token);
            });
        }
        for(const [name,refs,args] of steps){
            // Stored macros reserve ## for internal local names. The legacy
            // editor takes their single-# spellings when entering deductions.
            const values=args.map(arg=>tight(parser.parse(printable(arg))));
            deduct(name,refs,values);
        }
    }else{
        const parts=formal[q.sourceLine]?.sections;
        assert.equal(parts?.length,1);
        const part=parts[0];
        for(const [i,command] of part.commands.entries()){
            const [modern,...args]=command.split(/\s+/);
            if(modern==='hyp'||modern==='m')continue;
            const name=ruleNames[modern]??modern,rule=gui.getDeduction(name);
            assert(rule);
            const expected=classic(part.results[i]);
            const refs=args.slice(0,rule.conditions.length).map(id=>Number(id)-1);
            let matched=false;
            for(const indices of name==='mp'?[refs,[...refs].reverse()]:[refs]){
                const bindings=new Map();
                if(!bind(rule.conclusion,expected,bindings)||!rule.conditions.every((hyp,j)=>bind(hyp,fs.propositions[indices[j]]?.value,bindings)))continue;
                const replacements=rule.replaceNames.map((key,j)=>bindings.get(key)??classic(args[indices.length+j]));
                deduct(name,indices,replacements.map(tight));
                assert(ast.equal(fs.propositions.at(-1).value,expected));
                matched=true;
                break;
            }
            assert(matched);
        }
    }
    assert(ast.equal(fs.propositions.at(-1)?.value,target));
    if(q.kind==='d'){
        const name='guide'+q.sourceLine;
        assert(gui.unlockedMacro);
        fs.addMacro(name,'攻略*');
        assert(ast.equal(fs.deductions[name].value,goal));
        commands.push('m '+name);results.push('录得 '+tight(fs.deductions[name].value));
    }
    return [{title:'完成本题',commands,results,...(packs.length?{tools:packs.map(pack=>[pack])}:{})}];
}

const onlyFlag=process.argv.indexOf('--only');
const requested=onlyFlag<0?null:new Set(process.argv.slice(onlyFlag+1).filter(n=>/^\d+$/.test(n)).map(Number));
const selected=requested&&new Set(requested);
// Regenerate the original inputs needed by a selected shorter proof. The
// output on disk already contains shortcuts and no longer has these indices.
const dependencies=new Map([[555,[532]],[616,[530]],[649,[566]],
    [564,[559]],[565,[559]],[575,[572]],[753,[598]],[779,[598]],[780,[598,775,779]]]);
if(selected)for(const line of selected)for(const dep of dependencies.get(line)||[])selected.add(dep);
const building=q=>q.sourceLine<2785&&(!selected||selected.has(q.sourceLine));
// Number theory has a dedicated compiler. Keep its previously checked entries
// when rebuilding the independent logic and set-theory worksheets.
const publishedBook=await read('../../guided/content/classic-walkthroughs.json');
const output={...publishedBook},intro=new Set();
function prerequisiteSheets(names){
    const prerequisites=[];
    for(const [alias,value] of Object.entries(names||{})){
        const {line,rule}=typeof value==='number'?{line:value}:value;
        const prior=output[line];
        if(!prior)return;
        const end=rule?prior.findIndex(part=>part.commands.at(-1)==='m '+rule):prior.length-1;
        if(end<0)return;
        const worksheets=structuredClone(prior.slice(0,end+1));
        const last=worksheets.at(-1),recorded=rule||'bookInput'+line;
        if(!rule){
            const formula=last.results.at(-1);
            last.commands.push('m '+recorded);last.results.push('录得 ⊢'+formula);
        }
        worksheets[0].why='先准备「'+(rule?'非零自然数公倍数':'相邻两数的公因子')+'」这条引理。'+(worksheets[0].why||'');
        prerequisites.push({alias,recorded,worksheets});
    }
    return prerequisites;
}
for(const q of catalog.filter(q=>building(q)&&['p','d'].includes(q.kind))){
    if(process.argv.includes('--progress'))console.log('候选推导',q.sourceLine);
    if(q.sourceLine===555)continue;
    const ready=q.sourceLine===437?conjunctionProof(q):introProof(q);
    if(ready){output[q.sourceLine]=ready;intro.add(q.sourceLine);continue;}
    delete output[q.sourceLine];
    if(q.sourceLine===761){
        output[q.sourceLine]=factorial(q);
        continue;
    }
    const packs=walkthroughPacksFor(q);
    const steps=fixtures[q.sourceLine];
    if(steps){
        output[q.sourceLine]=generate(q,packs,steps);
        continue;
    }
    try{output[q.sourceLine]=generate(q,packs);continue;}catch{}
    const n=q.sourceLine;
    const logicPacks=n>=274?['.prop']:[];
    const logic=propositionalRecipes(q,logicPacks);
    if(logic){
        let parts=generate(q,logicPacks,logic.steps);
        if(logic.steps.length>=100){
            // Record reusable introduction/elimination rules once instead of
            // expanding their entire Hilbert derivation at every application.
            const withLemmas=reconstruct(q,source.formalSystem,logicPacks,logic.sketch);
            if(withLemmas&&withLemmas.reduce((sum,p)=>sum+p.commands.length,0)<parts[0].commands.length)parts=withLemmas;
        }
        parts.at(-1).why=propositionalExplanation(q);
        output[n]=parts;
        continue;
    }
    const arithmetic=classicArithmetic(q);
    if(arithmetic){
        const parts=arithmetic.worksheets??generate(q,arithmetic.packs,arithmetic.steps);
        if(arithmetic.worksheets)parts[0].tools=arithmetic.packs.map(p=>[p]);
        if(arithmetic.sections)parts[0].groups=arithmetic.sections;
        output[n]=parts;continue;
    }
    const sketch=classicSetSketch(q)||arithmeticSketch(q)||quantifierSketch(q)||setApplication(q)||infinitySketch(q)||towerSketch(q,source.formalSystem);
    if(sketch){
        const prerequisite=prerequisiteSheets(sketch.requiresNames);
        const rebuilt=prerequisite&&reconstruct(q,source.formalSystem,sketch.packs,sketch.steps,prerequisite);
        if(rebuilt){
            if(sketch.sections)rebuilt.at(-1).groups=sketch.sections;
            output[n]=rebuilt;continue;
        }
    }
    const setPacks=n<208?[]:n<399?['.prop']:['.prop','.1st'];
    const setProof=classicSetRecipe(q,setPacks);
    if(setProof)try{output[n]=generate(q,setPacks,setProof);continue;}catch(error){
        if(process.env.TRACE_GUIDE===String(n))console.warn(String(error));
    }
    const recovered=discover(q,source.formalSystem,packs);
    if(recovered)try{output[q.sourceLine]=generate(q,packs,recovered);continue;}catch{}
    const prepared=[...new Set([...packs,...(n>208?['.prop']:[]),...(n>398?['.1st']:[]),
        ...(n>505?['.zfc']:[]),...(n>722&&n<=794?['kit+*']:[])])];
    const rebuilt=reconstruct(q,source.formalSystem,prepared);
    if(rebuilt)output[n]=rebuilt;
}
// Work backwards from the goal. A formula already established on this sheet
// can be cited again; digit-shaped replacement terms must never be renumbered.
function compactWorksheet(sheet,arities){
    const end=sheet.commands.length-1;
    const recording=sheet.commands[end].startsWith('m ');
    const goal=recording?end-1:end;
    const rows=[],known=new Map(),keep=new Set();
    for(let i=0;i<=goal;i++){
        const tokens=sheet.commands[i].split(' '),formula=sheet.results[i];
        const hypothesis=tokens[0]==='hyp';
        const inputs=hypothesis?[]:tokens.slice(2,2+arities[i]).map(n=>rows[Number(n)].source);
        // Hypotheses are the formal inputs of the recorded rule, in this order.
        // Keep the last row explicit so it is still the statement being submitted.
        const source=hypothesis||i===goal?i:known.get(formula)??i;
        rows.push({tokens,inputs,source});
        if(hypothesis)keep.add(i);
        known.set(formula,source);
    }
    const pending=[goal];
    while(pending.length){
        const n=pending.pop();
        if(keep.has(n))continue;
        keep.add(n);pending.push(...rows[n].inputs);
    }
    if(keep.size===rows.length)return sheet;
    const indices=[...keep].sort((a,b)=>a-b),renumber=new Map(indices.map((n,i)=>[n,i]));
    const commands=indices.map(n=>{
        const {tokens,inputs}=rows[n];
        return inputs.length?[...tokens.slice(0,2),...inputs.map(j=>renumber.get(j)),...tokens.slice(2+inputs.length)].join(' '):sheet.commands[n];
    });
    const results=indices.map(n=>sheet.results[n]);
    if(recording){commands.push(sheet.commands[end]);results.push(sheet.results[end]);}
    const compact={...sheet,commands,results};
    if(sheet.groups){
        compact.groups=sheet.groups.flatMap((g,i)=>{
            const next=sheet.groups[i+1]?.start??rows.length;
            const first=indices.findIndex(n=>n>=g.start&&n<next);
            return first<0?[]:[{...g,start:first}];
        });
    }
    return compact;
}

// Document the permissions the printed commands actually use. Replaying the
// result with only this list catches both forgotten prerequisites and cycles.
function describeRequirements(q,parts){
    const extra=parts.flatMap(s=>(s.tools||[]).flat());
    const ruleSource=new Map(),opSource=new Map();
    const gui=context(q,extra,(id,rules,ops)=>{
        for(const rule of rules)ruleSource.set(rule,id);
        for(const op of ops)opSource.set(op,id);
    });
    const tools=new Set(),prereqs=new Set(),refs=new Set();
    const products={'.Xi':[555],'.Pr1':[564],'.Pr2':[565],'.X':[555,559,564,565]};
    const zfc=theoremPacks.find(p=>p.id==='.zfc').requires;
    for(const part of parts){
        delete part.tools;
        for(const line of part.commands){
            const [command,name]=line.split(' ');
            if(command==='hyp')tools.add('hyp');
            if(command==='m')tools.add('macro');
            if(command==='d')refs.add(name);
        }
    }
    function visit([op,...children]){
        if(children.length){
            tools.add(opSource.get(op)||op==='v'&&opSource.get('q'));
            children.forEach(visit);return;
        }
        tools.add(ruleSource.get(op));
        if(zfc[op]){tools.add(zfc[op]);tools.add('.zfc');}
        if(!ruleSource.has(op)){
            if(/^d\d+$|^\.\d+(?:@N|[+*]\d+)$/.test(op))tools.add('natop');
            if(/^\.[+-]\d+[+*-]/.test(op))tools.add('dZop');
            if(/^dZ[+-]?\d+$/.test(op))tools.add('dZn');
            for(const line of products[op]||[])prereqs.add(line);
        }
    }
    for(const name of refs)visit(gui.formalSystem.getDeductionTokens(name));
    let needed=[...tools].filter(Boolean);
    function runsWith(ids,compact=false){
        const workspace=context(q,ids,undefined,true),system=workspace.formalSystem;
        const revised=[];
        try{
            for(const part of parts){
                const arities=[];
                system.propositions=[];
                for(const [i,line] of part.commands.entries()){
                    const [cmd,name,...args]=line.split(' ');
                    if(cmd==='m'&&workspace.unlockedMacro){
                        system.addMacro(name,'攻略*');workspace.addToDeductions(name);
                    }else if(cmd==='hyp'&&workspace.unlockedHyp)system.addHypothese(parser.parse(name));
                    else if(cmd==='d'){
                        const rule=workspace.getDeduction(name);
                        if(!rule)return false;
                        const k=rule.conditions.length;
                        arities[i]=k;
                        system.deduct({deductionIdx:name,conditionIdxs:args.slice(0,k).map(Number),
                            replaceValues:args.slice(k).map(arg=>parser.parse(arg))});
                        if(tight(system.propositions.at(-1).value)!==part.results[i])return false;
                    }else return false;
                }
                if(compact)revised.push(part.commands.length>=50?compactWorksheet(part,arities):part);
            }
            if(compact)parts.splice(0,parts.length,...revised);
            return true;
        }catch{return false;}
    }
    // Some compound rules use a second metatheorem inside their derivation.
    // Its name need not appear as a prefix in the learner's input.
    if(!runsWith(needed,true)){
        // These candidate sheets contain only hyp, d and m. The automatic
        // prover bundles c and <, so allowing it in this fallback can hide
        // the smaller permission actually needed by a nested derivation.
        // Keep the existing permission selection for the integer chapters.
        const integers=['sets-int','arith-signed'].includes(sectionForLine.get(q.sourceLine));
        const other=classicProofTools(q,extra).filter(id=>!needed.includes(id)&&(integers||id!=='mcpt'));
        assert(runsWith([...needed,...other]),'无法用已解锁的规则重放第 '+q.sourceLine+' 题');
        let additional=other;
        function removeUnused(group){
            const trial=additional.filter(t=>!group.includes(t));
            if(runsWith([...needed,...trial]))additional=trial;
            else if(group.length>1){
                const mid=Math.floor(group.length/2);
                removeUnused(group.slice(0,mid));
                removeUnused(group.slice(mid));
            }
        }
        if(other.length)removeUnused(other);
        needed=needed.concat(additional);
        assert(runsWith(needed,true),'无法在所列权限下重放第 '+q.sourceLine+' 题');
    }
    parts[0].tools=needed.sort().map(t=>[t]);
    if(prereqs.size)parts[0].requires=[...prereqs];
}
for(const q of catalog)if(building(q)&&!intro.has(q.sourceLine)&&q.sourceLine!==555&&output[q.sourceLine]){
    if(process.argv.includes('--progress'))console.log('工具权限',q.sourceLine);
    describeRequirements(q,output[q.sourceLine]);
}
// Keep the input recipes immutable while selecting the published proofs.
const base={...output};
for(const q of catalog)if(building(q)&&!intro.has(q.sourceLine)&&q.sourceLine!==555&&base[q.sourceLine]){
    if(process.argv.includes('--progress'))console.log('连续攻略',q.sourceLine);
    output[q.sourceLine]=shortenClassic(q,base[q.sourceLine],base);
}
const cartesian=catalog.find(q=>q.sourceLine===555);
if(building(cartesian)){
    const parts=cartesianWalkthrough(cartesian,output[532]);
    describeRequirements(cartesian,parts);
    output[555]=parts;
}
const path=new URL('../../guided/content/classic-walkthroughs.json',import.meta.url);
// A build can take longer than an independent chapter rebuild. Merge only
// requested entries into the latest file, never the inputs of --only.
const published=JSON.parse(await readFile(path,'utf8'));
const lines=catalog.filter(q=>building(q)&&(!requested||requested.has(q.sourceLine))).map(q=>q.sourceLine);
const changed=lines.filter(n=>JSON.stringify(published[n])!==JSON.stringify(output[n]));
if(process.argv.includes('--verify')){
    assert.deepEqual(changed,[],'重新构建后有差异的题目');
}else if(changed.length){
    for(const n of changed){
        assert.deepEqual(published[n],publishedBook[n],'构建期间本题已被其他人修改 '+n);
        assert(output[n]?.length,'缺少原有攻略 '+n);
        published[n]=output[n];
    }
    await writeFile(path,JSON.stringify(published)+'\n');
}
console.log('Verified '+lines.filter(n=>output[n]).length+' classic formal walkthroughs');

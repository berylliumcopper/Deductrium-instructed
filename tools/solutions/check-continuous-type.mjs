import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ASTParser} from '../../guided/engine/tt/astparser.js';
import {Core} from '../../guided/engine/tt/core.js';
import {experiment} from '../../guided/engine/tools-for.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {sections as typeSections,lessonFor as typeLesson} from '../../guided/content/types/tt.mjs';
import {sections as formalSections,lessonFor as formalLesson} from '../../guided/content/logic/fs.mjs';
import {typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {continuousTypes,typeDefinitionName,typeReferences} from '../../guided/solutions/continuous-type.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';
import typePassages from '../../guided/solutions/passages/types.mjs';
import {selfGatedTools,verifyTypeSolutions} from './verify-type-solutions.mjs';

const get=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const catalog=get('../../guided/data/catalog.json');
const byLine=new Map(catalog.map(q=>[q.sourceLine,q]));
const full=Object.assign({},...typeSolutionFiles.map(name=>get('../../guided/solutions/types/'+name+'.json')));
const partial=get('../../guided/solutions/types/type-partials.json');
const record=(line,recipe=full[line])=>({line,q:byLine.get(line),recipe});
const library=buildLibrary(catalog,[...formalSections,...typeSections],formalLesson,typeLesson);
const solutions={...partial,...full};
for(const [line,sections] of Object.entries(get('../../guided/content/classic-walkthroughs.json'))){
    solutions[line]={sections,requires:sections.flatMap(part=>part.requires||[]),tools:sections.flatMap(part=>part.tools||[])};
}
const guide=buildContinuousGuide(library,get('../../guided/data/rewards.json'),solutions);
const ordered=guide.order.filter(line=>byLine.get(line).kind.startsWith('t')&&solutions[line])
    .map(line=>record(line,solutions[line]));
const commands=sections=>sections.flatMap(s=>s.commands);
const parser=new ASTParser(),declaration=command=>typeDefinitionName(parser.parse(command));
const byName=(rows,name)=>rows.find(row=>row.name===name);
const synthetic=(line,rows,{q={},requires=[],alsoProved,lemmaTarget}={})=>({
    line,q:{sourceLine:line,kind:'t',target:'nat',...q},
    recipe:lemmaTarget?{partialSections:[{commands:rows}],lemmaTarget,alsoProved,requires}:{sections:[{commands:rows}],requires}
});

function checkSynthetic(){
    assert.deepEqual(typeReferences('next := Ln:nat.fn n'),new Set(['nat','fn']));
    assert(!typeReferences('Lfn:nat.fn').has('fn'),'局部参数不应指向笔记中的同名定义');
    assert(!typeReferences('fn (Lfn:nat.fn)').has('fn'),'同一行存在局部同名参数时，不给整行的该名字加链接');
    const planned=continuousTypes([
        synthetic(1,['fn := Lx:nat.x','alias := fn','Fin := ind_nat (Lx:nat.U) False (Lx:nat.La:U.a+True)']),
        synthetic(2,['fn := Ly:nat.y','Pfn:nat,fn=fn']),
        synthetic(3,['alias := fn','alias 0']),
        synthetic(4,['Fin := ind_nat (Ln:nat.U) False (Ln:nat.La:U.a+True)'],{q:{kind:'t:=',name:':=Fin',target:'请定义 Fin'}}),
        synthetic(1410,['isolated := 0','fn := Lx:nat.x']),
        synthetic(5,['isolated := 0','isolated']),
        synthetic(7,['next := 0','fn 0']),
        synthetic(11,['refl 0'],{q:{target:'fn 0=0'},requires:[4]}),
        synthetic(8,['fn := Lx:nat.x','note := alias','note 0'],{lemmaTarget:'nat',alsoProved:[
            {lemmaTarget:'nat',partialSections:[{commands:['note := alias','note 0']}]}
        ]}),
        synthetic(9,['note := alias','note 0'],{lemmaTarget:'nat'})
    ]);
    const at=line=>planned.get(line);
    assert.deepEqual(commands(at(2).sections),['Pfn:nat,fn=fn']);
    assert.deepEqual(at(2).imports,[],'Bound names and unused omitted declarations are not imports');
    assert.deepEqual(at(3).imports,[{name:'alias',line:1}]);
    assert.deepEqual(at(4).sections,[]);
    assert.deepEqual(at(4).imports,[{name:'Fin',line:1}]);
    assert.equal(commands(at(1410).sections).length,2,'Isolated recipes retain their original declarations');
    assert.deepEqual(at(5).imports,[]);
    assert.deepEqual(at(7).imports,[{name:'fn',line:1}]);
    assert.deepEqual(at(11).imports,[{name:'fn',line:1},{name:'Fin',line:1}]);
    assert.deepEqual(commands(at(8).alsoProved[0].partialSections),['note 0']);
    assert.deepEqual(at(8).partialImports,[{name:'alias',line:1}]);
    assert.deepEqual(at(8).alsoProved[0].imports,[{name:'note',line:8}]);
    assert.deepEqual(commands(at(9).partialSections),['note 0']);
    assert.deepEqual(at(9).imports,[{name:'note',line:8}]);
    assert(!byName(at(1).exports,'isolated'));
    assert.throws(()=>continuousTypes([
        synthetic(1,['fn := Lx:nat.x']),synthetic(2,['fn := Lx:nat.succ x'])
    ]),/Incompatible type-guide declaration fn/);
    assert.throws(()=>continuousTypes([
        synthetic(1,['fn := Lx:nat.x']),synthetic(2,['fn := Ly:nat.y'])
    ]),/lost gate evidence/);
}

function checkCourse(){
    const plans=continuousTypes(ordered);
    const passed=new Set();
    for(const {line,q,recipe} of ordered){
        assert.deepEqual(selfGatedTools(q,recipe.tools||[],passed),[],line+' 提前使用了本题的奖励');
        if(!recipe.refutation&&recipe.sections?.length)passed.add(line);
    }
    // The trans2 tile can be reached through 1337 before proving 1305.
    // Pushout, on the other hand, is awarded only after 1305.
    const sphere=byLine.get(1305);
    assert.deepEqual(selfGatedTools(sphere,['ttrans2'],new Set()),['ttrans2']);
    assert.deepEqual(selfGatedTools(sphere,['ttrans2','ttpo'],new Set([1337])),['ttpo']);
    // Offsets refer to displayed rows, after shared definitions are omitted.
    // Inserting a lemma can leave a valid range pointing at the wrong proof.
    for(const [key,groups] of Object.entries(typePassages)){
        const [line,i]=key.split('.').map(Number);
        const rows=plans.get(line)?.sections[i]?.commands;
        assert(rows?.length,key+' 没有对应的类型表');
        assert.equal(groups[0][0],0);
        for(const [j,[start,title,why]] of groups.entries()){
            const end=groups[j+1]?.[0]??rows.length;
            assert(title&&why&&start<end&&end<=rows.length,key+' 分段越界');
        }
    }
    for(const [key,names] of [
        ['1305.2',['guideConstChange','guideCancelBack','groupFace']],
        ['1305.3',['divBaseLaw','guideNaturalQ1305','guideRoundSphereNew','guideConjComposite']],
        ['1350.4',['jnDepRefl','jnDpack','jnDround']],
        ['1350.5',['jnDiv','jnTip','jnTarget']],
        ['1356.8',['hzMarkBigInvData','hzMarkTopCancelFront','hzMarkSame','hzMarkIfFlat']],
        ['1356.9',['hzMarkConst','hzMarkBand','hzMarkWitness']],
        ['1582.9',['permApart','permInvRemains','permInsideLaw']]
    ]){
        const [line,i]=key.split('.').map(Number);
        const rows=plans.get(line).sections[i].commands;
        assert.deepEqual(typePassages[key].map(([start])=>declaration(rows[start])),names,key+' 讲解与引理错位');
    }
    for(const [example,general,forbidden] of [
        [1161,1162,['guideIdEquiv']],
        [1432,1536,['guideEquivInd','guideBiId','guideBiProp','guideEqFromFun']]
    ]){
        assert(guide.order.indexOf(example)<guide.order.indexOf(general));
        for(const row of commands(full[example].sections)){
            const refs=typeReferences(row);
            for(const name of forbidden)assert(declaration(row)!==name&&!refs.has(name),example+' 提前使用 '+name);
        }
    }
    // The last definition itself passes the gate. Keep its interpretation
    // with that row instead of asking for the same result a second time.
    for(const [line,name] of [
        [1644,'transportFunction'],[1484,'guideSameValue'],[1514,'guideCtrProof'],
        [1536,'guideBiProp'],[1580,'bkFinPow'],[1375,'bkSelectSetNo']
    ]){
        const last=plans.get(line).sections.at(-1);
        assert.equal(declaration(last.commands.at(-1)),name,line+' 应直接用最终定义验题');
        assert(last.why,line+' 缺少最终定义与目标的对照');
    }
    for(const [line,name,source] of [
        [809,'guideReject',993],
        [1100,'leafEquiv',1097],[1165,'emptyToFalse',1094],[1169,'emptyToFalse',1094],
        [1486,'guideSameValue',1484],[1432,'guidePairEq',1203],[1514,'guidePairEq',1203],
        [1453,'guidePairEq',1203],[1354,'guidePairPath',1203],[1356,'guidePairEq',1203],
        [1558,'bkTwoBits',1578],[1558,'permFinSet',1582],[1375,'bkBoolSet',1558],
        [1432,'guideIdEquiv',1162],[1432,'guideHas',1430],[1536,'guideProdProp',1432],
        [1500,'guideNoContraction',1367],[1507,'guideNoContr',1500],
        [1235,'zTranslate',1228],[1242,'zSwap',1228],[1229,'addZ_x_neg',1224],
        [1308,'guideCircleExtend',1286],[1558,'untruncProp',1431],
        [1572,'bkSumAssoc',1570],[1580,'bkNewInput',1578],
        [1286,'guideWalkZ',1260],[1282,'guideFiberEquiv',1286],
        [1359,'hzHopfWitness',1356],[1582,'bkFinMul',1574]
    ]){
        const plan=plans.get(line);
        assert.equal(byName(plan.imports,name)?.line,source);
        assert(commands(plan.sections).some(cmd=>typeReferences(cmd).has(name)),line+' 未实际使用 '+name);
    }
    let omitted=0;
    const notebook=new Map();
    for(const {line,q,recipe} of ordered){
        const plan=plans.get(line);
        assert(plan,'No plan for '+line);
        if(experiment(q)){
            assert.equal(plan.sections,recipe.sections);
            continue;
        }
        function replayRows(source,rows){
            assert(rows.length||q.kind==='t:=','Lost final evidence for '+line);
            let at=0;
            for(const row of source){
                const name=declaration(row);
                if(row!==rows[at]){
                    assert(name&&notebook.has(name),'Omitted non-redundant row '+line);
                    omitted++;
                    continue;
                }
                if(name){
                    assert(!notebook.has(name),'Continuous notebook conflict '+line+' '+name);
                    notebook.set(name,line);
                }
                at++;
            }
            assert.equal(at,rows.length,'Planned rows must be a subsequence');
        }
        if(recipe.sections?.length)replayRows(commands(recipe.sections),commands(plan.sections));
        else{
            assert.equal(plan.alsoProved.length,recipe.alsoProved?.length??0);
            const groups=[plan,...plan.alsoProved],originals=[recipe,...recipe.alsoProved||[]];
            for(const [i,group] of groups.entries()){
                replayRows(commands(originals[i].partialSections),commands(group.partialSections));
            }
        }
        for(const reference of plan.imports){
            assert.equal(reference.line,notebook.get(reference.name));
            assert.deepEqual(byName(plans.get(reference.line).exports,reference.name),reference);
        }
    }
    for(const [line,plan] of plans){
        for(const definition of plan.exports)assert.equal(notebook.get(definition.name),line,'Export was not shown '+definition.name);
    }
    assert(omitted>100);
    console.log('Verified '+plans.size+' course plans; '+omitted+' repeated definitions omitted');
}

async function browser(){
    const suites=[
        [1161,1162,1435,1430,1432,1536],
        [1569,1570,1572,1574,1578,1580],
        [1602,1606,1622,1625,1628,1630],
        [1423,1453,1459],
        // The ordinary proof establishes guideReject before the refutation
        // appendix reuses it. Replay all four in actual notebook order.
        [1423,993,809,807].sort((a,b)=>guide.positions.get(a)-guide.positions.get(b)),
        [1356,1359]
    ];
    for(const lines of suites){
        const stagePlan=continuousTypes(lines.map(line=>record(line)));
        const stages=lines.map(line=>({line,entry:{...full[line],sections:stagePlan.get(line).sections}}));
        const errors=await verifyTypeSolutions({},{
            continuousOrder:stages,
            report:(line,error)=>console.log((error?'FAIL ':'PASS ')+line+(error?' '+error:''))
        });
        assert.deepEqual(errors,{});
    }

}

checkSynthetic();
checkCourse();
if(process.argv.includes('--browser'))await browser();

// Exercise name lookup and the gates with every unrelated definition still
// present. Isolated experiments have their own restricted tool environments.
if(process.argv.includes('--notebook')){
    const stages=ordered.filter(({q})=>!experiment(q)).map(({line,recipe})=>{
        const {sections}=guide.records[line];
        assert(sections&&recipe.sections,'共用笔记只接受完整的证明或反证');
        return {line,entry:{...recipe,sections}};
    });
    const errors=await verifyTypeSolutions({},{
        continuousOrder:stages,report:(line,error)=>console.log(error?'FAIL '+line+' '+error:'PASS '+line)
    });
    assert.deepEqual(errors,{});
    console.log('Shared notebook accepted '+stages.length+' stages');
}

function minimalStages(only,mode){
    // Reconstruct the declaration closure for each checkpoint. This keeps the
    // kernel's earlier-definition order and avoids rechecking unrelated rows.
    const definitions=new Map(), stages=[];
    let standalone=0;
    for(const {line,q,recipe} of ordered){
        const plan=guide.records[line];
        const groups=recipe.sections?.length
            ? [{original:recipe,sections:plan.sections,imports:plan.imports}]
            : [recipe,...recipe.alsoProved||[]].map((original,i)=>{
                const shown=i?plan.alsoProved[i-1]:plan;
                return {original,sections:shown.partialSections,imports:i?shown.imports:plan.partialImports,
                    lemmaTarget:shown.lemmaTarget};
            });
        for(const {original,sections,imports=[],lemmaTarget} of groups){
            const required=new Set();
            function add(definition){
                if(required.has(definition))return;
                for(const dependency of definition.dependencies)add(dependency);
                required.add(definition);
            }
            for(const reference of imports){
                const definition=definitions.get(reference.name);
                assert.equal(definition?.line,reference.line,'Missing earlier workbench row '+reference.name+' for '+line);
                add(definition);
            }
            const prior=[...required].sort((a,b)=>a.index-b.index);
            const priorTools=[...new Set(prior.flatMap(definition=>definition.tools))];
            const displayed=commands(sections);
            const source=commands(lemmaTarget?original.partialSections:original.sections);
            if(!only||only.has(line)){
                const unchanged=!prior.length&&source.length===displayed.length&&source.every((row,i)=>row===displayed[i]);
                if(unchanged)standalone++;
                if(mode==='all'||(mode==='unchanged')===unchanged){
                    stages.push({line,lemmaTarget,resetNotebook:true,entry:{...original,priorTools,sections:[
                        {commands:prior.map(definition=>definition.command)},...sections
                    ]}});
                }
            }
            if(experiment(q))continue;
            for(const command of displayed){
                const ast=parser.parse(command),name=typeDefinitionName(ast);
                if(!name)continue;
                const dependencies=[...Core.getFreeVars(ast.nodes[1])].map(name=>definitions.get(name)).filter(Boolean);
                assert(!definitions.has(name),'Repeated workbench declaration '+name);
                definitions.set(name,{command,line,dependencies,index:definitions.size,tools:original.tools||[]});
            }
        }
    }
    return {stages,standalone};
}

async function browserAll(){
    const onlyAt=process.argv.indexOf('--only');
    const only=onlyAt<0?null:new Set(process.argv.slice(onlyAt+1).filter(arg=>/^\d+$/.test(arg)).map(Number));
    const mode=process.argv.includes('--changed')?'changed':process.argv.includes('--unchanged')?'unchanged':'all';
    const {stages,standalone}=minimalStages(only,mode);
    assert(stages.length,'No matching type-guide stages');
    console.log('Replaying '+stages.length+' native '+mode+' stages; '+standalone+' collected match their standalone recipes');
    let passed=0;
    // Each minimal stage already starts a clean notebook and reinstalls all
    // referenced definitions. Release detached editors between large stages.
    const errors={};
    let batch=[],size=0;
    async function flush(){
        if(!batch.length)return;
        Object.assign(errors,await verifyTypeSolutions({},{continuousOrder:batch,report:(line,error)=>{
            if(!error)passed++;
            console.log((error?'FAIL ':'PASS ')+line+(error?' '+error:''));
        }}));
        batch=[];size=0;
    }
    for(const stage of stages){
        const rows=commands(stage.entry.sections).length;
        if(size+rows>250||rows>=80)await flush();
        batch.push(stage);size+=rows;
        if(rows>=80)await flush();
    }
    await flush();
    console.log('Native continuous stages accepted '+passed+' / '+stages.length);
    assert.deepEqual(errors,{});
}

if(['--all','--changed','--unchanged'].some(flag=>process.argv.includes(flag)))await browserAll();

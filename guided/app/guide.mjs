import {suffix} from '../mode.mjs';
import {recordedRule} from '../solutions/classic-commands.mjs';
import {packById,packsFor,packTerms} from '../course/pack-access.mjs';
import {mass} from './mass.mjs';
import {typeReferences} from '../solutions/continuous-type.mjs';
import {numberNotes,numberMeaning} from '../solutions/number-notes.mjs';
import {localTypes} from '../solutions/notebook-local-types.mjs';
import {typeReadings} from '../solutions/notebook-types.mjs';
import {numberStages} from '../solutions/number-outline.mjs';
import {passages,passageRanges} from '../solutions/passages/index.mjs';
import {hopfPanel} from '../solutions/passages/hopf.mjs';
import {mfChoiceDemo} from '../solutions/passages/choice.mjs';
import {loadGuide} from '../solutions/catalog.mjs';
import {lemmaDerivation} from '../solutions/lemma-proof.mjs';
import {proofPlans} from '../solutions/proof-plan.mjs';
import {tacticFor,tacticPanel} from './tactic-guide.mjs';
import {courseReadings,readingDetails} from '../course/readings.mjs';
import {explorationFor} from '../content/explorations.mjs';
import {hasProofTool,initialTools,proofSources,requiredProofTools,visibleTools} from '../course/proof-unlocks.mjs';
import {allTolls,tollsFor,tolls} from '../course/economy.mjs';
import {classicLemmaReading,sharedRuleLabel} from '../solutions/classic-lemma-readings.mjs';
import {experiment} from '../engine/tools-for.mjs';
import {RuleParser} from '../engine/fs/metarule.js';
import {questionStatement} from '../content/statements/statements.mjs';

const byId=id=>document.getElementById(id);
const timeoutHelp='默认时限是每行 10 秒。整份笔记用时更久也没关系。若某行超时，点报错旁的「修改超时」，在「存档与设置」里调高「类型层单行验算时限」，再点「重试未通过的行」。';
const el=(tag,text,cl)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cl)n.className=cl;return n};
function link(text,url){const a=el('a',text);a.href=url;return a}
const to=line=>'#q-'+line;
let guide,active,questions;
const searchTerms=new Map();
const ruleParser=new RuleParser();
const ruleNames=([name,...children])=>children.length?children.flatMap(ruleNames):[name];
const title=q=>q.title||q.target;
const questionLink=q=>link(title(q),to(q.sourceLine));
function questionReferences(text,element){
    if(!text)return text;
    const pattern=/(?:教材\s*(\d{2,4})(?!\d)\s*题?|第\s*(\d{2,4})\s*题|(?<![\p{L}\p{N}])(\d{2,4})(?=\s*(?:录下|发放|的\s*(?:编码|第[一二]坐标|引理|结论|证明|book(?:Input)?\d|guide\d|b[A-Z]\w+))))/gu;
    let start=0,display='';
    for(const match of text.matchAll(pattern)){
        const [,book,number,source]=match;
        const question=questions.get(Number(book||number||source));
        if(!question)continue;
        const before=text.slice(start,match.index);
        if(element)element.append(before,'「',questionLink(question),'」');
        else display+=before+'「'+title(question)+'」';
        start=match.index+match[0].length;
    }
    const remaining=text.slice(start);
    if(element)element.append(remaining);
    return display+remaining;
}
const coverageOf=q=>explorationFor(q)?'explore':guide.records[q.sourceLine]?.complete?'steps':guide.records[q.sourceLine]?.partialSections?.length?'partial':'idea';
const toolTitles={
    '1st':'一阶逻辑量词与公理',progL:'进度页',dL:'推理工作台',type:'类型层',
    ttsimplEq:'等式简写',ttsimplFn:'函数箭头简写',dU:'并集记号',dPow:'幂集记号',
    'd{|@}':'像集记号','d{@|}':'筛选集记号',macro:'录制推理宏',hyp:'引入假设',
    sysrule:'系统函数的化简规则','ifft-EU':'在唯一存在量词内替换',
    mcvt:'条件概括元定理',mvt:'概括元定理',mdt:'演绎元定理',
    iff:'互推记号',mifft:'互推替换元定理','add-mul':'自然数加法与乘法',mcpt:'命题逻辑自动推理',
    natop:'自然数常量与自动计算',ttindBool:'布尔消去规则 ind_Bool',
    ttindeq:'相等消去规则 ind_eq',ttindSum:'和类型消去规则 ind_Sum',
    ttindFalse:'空类型消去规则 ind_False',ttindTrue:'单位类型消去规则 ind_True',
    ttindProd:'积类型消去规则 ind_Prod',ttindnat:'自然数归纳规则 ind_nat',
    ttindS1:'圆周归纳规则 ind_S1',ttindS2:'球面归纳规则 ind_S2',
    ttcode_S1:'圆周路径的编码族 code_S1',ttpseudoeqv:'等价的另一种定义 naiveqv',
    ttNW:'自然数的 W 类型表示 NW',ttransC:'常值类型族的传输规则 transconst',
    ttLiftU:'宇宙提升 LiftU',
};
function toolTitle(tool){
    const name=packById.get(tool)?.title||toolTitles[tool];
    if(name)return name;
    const raw=guide.rewards.find(r=>r.name===tool)?.title||'';
    const label=raw.replace(/^解锁\s*/,'').split(/解锁|提示|即[：，]|[。\n，]|并拆除/)[0].trim();
    return /[\u3400-\u9fff]/u.test(label)&&!/地图|闸门|门后|斜对面|奖励方块|教材\s*\d/u.test(label)
        ?label:tolls.find(gate=>gate.grants?.includes(tool))?.title||'前置工具';
}
const sourceHref=({line,name})=>to(line)+'/def/'+encodeURIComponent(name);
const definedName=cmd=>recordedRule(cmd)||/^([^\s:]+)\s*:=/.exec(cmd)?.[1];
const definingParts=new Map();
const sectionsOf=r=>r.sections||[r,...r.alsoProved||[]].flatMap(item=>item.partialSections||[]);
const isFormal=q=>q.kind==='p'||q.kind==='d';
const place=({formal,i,j,row})=>formal
    ?'第 '+(i+1)+' 表 · '+(row==null?'第 '+(j+1)+' 条命令':'p'+row)
    :'第 '+(i+1)+' 段 · 第 '+(j+1)+' 行';

// Use the actual recording row, even when m is followed by a fresh p0.
// A table's title and the exercise's goal can both differ from this rule.
function partsFor(line){
    if(!definingParts.has(line)){
        const map=new Map(),formal=isFormal(questions.get(line));
        for(const [i,part] of sectionsOf(guide.records[line]).entries()){
            for(const [j,cmd] of part.commands.entries()){
                const name=definedName(cmd);
                if(!name||map.has(name))continue;
                const reading=!formal&&typeReadings.get(name);
                const signature=formal?part.results?.[j]?.replace(/^录得\s+/,''):reading?.signature??localTypes.get(name);
                const label=formal?(numberMeaning(name)||sharedRuleLabel(name,signature)):reading?.meaning;
                const topic=label||passages(line,i,part).findLast(group=>group.start<=j)?.title||part.title;
                const meaning=questionReferences(/[\u3400-\u9fff]/.test(topic)&&!/^引理 \d+$/.test(topic)?topic:title(questions.get(line)));
                map.set(name,{name,line,formal,i,j,meaning,signature,cmd});
            }
        }
        definingParts.set(line,map);
    }
    return definingParts.get(line);
}
function originOf(name,line=active.sourceLine){
    const local=partsFor(line).get(name);
    if(local)return local;
    const origin=guide.records[line].imports?.find(ref=>ref.name===name);
    return origin&&partsFor(origin.line).get(name);
}
const calledRules=cmd=>cmd.startsWith('d ')?new Set(ruleNames(ruleParser.parse(cmd.split(' ',2)[1]))):[];
function firstUses(q,recipe){
    const uses=new Map(),formal=isFormal(q);
    for(const [i,part] of sectionsOf(recipe).entries()){
        let row=0;
        for(const [j,cmd] of part.commands.entries()){
            if(formal&&recordedRule(cmd)){
                if(cmd.startsWith('m '))row=0;
                continue;
            }
            for(const name of formal?calledRules(cmd):typeReferences(cmd)){
                if(!uses.has(name))uses.set(name,{formal,i,j,row});
            }
            row++;
        }
    }
    return uses;
}
function searchable(q,s){
    if(!searchTerms.has(q.id)){
        const r=guide.records[q.sourceLine]||{},words=[s.title,title(q),q.statement,q.target,r.insight,...packsFor(q).flatMap(packTerms)];
        const tactic=tacticFor(q,r);
        if(q.sourceLine===657)words.push('全局选择函数','mf','pick','dfpick');
        if(tactic)words.push('证明助手',tactic.title,...tactic.steps.flat());
        for(const item of [...r.imports||[],...r.exports||[]]){
            const source=partsFor(item.line).get(item.name);
            words.push(item.name,source?.meaning,source?.signature);
        }
        for(const lemma of [r,...r.alsoProved||[]]){
            words.push(lemma.lemmaTarget);
            for(const [i,part] of (lemma.sections||lemma.partialSections||[]).entries()){
                const rule=part.commands.map(recordedRule).find(Boolean);
                words.push(questionReferences(part.title),part.statement,sharedRuleLabel(rule,part.statement),
                    ...passages(q.sourceLine,i,part).map(g=>questionReferences(g.title)));
                for(const cmd of part.commands){
                    const name=definedName(cmd);if(name)words.push(name);
                }
            }
        }
        searchTerms.set(q.id,words.join(' ').toLowerCase());
    }
    return searchTerms.get(q.id);
}
function index(){
    const chapter=byId('chapter').value,term=byId('find').value.trim().toLowerCase();
    const filter=byId('coverage').value;
    const nav=byId('index');nav.replaceChildren();
    let n=0,complete=0,unfinished=0,explorations=0,lastKey,group,lastAppendix;
    for(const line of guide.order){
        const q=questions.get(line),s=guide.library.sectionMap.get(q.section);
        const step=guide.stepByLine.get(line),status=coverageOf(q);
        const matches=filter==='tactics'?tacticFor(q,guide.records[line]):!filter||filter===status;
        if(chapter&&chapter!==s.chapter||!matches||term&&!searchable(q,s).includes(term))continue;
        const appendix=step?'':status==='explore'?'探索题':'仍缺完整证明的题目';
        if(appendix&&appendix!==lastAppendix)nav.append(el('h3','附录 · '+appendix));
        const key=appendix+'/'+s.id;
        if(key!==lastKey){
            group=el('details');group.open=Boolean(term)||filter==='tactics';
            group.append(el('summary',s.title));nav.append(group);lastKey=key;
        }
        const a=questionLink(q);
        if(q===active){a.setAttribute('aria-current','true');group.open=true;}
        group.append(a);n++;lastAppendix=appendix;
        if(status==='steps')complete++;else if(status==='explore')explorations++;else unfinished++;
    }
    byId('count').textContent=n?'找到 '+n+' 题 · '+[complete&&('完整证明 '+complete),unfinished&&('待补 '+unfinished),explorations&&('探索题 '+explorations)].filter(Boolean).join(' · '):'没有找到题目，可以试试公式里的一个符号。';
}
// Keep a displayed route as a conjunction of groups. Flattening the
// groups is useful only for indexing which pages mention the tool.
function proofList(lines,any=false){
    const row=el('li');
    lines.forEach((line,i)=>row.append(i?(any?' 或 ':'、'):'',questionLink(questions.get(line))));
    return row;
}
function proofConditions(route){
    const groups=route.requirements||route.lines.map(n=>({lines:[n]}));
    const list=el('ul',null,'requirements');
    const row=el('details',null,'proof-access');
    const alternatives=groups.some(g=>g.lines.length>1);
    row.append(el('summary',alternatives?'免费取得 · 每组至少通过一题':'免费取得 · 通过以下练习'));
    if(alternatives){
        const lines=groups.flatMap(g=>g.lines);
        if(new Set(lines).size<lines.length)row.append(el('small','同一道题只需通过一次，可同时满足多组条件。'));
        for(const g of groups)list.append(proofList(g.lines,true));
    }else list.append(proofList(groups.map(g=>g.lines[0])));
    row.append(list);
    return row;
}
function purchaseConditions(gate,alternative){
    const {after=[],afterAny=[],requirements=[]}=gate;
    const list=el('ul',null,'requirements');
    if(gate.requires)list.append(el('li','先取得'+toolTitle(gate.requires)));
    for(const group of requirements)list.append(proofList(group.lines,true));
    if(after.length||afterAny.length||gate.instead||gate.insteadToll){
        const row=proofList(after);
        if(after.length>1)row.prepend('全部通过　');
        for(const line of afterAny)row.append(row.childNodes.length?' 或 ':'',questionLink(questions.get(line)));
        if(gate.instead)row.append(' 或取得'+toolTitle(gate.instead));
        if(gate.insteadToll)row.append(' 或已支付「'+allTolls.find(t=>t.sourceLine===gate.insteadToll).title+'」');
        list.append(row);
    }
    if(gate.approaches){
        const paths=el('ol',null,'requirements');
        for(const path of gate.approaches)paths.append(proofList(path));
        const row=el('li','另选一条支路，完成该支路的全部练习');
        row.append(paths);list.append(row);
    }
    const price=(alternative?'也可花 ':'花 ')+mass(gate.cost,3)+' 购买';
    if(!list.childElementCount)return el('div',price);
    const box=el('details',null,'purchase-access');
    box.append(el('summary',price+' · 须满足以下条件'),list);
    return box;
}
function requirementSection(q,recipe){
    const list=el('ul',null,'requirements'),toolList=el('ul',null,'requirements');
    const add=(name,content)=>{const li=el('li');li.append(name,content);list.append(li)};
    const entrance=guide.library.prerequisites.get(q.section)||[];
    const definitions=guide.library.namedInputs.get(q.id)||[];
    const deps=new Set([...entrance.map(id=>guide.library.byId.get(id)?.sourceLine),...definitions.map(q=>q.sourceLine),...(recipe.requires||[])]);
    for(const line of deps)if(line!==q.sourceLine&&questions.has(line))add('先完成　',questionLink(questions.get(line)));
    for(const gate of tollsFor(q))add('练习入口　',gate.title+'（'+mass(gate.cost,3)+'）');
    const step=guide.stepByLine.get(q.sourceLine);
    const tools=visibleTools([...new Set([...requiredProofTools(q),...(recipe.tools||[]).flat(Infinity)])]);
    for(const tool of tools){
        const li=el('li',toolTitle(tool));
        const pack=packById.get(tool);
        const routes=pack?(pack.route?[pack.route]:[]):proofSources.filter(r=>r.tools.includes(tool));
        const gates=pack?[pack.fee||pack.shortcut].filter(Boolean):allTolls.filter(g=>g.grants.includes(tool));
        const origin=guide.origins.find(o=>hasProofTool(tool,id=>id===o.id));
        if(origin?.line&&origin.line!==q.sourceLine&&origin.number<=(step?.number??Infinity)){
            li.append('　攻略在 ',questionLink(questions.get(origin.line)),origin.purchase?' 前购买':' 后取得');
        }
        for(const route of routes)li.append(proofConditions(route));
        for(const gate of gates)li.append(purchaseConditions(gate,routes.length>0));
        toolList.append(li);
    }
    if(!list.childElementCount&&!toolList.childElementCount)return;
    const box=el('details',null,'course-gates');box.append(el('summary','进入本题需要哪些工具和练习'));
    if(list.childElementCount)box.append(list);
    if(toolList.childElementCount){
        const details=el('details');details.append(el('summary','所需工具及取得方法（'+toolList.childElementCount+'）'),toolList);box.append(details);
    }
    return box;
}
function originLink(ref){
    const a=link('',sourceHref(ref));
    a.className='reference-origin';
    a.append(el('strong',ref.meaning),el('span',place(ref),'reference-place'),el('code',ref.name));
    a.title=(ref.formal?'回看录制命令':'回看定义')+' · '+title(questions.get(ref.line))+' · '+place(ref);
    return a;
}
// Render a declaration in its own notebook, without changing the active
// question or adding the surrounding exercise to the proof.
const noteCache=new Map();
function renderLemma(container,ref){
    const units=lemmaDerivation(ref,line=>sectionsOf(guide.records[line]),originOf);
    const last=units.pop(),sections=new Map(units.map(u=>[u.source,null]));
    const earlier=el('details',null,'lemma-prerequisites');
    function localLink(source,label=source.name){
        if(!sections.has(source))return el('span',label);
        const b=el('button',label,'lemma-mention');
        b.title='在这里看证明 · '+source.meaning;
        b.onclick=()=>{
            const groupWasOpen=earlier.open;
            openPanel(earlier);
            const target=sections.get(source);
            const wasOpen=target.open;
            openPanel(target);
            const heading=target.firstElementChild;
            heading.focus({preventScroll:true});
            heading.scrollIntoView({block:'start'});
            const back=target.querySelector('.lemma-back');
            back.hidden=false;
            back.onclick=()=>{
                back.hidden=true;
                if(!wasOpen)target.open=false;
                if(!groupWasOpen)earlier.open=false;
                b.focus({preventScroll:true});
                b.scrollIntoView({block:'center'});
            };
        };
        return b;
    }
    function show(box,{source,part,start,commands,deps}){
        const {line,formal,i,j}=source;
        const context={line,link:localLink};
        const fragment={...part,commands,results:part.results?.slice(start,j+1)};
        const notes=passages(line,i,part);
        const here=formal?notes.filter(g=>g.start>=start&&g.start<=j).map(g=>({...g,start:g.start-start})):[];
        if(formal&&line>=2785){
            const r=guide.records[line];
            if(!noteCache.has(line))noteCache.set(line,numberNotes(r.sections,r.imports));
            fragment.rowNotes=noteCache.get(line)[i].slice(start,j+1);
        }
        const reading=notes.findLast(g=>g.start<=j);
        const next=notes.find(g=>g.start>j);
        const single=(next?.start??part.commands.length)-(reading?.start??0)===1;
        const why=formal?(here.length===1?here[0].why:part.why||classicLemmaReading(part.statement)?.[1])
            :single?(reading?.why||part.why):null;
        if(why)box.append(el('p',questionReferences(why),'table-why'));
        if(deps.length){
            const citations=el('div',null,'lemma-cites');
            citations.append('直接用到');
            for(const r of deps){
                const link=localLink(r,r.meaning);
                link.append('　',el('code',r.name));
                citations.append(link);
            }
            box.append(citations);
        }
        appendCommands(box,fragment,formal,here,context);
    }
    if(units.length){
        earlier.append(el('summary','按证明顺序补看 '+units.length+' 条前置引理与定义'));
        onExpand(earlier,()=>{
            for(const unit of units){
                const {source}=unit;
                const panel=el('details',null,'lemma-prerequisite');
                panel.dataset.lemma=source.name;
                const heading=el('summary',source.meaning);
                heading.append('　',el('code',source.name));
                const back=el('button','回到引用处','copy lemma-back');
                back.hidden=true;
                panel.append(heading,back);
                sections.set(source,panel);
                onExpand(panel,()=>{
                    if(source.signature)panel.append(el('code',source.signature,'lemma-signature'));
                    show(panel,unit);
                });
                earlier.append(panel);
            }
        });
        container.append(earlier);
    }
    show(container,last);
}

function referenceEntry(ref,use,line){
    const item=el('li',null,'reference-entry');
    const proof=el('details',null,'lemma-proof');
    proof.dataset.lemma=ref.name;
    const heading=el('summary');
    heading.append(el('strong',ref.meaning),'　',el('code',ref.name,'lemma-name'),el('span','展开证明','lemma-show'),el('span','收起证明','lemma-hide'));
    const formula=el('code',ref.signature||ref.cmd,'reference-formula');
    const label=ref.formal?'录制式':ref.signature?'类型':'定义';
    const long=formula.textContent.length>120;
    if(!long)heading.append(formula);
    proof.append(heading);
    onExpand(proof,()=>{
        const body=el('div',null,'lemma-body');
        if(long)body.append(el('code',formula.textContent,'lemma-signature'));
        renderLemma(body,ref);
        proof.append(body);
    });
    item.append(proof);
    if(long){
        const more=el('details',null,'long-signature');
        more.append(el('summary','展开完整'+label),formula);item.append(more);
    }
    const links=el('div',null,'name-links');
    const origin=link('',sourceHref(ref));
    origin.className='reference-origin';
    origin.append('查看原文 · ',el('span',place(ref),'reference-place'));
    origin.title=title(questions.get(ref.line))+' · '+ref.meaning;
    links.append(origin);
    if(use){
        const a=link('本题首次调用 · '+place(use),to(line)+'/use/'+use.i+'/'+use.j);
        a.className='reference-use';links.append(a);
    }else if(line!=null)links.append(el('small','题面或验题需要保留这个定义','reference-use'));
    item.append(links);
    return item;
}
function sourceGroups(q,recipe,bySource){
    const box=el('div',null,'sources'),uses=firstUses(q,recipe);
    const count=[...bySource.values()].reduce((n,names)=>n+names.size,0);
    const long=count>6;
    const intro=el('p',bySource.size+' 道前题，共 '+count+' 条。'+(long?'展开题名后，点引理名就能在本页看证明。':'点引理名就能在本页看证明。'),'reference-intro');
    box.append(intro);
    const groups=[];
    for(const from of guide.order){
        if(!bySource.has(from))continue;
        const source=questions.get(from),names=bySource.get(from);
        const group=el(long?'details':'div',null,'source-group');
        const heading=el(long?'summary':'h3');
        const layer=isFormal(source)?'推理层':'类型层';
        heading.append(el('small',layer),long?title(source):questionLink(source),el('small',names.size+' 条'));
        const list=el('ul'),entries=[];
        for(const name of names){
            const ref=partsFor(from).get(name);
            if(!ref)continue;
            const node=referenceEntry(ref,uses.get(name),q.sourceLine);
            entries.push({node,text:[title(source),name,ref.meaning,ref.signature].join(' ').toLowerCase()});
            list.append(node);
        }
        group.append(heading,list);
        if(long)group.append('查看整题　',questionLink(source));
        groups.push({group,entries});
    }
    if(long){
        const search=el('input',null,'reference-filter'),status=el('small');
        search.type='search';search.placeholder='在这些引用中搜索题名、用途、公式或名字';
        search.setAttribute('aria-label','筛选本题引用');status.setAttribute('role','status');
        search.oninput=()=>{
            const term=search.value.trim().toLowerCase();
            let found=0;
            for(const {group,entries} of groups){
                if(term&&group.dataset.wasOpen==null)group.dataset.wasOpen=String(group.open);
                for(const {node,text} of entries){
                    node.hidden=!text.includes(term);
                    if(!node.hidden)found++;
                }
                group.hidden=entries.every(({node})=>node.hidden);
                group.open=term?!group.hidden:group.dataset.wasOpen==='true';
                if(!term)delete group.dataset.wasOpen;
            }
            status.textContent=term?(found?'匹配 '+found+' 条':'没有匹配的引用'):'';
        };
        box.append(search,status);
    }
    box.append(...groups.map(x=>x.group));
    return box;
}
let plans;
function upstreamSection(line,bySource){
    const path=el('details',null,'reference-path');
    path.append(el('summary','按攻略顺序查看上游证明（含间接引用）'),
        el('p','只需保留本题用到的规则和定义，无须做完列出的每道题。解锁条件见下方的工具和练习。'));
    onExpand(path,()=>{
        const sources=new Map();
        // The continuous plan follows individual rules and declarations.
        // Appendix articles have no such plan. Offer reading links only.
        const plan=(plans??=proofPlans(guide)).get(line);
        if(plan){
            for(const unit of plan.units){
                if(unit.line===line)continue;
                if(!sources.has(unit.line))sources.set(unit.line,[]);
                const name=unit.name||unit.sheet?.commands.map(recordedRule).find(Boolean);
                const ref=partsFor(unit.line).get(name);
                if(ref)sources.get(unit.line).push(ref);
            }
        }else{
            function visit(from){
                for(const item of guide.records[from]?.imports||[]){
                    if(item.line===from||sources.has(item.line))continue;
                    sources.set(item.line,[]);visit(item.line);
                }
            }
            visit(line);
        }
        const list=el('ol',null,'requirements');
        for(const from of guide.order.filter(n=>sources.has(n))){
            const li=el('li'),refs=sources.get(from);
            li.append(questionLink(questions.get(from)),bySource.has(from)?'（本题直接引用）':'');
            if(refs.length){
                const group=el('details');
                group.append(el('summary',refs[0].formal?'用到 '+refs.length+' 张表':'用到 '+refs.length+' 个定义'));
                onExpand(group,()=>{
                    const entries=el('ul');
                    entries.append(...refs.map(ref=>referenceEntry(ref)));
                    group.append(entries);
                });
                li.append(group);
            }
            list.append(li);
        }
        path.append(list);
    });
    return path;
}
function notebookSection(q,recipe){
    const box=el('section',null,'notebook'),line=q.sourceLine,step=guide.stepByLine.get(line);
    box.append(el('h2','本题用到的定理与定义'));
    const bySource=new Map();
    for(const item of recipe.imports||[]){
        if(item.line===line)continue;
        if(!bySource.has(item.line))bySource.set(item.line,new Set());
        bySource.get(item.line).add(item.name);
    }
    if(bySource.size){
        box.append(sourceGroups(q,recipe,bySource),upstreamSection(line,bySource));
    }else box.append(el('p',recipe.complete||recipe.partialSections?'本题需要写的命令都在本页。':'这道题的分析可以独立阅读。'));
    if(step?.purchases.length){
        box.append(el('h3','做题前要付的推理素'));
        const list=el('ul',null,'requirements');
        for(const purchase of step.purchases){
            const item=el('li',purchase.title+'　'+mass(purchase.cost,3));
            if(purchase.approach){
                const path=el('details',null,'reference-path');
                path.append(el('summary','本攻略采用的两条解锁支路'));
                for(const [label,lines] of [['逆否与分类讨论',purchase.after],['另一条路线，本攻略依次通过',purchase.approach]]){
                    const row=el('p',label+'　');
                    lines.forEach((n,i)=>row.append(i?'、':'',questionLink(questions.get(n))));
                    path.append(row);
                }
                item.append(path);
            }
            if(!purchase.approach){
                const gate=allTolls.find(g=>g.id===purchase.id);
                const used=new Set(purchase.after);
                for(const {lines} of gate.requirements||[]){
                    const done=lines.find(n=>guide.positions.get(n)<guide.positions.get(line));
                    if(done)used.add(done);
                }
                if(used.size){
                    const branch=el('details',null,'reference-path');
                    branch.append(el('summary','攻略采用的购买条件'));
                    const row=el('div');
                    [...used].sort((a,b)=>guide.positions.get(a)-guide.positions.get(b))
                        .forEach((n,i)=>row.append(i?'、':'',questionLink(questions.get(n))));
                    branch.append(row);
                    item.append(branch);
                }
            }
            list.append(item);
        }
        box.append(list,el('p','从新档按本攻略做题、只支付入口和工具费用，到这里付款前会有 '+step.balanceBefore.toLocaleString('zh-CN')+' µg。'));
    }
    const access=guide.route.appendixAccess.get(line);
    const missing=access?.toolSources.filter(({tool})=>visibleTools([tool]).length)||[];
    if(missing.length){
        const note=el('div',null,'note');
        note.append('做完连续攻略后，复现本页全部代码还缺以下工具。');
        const list=el('ul');
        for(const {tool,exercises} of missing){
            const li=el('li',toolTitle(tool));
            for(const n of new Set(exercises.flat()))li.append('　完成 ',questionLink(questions.get(n)),' 后取得');
            list.append(li);
        }
        note.append(list);box.append(note);
    }
    const gates=requirementSection(q,recipe);if(gates)box.append(gates);
    return box;
}
function keepSection(line){
    const uses=guide.consumers.get(line);
    if(!uses?.size)return;
    const box=el('details',null,'keep-notes');
    box.append(el('summary','以后还会用到的定理与定义（'+uses.size+' 条）'));
    const list=el('ul',null,'requirements');
    for(const [name,lines] of uses){
        const li=el('li'),next=lines[0],ref=partsFor(line).get(name);
        li.append(originLink(ref),'　下次用在 ',questionLink(questions.get(next)));list.append(li);
    }
    box.append(list);return box;
}
async function copy(text,code,status){
    try{await navigator.clipboard.writeText(text);status.textContent='已复制';}
    catch{const r=document.createRange();r.selectNodeContents(code);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);status.textContent='已选中，可按 Ctrl+C 复制。';}
}
const commandPageSize=50;
function proofPart(part,i,total,formal,longProof){
    const box=el('details',null,'proof-part');box.open=!longProof&&(total===1||i===0);
    const notes=passages(active.sourceLine,i,part);
    const reading=formal&&classicLemmaReading(part.statement);
    const rule=formal&&part.commands.map(recordedRule).find(Boolean);
    const caption=rule&&sharedRuleLabel(rule,part.statement);
    let heading=part.title;
    if(/^引理 \d+$/.test(heading))heading=caption||reading?.[0]||(notes.length===1&&notes[0].title)||part.statement||part.title;
    if(heading==='完成本题'&&notes.length===1)heading=notes[0].title;
    box.append(el('summary',(i+1)+'　'+questionReferences(heading)));
    if(longProof&&rule)box.firstElementChild.append(' ',el('code',rule,'proof-name'));
    const goal=part.statement||(formal&&active.sourceLine>=2785&&part.results?.at(-1)?.replace(/^录得 /,''));
    if(goal&&part.rowNotes&&rule?.endsWith('Given')&&goal.length>120){
        const full=el('details',null,'full-rule');
        full.append(el('summary','展开含全部前提的录制式'),el('p',goal,'target'));
        box.append(el('p',part.results.at(-2),'target'),full);
    }else if(goal)box.append(el('p',goal,'target'));
    const why=notes.length===1?notes[0].why:part.why||reading?.[1];
    if(why)box.append(el('p',questionReferences(why),'table-why'));
    onExpand(box,()=>appendCommands(box,part,formal,notes));
    return box;
}
// History restoration can open a lazy table and its command pages in the
// same turn. Native toggle follows asynchronously and must not mount twice.
const loaders=new WeakMap();
function onExpand(box,render,unload){
    const load=()=>{
        if(!box.open||!loaders.has(box))return;
        loaders.delete(box);render();
    };
    loaders.set(box,load);load();
    box.addEventListener('toggle',()=>{
        if(box.open)load();
        else if(unload){unload();loaders.set(box,load);}
    });
}
function definitionLink(ref,newTab=true){
    const a=link(ref.name,sourceHref(ref));
    if(newTab){a.target='_blank';a.rel='noopener';}
    const source=ref.line===active.sourceLine?'本题':title(questions.get(ref.line));
    a.title=ref.meaning+'\n'+source+' · '+place(ref)+(newTab?'（另开一页）':'');
    return a;
}
function outlineText(why){
    const p=el('p');
    let start=0;
    for(const {0:name,index} of why.matchAll(/\bb[A-Z]\w+/g)){
        const source=originOf(name);
        if(!source)continue;
        p.append(why.slice(start,index),definitionLink(source));
        start=index+name.length;
    }
    p.append(why.slice(start));
    return p;
}
function formalCode(pre,cmd,context){
    if(!cmd.startsWith('d '))return;
    // Keep prefixes such as vv and punctuation in composed metarules
    // outside the link. RuleParser decides which leaves are notebook names.
    const token=cmd.split(' ',2)[1];
    let start=0,cursor=0;
    for(const name of ruleNames(ruleParser.parse(token))){
        const at=token.indexOf(name,cursor);
        if(at<0)continue;
        cursor=at+name.length;
        const ref=originOf(name,context?.line);
        if(!ref)continue;
        if(!start)pre.replaceChildren();
        pre.append(cmd.slice(start,at+2),context?context.link(ref):definitionLink(ref,false));
        start=cursor+2;
    }
    if(start)pre.append(cmd.slice(start));
}
function typeCode(pre,cmd,context){
    const refs=typeReferences(cmd);
    const decl=definedName(cmd);
    let start=0;
    const linked=new Set();
    for(const {0:name,index} of cmd.matchAll(/[\p{L}\d_']+/gu)){
        if(index===0&&name===decl){
            pre.replaceChildren(el('strong',name));
        }else{
            if(!refs.has(name)||linked.has(name))continue;
            const ref=originOf(name,context?.line);
            if(!ref)continue;
            if(!start)pre.replaceChildren();
            pre.append(cmd.slice(start,index),context?context.link(ref):definitionLink(ref));
            linked.add(name);
        }
        start=index+name.length;
    }
    if(start)pre.append(cmd.slice(start));
}
function appendCommandRows(box,part,formal,start,end,tableRow,context){
    let steps=el('ol');steps.start=start+1;
    for(let j=start;j<end;j++){
        const cmd=part.commands[j];
        const row=el('li'),pre=el('pre',cmd,'step-code'),button=el('button','复制','copy'),status=el('span',null,'copy-result');
        row.dataset.command=String(j);
        status.setAttribute('role','status');button.onclick=()=>copy(cmd,pre,status);
        if(formal){
            if(recordedRule(cmd)){
                row.className='record-step';
                row.append(el('small','第 '+(j+1)+' 条命令 · 录制规则','record-place'));
                if(cmd.startsWith('m '))tableRow=0;
            }
            else row.value=tableRow++;
        }
        if(formal)formalCode(pre,cmd,context);
        else typeCode(pre,cmd,context);
        const note=part.rowNotes?.[j];
        if(note){
            const cue=el('div',note.text,'step-meaning');
            if(note.source){
                const ref=partsFor(note.source.line??context?.line??active.sourceLine).get(note.name);
                if(ref)cue.append('　',context?context.link(ref):definitionLink(ref));
                if(!context&&note.supply!=null)cue.append('　由表 '+(note.supply+1)+' 的 p'+j+' 提供');
            }
            row.append(cue);
        }
        row.append(pre,button,status);
        if(part.results?.[j]&&!(note&&cmd==='hyp '+part.results[j]))row.append(el('div',part.results[j],'line-result'));
        if(!context&&!formal&&j===part.commands.length-1){
            const record=guide.records[active.sourceLine],tactic=tacticFor(active,record);
            if(tactic&&part===record.sections.at(-1))row.append(tacticPanel(tactic,copy));
        }
        steps.append(row);
    }
    box.append(steps);
}
function appendCommands(box,part,formal,notes,context){
    const count=part.commands.length;
    if((formal&&count>1)||count>commandPageSize){
        const b=el('button',formal?'复制本表命令':'复制本段代码','copy'),status=el('span',null,'copy-result');
        const all=el('pre',null,'step-code');all.hidden=true;
        b.onclick=async()=>{
            const text=part.commands.join('\n');
            try{await navigator.clipboard.writeText(text);status.textContent='已复制';all.hidden=true;}
            catch{
                all.textContent=text;all.hidden=false;
                const range=document.createRange();range.selectNodeContents(all);
                const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
                status.textContent='已选中整表，可按 Ctrl+C 复制。';
            }
        };
        box.append(b,status,all);
    }
    // Passage offsets are editorial data. Never lose a definition link or
    // render a command twice if a shortened proof has stale offsets.
    if(notes.length&&(notes[0].start!==0||notes.some(({start},i)=>
        !Number.isInteger(start)||start>=count||i&&start<=notes[i-1].start))){
        box.append(el('p','分段位置与当前证明不符，以下按顺序列出全部命令。','note'));
        notes=[];
    }
    if(notes.length<2){appendCommandRows(box,part,formal,0,count,0,context);return;}
    const folded=count>commandPageSize;
    for(const {start,end,firstRow,range,title,why} of passageRanges(part,formal,notes)){
        const page=el(folded?'details':'div',null,folded?'passage command-page':'passage');
        const heading=el(folded?'summary':'h3');
        heading.append(el('span',range,'row-range'),' ',questionReferences(title));
        page.append(heading);
        if(folded){
            // Readers should be able to follow the entire argument without
            // opening every list of commands. Only the rows are lazy.
            const explanation=el('span',null,'passage-why');
            if(context)explanation.textContent=questionReferences(why);else questionReferences(why,explanation);
            heading.append(explanation);
            page.dataset.start=String(start);
            page.dataset.end=String(end);
            onExpand(page,()=>appendCommandRows(page,part,formal,start,end,firstRow,context),()=>page.querySelector('ol')?.remove());
        }else{
            const explanation=el('p',null,'passage-why');
            if(context)explanation.textContent=questionReferences(why);else questionReferences(why,explanation);
            page.append(explanation);
            appendCommandRows(page,part,formal,start,end,firstRow,context);
        }
        box.append(page);
    }
}
function openPanel(box){
    if(!box)return;
    box.open=true;
    loaders.get(box)?.();
}
function revealCommand(box,j,cited=false,openTactic=false){
    if(!box)return;
    openPanel(box.closest('.proof-tables'));openPanel(box);
    const page=[...box.querySelectorAll('.command-page')].find(p=>+p.dataset.start<=j&&j<+p.dataset.end);
    openPanel(page);
    const row=box.querySelector('[data-command="'+j+'"]');
    if(!row)return;
    const panel=openTactic&&row.querySelector('.tactic-recipe');
    if(panel){
        panel.open=true;
        panel.querySelector('summary').focus({preventScroll:true});
        panel.scrollIntoView({block:'start'});
        return;
    }
    if(cited)row.classList.add('cited-definition');
    row.tabIndex=-1;row.focus({preventScroll:true});
    // A recorded rule can include several screens of hypotheses. Keep the
    // command itself in view below the return bar, even on a narrow screen.
    const barHeight=byId('citation-bar').offsetHeight;
    const tall=row.getBoundingClientRect().height>innerHeight-2*barHeight;
    row.scrollIntoView({block:tall?'start':'center'});
    if(tall)window.scrollBy(0,-barHeight-8);
}
function downloadSheets(q,recipe){
    const button=el('button','下载本题分表命令','copy');
    button.onclick=()=>{
        const lines=[title(q),questionStatement(q)];
        if(recipe.imports?.length){
            lines.push('','先在笔记中保留以下规则');
            for(const {name,line} of recipe.imports){
                const ref=partsFor(line).get(name);
                lines.push(name+'　'+title(questions.get(line))+'　'+place(ref)+'　'+ref.meaning,ref.signature);
            }
        }
        lines.push('','每表从空表开始，只粘贴命令行。录制规则后保留笔记，另开下一表。');
        for(const [i,part] of recipe.sections.entries()){
            lines.push('','表 '+(i+1)+'　'+questionReferences(part.title),questionReferences(part.why)||'');
            for(const group of passageRanges(part,true,passages(q.sourceLine,i,part))){
                lines.push(group.range+'　'+questionReferences(group.title)+'。'+questionReferences(group.why));
            }
            for(const [j,note] of (part.rowNotes||[]).entries()){
                if(note?.supply!=null)lines.push('p'+j+'　'+note.text+'　'+note.name+'（表 '+(note.supply+1)+' 的 p'+j+'）');
            }
            lines.push('',...part.commands);
        }
        const url=URL.createObjectURL(new Blob(['\ufeff',lines.join('\r\n')],{type:'text/plain;charset=utf-8'}));
        const file=link('',url);
        file.download=title(q).replace(/[<>:"/\\|?*]/g,'-')+'.txt';
        file.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    };
    return button;
}
function appendProof(proof,parts,formal,showConclusion=false){
    if(formal&&active.sourceLine>=2785&&parts.length){
        const recipe=guide.records[active.sourceLine];
        const rowNotes=numberNotes(parts,recipe.imports);
        parts=parts.map((part,index)=>({...part,rowNotes:rowNotes[index]}));
        proof.append(downloadSheets(active,{...recipe,sections:parts}));
        if(parts.some(part=>part.commands.some(cmd=>/Given|ForAll|bSplit/.test(cmd)))){
            const help=el('details');
            help.append(el('summary','为什么有些引理要录两张表？'),
                el('p','第一张表只解决眼前的数学问题。假设里可能有整条全称命题，它们是前面已经证明的引理。以 Given 结尾的规则会把这些前提一并记住。'),
                el('p','第二张表从空表开始，逐条调出那些引理，补齐刚才的前提。比如要证明两个整数的积仍是整数，先用数对的乘法公式，再用 > 把 a、b 都是整数这个条件移到箭头左边。两个 v 分别概括 a 和 b。'),
                el('p','命题逻辑包的 .&m1 把 (A∧B)→C 写成 A→(B→C)。有更多条件时，bSplit3 等规则接着拆。录下的 bZmulForAllAB 表示对任意 a、b，若 a∈Z 且 b∈Z，就有 ab∈Z。以后用 bIn2 依次给出这条全称命题和两个整数的成员证明，就能得到乘积属于 Z。'),
                el('p','看到 hyp，先看行旁的说明。标有「已证引理」的前提会在后面的表里补齐。点规则名可以另开一页看它的证明，当前页仍停在读到的位置。'));
            proof.append(help);
        }
    }
    const count=parts.reduce((sum,part)=>sum+part.commands.length,0);
    if(!formal&&(count>3||guide.records[active.sourceLine].imports?.length)){
        proof.append(el('p','粗体是这一行定义的名字。点代码里带下划线的名字可另开一页，回看它第一次出现的定义。','code-key'));
    }
    // A single table already has collapsible passages. Avoid wrapping its
    // outline in two more closed panels.
    const longProof=parts.length>1&&(parts.length>8||count>120||parts.some(part=>part.commands.length>commandPageSize));
    const tables=longProof?el('details',null,'proof-tables'):proof;
    const boxes=parts.map((part,i)=>proofPart(part,i,parts.length,formal,longProof));
    const tactic=tacticFor(active,guide.records[active.sourceLine]);
    if(tactic){
        const jump=el('button','用证明助手推导最后一行 · '+tactic.trace.length+' 步','tactic-jump');
        jump.onclick=()=>revealCommand(boxes.at(-1),parts.at(-1).commands.length-1,false,true);
        proof.append(jump);
    }
    if(longProof){
        if(showConclusion){
            const final=parts.at(-1);
            const main=el('div',null,'proof-conclusion');
            let stages=(final.groups||[]).map(group=>({...group,table:boxes.at(-1)}));
            if((!stages.length||formal)&&parts.length>1&&parts.length<=8&&parts.every(part=>part.why&&!/^引理 \d+$/.test(part.title))){
                stages=parts.map((part,i)=>({title:part.title,why:part.why,start:0,table:boxes[i]}));
            }
            const numbers=parts.some(part=>/^m (?:b[A-Z]|book28)/.test(part.commands.at(-1)));
            if(numbers&&!stages.length){
                stages=numberStages(parts).map(stage=>({...stage,start:0,table:boxes[stage.index]}));
            }
            if(stages.length){
                const outline=el('ol');
                for(const group of stages){
                    const item=el('li'),jump=el('button',questionReferences(group.title),'copy');
                    jump.onclick=()=>revealCommand(group.table,group.start);
                    item.append(jump,numbers?outlineText(questionReferences(group.why)):el('p',questionReferences(group.why)));
                    outline.append(item);
                }
                main.append(outline);
            }else if(final.why)main.append(el('p',questionReferences(final.why)));
            const jump=el('button',formal?'查看推出题目结论的命令':'查看给出题目所求的代码','copy');
            jump.onclick=()=>revealCommand(boxes.at(-1),final.commands.length-1);
            if(final.commands.length)main.append(jump);
            proof.append(main);
        }
        tables.append(el('summary',(formal?'按验证顺序查看推导表':'按验证顺序查看代码')+'（'+parts.length+' 段，'+count+' 条命令）'));
        proof.append(tables);
    }
    tables.append(...boxes);
    if(!formal||parts.length<2)return;
    const recorded=new Map();
    parts.forEach((part,i)=>{
        let nextRow=0;
        for(const [j,cmd] of part.commands.entries()){
            if(recordedRule(cmd)){recorded.set(recordedRule(cmd),i);if(cmd.startsWith('m '))nextRow=0;continue;}
            const rowNumber=nextRow++;
            if(!cmd.startsWith('d '))continue;
            for(const name of calledRules(cmd)){
                const source=recorded.get(name);
                if(source===undefined)continue;
                const jump=el('button','看这条引理怎样用于第 '+(i+1)+' 表的 p'+rowNumber,'copy');
                jump.onclick=()=>followCitation(jump,to(active.sourceLine)+'/use/'+i+'/'+j);
                boxes[source].querySelector('summary').after(jump);recorded.delete(name);
            }
        }
    });
}
// Store paths within this article only. Reopen outer details first so a
// lazy command page exists by the time we resolve its descendant links.
function pathInArticle(node){
    const path=[];
    while(node&&node.id!=='solution'){
        path.unshift(Array.prototype.indexOf.call(node.parentElement.children,node));
        node=node.parentElement;
    }
    return path;
}
function followCitation(anchor,hash){
    const article=byId('solution'),filter=article.querySelector('.reference-filter');
    const bookmark={
        y:scrollY,focus:pathInArticle(anchor),filter:filter?.value,
        opened:[...article.querySelectorAll('details[open]')].map(pathInArticle),
        beforeFilter:[...article.querySelectorAll('.source-group')].map(group=>group.dataset.wasOpen)
    };
    history.replaceState({...history.state,bookmark},'');
    history.pushState({from:active.sourceLine},'',hash);
    display(true);
}
function restoreBookmark(article,bookmark){
    const resolve=path=>path.reduce((node,index)=>node?.children[index],article);
    const filter=article.querySelector('.reference-filter');
    if(bookmark.filter&&filter){
        filter.value=bookmark.filter;filter.oninput();
        article.querySelectorAll('.source-group').forEach((group,i)=>{
            group.dataset.wasOpen=bookmark.beforeFilter[i];
        });
    }
    for(const box of article.querySelectorAll('details[open]'))box.open=false;
    for(const path of bookmark.opened)openPanel(resolve(path));
    resolve(bookmark.focus)?.focus({preventScroll:true});
    window.scrollTo(0,bookmark.y);
}
function citationDestination(match,recipe,formal){
    if(match?.[2]){
        try{return partsFor(active.sourceLine).get(decodeURIComponent(match[2]));}
        catch(error){if(!(error instanceof URIError))throw error;}
    }
    if(match?.[3]){
        const i=Number(match[3]),j=Number(match[4]),part=sectionsOf(recipe)[i];
        if(!part?.commands[j])return;
        let row=0;
        for(const cmd of part.commands.slice(0,j)){
            if(cmd.startsWith('m '))row=0;
            else if(!recordedRule(cmd))row++;
        }
        return {i,j,formal,row};
    }
}
function citationBar(destination){
    const bar=byId('citation-bar'),button=byId('citation-back');
    const from=questions.get(history.state?.from);
    // Existing code links use a separate tab (noopener). Closing that tab
    // returns to the intact proof, even if the source and use are in one table.
    const newTab=!from&&history.length===1&&document.referrer.split(/[?#]/)[0]===location.origin+location.pathname;
    bar.hidden=!destination&&!from;
    if(bar.hidden)return;
    button.hidden=!from&&!newTab;
    button.textContent=newTab?'关闭此页，回到引用处':'返回引用处';
    button.title=from?'返回「'+title(from)+'」':button.textContent;
    button.onclick=()=>newTab?window.close():history.back();
    const text=[title(active),destination&&place(destination),destination?.meaning].filter(Boolean).join(' · ');
    const label=byId('citation-location');
    label.textContent=text;label.title=text;
}
function display(focus=false){
    const match=/^#q-(\d+)(?:\/def\/([^/]+)|\/use\/(\d+)\/(\d+))?$/.exec(location.hash);
    active=questions.get(Number(match?.[1]))||questions.get(guide.order[0]);
    const q=active,line=q.sourceLine,s=guide.library.sectionMap.get(q.section),ch=guide.chapters.find(c=>c.id===s.chapter);
    const recipe=guide.records[line]||{},challenge=explorationFor(q),formal=isFormal(q);
    const article=byId('solution');article.replaceChildren();
    document.querySelector('.return').href='index.html'+suffix+to(line);
    document.title=title(q)+' · 逐题攻略';
    const step=guide.stepByLine.get(line);
    const position=step?'连续攻略':
        challenge?'附录 · 探索题':'附录 · 尚缺完整证明';
    article.append(el('p',position+'　/　'+ch.label+' · '+ch.title+'　/　'+s.title,'location'),el('h1',title(q)),el('pre',questionStatement(q),'target'));
    if(step?.number===1)article.append(el('p','按目录顺序做题，保留工作台里定义过的函数和录下的规则。遇到不熟悉的引理时，可以在本题上方点引理名，展开它的证明。'));
    if(experiment(q))article.append(el('p',experiment(q)==='extensionality'?
        '这道题有单独的类型笔记。进入题卡后选择「'+(recipe.route==='ua'?'从泛等 ua 构造':'从区间 I 构造')+'」，再输入下面的代码。离开实验会回到平时的笔记。':
        '这道题有单独的推理表和规则库。进入题卡后在实验中录下引理，离开实验会回到平时的推理表。','note'));
    for(const pack of packsFor(q)){
        article.append(el('p',pack.fee?'通过本题后，可花 '+mass(pack.fee.cost)+' 购买「'+pack.title+'」。':'通过本题即可取得「'+pack.title+'」。','pack-note'));
    }
    article.append(notebookSection(q,recipe));
    if(challenge){
        const box=el('section');box.append(el('h2','探索题的条件'),el('p',challenge.assessment),el('p',challenge.reason));article.append(box);
    }else{
        const idea=el('section');idea.append(el('h2','思路'));
        if(recipe.insight)idea.append(el('p',questionReferences(recipe.insight)));
        if(recipe.hints?.length)for(const h of new Set(recipe.hints))if(h!==recipe.insight)idea.append(el('p',questionReferences(h)));
        if(!recipe.insight&&!recipe.hints?.length)for(const step of q.steps)idea.append(el('p',questionReferences(step.detail||step.hint)));
        article.append(idea);
    }
    const readings=courseReadings.filter(r=>r.exercise===line);
    for(const [i,reading] of readings.entries()){
        const details=readingDetails(reading),final=recipe.sections?.at(-1);
        if(i===0&&final&&!final.groups?.length&&!final.why&&recipe.sections.some(p=>p.commands.length>commandPageSize))details.open=true;
        article.append(details);
    }
    if(line===657)article.append(mfChoiceDemo(el,copy));
    if(line===1356)article.append(hopfPanel(el,copy,recipe.sections.at(-1).commands));
    if(line===1359){
        const more=el('details',null,'hopf-ending');
        const link=el('a','二维球面上的非平凡三维环');link.href=to(1356);
        const note=el('p','若合并见证耗时过长，可回到「');
        note.append(link,'」换用左逆证明。已有 hzHopfWitness 时，直接用本题末行。');
        more.append(el('summary','使用 hzHopfWitness 时超时？'),note);
        article.append(more);
    }
    if(recipe.note)article.append(el('p',questionReferences(recipe.note),'note'));
    if(recipe.complete){
        const proof=el('section');
        proof.append(el('h2',recipe.refutation?'在类型层验证反证':q.kind==='t:='?'定义与验算':'完整证明'));
        if(recipe.refutation)proof.append(el('p','最后一行把题面所求的项当作假设，从这个假设推出 False。可以在类型层逐行检查这份反证。'));
        if(recipe.sections.length)proof.append(el('p',formal?
            '每张推导表从 p0 开始。同一表内分段阅读时，沿用前面的行号和结论。点「复制本表命令」可一次粘贴整表，m 会把结论录成规则。':
            '在原来的类型笔记末尾接着写。下面每条代码占一行，按顺序输入即可。'));
        else proof.append(el('p','前题写下的定义已经满足这道题的要求。保留这些行，回到教材点「'+(q.kind==='t:='?'检查定义':'验证证明')+'」。'));
        if(recipe.budget>10000)proof.append(el('p',timeoutHelp,'note'));
        if(formal&&recipe.sections.some(p=>p.commands.some(cmd=>cmd.startsWith('mcpt ')))){
            proof.append(el('p','mcpt 接收一个命题逻辑公式和一个新名字。它检查公式是否恒真，成功后直接把规则放进列表，不占 p 行。下一张表用 d 和这个名字代入具体命题。','note'));
        }
        appendProof(proof,recipe.sections,formal,true);
        article.append(proof);
    }else if(recipe.partialSections?.length){
        const proof=el('section');
        proof.append(el('h2','离题目要求还差什么'));
        for(const missing of recipe.remaining)proof.append(el('p',questionReferences(missing)));
        proof.append(el('h2','已经验过的引理'));
        for(const lemma of [recipe,...recipe.alsoProved||[]]){
            if(lemma.lemmaTarget)proof.append(el('p','这组代码证明的引理'),el('pre',lemma.lemmaTarget,'target'));
            if(lemma.inputExercise){
                const source=questions.get(lemma.inputExercise),p=el('p');
                p.append('要使用这段代码，先要交出「',questionLink(source),'」的完整证据。目前可以检查带这个参数的函数。');proof.append(p);
            }
            const earlier=(lemma===recipe?recipe.partialImports:lemma.imports)?.filter(x=>x.line===line);
            if(earlier?.length)proof.append(el('p','接着用本页前面写的 '+earlier.map(item=>item.name).join('、')+'。'));
            if(lemma.budget>10000)proof.append(el('p',timeoutHelp,'note'));
            appendProof(proof,lemma.partialSections,formal);
        }
        article.append(proof);
    }else if(!challenge)article.append(el('p','这道题目前只有证明思路，还缺逐行通过工作台的解法。','note'));
    const kept=keepSection(line);if(kept)article.append(kept);
    const n=guide.positions.get(line),footer=el('nav',null,'navlinks');
    if(n>0){
        const prev=questions.get(guide.order[n-1]);
        footer.append(link('‹ '+title(prev),to(prev.sourceLine)));
    }
    if(n+1<guide.order.length){
        const next=questions.get(guide.order[n+1]);
        footer.append(link(title(next)+' ›',to(next.sourceLine)));
    }
    article.append(footer);index();
    const nav=byId('index'),selected=nav.querySelector('[aria-current=true]');
    if(selected){
        const rect=selected.getBoundingClientRect(),bounds=nav.getBoundingClientRect();
        if(rect.top<bounds.top)nav.scrollTop+=rect.top-bounds.top;
        else if(rect.bottom>bounds.bottom)nav.scrollTop+=rect.bottom-bounds.bottom;
    }
    const destination=citationDestination(match,recipe,formal);
    citationBar(destination);
    if(destination){
        revealCommand(article.querySelectorAll('.proof-part')[destination.i],destination.j,true);
    }else if(focus){article.focus({preventScroll:true});article.scrollIntoView({block:'start'});}
    if(history.state?.bookmark)restoreBookmark(article,history.state.bookmark);
}
try{
    document.querySelector('.brand').href='index.html'+suffix;
    guide=await loadGuide();questions=new Map([...guide.library.byId.values()].map(q=>[q.sourceLine,q]));
    document.querySelector('.return').onclick=event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        try{
            const book=window.opener;
            if(!book||book.closed||book.location.origin!==location.origin||book.location.search!==suffix||!book.document.getElementById('guide-link'))return;
            event.preventDefault();
            book.postMessage({source:'deductrium-guide',line:active.sourceLine},location.origin);
            book.focus();
        }catch(error){if(error.name!=='SecurityError')throw error;}
    };
    guide.origins=initialTools.map(id=>({id,number:0}));
    for(const [i,step] of guide.route.steps.entries()){
        for(const purchase of step.purchases)for(const id of purchase.grants)guide.origins.push({id,number:i+1,line:step.sourceLine,purchase});
        for(const id of step.grants)guide.origins.push({id,number:i+1,line:step.sourceLine});
    }
    for(const ch of guide.chapters)byId('chapter').add(new Option(ch.label+' · '+ch.title,ch.id));
    byId('find').oninput=index;byId('chapter').onchange=index;byId('coverage').onchange=index;
    history.scrollRestoration='manual';
    byId('solution').addEventListener('click',event=>{
        if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        const a=event.target.closest('a');
        if(!a||a.target||!a.getAttribute('href')?.startsWith('#q-'))return;
        if(!a.hash.includes('/')&&!a.closest('.notebook,.keep-notes'))return;
        event.preventDefault();
        if(a.hash===location.hash)display(true);
        else followCitation(a,a.hash);
    });
    window.addEventListener('hashchange',()=>display(true));display();
}catch(error){
    console.error(error);
    byId('solution').textContent='攻略没有打开。请刷新页面重试。';
}

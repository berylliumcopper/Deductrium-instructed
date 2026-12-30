import {indexSection,indexQuestion,locateQuestion,adjacentQuestions,rememberCitation,restoreBookmark,citationBar} from './guide-navigation.mjs';
import {suffix} from '../mode.mjs';
import {recordedRule,calledRules,ruleNames} from '../solutions/classic-commands.mjs';
import {watchGuideOptions} from './guide-options.mjs';
import {packTerms} from '../course/pack-access.mjs';
import {individualTitle} from '../course/unlock-cards.mjs';
import {guideAccess} from '../solutions/guide-access.mjs';
import {displayProofGroups,proofPaths} from '../course/conditions.mjs';
import {mass} from './mass.mjs';
import {typeReferences} from '../solutions/continuous-type.mjs';
import {numberNotes,numberMeaning} from '../solutions/number-notes.mjs';
import {localTypes} from '../solutions/notebook-local-types.mjs';
import {typeReadings} from '../solutions/notebook-types.mjs';
import {numberStages} from '../solutions/number-outline.mjs';
import {classicStages} from '../solutions/classic-outline.mjs';
import {passages,passageRanges} from '../solutions/passages/index.mjs';
import {hopfPanel} from '../solutions/passages/hopf.mjs';
import {mfChoiceDemo} from '../solutions/passages/choice.mjs';
import {loadGuide} from '../solutions/catalog.mjs';
import {lemmaDerivation} from '../solutions/lemma-proof.mjs';
import {proofPlans} from '../solutions/proof-plan.mjs';
import {tacticFor,finalInput,tacticSources} from './tactic-guide.mjs';
import {courseReadings,readingDetails} from '../course/readings.mjs';
import {explorationFor} from '../content/explorations.mjs';
import {allTolls} from '../course/economy.mjs';
import {classicLemmaReading,sharedRuleLabel} from '../solutions/classic-lemma-readings.mjs';
import {experiment} from '../engine/tools-for.mjs';
import {RuleParser} from '../engine/fs/metarule.js';
import {questionStatement} from '../content/statements/statements.mjs';

const byId=id=>document.getElementById(id);
const timeoutHelp='默认时限是每行 10 秒。整份笔记用时更久也没关系。若某行超时，点报错旁的「修改超时」，在「存档与设置」里调高「类型层单行验算时限」，再点「重试未通过的行」。';
const el=(tag,text,cl)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cl)n.className=cl;return n};
function link(text,url){const a=el('a',text);a.href=url;return a}
const to=line=>questions.get(line)?.option?'#'+questions.get(line).id:'#q-'+line;
let baseGuide,guide,active,questions,extras,illustrations;
const searchTerms=new Map();
const ruleParser=new RuleParser();
const title=q=>q.title||q.target;
const questionLink=q=>link(title(q),to(q.sourceLine));
function returnToBook(event,q){
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    try{
        const book=window.opener;
        if(!book||book.closed||book.location.origin!==location.origin||book.location.search!==suffix||!book.document.getElementById('guide-link'))return;
        event.preventDefault();
        if(q)book.postMessage({source:'deductrium-guide',...(q.option?{id:q.id}:{line:q.sourceLine})},location.origin);
        book.focus();
    }catch(error){if(error.name!=='SecurityError')throw error;}
}
const byTitle=new Map();
function questionReferences(text,element){
    if(!text)return text;
    const pattern=/(?:教材\s*(\d{2,4})(?!\d)\s*题?|第\s*(\d{2,4})\s*题|(?<![\p{L}\p{N}])(\d{2,4})(?=\s*(?:录下|发放|的\s*(?:编码|第[一二]坐标|引理|结论|证明|book(?:Input)?\d|guide\d|b[A-Z]\w+)))|「([^「」]+)」)/gu;
    let start=0,display='';
    for(const match of text.matchAll(pattern)){
        const [,book,number,source,quoted]=match;
        const question=quoted?byTitle.get(quoted):questions.get(Number(book||number||source));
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
                const signature=formal?part.results?.[j]?.replace(/^录得\s+/,''):reading?.signature??localTypes.get(name)??guide.localTypes?.get(name);
                const label=guide.records[line].readings?.[name]??(formal?(numberMeaning(name)||sharedRuleLabel(name,signature)):reading?.meaning);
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
        const r=guide.records[q.sourceLine]||{},words=[s.title,title(q),q.statement,q.target,r.insight,...(access.events.get(q.sourceLine)||[]).flatMap(e=>[e.title,e.gate?.title,...e.ids.map(individualTitle),...e.items,...(e.pack?packTerms(e.pack):[])])];
        if(r.terms)words.push(...r.terms,...Object.values(r.readings??{}),r.kit?.title);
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
    if(!guide)return;
    const chapter=byId('chapter').value,term=byId('find').value.trim().toLowerCase();
    const filter=byId('coverage').value;
    const nav=byId('index');nav.replaceChildren();
    let n=0,complete=0,unfinished=0,explorations=0,lastKey,group,lastAppendix;
    for(const line of guide.order){
        const q=questions.get(line),s=guide.library.sectionMap.get(q.section);
        const step=guide.stepByLine.get(line),status=coverageOf(q);
        const matches=filter==='tactics'?tacticFor(q,guide.records[line]):filter==='optional'?q.option:!filter||filter===status;
        if(chapter&&chapter!==s.chapter||!matches||term&&!searchable(q,s).includes(term))continue;
        const appendix=step||q.option?'':status==='explore'?'探索题':'仍缺完整证明的题目';
        if(appendix&&appendix!==lastAppendix)nav.append(el('h3','附录 · '+appendix));
        const key=appendix+'/'+s.id;
        if(key!==lastKey){
            group=indexSection(nav,s.title,Boolean(term)||filter==='tactics');lastKey=key;
        }
        const item=questionLink(q);
        if(q.option&&baseGuide.library.sectionMap.has(s.id))item.prepend(el('small',q.option==='algebra'?'资格练习　':'选修　'));
        indexQuestion(group,item,q===active);n++;lastAppendix=appendix;
        if(status==='steps')complete++;else if(status==='explore')explorations++;else unfinished++;
    }
    byId('count').textContent=n?'找到 '+n+' 题 · '+[complete&&('完整证明 '+complete),unfinished&&('待补 '+unfinished),explorations&&('探索题 '+explorations)].filter(Boolean).join(' · '):'没有找到题目，可以试试公式里的一个符号。';
}
// Keep the chosen purchase or award at its actual place on the route.
// A later use links to it, without replaying the unlock instructions.
let access,tacticOrigins;
function accessLink(entry){
    const a=link(entry.title,to(entry.line)+'/access/'+entry.index);
    a.className='tool-source';
    a.title=[title(questions.get(entry.line)),entry.items.join('、')].filter(Boolean).join(' · ');
    return a;
}
function exercises(lines,any=false){
    const row=el('li',lines.length>1&&!any?'全部通过':'通过');
    lines.forEach((n,i)=>row.append(i?(any&&lines.length===2?'或':'、'):'','「',questionLink(questions.get(n)),'」'));
    if(any&&lines.length>2)row.append('中的任意一题');
    return row;
}
function choices(paths){
    if(paths.length===1)return exercises(paths[0]);
    if(paths.every(path=>path.length===1))return exercises(paths.flat(),true);
    const row=el('li','任选一条路线'),list=el('ol',null,'requirements');
    for(const path of paths)list.append(exercises(path));
    row.append(list);
    return row;
}
function appendRequirements(list,requirements){
    const groups=displayProofGroups(requirements);
    const required=groups.filter(g=>!g.paths&&g.lines.length===1).flatMap(g=>g.lines);
    if(required.length)list.append(exercises(required));
    for(const group of groups){
        if(group.paths)list.append(choices(group.paths));
        else if(group.lines.length>1)list.append(exercises(group.lines,true));
    }
}
function proofConditions(routes){
    const list=el('ul',null,'requirements');
    if(routes.length>1)list.append(choices(routes.flatMap(proofPaths)));
    else{
        const route=routes[0];
        appendRequirements(list,route.requirements||route.lines.map(n=>({lines:[n]})));
    }
    return list;
}
function prerequisiteName(id){
    return individualTitle(id)||access.origins.get(id).title;
}
function purchaseConditions(gate,purchase){
    const list=el('ul',null,'requirements');
    if(gate.requires)list.append(el('li','先解锁「'+prerequisiteName(gate.requires)+'」'));
    appendRequirements(list,gate.requirements||[]);
    const paths=[...(gate.after?.length?[gate.after]:[]),...(gate.afterAny||[]).map(n=>[n])];
    if(paths.length||gate.instead||gate.insteadToll){
        const row=paths.length?choices(paths):el('li');
        if(gate.instead)row.append((paths.length?' 或 ':'')+'已解锁「'+prerequisiteName(gate.instead)+'」');
        if(gate.insteadToll)row.append((paths.length?' 或 ':'')+'已付过「'+allTolls.find(t=>t.sourceLine===gate.insteadToll).title+'」的入口费');
        list.append(row);
    }
    if(gate.approaches){
        const row=choices(gate.approaches);
        const selected=gate.approaches.findIndex(path=>purchase?.approach?.length===path.length&&path.every(n=>purchase.approach.includes(n)));
        if(selected>=0)row.querySelectorAll('ol>li')[selected].append('（本攻略采用）');
        list.append(row);
    }
    return list;
}
function accessEntry(entry){
    const {title,items,gate,pack,routes,gates,index}=entry;
    const box=el('div',null,gate?'route-purchase':'route-unlock');
    box.dataset.access=index;
    const entrance=gate&&!gate.grants.length;
    if(entrance)box.append('练习入口　');
    box.append(el('strong',title));
    if(entry.exercise)box.append('　「',questionLink(questions.get(entry.exercise)),'」');
    if(gate)box.append('　'+mass(gate.cost,3));
    if(pack)box.append('（'+pack.rules.length+' 条'+(pack.id==='.zfc'?'简写':'定理')+'）');
    else{
        const names=items.filter(x=>title!==x&&!title.endsWith(' '+x))
            .map(x=>x.startsWith(title+'（')?x.slice(title.length):x);
        if(names.length)box.append(el('span',(names[0].startsWith('（')?'':'　')+names.join('、'),'tool-items'));
    }
    if(entrance&&gate.bypass)box.append('（通过「',questionLink(questions.get(gate.bypass)),'」可免入口费）');
    function condition(label,list,cls){
        const details=el('details',null,cls);
        details.append(el('summary',label));
        if(list.childElementCount>1)details.append(el('small','以下条件都要满足'));
        details.append(list);
        box.append(details);
    }
    if(gate){
        const list=purchaseConditions(gate,entry.purchase);
        if(list.childElementCount)condition(entrance?'进入条件':'购买条件',list,'purchase-access');
    }
    if(routes.length&&(routes.length>1||routes[0].lines.length>1||gate)){
        condition(gate?'也可通过练习免费解锁':'解锁条件',proofConditions(routes),'proof-access');
    }
    if(!gate)for(const other of gates){
        const list=purchaseConditions(other),label='也可花 '+mass(other.cost,3)+' 购买';
        if(list.childElementCount)condition(label,list,'purchase-access');
        else box.append(el('small','　'+label));
    }
    if(entry.ids.includes('mcpt'))box.append(el('p','mcpt 接收一个命题逻辑公式和一个新名字。公式恒真时，它把规则直接放进列表，不占推理表的行号。'));
    return box;
}
function routeEvents(line,before){
    const entries=access.events.get(line)?.filter(e=>!!e.gate===before);
    if(!entries?.length)return;
    const box=el('section',null,'route-events');
    box.append(el('h3',before?'做题前支付':'按攻略顺序，通过本题后解锁'));
    for(const entry of entries)box.append(accessEntry(entry));
    if(before)box.append(el('small','按攻略从新档开始且未买提示'+(extras?'，不计选修收支':'')+'，付款前余额为 '+mass(guide.stepByLine.get(line).balanceBefore,3)+'。'));
    return box;
}
function requirementSection(q,recipe){
    const links=access.earlier(q,recipe);
    const entrance=(guide.library.prerequisites.get(q.section)||[]).map(id=>guide.library.byId.get(id).sourceLine);
    const definitions=guide.library.namedInputs.get(q.id)||[];
    const required=new Set([...definitions.map(q=>q.sourceLine),...(recipe.requires||[])]);
    // An elective shares the section entrance with the original course.
    // An alternative opens the section but cannot replace a cited proof.
    const options=q.option?entrance.filter(n=>guide.library.alternatives.has(n)&&
        !required.has(n)&&!recipe.imports.some(ref=>ref.line===n)):[];
    const deps=new Set([...entrance.filter(n=>!options.includes(n)),...required]);
    const lines=(guide.stepByLine.get(q.sourceLine)?.prerequisites||[...deps]).filter(n=>n!==q.sourceLine&&questions.has(n));
    if(!lines.length&&!options.length&&!links.length&&!recipe.kit)return;
    const box=el('details',null,'course-gates');
    const label=options.length?'进入条件':lines.length?'前置练习':'';
    box.append(el('summary',[label,(links.length||recipe.kit)&&'工具来源'].filter(Boolean).join('和')));
    if(options.length){
        const list=el('ul',null,'requirements');
        for(const n of options){
            const {lines:other=[],tool}=guide.library.alternatives.get(n);
            const row=exercises([n,...other],true);
            if(tool){
                const source=accessLink(access.origins.get(tool));
                source.textContent=prerequisiteName(tool);
                row.append('，或已取得「',source,'」');
            }
            list.append(row);
        }
        box.append(el('p',options.length>1?'进入本节须同时满足以下条件':'进入本节可任选一种方式'),list);
    }
    if(lines.length){
        const p=el('p','前置练习　');
        lines.forEach((n,i)=>p.append(i?'、':'',questionLink(questions.get(n))));
        box.append(p);
        if(recipe.shortcut){
            const {lesson,price,title:law}=recipe.shortcut;
            const source=guide.library.byId.get(lesson);
            const jump=link(title(source),'index.html'+suffix+to(source.sourceLine));
            jump.onclick=event=>returnToBook(event,source);
            const note=el('p','要用到的「'+law+'」可以自己证明，也可以回到教材，在「');
            note.append(jump,'」题后支付 '+mass(price)+' 取得结论。购买后可以继续做本题，前题仍记为未通过。');
            box.append(note);
        }
    }
    if(links.length){
        const p=el('p','工具来源　');
        links.forEach((entry,i)=>p.append(i?'、':'',accessLink(entry)));
        box.append(p);
        if(q.fsSetup)box.append(el('p','这里列出本页证明用到的工具。把函数值或乘积代入引理时，工作台还会用到引理内部的元规则。'));
    }
    if(recipe.kit)box.append(el('p','通过上面的练习后，在教材中购买「'+recipe.kit.title+'」（'+mass(recipe.kit.price)+'）。'));
    if(q.option&&!lines.includes(q.anchor)&&!recipe.imports.some(ref=>ref.line===q.anchor)){
        const related=el('p','回看　');
        related.append(questionLink(questions.get(q.anchor)));
        box.append(related);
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
        el('p','只需保留本题用到的规则和定义，无须做完列出的每道题。'));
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
    const box=el('section',null,'notebook'),line=q.sourceLine;
    box.append(el('h2','本题用到的定理与定义'));
    if(q.fsSetup)box.append(el('p','本章的定义和引理解锁后会自动加入推理规则。每张表从第 0 行开始，末尾用 m 录成规则。'));
    const bySource=new Map();
    for(const item of recipe.imports||[]){
        if(item.line===line)continue;
        if(!bySource.has(item.line))bySource.set(item.line,new Set());
        bySource.get(item.line).add(item.name);
    }
    if(q.setup?.length){
        const notes=el('details',null,'setup-notes');
        notes.append(el('summary','本题定义（'+q.setup.length+' 行）'));
        copyBlock(notes,q.setup,'复制本题定义');
        box.append(el('p','在类型工作区的公理表中点「加入本题定义」。已有的同名定义只需保留一份。'),notes);
    }
    if(bySource.size){
        box.append(sourceGroups(q,recipe,bySource),upstreamSection(line,bySource));
    }else if(!q.setup?.length&&!q.fsSetup)box.append(el('p',recipe.complete||recipe.partialSections?'本题需要写的命令都在本页。':'这道题的分析可以独立阅读。'));
    const paid=routeEvents(line,true);if(paid)box.append(paid);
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
async function copy(text,code,status,separate=false){
    try{
        await navigator.clipboard.writeText(text);
        status.textContent='已复制';
        if(separate)code.hidden=true;
    }
    catch{
        if(separate){code.textContent=text;code.hidden=false;}
        const range=document.createRange();range.selectNodeContents(code);
        const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
        status.textContent='已选中，可按 Ctrl+C 复制。';
    }
}
// A single-line target or a whole table needs its own selection if the
// clipboard is blocked. Never replace the original layout or inline links.
function copyGroup(host,label,text){
    const button=el('button',label,'copy'),status=el('span',null,'copy-result');
    const fallback=el('pre',null,'step-code');fallback.hidden=true;
    status.setAttribute('role','status');
    button.onclick=()=>copy(text(),fallback,status,true);
    host.append(button,status,fallback);
}
function copyBlock(host,lines,label,formula){
    const code=el('pre',lines.join('\n'),formula?'target':'step-code');
    host.append(code);
    if(formula)return copyGroup(host,label,()=>formula);
    const button=el('button',label,'copy'),status=el('span',null,'copy-result');
    status.setAttribute('role','status');
    button.onclick=()=>copy(code.textContent,code,status);
    host.append(button,status);
}
function paragraphs(host,text,cls){
    for(const line of text.split('\n')){
        const p=el('p',null,cls);
        questionReferences(line,p);
        host.append(p);
    }
}
function extraPanel(title,text){
    const box=el('details',null,'proof-extra');
    box.append(el('summary',title));
    paragraphs(box,text);
    return box;
}
function appendExamples(article,{application,demo}){
    if(application){
        const {title,text,source,goal,rows}=application;
        const box=extraPanel('把前题证明代回红蓝树 · '+title,'上面的证明把用到的规则当作前提。下面用前题已经写好的证明补齐这些前提。');
        const previous=el('p','演示需要的笔记　');
        source.filter(id=>id!==active.id).forEach((id,i)=>previous.append(i?'、':'',questionLink(guide.library.byId.get(id))));
        box.append(previous);
        paragraphs(box,text);
        copyBlock(box,rows,'复制演示');
        box.append(el('p','用下面的类型断言核对结论。'));
        copyBlock(box,[rows.at(-1).split(' := ')[0]+' : '+goal],'复制核对式');
        box.append(el('p','原版同时展开这些定义时可能超时。需要往返原版时，建议只保留各题的分段证明。','note'));
        article.append(box);
    }
    if(demo){
        const box=extraPanel(demo.title,demo.text);
        copyBlock(box,demo.lines,'复制演示');
        article.append(box);
    }
}
const commandPageSize=50;
function proofPart(part,i,total,formal,longProof,tactic){
    const box=el('details',null,'proof-part');box.open=!!tactic||(!longProof&&(total===1||i===0));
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
    if(why)paragraphs(box,why,'table-why');
    onExpand(box,()=>appendCommands(box,part,formal,notes,undefined,tactic));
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
        steps.append(row);
    }
    box.append(steps);
}
function appendCommands(box,part,formal,notes,context,tactic){
    const count=part.commands.length;
    if(tactic){
        // All prerequisite lines precede the input choice. A group copy
        // must never put the last proof in the notebook a second time.
        if(count>2)copyGroup(box,'复制前 '+(count-1)+' 行',()=>part.commands.slice(0,-1).join('\n'));
        if(count>1)appendCommandRows(box,part,false,0,count-1,0);
        const direct=el('div',null,'direct-proof');
        appendCommandRows(direct,part,false,count-1,count,0);
        const last=count>1||guide.records[active.sourceLine].sections.length>1;
        box.append(finalInput(direct,tactic,copy,tacticOrigins,active.sourceLine,last));
        return;
    }
    if(count>1)copyGroup(box,formal?'复制本表命令':'复制本段代码',()=>part.commands.join('\n'));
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
function revealCommand(box,j,cited=false){
    if(!box)return;
    openPanel(box.closest('.proof-tables'));openPanel(box);
    const page=[...box.querySelectorAll('.command-page')].find(p=>+p.dataset.start<=j&&j<+p.dataset.end);
    openPanel(page);
    const row=box.querySelector('[data-command="'+j+'"]');
    if(!row)return;
    row.closest('.proof-input')?.querySelector('.tactic-direct').click();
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
    }else if(formal&&active.option&&parts.length)proof.append(downloadSheets(active,guide.records[active.sourceLine]));
    const count=parts.reduce((sum,part)=>sum+part.commands.length,0);
    const tactic=!formal&&tacticFor(active,guide.records[active.sourceLine]);
    if(!formal&&(count>3||guide.records[active.sourceLine].imports?.length)&&(!tactic||count>1)){
        proof.append(el('p','粗体是这一行定义的名字。点代码里带下划线的名字可另开一页，回看它第一次出现的定义。','code-key'));
    }
    // A single table already has collapsible passages. Avoid wrapping its
    // outline in two more closed panels.
    const longProof=parts.length>1&&(parts.length>8||count>120||parts.some(part=>part.commands.length>commandPageSize));
    const tables=longProof?el('details',null,'proof-tables'):proof;
    const boxes=parts.map((part,i)=>proofPart(part,i,parts.length,formal,longProof,i===parts.length-1&&tactic));
    if(longProof){
        if(tactic)tables.open=true;
        if(showConclusion){
            const final=parts.at(-1);
            const main=el('div',null,'proof-conclusion');
            let stages=(final.groups||[]).map(group=>({...group,table:boxes.at(-1)}));
            if((!stages.length||formal)&&parts.length>1&&parts.length<=8&&parts.every(part=>part.why&&!/^引理 \d+$/.test(part.title))){
                stages=parts.map((part,i)=>({title:part.title,why:part.why,start:0,table:boxes[i]}));
            }
            const numbers=parts.some(part=>/^m (?:b[A-Z]|book28)/.test(part.commands.at(-1)));
            if(formal&&!stages.length){
                const outline=guide.records[active.sourceLine].outline??(numbers?numberStages(parts):classicStages(active.sourceLine,parts));
                stages=outline.map(stage=>({...stage,start:0,table:boxes[stage.index]}));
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
    const alt=guide.records[active.sourceLine].alternative;
    if(alt){
        const panel=extraPanel(alt.title,alt.text);
        copyBlock(panel,[alt.equation],'复制等式');
        copyBlock(panel,alt.block,'复制替代表');
        boxes[alt.replace[0]-1].before(panel);
    }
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
function followCitation(anchor,hash){
    rememberCitation(anchor,hash,active.sourceLine);
    display(true);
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
function display(focus=false){
    const targetAccess=location.hash.match(/^#q-(\d+)\/(?:access\/(\d+)|tactic)$/);
    const match=/^#(q-\d+|opt\.[\w.]+)(?:\/def\/([^/]+)|\/use\/(\d+)\/(\d+)|\/tactic)?$/.exec(location.hash);
    const id=match?.[1],back=document.querySelector('.return');
    if(id?.startsWith('opt.')&&!extras){
        active=null;
        document.title='逐题攻略 · Deductrium';
        back.href='index.html'+suffix;
        back.textContent='回到教材';
        const article=byId('solution');
        article.replaceChildren(el('h1',loadFailed?'选修内容加载失败':'选修内容未开启'),
            el('p',loadFailed?'请刷新页面重试。其余题目仍可从目录打开。':'在教材的「存档与设置」中开启「选修课与辅助工具」，这里就会显示这道题的攻略。'),
            link('从第一题开始读',to(guide.order[0])));
        citationBar(null,'');
        index();
        if(focus)article.scrollIntoView({block:'start'});
        return;
    }
    active=(id?.startsWith('opt.')?guide.library.byId.get(id):questions.get(Number(targetAccess?.[1]??id?.slice(2))))??questions.get(guide.order[0]);
    const q=active,line=q.sourceLine,s=guide.library.sectionMap.get(q.section),ch=guide.chapters.find(c=>c.id===s.chapter);
    const recipe=guide.records[line]||{},challenge=explorationFor(q),formal=isFormal(q);
    const article=byId('solution');article.replaceChildren();
    back.href='index.html'+suffix+to(line);
    back.textContent='回到教材做这题';
    document.title=title(q)+' · 逐题攻略';
    const step=guide.stepByLine.get(line);
    const position=q.option?(q.option==='algebra'?'资格练习':'选修'):step?'连续攻略':
        challenge?'附录 · 探索题':'附录 · 尚缺完整证明';
    const reward=q.option&&q.reward?'　·　奖励 '+mass(q.reward):'';
    article.append(el('p',position+'　/　'+ch.label+' · '+ch.title+'　/　'+s.title+reward,'location'),el('h1',title(q)));
    if(q.option){
        paragraphs(article,q.intro);
        extras.appendNotation(article,q);
        if(q.claim)paragraphs(article,q.claim);
    }
    if(q.option&&q.targetLines)copyBlock(article,q.targetLines,'复制单行目标',q.target);
    else article.append(el('pre',questionStatement(q),'target'));
    if(q.option){
        extras.appendHelpers(article,q);
        illustrations.append(article,q.id,'guide');
    }
    if(step?.number===1)article.append(el('p','按目录顺序做题，保留工作台里定义过的函数和录下的规则。遇到不熟悉的引理时，可以在本题上方点引理名，展开它的证明。'));
    if(experiment(q))article.append(el('p',experiment(q)==='extensionality'?
        '这道题有单独的类型笔记。进入题卡后选择「'+(recipe.route==='ua'?'从泛等 ua 构造':'从区间 I 构造')+'」，再输入下面的代码。离开实验会回到平时的笔记。':
        '这道题有单独的推理表和规则库。进入题卡后在实验中录下引理，离开实验会回到平时的推理表。','note'));
    article.append(notebookSection(q,recipe));
    if(challenge){
        const box=el('section');box.append(el('h2','探索题的条件'),el('p',challenge.assessment),el('p',challenge.reason));article.append(box);
    }else{
        const idea=el('section');idea.append(el('h2','思路'));
        if(recipe.insight)paragraphs(idea,recipe.insight);
        if(recipe.hints?.length)for(const h of new Set(recipe.hints))if(h!==recipe.insight)idea.append(el('p',questionReferences(h)));
        if(!recipe.insight&&!recipe.hints?.length)for(const step of q.steps)idea.append(el('p',questionReferences(step.detail||step.hint)));
        article.append(idea);
    }
    const readings=courseReadings.filter(r=>r.exercise===line);
    for(const [i,reading] of readings.entries()){
        const details=readingDetails(reading.walkthrough?{...reading,example:reading.walkthrough}:reading),final=recipe.sections?.at(-1);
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
        if(tacticFor(q,recipe)){
            const prefix=recipe.sections.length>1||recipe.sections[0].commands.length>1;
            proof.append(el('p',prefix?'先把前面的代码按顺序写入类型笔记。最后一行可以用证明助手逐步写出，也可以直接输入证明项。':
                '在类型笔记中只需添一行。可以用证明助手逐步写出，也可以直接输入证明项。'));
        }else if(recipe.sections.length)proof.append(el('p',formal?
            '每张推导表从 p0 开始。同一表内分段阅读时，沿用前面的行号和结论。点「复制本表命令」可一次粘贴整表，m 会把结论录成规则。':
            '在原来的类型笔记末尾接着写。下面每条代码占一行，按顺序输入即可。'));
        else proof.append(el('p','前题写下的定义已经满足这道题的要求。保留这些行，回到教材点「'+(q.kind==='t:='?'检查定义':'验证证明')+'」。'));
        if(recipe.budget>10000)proof.append(el('p',timeoutHelp,'note'));
        appendProof(proof,recipe.sections,formal,true);
        article.append(proof);
        appendExamples(article,recipe);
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
    const granted=routeEvents(line,false);if(granted)article.append(granted);
    const kept=keepSection(line);if(kept)article.append(kept);
    article.append(adjacentQuestions(guide.order,guide.positions.get(line),id=>questionLink(questions.get(id))));
    index();
    locateQuestion(byId('index'));
    const destination=citationDestination(match,recipe,formal);
    const from=questions.get(history.state?.from);
    citationBar(from&&title(from),[title(active),destination&&place(destination),destination?.meaning].filter(Boolean).join(' · '),destination);
    const tool=targetAccess&&article.querySelector('[data-access="'+targetAccess[2]+'"]');
    if(match&&location.hash.endsWith('/tactic')){
        const button=article.querySelector('.tactic-jump');
        if(button){
            button.click();
            button.focus({preventScroll:true});
            button.closest('.proof-input').scrollIntoView({block:'start'});
        }
    }else if(tool){
        tool.classList.add('cited-tool');
        for(const detail of tool.querySelectorAll('details'))detail.open=true;
        tool.scrollIntoView({block:'center'});
    }else if(destination){
        revealCommand(article.querySelectorAll('.proof-part')[destination.i],destination.j,true);
    }else if(focus){article.focus({preventScroll:true});article.scrollIntoView({block:'start'});}
    if(history.state?.bookmark)restoreBookmark(article,history.state.bookmark,openPanel);
}
let revision=0,loadFailed=false;
async function setContents(enabled){
    const request=++revision;
    let optional,expanded;
    if(enabled){
        try{
            optional=await import('../optional/guide.mjs');
            if(request!==revision)return;
            expanded=optional.extendGuide(baseGuide);
        }catch(error){
            if(request!==revision)return;
            console.error(error);
        }
    }
    guide=expanded??baseGuide;
    extras=expanded?optional:null;
    loadFailed=enabled&&!extras;
    illustrations=extras?.illustrationShelf();
    questions=guide.library.byLine;
    byTitle.clear();searchTerms.clear();definingParts.clear();noteCache.clear();plans=null;
    // A quoted exercise title in prose still points to the original exercise.
    // Don't guess a destination when two exercises have the same title.
    for(const q of questions.values())byTitle.set(title(q),byTitle.has(title(q))?null:q);
    access=guideAccess(guide);
    const chapters=byId('chapter'),selected=chapters.value;
    chapters.replaceChildren(new Option('全书',''));
    for(const ch of guide.chapters)chapters.add(new Option(ch.label+' · '+ch.title,ch.id));
    if(guide.library.byChapter.has(selected))chapters.value=selected;
    const coverage=byId('coverage');
    if(extras)coverage.add(new Option('选修与资格练习','optional'));
    else coverage.querySelector('[value=optional]')?.remove();
    display();
    if(loadFailed&&active)byId('solution').prepend(el('p','选修内容加载失败，请刷新重试。','note'));
}
try{
    document.querySelector('.brand').href='index.html'+suffix;
    baseGuide=await loadGuide();
    tacticOrigins=tacticSources(baseGuide);
    document.querySelector('.return').onclick=event=>returnToBook(event,active);
    const enabled=await watchGuideOptions(setContents);
    byId('find').oninput=index;byId('chapter').onchange=index;byId('coverage').onchange=index;
    history.scrollRestoration='manual';
    byId('solution').addEventListener('click',event=>{
        if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        const a=event.target.closest('a');
        if(!active||!a||a.target||!/^#(?:q-|opt\.)/.test(a.getAttribute('href')))return;
        if(a.closest('.navlinks'))return;
        event.preventDefault();
        if(a.hash===location.hash)display(true);
        else followCitation(a,a.hash);
    });
    window.addEventListener('hashchange',()=>{if(guide)display(true)});
    await setContents(enabled);
}catch(error){
    console.error(error);
    byId('solution').textContent='攻略没有打开。请刷新页面重试。';
}

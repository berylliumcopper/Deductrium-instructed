import {recordedRule} from '../solutions/classic-commands.mjs';
import {packById,packsFor,packTerms} from '../course/pack-access.mjs';
import {mass} from './mass.mjs';
import {typeReferences} from '../solutions/continuous-type.mjs';
import {numberNotes} from '../solutions/number-notes.mjs';
import {numberStages} from '../solutions/number-outline.mjs';
import {passages,passageRanges} from '../solutions/passages/index.mjs';
import {loadGuide} from '../solutions/catalog.mjs';
import {tacticFor,tacticPanel} from './tactic-guide.mjs';
import {courseReadings,readingDetails} from '../course/readings.mjs';
import {explorationFor} from '../content/explorations.mjs';
import {hasProofTool,initialTools,proofUnlocks,requiredProofTools,visibleTools} from '../course/proof-unlocks.mjs';
import {tollsFor,tolls} from '../course/economy.mjs';
import {classicLemmaReading,sharedRuleLabel} from '../solutions/classic-lemma-readings.mjs';
import {experiment} from '../engine/tools-for.mjs';
import {RuleParser} from '../engine/fs/metarule.js';
import {questionStatement} from '../content/statements/statements.mjs';

const byId=id=>document.getElementById(id);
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
function partsFor(line){
    if(!definingParts.has(line)){
        const r=guide.records[line],map=new Map();
        const parts=r.sections||[r,...r.alsoProved||[]].flatMap(item=>item.partialSections||[]);
        for(const part of parts)for(const cmd of part.commands){
            const name=definedName(cmd);if(name)map.set(name,part);
        }
        definingParts.set(line,map);
    }
    return definingParts.get(line);
}
function searchable(q,s){
    if(!searchTerms.has(q.id)){
        const r=guide.records[q.sourceLine]||{},words=[s.title,title(q),q.statement,q.target,r.insight,...packsFor(q).flatMap(packTerms)];
        const tactic=tacticFor(q,r);
        if(tactic)words.push('证明助手',tactic.title,...tactic.steps.flat());
        for(const item of [...r.imports||[],...r.exports||[]])words.push(item.name);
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
        if(pack){
            li.append('　');
            if(pack.fee?.instead)li.append('取得配对公理，或');
            li.append('通过');
            pack.lines.forEach((n,i)=>{if(i)li.append(' 或 ');li.append(questionLink(questions.get(n)))});
            li.append(pack.fee?'后可花 '+mass(pack.fee.cost)+' 购买':'后取得');
            if(pack.shortcut)li.append('，也可花 '+mass(pack.shortcut.cost)+' 直接购买');
            toolList.append(li);
            continue;
        }
        const origin=guide.origins.find(o=>hasProofTool(tool,id=>id===o.id));
        if(origin&&origin.number<=(step?.number??Infinity)){
            if(origin.purchase)li.append('　'+origin.purchase.title+'（'+mass(origin.purchase.cost,3)+'）');
            if(origin.line&&origin.line!==q.sourceLine){
                const source=questionLink(questions.get(origin.line));
                if(origin.purchase)li.append('　攻略在 ',source,' 前购买');
                else li.append('　通过 ',source,' 后取得');
            }
        }else for(const line of proofUnlocks.find(r=>r.tools.includes(tool))?.lines||[]){
            const src=questions.get(line);
            if(!src||src===q)continue;
            li.append('　',questionLink(src));
            if(coverageOf(src)==='partial')li.append(el('small','该前置题的攻略只验过部分引理','coverage-label'));
        }
        if(!origin){const gate=tolls.find(g=>g.grants?.includes(tool));if(gate)li.append('　'+gate.title+'（'+mass(gate.cost,3)+'）')}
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
function notebookSection(q,recipe){
    const box=el('section',null,'notebook'),line=q.sourceLine,step=guide.stepByLine.get(line);
    box.append(el('h2','这题用到的前题笔记'));
    const bySource=new Map();
    for(const item of recipe.imports||[]){
        if(item.line===line)continue;
        if(!bySource.has(item.line))bySource.set(item.line,new Set());
        bySource.get(item.line).add(item.name);
    }
    if(bySource.size){
        function ancestorsOf(from,found=new Set()){
            for(const item of guide.records[from]?.imports||[]){
                if(item.line===from||found.has(item.line))continue;
                found.add(item.line);ancestorsOf(item.line,found);
            }
            return found;
        }
        const sources=guide.order.filter(id=>bySource.has(id));
        const ancestors=ancestorsOf(line);
        const covered=new Set();
        if(sources.length>3)for(const from of sources)for(const id of ancestorsOf(from))covered.add(id);
        const list=el('ul',null,'sources'),earlier=el('ul',null,'sources');
        for(const from of sources){
            const li=el('li'),source=questions.get(from);
            li.append(questionLink(source));
            const names=el('div',null,'name-links');
            const topics=new Map();
            for(const name of bySource.get(from)){
                const a=link(name,sourceHref({line:from,name})),part=partsFor(from).get(name);
                a.title=part?'回看「'+questionReferences(part.title)+'」里的 '+name:'看 '+name+' 的定义';
                const label=source.kind==='p'||source.kind==='d'?sharedRuleLabel(name,part?.statement):null;
                if(label){
                    const item=el('span',null,'rule-description');item.append(a,'　'+label);names.append(item);
                }else if(source.kind.startsWith('t')&&part?.title&&part.title!==title(source)){
                    if(!topics.has(part.title)){
                        const group=el('div',null,'definition-topic');group.append(el('small',questionReferences(part.title)));
                        topics.set(part.title,group);names.append(group);
                    }
                    topics.get(part.title).append(a);
                }else names.append(a);
            }
            li.append(names);(covered.has(from)?earlier:list).append(li);
        }
        box.append(list);
        if(earlier.childElementCount){
            const detail=el('details');
            detail.append(el('summary','这些前题已经用过的名字（另 '+earlier.childElementCount+' 题）'),earlier);box.append(detail);
        }
        if(ancestors.size>bySource.size){
            const path=el('details');path.append(el('summary','跳读时，按顺序补齐这 '+ancestors.size+' 题的笔记'));
            const list=el('ul',null,'requirements');
            for(const from of guide.order.filter(n=>ancestors.has(n))){
                const li=el('li');li.append(questionLink(questions.get(from)));list.append(li);
            }
            path.append(list);box.append(path);
        }
    }else box.append(el('p',recipe.complete||recipe.partialSections?'需要自己写的代码都在本页。工作台要开通哪些工具，可以在下方查到。':'这道题的分析可以独立阅读。'));
    if(step?.purchases.length){
        box.append(el('h3','做题前要付的推理素'));
        const list=el('ul',null,'requirements');
        for(const purchase of step.purchases){
            const item=el('li',purchase.title+'　'+mass(purchase.cost,3));
            for(const id of purchase.grants){
                const pack=packById.get(id);
                if(pack)item.append(pack.fee?.instead?'　取得配对公理即可购买，也可通过':'　攻略采用的解锁题　',questionLink(questions.get(pack.line)));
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
    box.append(el('summary','以后会用到的 '+uses.size+' 个名字'));
    const list=el('ul',null,'requirements');
    for(const [name,lines] of uses){
        const li=el('li'),next=lines[0];
        li.append(el('code',name),'　下次用在 ',questionLink(questions.get(next)));list.append(li);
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
    if(box.open)appendCommands(box,part,formal,notes);
    else box.addEventListener('toggle',function expand(){
        if(!box.open)return;
        box.removeEventListener('toggle',expand);
        appendCommands(box,part,formal,notes);
    });
    return box;
}
function definitionLink(text,line,name,where){
    const a=link(text,sourceHref({line,name}));
    a.target='_blank';a.rel='noopener';
    a.title='在新标签页查看'+where;
    return a;
}
function outlineText(why){
    const p=el('p'),line=active.sourceLine,record=guide.records[line];
    let start=0;
    for(const {0:name,index} of why.matchAll(/\bb[A-Z]\w+/g)){
        const from=partsFor(line).has(name)?line:record.imports?.find(r=>r.name===name)?.line;
        if(from==null)continue;
        const source=partsFor(from).get(name);
        if(!source)continue;
        p.append(why.slice(start,index),definitionLink(name,from,name,title(questions.get(from))+' · '+questionReferences(source.title)));
        start=index+name.length;
    }
    p.append(why.slice(start));
    return p;
}
function typeCode(pre,cmd){
    const refs=typeReferences(cmd),record=guide.records[active.sourceLine];
    const own=partsFor(active.sourceLine);
    const decl=definedName(cmd);
    let start=0;
    const linked=new Set();
    for(const {0:name,index} of cmd.matchAll(/[\p{L}\d_']+/gu)){
        if(index===0&&name===decl){
            pre.replaceChildren(el('strong',name));
        }else{
            if(!refs.has(name)||linked.has(name))continue;
            const line=own.has(name)?active.sourceLine:record.imports?.find(r=>r.name===name)?.line;
            if(line==null)continue;
            const part=partsFor(line).get(name);
            if(!part)continue;
            if(!start)pre.replaceChildren();
            pre.append(cmd.slice(start,index),definitionLink(name,line,name,title(questions.get(line))+' · '+questionReferences(part.title)));
            linked.add(name);
        }
        start=index+name.length;
    }
    if(start)pre.append(cmd.slice(start));
}
function appendCommandRows(box,part,formal,start,end,tableRow){
    let steps=el('ol');steps.start=start+1;
    for(let j=start;j<end;j++){
        const cmd=part.commands[j];
        const row=el('li'),pre=el('pre',cmd,'step-code'),button=el('button','复制','copy'),status=el('span',null,'copy-result');
        row.dataset.command=String(j);
        status.setAttribute('role','status');button.onclick=()=>copy(cmd,pre,status);
        if(formal){
            if(recordedRule(cmd)){row.className='record-step';if(cmd.startsWith('m '))tableRow=0;}
            else row.value=tableRow++;
        }
        if(!formal)typeCode(pre,cmd);
        const note=part.rowNotes?.[j];
        if(note){
            const cue=el('div',note.text,'step-meaning');
            if(note.source){
                const line=note.source.line??active.sourceLine;
                const where=note.source.line?'「'+title(questions.get(line))+'」':'本题第 '+(note.source.index+1)+' 表';
                const source=definitionLink(note.name,line,note.name,where+'的证明');
                cue.append('　',source);
                if(note.supply!=null)cue.append('　由表 '+(note.supply+1)+' 的 p'+j+' 提供');
            }
            row.append(cue);
        }
        row.append(pre,button,status);
        if(part.results?.[j]&&!(note&&cmd==='hyp '+part.results[j]))row.append(el('div',part.results[j],'line-result'));
        if(!formal&&j===part.commands.length-1){
            const record=guide.records[active.sourceLine],tactic=tacticFor(active,record);
            if(tactic&&part===record.sections.at(-1))row.append(tacticPanel(tactic,copy));
        }
        steps.append(row);
    }
    box.append(steps);
}
function appendCommands(box,part,formal,notes){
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
    if(notes.length<2){appendCommandRows(box,part,formal,0,count,0);return;}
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
            questionReferences(why,explanation);
            heading.append(explanation);
            page.dataset.start=String(start);
            page.dataset.end=String(end);
            page.addEventListener('toggle',()=>{
                const list=page.querySelector('ol');
                if(page.open&&!list)appendCommandRows(page,part,formal,start,end,firstRow);
                if(!page.open)list?.remove();
            });
        }else{
            const explanation=el('p',null,'passage-why');
            questionReferences(why,explanation);
            page.append(explanation);
            appendCommandRows(page,part,formal,start,end,firstRow);
        }
        box.append(page);
    }
}
function revealCommand(box,j,cited=false,openTactic=false){
    if(!box)return;
    const container=box.closest('.proof-tables');
    if(container)container.open=true;
    const locate=()=>{
        const page=[...box.querySelectorAll('.command-page')].find(p=>+p.dataset.start<=j&&j<+p.dataset.end);
        const focus=()=>{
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
            row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView({block:'center'});
        };
        if(page&&!page.querySelector('ol')){
            page.open=true;page.addEventListener('toggle',focus,{once:true});
        }else focus();
    };
    box.open=true;
    if(box.querySelector('ol,.command-page'))locate();
    else box.addEventListener('toggle',locate,{once:true});
}
function downloadSheets(q,recipe){
    const button=el('button','下载本题分表命令','copy');
    button.onclick=()=>{
        const lines=[title(q),questionStatement(q)];
        if(recipe.imports?.length){
            lines.push('','先在笔记中保留以下规则');
            for(const ref of recipe.imports)lines.push(ref.name+'　'+title(questions.get(ref.line)));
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
            const rule=cmd.split(' ',2)[1]||'';
            for(const name of new Set(ruleNames(ruleParser.parse(rule)))){
                const source=recorded.get(name);
                if(source===undefined)continue;
                const jump=el('button','看这条引理怎样用于第 '+(i+1)+' 表的 p'+rowNumber,'copy');
                jump.onclick=()=>revealCommand(boxes[i],j);
                boxes[source].querySelector('summary').after(jump);recorded.delete(name);
            }
        }
    });
}
function jumpToDefinition(article,name){
    const parts=[...article.querySelectorAll('.proof-part')];
    const record=guide.records[active.sourceLine];
    const sections=record.sections||[record,...record.alsoProved||[]].flatMap(r=>r.partialSections||[]);
    for(const [i,part] of sections.entries()){
        const j=part.commands.findIndex(cmd=>definedName(cmd)===name);
        if(j<0)continue;
        revealCommand(parts[i],j,true);
        return;
    }
}
function display(focus=false){
    const match=/^#q-(\d+)(?:\/def\/([^/]+))?$/.exec(location.hash);
    active=questions.get(Number(match?.[1]))||questions.get(guide.order[0]);
    const q=active,line=q.sourceLine,s=guide.library.sectionMap.get(q.section),ch=guide.chapters.find(c=>c.id===s.chapter);
    const recipe=guide.records[line]||{},challenge=explorationFor(q),formal=['p','d'].includes(q.kind);
    const article=byId('solution');article.replaceChildren();
    document.querySelector('.return').href='index.html'+to(line);
    document.title=title(q)+' · 逐题攻略';
    const step=guide.stepByLine.get(line);
    const position=step?'连续攻略':
        challenge?'附录 · 探索题':'附录 · 尚缺完整证明';
    article.append(el('p',position+'　/　'+ch.label+' · '+ch.title+'　/　'+s.title,'location'),el('h1',title(q)),el('pre',questionStatement(q),'target'));
    if(step?.number===1)article.append(el('p','按目录顺序做题，保留工作台里定义过的函数和录下的规则。后面再用到一个名字时，可以点它回看录制或定义的那一行。'));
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
    if(recipe.note)article.append(el('p',questionReferences(recipe.note),'note'));
    if(recipe.complete){
        const proof=el('section');
        proof.append(el('h2',recipe.refutation?'在类型层验证反证':q.kind==='t:='?'定义与验算':'完整证明'));
        if(recipe.refutation)proof.append(el('p','最后一行把题面所求的项当作假设，从这个假设推出 False。可以在类型层逐行检查这份反证。'));
        if(recipe.sections.length)proof.append(el('p',formal?
            '每张推导表从 p0 开始。同一表内分段阅读时，沿用前面的行号和结论。点「复制本表命令」可一次粘贴整表，m 会把结论录成规则。':
            '在原来的类型笔记末尾接着写。下面每条代码占一行，按顺序输入即可。'));
        else proof.append(el('p','前题写下的定义已经满足这道题的要求。保留这些行，回到教材点「'+(q.kind==='t:='?'检查定义':'验证证明')+'」。'));
        if(recipe.budget>10000)proof.append(el('p','这份证明有些行需要较长时间展开。如果工作台提示超时，在「每行最多等待」选 '+recipe.budget/1000+' 秒，再重新验算这一行。','note'));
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
            if(lemma.budget>10000)proof.append(el('p','在「每行最多等待」选 '+lemma.budget/1000+' 秒，再逐行验算。','note'));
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
    if(match?.[2]){try{jumpToDefinition(article,decodeURIComponent(match[2]));}catch(error){if(!(error instanceof URIError))throw error;}}
    else if(focus){article.focus({preventScroll:true});article.scrollIntoView({block:'start'});}
}
try{
    guide=await loadGuide();questions=new Map([...guide.library.byId.values()].map(q=>[q.sourceLine,q]));
    document.querySelector('.return').onclick=event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        try{
            const book=window.opener;
            if(!book||book.closed||book.location.origin!==location.origin||!book.document.getElementById('guide-link'))return;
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
    window.addEventListener('hashchange',()=>display(true));display();
}catch(error){
    console.error(error);
    byId('solution').textContent='攻略没有打开。请刷新页面重试。';
}

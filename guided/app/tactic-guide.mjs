import {recipes,optionalTolls} from '../solutions/tactic-recipes.mjs';
import {traces} from '../solutions/tactic-traces.mjs';
import {tolls} from '../course/economy.mjs';
import {gateTitle} from '../course/unlock-cards.mjs';
import {unlockItems} from '../content/unlock-items.mjs';
import {mass} from './mass.mjs';

export function tacticFor(q,record){
    const line=q.sourceLine,recipe=record?.assistant??recipes[line],result=record?.traceData??traces[line];
    if(!recipe||!result||result.cmd!==record?.sections?.at(-1)?.commands.at(-1))return;
    return {...recipe,...result,target:q.target};
}

function node(tag,cls,text){
    const item=document.createElement(tag);
    if(cls)item.className=cls;
    if(text!=null)item.textContent=text;
    return item;
}

// These tools belong to the optional tactic route. They are not charged
// to the direct proof, even if the same tactic appears on many pages.
export function tacticSources(guide){
    const sources=new Map();
    for(const line of guide.order){
        const recipe=tacticFor({sourceLine:line},guide.records[line]);
        if(recipe)for(const id of optionalTolls(recipe))if(!sources.has(id))sources.set(id,line);
    }
    return sources;
}
// Both controls write one and the same conclusion. The prefix stays in
// place and is never copied as part of either input.
export function finalInput(direct,recipe,copy,sources,line,last){
    const box=node('div','proof-input');
    const controls=node('div','proof-input-controls');
    const label=last?'最后一行的输入方式':'输入方式';
    controls.setAttribute('role','group');
    controls.setAttribute('aria-label',label);
    const assist=node('button','tactic-jump','证明助手 · '+recipe.trace.length+' 步');
    const raw=node('button','tactic-direct','直接输入');
    assist.type=raw.type='button';
    controls.append(node('span',null,label),assist,raw);
    const panel=node('div','tactic-recipe');
    function select(usingAssistant){
        assist.setAttribute('aria-pressed',String(usingAssistant));
        raw.setAttribute('aria-pressed',String(!usingAssistant));
        panel.hidden=!usingAssistant;
        direct.hidden=usingAssistant;
        if(usingAssistant&&!panel.hasChildNodes())fill(panel,recipe,copy,sources,line);
    }
    assist.onclick=()=>select(true);
    raw.onclick=()=>select(false);
    box.append(controls,panel,direct);
    select(true);
    return box;
}

function fill(box,recipe,copy,sources,line){
    const {target,cmd,trace,steps}=recipe;
    const name=cmd.match(/^(\w+)\s*:=/)?.[1];
    const top=node('div','tactic-start');
    function snippet(text,label){
        const wrap=node('div','tactic-snippet'),code=node('code',null,text);
        const button=node('button','copy',label),status=node('span','copy-result');
        status.setAttribute('role','status');
        button.onclick=()=>copy(text,code,status);
        wrap.append(code,button,status);
        return wrap;
    }
    const extras=optionalTolls(recipe).map(id=>tolls.find(t=>t.sourceLine===id));
    if(extras.length){
        const note=node('div','tactic-cost','用到的选购策略');
        for(const item of extras){
            const first=sources.get(item.sourceLine),label=unlockItems(item.grants).join('、');
            if(first===line)note.append(node('span',null,gateTitle(item)+'　'+label+' · '+mass(item.cost)));
            else{
                const a=node('a','tactic-source',label);
                a.href='#q-'+first+'/tactic';a.title='查看首次使用和费用';
                note.append(a);
            }
        }
        note.append('没有这些策略时，选「直接输入」即可。');
        top.append(note);
    }
    top.append(node('div',null,'把目标写入笔记新行，点该行的「证明」。每输入一条命令，按一次回车。'),snippet(target,'复制目标'));
    if(name){
        const save=node('div','tactic-save','完成后，在助手生成的证明行首加上 ');
        save.append(node('code',null,name+' := '),'，再验算一次，以后就能按这个名字引用它。');
        top.append(save);
    }
    top.append(node('div','tactic-instruction','选一步，查看输入该命令前的已知条件和目标。'));
    const body=node('div','tactic-body'),rail=node('div','tactic-rail');
    rail.setAttribute('role','group');
    rail.setAttribute('aria-label','按步骤查看命令');
    const detail=node('div','tactic-detail'),bar=node('div','tactic-bar');
    const count=node('strong'),prev=node('button',null,'上一步'),next=node('button',null,'下一步');
    const view=node('div','tactic-view');
    view.setAttribute('aria-live','polite');
    bar.append(count,prev,next);
    detail.append(bar,view);
    body.append(rail,detail);
    box.append(top,body);
    const finish=name?'助手会把证明写进笔记。在生成的行首加上 '+name+' := 并重新验算，就可以按这个名字引用证明。':
        '助手会生成完整的证明行。回到题卡，点「验证证明」。';
    const sequence=[...steps,['qed','全部分支已完成',finish]];
    let current=0;
    const buttons=sequence.map(([command,branch],i)=>{
        const button=node('button','tactic-step');
        button.title=branch+' · '+command;
        button.setAttribute('aria-label','第 '+(i+1)+' 步，'+button.title);
        button.append(node('span',null,i+1),node('code',null,command));
        if(command==='rfl'||command===sequence[i-1]?.[0]||command===sequence[i+1]?.[0]){
            button.append(node('small',null,branch));
        }
        button.onclick=()=>show(i);
        rail.append(button);
        return button;
    });
    function show(i){
        buttons[current].removeAttribute('aria-current');
        current=i;
        const button=buttons[i];
        button.setAttribute('aria-current','step');
        if(rail.scrollWidth>rail.clientWidth){
            rail.scrollLeft=button.offsetLeft-(rail.clientWidth-button.offsetWidth)/2;
        }
        count.textContent='第 '+(i+1)+' / '+sequence.length+' 步';
        prev.disabled=i===0;
        next.disabled=i===sequence.length-1;
        const [command,branch,why]=sequence[i],{context,goals}=trace[i];
        view.replaceChildren(node('div','tactic-branch',branch));
        if(context.length){
            const scope=node('div','tactic-scope');
            scope.append(node('span',null,'已知'));
            for(const entry of context)scope.append(node('code',null,entry));
            view.append(scope);
        }
        if(goals.length){
            const goal=node('div','tactic-goal','当前目标');
            goal.append(node('code',null,goals[0]));
            view.append(goal);
        }else view.append(node('div','tactic-goal','无目标，请输入 qed 结束。'));
        view.append(node('div','tactic-why',why),snippet(command,'复制命令'));
        if(goals.length>1){
            const pending=node('div','tactic-pending','待处理的分支');
            goals.slice(1).forEach((goal,j)=>{
                const row=node('div');
                // The assistant works on the first goal. A sibling becomes
                // current once all the goals in front of it have closed.
                const at=trace.findIndex((s,k)=>k>i&&s.goals.length===goals.length-j-1);
                const jump=node('button',null,'目标 '+(j+1)+' · '+sequence[at][1]);
                jump.title='查看第 '+(at+1)+' 步';
                jump.onclick=()=>{show(at);buttons[at].focus({preventScroll:true});};
                row.append(jump,node('code',null,goal));
                pending.append(row);
            });
            view.append(pending);
        }
    }
    prev.onclick=()=>show(current-1);
    next.onclick=()=>show(current+1);
    show(0);
}

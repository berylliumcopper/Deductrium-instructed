import {recipes,optionalTolls} from '../solutions/tactic-recipes.mjs';
import {traces} from '../solutions/tactic-traces.mjs';
import {tolls} from '../course/economy.mjs';
import {gateTitle} from '../course/unlock-cards.mjs';
import {unlockItems} from '../content/unlock-items.mjs';
import {mass} from './mass.mjs';

export function tacticFor(q,record){
    const line=q.sourceLine,recipe=record?.assistant??recipes[line],result=record?.traceData??traces[line];
    if(!recipe||!result||result.cmd!==record?.sections?.at(-1)?.commands.at(-1))return;
    if(result.replaced>1){
        const sections=record.sections;
        let i=sections.length-1,j=sections[i].commands.length-result.replaced;
        while(j<0&&i>0)j+=sections[--i].commands.length;
        if(!sections[i].commands[j]?.startsWith(recipe.replaceFrom+' := '))return;
        return {...recipe,...result,target:q.target,start:{i,j}};
    }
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
export function tacticPanel(recipe,copy,sources,line){
    const box=node('details','tactic-recipe');
    const summary=node('summary',null,'证明助手 · '+recipe.trace.length+' 步');
    summary.append(node('span',null,recipe.title));
    box.append(summary);
    box.addEventListener('toggle',function init(){
        if(!box.open)return;
        box.removeEventListener('toggle',init);
        fill(box,recipe,copy,sources,line);
    });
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
    const start=recipe.start;
    let instruction='可以用下面的步骤代替上一行代码。保留前面的笔记，';
    if(start){
        const prefix=start.j?'先写到第 '+(start.i+1)+' 段第 '+start.j+' 行。':
            start.i?'先写完前 '+start.i+' 段。':'本题的证明可以全部用助手完成。';
        instruction=prefix+'从 '+recipe.replaceFrom+' 到 '+name+' 的 '+recipe.replaced+' 行都可以省去。';
    }
    top.append(node('div',null,instruction+'把目标写入新行，点该行的「证明」。'),
        snippet(target,'复制目标'));
    const extras=optionalTolls(recipe).map(id=>tolls.find(t=>t.sourceLine===id));
    if(extras.length){
        const note=node('div','tactic-cost','本示范用到的选购策略');
        for(const item of extras){
            const first=sources.get(item.sourceLine),label=unlockItems(item.grants).join('、');
            if(first===line)note.append(node('span',null,gateTitle(item)+'　'+label+' · '+mass(item.cost)));
            else{
                const a=node('a','tactic-source',label);
                a.href='#q-'+first+'/tactic';a.title='查看首次使用和费用';
                note.append(a);
            }
        }
        top.append(note);
    }
    if(name){
        const save=node('div','tactic-save','完成后，在助手生成的证明行首加上 ');
        save.append(node('code',null,name+' := '),'，再验算一次，名字就和逐行解法一致了。');
        top.append(save);
    }
    top.append(node('div','tactic-instruction','选一步查看输入前的状态。每次在助手中输入一条命令，按回车后看下一步。'));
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

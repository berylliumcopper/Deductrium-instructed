import {compileAssist} from './assist-compile.js';
import {canStartAssist,commandProbe,hypothesisInput,isAssistSource,optionalDraft,scopeSerial} from './assist-source.js';
import {publishRules} from './fs/proof-scope.js';
import {commandText} from './fs/proof-names.js';
import {RuleTree,isFolder} from './library/rule-tree.mjs';

const byId=id=>document.getElementById(id);
const splitLines=text=>text.split(/[;\n]/).map(x=>x.trim()).filter(Boolean);
const autoPreview=text=>text.length<3000&&splitLines(text).length<=32;
const includesPop=text=>/(?:^|[;\s])pop(?=[;\s]|$)/.test(text);
const endsInAssumption=text=>/^(?:cond|var)\s+\S/.test(splitLines(text).at(-1));
const openHyp=cmd=>cmd.cmdBuffer.length===1&&cmd.cmdBuffer[0]==='hyp';
const disabledHint='这段输入已保留。请在「存档与设置」中开启「选修课与辅助工具」，或按 Esc 清空输入。';

// Use the original folder format only on an organised shelf. A flat
// survival library stays flat. Respect an existing folder moved by hand.
function shelfWithMacros(gui,names){
    if(!names.length)return gui.deductions;
    const entries=[...gui.deductions,...names];
    if(!gui.unlockedFolder||!gui.deductions.some(isFolder))return entries;
    const tree=new RuleTree(entries);
    let group=[...tree.nodes.values()].find(n=>n.children&&n.title==='#局部推导');
    if(!group){
        if(gui.deductions.some(n=>scopeSerial(gui.formalSystem.deductions[n]?.from)))return entries;
        group=tree.addFolder(tree.root,'#局部推导');
    }
    if(group.children.some(n=>names.includes(n.title)))return entries;
    tree.move(names,group);
    return tree.serialize();
}

// This is an input method on the existing sheet. Only the ordinary proof
// rows and macros returned by a complete, synchronous check are published.
export function attachForwardInput(gui,access){
    const {cmd,actionInput:input,hintText:hint}=gui;
    gui.reservedScopeNames=gui.missingScopeNames();
    const panel=input.closest('#panel-1');
    const actions=panel.querySelectorAll('[data-assist]');
    const preview=byId('assist-preview'),list=byId('assist-rows'),message=byId('assist-message');
    const check=byId('assist-check');
    const normalTab=byId('classic-ordinary-tab'),localTab=byId('classic-forward-tab');
    const tablist=localTab.parentElement;
    const shared=byId('classic-shared');
    const deduce=shared.querySelector('[data-command=d]');
    const nameButton=shared.querySelector('[data-command=name]');
    const sheetActions=panel.querySelectorAll('[data-command]:not([data-command=d])');
    // Use the same spelling for the visible label and command dispatch.
    for(const button of panel.querySelectorAll('[data-command],[data-assist]')){
        const code=document.createElement('code');
        code.textContent=button.dataset.command||button.dataset.assist;
        button.append(code);
    }
    const ordinary=cmd.actionInputKeydown.bind(cmd);
    const complete=cmd.actionInputChange.bind(cmd);
    const click=cmd.onClickSubAst.bind(cmd);
    const cancel=cmd.cancel.bind(cmd);
    const probe=()=>commandProbe(gui,input.value,{rowNames:gui.optionalEnabled||gui.parkedAssist,lastDeduction:cmd.lastDeduction});
    const hypothesis=()=>hypothesisInput(cmd.cmdBuffer,input.value,gui.formalSystem);
    const draft=()=>gui.optionalEnabled&&canStartAssist(cmd.cmdBuffer)&&isAssistSource(probe())&&!hypothesis();
    const parked=()=>!gui.optionalEnabled&&gui.parkedAssist&&optionalDraft(gui);
    let timer,protectDraft=false,previewed='',enabled=gui.optionalEnabled;

    // Sheet references in a draft denote specific rows. Reordering those
    // rows would change the meaning of the draft after its preview.
    const canMove=gui.draggerP.queryAllowDrag;
    gui.draggerP.queryAllowDrag=()=>!draft()&&!parked()&&canMove();

    // Tabs select a keypad, not a second editor. In particular toggling a
    // tab must not execute a command, end an open prompt or discard a draft.
    function selectTab(forward){
        const local=!!forward&&!tablist.hidden;
        if(gui.localInput&&!local&&includesPop(probe()))gui.savedLocalInput=true;
        if(gui.localInput!==local)cmd.showhints([]);
        gui.localInput=local;
        for(const tab of [normalTab,localTab]){
            const selected=(tab===localTab)===local;
            tab.setAttribute('aria-selected',String(selected));
            tab.tabIndex=selected?0:-1;
            const group=byId(tab.getAttribute('aria-controls'));
            group.hidden=!selected;
            group.setAttribute('role',tablist.hidden?'group':'tabpanel');
            if(tablist.hidden)group.removeAttribute('aria-labelledby');
            else group.setAttribute('aria-labelledby',tab.id);
            // Keep the sheet controls in the same positions before, during
            // and after a draft. They still use the original command handlers.
            if(selected&&shared.parentElement!==group){
                group.prepend(shared);
                group.scrollTop=0;
            }
        }
    }
    normalTab.onclick=()=>selectTab(false);
    localTab.onclick=()=>selectTab(true);
    tablist.onkeydown=e=>{
        if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        selectTab(e.key==='Home'?false:e.key==='End'?true:!gui.localInput);
        (gui.localInput?localTab:normalTab).focus();
    };

    function resetPreview(){
        clearTimeout(timer);
        previewed='';
        preview.hidden=true;
        list.replaceChildren();
        message.textContent='';
    }
    function refresh(){
        resetPreview();
        if(enabled!==gui.optionalEnabled){
            enabled=gui.optionalEnabled;
            cmd.showhints([]);
            cmd.refreshRowPrompt?.();
            if(!enabled&&cmd.cmdBuffer[0]==='name'){
                // Keep a partially entered command as editable draft text.
                const text=[...cmd.cmdBuffer,input.value].join(' ');
                cmd.escClear=true;
                cmd.clearCmdBuffer();
                input.value=text;
            }
            gui.parkedAssist=!enabled&&optionalDraft(gui);
            if((!enabled&&protectDraft)||hint.textContent===disabledHint)hint.textContent='请输入命令';
        }
        const permissions=enabled?access():{};
        const available=Object.values(permissions).some(Boolean);
        tablist.hidden=!available;
        check.hidden=!available;
        nameButton.hidden=!enabled;
        // A saved local "pop" must never become a classic undo simply
        // because the local keypad is hidden. Keep the intent with its text.
        if(!available&&gui.localInput&&input.value)gui.savedLocalInput=true;
        selectTab(gui.localInput||gui.savedLocalInput);
        if(available)gui.savedLocalInput=false;
        for(const button of actions){
            const op=button.dataset.assist;
            const show=op==='pop'?permissions.cond||permissions.var:
                op==='d msbt<'?permissions.iff||(permissions.reverse&&gui.deductions.includes('.=s')):
                op==='mcpt'?permissions.tautology:op==='mcnt'?permissions.rename:
                op==='d msbt>'?permissions.msbt||permissions.iff:permissions[op];
            button.hidden=!show;
        }
        updateDraft();
        if(draft())hint.textContent=help();
        else if(parked())hint.textContent=disabledHint;
    }
    function updateDraft(){
        const active=draft(),protect=active||parked();
        // Keep ordinary commands in place while a draft is waiting. Their
        // native disabled state belongs to multi-step prompts like hyp.
        if(protectDraft!==protect)for(const button of sheetActions){
            if(protect)button.setAttribute('aria-disabled','true');
            else button.removeAttribute('aria-disabled');
        }
        protectDraft=protect;
        if(parked())deduce.setAttribute('aria-disabled','true');
        else deduce.removeAttribute('aria-disabled');
        // Typing cond instead of clicking it can leave the repeated hyp
        // prompt pending. Allow d to continue that draft in either case.
        if(openHyp(cmd))deduce.disabled=!active;
        const open=active&&splitLines(input.value).reduce((n,s)=>n+(s==='pop'?-1:/^(cond|var)\s/.test(s)?1:0),0)>0;
        panel.querySelector('[data-assist=pop]').disabled=!open;
        check.disabled=!active;
        input.classList.toggle('assisting',active);
        input.rows=active?Math.min(4,Math.max(2,input.value.split('\n',4).length)):2;
    }
    function write(text,start=input.value.length,end=start){
        input.setRangeText(text,start,end,'end');
        input.focus();
        input.scrollTop=input.scrollHeight;
        input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function finishHyp(){
        const text=input.value;
        cmd.escClear=true;
        cmd.clearCmdBuffer();
        input.value=text;
    }
    function newLine(command){
        if(!gui.optionalEnabled||input.readOnly)return;
        cmd.resetFailure();
        // After Esc leaves the last macro view, entr is waiting for another
        // rule. A new local step can leave that empty prompt just like hyp.
        const inspecting=cmd.cmdBuffer.length===1&&cmd.cmdBuffer[0]==='entr'&&!cmd.views.length;
        if(openHyp(cmd)&&draft())finishHyp();
        if((openHyp(cmd)||inspecting)&&!input.value.trim())cmd.cancel();
        if(cmd.cmdBuffer.length){
            hint.textContent='先完成当前命令，或按 Esc 结束它。';
            return;
        }
        if(!draft()&&input.value.trim()){
            hint.textContent='请先执行输入栏里已有的命令。';
            return;
        }
        write((/[^\s;][ \t]*$/.test(input.value)?'\n':'')+command+(command==='pop'?'\n':' '));
    }
    function insert(token){
        if(input.readOnly)return;
        const reference=!preview.hidden&&/^p?\d+$/.test(token);
        const start=input.selectionStart;
        write((start&&!/[\s;]$/.test(input.value.slice(0,start))?' ':'')+token+' ',start,input.selectionEnd);
        // A reader can click the two premises of mp in quick succession.
        // Rebuild the preview now instead of leaving its buttons absent
        // until the typing delay expires. No old scope or row is reused.
        if(reference&&draft()&&autoPreview(input.value))run(true,true);
    }
    function row({id,depth,op,value},closed=false,available=true){
        const line=document.createElement('div');
        line.className='assist-row'+(closed?' closed':'');
        line.style.paddingInlineStart=(6+Math.min(8,depth)*12)+'px';
        const ref=document.createElement('button'),label=document.createElement('small');
        ref.type='button';
        ref.textContent=String(id);
        ref.disabled=!available||(op==='var'&&!closed);
        ref.title=!available?'这行不能用作当前前提':ref.disabled?'任取的变量不能用作前提':'插入第 '+id+' 行的编号';
        ref.onclick=()=>insert(String(id));
        label.textContent=closed?available?'收回后':'提交时':({var:'任取',cond:'假设',match:'匹配',mcnt:'换名',mcpt:'命题推理',d:'推导'})[op]??op;
        line.append(ref,label);
        const formula=document.createElement('span');
        if(op==='var'&&!closed)formula.textContent=value;
        else formula.append(gui.ast2HTML(available?'draft'+id:'-',cmd.astparser.parse(value),false));
        line.append(formula);
        list.append(line);
    }
    function render(result,error){
        resetPreview();
        const rows=result?.rows??error?.rows??[];
        const scopes=[];
        let final;
        const close=()=>{
            const top=scopes.pop();
            if(!top.closed)return;
            if(top.explicit)row({...top,value:top.closed},true,!scopes.some(s=>s.explicit));
            else final=top;
        };
        for(const item of rows){
            while(scopes.length&&scopes.at(-1).depth>=item.depth)close();
            row(item,false,!item.explicit&&!scopes.some(s=>s.explicit));
            if(item.op==='cond'||item.op==='var')scopes.push(item);
        }
        while(scopes.length)close();
        if(final&&!error)row({...final,value:final.closed},true,false);
        message.classList.toggle('error',!!error);
        message.textContent=error?String(error.message||error):'';
        preview.hidden=!list.childElementCount&&!message.textContent;
        if(!preview.hidden)preview.scrollIntoView({block:'end'});
    }
    function help(){
        const current=input.value.slice(0,input.selectionStart).split(/[;\n]/).at(-1).trim();
        const [op,name]=current.split(/\s+/);
        if(op==='d'&&/^msbt[<>]/.test(name)){
            const source=name.endsWith('(mcpt)')?'互推模板　':name.includes('(')?'':'依据行号　';
            return 'd '+name+'　'+source+'目标行号或公式　位置';
        }
        switch(op){
            case 'mcpt':return 'mcpt　公式（式内不留空格）';
            case 'mcnt':return 'mcnt　行号或公式　换名表（如 {.,z}）';
            case 'cond':return 'cond　假设的命题';
            case 'var':return 'var　变量名';
            case 'match':return 'match　全称命题行号　前提行号…';
            case 'd':return name==='mp'?'d mp　蕴含式行号　前件行号':'d　规则名　前提行号…　代入项…';
            case 'pop':return 'pop　收回最内层的假设或变量';
            default:return '';
        }
    }
    function run(peek,typing=false){
        clearTimeout(timer);
        if(!gui.optionalEnabled)return;
        const source=commandText(input.value);
        let result;
        try{
            result=compileAssist(gui,source,access(),{preview:peek,typing});
        }catch(error){
            // An incomplete final line is normal while typing. Retain the
            // usable prefix and reserve error messages for an explicit check.
            if(typing){
                if(!previewed||error.rows?.length)render({rows:error.rows||[],names:[]});
            }
            else{
                render(null,error);
                hint.textContent=help();
            }
            return;
        }
        if(peek){
            render(result);
            if(!result.rows.some(r=>r.op==='cond'||r.op==='var'))previewed=input.value.trimEnd();
            hint.textContent=help();
            return true;
        }
        const {trial,names}=result;
        const shelf=shelfWithMacros(gui,names);
        const first=gui.formalSystem.propositions.length;
        publishRules(gui.formalSystem,trial);
        gui.formalSystem.propositions=trial.propositions;
        gui.deductions=shelf;
        const end=trial.propositions.length-1;
        cmd.lastDeduction=trial.propositions[end].from.deductionIdx;
        cmd.batchRemainder=null;
        cmd.escClear=true;
        cmd.clearCmdBuffer();
        refresh();
        if(names.length)gui.updateDeductionList();
        gui.updatePropositionList(true);
        gui.propositionList.lastElementChild?.scrollIntoView({block:'nearest'});
        hint.textContent='已加入 p'+first+(end>first?' 至 p'+end:'')+'。'+
            (names.length?'已录下 '+names.join('、')+'，可在规则库查看推导。':'');
        gui.onStateChange();
        return true;
    }
    function previewSoon(){
        // Keep already checked lines clickable when appending a step.
        // An edit in that prefix, a sheet change or a scope change clears it.
        const source=input.value;
        if(previewed&&source.startsWith(previewed)&&/^[ \t]*[;\n]/.test(source.slice(previewed.length)))clearTimeout(timer);
        else resetPreview();
        updateDraft();
        if(!draft())return;
        hint.textContent=help();
        // Do not run imported drafts on load, switch, rename or setting changes.
        // Explicit previews and commits always re-read the sheet and permissions.
        if(autoPreview(source))
            timer=setTimeout(()=>{
                if(input.isConnected&&source===input.value&&draft())run(true,true);
            },320);
    }
    for(const button of actions){
        button.title=button.dataset.assist;
        button.onclick=()=>{if(!button.hidden)newLine(button.dataset.assist);};
    }
    input.addEventListener('selectionchange',()=>{
        if(draft())hint.textContent=help();
    });
    check.onclick=()=>{if(draft())run(true);};
    cmd.actionInputChange=()=>{
        if(!input.value.trim())gui.savedLocalInput=gui.parkedAssist=false;
        if(parked()){
            updateDraft();
            cmd.showhints([]);
            hint.textContent=disabledHint;
            return;
        }
        if(hint.textContent===disabledHint)hint.textContent='请输入命令';
        if(!draft()){
            if(!preview.hidden||protectDraft){
                resetPreview();
                updateDraft();
                hint.textContent='请输入命令';
            }
            return complete();
        }
        cmd.showhints([]);
        previewSoon();
    };
    cmd.cancel=()=>{
        const active=draft()||parked();
        cancel();
        if(active)refresh();
    };
    cmd.actionInputKeydown=e=>{
        if(!gui.optionalEnabled&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&canStartAssist(cmd.cmdBuffer)){
            // Do not run an ordinary prefix of a pasted local proof. The
            // interactive 1.0 command "mcpt formula" still asks for a name.
            const text=hypothesis()?'':probe().trim();
            const blocked=parked()||splitLines(text).some(line=>{
                if(line==='pop')return gui.savedLocalInput;
                const op=line.split(/\s/,1)[0];
                if(op==='mcpt')return gui.savedLocalInput&&isAssistSource(line);
                if(op==='d')return isAssistSource(line);
                return (op==='name'||isAssistSource(line))&&!gui.lookupRule(op);
            });
            if(blocked){
                e.preventDefault?.();
                hint.textContent=disabledHint;
                return;
            }
        }
        if((gui.localInput||gui.savedLocalInput)&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!draft()&&canStartAssist(cmd.cmdBuffer)&&
            splitLines(probe()).includes('pop')){
            e.preventDefault?.();
            hint.textContent=cmd.localPopHint();
            return;
        }
        if(!draft()||e.key!=='Enter'||e.isComposing||e.shiftKey){
            // Autocomplete and chained commands can resolve to a pop only
            // *after* tokenisation. A toolbar click bypasses text entry.
            if(e.key!=='Enter'||(!gui.localInput&&!gui.savedLocalInput))return ordinary(e);
            cmd.guardLocalPop=true;
            try{return ordinary(e)}finally{
                cmd.guardLocalPop=false;
                // Rolling a failed line back restores its text after the
                // command parser has reset the input. A retry is still local.
                if(!gui.localInput&&includesPop(probe()))gui.savedLocalInput=true;
            }
        }
        e.preventDefault?.();
        cmd.resetFailure();
        if(openHyp(cmd))finishHyp();
        cmd.showhints([]);
        if(endsInAssumption(input.value)){
            if(run(true)&&!input.value.endsWith('\n'))write('\n');
            return;
        }
        run(false);
    };
    cmd.onClickSubAst=(name,formula)=>{
        if(parked()){hint.textContent=disabledHint;return;}
        if(!draft())return click(name,formula);
        const line=input.value.slice(0,input.selectionStart).split(/[;\n]/).at(-1).trim();
        const [op,rule,...args]=line.split(/\s+/);
        const rewriting=op==='d'&&/^msbt[<>]/.test(rule);
        if(rewriting&&!args.length&&rule.length===5&&gui.deductions.includes(name)){
            const end=input.selectionStart;
            const start=input.value.slice(0,end).trimEnd().length;
            return write('('+name+') ',start,end);
        }
        const ordinary=op==='d'&&rule&&!rewriting&&gui.lookupRule(rule);
        if(op==='cond'||op==='var'||op==='mcpt'||(ordinary&&args.length>=ordinary.conditions.length))
            return insert(formula.replaceAll(' ',''));
        if(name==='-')return; // A closed scope's inner rows are no longer premises.
        if(/^p\d+$/.test(name))return insert(name);
        if(/^draft\d+$/.test(name))return insert(name.slice(5));
        if(gui.deductions.includes(name))return line==='d'?insert(name):newLine('d '+name);
        if(formula)insert(formula.replaceAll(' ',''));
    };
    // The native row-info click copies a command by first clearing the
    // whole input. In a draft it should insert a reference instead.
    gui.propositionList.addEventListener('click',event=>{
        const cell=event.target.closest('.info');
        if(!cell||(!draft()&&!parked()))return;
        event.stopPropagation();
        if(parked()){hint.textContent=disabledHint;return;}
        if(cell.dataset.proofRow!=null)insert('p'+cell.dataset.proofRow);
    },true);
    panel.querySelector('.command-toolbar').addEventListener('click',e=>{
        const button=e.target.closest('[data-command]');
        if(button&&parked()){
            e.stopPropagation();
            hint.textContent=disabledHint;
            return;
        }
        if(!button||(!draft()&&!input.readOnly))return;
        e.stopPropagation();
        if(input.readOnly)return;
        if(button.dataset.command==='d')newLine('d');
        else hint.textContent='请先提交这段推导，或按 Esc 取消。';
    },true);
    gui.refreshForwardInput=refresh;
    refresh();
}

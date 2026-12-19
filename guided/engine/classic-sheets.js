import {hasProofWork,sameProof} from './question-drafts.js';
import {ASTMgr} from './fs/astmgr.js';
import {SavesParser} from './fs/savesparser.js';
import {stageRules,publishRules,replayRow,replayInline,saveOrigins,attachOrigins} from './fs/proof-scope.js';

const codec=new SavesParser(),ast=new ASTMgr();
const promptText=(tokens,text='')=>[...tokens,text].filter(v=>typeof v==='number'||typeof v==='string'&&v&&v!=='## error').join(' ');
const newId=()=>Array.from(crypto.getRandomValues(new Uint32Array(4)),v=>v.toString(16).padStart(8,'0')).join('');
const button=(label,click)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=click;return b;};

// The active sheet lives in FormalSystem.propositions. All other sheets are
// ordinary save records. Switching sheets does not replay a macro or add a rule.
export class ClassicSheets {
    constructor(gui,saved,changed,sheetReader){
        this.gui=gui;this.changed=changed;this.prior=saved;
        this.nav=document.getElementById('classic-sheets');
        const book=saved?.classic;
        this.sheets=book?structuredClone(book.sheets):[{id:newId(),name:'推理表 1',rows:[],input:''}];
        this.current=book?.index??0;
        gui.validateDefinition=(trial,symbol)=>this.validateDefinition(trial,symbol);
        gui.preparePrefixRename=rename=>this.preparePrefixRename(rename);
        const rows=this.rows();
        if(book&&JSON.stringify(rows)!==JSON.stringify(this.sheets[this.current].rows)){
            this.current=this.sheets.push({id:newId(),name:'导入的推理表',rows,input:''})-1;
        }
        this.sheets[this.current].rows=rows;
        this.restoreShelf(book?.decimals);
        if(!book?.notebookImported&&saved?.notebook)this.prependNotebook(saved.notebook,sheetReader);
        this.restoreTables();
        this.targets=new Map();
        this.installBatchInput();
        this.render();
    }
    prependNotebook(notebook,sheetReader){
        const old=notebook.s.sheets;
        if(!old.some(s=>s.cmds.replace(/[;\s]/g,'')))return;
        let read;
        try{read=sheetReader?.(notebook,this.gui);}catch{/* Retain the commands in their own tabs. */}
        const restored=[];
        for(const [index,{cmds,name}] of old.entries()){
            if(!cmds.replace(/[;\s]/g,''))continue;
            const id=notebook.sheetIds?.[index];
            const sheet={
                id:typeof id==='string'&&id&&![...this.sheets,...restored].some(s=>s.id===id)?id:newId(),
                name:name.trim().replace(/^\*\*(.+)\*\*$/,'$1')||'表 '+(index+1),
                input:'',rows:[],notebookIndex:index
            };
            try{
                const rows=read?.(cmds);
                if(rows?.length){this.replayDraft(rows,sheet.name);sheet.rows=rows;}
            }catch{/* An incompatible sheet must not discard the other sheets. */}
            if(!sheet.rows.length)sheet.originalCommands=cmds;
            restored.push(sheet);
        }
        this.sheets.unshift(...restored);
        this.current+=restored.length;
    }
    // The save format records a generated rule by its shelf name. Indexing
    // a formula for search never installs it in the live proof environment.
    restoreShelf(decimals=[]){
        const gui=this.gui,fs=gui.formalSystem;
        // The native codec omits generated literals. The unqualified decimal
        // name is ambiguous if the real-number tool was unlocked later.
        for(const [name,kind] of decimals){
            if(!/^d[+-]?\d+\.\d*$/.test(name)||!['Q','R'].includes(kind)||!fs.fastmetarules.includes(kind))continue;
            if(kind==='R')fs.generateRLiteralDef(name);
            else fs.generateQLiteralDef(name);
        }
        // Earlier saves lack that field. Reconstruct literal dependencies
        // through exactly the same permission checks as a typed command.
        const used=new Set();
        for(const d of Object.values(fs.deductions)){
            if(!d.from.endsWith('*'))continue;
            for(const step of d.steps??[])used.add(step.deductionIdx);
        }
        for(const name of used){
            if(!name.includes('.'))continue;
            const atoms=[];
            try{fs.getAtomDeductionTokens(name,atoms);}catch{continue;}
            for(const atom of atoms)if(/^d[+-]?\d+\.\d*$/.test(atom)&&!fs.deductions[atom])gui.getDeduction(atom);
        }
        for(const name of gui.deductions){
            if(fs.deductions[name] || name.startsWith('< f >'))continue;
            const trial=stageRules(fs,[]);
            try{
                if(gui.getDeduction(name,trial))publishRules(fs,trial);
            }catch{
                // Keep the entry for editing if a dependency is unavailable.
            }
        }
    }
    decimalKinds(){
        const fs=this.gui.formalSystem,entries=[];
        for(const key of Object.keys(fs.deductions)){
            if(/^d[+-]?\d+\.\d*$/.test(key))
                entries.push([key,fs.deductions[key].conclusion.nodes[0].name.endsWith('r')?'R':'Q']);
        }
        return entries;
    }
    // Validate saved proofs once at the import boundary. Keep failed records
    // intact and outside the live table, even if the active record failed.
    restoreTables(){
        this.invalid=new Map();
        const fs=this.gui.formalSystem;
        for(const [i,sheet] of this.sheets.entries()){
            if(!sheet.rows.length)continue;
            try{
                const trial=this.replayDraft(sheet.rows,sheet.name,sheet.inline);
                publishRules(fs,trial);
                if(i===this.current)fs.propositions=trial.propositions;
            }catch(error){this.invalid.set(sheet,error.message);}
        }
        if(this.invalid.has(this.sheets[this.current])){
            const why=this.invalid.get(this.sheets[this.current]);
            this.sheets.push({id:newId(),name:'空白推理表',input:'',rows:[]});
            this.activate(this.sheets.length-1,[]);
            this.gui.hintText.innerText=why+' 原文已保留。';
        }else this.restoreInput(this.sheets[this.current]);
    }
    rows(){return this.gui.getProps().map(p=>codec.serializeProposition(p));}
    // Definitions are shared, premises are not. Check each sheet in its own
    // context with the proposed signature before publishing any change.
    validateDefinition(trial,symbol){
        for(const [i,sheet] of this.sheets.entries()){
            if(i===this.current||!sheet.rows.length)continue;
            const other=Object.create(trial);
            other.propositions=sheet.rows.map(row=>codec.deserializeProposition(row));
            try{other.isNameCanBeNewFnOrVerb(symbol);}
            catch(error){throw Error('「'+sheet.name+'」'+error);}
        }
    }
    // A restored prompt is shown as editable text. Its recorded slots are
    // still authoritative only while the displayed prefix remains untouched.
    restoredPrefix(){
        const sheet=this.sheets[this.current];
        return !this.gui.cmd.cmdBuffer.length && !sheet.input && Array.isArray(sheet.pending) &&
            this.gui.actionInput.value===promptText(sheet.pending) ? sheet.pending : null;
    }
    preparePrefixRename(rename){
        const prefix=this.restoredPrefix();
        if(!prefix)return;
        const next=prefix.slice();
        for(const i of this.gui.cmd.promptRuleSlots(prefix))next[i]=rename(prefix[i]);
        if(next.every((token,i)=>token===prefix[i]))return;
        return ()=>{
            this.sheets[this.current].pending=next;
            this.gui.actionInput.value=promptText(next);
        };
    }
    capture(){
        const sheet=this.sheets[this.current],cmd=this.gui.cmd;
        sheet.rows=this.rows();
        const origins=saveOrigins(this.gui.getProps(),codec);
        if(origins.length)sheet.inline=origins;
        else delete sheet.inline;
        const buffer=cmd.cmdBuffer, text=this.gui.actionInput.value;
        const unchanged=this.restoredPrefix();
        if(!unchanged)delete sheet.pending;
        delete sheet.selection;
        if(unchanged || buffer[0]==='entr')sheet.input='';
        // Escape can still recover a rejected argument until the user
        // supplies a replacement command. Never prefix that new input.
        else if(buffer.at(-1)==='## error' && text)sheet.input=text;
        else if(buffer.length && !buffer.includes('## error') &&
            (text || cmd.promptRuleSlots(buffer).length || buffer.some(v=>typeof v==='string' && v.includes(' ')) || ['hyp','copy'].includes(buffer[0]))){
            sheet.pending=buffer.slice();
            sheet.input=text;
            const {selectionStart,selectionEnd}=this.gui.actionInput;
            if(selectionStart!==text.length)sheet.selection=[selectionStart,selectionEnd];
        }else sheet.input=promptText(buffer,text);
        sheet.lastDeduction=cmd.lastDeduction;
        sheet.batchRetry=!!sheet.input&&cmd.batchRemainder===sheet.input;
        return sheet;
    }
    restoreInput(sheet){
        const {cmd,actionInput}=this.gui;
        cmd.lastDeduction=typeof sheet.lastDeduction==='string' && sheet.lastDeduction!=='.'?sheet.lastDeduction:null;
        cmd.batchRemainder=sheet.batchRetry?sheet.input:null;
        const pending=sheet.pending;
        actionInput.value=sheet.input;
        if(!Array.isArray(pending)||!pending.length||sheet.batchRetry)return;
        const bare=!sheet.input && !pending.some(v=>typeof v==='string' && v.includes(' ')) &&
            !['hyp','copy'].includes(pending[0]);
        if(bare || !cmd.restorePrompt(pending)){
            actionInput.value=promptText(pending,sheet.input);
            return;
        }
        actionInput.value=sheet.input;
        const range=sheet.selection;
        const [start,end]=Array.isArray(range)&&range.length===2&&range.every(Number.isInteger)
            ?range:[actionInput.value.length,actionInput.value.length];
        actionInput.setSelectionRange(start,end);
        cmd._selStart=actionInput.selectionStart;
        cmd._selEnd=actionInput.selectionEnd;
        if(sheet.input && pending[0]==='d')cmd.actionInputChange();
    }
    save(){
        this.capture();
        return {...(this.prior?.notebook?{notebook:this.prior.notebook}:{}),active:true,
            classic:{index:this.current,sheets:structuredClone(this.sheets),decimals:this.decimalKinds(),
                ...(this.prior?.notebook?{notebookImported:true}:{})}};
    }
    captureDraft(){
        const draft={classic:true,...structuredClone(this.capture())};
        const rule=draft.lastDeduction && this.gui.lookupRule(draft.lastDeduction);
        if(rule)draft.lastFormula=this.gui.cmd.astparser.stringifyTight(rule.value);
        return draft;
    }
    // A draft can outlive a deleted or redefined macro. Rebuild the proof
    // from its commands before changing any tab, even if the sheet ID matches.
    replayDraft(rows,label='草稿',inline=[]){
        const gui=this.gui,trial=stageRules(gui.formalSystem,[]);
        const starts=new Map(inline);
        for(let index=0;index<rows.length;index++){
            if(starts.has(index)){
                try{
                    const count=replayInline(gui,trial,rows,index,starts.get(index),codec);
                    if(count){index+=count-1;continue;}
                }catch{
                    // The block may have been edited since expansion. All
                    // ordinary rows must then pass their own checks below.
                }
            }
            try{
                const row=codec.deserializeProposition(rows[index]);
                if(!row.from&&!(gui.unlockedMacro&&gui.unlockedHyp))
                    throw Error('当前尚未取得输入假设的权限。');
                replayRow(trial,row,name=>gui.getDeduction(name,trial));
            }catch(error){
                throw Error(label+' p'+index+' 无法恢复。'+(error.message||error));
            }
        }
        return trial;
    }
    resumeDraft(draft,protect=false){
        if(!Array.isArray(draft.rows))throw Error('这份草稿使用旧格式。请在推理表栏前面的表中查找相应命令。');
        if(!hasProofWork(draft))return {skipped:true};
        const trial=this.replayDraft(draft.rows,'草稿',draft.inline);
        this.capture();
        let i=this.sheets.findIndex(s=>s.id===draft.id);
        const prior=this.sheets[i];
        const separate=!!(protect&&prior&&hasProofWork(prior)&&!sameProof(prior,draft));
        if(separate){
            // A backup from an earlier version may still point at the
            // original tab after a previous restore created a private copy.
            i=sameProof(this.sheets[this.current],draft)?this.current:-1;
        }
        // Older question drafts have no sheet ID. Reuse their existing copy
        // on the first visit and send its stable ID back to the book.
        if(!draft.id){
            const matches=s=>!this.invalid.has(s)&&!s.originalCommands&&sameProof(s,draft);
            i=matches(this.sheets[this.current])?this.current:this.sheets.findIndex(matches);
            if(i>=0){
                this.switchTo(i);
                const {id,name}=this.sheets[i];
                return {id,name};
            }
        }
        const create=i<0||this.invalid.has(this.sheets[i]);
        if(create){
            let name=draft.name||'推理表 '+(this.sheets.length+1);
            if(separate){
                const base=name.replace(/(?:（(?:草稿|副本)(?: \d+)?）)+$/,'');
                const used=new Set(this.sheets.map(s=>s.name));
                name=base+'（副本）';
                for(let n=2;used.has(name);n++)name=base+'（副本 '+n+'）';
            }
            i=this.sheets.length;this.sheets.push({id:newId(),name});
        }
        let lastDeduction=draft.lastDeduction??null;
        if(lastDeduction && draft.lastFormula){
            const rule=this.gui.lookupRule(lastDeduction);
            if(!rule || this.gui.cmd.astparser.stringifyTight(rule.value)!==draft.lastFormula)lastDeduction=null;
        }
        Object.assign(this.sheets[i],{rows:structuredClone(draft.rows),input:draft.input||'',lastDeduction,
            pending:structuredClone(draft.pending),selection:structuredClone(draft.selection),batchRetry:!!draft.batchRetry});
        this.sheets[i].inline=saveOrigins(trial.propositions,codec);
        publishRules(this.gui.formalSystem,trial);
        this.activate(i,trial.propositions);this.changed();
        const {id,name}=this.sheets[i];
        if(id!==draft.id)return {separate:separate&&create,id,name};
    }
    activate(i,props){
        // Parse before changing the current index. A failed parse cannot
        // redirect the next autosave into another sheet.
        if(!props){
            const sheet=this.sheets[i];
            props=sheet.rows.map(r=>codec.deserializeProposition(r));
            attachOrigins(props,sheet.inline,codec);
        }
        const cmd=this.gui.cmd;
        cmd.escClear=true;cmd.clearCmdBuffer();cmd.showhints([]);
        this.current=i;this.gui.formalSystem.propositions=props;
        this.gui.updatePropositionList(true);
        this.restoreInput(this.sheets[i]);
        this.render();
    }
    switchTo(i){
        if(this.current===i)return;
        if(this.invalid.has(this.sheets[i])){
            this.gui.hintText.innerText=this.invalid.get(this.sheets[i])+' 原文已保留。';
            return;
        }
        this.capture();this.activate(i);this.changed();
    }
    refreshActions(){
        if(!this.copyButton)return;
        const {cmd,actionInput}=this.gui;
        // capture() excludes the read-only expansion prompt from a copy.
        const viewing=cmd.cmdBuffer[0]==='entr';
        this.copyButton.hidden=!this.sheets[this.current].originalCommands&&
            !hasProofWork({rows:this.gui.getProps(),input:viewing?'':actionInput.value,pending:viewing?[]:cmd.cmdBuffer});
    }
    add(copy=false,index=this.current){
        this.capture();
        if(copy&&this.invalid.has(this.sheets[index]))return this.switchTo(index);
        const src=this.sheets[index];
        if(copy&&!hasProofWork(src)&&!src.originalCommands)return;
        const item=copy?{...structuredClone(src),id:newId(),name:src.name+' 副本'}:
            {id:newId(),name:'推理表 '+(this.sheets.length+1),rows:[],input:''};
        this.sheets.push(item);this.activate(this.sheets.length-1);this.changed();
    }
    render(){
        const nav=this.nav,active=this.sheets[this.current];
        nav.replaceChildren();
        const tabs=document.createElement('div');tabs.className='classic-tabs';tabs.setAttribute('role','tablist');
        const drop=(target,run)=>{
            target.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-deductrium-sheet'))e.preventDefault();};
            target.ondrop=e=>{const id=e.dataTransfer.getData('application/x-deductrium-sheet'),i=this.sheets.findIndex(s=>s.id===id);if(i<0)return;e.preventDefault();run(i);};
        };
        for(const [i,sheet] of this.sheets.entries()){
            const b=button(sheet.name,()=>this.switchTo(i));b.setAttribute('role','tab');b.setAttribute('aria-selected',String(active===sheet));
            b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('application/x-deductrium-sheet',sheet.id);
            b.ondblclick=()=>rename();
            drop(b,idx=>{if(idx===i)return;this.capture();const [moved]=this.sheets.splice(idx,1);this.sheets.splice(i,0,moved);
                this.current=this.sheets.indexOf(active);this.render();this.changed();});
            tabs.append(b);
        }
        const rename=()=>{
            const input=document.createElement('input');input.setAttribute('aria-label','推理表名称');input.value=active.name;
            const target=tabs.querySelector('[aria-selected=true]');target.replaceWith(input);input.focus();input.select();
            let done=false;const finish=commit=>{if(done)return;done=true;if(commit&&input.value.trim()){active.name=input.value.trim();active.userNamed=true;this.changed();}this.render();};
            input.onkeydown=e=>{if(['Enter','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();finish(e.key==='Enter');}};
            input.onblur=()=>finish(true);
        };
        const add=button('＋',()=>this.add());add.setAttribute('aria-label','新建推理表');add.title='新建推理表；把表签拖到这里可复制';
        drop(add,i=>this.add(true,i));
        nav.append(tabs,add,button('改名',rename));
        if(this.sheets.length>1)nav.append(button('关闭表',()=>{
            if((hasProofWork(this.capture())||active.originalCommands)&&!confirm('关闭「'+active.name+'」并移除其中的内容？'))return;
            this.sheets.splice(this.current,1);
            const next=this.sheets.findIndex((sheet,i)=>i>=this.current&&!this.invalid.has(sheet));
            const fallback=next>=0?next:this.sheets.findIndex(sheet=>!this.invalid.has(sheet));
            if(fallback<0)this.sheets.push({id:newId(),name:'空白推理表',input:'',rows:[]});
            this.activate(fallback<0?this.sheets.length-1:fallback);this.changed();}));
        this.copyButton=button('复制表',()=>this.add(true));
        nav.append(this.copyButton);
        this.refreshActions();
        for(const [sheet,why] of this.invalid){
            const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
            summary.textContent=why+' 查看原文';
            pre.textContent=JSON.stringify(sheet.rows,null,2);
            details.append(summary,pre);nav.append(details);
        }
        document.getElementById('sheet-original')?.remove();
        if(active.originalCommands){
            const box=document.createElement('div'),pre=document.createElement('pre');
            box.id='sheet-original';
            box.textContent='这张表的旧命令未能通过当前规则复核。下方保留原文，未计入证明。';
            pre.textContent=active.originalCommands.split(';').join('\n');
            box.append(pre);
            document.getElementById('prop-list').before(box);
        }
    }
    fillLine(text){
        const cmd=this.gui.cmd;
        if(!this.gui.actionInput.value.trim()||this.gui.actionInput.value===text)cmd.resetFailure();
        if(cmd.cmdBuffer.length===1&&cmd.cmdBuffer[0]==='hyp'&&!this.gui.actionInput.value.trim()){
            cmd.escClear=true;cmd.clearCmdBuffer();
        }
        if(this.gui.cmd.cmdBuffer.length||(this.gui.actionInput.value.trim()&&this.gui.actionInput.value!==text))
            throw Error('输入栏里还有一条命令。先执行它或按 Esc 清空，再填入这一步。');
        this.gui.cmd.escClear=true;this.gui.cmd.clearCmdBuffer();this.gui.actionInput.value=text;
        this.gui.actionInput.focus();this.gui.actionInput.dispatchEvent(new Event('input',{bubbles:true}));
    }
    installBatchInput(){
        const gui=this.gui,cmd=gui.cmd,input=gui.actionInput;
        const original=cmd.actionInputKeydown.bind(cmd);
        cmd.actionInputKeydown=e=>{
            if(e.key!=='Enter')return original(e);
            if(e.shiftKey||e.isComposing)return;
            e.preventDefault?.();
            cmd.resetFailure();
            // A full command after a hypothesis starts a new action. A bare
            // formula still uses the original repeated hypothesis entry.
            const entered=input.value;
            if(cmd.cmdBuffer.length===1&&cmd.cmdBuffer[0]==='hyp'&&/^(?:hyp|d|m)\s+\S/.test(entered.trim())){
                cmd.escClear=true;cmd.clearCmdBuffer();input.value=entered;
            }
            const retry=cmd.batchRemainder===input.value;
            cmd.batchRemainder=null;
            if(!retry&&!input.value.trim().includes('\n'))return original(e);
            if(cmd.cmdBuffer.length){gui.hintText.textContent='先按 Esc 结束当前命令，再粘贴多行证明。';return;}
            const lines=input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
            const priorMode=gui.skipRendering;
            const initialRules=gui.deductions;
            gui.skipRendering=true;
            cmd.showhints([]);
            try{
                for(const [i,line] of lines.entries()){
                    if(cmd.runProofLine(line))continue;
                    const why=gui.hintText.innerText;
                    cmd.escClear=true;cmd.clearCmdBuffer();
                    cmd.batchRemainder=input.value=lines.slice(i).join('\n');
                    gui.hintText.textContent='停在第 '+(i+1)+' 条。'+why;
                    break;
                }
            }finally{
                gui.skipRendering=priorMode;
                if(!priorMode){
                    if(initialRules!==gui.deductions)gui.updateDeductionList();
                    gui.updatePropositionList(true);
                }
                this.changed();
            }
        };
    }
    check(q){
        if(!this.targets.has(q.id))this.targets.set(q.id,this.gui.cmd.astparser.parse(q.target));
        const target=this.targets.get(q.id),fs=this.gui.formalSystem;
        // Internal helper rules can be derived under stronger permissions
        // than the ones currently available to the player.
        if(q.kind==='d')return Object.entries(fs.deductions).some(([name,d])=>
            d.from.endsWith('*')&&ast.equal(d.value,target)&&this.gui.lookupRule(name)===d);
        const rows=this.gui.getProps();
        return !!rows[0]?.from&&rows.some(row=>ast.equal(row.value,target));
    }
}

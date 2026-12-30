import { proofCell, proofColumns } from "./proof-cells.js";
import { TR } from "../lang.js";
import { ASTMgr } from "./astmgr.js";
import { ASTParser } from "./astparser.js";
import { RuleParser } from "./metarule.js";
import { SavesParser } from "./savesparser.js";
import { previewSystem, stageRules, publishRules, inlineProof, requireExpandable, nameProofRow } from "./proof-scope.js";
import { commandText, commandWords, isMetaShortcut, proofIndex, validProofName } from "./proof-names.js";

export class FSCmd {
    cmdBuffer = [];
    astparser = new ASTParser;
    astmgr = new ASTMgr;
    escClear = true;
    pListMasked = false;
    autoCompleteIdx = -1;
    gui;
    lastDeduction = null;
    savesParser = new SavesParser;
    // onsave: () => string;
    // onload: (s: string) => void;
    // onreset: () => void;
    constructor(gui) {
        this.gui = gui;
        const actionInput = this.gui.actionInput;
        gui.propositionList.closest("#panel-1").addEventListener("keydown", e => {
            // Other editors, including rule search, own their Escape key.
            // actionInputKeydown already handles Escape in the command box.
            if (e.key === "Escape" && !e.isComposing && !e.defaultPrevented &&
                !e.target.closest("input,textarea,select,[contenteditable]")) {
                this.cancel();
                return false;
            }
        });
        actionInput.addEventListener("keydown", e => {
            e.stopPropagation();
            if (!e.isComposing) this.actionInputKeydown(e);
        });
        this.clearCmdBuffer();
        actionInput.addEventListener("blur", ev => {
            this._selStart = actionInput.selectionStart;
            this._selEnd = actionInput.selectionEnd;
        });
        actionInput.addEventListener("input", () => {
            this.actionInputChange();
        });
        gui.propositionList.closest("#panel").addEventListener("click", e => {
            if (!e.target.closest("#action-input")) {
                document.getElementById("autocomplete-list").style.display = "none";
            }
        });
    }
    cancel() {
        this.batchRemainder = null;
        this.showhints([]);
        this.clearCmdBuffer();
        this.gui.onStateChange();
    }
    actionInputKeydown(e) {
        const actionInput = this.gui.actionInput;
        // autoComplete:
        let currentIndex = this.autoCompleteIdx;
        const list = document.getElementById("autocomplete-list");
        if (e.key === "Escape" && !e.isComposing) {
            this.cancel();
            return false;
        }
        const items = list.querySelectorAll("li");
        if (list.style.display !== "none" && items.length) {
            if (e.key === "ArrowDown") {
                e.preventDefault?.();
                currentIndex = (currentIndex + 1) % items.length;
            }
            else if (e.key === "ArrowUp") {
                e.preventDefault?.();
                currentIndex = currentIndex < 0 ? items.length-1 : (currentIndex - 1 + items.length) % items.length;
            }
            else if (e.key === "Enter" || e.key === "Tab") {
                if (currentIndex >= 0) {
                    e.preventDefault?.();
                    actionInput.value = items[currentIndex].getAttribute("data-value") || "";
                    if(e.key==="Tab"){
                        this.showhints([]);
                        return;
                    }
                }
            }
        }
        items.forEach((item, i) => {
            item.classList.toggle("active", i === currentIndex);
            if (i === currentIndex) {
                item.scrollIntoView({ block: "nearest" });
            }
        });
        this.autoCompleteIdx = currentIndex;
        // other logics
        if (e.key !== "Enter")
            return false;
        this.resetFailure();
        this.showhints([]);
        const cmd = commandText(actionInput.value);
        if (!cmd.trim())
            return;
        actionInput.value = "";
        return this.submit(cmd);
    }
    resetFailure() {
        if (this.cmdBuffer.at(-1) !== "## error") return;
        const text = this.gui.actionInput.value;
        this.escClear = true;
        this.clearCmdBuffer();
        this.gui.actionInput.value = text;
    }
    ruleName(value) {
        if (value !== ".") return value;
        if (!this.lastDeduction) throw TR("还没有上一条推理规则");
        return this.lastDeduction;
    }
    // The token parser owns prompts. Callers do not infer completion from
    // the number of visible lines or the presence of a cached rule.
    submit(value) {
        this.cmdBuffer.push(value);
        const result = this.execCmdBuffer();
        this.gui.onStateChange();
        if (result === false || this.cmdBuffer.at(-1) === "## error") return "failed";
        return this.cmdBuffer.length ? "pending" : "committed";
    }
    // Only accepted rule arguments follow library edits. A formula, the
    // proposed new name and the text still being typed are user input.
    promptRuleSlots(tokens) {
        if (!Array.isArray(tokens) || tokens.length < 2) return [];
        const [op, name] = tokens;
        if (op === "d" || (op === "rename" && tokens.length === 2) ||
            ((op === "m" || op === "macro") && tokens[2] === null)) return [1];
        if (op !== "meta") return [];
        const rule = this.gui.formalSystem.metaRules[name];
        if (!rule?.conditionDeductionIdxs) return [];
        const slots = rule.conditionDeductionIdxs.map((_, i) => i + 2).filter(i => i < tokens.length);
        const position = 2 + rule.conditionDeductionIdxs.length + rule.replaceNames.length;
        if (tokens[position + 1] === null) slots.push(position);
        return slots;
    }
    // Restoring a sheet is never an instruction to execute a command.
    // Only reopen known prompts, checking arity against today's rules.
    restorePrompt(tokens) {
        const [op, name, ...args] = tokens, gui = this.gui;
        if (!tokens.every(v => typeof v === "string" || Number.isInteger(v) || v === null)) return false;
        const count = tokens.length;
        if (op === "d" && count > 1) {
            if (typeof name !== "string" || name.startsWith("d ")) return false;
            const rule = gui.lookupRule(name);
            if (!rule || args.length >= rule.conditions.length + rule.replaceNames.length) return false;
            if (!args.every((v,i) => i < rule.conditions.length
                ? Number.isInteger(v) && gui.getProps()[v] : typeof v === "string")) return false;
        } else if (op === "meta" && count > 1) {
            const rule = gui.metarules.includes(name) && gui.formalSystem.metaRules[name];
            if (!rule || args.length >= rule.conditionDeductionIdxs.length + rule.replaceNames.length) return false;
            if (!args.every(v => typeof v === "string")) return false;
        } else if (op === "name") {
            if (!gui.optionalEnabled || count > 2 || count === 2 && proofIndex(gui.getProps(),name) < 0) return false;
        } else if (!["d","meta","copy"].includes(op)) {
            if (!gui.unlockedMacro) return false;
            if (op === "hyp" && !gui.unlockedHyp || op === "rename" && !gui.unlockedRename ||
                op === "mkdir" && !gui.unlockedFolder) return false;
            if (!["hyp","m","macro","del","rename","inln","mkdir"].includes(op)) return false;
            const position = (op === "m" || op === "macro") && count === 3 && args[0] === null;
            if (count !== 1 && !position && !(op === "rename" && count === 2)) return false;
        } else if (count !== 1) {
            return false;
        }
        this.cmdBuffer = tokens.slice();
        return this.execCmdBuffer() !== false && this.cmdBuffer.length > 0;
    }
    // hint: [displayHTML, insertText]
    showhints(hints) {
        const list = document.getElementById("autocomplete-list");
        const input = this.gui.actionInput;
        this.autoCompleteIdx = -1;
        list.innerHTML = "";
        if (!hints.length) {
            list.style.display = "none";
            return;
        }
        list.style.display = "block";
        hints.forEach(([html, cmd, submit]) => {
            const li = document.createElement("li");
            for (const h of html)
                li.appendChild(h);
            li.setAttribute("data-value", cmd);
            li.onclick = () => {
                input.value = cmd;
                list.style.display = "none";
                input.focus();
                if (submit ?? cmd.startsWith("d ")) {
                    this.actionInputKeydown({ key: "Enter" });
                }
            };
            list.appendChild(li);
        });
    }
    actionInputChange() {
        const value = commandText(this.gui.actionInput.value);
        let list = [];
        if(this.gui.optionalEnabled && this.cmdBuffer[0]==="name" && this.cmdBuffer.length===1){
            this.showhints(this.rowHints(value));
            return;
        }
        if(this.cmdBuffer[0]==="d" && this.cmdBuffer.length>=2){
            this.showhints(this.argumentHints(value));
            return;
        }
        if (this.cmdBuffer.length === 0 || (this.cmdBuffer.length === 1 && this.cmdBuffer[0] === "d") || (this.cmdBuffer.length === 2 && (this.cmdBuffer[0] === "meta" && this.cmdBuffer[1] === "ifft"))) {
            const prefix = this.gui.formalSystem.fastmetarules.replace(":", "");
            const typed=value.replace(/^d\s+/, "").trim();
            let subValue = typed;
            let pre = "";
            if (this.cmdBuffer[0] !== "meta") {
                while (prefix.includes(subValue[0])) {
                    pre += subValue[0];
                    subValue = subValue.slice(1);
                }
            }
            if (subValue) {
                list = this.gui.deductions.filter(e => {
                    if (this.cmdBuffer[0] === "meta" && this.cmdBuffer[1] === "ifft") {
                        const d = this.gui.formalSystem.deductions[e];
                        if (!d || d.conditions.length)
                            return false;
                        if (d.conclusion.name !== "<>")
                            return false;
                        if (d.conclusion.type !== "sym")
                            return false;
                    }
                    return e.toLowerCase().startsWith(subValue.toLowerCase());
                }).map(e => pre + e);
                if (!list.includes(typed))
                    list.unshift(typed);
                const time = new Date().getTime();
                let resLen = 0;
                const maxHints = 100;
                const preview = previewSystem(this.gui.formalSystem, []);
                list = list.map(e => {
                    if (resLen > maxHints)
                        return [];
                    let d;
                    try {
                        // wait for 150ms, then stop generate more autocomplete items 
                        if (new Date().getTime() - time > 150)
                            return [];
                        d = this.gui.getDeduction(e, preview);
                        if (!d)
                            throw null;
                    }
                    catch (e) {
                        return [];
                    }
                    const cmd = document.createElement("span");
                    cmd.className = "cmd";
                    cmd.appendChild(document.createTextNode("[D]"));
                    cmd.appendChild(this.gui.tree2HTML(this.gui.formalSystem.getDeductionTokens(e)));
                    const hint = document.createElement("span");
                    hint.className = 'hint';
                    hint.innerText = d ? this.astparser.stringifyTight(d.value) : "";
                    resLen++;
                    return [[cmd, hint], this.cmdBuffer.length ? e : "d " + e, true];
                }).filter(e => e.length);
            }
            // cmd, only for empty cmdbuffer
            if (value && this.cmdBuffer.length === 0) {
                const unlockedCmd = this.gui.localInput||this.gui.savedLocalInput ? ["clear"] : ["pop", "clear"];
                if(this.gui.optionalEnabled)unlockedCmd.push("name");
                if (!document.getElementById("hyp-btn").classList.contains("hide"))
                    unlockedCmd.push("hyp");
                if (!document.getElementById("macro-btns").classList.contains("hide"))
                    unlockedCmd.push("entr", "del", "inln");
                if (!document.getElementById("dir-btn").classList.contains("hide"))
                    unlockedCmd.push("mkdir");
                if (!document.getElementById("rename-btn").classList.contains("hide"))
                    unlockedCmd.push("rename");
                list.push(...unlockedCmd.filter(e => e.startsWith(value)).map(e => {
                    const cmd = document.createElement("span");
                    cmd.className = "cmd";
                    cmd.appendChild(document.createTextNode("[C] " + e));
                    const hint = document.createElement("span");
                    hint.className = 'hint';
                    hint.innerText = TR("命令：") + e;
                    return [[cmd, hint], e];
                }));
            }
        }
        this.showhints(list);
    }
    rowHints(value,preview) {
        const gui=this.gui,rows=gui.formalSystem.propositions,filter=value.trim(),suggestions=[];
        const exact=proofIndex(rows,filter,!!gui.optionalEnabled);
        for(let i=0;i<rows.length&&suggestions.length<16;i++){
            const row=rows[i],label="p"+i,name=gui.optionalEnabled&&row.proofName,byName=name&&name.startsWith(filter);
            if(i!==exact&&!byName&&!String(i).startsWith(filter)&&!label.startsWith(filter.toLowerCase()))continue;
            if(proofCell(gui.propositionList,i)?.classList.contains("p-match-failed"))continue;
            let hint=this.astparser.stringifyTight(row.value);
            if(preview){
                try{hint+="　⇒　"+preview(i)}catch{continue}
            }
            const left=document.createElement("span"),right=document.createElement("span");
            left.className="cmd";left.textContent=label+(name?" "+name:"");
            right.className="hint";right.textContent=hint;
            suggestions.push([[left,right],byName&&filter?name:String(i),true]);
        }
        return suggestions;
    }
    argumentHints(value) {
        if(this.cmdBuffer.includes("## error"))return [];
        const gui=this.gui, system=gui.formalSystem;
        const [,name,...args]=this.cmdBuffer;
        const deductionIdx=name==="."?this.lastDeduction:name;
        let scratch;
        const rule=system.deductions[deductionIdx] ??
            this.gui.getDeduction(deductionIdx, scratch=previewSystem(system,[]));
        if(!rule)return [];
        const {conditions,replaceNames}=rule;
        const suggestions=[];
        const suggestion=(label,formula,insert)=>{
            const left=document.createElement("span"),right=document.createElement("span");
            left.className="cmd";left.textContent=label;
            right.className="hint";right.textContent=formula;
            suggestions.push([[left,right],insert,true]);
        };
        const inputs=args.slice(0,conditions.length).map(Number);
        const remaining=conditions.length-inputs.length;
        const result=(indices,values)=>{
            scratch??=previewSystem(system,[]);
            scratch.propositions=indices.map(i=>system.propositions[i]);
            const i=scratch.deduct({deductionIdx,conditionIdxs:indices.map((_,i)=>i),
                replaceValues:values.map(text=>this.astparser.parse(text))});
            return this.astparser.stringifyTight(scratch.propositions[i].value);
        };
        if(remaining)return this.rowHints(value,remaining===1&&!replaceNames.length?i=>result([...inputs,i],[]):null);
        if(value.trim()&&args.length+1===conditions.length+replaceNames.length&&!value.includes("##")){
            try{suggestion("结论预览",result(inputs,[...args.slice(conditions.length),value]),value)}catch{}
        }
        return suggestions;
    }
    clearCmdBuffer() {
        this.queuedRules = null;
        if (this.pListMasked) {
            this.gui.clearPListMasked();
            this.pListMasked = false;
        }
        if (this.escClear) {
            this.views.length = 0;
            this.cmdBuffer = [];
            this.gui.savedLocalInput=this.gui.parkedAssist=false;
            this.gui.actionInput.value = "";
            this.gui.hintText.innerText = TR("请输入命令");
            if (!this.gui.isMobile)
                this.gui.actionInput.focus();
            this.gui.cmdBtns.forEach(e => {
                e.disabled = false;
            });
        }
        else {
            this.onEsc();
        }
    }
    // One pasted line is a transaction. Keep the normal token parser,
    // including its permission checks. A prompt or a rejected tail cannot
    // publish a partial proof, a new rule or a new language symbol.
    runProofLine(line) {
        const original = this.gui, live = original.formalSystem;
        const input = commandText(line).trim();
        const op = input.split(/\s/,1)[0];
        if (["entr","copy","del","rename","mkdir","op-dir","metamacro","meta-macro","meta-m","mm"].includes(op)) {
            original.hintText.innerText = TR("请单独执行这条交互命令。");
            return false;
        }
        // Inserting a hypothesis may renumber the existing premises.
        const props = op === "hyp" ? structuredClone(live.propositions) : live.propositions.slice();
        const simple = op === "d" || op === "name";
        const trial = simple ? stageRules(live,props) : previewSystem(live,props);
        const gui = Object.assign(Object.create(original), {
            formalSystem:trial, deductions:simple ? original.deductions : original.deductions.slice(),
            cmdBtns:[], skipRendering:true, isMobile:true,
            updatePropositionList(){}, updateDeductionList(){}, onStateChange(){}
        });
        const cmd = gui.cmd = Object.assign(Object.create(this), {
            gui, cmdBuffer:[], views:[], queuedRules:null, batch:true
        });
        original.actionInput.value = "";
        if (cmd.submit(input) !== "committed") return false;
        publishRules(live,trial);
        live.propositions = trial.propositions;
        if (!simple) original.deductions = gui.deductions;
        this.lastDeduction = cmd.lastDeduction;
        return true;
    }
    // A single Enter can contain several commands. Take a checkpoint only
    // when a command is about to write and there are still tokens to parse.
    // Normal single deductions and the already isolated paste path skip it.
    beforeWrite() {
        if (this.batch || !this.queuedCount || this.undoLine) return;
        const gui = this.gui, fs = gui.formalSystem, last = this.lastDeduction;
        const rows = fs.propositions.slice(), shelf = gui.deductions.slice(), meta = gui.metarules.slice();
        const rules = {...fs.deductions}, parsed = new Set(fs.parsedRules);
        const metaRules = {...fs.metaRules}, metaMacro = {...fs.metaMacro};
        const symbols = [fs.consts, fs.fns, fs.verbs].map(set => [set, [...set]]);
        // Hypotheses renumber earlier references. Rename also edits macro
        // steps in place. Keep the row objects (including inline provenance).
        const steps = rows.filter(p => p.from).map(p => p.from);
        if (this.lineTokens.includes("rename"))
            for (const rule of Object.values(rules)) if (rule.steps) steps.push(...rule.steps);
        const refs = steps.map(step => [step, step.deductionIdx, step.conditionIdxs]);
        const editsLibrary = this.lineTokens.some(t => t === "rename" || t === "del");
        const undoLibrary = editsLibrary ? this.libraryCheckpoint?.() : null;
        this.undoLine = () => {
            this.lastDeduction = last;
            for (const [step, name, indices] of refs) {
                step.deductionIdx = name;
                step.conditionIdxs = indices;
            }
            // The assertion system consults this exact dictionary for the
            // arities of declared symbols. Restore its contents in place.
            // A moved key must also regain its position in serialized saves.
            for (const name of Object.keys(fs.deductions))
                if (editsLibrary || !Object.hasOwn(rules, name)) delete fs.deductions[name];
            Object.assign(fs.deductions, rules);
            Object.assign(fs, {propositions:rows, parsedRules:parsed, metaRules, metaMacro});
            for (const [set, values] of symbols) {
                set.clear();
                for (const value of values) set.add(value);
            }
            gui.deductions = shelf;
            gui.metarules = meta;
            undoLibrary?.();
            gui.updateDeductionList();
            gui.updateMetaRuleList(true);
            gui.updatePropositionList(true);
        };
    }
    execLine(input) {
        const queue = commandWords(input);
        this.cmdBuffer = [];
        this.lineTokens = queue;
        let ok = false;
        try {
            for (let i = 0; i < queue.length; ++i) {
                if (this.batch && i && !this.cmdBuffer.length) {
                    this.gui.hintText.innerText = TR("每行输入一条命令，请检查末尾的参数。");
                    return false;
                }
                this.queuedCount = queue.length - i - 1;
                this.cmdBuffer.push(queue[i]);
                if (this.execCmdBuffer() === false || this.cmdBuffer.at(-1) === "## error") {
                    // An unknown early premise can leave several arguments
                    // unread. Keep the original line for correction and sheet
                    // restore. Esc can still back up through the parsed prefix.
                    if (this.queuedCount && !this.batch && this.cmdBuffer.at(-1) === "## error")
                        this.gui.actionInput.value = input;
                    return false;
                }
            }
            ok = true;
        } finally {
            const undo = this.undoLine;
            this.undoLine = this.lineTokens = this.queuedRules = null;
            this.queuedCount = 0;
            if (!ok && undo) {
                const why = this.gui.hintText.innerText;
                this.escClear = true;
                this.clearCmdBuffer();
                undo();
                this.gui.hintText.innerText = why;
                this.gui.actionInput.value = input;
            }
        }
    }
    execCmdBuffer() {
        const cmdBuffer = this.cmdBuffer;
        const hintText = this.gui.hintText;
        if (!this.gui.isMobile)
            this.gui.actionInput.focus();
        if (!cmdBuffer.length)
            return;
        this.gui.cmdBtns.forEach(e => {
            e.disabled = true;
        });
        try {
            switch (cmdBuffer[0]) {
                case "copy": {
                    hintText.innerText = TR("可复制定理内容，按Esc取消");
                    if (cmdBuffer.length > 1) {
                        cmdBuffer.shift();
                        return this.execCmdBuffer();
                    }
                    return;
                }
                case "d": return this.execDeduct();
                case "name":
                    if(this.gui.optionalEnabled)return this.execName();
                    break; // A legacy user macro can itself be called "name".
                // case "help": return this.execHelp();
                case "clear": return this.execClear();
                case "pop": return this.execPop();
                case "meta": return this.execMetaDeduct();
            }
            if (this.gui.unlockedMacro)
                switch (cmdBuffer[0]) {
                    case "metamacro":
                    case "meta-macro":
                    case "meta-m":
                    case "mm": return this.execMetaMacro();
                    case "macro":
                    case "m": return this.execMacro();
                    case "del": return this.execDel();
                    case "inln": return this.execInline();
                    case "entr": return this.execExpand();
                    case "hyp":
                        if (this.gui.unlockedHyp)
                            return this.execHyp();
                        break;
                    case "rename":
                        if (this.gui.unlockedRename)
                            return this.execRename();
                        break;
                    case "mkdir":
                        if (this.gui.unlockedFolder)
                            return this.execNewFolder();
                        break;
                    case "op-dir":
                        if (this.gui.unlockedFolder)
                            return this.execOpFolder();
                        break;
                }
            if (cmdBuffer[0].includes(" ")) return this.execLine(cmdBuffer[0]);
            else {
                if (cmdBuffer.length === 1) {
                    try {
                        if (this.gui.getDeduction(cmdBuffer[0], this.ruleSystem(cmdBuffer[0]))) {
                            cmdBuffer.unshift("d");
                            return this.execCmdBuffer();
                        }
                    }
                    catch (e) {
                        // do nothing but wait for unknown cmd
                    }
                    if (isMetaShortcut(this.gui,cmdBuffer[0])) {
                        cmdBuffer[0] = cmdBuffer[0].slice(1);
                        cmdBuffer.unshift("meta");
                        return this.execCmdBuffer();
                    }
                }
                this.clearCmdBuffer();
                hintText.innerText = TR(`无效命令`);
                return false;
            }
        }
        catch (e) {
            this.clearCmdBuffer();
            hintText.innerText = TR(`意外的错误：`) + e;
            return false;
        }
    }
    execName() {
        const {cmdBuffer,gui}=this,rows=gui.formalSystem.propositions;
        const fail=message=>{
            this.escClear=true;
            this.clearCmdBuffer();
            gui.hintText.innerText=TR(message);
            return false;
        };
        if(cmdBuffer.length===1){
            gui.hintText.innerText=TR("请输入行号或点选要命名的行。");
            return;
        }
        const index=proofIndex(rows,cmdBuffer[1]);
        if(index<0)return fail("当前推理表中没有这一行。");
        cmdBuffer[1]=index;
        if(cmdBuffer.length===2){
            gui.hintText.innerText=TR("请给")+" p"+index+TR(" 取名。输入 . 可取消已有行名。");
            return;
        }
        const name=[".","/","\\","0"].includes(cmdBuffer[2])?"":cmdBuffer[2];
        if(name&&!validProofName(name))return fail("行名用小写英文字母开头，后面可用字母、数字和下划线。p 加数字保留给行号。");
        if(name&&rows.some((row,i)=>i!==index&&row.proofName===name))return fail("这个行名已在当前推理表中使用。");
        this.beforeWrite();
        nameProofRow(rows,index,name);
        gui.updateProofName?.(index,name);
        this.clearCmdBuffer();
    }
    // An expansion accepts either a rule or a row. Keep the old rule
    // shortcuts (including "." for the last rule) when a name is ambiguous.
    expansionTarget(value,rows) {
        if(!this.gui.optionalEnabled||value===".")return value;
        const i=proofIndex(rows,value);
        if(i<0)return value;
        // A quick rule may be callable before its first use. Probe only
        // ambiguous inputs, with the same permissions as an ordinary d.
        const id=String(value).trim();
        if((rows[i].proofName===id||Object.hasOwn(this.gui.formalSystem.deductions,id))&&this.gui.lookupRule(id))return id;
        return "p"+i;
    }
    // Navigation is presentation state. The live formal system always owns
    // the proof being edited, even if a nested view or parser fails.
    views = [];
    execExpand() {
        const {gui,views,cmdBuffer} = this;
        const item = cmdBuffer.length > 1 ? this.expansionTarget(cmdBuffer.pop(),gui.displayProps()) : null;
        if (item !== null) {
            try {
                const parent = gui.displayProps();
                const view = previewSystem(gui.formalSystem, []);
                const prop = /^p(\d+)$/.exec(item);
                if (prop) {
                    const index = Number(prop[1]);
                    if (!parent[index]) throw TR("该定理不存在");
                    requireExpandable(view,parent[index].from?.deductionIdx);
                    view.propositions = parent.slice();
                    view.fastmetarules = "cvuqe><:#zZQR";
                    view.expandMacroWithProp(index);
                    if (!this.astmgr.equal(view.propositions.at(-1)?.value,parent[index].value))
                        throw TR("宏展开后的末行与原结论不一致");
                } else {
                    if (views.length) throw TR("要展开推理规则，请先按Esc返回");
                    requireExpandable(view,item === "." ? this.lastDeduction : item);
                    if (!gui.getDeduction(item,view)) throw TR("无法展开不存在的规则");
                    view.fastmetarules = "cvuqe><:#zZQR";
                    view.expandMacroWithDefaultValue(item === "." ? this.lastDeduction : item);
                }
                views.push({item,rows:view.propositions});
            } catch(error) {
                gui.hintText.innerText = TR("展开定理出错：") + error;
                return false;
            }
        }
        this.escClear = !views.length;
        this.renderExpansion();
    }
    renderExpansion() {
        const {gui,views} = this;
        // Read the current step when drawing the path, including after a
        // library rename. Refreshing a view must never execute a command.
        const labels = views.map(({item}, i) => {
            const prop = /^p(\d+)$/.exec(item);
            if (!prop) return item;
            const parent = i ? views[i-1].rows : gui.getProps();
            const step = parent[Number(prop[1])]?.from;
            return step ? item + " (" + gui.stringifyDeductionStep(null,step).replace("&nbsp;","").trim() + ")" : item;
        });
        gui.updatePropositionList(true);
        gui.hintText.innerText = views.length
            ? TR("目前位于") + labels.join(" > ") + TR(" 共") + views.length +
                TR("层推理宏内，按Esc返回上一层定理表，或继续输入/点击要展开的定理")
            : TR("请输入或点击要展开的推理规则或定理\n按Esc取消");
    }
    execInline() {
        const cmdBuffer = this.cmdBuffer;
        const hintText = this.gui.hintText;
        const formalSystem = this.gui.formalSystem;
        const curLength = cmdBuffer.length;
        if (curLength === 1) {
            hintText.innerText = TR("请输入或点选使用推理宏得到的定理");
            return;
        }
        try {
            cmdBuffer[1] = this.ruleName(this.expansionTarget(cmdBuffer[1],formalSystem.propositions)).replace(/^p(?=\d+$)/, "");
            const trial = previewSystem(formalSystem, formalSystem.propositions.slice());
            const inlineRule = !trial.propositions[cmdBuffer[1]];
            requireExpandable(trial,inlineRule ? cmdBuffer[1] : trial.propositions[cmdBuffer[1]].from?.deductionIdx);
            if (inlineRule) {
                const d = this.gui.getDeduction(cmdBuffer[1], trial);
                if (!d) {
                    throw TR("该定理或规则不存在。");
                }
                if (!d.from || !d.steps?.length) {
                    throw TR("无法展开原子推理规则");
                }
                if (formalSystem.propositions.length) {
                    throw TR("要展开规则，请确保定理列表为空。");
                }
            }
            // Only already admitted macros may use their internal helpers.
            trial.fastmetarules = "cvuqe><:#zZQR";
            if (inlineRule)
                trial.expandMacroWithDefaultValue(cmdBuffer[1], null);
            inlineProof(trial, inlineRule ? trial.propositions.length - 1 : Number(cmdBuffer[1]));
            this.beforeWrite();
            // A recorded macro needs the helpers of the inline proof. Only
            // merge rules, never the temporary expansion permissions.
            publishRules(formalSystem,trial);
            formalSystem.propositions = trial.propositions;
            this.gui.updatePropositionList(true);
            this.clearCmdBuffer();
        }
        catch (e) {
            this.clearCmdBuffer();
            hintText.innerText = TR("展开定理出错：") + e;
            return false;
        }
    }
    execMetaDeduct() {
        const cmdBuffer = this.cmdBuffer;
        const hintText = this.gui.hintText;
        const curLength = cmdBuffer.length;
        if (curLength === 1) {
            hintText.innerText = TR("请输入或点选元规则，按Esc取消");
            return;
        }
        if (!this.gui.metarules.includes(cmdBuffer[1])) {
            this.clearCmdBuffer();
            hintText.innerText = TR("该元规则不存在，元推理取消");
            return false;
        }
        // Conditions, helper rules and the result form a single command.
        // The name/position prompt may still be canceled after all arguments.
        const defining = ["c", "f", "prd"].includes(cmdBuffer[1]);
        const live = this.gui.formalSystem;
        const formalSystem = defining ? previewSystem(live, live.propositions.slice()) : stageRules(live, []);
        const mr = formalSystem.metaRules[cmdBuffer[1]];
        // a metarule is chosen, we verify vars and conditions
        const replVarsLength = mr.replaceNames.length;
        const condLength = mr.conditionDeductionIdxs.length;
        const vars = mr.replaceNames;
        const writtenConditions = new Array(condLength); // conditions already inputted by user, used for hint
        let j = 0;
        for (let i = 2; i < 2 + condLength && i < curLength; i++, j++) {
            const idx = cmdBuffer[i] = this.ruleName(cmdBuffer[i]);
            if (!this.gui.getDeduction(idx, formalSystem)) {
                this.clearCmdBuffer();
                hintText.innerText = TR("元推理已取消：条件推理规则不存在");
                return false;
            }
            writtenConditions[j] = idx;
        }
        writtenConditions.fill("?", j);
        let preInfo = `${TR("正在进行元推理")} ${cmdBuffer[1]} ${writtenConditions.join(", ")} : \n`;
        for (let i = 2 + condLength; i < 2 + condLength + replVarsLength && i < curLength; i++) {
            preInfo += TR(vars[i - 2 - condLength]) + `: ${cmdBuffer[i]}\n`;
        }
        if (curLength < condLength + 2) {
            //wait for conditionIdx input
            hintText.innerText = preInfo + TR("请输入条件") + this.astparser.stringify(mr.conditions[mr.conditionDeductionIdxs[cmdBuffer.length - 2]]) + TR("的推理规则名或点推理规则");
            return;
        }
        if (curLength < replVarsLength + condLength + 2) {
            // wait for replvar input
            hintText.innerText = preInfo + TR("请输入替代") + TR(vars[cmdBuffer.length - 2 - condLength]) + TR("的内容");
            if (!this.gui.actionInput.value) {
                this.gui.actionInput.value = TR(vars[cmdBuffer.length - 2 - condLength]);
                // this.gui.actionInput.setSelectionRange(0, this.gui.actionInput.value.length);
                this.gui.actionInput.selectionStart = this._selStart = 0;
                this.gui.actionInput.selectionEnd = this._selEnd = this.gui.actionInput.value.length;
            }
            return;
        }
        // all params are there, finish it
        try {
            let newName;
            let afterName = null;
            const nameAt = {ifft:5, cpt:3, cmt:4}[cmdBuffer[1]];
            if (nameAt) {
                const ready = this.getInputNewDeductionPos(nameAt);
                if (!ready) return ready;
            }
            switch (cmdBuffer[1]) {
                case "q":
                    newName = formalSystem.metaQuantifyAxiomSchema(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "c":
                    newName = formalSystem.metaNewConstant([cmdBuffer[2], cmdBuffer[3], cmdBuffer[4]].map(v => this.astparser.parse(v)), "元规则生成*");
                    break;
                case "f":
                    {
                        let params = cmdBuffer[3].split(",").map(v => this.astparser.parse(v));
                        let others = [cmdBuffer[2], cmdBuffer[4], cmdBuffer[5]].map(v => this.astparser.parse(v));
                        newName = formalSystem.metaNewFunction([...others, params], "元规则生成*");
                    }
                    break;
                case "prd":
                    {
                        let params = cmdBuffer[3].split(",").map(v => this.astparser.parse(v));
                        let others = [cmdBuffer[2], cmdBuffer[4]].map(v => this.astparser.parse(v));
                        newName = formalSystem.metaNewVerb([...others, params], "元规则生成*");
                    }
                    break;
                case "cdt":
                    newName = formalSystem.metaConditionTheorem(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "dt":
                    newName = formalSystem.metaDeductTheorem(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "et":
                    newName = formalSystem.metaExistTheorem(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "idt":
                    newName = formalSystem.metaInvDeductTheorem(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "cvt":
                    newName = formalSystem.metaConditionUniversalTheorem(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "vt":
                    newName = formalSystem.metaUniversalTheorem(cmdBuffer[2], "元规则生成*");
                    afterName = cmdBuffer[2];
                    break;
                case "ifft":
                    // ["m","ifft",sx,ast,nth,  pos, null, name]
                    newName = formalSystem.metaIffTheorem(cmdBuffer[2], [cmdBuffer[3], cmdBuffer[4]].map(v => this.astparser.parse(v)), cmdBuffer[7], "元规则生成*", this.gui.enableMIFFT_RP);
                    afterName = cmdBuffer[5];
                    break;
                case "cpt":
                    // ["m","cpt",ss0,  pos, null, name]
                    newName = formalSystem.metaCompleteTheorem(this.astparser.parse(cmdBuffer[2]), cmdBuffer[5], "元规则生成*");
                    afterName = cmdBuffer[3];
                    break;
                case "cmt":
                    // ["m","cpt",cond0,cond1,  pos, null, name]
                    newName = formalSystem.metaCombineTheorem([cmdBuffer[2]], cmdBuffer[3], "元规则生成*");
                    afterName = cmdBuffer[4];
                    break;
                default:
                    throw TR("暂不支持这条元规则");
            }
            if (defining) this.gui.validateDefinition?.(formalSystem, cmdBuffer[2]);
            this.beforeWrite();
            publishRules(live, formalSystem);
            if (defining) this.gui.updatePropositionList(true);
            this.gui.addToDeductions(newName, afterName);
            this.clearCmdBuffer();
        }
        catch (e) {
            this.clearCmdBuffer();
            hintText.innerText = preInfo + TR("错误：") + e;
            return false;
        }
    }
    // Quick-rule generation only adds entries. Look up existing rules through
    // the prototype, staging new entries until a proof step succeeds. Never
    // retain this overlay between keyboard events or after a canceled command.
    ruleSystem(name) {
        const fs = this.gui.formalSystem;
        if (this.queuedRules?.propositions === fs.propositions &&
            this.queuedRules.deductions[name] && Object.getPrototypeOf(this.queuedRules.deductions) === fs.deductions)
            return this.queuedRules;
        const trial = stageRules(fs);
        if (this.queuedCount) this.queuedRules = trial;
        return trial;
    }
    refreshRowPrompt() {
        const suffix=this.gui.hintText.querySelector(".row-reference-hint");
        if(suffix)suffix.textContent=TR(this.gui.optionalEnabled?"的行号或行名，或点选定理":"的行号，或点选定理");
    }
    execDeduct() {
        const cmdBuffer = this.cmdBuffer;
        const hintText = this.gui.hintText;
        const formalSystem = this.gui.formalSystem;
        if (this.pListMasked) {
            this.gui.clearPListMasked();
            this.pListMasked = false;
        }
        if (cmdBuffer.length === 1) {
            hintText.innerText = TR("请输入或点选推理规则，按Esc取消");
            this.escClear = true;
            return;
        }
        // a deduction is chosen, we verify vars and conditions
        let deduction;
        if (cmdBuffer[1].startsWith("d "))
            cmdBuffer[1] = cmdBuffer[1].slice(2);
        if(cmdBuffer[1]==="."&&!this.lastDeduction){
            this.escClear=true;
            this.clearCmdBuffer();
            hintText.innerText=TR("当前推理表还没有上一条推理规则。请在 d 后写出规则名。");
            return false;
        }
        const ruleName = this.ruleName(cmdBuffer[1]);
        const trial = this.ruleSystem(ruleName);
        try {
            deduction = this.gui.getDeduction(ruleName, trial);
        }
        catch (e) { }
        if (!deduction) {
            this.escClear = true;
            this.clearCmdBuffer();
            hintText.innerText = TR(`推理已取消：\n未找到推理规则`) + ` ${cmdBuffer[1]}`;
            return false;
        }
        const vars = deduction.replaceNames;
        const conditions = deduction.conditions;
        // cmdBuffer : [
        //    "d", d_idx: string, ...conditionIdxs: number[]
        //    ...replVars:ast[], ["## error"]?
        // ]
        const replVarsLength = vars.length;
        const condLength = conditions.length;
        const curLength = cmdBuffer.length;
        const writtenConditions = new Array(condLength); // conditions already inputted by user, used for hint
        let j = 0;
        for (let i = 2; i < 2 + condLength && i < curLength; i++, j++) {
            const idx = proofIndex(formalSystem.propositions,cmdBuffer[i],!!this.gui.optionalEnabled);
            if (idx < 0) {
                cmdBuffer.push("## error");
                hintText.innerText = TR("推理已取消：条件定理不存在");
                return;
            }
            cmdBuffer[i] = idx;
            writtenConditions[j] = cmdBuffer[i];
        }
        // Only build the interactive prompt when a parameter is missing.
        // A complete command immediately replaces it with a result or error.
        if (curLength < replVarsLength + condLength + 2) {
            if (this.queuedCount === replVarsLength + condLength + 2 - curLength) {
                this.escClear = false;
                return;
            }
            writtenConditions.fill("?", j);
            this.gui.hintText.innerHTML = "";
            this.gui.addSpan(this.gui.hintText, TR(`正在进行推理`) + "&nbsp; ", true);
            this.gui.hintText.appendChild(this.gui.tree2HTML(formalSystem.getDeductionTokens(cmdBuffer[1] === "." ? this.lastDeduction : cmdBuffer[1])));
            this.gui.addSpan(this.gui.hintText, `&nbsp; ${writtenConditions.map(e => e !== "?" ? `<span class="rule-cond">${e}</span>` : e).join(", ")} : `, true);
            this.gui.hintText.appendChild(this.gui.ast2HTML("d", deduction.value, false));
            let infoWrap = document.createElement("span");
            this.gui.hintText.appendChild(document.createElement("br"));
            for (let i = 2 + condLength; i < 2 + condLength + replVarsLength && i < curLength; i++) {
                let astHtml, err = "";
                let varName = vars[i - 2 - condLength];
                try {
                    astHtml = this.gui.ast2HTML("d", this.astparser.parse(cmdBuffer[i]), deduction.replaceTypes[varName]);
                }
                catch (e) {
                    err = "<span class='error-color'>[!]</span>";
                }
                const varnode = this.gui.addSpan(this.gui.hintText, varName);
                varnode.className = "replvar";
                if (deduction.replaceTypes[varName] && this.gui.italicItem)
                    varnode.classList.add("item");
                this.gui.addSpan(this.gui.hintText, " : " + err, true);
                if (astHtml) {
                    this.gui.hintText.appendChild(astHtml);
                }
                else {
                    this.gui.addSpan(this.gui.hintText, cmdBuffer[i]);
                }
                this.gui.hintText.appendChild(document.createElement("br"));
            }
            this.gui.hintText.appendChild(infoWrap);
            if (curLength < condLength + 2) {
                if (curLength > 1)
                    this.escClear = false;
                //wait for conditionIdx input
                const waitCond = deduction.conditions[cmdBuffer.length - 2];
                infoWrap.textContent = TR("请输入条件") + this.astparser.stringify(waitCond);
                const suffix=document.createElement("span");
                suffix.className="row-reference-hint";
                infoWrap.append(suffix);
                this.refreshRowPrompt();
                for (let i = 0; i < this.gui.formalSystem.propositions.length; i++) {
                    try {
                        trial.deduct({
                            deductionIdx: ruleName,
                            replaceValues: vars.map(e => ({ type: "replvar", name: e })),
                            conditionIdxs: [...cmdBuffer.slice(2).map(n => Number(n)), i]
                        }, undefined, true);
                    }
                    catch (e) {
                        for (let si = 0; si < proofColumns; si++) {
                            const el = proofCell(this.gui.propositionList, i, si);
                            if (el)
                                el.classList.add("p-match-failed");
                            this.pListMasked = true;
                        }
                    }
                }
            }
            else {
                if (curLength > 1)
                    this.escClear = false;
                // wait for replvar input
                infoWrap.innerHTML = TR("请输入替代") + vars[cmdBuffer.length - 2 - condLength] + TR("的内容");
                if (!this.gui.actionInput.value) {
                    this.gui.actionInput.value = vars[cmdBuffer.length - 2 - condLength];
                    // this.gui.actionInput.setSelectionRange(0, this.gui.actionInput.value.length);
                    this.gui.actionInput.selectionStart = this._selStart = 0;
                    this.gui.actionInput.selectionEnd = this._selEnd = this.gui.actionInput.value.length;
                }
            }
        }
        else {
            // all params are there, finish it
            try {
                const replvals = cmdBuffer.slice(2 + condLength);
                const sharpsharpIdx = replvals.findIndex(r => r.includes("##")) + 1;
                if (sharpsharpIdx) {
                    throw vars[sharpsharpIdx - 1] + TR(" 中包含了系统保留的符号“##”");
                }
                // Do not disturb normal correction of a rejected first step.
                if (this.queuedCount && !this.batch && !this.undoLine)
                    trial.propositions = formalSystem.propositions.slice();
                trial.deduct({
                    deductionIdx: ruleName,
                    replaceValues: replvals.map((it) => this.astparser.parse(it)),
                    conditionIdxs: cmdBuffer.slice(2, 2 + condLength).map(n => Number(n))
                });
                this.beforeWrite();
                formalSystem.propositions = trial.propositions;
                publishRules(formalSystem, trial);
                this.queuedRules = null;
                this.escClear = true;
                this.clearCmdBuffer();
                this.gui.updatePropositionList();
                if (cmdBuffer[1] !== ".")
                    this.lastDeduction = cmdBuffer[1];
            }
            catch (e) {
                cmdBuffer.push("## error");
                hintText.innerText = TR("推理已取消\n") + e;
            }
            return;
        }
    }
    execMacro() {
        const formalSystem = this.gui.formalSystem;
        const ready = this.getInputNewDeductionPos(1);
        if (!ready) return ready;
        try {
            // ["m", pos, null, name]
            this.beforeWrite();
            formalSystem.addMacro(this.cmdBuffer[3], "录制*");
            this.gui.addToDeductions(this.cmdBuffer[3], this.cmdBuffer[1]);
            this.execClear();
        }
        catch (e) {
            this.clearCmdBuffer();
            this.gui.hintText.innerText = e;
            return false;
        }
    }
    execMetaMacro() {
        this.gui.hintText.innerText = TR(["", "请输入新的元宏名称", "请输入参数，多个参数用','分隔", "请输入生成的推理规则"][this.cmdBuffer.length]);
        if (this.cmdBuffer.length === 1)
            return;
        if (this.cmdBuffer.length === 2) {
            if (!this.cmdBuffer[1].match(/^[a-zA-Z0-9_]*$/)) {
                this.cmdBuffer.pop();
                this.gui.hintText.innerText = TR("元宏名称只能包含字母、数字和下划线，请重新输入");
                return false;
            }
            return;
        }
        if (this.cmdBuffer.length === 3)
            return;
        const tree = this.gui.formalSystem.getDeductionTokens(this.cmdBuffer[3]);
        this.beforeWrite();
        this.gui.formalSystem.addMetaMacro(this.cmdBuffer[1], this.cmdBuffer[2].split(",").map(v => v.trim()).filter(v => v), tree, "元宏录制*");
        this.gui.metarules.push(this.cmdBuffer[1]);
        this.gui.updateMetaRuleList(true);
        this.clearCmdBuffer();
        this.gui.hintText.innerText = TR("元宏录制成功");
    }
    addWrongDeduction(n) {
        const s = {
            "apn5x": "⊢#rp($0,$1,0)>(Vx:(x@N>(#rp($0,$1,x)>#rp($0,$1,S(x))))>Vx:(x@N>#rp($0,$1,x)))",
            "asepx": "⊢VxEyVz(z@y<>(z@x&$0))",
        }[n];
        if (!s)
            throw null;
        if (this.gui.formalSystem.deductions[n])
            return;
        const ast = this.astparser.parse(s);
        this.gui.formalSystem.addDeduction(n, ast, TR("错误的公理"));
        if (!this.gui.deductions.includes("n")) {
            this.gui.deductions.push(n);
            this.gui.updateDeductionList();
        }
    }
    localPopHint() {
        return TR("没有可收回的假设或变量。要撤销表中最后一行，请点「撤销末行」。");
    }
    execPop() {
        if(this.guardLocalPop){
            this.clearCmdBuffer();
            this.gui.hintText.innerText=this.localPopHint();
            return false;
        }
        this.beforeWrite();
        this.gui.formalSystem.removePropositions(1);
        this.gui.updatePropositionList(true);
        this.clearCmdBuffer();
    }
    execDel() {
        if (this.cmdBuffer.length === 1) {
            this.gui.hintText.innerText = TR("请输入要删除的推理规则名称");
            return;
        }
        try {
            const pos = this.gui.deductions.indexOf(this.cmdBuffer[1]);
            if (pos === -1)
                throw TR("列表中无此规则");
            this.beforeWrite();
            if (this.deleteFromLibrary) {
                const name = this.cmdBuffer[1];
                const confirmed = confirm("确定删除推理规则「" + name + "」吗？");
                const message = confirmed ? this.deleteFromLibrary(name) : "已取消删除。";
                this.clearCmdBuffer();
                this.gui.hintText.innerText = message;
                if (!confirmed) return false;
                return;
            }
            const toRemove = [this.cmdBuffer[1]];
            for (const d of this.gui.deductions) {
                if (!this.gui.formalSystem.deductions[d] && !d.startsWith("< f >")) {
                    toRemove.push(d);
                }
            }
            if (false === this.gui.formalSystem.removeDeduction(this.cmdBuffer[1])) {
                this.gui.deductions[pos] = "< wait to remove >";
            }
            this.gui.removeDeductionFolderCount(toRemove);
            this.gui.deductions = this.gui.deductions.filter(d => (this.gui.formalSystem.deductions[d] || d.startsWith("< f >")));
            this.gui.updateDeductionList();
            this.gui.updatePropositionList(true);
            this.clearCmdBuffer();
        }
        catch (e) {
            this.clearCmdBuffer();
            this.gui.hintText.innerText = TR("删除推理规则失败：") + e;
            return false;
        }
    }
    execNewFolder() {
        if (this.cmdBuffer.length === 1) {
            this.gui.hintText.innerText = TR("请输入新文件夹名称");
            return;
        }
        const name = this.cmdBuffer[1];
        if (name.includes("::")) {
            this.cmdBuffer.pop();
            this.gui.hintText.innerText = TR("非法文件夹名称");
            return false;
        }
        // < f > name, count, uuid, open/close
        this.beforeWrite();
        this.gui.deductions.push(`< f >${name}::0::${(Math.floor(Math.random() * 2176782336)).toString(36)}::-`);
        this.gui.updateDeductionList();
        this.clearCmdBuffer();
    }
    // execMetaInln() {
    //     // metaInln c/v/e val
    //     const v = this.astparser.parse(this.cmdBuffer[2]);
    //     const token = this.cmdBuffer[1];
    //     const _ = { type: "replvar", name: " " };
    //     const ast: AST = token === "c" ? { type: "sym", name: ">", nodes: [v, _] } :
    //         token === "v" ? { type: "sym", name: "V", nodes: [v, _] } : { type: "sym", name: "E", nodes: [v, _] };
    //     this.gui.formalSystem.propositions.push({
    //         value: ast,
    //         from: {
    //             deductionIdx: "[ " + token + " ]",
    //             conditionIdxs: [], replaceValues: [v]
    //         }
    //     });
    // }
    execOpFolder() {
        if (this.cmdBuffer[1] === "rename") {
            if (this.cmdBuffer.length === 3) {
                this.gui.hintText.innerText = TR("请输入新文件夹名称");
                return;
            }
            if (this.cmdBuffer.length === 4) {
                const name = this.cmdBuffer[3];
                if (name.includes("::")) {
                    this.cmdBuffer.pop();
                    this.gui.hintText.innerText = TR("非法文件夹名称");
                    return false;
                }
                const idx = this.gui.deductions.findIndex(e => e.startsWith("< f >") && e.split("::")[2] === this.cmdBuffer[2]);
                if (idx === -1) {
                    this.gui.hintText.innerText = TR("找不到指定文件夹");
                    return false;
                }
                const items = this.gui.deductions[idx].split("::");
                this.beforeWrite();
                items[0] = "< f >" + name;
                this.gui.deductions[idx] = items.join("::");
                this.gui.updateDeductionList();
                this.clearCmdBuffer();
            }
        }
    }
    execRename() {
        if (this.cmdBuffer.length === 1) {
            this.gui.hintText.innerText = TR("请输入要重命名的规则名称");
            return;
        }
        if (this.cmdBuffer.length === 2) {
            const reason = this.gui.formalSystem.renameError(this.cmdBuffer[1]);
            if (reason) {
                this.clearCmdBuffer();
                this.gui.hintText.innerText = reason;
                return false;
            }
            this.gui.hintText.innerText = TR("请输入新名称");
            return;
        }
        if (this.cmdBuffer[1] === this.cmdBuffer[2]) {
            this.clearCmdBuffer();
            return;
        }
        const badName = this.testBadNewName(this.cmdBuffer[2]);
        if (badName) {
            this.cmdBuffer.pop();
            this.gui.hintText.innerText = badName;
            return false;
        }
        try {
            this.beforeWrite();
            if (this.renameInLibrary) {
                this.renameInLibrary(this.cmdBuffer[1], this.cmdBuffer[2]);
                this.clearCmdBuffer();
                return;
            }
            // The standalone command bar has no library to migrate these
            // references. Folder headers are labels, not rule expressions.
            const [,oldName,newName] = this.cmdBuffer;
            const rename = new RuleParser().renameReferences(oldName,newName);
            const list = this.gui.deductions;
            const next = list.map(key => key.startsWith("< f >") ? key : rename(key));
            const last = rename(this.lastDeduction);
            this.gui.formalSystem.renameDeduction(oldName,newName);
            this.lastDeduction = last;
            list.splice(0,list.length,...next);
            this.gui.updateDeductionList();
            this.gui.updateMetaRuleList(true);
            this.gui.updatePropositionList(true);
            this.clearCmdBuffer();
        }
        catch (e) {
            this.clearCmdBuffer();
            this.gui.hintText.innerText = TR("重命名推理规则失败：") + e;
            return false;
        }
    }
    execClear() {
        this.beforeWrite();
        this.gui.formalSystem.removePropositions();
        this.gui.updatePropositionList(true);
        this.clearCmdBuffer();
    }
    execHyp() {
        const cmdBuffer = this.cmdBuffer;
        const hintText = this.gui.hintText;
        const formalSystem = this.gui.formalSystem;
        if (cmdBuffer[cmdBuffer.length - 1] === "$") {
            this.clearCmdBuffer();
            return;
        }
        let hypCount = formalSystem.propositions.findIndex(e => e.from);
        const hypEntered = cmdBuffer.length > 1;
        if (hypEntered) {
            try {
                let ast = cmdBuffer.pop();
                if (ast.startsWith("d ")) {
                    this.clearCmdBuffer();
                    this.cmdBuffer.push(ast);
                    this.execCmdBuffer();
                    return;
                }
                if (ast.startsWith("hyp ")) {
                    ast = ast.slice(4);
                }
                this.beforeWrite();
                if (ast === "pop") {
                    const lastHyp = hypCount === -1 ? formalSystem.propositions.length : hypCount;
                    if (lastHyp - 1 >= 0) {
                        let removed = false;
                        try {
                            this.gui.formalSystem.moveProposition(lastHyp - 1, -1);
                        }
                        catch (e) {
                            removed = true;
                        }
                        if (!removed)
                            this.gui.formalSystem.removePropositions(1);
                    }
                    else {
                        formalSystem.addHypothese(this.astparser.parse(ast));
                    }
                }
                else {
                    formalSystem.addHypothese(this.astparser.parse(ast));
                }
                this.gui.updatePropositionList(hypCount !== -1);
                hypCount = formalSystem.propositions.findIndex(e => e.from);
            }
            catch (e) {
                this.clearCmdBuffer();
                hintText.innerText = TR(`解析错误：`) + e;
                this.cmdBuffer.push("hyp");
                return false;
            }
        }
        if (this.batch && !this.queuedCount && hypEntered) {
            this.clearCmdBuffer();
            return;
        }
        hintText.innerText = TR(`请输入假设命题p`) + (hypCount === -1 ? formalSystem.propositions.length : hypCount) + TR(`，或按“Esc”结束`);
    }
    onClickSubAst(idx, inserted) {
        if (idx === "-")
            return;
        this.resetFailure();
        const cmdBuffer = this.cmdBuffer;
        if(this.gui.optionalEnabled&&cmdBuffer[0]==="name"&&cmdBuffer.length===1&&/^p\d+$/.test(idx))return this.submit(idx);
        if (cmdBuffer.length === 1 && cmdBuffer[0] === "meta" && isMetaShortcut(this.gui,idx))
            return this.submit(idx.slice(1));
        // click prop just for copy
        if (idx.startsWith("p") && !cmdBuffer.length || cmdBuffer[0] === "copy") {
            cmdBuffer.push("copy");
            this.execCmdBuffer();
            this.replaceActionInputFromClick(inserted);
            return;
        }
        if (!cmdBuffer.length || (cmdBuffer.length === 1 && (cmdBuffer[0] === "d" || cmdBuffer[0] === "meta"))) {
            // click item to start a cmd
            if (cmdBuffer[0] === "d" && cmdBuffer.length === 1) {
                if (!this.gui.lookupRule(idx)) {
                    this.gui.addSpan(this.gui.hintText, "<br>" + TR("\n请点选推理规则！"), true);
                    return;
                }
            }
            if (!cmdBuffer.length && idx[0] !== "m" && idx[0] !== "p") cmdBuffer.push("d");
            this.submit(idx);
            return;
        }
        // deduction started, but wait for click props or replvars
        if (cmdBuffer[0] === "d" && cmdBuffer.length >= 2) {
            const deduction = this.gui.lookupRule(cmdBuffer[1]);
            if (!deduction) return this.execDeduct();
            const conditions = deduction.conditions.length;
            if (conditions + 2 > cmdBuffer.length) {
                //wait for conditionIdx input
                if (!idx.match(/^p[0-9]+$/)) {
                    this.gui.addSpan(this.gui.hintText, "<br>" + TR("\n请点选定理！"), true);
                    return;
                }
                this.submit(idx.slice(1));
            }
            else {
                // wait for replvar input
                this.replaceActionInputFromClick(inserted);
            }
        }
        else if (cmdBuffer[0] === "hyp") {
            // wait for hypothese input, user can click both d&p terms
            this.replaceActionInputFromClick(inserted);
        }
        else if (cmdBuffer[0] === "meta" && cmdBuffer.length >= 2) {
            const mr = this.gui.formalSystem.metaRules[cmdBuffer[1]];
            const conditions = mr.conditionDeductionIdxs.length;
            if (conditions + 2 > cmdBuffer.length) {
                //wait for conditionIdx input
                if (!this.gui.lookupRule(idx)) {
                    this.gui.addSpan(this.gui.hintText, "<br>" + TR("\n请点选推理规则！"), true);
                    return;
                }
                this.submit(idx);
            }
            else {
                // wait for replvar input
                this.replaceActionInputFromClick(inserted);
            }
        }
        else if (cmdBuffer[0] === "entr" || cmdBuffer[0] === "inln") {
            // wait for both d&p terms
            this.submit(idx);
        }
    }
    _selStart = 0;
    _selEnd = 0;
    replaceActionInputFromClick(inserted) {
        const actionInput = this.gui.actionInput;
        if (!this.gui.isMobile)
            actionInput.focus();
        const val = actionInput.value;
        const start = this._selStart;
        const end = this._selEnd;
        actionInput.value = val.substring(0, start) + inserted + val.substring(end);
        actionInput.selectionStart = this._selStart = start;
        actionInput.selectionEnd = this._selEnd = start + inserted.length;
        // alert(start + "|" + end + " => " + actionInput.selectionStart + "|" + actionInput.selectionEnd)
    }
    // The caller propagates false for a rejected name, undefined for a prompt.
    getInputNewDeductionPos(prevLength) {
        const cmdLen = this.cmdBuffer.length - prevLength + 1;
        // ["m", pos, null, name]
        if (cmdLen === 1 || cmdLen === 3) {
            // ["m"] || ["m", pos, null]
            let i = 0;
            while (this.gui.formalSystem.deductions["s" + (++i)])
                ;
            this.gui.actionInput.value = "s" + i;
            this.gui.actionInput.selectionStart = 1;
            this.gui.actionInput.selectionEnd = this.gui.actionInput.value.length;
            this.gui.hintText.innerText = cmdLen === 1 ? TR("请输入在哪个规则后方插入新规则。若直接输入新规则名称，则默认插入至规则表最后") : TR("请输入新规则名称");
            // ["m", pos] || ["m", name] || ["m", pos, null, name]
            return;
        }
        if (cmdLen === 2) {
            const pos = this.gui.deductions.includes(this.cmdBuffer[prevLength]);
            if (pos) {
                // ["m", pos]
                this.cmdBuffer.push(null);
                // ["m", pos, null]
                return this.getInputNewDeductionPos(prevLength);
            }
            else {
                // ["m", name]
                this.cmdBuffer.splice(prevLength, 0, null, null);
                // ["m", pos=null, null, name]
                return this.getInputNewDeductionPos(prevLength);
            }
        }
        // ["m", pos, null, name]
        const n = this.cmdBuffer[prevLength + 2];
        const badInfo = this.testBadNewName(n);
        if (badInfo) {
            this.cmdBuffer.pop();
            this.getInputNewDeductionPos(prevLength);
            this.gui.hintText.innerText = badInfo;
            return false;
        }
        return true;
    }
    testBadNewName(name) {
        if (name.match(/^[0-9<>acdempuv#\.]/)) {
            return TR("以.<>acdempuv#或数字开头的推理规则名称由系统保留，请重新命名");
        }
        if (name.match(/^\$\$/)) {
            return TR("以$$开头的推理规则名称由系统保留，请重新命名");
        }
        if (name.includes(",") || name.includes(":") || name.includes(" ")) {
            return TR("推理规则名称中禁止出现空格或由系统保留的“:”或“,”符号，请重新命名");
        }
        if (this.gui.formalSystem.deductions[name]) {
            return TR(`推理规则名称`) + name + TR(`已存在或被系统保留，请重新命名`);
        }
        return null;
    }
    onEsc() {
        if (this.cmdBuffer[0] === "entr") {
            this.views.pop();
            this.execExpand();
        }
        else if (this.cmdBuffer[0] === "d") {
            if (this.pListMasked) {
                this.gui.clearPListMasked();
                this.pListMasked = false;
            }
            if (this.cmdBuffer[this.cmdBuffer.length - 1] === "## error")
                this.cmdBuffer.pop();
            this.gui.actionInput.value = this.cmdBuffer.pop();
            if (this.cmdBuffer.length === 2)
                this.escClear = false;
            this.execCmdBuffer();
        }
        else
            throw "cannot reached";
    }
}

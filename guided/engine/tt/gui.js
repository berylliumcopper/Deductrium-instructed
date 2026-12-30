import {judgeNotebookRow,definitionResult,hasComputedBody,courseSyntax} from './notebook-judge.js';
import { TR } from "../lang.js";
import { Assist } from "./assist.js";
import { ASTParser, debugBoundVarId } from "./astparser.js";
import { Core, wrapApply, wrapVar, wrapLambda } from "./core.js";
import {TypeRuleShelf} from "./rule-shelf.js";
import {TypeFolders} from "./folders.js";
import {NotebookFoldersView} from "./notebook-folders-view.js";
import {attachTypeInputHighlight,attachRowEditor, colorUnlockedRules, describeRow} from "./row-editor.js";
import {TypeRowPreviews} from "./row-previews.js";
import {typeFilter,computedFilter} from "./type-filter.js";
import {matchesType} from "./type-assertion.js";
import { initTypeSystem } from "./initial.js";
function addTimeoutShortcut(host) {
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "edit-timeout";
    edit.textContent = "修改超时";
    edit.onclick = () => window.dispatchEvent(new CustomEvent("guided-edit-timeout"));
    host.append(edit);
}
function showTacticError(reason) {
    const host = document.getElementById("tactic-errmsg");
    host.textContent = String(reason);
    if (host.textContent.includes(TR("类型推断超时"))) addTimeoutShortcut(host);
}
const parser = new ASTParser;
const constructors = new Set();
const destructors = new Set();
const computeEqs = new Set();
const macro = new Set();
const sysmacro = new Set();
let consts = new Set;
const allrules = initTypeSystem();
// Only a named declaration reserves a constant. The x in Sx:A,B x or
// Wx:A,B x is local to the displayed formation rule.
const reservedConsts = new Set(allrules
    .filter(({ast}) => (ast.type === ":" || ast.type === ":=") && ast.nodes[0].type === "var")
    .map(({ast}) => ast.nodes[0].name));
export class TTGui {
    puzzleDefs = new Set;
    skipRendering = true;
    onStateChange = () => { };
    core = new Core;
    signatureGeneration = 0;
    disableSimpleFn = false;
    disableSimpleEq = false;
    displayPi = true;
    enablecopygate = false;
    // gamecore = new HoTTGame;
    typeList = document.getElementById("type-list");
    floatType = document.querySelector(".float-type");
    boundPreviewSpans = new WeakMap();
    unlockedTypes;
    unlockedTactics;
    inhabitList = document.getElementById("inhabit-list");
    // tactic mode: tactic-begin for waiting clicking theorem
    mode = null;
    // "_" for infered, "@" for original
    inferDisplayMode = "_";
    userDefinedConsts = [];
    sysDefinedConsts = [];
    initTypeList() {
        const expand = {};
        for (const rule of allrules) {
            if (rule.ast.type === ":=" && rule.ast.nodes[0].type === "var") {
                let sub = rule.ast.nodes[1];
                const applyList = [];
                let isInfer = true;
                while (sub.type === "apply") {
                    applyList.unshift(sub.nodes[1]);
                    if (sub.nodes[1].name !== "_" || sub.nodes[1].type !== "var")
                        isInfer = false;
                    sub = sub.nodes[0];
                }
                applyList.unshift(sub);
                if (sub.name[0] === "@" && isInfer)
                    this.core.opaque.push([rule.ast.nodes[0].name, applyList.length]);
                expand[rule.ast.nodes[0].name] = applyList;
            }
            if (rule.postfix === "计算" && rule.ast.type === "===" && rule.id !== "Function") {
                const applyList = [];
                let sub = rule.ast.nodes[0];
                while (sub.type === "apply") {
                    applyList.unshift(sub.nodes[1]);
                    sub = sub.nodes[0];
                }
                applyList.unshift(sub);
                const result = this.core.desugar(Core.clone(rule.ast.nodes[1]), true);
                // yy x === xx
                this.core.state.computeRules[sub.name] ??= [];
                this.core.state.computeRules[sub.name].push({
                    pattern: applyList,
                    result
                });
                let sub2;
                // if yy := @yy _ _
                if (sub.type === "var" && (sub2 = expand[sub.name])) {
                    const applyList2 = applyList.slice(1);
                    applyList2.unshift(...sub2);
                    // also add @yy _ _ x === xx
                    this.core.state.computeRules[sub2[0].name] ??= [];
                    this.core.state.computeRules[sub2[0].name].push({
                        pattern: applyList2,
                        result
                    });
                }
            }
        }
    }
    constructor(creative, skipRendering) {
        this.ruleShelf=new TypeRuleShelf(this.typeList);
        this.folders=new TypeFolders(this);
        this.rowInputs = this.inhabitList.getElementsByClassName("type-source");
        this.folderView=new NotebookFoldersView(this);
        this.rowPreviews = new TypeRowPreviews(this.inhabitList, (input, ast) => {
            // Presentation uses the earlier names without rechecking the notebook.
            const index = this.getInhabitatArray().indexOf(input);
            this.displayMacros = new Set(this.userDefinedConsts.slice(0, index + 1).map(def => def?.[0]));
            try {
                return this.ast2HTML("", ast);
            } finally {
                this.displayMacros = undefined;
            }
        });
        this.skipRendering = skipRendering;
        this.unlockedTypes = new Set(creative ? allrules.map(r => r.id) : ["True", "False"]);
        if (!skipRendering)
            this.updateTypeList(this.unlockedTypes);
        if (!creative) {
            this.unlockedTactics = new Set(["qed"]);
            this.disableSimpleFn = true;
            this.disableSimpleEq = true;
            this.puzzleDefs = new Set([
                "what", "Fin", "code_nat", "ftr", "ftreq", "Combin", "factorial2",
                "fillList", "lastList", "firstList", "lenList", "invList", "sumList", "mapList",
                "count_0", "del_0", "joinList",
            ]);
        }
        else {
            Assist.disableDestructConds = false;
            Assist.disableDestructEq = false;
            Assist.disableMultipleApply = false;
            document.getElementById("displayPi-label").classList.remove("hide");
            document.getElementById("tactic-div").classList.remove("hide");
        }
        this.initTypeList();
        this.updateInhabitList();
        document.getElementById("add-btn").addEventListener("click", () => {
            this.updateInhabitList();
        });
        this.setupRowNavigation();
        const input = document.getElementById("tactic-input");
        this.tacticHighlight=attachTypeInputHighlight(input);
        input.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" && !ev.isComposing) {
                ev.preventDefault();
                document.getElementById("tactic-begin").click();
            }
        });
        const remove = (all) => {
            if (this.mode.length === 1 || all) {
                this.mode = null;
            }
            document.getElementById("tactic-autofill").innerHTML = "";
            document.getElementById("tactic-hint").innerHTML = "";
            document.getElementById("tactic-errmsg").innerText = "";
            document.getElementById("tactic-state").innerHTML = "";
            document.getElementById("tactic-remove").classList.add("hide");
            document.getElementById("tactic-clear").classList.add("hide");
            document.getElementById("copygate").classList.remove("hide");
            input.value = "";
            document.getElementById("tactic-input").classList.add("hide");
            if (this.mode?.length > 1) {
                this.mode.pop();
                const newmode = this.mode.slice(1);
                // input.value = parser.stringify(this.mode[0].theorem);
                this.executeTactic(this.mode[0].theorem);
                for (let i = 0; i < newmode.length; i++) {
                    input.value = newmode[i];
                    this.addTactic(i < newmode.length - 1);
                }
                input.value = "";
            }
        };
        document.getElementById("tactic-remove").addEventListener("click", () => remove());
        document.getElementById("tactic-clear").addEventListener("click", () => remove(true));
        document.getElementById("tactic-begin").addEventListener("click", () => {
            this.addTactic(false);
        });
    }
    setLastGateTarget(target, goal = target) {
        document.getElementById("copygate").innerText = "";
        const btn = document.createElement("button");
        document.getElementById("copygate").appendChild(document.createTextNode(TR("当前待证类型：")));
        btn.classList.add("inhabitat-modify");
        btn.innerText = "+";
        btn.setAttribute("aria-label", "用证明策略处理这个目标");
        btn.title = "用证明策略处理这个目标";
        document.getElementById("copygate").appendChild(btn);
        btn.onclick = () => {
            this.executeTactic(goal);
        };
        document.getElementById("copygate").appendChild(this.ast2HTML("", parser.parse(target)));
    }
    autofillTactics(assist) {
        const allTactics = assist.autofillTactics();
        let tactics;
        if (this.unlockedTactics) {
            tactics = [];
            // only for survival. If creative, this.unlockedTactics is undefined
            for (const t of allTactics) {
                const prefix = t.split(" ")[0];
                if (this.unlockedTactics.has(prefix)) {
                    tactics.push(t);
                }
            }
        }
        else {
            tactics = allTactics;
        }
        const div = document.getElementById("tactic-autofill");
        const inp = document.getElementById("tactic-input");
        const exec = document.getElementById("tactic-begin");
        div.innerHTML = tactics.length ? TR("推荐策略：<br>") : "";
        for (const t of tactics) {
            const btn = document.createElement("button");
            div.appendChild(btn);
            btn.innerText = t;
            btn.addEventListener("click", () => {
                inp.value = t;
                if (!t.includes("??")) {
                    exec.click();
                }
                else {
                    inp.focus();
                    inp.selectionStart = t.indexOf("??");
                    inp.selectionEnd = inp.selectionStart + 2;
                }
            });
        }
    }
    updateTacticStateDisplay(assist, statediv) {
        if (!assist.goal.length) {
            this.addSpan(statediv, TR("无目标，请输入qed结束")).className = "tactic-completion";
        }
        for (let count = assist.goal.length - 1; count >= 0; count--) {
            const g = assist.goal[count];
            statediv.appendChild(document.createElement("hr"));
            const goalDiv = document.createElement("div");
            const scope = g.context.map(e => ({ type: "var", name: e[0], bondVarId: e[2] }));
            for (const [k, v, id] of g.context) {
                const ast = {
                    type: ":", name: "", nodes: [{ type: "var", name: k }, v]
                };
                ast.nodes[0].checked = ast.nodes[1];
                goalDiv.prepend(document.createElement("br"));
                goalDiv.prepend(this.ast2HTML("", ast, scope, g.context, this.getInhabitatArray().length));
            }
            goalDiv.appendChild(document.createElement("br"));
            this.addSpan(goalDiv, count ? TR("目标") + (count) + TR("：") : TR("当前目标："));
            const printType = Core.clone(g.type);
            try {
                this.core.checkType(printType, g.context, false);
            }
            catch (e) { }
            goalDiv.appendChild(this.ast2HTML("", printType, scope, g.context, this.getInhabitatArray().length));
            if (count) {
                goalDiv.style.opacity = "0.5";
                goalDiv.style.backgroundColor = "#DDD";
            }
            goalDiv.appendChild(document.createElement("br"));
            statediv.appendChild(goalDiv);
        }
    }
    addSpan(parentSpan, text, parseHTML) {
        const span = document.createElement("span");
        if (parseHTML)
            span.innerHTML = text;
        else
            span.textContent = text;
        parentSpan.appendChild(span);
        return span;
    }
    ast2HTML(idx, ast, scopes = [], context = [], userLineNumber = 0) {
        const varnode = document.createElement("span");
        if (!ast) {
            varnode.innerText = TR("表达式因错误而丢失");
            return varnode;
        }
        if (ast.type === "=" && this.disableSimpleEq && ast.nodes[0].checked) {
            const eq = wrapVar("eq");
            eq.checked = wrapLambda("->", "", ast.nodes[0].checked, wrapLambda("->", "", ast.nodes[0].checked, ast.checked));
            const app = wrapApply(eq, ast.nodes[0], ast.nodes[1]);
            app.checked = ast.checked;
            return this.ast2HTML(idx, app, scopes, context, userLineNumber);
        }
        varnode.classList.add("tt-ast-node");
        if (ast.type === "var") {
            if (idx === "Checked" && ast.name === "_" && ast.checked?.type === ":") {
                return this.ast2HTML("Checked", ast.checked.nodes[0], scopes, context, userLineNumber);
            }
            let el;
            if (ast.name.startsWith("@") && (isFinite(Number(ast.name.slice(1))) || ast.name === "@succ" || ast.name === "@max")) {
                el = this.addSpan(varnode, "<sub>" + ast.name + "</sub>", true);
                el.classList.add("universe");
            }
            else if (ast.name.startsWith("U@")) {
                el = this.addSpan(varnode, "U<sub>" + ast.name.slice(1) + "</sub>", true);
                el.classList.add("universe");
            }
            else {
                el = this.addSpan(varnode, ast.name);
            }
            if (debugBoundVarId && ast.bondVarId) {
                this.addSpan(el, "<sup>" + ast.bondVarId + "</sup>", true);
            }
            const scopeStack = scopes.slice(0);
            const astname = ast.name.replace(/'+$/g, "");
            if (astname.match(/^[1-9][0-9]*$/))
                el.classList.add("constructors");
            else if (computeEqs.has(astname))
                el.classList.add("compute_eqs");
            else if (destructors.has(astname))
                el.classList.add("ind_fn");
            else if (constructors.has(astname))
                el.classList.add("constructors");
            else if (consts.has(astname))
                el.classList.add("constant");
            else if ((this.displayMacros ?? macro).has(astname) || sysmacro.has(astname))
                el.classList.add("macro");
            else if (!ast.name.startsWith("U@")) {
                el.classList.add("freeVar");
            }
            if (scopeStack[0]?.type === "quantvar") {
                // quantvar is only aimed for mark css style
                if (!el.classList.contains("replvar")) {
                    el.classList.remove("freeVar");
                    el.classList.remove("constant");
                    el.classList.add("boundedVar");
                }
                scopeStack.shift();
            }
            else {
                do {
                    if (ast.type === "var" && scopeStack[0] && scopeStack[0]?.name === ast.name) {
                        this.boundPreviewSpans.get(scopeStack[0])?.push(varnode);
                        if (!el.classList.contains("replvar")) {
                            el.classList.remove("freeVar");
                            el.classList.add("boundedVar");
                        }
                        break;
                    }
                } while (scopeStack.shift());
            }
        }
        else {
            switch (ast.type) {
                case "[]":
                case "[[]]":
                    this.addSpan(varnode, ast.type === "[]" ? " |" : " ||");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[0], scopes, context, userLineNumber));
                    this.addSpan(varnode, ast.type === "[]" ? "| " : "|| ");
                    break;
                case ":":
                case ":=":
                case "===":
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[0], scopes, context, userLineNumber));
                    this.addSpan(varnode, " &nbsp;" + (ast.type === "===" ? "≡" : ast.type) + "&nbsp; ", true);
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[1], scopes, context, userLineNumber));
                    break;
                case "->":
                case "X":
                case "+":
                    const b1 = !(((ast.type === "+" || ast.type === "->") && ast.nodes[0].type === "X") || ["var", "=", "~=", "*"].includes(ast.nodes[0].type) || ast.nodes[0].nodes[0].name == "U");
                    const b2 = !(((ast.type === "+" || ast.type === "->") && ast.nodes[1].type === "X") || (["var", "->", "X"].includes(ast.nodes[1].type) && ast.type !== "X") || ["var"].includes(ast.nodes[1].type) || ast.nodes[1].nodes[0].name == "U");
                    if (b1)
                        this.addSpan(varnode, "(");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[0], scopes, context, userLineNumber));
                    if (b1)
                        this.addSpan(varnode, ")");
                    this.addSpan(varnode, ast.type === "X" ? "×" : ast.type === "+" ? "+" : "→");
                    if (b2)
                        this.addSpan(varnode, "(");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[1], scopes, context, userLineNumber));
                    if (b2)
                        this.addSpan(varnode, ")");
                    break;
                case ",":
                case "~":
                case "~=":
                case "=":
                case "*":
                    const bra = !["var", ",", "*", "[[]]", "[]", "~=", "="].includes(ast.nodes[0].type) && ast.type !== ",";
                    const brb = !["var", ",", "*", "[[]]", "[]", "~=", "="].includes(ast.nodes[1].type) && ast.type !== ",";
                    if (!(bra && brb))
                        this.addSpan(varnode, "(");
                    if (bra)
                        this.addSpan(varnode, "(");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[0], scopes, context, userLineNumber));
                    if (bra)
                        this.addSpan(varnode, ")");
                    this.addSpan(varnode, ast.type === "," ? "," : ast.type === "~" ? " ~ " : ast.type === "~=" ? " ≃ " : ast.type === "*" ? "▪" : " = ");
                    if (brb)
                        this.addSpan(varnode, "(");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[1], scopes, context, userLineNumber));
                    if (brb)
                        this.addSpan(varnode, ")");
                    if (!(bra && brb))
                        this.addSpan(varnode, ")");
                    break;
                case "apply":
                    if (ast.nodes[0].name === "U") {
                        const sub = parser.stringify(ast.nodes[1]);
                        this.addSpan(varnode, `U<sub>${sub.replaceAll(/@([0-9])/g, "$1")}</sub>`, true).classList.add("universe");
                        break;
                    }
                    const br1 = !["apply", "var", ",", "=", "*", "~=", "[[]]", "[]"].includes(ast.nodes[0].type);
                    const br2 = !(["var", ",", "*", "=", "~=", "[[]]", "[]"].includes(ast.nodes[1].type) || ast.nodes[1].nodes[0].name == "U");
                    if (br1)
                        this.addSpan(varnode, "(");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[0], scopes, context, userLineNumber));
                    if (br1)
                        this.addSpan(varnode, ")");
                    this.addSpan(varnode, "&nbsp;", true);
                    if (br2)
                        this.addSpan(varnode, "(");
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[1], scopes, context, userLineNumber));
                    if (br2)
                        this.addSpan(varnode, ")");
                    break;
                case "L":
                case "P":
                case "S":
                case "W":
                    const outterLayers = [];
                    const newcontext = Object.assign({}, context);
                    newcontext[ast.name] = ast.nodes[0];
                    outterLayers.push(this.addSpan(varnode, "" + ast.type.replace("S", "Σ").replace("L", "λ").replace("P", this.displayPi ? "Π" : "(")));
                    const varast = this.ast2HTML(idx, { type: "var", name: ast.name, checked: ast.nodes[0] }, [{ type: "quantvar", name: "quantvar" }, ...scopes], newcontext, userLineNumber);
                    varast.classList.add("boundedVar");
                    if (debugBoundVarId && ast.bondVarId) {
                        this.addSpan(varast, "<sup>" + ast.bondVarId + "</sup>", true);
                    }
                    outterLayers.push(varnode.appendChild(varast));
                    outterLayers.push(this.addSpan(varnode, ":"));
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[0], scopes, context, userLineNumber));
                    outterLayers.push(this.addSpan(varnode, ast.type === "L" ? "." : ast.type === "P" && !this.displayPi ? ")→" : ","));
                    const constrainedVars = [];
                    this.boundPreviewSpans.set(ast, constrainedVars);
                    varnode.appendChild(this.ast2HTML(idx, ast.nodes[1], [ast, ...scopes], newcontext, userLineNumber));
                    this.boundPreviewSpans.delete(ast);
                    for (const node of constrainedVars) {
                        node.addEventListener('mouseover', ev => {
                            for (const node of outterLayers) {
                                node.classList.add("highlighted");
                            }
                        });
                        node.addEventListener('mouseout', ev => {
                            for (const node of outterLayers) {
                                node.classList.remove("highlighted");
                            }
                        });
                    }
                    outterLayers[1].addEventListener('mouseover', ev => {
                        varnode.classList.add("mediumlighted");
                        for (const node of constrainedVars) {
                            node.classList.add("highlighted");
                        }
                    });
                    outterLayers[1].addEventListener('mouseout', ev => {
                        varnode.classList.remove("mediumlighted");
                        for (const node of constrainedVars) {
                            node.classList.remove("highlighted");
                        }
                    });
                    break;
            }
        }
        // clicks and hovers in this layer
        const spans = Array.from(varnode.children).filter(node => !node.classList.contains("tt-ast-node"));
        const floatTypeDiv = this.floatType;
        for (const node of spans) {
            const localCtxt = context;
            node.addEventListener('mouseover', ev => {
                if (this.mouseoutTimeout) {
                    window.clearTimeout(this.mouseoutTimeout);
                }
                floatTypeDiv.innerHTML = "";
                this.mouseoutTimeout = null;
                varnode.classList.add("mediumlighted");
                for (const node of spans) {
                    node.classList.add("highlighted");
                }
                floatTypeDiv.style.left = '';
                floatTypeDiv.style.right = '';
                floatTypeDiv.style.width = '';
                floatTypeDiv.style.maxWidth = '';
                floatTypeDiv.style.wordBreak = '';
                floatTypeDiv.style.left = (ev.pageX - 4) + "px";
                floatTypeDiv.style.top = (ev.pageY + 30) + "px";
                floatTypeDiv.style.display = "block";
                if (ast.checked) {
                    if (scopes[0]?.type === "quantvar") {
                        scopes = scopes.slice(1);
                    }
                    try {
                        floatTypeDiv.appendChild(this.ast2HTML("Checked", ast.checked, scopes, localCtxt, userLineNumber));
                    }
                    catch (e) {
                        floatTypeDiv.innerText = e;
                    }
                }
                else if (ast.err) {
                    floatTypeDiv.appendChild(document.createTextNode(ast.err));
                }
                else {
                    floatTypeDiv.style.display = "none";
                    return;
                }
                // deal with hint position on screen
                const pad = 10;
                const rect = floatTypeDiv.getBoundingClientRect();
                const viewWidth = window.innerWidth;
                if (rect.right > viewWidth - pad) {
                    floatTypeDiv.style.left = 'auto';
                    floatTypeDiv.style.right = (pad) + 'px';
                    const rect2 = floatTypeDiv.getBoundingClientRect();
                    if (rect2.left < pad) {
                        floatTypeDiv.style.left = pad + 'px';
                        floatTypeDiv.style.right = pad + 'px';
                        floatTypeDiv.style.width = 'auto';
                        floatTypeDiv.style.wordBreak = 'break-all';
                    }
                }
                else if (rect.left < pad) {
                    floatTypeDiv.style.left = pad + 'px';
                }
            });
            node.addEventListener('mouseout', ev => {
                varnode.classList.remove("mediumlighted");
                for (const node of spans) {
                    node.classList.remove("highlighted");
                }
                if (!this.mouseoutTimeout) {
                    this.mouseoutTimeout = window.setTimeout(() => {
                        floatTypeDiv.style.display = "none";
                        floatTypeDiv.innerHTML = "";
                        this.mouseoutTimeout = null;
                    }, 100);
                }
            });
        }
        return varnode;
    }
    mouseoutTimeout;
    updateTypeList(terms) {
        colorUnlockedRules(allrules, terms);
        this.ruleShelf.reset();
        const list = this.typeList;
        consts.clear();
        while (list.lastChild) {
            list.removeChild(list.lastChild);
        }
        const disableSimpleEq = this.disableSimpleEq;
        const disableSimpleFn = this.disableSimpleFn;
        const previewCore = new Core;
        previewCore.opaque = this.core.opaque;
        const {sysTypes, sysDefs, defTypes, computeRules} = this.core.state;
        Object.assign(previewCore.state, {sysTypes, sysDefs, defTypes, computeRules, disableSimpleEq, disableSimpleFn});
        const checkPreview = (core, ast) => {
            try {
                core.checkType(ast, [], false);
                return true;
            } catch (error) {
                return false;
            }
        };
        for (const rule of allrules) {
            // register systype and sysdef in core
            const vname = rule.ast.nodes?.[0]?.name;
            if (!terms.has(rule.id))
                continue;
            this.core.state.disableSimpleEq = false;
            this.core.state.disableSimpleFn = false;
            if (rule.ast.type === ":" && rule.ast.nodes[0].type === "var") {
                if (this.unlockedTypes.has("// " + vname))
                    delete this.core.state.sysTypes[vname];
                else
                    this.core.state.sysTypes[vname] = this.core.desugar(Core.clone(rule.ast.nodes[1]), true);
            }
            // ast.nodes[0].type==="var" -> skip a X b := @Prod _ _ ...
            if (rule.ast.type === ":=" && rule.ast.nodes[0].type === "var") {
                const val = rule.ast.nodes[1].type === ":" ? rule.ast.nodes[1].nodes[0] : rule.ast.nodes[1];
                if (this.unlockedTypes.has("// " + vname))
                    delete this.core.state.sysDefs[vname];
                else
                    this.core.state.sysDefs[vname] = this.core.desugar(Core.clone(val), true);
            }
            if (this.unlockedTypes.has("// " + vname)) {
                delete this.core.state.defTypes[vname];
                continue;
            }
            // register in gui highlight, only ignore ====
            if (rule.ast.type === "var" || ((rule.ast.type === ":=" || rule.ast.type === ":") && rule.ast.nodes[0].type === "var")) {
                const vname = rule.ast.type === "var" ? rule.ast.name : rule.ast.nodes[0].name;
                if (rule.postfix === "类型")
                    consts.add(vname);
                if (rule.postfix === "构造")
                    constructors.add(vname);
                if (rule.postfix === "解构")
                    destructors.add(vname);
                if (rule.postfix === "计算")
                    computeEqs.add(vname);
                if (rule.postfix === "定义")
                    sysmacro.add(vname);
            }
            if ((rule.inferMode === "@" && this.inferDisplayMode === "_") || (rule.inferMode === "_" && this.inferDisplayMode === "@")) {
                if (rule.ast.type === ":=") {
                    if (rule.ast.nodes[1].type === ":") {
                        this.core.state.sysTypes[vname] = this.core.desugar(Core.clone(rule.ast.nodes[1].nodes[1]), true);
                    }
                    else
                        try {
                            this.core.state.time = Date.now();
                            this.core.registConstType(vname, rule.ast.nodes[1]);
                        }
                        catch (e) {
                            console.log("regist const " + vname + ":", e);
                        }
                }
                continue;
            }
            this.core.state.disableSimpleEq = disableSimpleEq;
            this.core.state.disableSimpleFn = disableSimpleFn;
            let checked;
            if (rule.ast.type === ":=") {
                const body = rule.ast.nodes[1];
                if (rule.ast.nodes[1].type === ":") {
                    this.core.state.sysTypes[vname] = this.core.desugar(Core.clone(body.nodes[1]), true);
                } else {
                    // The legacy check determines whether to register an inferred system definition.
                    checked = Core.clone(rule.ast);
                    if (checkPreview(this.core, checked)) this.core.registConstType(vname, body);
                }
            }
            this.ruleShelf.index(rule, () => {
                // Theorem and computation previews use the completed system signature.
                let ast = checked;
                if (!ast) {
                    ast = Core.clone(rule.ast);
                    const budget = Core.timeout, timedOut = Core.timeoutOccured;
                    try {
                        Core.timeout = Math.min(budget, 24);
                        checkPreview(previewCore, ast);
                    } finally {
                        Core.timeout = budget;
                        Core.timeoutOccured = timedOut;
                    }
                }
                const preview = ast.type === "var" && ast.checked
                    ? { type: ":", nodes: [ast, ast.checked], name: "" } : ast;
                return this.ast2HTML("", preview);
            });
        }
        this.ruleShelf.filter();
        this.rowPreviews.refresh();
        const signature=JSON.stringify([this.disableSimpleFn,this.disableSimpleEq,this.inferDisplayMode,[...terms]]);
        if(signature!==this.installedSignature){
            this.installedSignature=signature;
            this.signatureGeneration++;
        }
    }
    showReduction(ast) {
        this.core.checkType(ast, [], false);
        const expression = ast.type === ":=" ? ast.nodes[1] : ast;
        const terms = expression.type === "===" ? expression.nodes :
            [expression.type === ":" ? expression.nodes[0] : expression];
        return terms.map(term => {
            const node = parser.parse(parser.stringify(term));
            const reduced = this.core.checkType({type: "whnf", name: "", nodes: [node, wrapVar("_")]}, [], true);
            return parser.stringify(reduced);
        }).join(" ≡ ");
    }
    getHottDefCtxt(input) {
        macro.clear();
        for (const s of sysmacro)
            macro.add(s);
        const state=this.core.state;
        state.disableSimpleFn=this.disableSimpleFn;
        state.disableSimpleEq=this.disableSimpleEq;
        state.userDefs={};
        // A definition and its cached type have exactly the same scope.
        state.defTypes=this.systemDefinitionTypes();
        const install = def => {
            const [name,body,metadata] = def;
            if (metadata?.dependencies.some(([key,prior]) => this.core.state.userDefs[key] !== prior)) return;
            if (metadata && metadata.signature !== this.signatureGeneration) {
                metadata.signature = this.signatureGeneration;
                const budget=Core.timeout;
                try {
                    Core.timeout=Math.max(budget,this.checkBudgetForRow?.(metadata.source) ?? 0);
                    this.core.checkType(parser.parse(metadata.source),[],false);
                    metadata.available = true;
                } catch (error) {
                    metadata.available = false;
                    if (/超时|timed?\s*out/i.test(String(error))) metadata.signature=null;
                } finally {
                    Core.timeout=budget;
                }
            }
            if (metadata?.available === false) return;
            this.core.state.userDefs[name] = body;
            if (metadata?.type) this.core.state.defTypes[name] = metadata.type;
            else delete this.core.state.defTypes[name];
        };
        if (typeof input === "number") {
            for (let i = 0; i <= input; i++) {
                const def = this.userDefinedConsts[i];
                if (!def)
                    continue;
                macro.add(def[0]);
                install(def);
            }
            return input;
        }
        const arr = this.getInhabitatArray();
        let currentIdx;
        for (let i = 0; i < arr.length; i++) {
            const def = this.userDefinedConsts[i];
            if (!def) {
                if (arr[i] === input) {
                    currentIdx = i;
                    break;
                }
                else {
                    continue;
                }
            }
            macro.add(def[0]);
            if (arr[i] === input) {
                currentIdx = i;
                break;
            }
            install(def);
        }
        return currentIdx ?? arr.indexOf(input);
    }
    setupRowNavigation() {
        const byId = id => document.getElementById(id);
        const search = byId("type-search");
        const previous = byId("type-prev"), next = byId("type-next");
        const lane = this.inhabitList.closest(".lane-scroll");
        let highlighted;
        const find = (direction = 0, scroll = true) => {
            const needle = search.value.trim().toLowerCase();
            const matches = needle ? this.getInhabitatArray().filter(input => this.folders.matches(input,needle)) : [];
            if(needle && this.inhabitList.hasAttribute('data-file-order')){
                matches.sort((a,b)=>Number(a.parentElement.style.order)-Number(b.parentElement.style.order));
            }
            const oldIndex = matches.findIndex(input => input.parentElement === highlighted);
            const start = oldIndex < 0 ? 0 : (oldIndex + direction + matches.length) % matches.length;
            highlighted?.classList.remove("type-match");
            highlighted = matches[start]?.parentElement;
            byId("type-match-count").textContent = !needle ? "" : highlighted ? (start + 1) + "/" + matches.length : "无匹配";
            previous.disabled = next.disabled = matches.length < 2;
            if (highlighted) {
                // Only navigation opens a branch. Repainting a match should not
                // undo a folder the user just collapsed.
                if (scroll && highlighted.hidden) this.folderView.reveal(matches[start]);
                highlighted.classList.add("type-match");
                if(scroll)lane.scrollTop += highlighted.getBoundingClientRect().top - lane.getBoundingClientRect().top - 12;
            }
        };
        this.refreshNotebookSearch=()=>{if(search.value)find(0,false);};
        search.oninput = () => { highlighted?.classList.remove("type-match"); highlighted = null; find(); };
        search.onkeydown = event => {
            if (event.key === "Enter") { event.preventDefault(); find(event.shiftKey ? -1 : 1); }
        };
        previous.onclick = () => find(-1);
        next.onclick = () => find(1);
        byId("type-add").onclick = () => {
            const last = this.getInhabitatArray().at(-1);
            if (last && !last.value.trim() && !last.parentElement.hidden) {
                last.dataset.folder=this.folderView.newRowFolder;
                this.folderView.reveal(last);
                this.folderView.refresh();
                last.focus();
            }
            else this.updateInhabitList();
        };
        byId("type-jump-tactic").onclick = () => {
            const expand = byId("tactic-div").hidden;
            this.setTacticExpanded(expand);
            if (!expand) return;
            const input = byId("tactic-input");
            (input.classList.contains("hide") ? byId("tactic-begin") : input).focus({preventScroll:true});
        };
        const editor = byId("type-editor"), buffer = byId("type-editor-text");
        this.expandedHighlight=attachTypeInputHighlight(buffer);
        // The 1.0 lexer takes a literal space between terms. Preview exactly
        // the single declaration that Apply will send to the notebook.
        const editorSource=()=>courseSyntax(buffer.value.replace(/[\r\n\t]+/g, " ").trim());
        const normalize=document.createElement("button"), normal=document.createElement("output");
        normalize.type="button";normalize.textContent="查看归约";
        normal.className="tt-normal-form";normal.setAttribute("aria-live","polite");
        byId("type-editor-cancel").before(normalize);
        buffer.parentElement.after(normal);
        normalize.onclick=()=>{
            if(!this.editingRow)return;
            this.getHottDefCtxt(this.editingRow);
            try{
                const ast=parser.parse(editorSource());
                normal.textContent=ast?this.showReduction(ast):"先在上方输入表达式。";
            }catch(error){normal.textContent=String(error)}
        };
        buffer.oninput=()=>{normal.textContent=""};
        const closeEditor = () => {
            editor.close();
            this.editingRow = null;
            normal.textContent = "";
            this.onStateChange();
        };
        byId("type-editor-cancel").onclick = closeEditor;
        editor.oncancel = event => { event.preventDefault(); closeEditor(); };
        byId("type-editor-apply").onclick = () => {
            const input = this.editingRow;
            const value = editorSource();
            const apply = input?.isConnected && (value !== input.value || !input.classList.contains("hide"));
            // close() restores focus synchronously. The row's Escape snapshot
            // and syntax overlay must both see the just-applied text.
            if (apply) input.value = value;
            closeEditor();
            if (apply) input.onblur({});
        };
        buffer.onkeydown = event => {
            // Ctrl+Enter can confirm an IME candidate before the text is
            // committed. Match the inline editor and proof assistant.
            if (event.isComposing) return;
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault();
                byId("type-editor-apply").click();
            }
        };
    }
    captureRowDraft() {
        if (!this.editingRow?.isConnected) return null;
        const buffer = document.getElementById("type-editor-text");
        return {index: this.getInhabitatArray().indexOf(this.editingRow), text: buffer.value,
            start: buffer.selectionStart, end: buffer.selectionEnd};
    }
    restoreRowDraft(draft) {
        if (!Number.isSafeInteger(draft?.index) || typeof draft.text !== "string") return;
        const row = this.rowInputs[draft.index];
        if (!row) return;
        this.editingRow = row;
        const buffer = document.getElementById("type-editor-text");
        buffer.value = draft.text;
        if (Number.isSafeInteger(draft.start) && Number.isSafeInteger(draft.end))
            buffer.setSelectionRange(draft.start, draft.end);
    }
    setRowEditorActive(active) {
        if (!this.editingRow?.isConnected) return;
        const editor = document.getElementById("type-editor");
        // A hidden modal would still make the other workbench inert.
        // Suspension keeps the buffer separate from the notebook source.
        if (!active) editor.close();
        else if (!editor.open) {
            editor.showModal();
            document.getElementById("type-editor-text").focus();
        }
    }
    setTacticExpanded(expanded) {
        document.getElementById("tactic-div").hidden = !expanded;
        const toggle = document.getElementById("type-jump-tactic");
        toggle.setAttribute("aria-expanded", String(expanded));
        toggle.textContent = expanded ? "收起证明助手" : "展开证明助手";
    }
    revealTacticGoal() {
        const list = document.getElementById("tactic-list");
        const error = document.getElementById("tactic-errmsg");
        const target = error.textContent ? error : document.getElementById("tactic-state");
        const bounds = list.getBoundingClientRect();
        const bottom = target.getBoundingClientRect().bottom;
        if (bottom > bounds.bottom || bottom < bounds.top) list.scrollTop += bottom - bounds.bottom;
    }
    startTacticFromRow(input) {
        if (Array.isArray(this.mode) || document.getElementById("tactic-div").classList.contains("hide")) return;
        this.setTacticExpanded(true);
        this.executeTactic(courseSyntax(input.value));
        const row = input.parentElement.getBoundingClientRect();
        const notes = document.getElementById("type-notes-scroll");
        const bounds = notes.getBoundingClientRect();
        if (row.top < bounds.top) notes.scrollTop += row.top - bounds.top;
        else if (row.bottom > bounds.bottom) notes.scrollTop += Math.min(row.top - bounds.top,row.bottom - bounds.bottom);
        this.onStateChange();
    }
    markRowPending(input) {
        input.verifiedAst = null;
        input.parentElement.classList.remove("timed-out");
        input.parentElement.classList.add("pending");
        this.rowPreviews.pending(input);
        this.onNotebookRow?.(input, "pending");
    }
    applyRowPresentation(input, ast, {status, detail, inferred}) {
        const wrapper = input.parentElement;
        wrapper.classList.remove("pending");
        wrapper.classList.toggle("error", status === "error");
        wrapper.classList.toggle("infering", status === "incomplete");
        const timedOut = status === "error" && detail === TR("类型推断超时");
        wrapper.classList.toggle("timed-out", timedOut);
        this.onNotebookRow?.(input, timedOut ? "timeout" : status);
        const row = this.rowPreviews.rows.get(wrapper);
        describeRow(row.feedback, status, detail || (inferred ? "类型　" + parser.stringify(inferred) : ""));
        if (timedOut) addTimeoutShortcut(row.feedback);
        if (!input.matches(":focus")) {
            row.preview.classList.remove("hide");
            input.classList.add("hide");
        }
        this.rowPreviews.checked(wrapper, ast);
    }
    finishNotebookRow(input,{ast,status,error,judged,duplicateName},certificateDeps){
        input.checkedSource=input.value;
        input.definitionFailure=error&&ast?.type===':='?{name:ast.nodes[0].name,reason:error}:null;
        input.verifiedAst=status==='ok'?ast:null;
        input.courseCertificate=null;
        if(judged)input.dataset.judge='course';
        else delete input.dataset.judge;
        if(input.verifiedAst && ast.type===':' && this.checkBudgetForRow?.(input.value)>0 &&
            ![...Core.getFreeVars(ast.nodes[1])].some(name=>name==='_'||name.startsWith('?'))){
            const deps=certificateDeps??[...Core.getFreeVars(ast)].filter(key=>Object.hasOwn(this.core.state.userDefs,key))
                .map(key=>[key,this.core.state.userDefs[key]]);
            input.courseCertificate={ast,source:input.value,signature:this.signatureGeneration,deps};
        }
        const inferred=ast?.type===':='?(ast.nodes[0].checked??ast.checked):
            ast?.type===':'||ast?.type==='==='?null:ast?.checked;
        input.parentElement.classList.toggle('tactic-target', status==='ok' && ast?.type!==':=' &&
            inferred?.type==='apply' && inferred.nodes[0].name==='U');
        this.applyRowPresentation(input,ast,{status,detail:error,inferred});
        if(duplicateName){
            const rows=this.getInhabitatArray();
            const index=this.userDefinedConsts.findIndex(def=>def?.[0]===duplicateName && def[2]?.available!==false);
            if(index>=0 && index<rows.indexOf(input)){
                const prior=rows[index],link=document.createElement('button');
                link.type='button';link.textContent='查看已有定义';
                link.onclick=()=>this.folders.reveal(prior);
                this.rowPreviews.rows.get(input.parentElement).feedback.append(link);
            }
        }
    }
    firstDeferredRow(){
        return this.userDefinedConsts.findIndex(def=>def?.[2]?.type?.[1]?.defered.length);
    }
    systemDefinitionTypes(){
        const {sysDefs,defTypes}=this.core.state;
        return Object.fromEntries(Object.entries(defTypes).filter(([name])=>Object.hasOwn(sysDefs,name)));
    }
    notebookSignature(){
        const {sysTypes,sysDefs,computeRules}=this.core.state;
        const systemDefTypes=this.systemDefinitionTypes();
        return {sysTypes,sysDefs,computeRules,defTypes:systemDefTypes,opaque:this.core.opaque,
            disableSimpleFn:this.disableSimpleFn,disableSimpleEq:this.disableSimpleEq,
            reserved:reservedConsts,puzzles:this.puzzleDefs};
    }
    hasPriorDefinition(source, bodies) {
        const split = source.indexOf(":=");
        if (split < 0) return false;
        let head;
        try { head = parser.parse(source.slice(0, split)); } catch { return false; }
        return head?.type === "var" && (bodies.has(head.name) || Object.hasOwn(this.core.state.sysDefs, head.name));
    }
    isIncompleteDefinition(name) {
        const index = this.userDefinedConsts.findIndex(def => def?.[0] === name);
        return index >= 0 && this.rowInputs[index].parentElement.classList.contains("infering");
    }
    updateInhabitList(insertPos,folder,{focus=true}={}) {
        const input = document.createElement("textarea");
        const div = document.createElement("div");
        const feedback = document.createElement("div");
        const button = document.createElement("button");
        div.classList.add("inhabitat-div");
        div.classList.add("hide");
        const checkInput = ev => {
            if (this.editingRow === input && !ev.batch) return;
            // Multiple commits can share one focus session after expanding.
            const updateDefs = ev.updateDefs || input.checkedSource?.includes(":=");
            if (!ev.batch) this.onStateChange();
            if(!ev.batch && input.value.trim() && this.deferNotebookEdit?.(input))return;
            // Keep edits and deletions on the same replay path while a
            // definition in the prefix still has deferred constraints.
            const barrier=!ev.batch && this.invalidateAfter
                ?this.firstDeferredRow():-1;
            const edited=barrier>=0 && this.getInhabitatArray().indexOf(input)>barrier &&
                (input.verifiedAst || updateDefs || wrapper.matches('.error,.infering') || input !== this.rowInputs[this.rowInputs.length - 1]);
            if(edited && input.value.trim()){
                this.invalidateAfter(input);
                return;
            }
            input.parentElement.classList.remove("pending", "timed-out");
            const currentIdx = this.getHottDefCtxt(input);
            const inputsarr = this.getInhabitatArray();
            const nextInput = inputsarr[currentIdx + 1];
            wrapper.classList.remove("error");
            wrapper.classList.remove("infering");
            if (!input.value.trim()) {
                const current = this.getInhabitatArray().indexOf(input);
                const [removed] = this.userDefinedConsts.splice(current, 1);
                this.rowPreviews.forget(wrapper);
                try {
                    wrapper.remove();
                }
                catch (e) { }
                this.onNotebookRow?.(input, null);
                if (removed)
                    macro.delete(removed[0]);
                if (edited) this.invalidateAfter(inputsarr[barrier]);
                else if (!ev.batch && nextInput && (removed || updateDefs))
                    this.invalidateAfter?.(nextInput);
                return;
            }
            input.verifiedAst = null;
            input.courseCertificate = null;
            delete input.dataset.judge;
            this.userDefinedConsts[currentIdx] = null;
            input.value=courseSyntax(input.value.replace(/[\r\n\t]+/g," "));
            if (!this.core.state.bondVarRel) this.core.clearState();
            const result=judgeNotebookRow(this.core,input.value,{
                reserved:reservedConsts,
                isIncomplete:name=>this.isIncompleteDefinition(name),
                register:({name,body,type,dependencies,incomplete})=>{
                    const deps=dependencies.map(key=>[key,this.core.state.userDefs[key]]);
                    if(!incomplete&&this.puzzleDefs.has(name)){
                        // Test this row's candidate with only the preceding definitions in scope.
                        this.core.state.userDefs[name]=body;
                        const result=definitionResult(this.core,name);
                        if(!result.passed)throw result.reason;
                    }
                    this.userDefinedConsts[currentIdx]=[name,body,{type,dependencies:deps,
                        signature:this.signatureGeneration,source:input.value,available:true}];
                    macro.add(name);
                }
            });
            const {ast}=result;
            this.finishNotebookRow(input,result);
            if (!ev.batch && nextInput && (ast?.type === ":=" || updateDefs)) {
                this.invalidateAfter?.(nextInput);
            }
        };
        input.onblur = ev => {
            const timeout = Core.timeout;
            try {
                Core.timeout = Math.max(timeout, this.checkBudgetForRow?.(input.value) ?? 0);
                return checkInput(ev);
            } finally {
                Core.timeout = timeout;
                if (!ev.batch) this.refreshNotebookSearch();
            }
        };
        div.addEventListener("click", () => {
            const selection = document.getSelection();
            if (selection?.rangeCount && !selection.isCollapsed && selection.getRangeAt(0).intersectsNode(div)) return;
            if (this.mode === "tactic-begin") {
                this.startTacticFromRow(input);
            }
            else {
                input.classList.remove("hide");
                input.focus();
                div.classList.add("hide");
            }
        });
        button.classList.add("inhabitat-modify");
        button.innerText = "+";
        button.title = "在此行之前插入";
        button.setAttribute("aria-label", button.title);
        const wrapper = document.createElement("div");
        wrapper.classList.add("wrapper");
        const before = insertPos?.querySelector(".type-source");
        if (before) {
            const index = this.getInhabitatArray().indexOf(before);
            if (index >= 0 && index < this.userDefinedConsts.length) this.userDefinedConsts.splice(index, 0, null);
            // Equal folder ranks follow proof order, so the two rows stay adjacent
            // even in a manually sorted folder. Set the visual order before focus scrolls.
            const rank = this.folders.ranks.get(before);
            if (rank !== undefined) this.folders.ranks.set(input, rank);
            wrapper.style.order = insertPos.style.order;
        }
        this.inhabitList.insertBefore(wrapper, insertPos ?? document.getElementById("add-btn"));
        wrapper.appendChild(button);
        wrapper.appendChild(input);
        attachRowEditor(input);
        input.addEventListener("input", this.refreshNotebookSearch);
        if(folder===undefined && !this.skipRendering){
            folder=before?(before.dataset.folder||''):this.folderView.newRowFolder;
        }
        if(folder)input.dataset.folder=folder;
        wrapper.appendChild(div);
        const expand = document.createElement("button");
        expand.className = "type-expand";
        expand.textContent = "展开";
        expand.title = "在大输入框中查看或编辑完整公式";
        expand.setAttribute("aria-label", expand.title);
        // Keep the native input active until its current contents are captured.
        expand.onmousedown = event => event.preventDefault();
        expand.onclick = () => {
            const buffer = document.getElementById("type-editor-text");
            // An empty native row removes itself on blur. Keep the new row until
            // the expanded editor has either committed or been cancelled.
            this.editingRow = input;
            buffer.value = input.value;
            this.setRowEditorActive(true);
            this.onStateChange();
        };
        const actions = document.createElement("div");
        actions.className = "type-row-actions";
        const prove = document.createElement("button");
        prove.type = "button";
        prove.dataset.action = "prove";
        prove.textContent = "证明";
        prove.setAttribute("aria-label", "证明此命题");
        prove.title = "用证明助手证明此命题";
        prove.onclick = () => this.startTacticFromRow(input);
        actions.append(prove, expand);
        wrapper.appendChild(actions);
        wrapper.appendChild(feedback);
        this.rowPreviews.register(wrapper, input, div, feedback);
        button.addEventListener("click", () => {
            this.updateInhabitList(wrapper);
        });
        if (focus && !this.skipRendering) {
            if (folder) this.folderView.reveal(input);
            input.focus();
        }
    }
    // Both the ordinary query and the interruptible search use the same
    // kernel assertions. A search never changes the proposition it checks.
    queryType(typeStr, preferLast = false, constructive = false, recheck = false) {
        const {rows, matches} = this.typeQuery(typeStr, {preferLast, constructive, recheck});
        return rows.some(matches);
    }
    typeQuery(typeStr, {preferLast, constructive, recheck, filter = true}) {
        const rows = this.getInhabitatArray();
        this.getHottDefCtxt(rows.length);
        this.lastQueryReason = '';
        let cache;
        if (!recheck) {
            const bodies = Object.values(this.core.state.userDefs);
            const previous = this.submissionCache;
            if (!previous || previous.signature !== this.signatureGeneration ||
                previous.bodies.length !== bodies.length || bodies.some((def,i) => previous.bodies[i] !== def)) {
                this.submissionCache = {signature:this.signatureGeneration, bodies, rows:new WeakMap()};
            }
            cache = this.submissionCache.rows;
        }
        const ref = parser.parse(typeStr);
        // For the forward implication, keep independent notes usable even if
        // the notebook has subsequently acquired excluded middle. Follow
        // free names through previous definitions, including opaque ones.
        const excluded = new Set(['LEM','@LEM']);
        const depends = ast => [...Core.getFreeVars(ast)].some(name => excluded.has(name));
        if (constructive) for (const def of this.userDefinedConsts) {
            if (def?.[2]?.available && depends(parser.parse(def[2].source))) excluded.add(def[0]);
        }
        const independent = this.firstDeferredRow() < 0;
        const incompatible = recheck && filter && independent && typeFilter(this.core.state, ref);
        if (preferLast && independent) {
            const last = rows.findLastIndex(e => e.value.trim());
            if (last > 0) rows.unshift(...rows.splice(last, 1));
        }
        const candidate = e => {
            if (e.checkedSource !== e.value || e.parentElement.classList.contains("pending")) return false;
            if (e.parentElement.classList.contains("error") || e.parentElement.classList.contains("infering"))
                return false;
            if (constructive && e.verifiedAst && depends(e.verifiedAst)) return false;
            if (recheck && !e.verifiedAst) return false;
            let ast;
            try {
                ast = parser.parse(e.value);
            }
            catch (e) {
                return false;
            }
            if (!ast)
                return false;
            if (constructive && depends(ast)) return false;
            if (incompatible && incompatible(ast)) return false;
            return {ast, budget:Math.max(Core.timeout,this.checkBudgetForRow?.(e.value) ?? 0)};
        };
        let probe;
        const matches = e => {
            const item = candidate(e);
            if (!item) return false;
            if (e.verifiedAst && cache?.get(e.verifiedAst)?.has(typeStr)) return true;
            const cert=e.courseCertificate;
            const checked=!recheck && item.ast.type === ":" && cert && cert.ast === e.verifiedAst && cert.source === e.value &&
                cert.signature === this.signatureGeneration && cert.deps.every(([key,body])=>this.core.state.userDefs[key]===body);
            if (incompatible) {
                probe ??= computedFilter(this.core.state,ref);
                if (probe(item.ast)) return false;
            }
            if (!matchesType(this.core,item.ast,ref,item.budget,this,checked)) return false;
            if (cache && e.verifiedAst) {
                const goals = cache.get(e.verifiedAst) || new Set();
                goals.add(typeStr);
                cache.set(e.verifiedAst,goals);
            }
            return true;
        };
        return {rows, matches, candidate, ref, independent, probe:!!incompatible};
    }
    queryDefPuzzle(name) {
        return this.definitionResult(name).passed;
    }
    // Recheck the definition currently in this notebook, even when the
    // corresponding exercise was already passed in a previous session.
    definitionResult(name,compute=definitionResult) {
        const rows=this.getInhabitatArray();
        this.getHottDefCtxt(rows.length);
        const index=this.userDefinedConsts.findIndex(def=>def?.[0]===name);
        const row=rows[index];
        const fail=reason=>({passed:false,reason});
        if(!row){
            const failed=rows.findLast(input=>input.definitionFailure?.name===name&&input.checkedSource===input.value);
            return fail(failed?.definitionFailure.reason??'请在类型笔记中先定义 '+name+'。');
        }
        // A still focused helper can have a new source but retain its old
        // body until blur. Check the transitive prefix used by this answer.
        const needed=new Set([name]);
        for(let i=index;i>=0&&needed.size;i--){
            const def=this.userDefinedConsts[i];
            if(!def||!needed.delete(def[0]))continue;
            const input=rows[i];
            if(!input||input.checkedSource!==input.value||input.parentElement.classList.contains('pending'))
                return fail(def[0]+' 的定义尚未检查完，请等笔记复核结束。');
            for(const [key] of def[2]?.dependencies??[])needed.add(key);
        }
        if(!Object.hasOwn(this.core.state.userDefs,name))
            return fail(name+' 的定义现在不可用，请检查它引用的前面几行和已开放的工具。');
        if(!row.verifiedAst){
            if(!row.parentElement.classList.contains('infering'))return fail(name+' 的定义行有误。');
            const unresolved=new Set(this.userDefinedConsts.flatMap((def,i)=>
                def&&!rows[i]?.verifiedAst?[def[0]]:[]));
            if(!hasComputedBody(this.core,name,unresolved))return fail(name+' 的定义中还有未确定的参数。');
        }
        return compute(this.core,name);
    }
    checkTacticProof(assist) {
        if (this.inhabitList.querySelector(".wrapper.pending"))
            throw TR("笔记正在复核，请稍后再试。");
        this.getHottDefCtxt(this.rowInputs.length);
        const source = courseSyntax(parser.stringify(assist.elem) + ":" + parser.stringify(assist.theorem));
        const budget = Core.timeout;
        try {
            Core.timeout = Math.max(budget, this.checkBudgetForRow?.(source) ?? 0);
            const result = judgeNotebookRow(this.core, source, {
                reserved: reservedConsts,
                isIncomplete: name => this.isIncompleteDefinition(name)
            });
            if (result.status !== "ok" || result.ast.type !== ":")
                throw TR("当前笔记无法验证策略证明。") + (result.error || TR("还有未补全的项。"));
            return {source, result};
        } finally {
            Core.timeout = budget;
        }
    }
    refreshCompletedTactic() {
        const assist = this.mode?.[0];
        if (assist?.goal?.length !== 0) return;
        const label = document.querySelector("#tactic-state .tactic-completion");
        if (!label) return;
        document.getElementById("tactic-errmsg").textContent = "";
        try {
            this.checkTacticProof(assist);
            label.textContent = TR("无目标，请输入qed结束");
            this.autofillTactics(assist);
        } catch (error) {
            label.textContent = String(error);
            document.getElementById("tactic-autofill").replaceChildren();
        }
    }
    executeTactic(value) {
        try {
            this.getHottDefCtxt(this.getInhabitatArray().length);
            const ast = typeof value === "string" ? parser.parse(value) : value;
            if (!ast)
                throw TR("空表达式");
            if (ast.type === "===")
                throw TR("不是命题类型");
            if (ast.type === ":=")
                throw TR("不是命题类型");
            if (ast.type === ":")
                throw TR("已断言该类型有值");
            const type = this.core.checkType(ast, [], false);
            if (type.type !== "apply" || type.nodes[0].name !== "U")
                throw TR("不是命题类型");
            const assist = new Assist(this.core, value);
            this.mode = [assist];
            this.setTacticExpanded(true);
            document.getElementById("tactic-state").replaceChildren();
            document.getElementById("tactic-errmsg").textContent = "";
            this.autofillTactics(assist);
            document.getElementById("tactic-remove").classList.remove("hide");
            document.getElementById("tactic-clear").classList.remove("hide");
            document.getElementById("copygate").classList.add("hide");
            document.getElementById("tactic-hint").innerText = "";
            const theorem = Core.clone(assist.theorem);
            this.core.checkType(theorem, [], false);
            document.getElementById("tactic-hint").appendChild(this.ast2HTML("", { type: ":", name: "", nodes: [assist.elem, theorem] }, [], assist.goal.map(g => [g.ast.name, g.type, 0]), this.getInhabitatArray().length));
            document.getElementById("tactic-input").classList.remove("hide");
            document.getElementById("tactic-input").focus({preventScroll:true});
            this.updateTacticStateDisplay(assist, document.getElementById("tactic-state"));
            this.revealTacticGoal();
        }
        catch (e) {
            document.getElementById("tactic-hint").innerText = TR("命题格式有误：") + e;
            this.mode = null;
        }
    }
    addTactic(noCheck) {
        const input = document.getElementById("tactic-input");
        const hint = document.getElementById("tactic-hint");
        if (!this.mode) {
            hint.innerText = TR("请在定理列表中点选待证命题");
            this.mode = "tactic-begin";
            document.getElementById("tactic-clear").classList.add("hide");
            document.getElementById("copygate").classList.remove("hide");
        }
        if (this.mode instanceof Array) {
            const statediv = document.getElementById("tactic-state");
            const val = input.value.trim();
            const cmdPosPtr = val.indexOf(" ");
            const cmd = cmdPosPtr === -1 ? val : val.slice(0, cmdPosPtr);
            const param = cmdPosPtr === -1 ? null : val.slice(cmdPosPtr);
            let assist = this.mode[0];
            document.getElementById("tactic-errmsg").innerText = "";
            while (hint.firstChild)
                hint.removeChild(hint.firstChild);
            try {
                if (cmd === "qed") {
                    assist.qed();
                    const {source, result} = this.checkTacticProof(assist);
                    this.updateInhabitList(null,this.folderView.newRowFolder,{focus:false});
                    const index = this.rowInputs.length - 1;
                    const output = this.rowInputs[index];
                    output.value = source;
                    this.userDefinedConsts[index] = null;
                    this.finishNotebookRow(output, result);
                    input.classList.add("hide");
                    document.getElementById("tactic-remove").classList.add("hide");
                    document.getElementById("tactic-clear").classList.add("hide");
                    document.getElementById("copygate").classList.remove("hide");
                    this.mode = null;
                    hint.innerHTML = "";
                    input.value = "";
                    statediv.innerHTML = "";
                    document.getElementById("tactic-autofill").innerHTML = "";
                    document.getElementById("tactic-begin").focus({preventScroll:true});
                    this.onStateChange();
                    return;
                }
                else if ((!this.unlockedTactics || this.unlockedTactics.has(cmd)) && typeof assist[cmd] === "function") {
                    this.getHottDefCtxt(this.rowInputs.length);
                    // A tactic can change several goals or fill a hole before a later check fails.
                    // Clone the graph together so dependent goals still point into the same proof term.
                    const next = Object.assign(Object.create(Assist.prototype), structuredClone(assist));
                    next[cmd](param);
                    this.mode[0] = next;
                    assist = next;
                }
                else {
                    throw TR("未知的证明策略");
                }
                // assist.markTargets();
                hint.innerText = "";
                this.mode.push(input.value);
                input.value = "";
                if (noCheck)
                    return;
                input.focus({preventScroll:true});
                statediv.innerHTML = "";
                for (const m of this.mode) {
                    if (typeof m === "string") {
                        this.addSpan(statediv, m + " . ").className = "blocked";
                    }
                }
                this.updateTacticStateDisplay(assist, statediv);
                this.autofillTactics(assist);
            }
            catch (e) {
                if (typeof e === "object") {
                    e = TR("当前策略因未知表达式错误执行失败");
                }
                showTacticError(e);
            }
            let astShow;
            try {
                astShow = { type: ":", name: "", nodes: [assist.elem, Core.clone(assist.theorem, true)] };
                this.core.checkType(astShow.nodes[1], [], false);
                // this.core.checkType(astShow, [], false);
            }
            catch (e) {
                showTacticError(e);
            }
            assist.markTargets();
            hint.appendChild(this.ast2HTML("", astShow, [], assist.goal.map(g => [g.ast.name, g.type, 0]), this.getInhabitatArray().length));
            document.getElementById("tactic-clear").classList.remove("hide");
            document.getElementById("copygate").classList.add("hide");
            this.revealTacticGoal();
        }
    }
    getInhabitatArray() {
        return Array.from(this.rowInputs);
    }
    disposePresentation() {
        this.tacticHighlight.dispose();
        this.expandedHighlight.dispose();
        this.folderView.dispose();
        this.rowPreviews.dispose();
        this.ruleShelf.dispose();
        clearTimeout(this.mouseoutTimeout);
    }
    unlockBuiltinTypes() {
        for(const rule of allrules)this.unlockedTypes.add(rule.id);
    }
    unlock(str, update) {
        this.unlockedTypes.add(str);
        if (update && !this.skipRendering) {
            this.updateTypeList(this.unlockedTypes);
            this.getInhabitatArray()[0]?.onblur({ updateDefs: true });
        }
    }
    updateAfterUnlock() {
        if (this.skipRendering)
            return;
        this.updateTypeList(this.unlockedTypes);
        this.getInhabitatArray()[0]?.onblur({ updateDefs: true });
    }
    disableAxiom(...arr) {
        for (const a of arr) {
            this.unlockedTypes.add("// " + a);
            this.unlockedTypes.add("// @" + a);
        }
        this.updateAfterUnlock();
    }
    enableAxiom(...arr) {
        for (const a of arr) {
            this.unlockedTypes.delete("// " + a);
            this.unlockedTypes.delete("// @" + a);
        }
        this.updateAfterUnlock();
    }
}

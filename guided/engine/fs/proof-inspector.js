import { proofCell, proofColumns } from "./proof-cells.js";
import {previewSystem,packaged,requireExpandable} from './proof-scope.js';
export {previewSystem};

export function expandInvocation(system, rows, index) {
    const {from} = rows[index];
    requireExpandable(system,from.deductionIdx);
    const inputs = from.conditionIdxs.map(i => ({value: structuredClone(rows[i].value), from: null}));
    const copy = previewSystem(system, inputs);
    // A previously earned macro can use helper rules internally.
    copy.fastmetarules = 'cvuqe><:#zZQRR';
    const rule = copy.generateDeduction(from.deductionIdx);
    if (!rule?.steps?.length) throw new Error('这一步直接应用公理或基本规则。');
    copy.deduct({...from, conditionIdxs: inputs.map((_,i)=>i),
        replaceValues: structuredClone(from.replaceValues)}, 'inline');
    return copy.propositions;
}

function node(tag, value, className) {
    const el=document.createElement(tag);
    if(value!==undefined)el.textContent=value;
    if(className)el.className=className;
    return el;
}
function button(label, action) {
    const b=node('button',label);b.type='button';b.onclick=action;return b;
}
function references(rows) {
    const uses=rows.map(()=>[]);
    rows.forEach((p,i)=>{for(const n of new Set(p.from?.conditionIdxs))uses[n]?.push(i)});
    return uses;
}
function usedSteps(rows) {
    const needed=new Set(),pending=[rows.length-1];
    while(pending.length){
        const i=pending.pop();
        if(needed.has(i))continue;
        needed.add(i);
        pending.push(...(rows[i].from?.conditionIdxs||[]));
    }
    return needed;
}

export class ProofInspector {
    constructor(gui) {
        this.gui=gui;
        this.list=gui.propositionList;
        this.panel=node('section',undefined,'proof-inspector');
        this.panel.setAttribute('aria-label','证明步骤详情');
        this.panel.hidden=true;
        this.list.parentElement.after(this.panel);
        this.stack=[];
        this.marked=[];
        const inspect=e=>{
            const cell=e.target.closest('.idx[data-proof-row]');
            if(!cell||!this.list.contains(cell))return;
            if(e.type==='keydown'){
                if(!['Enter',' '].includes(e.key))return;
                e.preventDefault();e.stopPropagation();
            }
            const cmd=gui.cmd;
            if(gui.optionalEnabled&&cmd.cmdBuffer[0]==='name'&&cmd.cmdBuffer.length===1)return cmd.submit('p'+cell.dataset.proofRow);
            this.open(Number(cell.dataset.proofRow));
        };
        this.list.addEventListener('click',inspect);
        this.list.addEventListener('keydown',inspect);
        for(const event of ['pointerover','focusin']){
            this.list.addEventListener(event,e=>{
                const cell=e.target.closest('[data-proof-row]');
                if(cell)this.highlight(Number(cell.dataset.proofRow));
            });
        }
        for(const event of ['pointerleave','focusout'])this.list.addEventListener(event,()=>this.highlight(null));
        this.panel.addEventListener('keydown',e=>{
            if(e.key==='Escape'){
                e.preventDefault();e.stopPropagation();this.back();
            }
        });
    }
    refresh(retained=0) {
        this.close(false);
        const rows=this.gui.displayProps();
        const previous=this.uses;
        this.uses=references(rows);
        for(let i=0;i<rows.length;i++){
            // Retained cells only need an update when the row gains its
            // first reference or loses its last one.
            if(i<retained && previous?.[i] && Boolean(previous[i].length)===Boolean(this.uses[i].length))continue;
            for(let j=0;j<proofColumns;j++){
                const cell=proofCell(this.list,i,j);
                if(!cell)continue;
                if(cell.dataset.proofRow!==String(i))cell.dataset.proofRow=String(i);
                cell.classList.toggle('p-unused',j!==0&&!this.uses[i].length);
            }
            const index=proofCell(this.list,i);
            index.tabIndex=0;
            index.setAttribute('role','button');
            this.setName(i,rows[i].proofName);
            index.title='查看前提、后续引用与本次推理';
        }
    }
    setName(i,name){
        if(!this.gui.optionalEnabled)name=undefined;
        const index=proofCell(this.list,i);
        const alias=index.firstElementChild;
        if(name){
            if(alias)alias.textContent=name;
            else index.append(node('span',name,'proof-name'));
        }else alias?.remove();
        index.setAttribute('aria-label','查看 p'+i+(name?' '+name:'')+' 的证明步骤');
    }
    highlight(index) {
        if(this.hover===index)return;
        this.hover=index;
        for(const cell of this.marked)delete cell.dataset.proofLink;
        this.marked=[];
        if(index===null)return;
        const mark=(i,kind)=>{
            for(let j=0;j<3;j++){
                const cell=proofCell(this.list,i,j);
                if(cell){cell.dataset.proofLink=kind;this.marked.push(cell)}
            }
        };
        for(const n of this.gui.displayProps()[index]?.from?.conditionIdxs||[])mark(n,'premise');
        for(const n of this.uses[index]||[])mark(n,'use');
        mark(index,'current');
    }
    open(index) {
        const rows=this.gui.displayProps();
        if(!rows[index])return;
        this.rootIndex=index;
        this.scroller=this.list.closest('.lane-scroll');
        this.scrollTop=this.scroller?.scrollTop;
        this.stack=[{rows,index,uses:this.uses,prefix:'p'}];
        this.list.parentElement.hidden=true;
        this.panel.hidden=false;
        this.render();
    }
    close(restoreFocus) {
        this.highlight(null);
        if(this.panel.hidden)return;
        this.panel.hidden=true;
        this.list.parentElement.hidden=false;
        this.panel.replaceChildren();this.stack=[];
        if(restoreFocus){
            if(this.scroller)this.scroller.scrollTop=this.scrollTop;
            proofCell(this.list,this.rootIndex)?.focus({preventScroll:true});
        }
    }
    back() {
        if(this.stack.length===1)return this.close(true);
        this.stack.pop();this.render();
    }
    render() {
        const state=this.stack.at(-1),{rows,index,uses,prefix}=state;
        const prop=rows[index],from=prop.from;
        const fmt=ast=>this.gui.cmd.astparser.stringifyTight(ast);
        const label=i=>prefix+i+(this.gui.optionalEnabled&&rows[i]?.proofName?' '+rows[i].proofName:'');
        const formula=ast=>node('code',fmt(ast));
        const bar=node('div',undefined,'inspection-nav');
        bar.append(button('返回证明表',()=>this.close(true)));
        if(this.stack.length>1)bar.append(button('返回上一步',()=>this.back()));
        const heading=node('h3',label(index)+'　'+(from?.deductionIdx||'假设'));
        heading.tabIndex=-1;
        this.panel.replaceChildren(bar,heading,formula(prop.value));
        const goto=i=>{this.stack.push({rows,uses,prefix,index:i});this.render()};
        const addLinks=(text,ids)=>{
            const group=node('div',undefined,'inspection-links');group.append(node('strong',text));
            if(!ids.length)group.append(node('span','无'));
            for(const i of ids)group.append(button(label(i),()=>goto(i)));
            this.panel.append(group);
        };
        addLinks('使用的前提',from?.conditionIdxs||[]);
        addLinks('引用这一步',uses[index]);
        if(from){
            let rule=this.gui.formalSystem.deductions[from.deductionIdx];
            if(!rule){
                try{
                    const scratch=previewSystem(this.gui.formalSystem,[]);
                    scratch.fastmetarules='cvuqe><:#zZQRR';
                    rule=scratch.generateDeduction(from.deductionIdx);
                }catch{}
            }
            if(rule){
                const inst=node('div',undefined,'inspection-rule');
                inst.append(node('strong','应用的规则'),formula(rule.value));
                from.replaceValues.forEach((arg,i)=>inst.append(node('code',rule.replaceNames[i]+' ← '+fmt(arg))));
                this.panel.append(inst);
            }
            if(rule?.steps?.length&&!packaged(this.gui.formalSystem,from.deductionIdx)){
                const drawSteps=(focus)=>{
                    try{
                        const inner=state.expansion??=expandInvocation(this.gui.formalSystem,rows,index);
                        const needed=usedSteps(inner);
                        const used=references(inner).map(indices=>indices.filter(i=>needed.has(i)));
                        const steps=node('ol',undefined,'inspection-steps');steps.start=0;
                        inner.forEach((p,i)=>{
                            if(!needed.has(i))return;
                            const item=node('li');
                            item.value=i;
                            item.append(button(p.from?.deductionIdx||'前提 '+label(from.conditionIdxs[i]),()=>{
                                this.stack.push({rows:inner,index:i,uses:used,prefix:'子步骤 '});this.render();
                            }),formula(p.value));
                            steps.append(item);
                        });
                        this.panel.append(steps);
                        if(focus)steps.querySelector('button')?.focus();
                    }catch(err){this.panel.append(node('p',String(err)))}
                };
                if(state.expansion)drawSteps(false);
                else{
                    const open=button('展开本次宏调用',()=>{open.remove();drawSteps(true)});
                    this.panel.append(open);
                }
            }
        }
        heading.focus();
    }
}

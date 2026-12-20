import {editAnnotation,createContextMenu,openContextMenu} from '../library/annotations.js';

function make(tag,text){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    return el;
}
function action(label,run){
    const button=make('button',label);
    button.type='button';button.onclick=run;return button;
}
function displayComment(row,text){
    let note=row.querySelector(':scope > .theorem-comment');
    if(!text){note?.remove();return}
    if(!note){
        note=make('span');
        note.className='theorem-comment';
        row.prepend(note);
    }
    note.textContent=text;
}
export class TypeFolders{
    folders=new Map();
    active='';
    destination='';
    ranks=new WeakMap();
    // The editor survives preview replacement, rechecks and changes in visual order.
    comments=new WeakMap();
    selection=new Set();
    anchor=null;
    cutRows=[];
    scrollByFolder=new Map();
    constructor(gui){
        this.gui=gui;
        const bar=document.getElementById('type-search')?.parentElement;
        if(!bar)return;
        this.dialog=make('dialog');this.dialog.className='type-folders';
        this.dialog.setAttribute('aria-label','类型证明目录');
        this.dialog.onclose=()=>{this.dragged=null};
        this.openButton=action('整理证明',()=>{
            const lane=this.gui.inhabitList.closest('.lane-scroll');
            const rect=lane.getBoundingClientRect();
            const row=document.elementFromPoint(rect.left+rect.width/2,rect.top+12)?.closest('#inhabit-list>.wrapper');
            const input=row?.querySelector('.type-source');
            this.dialog.showModal();
            this.visit(input?(input.dataset.folder||''):(this.gui.folderView?.newRowFolder??''));
            if(input)this.rowButtons.get(input)?.scrollIntoView({block:'nearest'});
        });
        this.openButton.onmouseenter=this.openButton.onfocus=()=>this.updateDestination();
        bar.append(this.openButton);bar.after(this.dialog);
    }
    snapshot(){
        const files=this.gui.getInhabitatArray();
        const viewFolder=this.gui.folderView?this.gui.folderView.folder:'';
        const annotated=files.some(el=>this.comments.has(el));
        if(!this.folders.size&&!files.some(el=>this.ranks.has(el))&&!annotated&&viewFolder==='')return;
        const result={folders:[...this.folders.values()],rows:files.map(input=>input.dataset.folder||null)};
        if(annotated)result.comments=files.map(el=>this.comments.get(el)??null);
        if(this.destination)result.destination=this.destination;
        if(viewFolder!=='')result.viewFolder=viewFolder;
        const expanded=[...(this.gui.folderView?.expanded??[])].filter(id=>this.folders.has(id));
        if(expanded.length)result.expanded=expanded;
        if(files.some(el=>this.ranks.has(el)))result.ranks=files.map(el=>this.ranks.get(el)??null);
        return result;
    }
    restore(data){
        this.folders.clear();this.active='';this.destination='';this.selection.clear();this.anchor=null;
        this.ranks=new WeakMap();
        const inputs=this.gui.getInhabitatArray();
        const notes=Array.isArray(data?.comments)&&data.comments.length===data.rows?.length&&data.comments.length===inputs.length
            ?data.comments:null;
        inputs.forEach((input,i)=>{
            const text=typeof notes?.[i]==='string'?notes[i].trim():'';
            if(text||this.comments.has(input))this.setComment(input,text);
        });
        this.cutRows=[];this.dragged=null;
        this.scrollByFolder.clear();
        this.renderedFolder=undefined;
        if(!Array.isArray(data?.folders)||!Array.isArray(data.rows)){
            for(const el of inputs)delete el.dataset.folder;
            this.gui.folderView?.open('',{restore:true});
            this.updateDestination();
            return;
        }
        let count;
        do{
            count=this.folders.size;
            for(const f of data.folders){
                if(typeof f?.id!=='string'||!f.id||typeof f.name!=='string'||!f.name.trim()||this.folders.has(f.id))continue;
                if(f.parent!==''&&!this.folders.has(f.parent))continue;
                this.folders.set(f.id,{id:f.id,name:f.name,parent:f.parent});
            }
        }while(count!==this.folders.size);
        if(this.folders.has(data.destination))this.destination=data.destination;
        inputs.forEach((input,i)=>{
            if(this.folders.has(data.rows[i]))input.dataset.folder=data.rows[i];
            else delete input.dataset.folder;
            if(Number.isSafeInteger(data.ranks?.[i]))this.ranks.set(input,data.ranks[i]);
        });
        const viewFolder=data.viewFolder===null||this.folders.has(data.viewFolder)?data.viewFolder:'';
        this.gui.folderView?.open(viewFolder,{restore:true,expanded:data.expanded});
        this.updateDestination();
    }
    matches(input,needle){
        return input.value.toLowerCase().includes(needle)||!!this.comments.get(input)?.toLowerCase().includes(needle);
    }
    setComment(input,text){
        if(text)this.comments.set(input,text);
        else this.comments.delete(input);
        displayComment(input.parentElement,text);
    }
    annotate(input){
        if(!this.gui.inhabitList.contains(input)||!input.value.trim())return;
        const current=this.comments.get(input)??'';
        const text=editAnnotation(current);
        if(text===null||text===current)return;
        this.setComment(input,text);
        if(this.dialog.open){
            displayComment(this.rowButtons.get(input),text);
            this.dialog.querySelector('input[type=search]').oninput();
        }
        this.gui.refreshNotebookSearch();
        this.gui.onStateChange();
    }
    removeRows(selected){
        const all=this.gui.getInhabitatArray();
        const first=all.findIndex(el=>selected.has(el));
        if(first<0||!window.confirm('删除这 '+selected.size+' 行证明？后面用过这些定义的行将重新检查。'))return;
        for(const el of all.reverse())if(selected.has(el)){el.value='';el.onblur({batch:true})}
        // A removed suffix can have renamed variables in a surviving definition.
        const remaining=this.gui.getInhabitatArray();
        const next=remaining[first]??remaining[this.gui.firstDeferredRow()];
        if(next)this.gui.invalidateAfter?.(next);
        this.selection.clear();this.anchor=null;this.changed();
        if(this.dialog.open)this.render();
    }
    rowMenu(event,input,host){
        if(event.defaultPrevented||!input?.value.trim()||this.dragged)return;
        const selection=document.getSelection();
        if(selection?.rangeCount&&!selection.isCollapsed&&selection.getRangeAt(0).intersectsNode(event.target))return;
        event.preventDefault();
        const menu=createContextMenu(host,'类型证明行操作',['注释','删除']);
        const [edit,remove]=menu.querySelectorAll('button');
        edit.onclick=()=>{menu.hidePopover();this.annotate(input)};
        remove.onclick=()=>{menu.hidePopover();this.removeRows(new Set([input]))};
        menu.ontoggle=e=>{if(e.newState==='closed')menu.remove()};
        openContextMenu(menu,event.clientX,event.clientY);
    }
    path(id){
        const result=[];
        for(let f=this.folders.get(id);f;f=this.folders.get(f.parent))result.unshift(f);
        return result;
    }
    sortFiles(files){
        return files.sort((a,b)=>(this.ranks.get(a)??Infinity)-(this.ranks.get(b)??Infinity));
    }
    files(id,rows=this.gui.getInhabitatArray()){
        return this.sortFiles(rows.filter(el=>el.value.trim()&&(el.dataset.folder||'')===id));
    }
    // Both views file rows by membership and display rank. Never reorder the proof inputs.
    moveItems({folderId,inputs},targetId,beforeInput=null){
        if(targetId!==''&&!this.folders.has(targetId))return '目标目录不存在。';
        if(folderId){
            const folder=this.folders.get(folderId);
            if(!folder||this.path(targetId).includes(folder))return '不能移入当前目录或它的子目录。';
            if([...this.folders.values()].some(f=>f!==folder&&f.parent===targetId&&f.name===folder.name))return '目标目录已有同名文件夹。';
            folder.parent=targetId;
        }else{
            const chosen=new Set(inputs);
            if(!chosen.size)return '请先选择证明行。';
            const rows=this.gui.getInhabitatArray(),current=new Set(rows);
            for(const el of chosen)if(!current.has(el)||!el.value.trim())return '只能移动当前笔记中非空的证明行。';
            const target=this.files(targetId,rows).filter(el=>!chosen.has(el));
            const position=beforeInput===null?target.length:target.indexOf(beforeInput);
            if(position<0)return '请在目标目录中选择另一行作为插入位置。';
            target.splice(position,0,...chosen);
            target.forEach((el,i)=>{el.dataset.folder=targetId;this.ranks.set(el,i)});
            this.cutRows=this.cutRows.filter(el=>!chosen.has(el));
        }
        this.changed();
    }
    selectedRows(){
        return [...this.rowButtons.keys()].filter(el=>this.selection.has(el));
    }
    move(id,before=null,items={inputs:this.selectedRows()}){
        const error=this.moveItems(items,id,before);
        if(error){this.dialog.querySelector('output').textContent=error;return}
        this.selection.clear();this.anchor=null;this.render();
        this.dialog.querySelector('.type-folder-files').focus({preventScroll:true});
    }
    changed(){
        this.updateDestination();
        this.gui.folderView?.refresh();
        this.gui.onStateChange();
    }
    visit(id){
        this.active=id;this.selection.clear();this.anchor=null;this.render();
        if(this.dialog.open)this.dialog.querySelector('.type-folder-files').focus({preventScroll:true});
    }
    updateDestination(){
        if(!this.openButton)return;
        const target=this.gui.folderView?.newRowFolder??this.destination;
        this.openButton.title='新证明将存到 '+(this.path(target).map(f=>f.name).join(' / ')||'根目录');
    }
    dropTarget(btn,id,before=null){
        const allowed=()=>this.dragged&&(!before||this.dragged.inputs&&!this.selection.has(before));
        const mark=before?'type-drop-before':'type-drop-into';
        btn.ondragover=e=>{
            if(!allowed())return;
            e.preventDefault();e.dataTransfer.dropEffect='move';btn.classList.add(mark);
        };
        btn.ondragleave=()=>btn.classList.remove(mark);
        btn.ondrop=e=>{
            if(!allowed())return;
            e.preventDefault();btn.classList.remove(mark);
            this.move(id,before,this.dragged);this.dragged=null;
        };
        return btn;
    }
    entry(label,id){
        return this.dropTarget(action(label,()=>this.visit(id)),id);
    }
    folderRow(folder,expanded,redraw){
        const {id,name}=folder;
        const row=this.dropTarget(make('div'),id);
        row.className='type-folder-row';row.dataset.folder=id;
        const open=expanded.has(id);
        const toggle=action(open?'▾':'▸',()=>{
            if(open)expanded.delete(id);
            else expanded.add(id);
            const view=this.gui.folderView;
            if(open&&this.path(view?.newRowFolder).includes(folder))view.open(folder.parent);
            else this.changed();
            redraw(id);
        });
        toggle.setAttribute('aria-expanded',String(open));
        toggle.setAttribute('aria-label',open?'折叠':'展开');
        toggle.setAttribute('aria-description',name);
        toggle.title=(open?'折叠 ':'展开 ')+name;
        const enter=action(name,()=>this.visit(id));
        enter.title='进入 '+name;
        enter.draggable=true;
        enter.ondragstart=e=>{
            this.dragged={folderId:id};
            e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',name);
        };
        enter.ondragend=()=>{this.dragged=null};
        row.append(toggle,enter);
        return row;
    }
    reveal(input){
        this.dialog.close();
        this.gui.folderView?.reveal(input);
        const row=input.parentElement;
        row.scrollIntoView({block:'center'});
        row.querySelector('.type-expand')?.focus({preventScroll:true});
    }
    render(){
        const d=this.dialog;
        const previous=d.querySelector('.type-folder-files');
        if(previous&&this.renderedFolder!==undefined)this.scrollByFolder.set(this.renderedFolder,previous.scrollTop);
        this.renderedFolder=this.active;
        d.replaceChildren();
        const here=this.active,view=this.gui.folderView;
        const expanded=view?.expanded??new Set();
        const header=make('header'),title=make('h3','类型证明目录');
        const nav=make('nav');
        nav.append(this.entry('根目录',''));
        for(const f of this.path(this.active))nav.append(document.createTextNode(' / '),this.entry(f.name,f.id));
        nav.lastElementChild.setAttribute('aria-current','page');
        header.append(title,nav,action('关闭',()=>d.close()));
        const controls=make('div');controls.className='type-folder-controls';
        const input=make('input');input.type='text';input.placeholder='文件夹名称';input.setAttribute('aria-label',input.placeholder);
        const message=make('output');message.ariaLive='polite';
        const saveName=(rename=false)=>{
            const name=input.value.trim();
            if(!name){input.focus();return}
            const parent=rename?this.folders.get(this.active)?.parent:this.active;
            if([...this.folders.values()].some(f=>f.parent===parent&&f.name===name&&(!rename||f.id!==this.active))){
                message.textContent='这里已经有同名文件夹。';return;
            }
            if(rename)this.folders.get(this.active).name=name;
            else{
                let n=this.folders.size+1;
                while(this.folders.has('f'+n))n++;
                const id='f'+n;
                this.folders.set(id,{id,name,parent});
            }
            this.changed();this.render();
        };
        controls.append(input,action('新建文件夹',()=>saveName()));
        if(this.active)controls.append(action('当前目录改名',()=>saveName(true)));
        const setDefault=action('新证明默认存到这里',()=>{
            this.destination=here;
            if(view)view.open(here);
            else this.changed();
            this.render();
        });
        controls.append(setDefault);
        if(here)controls.append(action('解散文件夹',()=>{
            const folder=this.folders.get(here);
            const children=[...this.folders.values()].filter(f=>f.parent===here);
            const existing=new Set([...this.folders.values()].filter(f=>f.parent===folder.parent&&f.id!==here).map(f=>f.name));
            if(children.some(f=>existing.has(f.name))){
                message.textContent='上一级已有同名子目录。请先给子目录改名。';return;
            }
            if(!window.confirm('移除「'+folder.name+'」？里面的证明和子目录会移到上一级。'))return;
            const parentFiles=this.files(folder.parent);
            const contents=this.files(here);
            for(const el of this.gui.getInhabitatArray()){
                if(el.dataset.folder===here)el.dataset.folder=folder.parent;
            }
            [...parentFiles,...contents].forEach((el,index)=>this.ranks.set(el,index));
            for(const child of children)child.parent=folder.parent;
            if(this.destination===here)this.destination=folder.parent;
            this.folders.delete(here);expanded.delete(here);
            if(view?.folder===here)view.open(folder.parent,{restore:true,expanded:[...expanded]});
            this.changed();this.visit(folder.parent);
        }));
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveName()}};
        const destination=make('select');destination.setAttribute('aria-label','目标文件夹');
        destination.add(new Option('未归档',''));
        for(const id of this.folders.keys())destination.add(new Option(this.path(id).map(f=>f.name).join(' / '),id));
        const move=action('移动所选',()=>this.move(destination.value));
        const operations=make('div');operations.className='type-folder-controls';
        operations.append(destination,move);
        if(here){
            destination.value=this.folders.get(here).parent;
            operations.append(action('移动当前文件夹',()=>this.move(destination.value,null,{folderId:here})));
        }
        const groups=new Map([['',{folders:[],files:[]}]]);
        for(const id of this.folders.keys())groups.set(id,{folders:[],files:[]});
        for(const f of this.folders.values())groups.get(f.parent).folders.push(f);
        const index=new Map();
        this.gui.getInhabitatArray().forEach((el,i)=>{
            index.set(el,i);
            if(el.value.trim())groups.get(el.dataset.folder||'')?.files.push(el);
        });
        for(const group of groups.values()){
            group.folders.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
            this.sortFiles(group.files);
        }
        this.cutRows=this.cutRows.filter(el=>index.has(el)&&el.value.trim());
        const list=make('div');list.className='type-folder-files';list.tabIndex=0;
        list.setAttribute('role','listbox');list.setAttribute('aria-label','证明行');list.setAttribute('aria-multiselectable','true');
        const search=make('input');
        search.type='search';
        search.placeholder='筛选当前目录的证明';
        search.setAttribute('aria-label',search.placeholder);
        let matches=[];
        const buttons=this.rowButtons=new Map();
        const selectAll=action('全选',()=>{
            this.selection=new Set(matches);this.anchor=null;refresh();list.focus({preventScroll:true});
        });
        const cut=action('剪切',()=>{
            this.cutRows=this.selectedRows();refresh();
            message.textContent='已剪切 '+this.cutRows.length+' 行，可进入目标目录后粘贴。';
        });
        const paste=action('粘贴',()=>this.move(here,null,{inputs:this.cutRows}));
        paste.title='粘贴到当前目录';
        const annotate=action('注释',()=>this.annotate(this.selection.values().next().value));
        annotate.title='选择一行证明，添加或修改注释';
        const remove=action('删除所选证明行',()=>this.removeRows(this.selection));
        operations.prepend(selectAll,cut,paste);
        operations.append(annotate,remove);
        const refresh=()=>{
            const clipped=new Set(this.cutRows);
            for(const [el,button] of buttons){
                button.setAttribute('aria-selected',String(this.selection.has(el)));
                button.classList.toggle('is-cut',clipped.has(el));
            }
            selectAll.disabled=!matches.length;
            paste.disabled=!this.cutRows.length;
            annotate.disabled=this.selection.size!==1;
            move.disabled=remove.disabled=cut.disabled=!this.selection.size;
            message.textContent='显示 '+matches.length+' / '+buttons.size+' 行，已选 '+this.selection.size+' 行';
        };
        const fileRow=el=>{
            const check=make('span');
            check.className='type-select-box';
            check.setAttribute('aria-hidden','true');
            const line=action((index.get(el)+1)+'　'+el.value, e=>{
                if(e.shiftKey&&this.anchor!==null){
                    if(!e.ctrlKey&&!e.metaKey)this.selection.clear();
                    const position=matches.indexOf(el),start=matches.indexOf(this.anchor);
                    for(const item of matches.slice(Math.min(position,start),Math.max(position,start)+1))this.selection.add(item);
                }else{
                    const toggle=e.ctrlKey||e.metaKey||e.target===check;
                    if(!toggle)this.selection.clear();
                    if(toggle&&this.selection.has(el))this.selection.delete(el);
                    else this.selection.add(el);
                    this.anchor=el;
                }
                refresh();
            });
            line.prepend(check);
            if(this.comments.has(el))displayComment(line,this.comments.get(el));
            line.oncontextmenu=e=>this.rowMenu(e,el,d);
            line.setAttribute('role','option');line.title=el.value;
            line.ondblclick=e=>{if(e.target!==check)this.reveal(el)};
            line.draggable=true;
            line.ondragstart=e=>{
                if(!this.selection.has(el)){this.selection.clear();this.selection.add(el);this.anchor=el;refresh()}
                this.dragged={inputs:this.selectedRows()};
                e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',el.value);
            };
            line.ondragend=()=>{this.dragged=null};
            buttons.set(el,line);
            return this.dropTarget(line,el.dataset.folder||'',el);
        };
        search.oninput=()=>{
            const query=search.value.trim().toLowerCase();
            matches=[];
            for(const [el,button] of buttons){
                button.hidden=!!query&&!this.matches(el,query);
                if(!button.hidden)matches.push(el);
            }
            const visible=new Set(matches);
            for(const el of this.selection)if(!visible.has(el))this.selection.delete(el);
            if(!visible.has(this.anchor))this.anchor=null;
            refresh();
        };
        const redraw=focusId=>{
            this.updateDestination();
            setDefault.hidden=here===(view?.newRowFolder??this.destination);
            const scroll=list.scrollTop;
            buttons.clear();
            const fragment=document.createDocumentFragment();
            let focus;
            const visit=(id,depth)=>{
                const group=groups.get(id);
                const append=row=>{
                    row.style.setProperty('--depth',Math.min(8,depth));
                    fragment.append(row);
                };
                for(const f of group.folders){
                    const row=this.folderRow(f,expanded,redraw);
                    append(row);
                    if(f.id===focusId)focus=row.firstElementChild;
                    if(expanded.has(f.id))visit(f.id,depth+1);
                }
                for(const el of group.files)append(fileRow(el));
            };
            visit(here,0);
            list.replaceChildren(fragment);search.oninput();
            list.scrollTop=scroll;focus?.focus({preventScroll:true});
        };
        list.onkeydown=e=>{
            if(e.key==='Delete'&&this.selection.size){e.preventDefault();remove.click()}
            if(e.key==='Enter'&&e.target===list&&this.selection.size===1){
                e.preventDefault();this.reveal([...this.selection][0]);
            }
        };
        d.onkeydown=e=>{
            if(d.querySelector(':popover-open'))return;
            if(e.key==='Escape'&&!e.target.closest('input,select')&&(this.cutRows.length||this.selection.size)){
                e.preventDefault();
                this.cutRows=[];this.selection.clear();this.anchor=null;refresh();
                return;
            }
            if(!(e.ctrlKey||e.metaKey)||e.target.closest('input, select, textarea'))return;
            const button={a:selectAll,x:cut,v:paste}[e.key.toLowerCase()];
            if(button){e.preventDefault();button.click()}
        };
        redraw();
        const help=make('small','点箭头展开，点文件夹名进入。勾选多行可一起移动，按 Shift 连选。双击证明行可查看原文。行号对应验算顺序。');
        const toolbar=make('div');toolbar.className='type-folder-toolbar';
        toolbar.append(controls,operations);
        const filter=make('div');filter.className='type-folder-filter';filter.append(search,message);
        d.append(header,toolbar,filter,list,help);
        nav.scrollLeft=nav.scrollWidth;
        list.scrollTop=this.scrollByFolder.get(here)??0;
    }
}

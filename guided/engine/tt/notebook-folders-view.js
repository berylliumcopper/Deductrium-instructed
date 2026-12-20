// Keep the wrappers contiguous and in proof order. Only the flex layout and
// notebook search use the depth-first order (including collapsed branches).
export class NotebookFoldersView {
    folder='';
    expanded=new Set();
    buttons=new Map();
    abort=new AbortController();

    constructor(gui){
        this.gui=gui;
        this.list=gui.inhabitList;
        this.lane=this.list.closest('.lane-scroll');
        this.heading=document.getElementById('type-notes-heading');
        this.empty=document.getElementById('type-folder-empty');
        this.empty.textContent='笔记里还没有证明行。';
        this.root=document.createElement('button');
        this.root.type='button';this.root.className='type-folder-root';
        this.root.textContent='根目录';this.root.hidden=true;
        this.root.title='新行放在根目录。拖到标题可移回根目录。';
        this.heading.append(this.root);
        this.message=document.createElement('output');
        this.message.className='type-folder-message';
        this.heading.after(this.message);
        const options={signal:this.abort.signal};
        this.root.addEventListener('click',()=>this.open(''),options);
        this.list.addEventListener('click',event=>{
            const button=event.target.closest('.type-folder-node');
            if(button)this.toggle(button);
        },options);
        this.bindDrag(options);
        this.lane.addEventListener('contextmenu',event=>{
            if(this.dragged||event.target.closest('textarea,input,a,button:not(.inhabitat-modify),[contenteditable]'))return;
            const row=event.target.closest('#inhabit-list>.wrapper');
            if(row)gui.folders.rowMenu(event,row.querySelector('.type-source'),this.lane);
        },options);
        this.observer=new MutationObserver(records=>{
            let changed=false;
            for(const {addedNodes,removedNodes} of records){
                for(const row of addedNodes){
                    if(!row.classList?.contains('wrapper')||row.parentElement!==this.list)continue;
                    changed=true;
                    // Tactic results and examples are inserted without focusing an editor.
                    this.expandPath(row.querySelector('.type-source')?.dataset.folder);
                }
                for(const row of removedNodes)if(row.classList?.contains('wrapper'))changed=true;
            }
            if(changed)this.refresh();
        });
        this.observer.observe(this.list,{childList:true});
    }
    get newRowFolder(){return this.folder??this.gui.folders.destination;}
    expandPath(id){
        const size=this.expanded.size;
        for(const folder of this.gui.folders.path(id))this.expanded.add(folder.id);
        return this.expanded.size!==size;
    }
    open(id,{restore=false,expanded}={}){
        const {folders}=this.gui.folders;
        this.folder=id===null||folders.has(id)?id:'';
        // Old "all proofs" saves had no separate expansion state.
        if(restore||Array.isArray(expanded)||id===null){
            this.expanded.clear();
            const ids=Array.isArray(expanded)?expanded:id===null?folders.keys():[];
            for(const key of ids)if(folders.has(key))this.expanded.add(key);
        }
        this.refresh();
        if(!restore){
            (this.buttons.get(this.folder)??this.heading).scrollIntoView({block:'nearest'});
            this.gui.onStateChange();
        }
    }
    reveal(input){
        const changed=this.expandPath(input.dataset.folder);
        // A newly inserted row also needs its final order before focus scrolls.
        if(changed||input.parentElement.hidden||!input.parentElement.style.order)this.refresh(false);
        if(changed)this.gui.onStateChange();
    }
    toggle(button){
        const id=button.dataset.folderId,manager=this.gui.folders;
        const top=button.getBoundingClientRect().top;
        if(this.expanded.delete(id)){
            // Leave the legacy "all proofs" mode when the user closes a branch.
            this.folder=this.newRowFolder;
            if(manager.path(this.folder).some(f=>f.id===id))this.folder=manager.folders.get(id).parent;
        }else{
            this.expanded.add(id);
            this.folder=id;
        }
        this.refresh();
        this.lane.scrollTop+=button.getBoundingClientRect().top-top;
        this.gui.onStateChange();
    }
    refresh(updateSearch=true){
        // This pass already covers every row, including any pending restore batch.
        this.observer.takeRecords();
        this.message.textContent='';
        const manager=this.gui.folders,{folders}=manager;
        if(this.folder&&!folders.has(this.folder))this.folder='';
        for(const id of this.expanded)if(!folders.has(id))this.expanded.delete(id);
        for(const [id,button] of this.buttons)if(!folders.has(id)){
            button.remove();this.buttons.delete(id);
        }
        // Opening, restoring or moving the active folder may expose a new path.
        this.expandPath(this.folder);
        this.root.hidden=!folders.size;
        this.root.toggleAttribute('data-current',!this.newRowFolder);
        this.list.toggleAttribute('data-file-order',true);
        const groups=new Map([['',{children:[],rows:[]}]]);
        for(const id of folders.keys())groups.set(id,{children:[],rows:[]});
        for(const f of folders.values())groups.get(f.parent).children.push(f);
        const rows=this.gui.getInhabitatArray();
        for(const [index,input] of rows.entries()){
            (groups.get(input.dataset.folder)??groups.get('')).rows.push(input);
            const handle=input.parentElement.querySelector('.inhabitat-modify');
            if(handle.dataset.rowNumber!==String(index+1))handle.dataset.rowNumber=index+1;
            if(!handle.draggable){
                handle.draggable=true;
                handle.title='单击在此行之前插入，拖动行号可移动证明行';
            }
        }
        let order=0;
        const place=(element,depth,shown)=>{
            element.hidden=!shown;
            element.style.order=String(++order);
            element.style.setProperty('--type-depth',Math.min(6,depth));
        };
        const firstRow=this.list.querySelector('.wrapper,#add-btn');
        const visit=(id,depth,shown)=>{
            const group=groups.get(id);
            let count=group.rows.length;
            group.children.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
            for(const folder of group.children){
                const expanded=this.expanded.has(folder.id);
                let button=this.buttons.get(folder.id);
                if(!button){
                    button=document.createElement('button');
                    button.type='button';button.className='type-folder-node';
                    button.draggable=true;button.dataset.folderId=folder.id;
                    this.buttons.set(folder.id,button);
                }
                if(button.parentElement!==this.list)this.list.insertBefore(button,firstRow);
                place(button,depth,shown);
                const total=visit(folder.id,depth+1,shown&&expanded);
                count+=total;
                button.textContent=(expanded?'▾ ':'▸ ')+folder.name+'（'+total+'）';
                button.title=(expanded?'折叠 ':'展开 ')+manager.path(folder.id).map(f=>f.name).join(' / ');
                button.setAttribute('aria-expanded',String(expanded));
                button.toggleAttribute('data-current',folder.id===this.newRowFolder);
            }
            for(const input of manager.sortFiles(group.rows))place(input.parentElement,depth,shown);
            return count;
        };
        visit('',0,true);
        // The notice sits above the tree. Toggling a branch must not move it.
        this.empty.hidden=rows.length>0||!folders.size;
        if(updateSearch)this.gui.refreshNotebookSearch?.();
    }
    beginDrag(handle){
        if(!handle.isConnected)return false;
        if(handle.classList.contains('type-folder-node')){
            this.dragged={folderId:handle.dataset.folderId};
        }else{
            const input=handle.parentElement.querySelector('.type-source');
            if(!input?.value.trim())return false;
            this.dragged={inputs:[input]};
        }
        this.lane.classList.add('type-dragging');
        return true;
    }
    target(element){
        if(!this.dragged||!this.lane.contains(element))return;
        const node=element.closest('#type-notes-heading,.type-folder-node,.wrapper');
        if(!node)return;
        if(node===this.heading)return {node,id:''};
        if(node.classList.contains('type-folder-node'))return {node,id:node.dataset.folderId};
        const before=node.querySelector('.type-source');
        if(!this.dragged.folderId&&before?.value.trim()&&!this.dragged.inputs.includes(before)){
            return {node,id:before.dataset.folder||'',before};
        }
    }
    highlight(target){
        if(this.highlighted===target?.node)return;
        if(this.highlighted)delete this.highlighted.dataset.drop;
        this.highlighted=target?.node;
        if(target)target.node.dataset.drop=target.before?'before':'into';
    }
    endDrag(target){
        const items=this.dragged;
        this.dragged=null;
        this.highlight();
        this.lane.classList.remove('type-dragging');
        if(!items||!target)return;
        const error=this.gui.folders.moveItems(items,target.id,target.before);
        if(error)this.message.textContent=error;
    }
    bindDrag(options){
        const lane=this.lane;
        const handleOf=event=>event.target.closest?.('.type-folder-node,.wrapper>.inhabitat-modify');
        lane.addEventListener('dragstart',event=>{
            const handle=handleOf(event);
            if(!handle)return;
            if(this.dragged||!this.beginDrag(handle)){event.preventDefault();return}
            event.dataTransfer.effectAllowed='move';
            // Plain text could be inserted by the browser into a live editor.
            event.dataTransfer.setData('application/x-deductrium-type-item','move');
        },options);
        lane.addEventListener('dragover',event=>{
            if(!this.dragged)return;
            const target=this.target(event.target);
            this.highlight(target);
            event.preventDefault();
            event.dataTransfer.dropEffect=target?'move':'none';
        },options);
        lane.addEventListener('dragleave',event=>{
            if(!lane.contains(event.relatedTarget))this.highlight();
        },options);
        lane.addEventListener('drop',event=>{
            if(!this.dragged)return;
            event.preventDefault();
            this.endDrag(this.target(event.target));
        },options);
        lane.addEventListener('dragend',()=>this.endDrag(),options);

        // A short tap still inserts a row or toggles a folder. Until a long
        // press starts a drag the notebook can scroll normally.
        let touch;
        const clear=()=>{
            clearTimeout(touch?.timer);
            cancelAnimationFrame(touch?.frame);
            touch=null;
        };
        const cancel=()=>{
            if(touch?.active)this.endDrag();
            clear();
        };
        const trackTouch=()=>{
            const {clientX:x,clientY:y}=touch;
            const element=document.elementFromPoint(x,y);
            this.highlight(this.target(element));
            if(!this.list.contains(element))return;
            const top=this.heading.getBoundingClientRect().bottom;
            const bottom=lane.getBoundingClientRect().bottom;
            const edge=Math.min(36,(bottom-top)/4);
            const speed=y<top+edge?-8:y>bottom-edge?8:0;
            const previous=lane.scrollTop;
            lane.scrollTop+=speed;
            if(lane.scrollTop!==previous)touch.frame=requestAnimationFrame(trackTouch);
        };
        options.signal.addEventListener('abort',clear,{once:true});
        lane.addEventListener('touchstart',event=>{
            if(event.touches.length!==1)return cancel();
            const handle=handleOf(event);
            if(!handle)return;
            const {clientX,clientY}=event.touches[0];
            touch={clientX,clientY,timer:setTimeout(()=>{
                if(!this.dragged&&this.beginDrag(handle))touch.active=true;
                else clear();
            },320)};
        },{...options,passive:true});
        lane.addEventListener('contextmenu',event=>{if(touch?.active)event.preventDefault()},options);
        lane.addEventListener('touchmove',event=>{
            if(!touch)return;
            if(!event.cancelable||event.touches.length!==1)return cancel();
            const {clientX,clientY}=event.touches[0];
            if(!touch.active){
                if(Math.hypot(clientX-touch.clientX,clientY-touch.clientY)>6)clear();
                return;
            }
            event.preventDefault();
            Object.assign(touch,{moved:true,clientX,clientY});
            cancelAnimationFrame(touch.frame);
            trackTouch();
        },{...options,passive:false});
        lane.addEventListener('touchend',event=>{
            if(touch?.active){
                event.preventDefault();
                const {clientX,clientY}=event.changedTouches[0];
                this.endDrag(touch.moved&&this.target(document.elementFromPoint(clientX,clientY)));
            }
            clear();
        },{...options,passive:false});
        lane.addEventListener('touchcancel',cancel,options);
    }
    dispose(){
        this.observer.disconnect();
        this.abort.abort();
        this.endDrag();
        this.root.remove();this.message.remove();
        for(const button of this.buttons.values())button.remove();
        this.buttons.clear();
    }
}

import {SavesParser} from '../fs/savesparser.js';
import {previewSystem, saveOrigins} from '../fs/proof-scope.js';
import {ROOT, RuleTree, isFolder} from './rule-tree.mjs';
import {RuleViewport} from './rule-viewport.js';
import {RuleParser} from '../fs/metarule.js';
import {draftRules,scopeSerial} from '../assist-source.js';
import {symmetryRuleMeanings} from '../../optional/symmetry-reference.mjs';
import {bindTouchDrag} from './library-touch.js';
import {createContextMenu, editAnnotation, openContextMenu} from './annotations.js';

const byId = id => document.getElementById(id);
const element = (tag, className, content) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content !== undefined) el.textContent = content;
    return el;
};
const modified = ev => ev.ctrlKey || ev.metaKey;

export class Library {
    constructor(gui, favorites, notify, inactiveSheets = () => [], proofDrafts = () => [], comments = []) {
        this.gui = gui;
        this.notify = notify;
        this.inactiveSheets = inactiveSheets;
        this.proofDrafts = proofDrafts;
        // Preserve older save records through rename/delete without changing the visible shelf.
        this.favorites = new Set(favorites);
        const names = new Set(gui.deductions);
        this.comments = new Map(comments.filter(([name]) => names.has(name) && !isFolder(name)));
        this.selected = new Set();
        this.cached = new WeakMap();
        this.index = new Map();
        this.directory = ROOT;
        this.editing = false;
        this.list = gui.deductionList;
        this.shelf = this.list.closest('[data-shelf-page]');
        this.viewport = new RuleViewport(this.list, (node, i) => this.row(node, i));
        byId('rule-search').oninput = () => this.resetView();
        this.manager = byId('rule-manager');
        this.expanded = new Set();
        this.placeholder = document.createComment('rule shelf');
        byId('organize').onclick = () => this.setEditing(!this.editing);
        this.manager.oncancel = ev => {
            ev.preventDefault();
            if (this.selected.size || this.clipboard) this.clearSelection();
            else this.setEditing(false);
        };
        byId('move').onclick = () => this.menuMove();
        byId('destination').onchange = () => this.paintSelection();
        byId('new-folder').onclick = () => this.createFolder();
        byId('rename-item').onclick = () => this.rename();
        byId('annotate-item').onclick = () => this.annotate();
        byId('delete-rules').onclick = () => this.deleteSelection();
        byId('locate-item').onclick = () => this.locate();
        byId('cut-rules').onclick = () => this.cut();
        byId('paste-rules').onclick = () => this.paste();
        byId('select-rules').onclick = () => this.selectAll();
        this.shelf.onkeydown = ev => this.keydown(ev);
        this.contextMenu = createContextMenu(this.shelf, '规则操作', ['重命名', '注释', '删除']);
        this.list.oncontextmenu = ev => {
            const row = ev.target.closest('.rule-row');
            if (ev.pointerType === 'touch' || ev.sourceCapabilities?.firesTouchEvents || !row) return;
            if (!this.showContextMenu(row.dataset.key, ev.clientX, ev.clientY)) return;
            ev.preventDefault();
        };
        this.shelf.ondragstart = ev => this.startDrag(ev);
        this.shelf.ondragover = ev => this.dragOver(ev);
        this.shelf.ondragleave = ev => {
            if (!ev.relatedTarget || !this.shelf.contains(ev.relatedTarget)) {
                this.scrollSpeed=0; this.highlight(null);
            }
        };
        this.shelf.ondrop = ev => this.drop(ev);
        this.shelf.ondragend = () => this.endDrag();
        this.disposeTouchDrag = bindTouchDrag(this);
    }

    // Move the live shelf, including its search field and viewport. There is
    // only one list, selection and set of drag handlers for both layouts.
    setEditing(editing, dispose = false) {
        if (this.editing === editing) return;
        const position = this.viewport.scrollAnchor();
        const item = this.tree?.nodes.get(position?.key);
        const toggle = byId('organize');
        if (this.contextMenu.matches(':popover-open')) this.contextMenu.hidePopover();
        if (this.dragKeys) this.endDrag();
        this.editing = editing;
        this.clipboard = null;
        toggle.setAttribute('aria-pressed', String(editing));
        toggle.textContent = editing ? '关闭' : '整理';
        for (const id of ['bulk','rule-path','selection-count','rule-manager-title']) byId(id).hidden = !editing;
        if (editing) {
            this.expanded.clear();
            if (item && !this.searching) this.directory = item.parent.key;
            this.shelf.replaceWith(this.placeholder);
            this.manager.append(this.shelf);
            this.manager.showModal();
        } else {
            this.manager.close();
            this.placeholder.replaceWith(this.shelf);
        }
        if (dispose) return;
        this.viewport.heights.clear();
        this.resetView(position);
        (editing ? this.list : toggle).focus({preventScroll:true});
    }
    clearSelection() {
        this.clipboard = null;
        this.selected.clear();
        this.anchor = null;
        this.paintSelection();
        this.message('');
    }
    buildIndex(fsData, creative) {
        if (this.gui.deductions.length < 100) return;
        this.worker?.terminate();
        this.worker = new Worker(new URL('./rule-index.js', import.meta.url), {type:'module'});
        this.worker.onmessage = e => {
            for (const [name, formula, source, macro] of e.data) this.index.set(name, this.record(formula, source, macro));
            clearTimeout(this.repaint);
            this.repaint = setTimeout(() => {
                if (this.dragKeys) this.pendingIndex = true;
                else this.render();
            }, 100);
        };
        this.worker.postMessage({names:this.gui.deductions.filter(n => !isFolder(n)), fs:fsData, creative, fast:this.gui.formalSystem.fastmetarules});
    }
    dispose() {
        this.disposeTouchDrag();
        this.setEditing(false, true);
        this.manager.oncancel = null;
        this.list.oncontextmenu = null;
        this.contextMenu.remove();
        this.worker?.terminate(); clearTimeout(this.repaint);
        this.viewport.dispose(); cancelAnimationFrame(this.autoScroll);
    }
    record(formula, source, macro) {
        // Union and Equiv are named constants in the native tokenizer.
        const display = formula.split(/(Union|Equiv|\/\|)/).map(part =>
            part==='Union'||part==='Equiv' ? part : part==='/|' ? '∣' : this.gui.prettyPrint(part)).join('');
        const meaning=symmetryRuleMeanings.get(formula)??'';
        // The native save needs the star to retain a course macro.
        const label=source==='课程引理*'&&macro?'内置宏':
            source==='元规则生成*'&&!macro&&meaning?'集合符号定义':source;
        return {formula, source:label, macro, display, meaning, keywords:[source,label,formula,display,meaning,macro?'宏':''].join(' ').toLowerCase()};
    }
    lookup(name) {
        const rule = this.gui.formalSystem.deductions[name];
        if (!rule) return this.index.get(name);
        let record = this.cached.get(rule);
        if (!record) {
            record = this.record(this.gui.cmd.astparser.stringifyTight(rule.value), rule.from, Boolean(rule.steps?.length));
            this.cached.set(rule, record);
        }
        return record;
    }
    message(text) { byId('rule-status').textContent = text; }
    get current() { return this.tree.nodes.get(this.directory) || this.tree.root; }
    get searching() { return Boolean(this.query); }

    resetView(position = null) {
        this.selected.clear(); this.focused = this.anchor = null;
        if (!position) this.viewport.scroller.scrollTop = 0;
        this.message('');
        this.render(position);
    }
    render(position = this.viewport.scrollAnchor()) {
        if (this.gui.skipRendering) return;
        this.tree = new RuleTree(this.gui.deductions);
        this.directory = this.current.key;
        this.query = byId('rule-search').value.trim().toLowerCase();
        this.results = [];
        const visit = (parent, depth) => {
            for (const node of parent.children) {
                node.depth = depth;
                if (!this.query || node.title.toLowerCase().includes(this.query)
                    || this.comments.get(node.key)?.toLowerCase().includes(this.query)
                    || (!node.children && this.lookup(node.key)?.keywords.includes(this.query))) this.results.push(node);
                if (node.children && (this.searching || (this.editing ? this.expanded.has(node.key) : node.state !== '+'))) visit(node, depth+1);
            }
        };
        visit(this.editing && !this.searching ? this.current : this.tree.root, 0);
        const visible = new Set(this.results.map(node => node.key));
        if (position && !visible.has(position.key)) {
            const node = this.tree.nodes.get(position.key);
            const ancestor = this.tree.path(node).reverse().find(parent => visible.has(parent.key));
            position = ancestor && {key:ancestor.key, offset:0};
        }
        this.selected = new Set([...this.selected].filter(key => visible.has(key)));
        if (!visible.has(this.focused)) this.focused = null;
        if (!visible.has(this.anchor)) this.anchor = null;
        this.list.tabIndex = this.editing ? 0 : -1;
        this.list.classList.toggle('organizing', this.editing);
        this.list.setAttribute('role', this.editing ? 'listbox' : 'list');
        if (this.editing) this.list.setAttribute('aria-multiselectable','true');
        else this.list.removeAttribute('aria-multiselectable');
        byId('pages').textContent = (this.searching ? '找到 ' : '')+this.results.length+' 项';
        if (this.editing) this.renderNavigation();
        this.viewport.reset(this.results, position);
        if (!this.results.length) {
            const empty = element('p','rule-empty',this.searching ? '没有符合条件的规则或文件夹。' : '这个文件夹是空的。可在这里粘贴或拖入项目。');
            this.list.append(empty);
        }
        this.paintSelection();
    }
    renderNavigation() {
        const path = byId('rule-path');
        const crumbs = this.tree.path(this.current).map((folder, i) => {
            const button = element('button','',folder.title);
            button.dataset.directory = folder.key;
            button.onclick = () => this.open(folder.key);
            if (folder === this.current && !this.searching) button.setAttribute('aria-current','page');
            return i ? [element('span','path-divider','›'), button] : [button];
        });
        path.replaceChildren(...crumbs.flat());
        if (this.searching) path.append(element('span','path-divider','›'), element('span','', '全部匹配项'));
        const locate = byId('locate-item');
        locate.hidden = !this.searching && !this.results.some(node => node.depth > 0);
        locate.title = this.searching ? '从搜索结果回到所在目录' : '进入所选项所在的子目录';
        const dest = byId('destination'), previous = dest.value;
        const placeholder = new Option('选择目标文件夹','',true,true);
        placeholder.disabled = true;
        const options = [placeholder, new Option('规则库（顶层）','root')];
        for (const node of this.tree.nodes.values()) {
            if (node.uuid) options.push(new Option(this.tree.path(node).slice(1).map(n=>n.title).join(' / '), node.key));
        }
        options.push(new Option('新建文件夹并移入…','new'));
        dest.replaceChildren(...options);
        if (options.some(option => option.value === previous)) dest.value = previous;
    }
    open(key, focusKey) {
        const node = this.tree.nodes.get(key);
        if (!node?.children) return;
        this.directory = key;
        byId('rule-search').value = '';
        this.resetView();
        if (focusKey) this.select(focusKey);
        this.list.focus({preventScroll:true});
    }
    row(node, index) {
        const row = element('div','rule-row');
        row.dataset.key = node.key; row.dataset.name = node.title;
        row.dataset.index = index; row.id = 'library-row-'+index;
        row.setAttribute('role', this.editing ? 'option' : 'listitem');
        row.setAttribute('aria-posinset', index+1); row.setAttribute('aria-setsize', this.results.length);
        row.draggable = true;
        if (this.editing) {
            row.style.setProperty('--rule-depth', this.searching ? 0 : Math.min(node.depth, 6));
            const box = element('input'); box.type='checkbox'; box.tabIndex=-1;
            box.setAttribute('aria-label','选择 '+node.title);
            row.append(box);
            row.onclick = ev => {
                this.select(node.key, modified(ev) || ev.target === box, ev.shiftKey, false);
                this.list.focus({preventScroll:true});
            };
            row.ondblclick = ev => { if (node.children && !ev.target.closest('input,button')) this.open(node.key); };
        } else if (!this.searching) {
            row.style.paddingInlineStart = Math.min(node.depth, 6)*10+'px';
        }
        if (node.children) {
            const label = element(this.editing?'span':'button', 'folder', (this.editing?'▰ ':node.state==='+'?'▸ ':'▾ ')+node.title+' ('+node.ruleCount+')');
            if (this.editing && !this.searching) {
                const expanded = this.expanded.has(node.key);
                const arrow = element('button','folder-toggle',expanded ? '▾' : '▸');
                arrow.type = 'button';
                arrow.setAttribute('aria-expanded',String(expanded));
                arrow.setAttribute('aria-label',(expanded ? '折叠 ' : '展开 ')+node.title);
                arrow.onclick = ev => {
                    ev.stopPropagation();
                    if (expanded) this.expanded.delete(node.key);
                    else this.expanded.add(node.key);
                    this.render();
                    this.list.focus({preventScroll:true});
                };
                row.append(arrow);
            }
            if (!this.editing) {
                label.setAttribute('aria-expanded',node.state!=='+' );
                label.onclick = () => {
                    if (this.searching) {
                        byId('organize').click(); this.open(node.key);
                    } else {
                        node.state = node.state === '+' ? '-' : '+';
                        this.commit();
                    }
                };
            }
            row.append(label);
            if (!this.editing && !this.searching && node.children.some(child => child.children)) {
                const actions = element('span', 'folder-tree-actions');
                const collapse = element('button', '', '折叠全部');
                const expand = element('button', '', '展开全部');
                collapse.setAttribute('aria-label', '折叠 '+node.title+' 及其子文件夹');
                expand.setAttribute('aria-label', '展开 '+node.title+' 及其子文件夹');
                collapse.onclick = () => this.setFolderTreeState(node, '+');
                expand.onclick = () => this.setFolderTreeState(node, '-');
                actions.append(collapse, expand);
                row.append(actions);
            }
        } else {
            const record = this.lookup(node.key);
            const label = element(this.editing?'span':'button','rule-name',node.title);
            const identity = element('div','rule-identity');
            identity.append(label);
            if (record?.macro || (record?.source && !this.editing)) {
                const metadata = element('span','rule-metadata');
                if (record.macro) metadata.append(element('span','rule-macro','[宏]'));
                if (!this.editing && record.source) {
                    const source = element('span','rule-source', record.source);
                    source.title = record.meaning||record.source;
                    metadata.append(source);
                }
                identity.append(metadata);
            }
            const formula = element('span', 'rule-formula', record?.display || node.title);
            if (!this.editing) {
                label.title = (record?.source || '动态推理规则')+' · 使用这条规则';
                if (record?.source === '录制*' || scopeSerial(record?.source)) label.title += '，右键可重命名';
                label.onclick = formula.onclick = () => this.gui.cmd.onClickSubAst(node.key,record?.formula||node.title);
                const interactive = () => {
                    let ast = this.gui.formalSystem.deductions[node.key]?.value;
                    if (!ast && record) try { ast = this.gui.cmd.astparser.parse(record.formula); } catch {}
                    if (ast) formula.replaceChildren(this.gui.ast2HTML(node.key,ast,false));
                };
                formula.addEventListener('pointerenter',interactive,{once:true});
                formula.addEventListener('touchstart',interactive,{once:true,passive:true});
            }
            const comment = this.comments.get(node.key);
            if (comment) row.append(element('div', 'theorem-comment', comment));
            row.append(identity, formula);
        }
        if (this.editing && this.searching) {
            row.append(element('small','rule-location',this.tree.path(node.parent).map(n=>n.title).join(' / ')));
        }
        this.styleRow(row);
        return row;
    }
    styleRow(row) {
        if (!this.editing) return;
        const key = row.dataset.key, selected = this.selected.has(key);
        row.setAttribute('aria-selected', selected);
        row.classList.toggle('is-focused', this.focused === key);
        row.classList.toggle('is-cut', Boolean(this.clipboard?.has(key)));
        row.querySelector('input').checked = selected;
    }
    paintSelection() {
        if (!this.editing) { this.list.removeAttribute('aria-activedescendant'); return; }
        for (const row of this.viewport.rows.values()) this.styleRow(row);
        const active = this.viewport.rows.get(this.focused);
        if (active) this.list.setAttribute('aria-activedescendant',active.id);
        else this.list.removeAttribute('aria-activedescendant');
        byId('selection-count').textContent = '已选 '+this.selected.size+' 项';
        const any = this.selected.size > 0;
        const single = this.selected.size === 1 ? this.tree.nodes.get([...this.selected][0]) : null;
        byId('select-rules').disabled = !this.results.length;
        byId('cut-rules').disabled = !any;
        byId('move').disabled = !any || !byId('destination').value;
        this.configureRename(byId('rename-item'), single);
        byId('annotate-item').disabled = !single || Boolean(single.children);
        byId('delete-rules').disabled = !any;
        byId('delete-rules').textContent = any && [...this.selected].every(key => this.tree.nodes.get(key)?.children) ? '解散文件夹' : '删除所选';
        byId('locate-item').disabled = !single || (!this.searching && single.parent === this.current);
        byId('paste-rules').disabled = !this.clipboard?.size;
    }
    select(key, toggle=false, range=false, reveal=true) {
        const index = this.results.findIndex(n=>n.key===key);
        if (index < 0) return;
        const from = Math.max(0,this.results.findIndex(n=>n.key===this.anchor));
        if (range) {
            this.anchor ||= this.results[from].key;
            if (!toggle) this.selected.clear();
            for (const item of this.results.slice(Math.min(from,index), Math.max(from,index)+1)) this.selected.add(item.key);
        } else {
            if (!toggle) this.selected.clear();
            if (toggle && this.selected.has(key)) this.selected.delete(key);
            else this.selected.add(key);
            this.anchor = key;
        }
        this.focused = key;
        if (reveal) this.viewport.reveal(index);
        this.paintSelection();
    }
    selectAll() {
        this.selected = new Set(this.results.map(node=>node.key));
        this.focused ||= this.results[0]?.key;
        this.anchor ||= this.focused;
        this.paintSelection();
        this.list.focus({preventScroll:true});
    }
    setFolderTreeState(folder, state) {
        const folders = [folder];
        while (folders.length) {
            const current = folders.pop();
            current.state = state;
            for (const child of current.children) if (child.children) folders.push(child);
        }
        this.commit();
    }
    commit() {
        this.gui.deductions.splice(0, this.gui.deductions.length, ...this.tree.serialize());
        this.render(); this.notify();
    }
    *pendingRules(sheets = this.inactiveSheets()) {
        const cmd = this.gui.cmd;
        for (const owner of [cmd, ...sheets]) {
            const tokens = owner === cmd ? cmd.cmdBuffer : owner.pending;
            yield* draftRules(this.gui,owner===cmd?undefined:owner);
            for (const slot of cmd.promptRuleSlots(tokens)) {
                if (typeof tokens[slot] === 'string' && tokens[slot] !== '.')
                    yield [tokens, slot, owner.name];
            }
        }
    }
    // The kernel handles live rows and recorded macros. Use the same slots
    // for a rename and its rollback if a later command on the line fails.
    *storedRuleRefs() {
        const sheets = [...this.inactiveSheets(), ...this.proofDrafts()];
        yield* this.pendingRules(sheets);
        // Project the live invocation steps, so rollback can restore their
        // rule names without replacing the rows that own the inline proof.
        const origins = saveOrigins(this.gui.getProps(), {serializeProposition: row => row.from});
        for (const [,step] of origins) if (step) yield [step, 'deductionIdx'];
        for (const sheet of sheets) {
            if (typeof sheet.lastDeduction === 'string') yield [sheet, 'lastDeduction'];
            for (const row of sheet.rows) {
                const step = row?.[1];
                if (Array.isArray(step) && typeof step[0] === 'string') yield [step, 0];
            }
            for (const entry of Array.isArray(sheet.inline) ? sheet.inline : []) {
                const step = entry?.[1]?.[1];
                if (Array.isArray(step) && typeof step[0] === 'string') yield [step, 0];
            }
        }
    }
    // Only command lines with a possible rename/delete need to roll back
    // library state. The command bar restores the actual rules and shelf.
    commandCheckpoint() {
        const state = {
            favorites:new Set(this.favorites), comments:new Map(this.comments), selected:new Set(this.selected),
            clipboard:this.clipboard && new Set(this.clipboard), index:new Map(this.index),
            focused:this.focused, anchor:this.anchor, directory:this.directory
        };
        const status = byId('rule-status').textContent;
        const refs = Array.from(this.storedRuleRefs(), ([owner,slot]) => [owner,slot,owner[slot]]);
        return () => {
            for (const [owner,slot,name] of refs) owner[slot] = name;
            Object.assign(this,state);
            this.message(status);
            this.notify();
        };
    }
    run(action) {
        try { action(); }
        catch (error) { this.message(error.message || String(error)); }
    }
    createFolder() {
        const title = prompt('新文件夹名称')?.trim();
        if (!title) return;
        this.run(() => {
            const folder = this.tree.addFolder(this.current, title);
            this.commit(); this.open(this.directory, folder.key);
        });
    }
    renameError(node) {
        if (!node) return '请选择一条规则或一个文件夹。';
        if (node.children) return null;
        return this.gui.formalSystem.renameError?.(node.key);
    }
    configureRename(button,node) {
        const reason = this.renameError(node);
        button.disabled = Boolean(reason);
        button.title = reason || '重命名（F2）';
    }
    annotate(node = this.selected.size === 1 ? this.tree.nodes.get([...this.selected][0]) : null) {
        if (!node || node.children) return;
        const current = this.comments.get(node.key) ?? '';
        const next = editAnnotation(current);
        if (next === null || next === current) return;
        if (next) this.comments.set(node.key, next);
        else this.comments.delete(node.key);
        this.viewport.heights.delete(node.key);
        this.render();
        this.notify();
    }
    rename(node = this.selected.size === 1 ? this.tree.nodes.get([...this.selected][0]) : null) {
        if (!node) return;
        const reason = this.renameError(node);
        if (reason) return this.message(reason);
        const title = prompt('新名称',node.title)?.trim();
        if (!title || title === node.title) return;
        this.run(() => this.renameItem(node,title));
    }
    renameItem(node,title) {
        if (!node || node===this.tree.root) throw Error('规则库中找不到这一项。');
        this.tree.checkName(node.parent,title,node);
        if (node.children) {
            node.title=title;
        } else {
            const invalid=this.gui.cmd.testBadNewName(title);
            if (invalid) throw Error(invalid);
            const fs=this.gui.formalSystem, old=node.key;
            const renamed=new RuleParser().renameReferences(old,title);
            const shelfChanges=[];
            for (const item of this.tree.nodes.values()) {
                if (item.children) continue;
                const key=renamed(item.key);
                if (key===item.key) continue;
                if (this.tree.nodes.has(key)) throw Error('库中已有规则「'+key+'」。');
                this.tree.checkName(item.parent,key,item);
                shelfChanges.push([item,key]);
            }
            const refs=Array.from(this.storedRuleRefs(), ([owner,slot]) => [owner,slot,renamed(owner[slot])]);
            if(refs.some(([owner,,key])=>owner.canRename&&!owner.canRename(key)))
                throw Error('新名称会改变草稿中命令的分隔位置。请先提交或取消这段输入，或换一个不含分号和空白的名称。');
            const updatePrefix=this.gui.preparePrefixRename?.(renamed);
            const last=renamed(this.gui.cmd.lastDeduction);
            const views=this.gui.cmd?.views??[];
            const inspected=views.flatMap(view=>view.rows).filter(p=>p.from)
                .map(p=>[p.from,renamed(p.from.deductionIdx)]);
            const viewNames=views.map(view=>renamed(view.item));
            fs.renameDeduction(old,title);
            updatePrefix?.();
            for (const [owner,slot,key] of refs) owner[slot]=key;
            this.gui.refreshForwardInput?.();
            this.gui.cmd.lastDeduction=last;
            for (const [step,key] of inspected) step.deductionIdx=key;
            for (const [i,view] of views.entries()) view.item=viewNames[i];
            for (const [item,key] of shelfChanges) {
                if (this.favorites.delete(item.key)) this.favorites.add(key);
                if (this.comments.has(item.key)) {
                    this.comments.set(key, this.comments.get(item.key));
                    this.comments.delete(item.key);
                }
                if (this.selected.delete(item.key)) this.selected.add(key);
                if (this.focused===item.key) this.focused=key;
                if (this.anchor===item.key) this.anchor=key;
                if (this.index.has(item.key)) this.index.set(key,this.index.get(item.key));
                this.index.delete(item.key);
                item.title=item.key=key;
            }
            if (views.length) this.gui.cmd.renderExpansion();
            else this.gui.updatePropositionList(true);
            if (this.gui.metarules?.length) this.gui.updateMetaRuleList(true);
        }
        this.clipboard=null;
        this.commit();
        this.message('已重命名为「'+title+'」。');
    }
    locate() {
        if (this.selected.size !== 1) return;
        const node = this.tree.nodes.get([...this.selected][0]);
        this.open(node.parent.key,node.key);
    }
    deleteSelection(keys = this.selected) {
        if (!keys.size) return;
        const nodes = [...keys].map(key => this.tree.nodes.get(key));
        const folders = nodes.filter(node => node.children).length;
        const rules = nodes.length - folders;
        const message = [
            rules ? (nodes.length === 1 ? '删除规则「'+nodes[0].title+'」' : '删除所选 '+rules+' 条推理规则') : '',
            folders ? '解散所选 '+folders+' 个文件夹，将未选中的子项移到上一级' : ''
        ].filter(Boolean).join('，');
        if (!confirm('确定'+message+'吗？')) return;
        this.run(() => this.message(this.deleteItems(keys)));
        if (this.editing) this.list.focus({preventScroll:true});
    }
    showContextMenu(key, x, y) {
        const node = this.tree.nodes.get(key);
        if (!node || this.dragKeys) return false;
        const keys = this.editing && this.selected.has(key) ? new Set(this.selected) : new Set([key]);
        const menu = this.contextMenu;
        const [rename, annotate, remove] = menu.children;
        this.configureRename(rename,node);
        annotate.hidden = Boolean(node.children);
        const folders = [...keys].filter(key => this.tree.nodes.get(key).children).length;
        remove.textContent = !folders ? (keys.size === 1 ? '删除规则' : '删除所选规则')
            : folders === keys.size ? (folders === 1 ? '解散文件夹' : '解散所选文件夹') : '删除规则及解散文件夹';
        rename.onclick = () => {
            menu.hidePopover();
            this.rename(this.tree.nodes.get(key));
        };
        annotate.onclick = () => {
            menu.hidePopover();
            this.annotate(this.tree.nodes.get(key));
        };
        remove.onclick = () => {
            menu.hidePopover();
            this.deleteSelection(new Set([...keys].filter(key => this.tree.nodes.has(key))));
        };
        openContextMenu(menu, x, y);
        return true;
    }
    deleteItems(keys) {
        const fs = this.gui.formalSystem;
        const tree = new RuleTree(this.gui.deductions);
        const selected = new Set(keys);
        const nodes = [...selected].map(key => {
            const node = tree.nodes.get(key);
            if (!node || node === tree.root) throw Error('规则库中没有「'+key+'」。');
            return node;
        });
        const rules = nodes.filter(node => !node.children);
        // Try the native deletion on a copy so a blocked item leaves the whole selection intact.
        const command = this.gui.cmd;
        const views = command?.views ?? [];
        const viewedRules = views.map(({item}) => item === '.' ? command.lastDeduction : item);
        const propositions = [...views.flatMap(view=>view.rows), ...fs.propositions];
        const candidate = previewSystem(fs,propositions);
        const atoms = new Set();
        const sheets = rules.length ? this.inactiveSheets() : [];
        const prompts = rules.length ? [...this.pendingRules()] : [];
        for (const {key} of rules) {
            if (fs.getDeductionTokens(key).length > 1) continue;
            if (viewedRules.includes(key)) throw Error('请退出正在查看的推理宏「'+key+'」后再删除。');
            for (const [tokens,slot,sheet] of prompts) {
                if (fs.getdependency(key,tokens[slot]))
                    throw Error((sheet ? '「'+sheet+'」' : '当前推理表')+'还有使用规则「'+key+'」的命令，请先完成或取消。');
            }
            for (const sheet of sheets) {
                const row = sheet.rows.findIndex(([,step]) => step && fs.getdependency(key, step[0]));
                if (row >= 0) throw Error('「'+sheet.name+'」的 p'+row+' 依赖规则「'+key+'」。');
            }
            atoms.add(key);
        }
        if([...atoms].some(key=>/^d[cfv]/.test(key))){
            // Include terms and fixed arguments from inactive sheets in the
            // kernel's dependency check. No inference is run on this list.
            const codec=new SavesParser();
            for(const sheet of sheets)for(const row of sheet.rows)
                propositions.push(codec.deserializeProposition(row));
        }
        // A macro and its prerequisites can be selected together in any order.
        const pending = new Set(atoms);
        while (pending.size) {
            const count = pending.size;
            let blocked;
            for (const key of pending) {
                try {
                    if (Object.hasOwn(candidate.deductions, key)) {
                        candidate.removeDeduction(key);
                    } else {
                        // Check references to an unmaterialized rule without changing the system.
                        // Only the library entry will be removed in this case.
                        const check = Object.assign(Object.create(candidate), {
                            deductions: {...candidate.deductions, [key]: {}},
                            consts: new Set(candidate.consts),
                            fns: new Set(candidate.fns),
                            verbs: new Set(candidate.verbs)
                        });
                        check.removeDeduction(key);
                        atoms.delete(key);
                    }
                    pending.delete(key);
                } catch (error) {
                    blocked ??= error;
                }
            }
            if (pending.size === count) throw blocked;
        }
        const removed = selected;
        for (const key of Object.keys(fs.deductions)) {
            if (!Object.hasOwn(candidate.deductions, key)) removed.add(key);
        }
        // A composed rule may only exist in the search worker. Remove its row if it can no longer be derived.
        if (atoms.size) for (const node of tree.nodes.values()) {
            if (node.children || removed.has(node.key) || Object.hasOwn(candidate.deductions, node.key)) continue;
            const dependencies = [];
            try {
                fs.getAtomDeductionTokens(node.key, dependencies);
            } catch {
                // A stale library row cannot be regenerated even before this deletion.
                continue;
            }
            if (dependencies.some(key => atoms.has(key))) removed.add(node.key);
        }
        while (removed.has(this.directory)) this.directory = tree.nodes.get(this.directory).parent.key;
        for (const key of removed) {
            const node = tree.nodes.get(key);
            if (node) tree.remove(node);
            this.favorites.delete(key);
            this.comments.delete(key);
            this.clipboard?.delete(key);
            this.index.delete(key);
        }
        for (const key of removed) {
            if (!Object.hasOwn(candidate.deductions,key)) delete fs.deductions[key];
        }
        // AssertionSystem and the proof inspector also hold these native collections.
        for (const symbols of ['consts','fns','verbs']) {
            for (const name of fs[symbols]) if (!candidate[symbols].has(name)) fs[symbols].delete(name);
        }
        for (const owner of [command,...sheets]) {
            const last = owner?.lastDeduction;
            if (last && (removed.has(last) || [...atoms].some(key => fs.getdependency(key,last))))
                owner.lastDeduction = null;
        }
        this.tree = tree;
        this.commit();
        this.gui.updateSysFnList();
        const folders = nodes.length - rules.length;
        return [rules.length ? '已移除 '+rules.length+' 条所选规则' : '',
            folders ? '已解散 '+folders+' 个文件夹' : ''].filter(Boolean).join('，')+'。';
    }
    move(keys, parent, before) {
        if (!this.tree.move(keys, parent, before)) return false;
        this.commit();
        this.message('已移动到「'+parent.title+'」。');
        return true;
    }
    menuMove() {
        if (!this.selected.size || !byId('destination').value) return;
        this.run(() => {
            const value = byId('destination').value;
            let target = value === 'root' ? this.tree.root : this.tree.nodes.get(value);
            if (value === 'new') {
                const title = prompt('新文件夹名称')?.trim();
                if (!title) return;
                target = this.tree.addFolder(this.current,title);
            }
            // Rebuild the uncommitted tree if moving into a newly made folder fails.
            try { this.move(this.selected,target); }
            catch (error) { this.render(); throw error; }
        });
    }
    cut() {
        if (!this.selected.size) return;
        this.clipboard = new Set(this.selected); this.paintSelection();
        this.message('已剪切 '+this.clipboard.size+' 项。进入目标文件夹后粘贴，Esc 可取消。');
    }
    paste() {
        if (!this.clipboard?.size) return;
        this.run(() => {
            const keys = this.clipboard;
            if (this.move(keys,this.current)) {
                this.clipboard = null;
                if (this.searching) this.open(this.directory);
                const moved = this.results.filter(node=>keys.has(node.key));
                this.selected = new Set(moved.map(node=>node.key));
                this.focused = this.anchor = moved[0]?.key;
                if (this.focused) this.viewport.reveal(this.results.indexOf(moved[0]));
                this.list.focus({preventScroll:true});
            }
            this.paintSelection();
        });
    }
    keydown(ev) {
        if (ev.target.closest('.rule-context-menu')) return;
        if (this.editing && this.list.contains(ev.target)
            && (ev.key === 'ContextMenu' || (ev.key === 'F10' && ev.shiftKey))) {
            const row = this.viewport.rows.get(this.focused);
            const box = (row || this.viewport.scroller).getBoundingClientRect();
            if (this.showContextMenu(this.focused, box.left, box.bottom)) {
                ev.preventDefault(); ev.stopPropagation();
            }
            return;
        }
        if (!this.editing || ev.target.closest('input:not([type=checkbox]), select, textarea')) return;
        const key = ev.key.toLowerCase(), mod = modified(ev);
        const active = this.tree.nodes.get(this.focused);
        if (mod && ev.shiftKey && key === 'n') this.createFolder();
        else if (mod && key === 'a') this.selectAll();
        else if (mod && key === 'x') this.cut();
        else if (mod && key === 'v') this.paste();
        else if (key === 'f2') this.rename();
        else if ((key === 'delete' || (ev.metaKey && key === 'backspace')) && this.list.contains(ev.target)) this.deleteSelection();
        else if (key === 'escape') {
            if (this.clipboard || this.selected.size) this.clearSelection();
            else this.setEditing(false);
        } else if ((key === 'arrowup' && ev.altKey) || key === 'backspace') {
            if (this.current.parent) this.open(this.current.parent.key,this.current.key);
        } else if (!this.list.contains(ev.target)) return;
        else if (key === 'enter' && active?.children) this.open(active.key);
        else if (key === ' ' && active) this.select(active.key,true,ev.shiftKey);
        else if (['arrowup','arrowdown','home','end'].includes(key) && this.results.length) {
            const last = this.results.length-1;
            const current = this.results.findIndex(n=>n.key === this.focused);
            const i = key === 'home' ? 0 : key === 'end' ? last :
                Math.max(0, Math.min(last,current+(key === 'arrowup' ? -1 : 1)));
            if (mod && !ev.shiftKey) {
                this.focused = this.results[i].key; this.viewport.reveal(i); this.paintSelection();
            } else this.select(this.results[i].key,mod,ev.shiftKey);
        } else return;
        ev.preventDefault(); ev.stopPropagation();
    }
    startDrag(ev) {
        const row = ev.target.closest('.rule-row');
        if (!row) return;
        if (this.dragKeys) { ev.preventDefault(); return; }
        this.beginDrag(row.dataset.key);
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain',[...this.dragKeys].join('\n'));
    }
    beginDrag(key) {
        if (this.editing && !this.selected.has(key)) this.select(key,false,false,false);
        this.dragKeys = this.editing ? new Set(this.selected) : new Set([key]);
        this.viewport.dragKey = key;
    }
    target(ev) {
        if (!ev.target || !this.shelf.contains(ev.target)) return null;
        const crumb = ev.target.closest('#rule-path button');
        if (crumb) return {parent:this.tree.nodes.get(crumb.dataset.directory), el:crumb, kind:'into'};
        const row = ev.target.closest('.rule-row');
        if (!row) {
            if (this.list.contains(ev.target) || ev.target === this.shelf || ev.target === this.list.parentElement)
                return {parent:this.editing ? this.current : this.tree.root, el:this.list, kind:'into'};
            return null;
        }
        const node = this.tree.nodes.get(row.dataset.key);
        const box = row.getBoundingClientRect();
        const ratio = (ev.clientY-box.top) / box.height;
        if (node.children && ratio >= .22 && ratio <= .78) return {parent:node, el:row, kind:'into'};
        if (ratio < .5) return {parent:node.parent, before:node, el:row, kind:'before'};
        const siblings = node.parent.children;
        return {parent:node.parent, before:siblings[siblings.indexOf(node)+1], el:row, kind:'after'};
    }
    dragOver(ev) {
        if (!this.dragKeys) return;
        if (this.updateDrag(ev.target,ev.clientY)) {
            ev.preventDefault();
            ev.dataTransfer.dropEffect='move';
        }
    }
    updateDrag(element, clientY) {
        const target = this.target({target:element,clientY});
        this.highlight(target);
        const lane = this.viewport.scroller.getBoundingClientRect();
        const overRows = this.list.contains(element);
        const top = Math.max(lane.top, this.shelf.querySelector('.rule-navigation').getBoundingClientRect().bottom);
        this.scrollSpeed = overRows ? clientY < top+40 ? -10 : clientY > lane.bottom-40 ? 10 : 0 : 0;
        if (!this.autoScroll && this.scrollSpeed) {
            const tick = () => {
                if (!this.scrollSpeed || !this.dragKeys) { this.autoScroll=0; return; }
                this.viewport.scroller.scrollTop += this.scrollSpeed;
                this.autoScroll = requestAnimationFrame(tick);
            };
            this.autoScroll = requestAnimationFrame(tick);
        }
        return target;
    }
    highlight(target) {
        if (this.dropHighlight) delete this.dropHighlight.dataset.drop;
        this.dropHighlight=target?.el;
        if (target) target.el.dataset.drop=target.kind;
    }
    drop(ev) {
        if (!this.dragKeys) return;
        if (this.finishDrag(ev.target,ev.clientY)) ev.preventDefault();
    }
    finishDrag(element, clientY) {
        const keys=this.dragKeys, target=this.target({target:element,clientY});
        if (target) {
            this.run(() => this.move(keys,target.parent,target.before));
        }
        this.endDrag();
        return target;
    }
    endDrag() {
        this.dragKeys=null; this.viewport.dragKey=null; this.highlight(null);
        cancelAnimationFrame(this.autoScroll); this.autoScroll=this.scrollSpeed=0;
        if (this.pendingIndex) { this.pendingIndex = false; this.render(); }
        else this.viewport.refresh();
    }
}

import {guidedRealRules} from '../number-definitions.js';

// The original save stores each folder as a header followed by its entire subtree.
// A colon is forbidden in rule names; "root" itself is a valid user macro.
export const ROOT = ':root';
export const isFolder = value => value.startsWith('< f >');

// Filtering a native shelf must also shorten every enclosing folder.
// Keep empty folders, their IDs, display state and any trailing fields.
export function filterShelf(records,keep){
    const selected=records.map(name=>isFolder(name)||keep(name));
    return records.flatMap((name,i)=>{
        if(!selected[i])return [];
        if(!isFolder(name))return [name];
        const parts=name.split('::');
        parts[1]=String(selected.slice(i+1,i+1+Number(parts[1])).filter(Boolean).length);
        return [parts.join('::')];
    });
}

// Preserve the edited native order. Put each guided-only rule after its
// last surviving sibling. A dissolved folder leaves its contents one level
// up, just like RuleTree.remove. Native deletions must stay deleted.
export function restoreShelf(records,{guided,native},rename){
    if(!rename&&JSON.stringify(records)===JSON.stringify(native))return guided;
    const prior=new RuleTree(guided),tree=new RuleTree(records);
    const visible=new Set(native),previous=new Map();
    for(const node of prior.nodes.values()){
        if(!node.parent)continue;
        let ancestor=node.parent;
        while(!tree.nodes.has(ancestor.key))ancestor=ancestor.parent;
        const parent=tree.nodes.get(ancestor.key);
        const key=node.children||!rename?node.key:rename(node.key);
        const current=tree.nodes.get(key);
        if(current?.parent===parent)previous.set(parent,current);
        if(node.children||current||visible.has(node.key))continue;
        // The player may have created a folder with this title in 1.0.
        const target=parent.children.some(n=>n.title===key)?tree.root:parent;
        const entry={key,title:key,parent:target};
        const at=target.children.indexOf(previous.get(target))+1;
        target.children.splice(at,0,entry);
        tree.nodes.set(key,entry);
        previous.set(target,entry);
    }
    return tree.serialize();
}

// The two native editions have different declarations. A removed rule
// disappears from the shelf, but its built-in symbol stays in the save.
export function upgradeCreativeShelf(records,version,system){
    // The earlier five-field format has the macro dictionary at index 2.
    const verbs=system.length>=7?system[2]:[];
    const native=version==null&&records.includes('dR')&&!verbs.includes('Rising');
    if(!native&&version!==true)return records;
    let additions;
    if(native){
        const absent=system[1].includes('Q2R')?['dRising']:[...guidedRealRules];
        additions=absent.filter(name=>!records.includes(name));
        if(!additions.length)return records;
        records=[...records,...additions];
    }
    const tree=new RuleTree(records),root=tree.root;
    const folder=(parent,title)=>parent?.children.find(n=>n.children&&n.title===title);
    const numbers=folder(root,'#数系');
    if(native){
        // Folder titles are editable in 1.0. Follow the neighbouring
        // definitions if the player renamed the original pair of folders.
        const parent=tree.nodes.get('dR').parent;
        const real=folder(numbers,'#实数')??(tree.nodes.get('dR+')?.parent===parent?parent:null);
        if(!real||real===root)return records;
        for(const name of additions){
            if(real.children.some(n=>n.title===name))continue;
            const next=name==='dQ2R'?'dR+':name==='dRising'?'dCauchy2R':null;
            tree.move([name],real,real.children.find(n=>n.key===next));
        }
        return tree.serialize();
    }
    // The first guided creative version placed dRising just outside
    // #数系. Limit this repair to that version and that exact position.
    const real=folder(numbers,'#实数');
    if(!real)return records;
    const loose=root.children[root.children.indexOf(numbers)+1];
    const before=real.children.find(n=>n.key==='dCauchy2R');
    if(loose?.key!=='dRising'||!before)return records;
    tree.move(['dRising'],real,before);
    return tree.serialize();
}

export class RuleTree {
    constructor(records) {
        this.root = {key:ROOT, title:'规则库', children:[], parent:null};
        this.nodes = new Map([[ROOT, this.root]]);
        const folders=[this.root];
        const stack = [{folder:this.root, end:records.length}];
        records.forEach((value, index) => {
            while (stack.length > 1 && index >= stack.at(-1).end) stack.pop();
            const {folder:parent, end} = stack.at(-1);
            let node;
            if (isFolder(value)) {
                const [title, count, uuid, state] = value.slice(5).split('::');
                node = {key:'folder:'+uuid, uuid, title, state, children:[], count:Number(count), parent};
                folders.push(node);
                stack.push({folder:node, end:Math.min(end, index + 1 + node.count)});
            } else {
                node = {key:value, title:value, parent};
            }
            parent.children.push(node);
            this.nodes.set(node.key, node);
        });
        // The native span counts folder headers too. Readers want a count
        // of rules, independent of the number of folders containing them.
        for (const folder of folders.reverse()) {
            folder.ruleCount=folder.children.reduce((n,child)=>n+(child.ruleCount??1),0);
        }
    }

    path(node) {
        const path = [];
        while (node) { path.unshift(node); node = node.parent; }
        return path;
    }

    addFolder(parent, title) {
        this.checkName(parent, title);
        const uuid = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)),
            value => value.toString(16).padStart(8,'0')).join('');
        const folder = {key:'folder:'+uuid, uuid, title, state:'-', children:[], count:0, parent};
        parent.children.push(folder);
        this.nodes.set(folder.key, folder);
        return folder;
    }

    checkName(parent, title, except) {
        if (!title || title.includes('::') || title.includes('-(=)-')) throw Error('文件夹名不能为空，也不能包含存档分隔符。');
        if (parent.children.some(node => node !== except && node.title === title)) throw Error('这个目录里已有同名项目，请换一个名字。');
    }

    move(keys, parent, before) {
        if (!parent?.children || (before && before.parent !== parent)) throw Error('目标目录已更改，请重新选择。');
        const selected = new Set(keys);
        if ([...selected].some(key => !this.nodes.has(key))) throw Error('部分项目已更改，请重新选择。');
        if (this.path(parent).some(node => selected.has(node.key))) throw Error('文件夹不能移入自身或它的子目录。');
        // Map iteration follows the original preorder, including selections made backwards.
        const items = [...this.nodes.values()].filter(node => selected.has(node.key)
            && !this.path(node.parent).some(ancestor => selected.has(ancestor.key)));
        if (!items.length || items.includes(before)) return false;
        const siblings = new Set(parent.children.filter(node=>!items.includes(node)).map(node=>node.title));
        for (const item of items) {
            if (siblings.has(item.title)) throw Error('目标目录里有同名项目，所选项目仍在原处。');
            siblings.add(item.title);
        }
        for (const item of items) item.parent.children.splice(item.parent.children.indexOf(item), 1);
        parent.children.splice(before ? parent.children.indexOf(before) : parent.children.length, 0, ...items);
        for (const item of items) item.parent = parent;
        return true;
    }

    remove(node) {
        const siblings = node.parent.children;
        const children = node.children ?? [];
        siblings.splice(siblings.indexOf(node), 1, ...children);
        for (const child of children) child.parent = node.parent;
        this.nodes.delete(node.key);
    }

    serialize() {
        const records = [];
        const visit = node => {
            const index = records.push(node.title) - 1;
            if (!node.children) return;
            node.children.forEach(visit);
            node.count = records.length - index - 1;
            records[index] = '< f >'+node.title+'::'+node.count+'::'+node.uuid+'::'+node.state;
        };
        this.root.children.forEach(visit);
        return records;
    }
}

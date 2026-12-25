import {ASTParser} from './astparser.js';
import {typeAbbreviations} from './abbreviations.js';

const parser=new ASTParser();
const examples={
    'True':'true : True',
    'Bool':'0b : Bool',
    'Bool.ind':'ind_Bool (Lb:Bool.Bool) 1b 0b 0b ≡ 1b',
    'nat':'succ 0 ≡ 1',
    'nat.add':'add 2 3 ≡ 5',
    'S1':'base : S1',
    'S1.rec':'要把圆周映到自己，可以让 base 回到 base，loop 回到 loop。试写 rec_S1 base loop base。',
    'S1.ap_loop':'对 f = rec_S1 cb cl，ap_loop 给出 ap f loop 与 cl 之间的路径。',
    'eq':'refl true : eq true true',
    'eq.ap':'若 p:x=y，ap f p 的两端就是 f x 和 f y。',
    'eq.trans':'若 p:x=y，trans C p 会把 C x 的元素送进 C y。',
    'W':'写 sup 时先选根标签，再给一个函数，把每个孩子的位置送到对应的子树。',
    'Sum':'inl true : True + False',
    'nat.ind':'想定义自然数上的函数，先填 0 的结果，再说明怎样从第 n 项算出第 n+1 项。',
    'List':'cons 1 nil : List nat',
    'eqv':'先给函数，再分别给出左逆、右逆以及两条往返等式。',
    'Z':'pos 0 : Z',
    'I':'segI : 0I=1I'
};
const aliases={S1:'圆周 环路 圈',S2:'球面',W:'良基树',eq:'等词 路径 相等 运输',nat:'自然数',Z:'整数',
    I:'区间 端点',Sum:'和类型 析取',Prod:'积类型 数对 投影',List:'列表',True:'单位类型',False:'空类型',
    Bool:'布尔',ua:'单价 泛等',Trunc:'截断',Pushout:'推出',eqv:'等价',Sus:'悬挂'};
const kindNames={'类型':'类型','构造':'构造子','解构':'消去规则','计算':'计算律','定义':'定义'};
function element(name,text){
    const el=document.createElement(name);
    if(text)el.textContent=text;
    return el;
}

export class TypeRuleShelf{
    constructor(list){
        this.list=list;
        const tools=element('div');
        tools.className='type-rule-filter';
        this.search=element('input');this.search.type='search';
        this.search.placeholder='查类型、符号或公式';
        this.search.setAttribute('aria-label','查找类型规则');
        this.kind=element('select');this.kind.setAttribute('aria-label','筛选类型规则的用途');
        this.kind.add(new Option('所有用途',''));
        for(const [value,label] of Object.entries(kindNames))this.kind.add(new Option(label,value));
        tools.append(this.search,this.kind);
        const box=list.parentElement;
        box.parentElement.querySelector('.type-rule-filter')?.remove();
        box.before(tools);
        this.search.oninput=this.kind.onchange=()=>this.filter();
        this.groups=new Map();
        this.rows=[];
        this.visible=new Set();
        this.frame=0;
        this.formulas=new WeakMap();
        this.observer=new IntersectionObserver(entries=>{
            for(const {target,isIntersecting} of entries){
                if(isIntersecting)this.visible.add(target);
                else this.visible.delete(target);
            }
            this.schedule();
        }, {root:list.closest('.lane-scroll'),rootMargin:'100px 0px'});
    }
    schedule(){
        if(!this.frame&&this.visible.size)this.frame=requestAnimationFrame(()=>this.hydrate());
    }
    hydrate(){
        this.frame=0;
        const start=performance.now();
        for(const target of this.visible){
            this.visible.delete(target);
            const render=this.formulas.get(target);
            if(render&&target.isConnected&&!target.hidden&&target.closest('details').open){
                target.replaceChildren(render());
                this.observer.unobserve(target);
                this.formulas.delete(target);
            }
            if(performance.now()-start>=7)break;
        }
        this.schedule();
    }
    dispose(){
        cancelAnimationFrame(this.frame);
        this.frame=0;
        this.visible.clear();
        this.observer.disconnect();
    }
    openFamilies(){
        if(this.filtering)return this.previousOpen;
        return new Set([...this.groups].filter(([,group])=>group.details.open).map(([name])=>name));
    }
    reset(){
        this.dispose();
        this.formulas=new WeakMap();
        this.open=this.openFamilies();
        this.groups.clear();this.rows=[];
        this.lesson=null;
        this.lessonBar?.remove();
        this.lessonBar=null;
        this.empty=null;
    }
    group(rule){
        if(!this.groups.has(rule.prefix)){
            const details=element('details'),summary=element('summary',rule.prefix),body=element('div');
            details.className='type-rule-family';body.className='type-rule-entries';
            details.open=this.open.has(rule.prefix)||(!this.open.size&&!this.groups.size);
            details.append(summary,body);this.list.insertBefore(details,this.empty);
            this.groups.set(rule.prefix,{details,summary,body,examples:new Map()});
        }
        return this.groups.get(rule.prefix).body;
    }
    index(rule,render){
        const text=parser.stringify(rule.ast);
        const body=this.group(rule);
        const label=element('div',kindNames[rule.postfix]||rule.postfix);
        label.className='idx';
        label.style.width='30px';
        const formula=element('div',text);
        formula.className='val';
        // A rule family can hold several different names (e.g. W.nat
        // defines NW). Index the name actually displayed in this view.
        const head=rule.ast.nodes?.[0];
        if((rule.ast.type===':='||rule.ast.type===':')&&head?.type==='var'&&!rule.source){
            formula.dataset.builtin=head.name;
            formula.tabIndex=-1;
        }
        const name=formula.dataset.builtin;
        const description=rule.description??(Object.hasOwn(typeAbbreviations,name)?typeAbbreviations[name]:null);
        const reading=description?element('small',description):null;
        if(reading)body.append(reading);
        body.append(label,formula);
        const group=this.groups.get(rule.prefix);
        // Display one example for the actual rule that supplies its operation.
        if(examples[rule.id]&&!group.examples.has(rule.id)){
            const example=element('small',examples[rule.id]);
            group.examples.set(rule.id,example);
            group.details.insertBefore(example,group.body);
        }
        this.formulas.set(formula,render);
        this.observer.observe(formula);
        this.rows.push({group,id:rule.id,label,formula,reading,kind:rule.postfix,text:[rule.id,rule.prefix,rule.aliases??aliases[rule.prefix],label.textContent,text,
            rule.source,description,rule.example].join(' ').toLowerCase()});
        return this.rows.at(-1);
    }
    // Course definitions are ordinary notebook lines, never extra axioms.
    // Keep them in the same searchable index without replacing the system
    // signature or restarting a notebook replay each time the question changes.
    setLesson(lesson,definitions,render,insert){
        if(this.lesson===lesson)return;
        if(this.lesson){
            this.open=this.openFamilies();
            this.lessonBar.remove();
            this.rows=this.rows.filter(row=>{
                if(!row.formula.dataset.symbol)return true;
                this.observer.unobserve(row.formula);
                this.visible.delete(row.formula);
                this.formulas.delete(row.formula);
                row.reading?.remove();
                row.label.remove();
                row.formula.remove();
                return false;
            });
            for(const [name,{body,details}] of this.groups){
                if(body.childElementCount)continue;
                details.remove();
                this.groups.delete(name);
            }
        }
        this.lesson=lesson;
        if(lesson){
            const bar=this.lessonBar=element('div');
            bar.className='type-lesson-actions';
            const add=element('button','加入本题定义'),note=element('output');
            add.type='button';
            add.title='按依赖顺序补齐类型笔记中的 '+definitions.length+' 行定义，已有的相同行会复用。';
            add.onclick=()=>{
                try{
                    const {added,existing}=insert();
                    note.textContent=added?'已加入 '+added+' 行，已有 '+existing+' 行。':'笔记中已有全部定义。';
                }catch(error){note.textContent=error.message??String(error)}
            };
            bar.append(add,note);
            this.list.prepend(bar);
            for(const entry of definitions){
                const ast=parser.parse(entry.source);
                const row=this.index({...entry,ast},()=>render(ast));
                const {formula}=row;
                formula.dataset.symbol=entry.id;
                formula.tabIndex=-1;
                formula.title=entry.source;
            }
        }
        this.filter();
    }
    definitionRow(name,builtin){
        return this.rows.find(r=>r.formula.dataset[builtin?'builtin':'symbol']===name);
    }
    revealDefinition(row){
        if(row.formula.hidden){
            this.search.value=this.kind.value='';
            this.filter();
        }
        row.group.details.open=true;
        row.formula.focus({preventScroll:true});
        // Leave room for the lines above it to wrap as their previews load.
        row.formula.scrollIntoView({block:'center'});
        if(row.reading){
            row.reading.scrollIntoView({block:'nearest'});
            row.formula.scrollIntoView({block:'nearest'});
        }
        return true;
    }
    filter(){
        const term=this.search.value.trim().toLowerCase(),kind=this.kind.value;
        const filtering=!!(term||kind);
        if(filtering&&!this.filtering)this.previousOpen=this.openFamilies();
        const counts=new Map();
        const visibleIds=new Set();
        for(const row of this.rows){
            const visible=(!kind||kind===row.kind)&&(!term||row.text.includes(term));
            row.label.hidden=row.formula.hidden=!visible;
            if(row.reading)row.reading.hidden=!visible;
            if(visible){counts.set(row.group,(counts.get(row.group)||0)+1);visibleIds.add(row.id)}
        }
        for(const [name,group] of this.groups){
            const n=counts.get(group)||0;
            group.details.hidden=!n;group.summary.textContent=name+' · '+n;
            for(const [id,example] of group.examples)example.hidden=!visibleIds.has(id);
            if(filtering&&n)group.details.open=true;
            else if(!filtering&&this.filtering)group.details.open=this.previousOpen?.has(name)??false;
        }
        if(!this.empty){
            this.empty=element('p','没有符合条件的已解锁规则。');this.list.append(this.empty);
        }
        this.empty.hidden=!!counts.size;
        this.filtering=filtering;
    }
}

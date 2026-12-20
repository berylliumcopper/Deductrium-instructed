import {Proof} from './proof.mjs';
import {ASTParser} from '../../guided/engine/fs/astparser.js';

// Deducing under a stack of quantifiers can rebuild all earlier macros. Prove
// each local implication with its imported theorems as explicit hypotheses.
// Immediately discharge the hypotheses with actual, already proved statements.
// A later table reads the resulting closed formula using a4 and modus ponens.
export function closeWorksheets(q,src) {
    const line=q.sourceLine, a=new ASTParser(),parse=x=>a.parse(x),out=x=>a.stringifyTight(x);
    const p=new Proof(q,src[0].tools.flat());
    const last='bookNumber'+line;
    const lookup=Object.fromEntries(src.slice(0,-1).map(s=>[s.commands.at(-1).slice(2),s]));
    const bind=(vars,f)=>[...vars].reduceRight((t,v)=>'V'+v+':('+t+')',f);
    const imply=(h,c)=>h.reduceRight((t,x)=>'('+x+')>('+t+')',c);
    const group=h=>h.map(x=>'('+x+')').join('&');
    const term=s=>out(parse(s));
    function letters(t,b=[]){
     if(!t.nodes)return /^[a-z]$/.test(t.name)&&!b.includes(t.name)?[t.name]:[];
     if(['V','E','E!','{|','|}'].includes(t.name))b=b.concat(t.nodes[0].name);
     return t.nodes.flatMap(x=>letters(x,b));
    }
    const table={};
    // Instantiate schema letters only at their own concrete variables. The only
    // source #nf annotations here are pairs of distinct single letters.
    function concrete(s){
     return s.replace(/\$(\w+)/g,'$1').replace(/#nf\((\w+),(\w+)\)/g,(m,x,y)=>{
       if(!/^[a-z]$/.test(x)||!/^[a-z]$/.test(y)||x===y)throw Error(m);
       return x;
     });
    }
    for(const [name,s] of Object.entries(lookup)){
     let str=s.results.at(-1).slice(3);
     const schema=[...new Set(str.match(/\$\w+/g)||[])];
     const raw=parse(str);
     const ground=concrete(str);
     const d=parse(ground),hs=d.nodes[0].nodes.map(out),goal=out(d.nodes[1].nodes[0]);
     const quant=[...new Set([...schema.map(v=>v.slice(1)),...letters(d)])].join('');
     table[name]={quant,schema,raw,hs,goal,closed:term(bind(quant,imply(hs,goal)))};
    }
    const closedNames=new Map();
    lookup[last]=src.at(-1);
    const count=n=>['零','一','两','三','四','五','六','七','八','九','十','十一','十二'][n]||String(n);
    function closeText(name,n,order,idx){
     const d=lookup[name+'Direct'],{title}=lookup[name];
     const names=[...order].join('、');
     // The draft also specializes the theorem. The closed worksheet ends
     // at the universal statement, before any specialization takes place.
     if(d&&!idx&&order&&n)return [title,'把 '+name+'Given 的局部条件移到箭头左边，对 '+names+' 作全称概括。'+
         (n>1?'再把合取拆成'+count(n)+'个依次使用的条件。':'')+'以后引用时按这个顺序代入。'];
     const act=n>1?'把最后一项合取拆成'+count(n)+'个依次使用的条件，':n?'把最后一个前提写到箭头左边，':'';
     if(!n&&!order)return ['应用已经证明的引理', '逐一给出上一表引用的全称命题，得到「'+title+'」的无条件形式。'];
     return order?['概括「'+title+'」中的变量',act+'对 '+names+' 作全称概括。以后按这个顺序代入'+(n?'，再逐项给出所需的前提。':'。')]:['把「'+title+'」写成蕴涵',act+'以后用 mp 代入。'];
    }
    function match(pat,actual,subst){
     if(pat.name==='#nf')return match(pat.nodes[0],actual,subst);
     if(pat.name.startsWith('$')){subst[pat.name]=out(actual);return;}
     if(pat.name!==actual.name)throw Error('match '+out(pat)+' / '+out(actual));
     pat.nodes?.forEach((n,i)=>match(n,actual.nodes[i],subst));
    }
    function removeScope(x,depth){
     for(let i=0;i<depth;i++)x=x.nodes[1];
     return x;
    }
    function plan(name){
     const direct=lookup[name+"Direct"],s=direct||lookup[name],info=table[name];
     const imports=new Map(),ground=name===last?x=>x:concrete;
     const rows=s.commands.map((c,i)=>{
      const [op,id,...params]=ground(c).split(' ');
      if(op!=='d')return;
      const expected=parse(ground(s.results[i]));
      const hit=id.match(/^([vc]*)(>*)(b[A-Z]\w*)$/);
      if(!hit)return {id,params,expected};
      let [,scope,arrows,base]=hit;
      const dep=table[base],n=dep.hs.length-arrows.length;
      const refs=params.slice(0,n).map(Number);
      let kept='';
      if(!n&&arrows){
         const len=dep.quant.length;
         for(let k=Math.min(len,params.length);k>0;k--){
            const suffix=params.slice(-k).join('');
            if(scope.endsWith('v'.repeat(k))&&suffix.length===k&&[...suffix].every(v=>dep.quant.includes(v))){kept=suffix;break;}
         }
         scope=scope.slice(0,scope.length-kept.length);
      }
      const lead=[...dep.quant].filter(v=>!kept.includes(v)).join('');
      const order=lead+kept,key=base+'_'+order;
      const formula=term(bind(order,imply(dep.hs,dep.goal)));
      if(!imports.has(key))imports.set(key,{base,order,formula,key});
      const subst={};
      if(dep.schema.length)refs.forEach((r,j)=>match(dep.raw.nodes[0].nodes[j],removeScope(parse(ground(s.results[r])),scope.length),subst));
      if(dep.schema.length&&!arrows)match(dep.raw.nodes[1].nodes[0],removeScope(expected,scope.length),subst);
      const terms=[...lead].map(v=>subst['$'+v]??v);
      return {id,expected,scope,refs,key,terms,order};
     });
     return {name,direct:!!direct,rows,imports:[...imports.values()],...info};
    }
    const plans=src.slice(0,-1).filter(t=>!t.commands.at(-1).endsWith("Direct")).map(t=>plan(t.commands.at(-1).slice(2)));
    const finish=plan(last),orders={};
    for(const t of [...plans,finish])for(const {base,order} of t.imports)(orders[base]??=new Set()).add(order);
    let largestSplit=2;
    // The propositional pack already has (A & B → Z) ⊢ (A → B → Z).
    // Peel off the rightmost condition, then reuse the previous split.
    function splitRule(n){return n===2?'.&m1':'bSplit'+n;}
    function ensureSplit(n){
        while(largestSplit<n){
            const k=++largestSplit;
            const h=Array.from({length:k},(_,i)=>'$H'+i);
            const why=k===3
                ?'命题逻辑定理包的 .&m1 把 (A∧B)→C 写成 A→(B→C)。先把 A∧B 看作一个整体，将 ((A∧B)∧C)→Z 拆成 (A∧B)→(C→Z)。再拆一次就得到 A→(B→(C→Z))。'
                :'先用 .&m1 分出最右边的 '+h.at(-1)+'，它和结论一起组成新的后件。左边剩下'+count(k-1)+'个条件，交给 '+splitRule(k-1)+'，以后就能从左到右逐条提供这些条件。';
            p.sheet(splitRule(k),'依次使用合取中的'+count(k)+'个条件',why,
                [imply([group(h)],'$Z')],imply(h,'$Z'),
                f=>p.use(splitRule(k-1),p.use('.&m1',f)));
        }
    }
    function derive(rows,old,refs){
        const memo=new Map();
        function reuse(id,ref,term){
          const key=[id,ref.index,typeof term==='string'?term:out(term)].join(' ');
          if(!memo.has(key))memo.set(key,p.step(id,[ref],term));
          return memo.get(key);
        }
        for(const [i,row] of rows.entries()){
          if(!row)continue;
          const {id,params,expected,scope,terms}=row;
          let r;
          if(scope===undefined){
            const rule=p.gui.getDeduction(id);
            if(!rule)throw Error(id);
            const m=rule.conditions.length;
            r=p.step(id,params.slice(0,m).map(j=>old[j]),...params.slice(m));
          }else{
            let ast=expected,pre='';
            r=refs[row.key];
            for(let j=1;j<terms.length;j++)if(terms.slice(0,j).some(x=>x.includes("$")||x.includes(row.order[j])))r=p.step('v'.repeat(j)+'.Vcn',[r],'#b'+j);
            for(const ch of scope){
              r=reuse(pre+(ch==='v'?'<a6':'<a1'),r,ast.nodes[0]);
              ast=ast.nodes[1]; pre+=ch;
            }
            for(const arg of terms)r=reuse(scope+'<a4',r,arg);
            for(const j of row.refs)r=p.step(scope+'mp',[r,old[j]]);
          }
          old[i]=p.check(r,expected);
        }
        return old.at(-1);
    }
    function prove(t){
     const {name,rows,hs,goal,quant,imports}=t;
     const n=hs.length,proof=name+'Given';
     ensureSplit(n);
     const inputs=imports.map(x=>x.formula);
     const source=lookup[name+(t.direct?'Direct':'')];
     let note=source.why;
     if(name==='bZtest')note+='后面把已证的全称式列在每张表的开头，方便在局部假设下代入。紧接着的表会用各自的证明逐项补齐这些前提。';
     if(name==='bGroupTriple'&&note.includes('bGroupExact'))note+='这里用的是 bGroupExact 的全称式。';
     p.sheet(proof,source.title,note,[...inputs,...(n?[group(hs)]:[])],goal,(...args)=>{
        const old=n?t.direct?[args.pop()]:p.split(args.pop(),n):[];
        const refs=Object.fromEntries(imports.map((x,i)=>[x.key,args[i]]));
        return derive(rows,old,refs);

     });

     if(!n&&!quant&&!imports.length){
       closedNames.set(name+'_',proof);return;
     }
     let idx=0;
     for(const order of orders[name]||[quant]){
       const key=name+'_'+order,closed=term(bind(order,imply(hs,goal))),final=name+(order?'ForAll'+order.toUpperCase():'Implies');
       p.sheet(final,...closeText(name,n,order,idx++),[],closed,()=>{
         const args=imports.map(s=>p.ax(closedNames.get(s.key)));
         if(!n&&!order)return p.use(proof,...args);
         const vs='v'.repeat(order.length),xs=[...order];
         const lifted=args.map(r=>{
            let prefix='';
            for(const x of xs){r=p.step(prefix+'<a6',[r],x);prefix+='v'}
            return r;
         });
         const rule=vs+(n?'>':'')+proof;
         const body=p.step(rule,lifted,...(lifted.length?[]:xs));
         return n<2?body:p.step(vs+splitRule(n),[body]);
       });
       closedNames.set(key,final);
     }

    }
    for(const t of plans){
     try{prove(t)}catch(e){throw Error(line+' / '+t.name+' / '+e,{cause:e});}
    }
    const tail=src.at(-1);
    p.finish(tail.title,tail.why,(...args)=>{
     const env=Object.fromEntries(finish.imports.map(s=>[s.key,p.ax(closedNames.get(s.key))]));
     return derive(finish.rows,args,env);
    });
    p.sections[0].tools=src[0].tools;
    return p.sections;
}

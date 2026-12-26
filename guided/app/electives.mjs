import {domains,offers,electives,electiveById,missing} from '../optional/model.mjs';
import {offerAfter,sectionDomain} from '../optional/reading-order.mjs';
import {kitRules} from '../engine/algebra/kit.js';
import {mass} from './mass.mjs';
import {illustrationShelf} from '../optional/illustrations.mjs';

const examples={N:'(a+b)*(a+b)=a*a+2*a*b+b*b',Z:'(a+b)*(a-b)=a*a-b*b',
    Q:'a+k*(b-a)=(1q-k)*a+k*b',R:'(x+y)*z=x*z+y*z'};
const lawTitles={
    SuccCancel:'消去两边的后继',SuccCong:'对相等的数取后继',SuccIff:'两个数相等当且仅当它们的后继相等',
    AddCong:'用相等的数替换加数',MulCong:'用相等的数替换因子',SuccAdd:'把加数的后继移到和上',
    Pred:'非零自然数有前驱',SuccMul:'一个因子加一，乘积增加另一个因子',CancelRight:'消去右边相同的加数',
    SumZero:'和为零时两个加数都为零',ProdZero:'与后继相乘得零',ProdNonzero:'两个非零数的积非零',MulCancel:'消去相同的后继因子',
    Zero:'零属于本数系',One:'一属于本数系',Add:'加法封闭性',Mul:'乘法封闭性',Sub:'减法封闭性',
    AddComm:'加法交换律',MulComm:'乘法交换律',AddAssoc:'加法结合律',MulAssoc:'乘法结合律',
    Dist:'乘法对加法的左分配律',DistRight:'乘法对加法的右分配律',
    ZeroAdd:'零加一个数',ZeroMul:'零乘一个数',OneMul:'一乘一个数',Double:'同数相加等于它的两倍',
    Restore:'把减数加回差中',Cancel:'消去左边相同的加数',Neg:'一个数与其相反数之和为零',
    SubNeg:'减去一个数等于加上它的相反数',Self:'一个数减去自身得零'
};
const two={N:'2',Z:'+2',Q:'2q',R:'2r'};
export function optionalReader({$,make,button,append,clear,showDialog,showSheet,closeSheet,busy,toast,
    rpc,update,status,select,byLine,current,last,mobilePane,download,presentLayer,toolLink,
    list,card,conditionBlock,conditionLine,proofLink,unlockCard}){
    const demos=illustrationShelf();
    const state=()=>status().optional;
    const enabled=()=>!!state()?.enabled;
    const passed=q=>state().passed.includes(q.id);
    const ready=q=>!missing(q,state()).length;
    const freeClaim=o=>o.id==='kitN'&&state().naturalClaim;
    const offerStatus=o=>state().owned.includes(o.id)?'已取得':freeClaim(o)?'可直接领取':mass(o.price);
    const notice=(box,text)=>{box.textContent=text;box.setAttribute('role','status')};
    const jump=q=>{closeSheet(false);select(q)};
    const item=id=>typeof id==='number'?byLine.get(id):electiveById.get(id)??offers.find(o=>o.id===id);
    const drafts={};
    let lastDomain='N';
    const nav=()=>make('div',null,'extra-actions');
    function settings(){
        $('optional-switch').setAttribute('aria-checked',String(enabled()));
        $('open-extras').hidden=!enabled();
    }
    async function toggle(on){
        const note=on?$('optional-note'):$('save-result');
        try{
            await update(await rpc('setOption',{enabled:on}));
            settings();
            $('optional-warning').close();
            $('save-result').textContent='选修课与数系工具'+(on?'已开启，可从目录进入。':'已关闭。');
        }catch(error){notice(note,error.message)}
    }
    $('optional-switch').onclick=()=>{
        if(enabled())return busy(()=>toggle(false));
        $('optional-note').textContent='';
        showDialog('optional-warning');
    };
    $('optional-cancel').onclick=()=>$('optional-warning').close();
    $('optional-confirm').onclick=()=>busy(()=>toggle(true));
    $('optional-backup').onclick=()=>busy(async()=>{
        await download(true);$('optional-note').textContent='已生成完整备份。';
    });
    $('open-extras').onclick=()=>{$('save-dialog').close();open()};
    function conditionRows(record,fold=false){
        const ids=missing(record,state());
        const rows=[],required=[];
        for(const id of record.requires){
            const q=item(id);
            if(!q.domain){required.push(q);continue}
            const name=button(q.title,()=>openOffer(q),'pack-source route-link');
            rows.push(conditionLine('取得「',name,'」',state().owned.includes(id)?' · 已取得':''));
        }
        // Access in creative mode says nothing about completion. Use the
        // book's current proof status for both mandatory and alternative rows.
        const proofs=required.map(q=>proofLink(q.sourceLine));
        if(fold&&required.length>3){
            const done=required.filter(q=>state().lines.includes(q.sourceLine)||passed(q)).length;
            const title='以下练习须全部通过 · 已通过 '+done+' / '+required.length+' 题';
            rows.push(append(make('details',null,'gate-exercises'),make('summary',title),...proofs));
        }else{
            if(required.length>1)rows.push(conditionLine('以下练习须全部通过'));
            rows.push(...proofs);
        }
        if(record.any?.length)rows.push(conditionLine('通过任一项'),...record.any.map(id=>proofLink(item(id).sourceLine)));
        const tools=record.statementTools?.filter(id=>ids.includes(id));
        if(tools?.length)rows.push(conditionLine('题面还需要'),...tools.map(toolLink));
        return rows;
    }
    function links(parent,record){
        const rows=conditionRows(record);
        if(rows.length)parent.append(conditionBlock(...rows));
    }
    function draw(domain){
        const host=clear('optional-content'),bar=make('div',null,'filters');
        const courses=button('选修与资格练习',()=>open(null));
        courses.setAttribute('aria-pressed',String(!domain));
        bar.append(courses);
        for(const d of Object.keys(domains)){
            const b=button(domains[d],()=>open(d));
            b.setAttribute('aria-pressed',String(domain===d));
            b.dataset.domain=d;bar.append(b);
        }
        host.append(bar);
        if(domain)algebra(host,domain);
        else list(host);
    }
    function open(domain){
        if(!enabled())return;
        draw(domain);
        showSheet('optional-sheet');
    }
    function openOffer(offer,name){
        open(offer.domain);
        const section=$('optional-content').querySelector('[data-offer="'+offer.id+'"]');
        const node=name&&[...section.querySelectorAll('[data-entry]')].find(n=>n.dataset.entry===name)||section;
        const details=node.closest('details');
        if(details)details.open=true;
        node.tabIndex=-1;node.focus({preventScroll:true});node.scrollIntoView({block:'center'});
    }
    function refresh(){
        const sheet=$('optional-sheet');
        const selected=sheet.querySelector('[data-domain][aria-pressed=true]');
        const y=sheet.scrollTop;
        const opened=selected?[...sheet.querySelectorAll('details')].map(d=>d.open):[];
        draw(selected?.dataset.domain);
        if(selected)sheet.querySelectorAll('details').forEach((d,i)=>{d.open=!!opened[i]});
        sheet.scrollTop=y;
    }
    function search(host,term,limit,category='all'){
        if(!enabled()||!['all','rules','packs','routes'].includes(category))return 0;
        let count=0;
        const s=state(),matches=(...words)=>words.some(word=>word?.toLowerCase().includes(term));
        for(const offer of offers){
            const {domain:d,id,title,poly}=offer;
            const aliases=s.library?.kits[d];
            const found=[];
            if(term){
                if(poly){
                    for(const row of s.library?.polys||[]){
                        if(row.domain===d&&matches(row.name,row.equation,row.target))
                            found.push([row.name,row.name+' · '+row.equation]);
                    }
                }else for(const rule of kitRules(d)){
                    const name=aliases?.[rule.name]??rule.name,label=lawTitles[rule.law];
                    if(matches(name,rule.name,label,rule.formula))found.push([name,label+' · '+name]);
                }
            }
            const requirements=category==='routes'?[...offer.requires,...(offer.any??[])].map(key=>item(key).title):[];
            if(!found.length&&(category==='rules'||!matches(id,title,domains[d]+'运算律与化简',
                poly?'poly '+d:'定理包 大礼包',poly?title+'器':title,...requirements)))continue;
            if(++count>limit)continue;
            const card=make('details',null,'ref-card');
            card.dataset.searchOffer=id;
            card.open=!!term&&found.length<=4;
            card.append(make('summary',title+' · '+offerStatus(offer)));
            for(const [name,label] of found)card.append(button(label,()=>openOffer(offer,name),'route-link'));
            card.append(button(s.owned.includes(id)?'打开'+title:'查看取得条件',()=>openOffer(offer),'route-link'));
            host.append(card);
        }
        return count;
    }
    function navigation(host){
        if(!enabled())return;
        const box=make('div',null,'filters');
        box.append(button('选修与资格练习 · '+electives.filter(passed).length+' / '+electives.length,()=>open(null)));
        box.append(button('运算律与化简',()=>open(lastDomain)));
        const q=electiveById.get(last());
        if(q&&q!==current())box.append(button('继续 · '+q.title,()=>jump(q)));
        host.append(box);
    }
    function sectionTools(parent,section){
        const domain=sectionDomain[section];
        if(!enabled()||!domain)return;
        const link=button(domains[domain]+' · 运算律与化简',()=>open(domain),'anchor-btn');
        link.dataset.domain=domain;
        parent.append(link);
    }
    // Only the original kit payment changes the amount reserved for the base course.
    function shortfall(o){
        const reserve=o.id==='kitN'?0:state().reserve;
        return Math.round(10*(o.price+reserve-status().amount))/10;
    }
    function offerNotes(q,filtered=false){
        if(!enabled())return [];
        const id=offerAfter.get(q.option?q.id:q.sourceLine);
        if(!id)return [];
        const o=item(id),owned=state().owned.includes(id),gap=shortfall(o);
        if(filtered&&(owned||!ready(o)))return [];
        const label=owned?'已解锁':!ready(o)?'未解锁':gap>0?'还差 '+mass(gap):'可购买';
        const contents=append(make('div',null,'unlock-contents'),make('span','解锁内容','contents-label'),
            make('span',o.poly?'poly '+o.domain:kitRules(o.domain).length+' 条运算律','unlock-items'));
        const price=conditionLine(owned?'购买条件（无需再付费）':'满足以下条件后支付 '+mass(o.price));
        const conditions=conditionBlock(price,...conditionRows(o,true));
        const note=unlockCard(o.title,label,()=>openOffer(o),conditions,contents);
        note.dataset.offer=id;
        note.append(make('small',o.poly?'用运算律证明多项式等式，将结果存为可复用的定理。':
            '可在推理层直接引用加法交换律、乘法分配律等定理。','unlock-purpose'));
        return [note];
    }
    function invoke(parent,name){
        const b=button('填入 d '+name,()=>busy(async()=>{
            await rpc('extraRule',{name});await presentLayer('fs');closeSheet(false);mobilePane(true);
            toast('已送到推理层。若输入栏仍有命令，请核对后按回车。');
        }));
        b.dataset.rule=name;parent.append(b);
    }
    function algebra(host,d){
        lastDomain=d;
        const s=state();
        const [kit,poly]=offers.filter(o=>o.domain===d);
        const balance=s.creative?'创造模式可直接使用。':'余额 '+mass(status().amount)+'，其中 '+mass(s.reserve)+' 需留给原课后续的收费入口。';
        host.append(make('p',balance));
        const owned=o=>s.owned.includes(o.id);
        for(const o of [kit,poly]){
            const box=make('section',null,'extra-card');
            box.dataset.offer=o.id;
            box.append(make('h3',o.title+' · '+offerStatus(o)));
            box.append(make('p',o.poly
                ?'想把几步运算合成一条可复用的定理，可以交给化简器。写出等式的两边，它会尝试用'+domains[d]+'运算律包推导这个等式。'
                :'包里的每条运算律都可单独引用。例如要交换两个加数，展开规则列表，找到「加法交换律」，就能查看公式和推理层的命令名。'));
            if(!owned(o)){
                const claim=freeClaim(o);
                if(!claim)links(box,o);
                if(ready(o)){
                    const note=make('output');
                    const left=Math.round(10*(status().amount-(claim?0:o.price)))/10,gap=shortfall(o);
                    box.append(make('small',claim?'存档中已开通原版入口，无需再次付款。':
                        gap>0?'余额还差 '+mass(gap)+'。':'支付后余 '+mass(left)+'。'));
                    const purchase=button(claim?'领取运算律包':'支付 '+mass(o.price)+' 取得',()=>busy(async()=>{
                        try{await update(await rpc('buyExtra',{id:o.id}));openOffer(o)}
                        catch(error){notice(note,error.message)}
                    }),'primary');
                    purchase.disabled=!claim&&gap>0;
                    append(box,purchase,note);
                }
            }
            if(!o.poly){
                if(d==='N')box.append(make('p','沿用原有的 23 条规则，另加 x+x=2*x。已买过原包的玩家可直接补入这一条。'));
                const rules=kitRules(d),detail=make('details');
                const aliases=s.library?.kits[d];
                if(owned(o)&&!aliases)box.append(button('放入规则库',()=>busy(async()=>{
                    await update(await rpc('buyExtra',{id:o.id}));open(d);
                })));
                const how=append(make('details'),make('summary','怎样用加法交换律'));
                const comm=rules.find(rule=>rule.law==='AddComm').name;
                const command='d '+(aliases?.[comm]??comm);
                if(d==='N'){
                    append(how,make('p','规则中的 $x、$y 留给你填入两个数。把 5 和 7 代进去，在推理层输入下面一行。'),
                        make('code',command+' 5 7'),make('p','得到 5@N>7@N>5+7=7+5。这里的 > 表示蕴涵。另有 5@N 和 7@N 的证明时，依次用两次 mp 才得到 5+7=7+5。'));
                }else{
                    append(how,make('p','下面三行从空表开始。第一行引用对所有 x、y 成立的定理，后两行用 <a4 把 x 换成 i、y 换成 j。'),
                        make('code',command+'\nd <a4 0 i\nd <a4 1 j'),
                        make('p','得到 i@'+d+'>j@'+d+'>i+j=j+i。若已有 i@'+d+' 和 j@'+d+' 的证明，按这个顺序用两次 mp，便得到 i+j=j+i。'));
                }
                box.append(how);
                detail.append(make('summary','查看 '+rules.length+' 条规则'));
                for(const rule of rules){
                    const name=aliases?.[rule.name]??rule.name;
                    const label=make('small',lawTitles[rule.law]+' · '+name);
                    label.dataset.entry=name;
                    append(detail,label,make('code',rule.formula));
                    if(rule.portable===false)detail.append(make('small','只在导学版可用。经过原版转存后仍可恢复。'));
                    if(owned(o)&&(aliases||rule.builtin))invoke(detail,name);
                }
                box.append(detail);
            }else{
                if(owned(kit)&&o.requires.some(id=>electiveById.has(id))){
                    const q=electiveById.get(o.requires.at(-1));
                    box.append(make('p','资格练习免费，不发奖金。用刚取得的运算律亲手完成一次推导。'),card(q));
                }
                if(owned(o))calculator(box,d);
                else box.append(make('p','例如，先分配再交换因子，就能证明下面的式子。'),make('code','a*(b+c)=b*a+c*a'));
                const example=append(make('details'),make('summary','生成的定理有哪些前提？'));
                append(example,make('p','输入 x+x='+two[d]+'*x。化简器给字母加上全称量词，按出现顺序列出所属条件。在这里得到'),
                    make('code','Vx:(x@'+d+'>x+x='+two[d]+'*x)'),
                    make('p','同数相加的规则本身就带有 '+two[d]+'，因此不用单独证明它属于'+domains[d]+'。用别的数代替运算律里的字母时，数字也要保留相应的条件。'));
                if(d==='N')example.append(make('p','例如 5+7=7+5 得到 5@N>7@N>5+7=7+5。只想算出 5+7=12 时，取得 natop 后用 d .5+7。'));
                box.append(example);
            }
            host.append(box);
        }
    }
    function calculator(box,d){
        const s=state(),form=make('form'),input=make('input'),result=make('output');
        const run=button('生成定理',null,'primary'),cancel=button('停止',()=>{
            $('engine').contentWindow.postMessage({source:'guided-book',action:'cancelAlgebra'},location.origin);
        });
        run.type='submit';cancel.type='button';cancel.hidden=true;
        input.value=drafts[d]??examples[d];input.maxLength=512;input.spellcheck=false;
        input.oninput=()=>drafts[d]=input.value;input.setAttribute('aria-label',domains[d]+'多项式等式');
        const numeric=d==='N'?'natop':d==='Z'?'dZop':null;
        const note=numeric&&(s.creative||s.computers.includes(d))
            ?'可用 '+numeric+' 合并系数，例如 '+(d==='N'?'5*x+7*x=12*x。':'+5*x++7*x=+12*x。中间的两个加号，一个表示相加，一个是 +7 的正号。')
            :numeric?'取得 '+numeric+' 后还可合并具体的数字系数。':'可以把数字代入运算律。这里不计算一般的数字加减乘。';
        append(form,make('p','填一个等式。'+(d==='N'?'可用加、乘。':'可用加、减、乘。')+'乘法写 *，平方写 a*a。'+(d==='N'?'':'数字 2 写作 '+two[d]+'。')+note),
            input,append(nav(),run,cancel),result,
            make('small','点「生成定理」后，在下方找到定理名，点「填入」引用。也可以直接在推理层输入一行命令，生成并在当前表引用。例如'),
            make('code','poly '+d+' '+examples[d]));
        form.onsubmit=e=>{
            e.preventDefault();busy(async()=>{
                const equation=input.value;
                run.disabled=input.disabled=true;cancel.hidden=false;
                notice(result,'正在生成并核验推导…');
                try{
                    const value=await rpc('polynomial',{domain:d,equation});
                    await update(value.status);
                    await presentLayer('fs');
                    if(form.isConnected&&!$('optional-sheet').hidden){
                        open(d);
                        const panel=$('optional-content');
                        const node=panel.querySelector('[data-rule="'+value.record.name+'"]');
                        notice(panel.querySelector('form output'),value.record.name+' 已在规则库，耗时 '+value.ms+' ms。');
                        // A repeated request can refer to a result several screens down.
                        // Bring the whole result back to the form, with its use button.
                        const row=node.closest('.extra-result');
                        row.parentElement.querySelector('form').after(row);
                        node.focus({preventScroll:true});
                        node.scrollIntoView({block:'nearest'});
                    }
                }catch(error){notice(result,error.message)}
                finally{run.disabled=input.disabled=false;cancel.hidden=true}
            });
        };
        box.append(form);
        for(const record of (s.library?.polys||[]).filter(r=>r.domain===d).reverse()){
            const row=make('div',null,'extra-result');
            row.dataset.entry=record.name;
            append(row,make('strong',record.name),make('small','推导共 '+record.steps+' 步'),make('code',record.target));
            if(record.portable===false)row.append(make('small','原版的实数定义不同。这条证明随档保留，回到导学版后可继续使用。'));
            invoke(row,record.name);box.append(row);
        }
    }
    function lesson(box,q){
        demos.append(box,q.id,'statement');
        if(!ready(q))links(box,q);
        else if(q.requires.length){
            const prior=append(make('details'),make('summary','回看前置练习与工具'));
            links(prior,q);box.append(prior);
        }
        if(q.id==='opt.poly.give')box.append(make('small','此题会检查交卷项及其引用的定义。直接或间接使用 LEM 都不能通过。'));
    }
    return {enabled,settings,ready,lesson,links,navigation,open,refresh,sectionTools,offerNotes,demos,search};
}

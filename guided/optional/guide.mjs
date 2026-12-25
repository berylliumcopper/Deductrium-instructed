import {appendNotation,appendHelpers,notation} from './notation.mjs';
import {illustrationShelf} from './illustrations.mjs';
import {gameChapter,gameGroupFor,gameSections} from './game-chapter.mjs';
import {chapters} from '../course/library.mjs';
import {indexSection,indexQuestion,locateQuestion,adjacentQuestions,rememberCitation,restoreBookmark,citationBar} from '../app/guide-navigation.mjs';
import {readingOrder as guideOrder,unitFor} from './reading-order.mjs';
import {suffix} from '../mode.mjs';
import {mass} from '../app/mass.mjs';
import {electiveById as byId, offers} from './model.mjs';
import {individualTitle,cardForTool} from '../course/unlock-cards.mjs';
import {packById} from '../course/pack-access.mjs';
import {allTolls} from '../course/economy.mjs';
import {lessonFor as fsLesson,sections as fsSections} from '../content/logic/fs.mjs';
import {lessonFor as ttLesson,sections as ttSections} from '../content/types/tt.mjs';

const catalog=await fetch(new URL('../data/catalog.json',import.meta.url)).then(r=>r.json());
const nativeTitles=new Map(catalog.map(q=>[q.sourceLine,(fsLesson(q)??ttLesson(q)).title]));
const demos=illustrationShelf();
const sections=new Map([...fsSections,...ttSections,...gameSections].map(s=>[s.id,s]));
const section=q=>sections.get(unitFor.get(q.id).section);
const chapterById=new Map([...chapters,gameChapter].map(c=>[c.id,c]));
const $ = id => document.getElementById(id);
const article = $('solution');
const opened = new Set();
const course = 'index.html' + suffix;
const back = document.querySelector('.return');
document.querySelector('.brand').href = course;
function node(tag, content, className) {
    const el = document.createElement(tag);
    if (content != null) el.textContent = content;
    if (className) el.className = className;
    return el;
}
function link(text, href) {
    const el = node('a', text);
    el.href = href;
    return el;
}
function current() {
    return byId.get(location.hash.slice(1)) ?? guideOrder[0];
}
function displayIndex() {
    const filter = $('find').value.trim().toLowerCase();
    const chapter = $('chapter').value;
    const list = $('index');
    list.replaceChildren();
    let count=0,active,group,previous;
    for (const q of guideOrder) {
        const s=section(q),unit=unitFor.get(q.id),part=gameGroupFor.get(q.id)??unit;
        if(chapter&&chapter!==s.chapter)continue;
        if(filter&&![s.title,unit.title,part?.title,q.intro,q.title,q.target,...(notation(q)?.rows.keys()??[])]
            .join(' ').toLowerCase().includes(filter))continue;
        if(s!==active){
            group=indexSection(list,s.title,Boolean(filter));
            active=s;
        }
        if(part&&part!==previous)group.append(node('h3',part.title));
        previous=part;
        indexQuestion(group,link(q.title,'#'+q.id),q===current());
        count++;
    }
    $('count').textContent = count?'找到 '+count+' 题':'没有找到题目，可以试试公式里的一个符号。';
}
function fold(label, open = false) {
    const box = node('details', null, 'proof-part');
    box.open = open;
    box.append(node('summary',label));
    return box;
}
function paragraph(target, text) {
    for (const line of text.split('\n')) target.append(node('p',line));
}
function commands(parent, lines, label = '复制本段', formula) {
    const text = formula??lines.join('\n');
    const code = node('pre',lines.join('\n'),formula?'target':'step-code');
    const button = node('button',label,'copy');
    const status = node('span','','copy-result');
    status.setAttribute('role','status');
    button.onclick = async () => {
        try {
            await navigator.clipboard.writeText(text);
            status.textContent = '已复制';
        } catch {
            if(formula)code.textContent=formula;
            const range = new Range();
            range.selectNodeContents(code);
            const selection = getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            status.textContent = '已选中，请手动复制';
        }
    };
    parent.append(code,button,status);
}
function priorNotes(parent, q, answer, borrowed) {
    const classic = q.kind === 'p';
    const tools = fold('复验这份攻略时用的工具');
    const titles = answer.tools.map(id => individualTitle(id) ?? packById.get(id)?.title
        ?? cardForTool.get(id)?.title ?? allTolls.find(g => g.grants.includes(id))?.title).filter(Boolean);
    paragraph(tools,[...new Set(titles)].join('、')+'。');
    if (q.option === 'algebra') paragraph(tools,'这里还要用到'+offers.find(item => q.requires.includes(item.id)).title+'。');
    if (q.id === 'opt.poly.give') paragraph(tools,'不使用排中律，直接或间接调用 LEM 都不会通过本题。');
    parent.append(tools);
    if (borrowed.length) {
        const notes = fold('这份解法沿用的选修笔记');
        notes.append(node('p','先加入本题记号。若跳读了前面的练习，只需补齐下面用到的定义。已有同名定义时请先核对内容。'));
        for (const {id,rows} of borrowed) {
            notes.append(link(byId.get(id).title,'#'+id));
            commands(notes,rows,'复制这组笔记');
        }
        parent.append(notes);
    }
    if (answer.prior?.length) {
        const old = fold('前题笔记 · 只补缺少的定义或录制规则');
        old.append(node('p','下列名称可跳到原题攻略的首次录入处。若自己的笔记用了别名，请在后续命令中采用对应的名字。'));
        for (const {sourceLine,blocks} of answer.prior) {
            const label = node('p');
            label.append(link(nativeTitles.get(sourceLine),'guide.html'+suffix+'#q-'+sourceLine),'　');
            for (const block of blocks) {
                const names = classic ? [block.at(-1).split(' ')[1]] : block.map(line => line.split(' := ')[0]);
                for (const name of names) {
                    const path = 'guide.html'+suffix+'#q-'+sourceLine+'/def/'+encodeURIComponent(name);
                    label.append(link(name,path),'　');
                }
            }
            old.append(label);
            for (const block of blocks) commands(old, block, classic ? '复制这一表' : '复制这组笔记');
        }
        parent.append(old);
    }
}
function solution(parent, q, a, borrowed) {
    const classic = q.kind === 'p';
    const count = a.blocks.flat().length;
    parent.append(node('h2','证明思路'));
    paragraph(parent,a.text);
    priorNotes(parent, q, a, borrowed);
    const title = classic ? '表' : '段';
    parent.append(node('h2', '分'+title+'核对 · '+a.blocks.length+' '+title+'，新增 '+count+' 条输入'));
    parent.append(node('p', classic
        ? '在推理工作台按顺序逐表输入。每表从空白开始，m 录下的引理留给后表。最后一表保留结论并交卷。'
        : (q.setup.length?'先补齐所需前题笔记与题面记号。':'')+'将各段按顺序接在同一份类型笔记里。已录定义不用重复。最后一行给出目标类型的项。'));
    for (const [index, block] of a.blocks.entries()) {
        if (a.alternative?.replace[0] === index+1) {
            const alt = a.alternative;
            const side = fold(alt.title);
            paragraph(side,alt.text);
            commands(side,[alt.equation],'复制等式');
            commands(side,alt.block,'复制替代表');
            parent.append(side);
        }
        const [label,why] = a.steps[index];
        const section = fold('第 '+(index+1)+' '+title+'　'+label+' · '+block.length+' 行', a.blocks.length === 1);
        paragraph(section, why);
        commands(section, block, classic ? '复制本表' : '复制本段');
        parent.append(section);
    }
    if (a.application) {
        const {title,text,source,goal,rows} = a.application;
        const section = fold('把前题证明代回红蓝树 · '+title);
        paragraph(section,'本题已把用到的规则写成假设。下面演示怎样把它们换成红蓝树的具体证明，只有做这段演示才需要备齐下列笔记。已录入的同名定义不必重复。演示在导学版复核过，旧版一次展开所有前提可能超时，往返旧版存档时建议只保留各题的分段证明。');
        const prev = node('p','演示用到的笔记　');
        for (const id of source) prev.append(link(byId.get(id).title,'#'+id),'　');
        section.append(prev);
        paragraph(section,text);
        commands(section,rows,'复制演示');
        paragraph(section,'最后用一行类型断言核对这份不再需要额外前提的结论。');
        commands(section,[rows.at(-1).split(' := ')[0]+' : '+goal],'复制核对式');
        parent.append(section);
    }
    if (a.demo) {
        const side = fold('交卷后演示 · ' + a.demo.title);
        paragraph(side, a.demo.text);
        commands(side, a.demo.lines, '复制演示');
        parent.append(side);
    }
}
function display(scroll) {
    const q = current();
    const s=section(q),ch=chapterById.get(s.chapter);
    document.title = q.title+' · 选修攻略';
    back.href = course + '#' + q.id;
    displayIndex();
    locateQuestion($('index'));
    citationBar(byId.get(history.state?.from)?.title,q.title);
    const label=q.option==='algebra'?'资格练习':'选修';
    article.replaceChildren(node('p',label+'　/　'+ch.label+' · '+ch.title+'　/　'+s.title+(q.reward?'　·　奖励 '+mass(q.reward):''),'location'),
        node('h1',q.title));
    paragraph(article,q.intro);
    appendNotation(article,q);
    demos.append(article,q.id,'guide');
    if(notation(q)?.names.length)article.append(node('h2','要构造的类型'));
    if(q.claim)paragraph(article,q.claim);
    if(q.targetLines)commands(article,q.targetLines,'复制单行目标',q.target);
    else article.append(node('pre',q.target,'target'));
    appendHelpers(article,q);
    const earlier = node('p','先修　');
    for (const key of q.requires) {
        if (typeof key === 'number') earlier.append(link(nativeTitles.get(key),course+'#q-'+key));
        else if (byId.has(key)) earlier.append(link(byId.get(key).title,'#'+key));
        else earlier.append(offers.find(item => item.id === key).title);
        earlier.append('　');
    }
    if (q.requires.length) article.append(earlier);
    if (!q.requires.includes(q.anchor)) {
        const related=node('p');
        related.append(link('回看「'+nativeTitles.get(q.anchor)+'」',course+'#q-'+q.anchor));
        article.append(related);
    }
    if (q.setup?.length) {
        const given = fold('题面记号与示范 · 共 '+q.setup.length+' 行');
        given.append(node('p','在类型工作区左侧的公理表里点「加入本题定义」。沿用前面各题的笔记时，同名同义的定义只需保留一份。'));
        commands(given,q.setup,'复制题面记号');
        article.append(given);
    }
    article.append(node('h2','先想一想'),node('p',q.ask));
    const panel = node('section');
    const button = node('button','查看本题完整解法');
    panel.append(node('p','下方会给出完整解法和逐行输入。想自己试一试，请回到教材，在「存档与设置」里开启「选修课与数系工具」。','note'),button);
    article.append(panel);
    const reveal = async () => {
        button.disabled = true;
        try {
            const source = q.option === 'courses' ? await import('./answers.mjs') : await import('./trials.mjs');
            const answer = (source.answers ?? source.trials)[q.id];
            const proof = document.createDocumentFragment();
            solution(proof,q,answer,source.borrowedNotes?.(answer) ?? []);
            opened.add(q.id);
            panel.replaceChildren(proof);
        } catch (error) {
            console.error(error);
            button.disabled = false;
            button.textContent = '攻略加载失败，点此重试';
        }
    };
    button.onclick = reveal;
    article.append(adjacentQuestions(guideOrder,guideOrder.indexOf(q),next=>link(next.title,'#'+next.id)));
    if (scroll) {
        article.focus({preventScroll:true});
        article.scrollIntoView({block:'start'});
    }
    // Restore the referring paragraph only once its details exist. A
    // history entry alone must never reveal a previously unopened answer.
    const bookmark=history.state?.bookmark;
    const restore=()=>{if(bookmark&&panel.isConnected)restoreBookmark(article,bookmark)};
    if (opened.has(q.id)) reveal().then(restore);
    else restore();
}
for(const id of new Set(guideOrder.map(q=>section(q).chapter))){
    const ch=chapterById.get(id);
    $('chapter').add(new Option(ch.label+' · '+ch.title,id));
}
$('chapter').onchange=displayIndex;
$('find').oninput = displayIndex;
history.scrollRestoration='manual';
article.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const anchor=event.target.closest('a');
    if(!anchor||anchor.closest('.navlinks')||!anchor.getAttribute('href')?.startsWith('#opt.'))return;
    event.preventDefault();
    if(anchor.hash!==location.hash)rememberCitation(anchor,anchor.hash,current().id);
    display(true);
});
// Return to the notebook that opened the guide. Opening another editable
// copy of the same save would leave two independent autosaves running.
document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest('a');
    if (!anchor?.href.startsWith(new URL(course+'#',location.href).href)) return;
    try {
        const book = window.opener;
        if (!book || book.closed || book.location.origin !== location.origin || book.location.search !== suffix ||
            !book.document.getElementById('guide-link')) return;
        event.preventDefault();
        const line=/^#q-(\d+)$/.exec(anchor.hash);
        book.postMessage({source:'deductrium-guide',...(line?{line:Number(line[1])}:{id:anchor.hash.slice(1)})},location.origin);
        book.focus();
    } catch (error) {
        if (error.name !== 'SecurityError') throw error;
    }
});
window.addEventListener('hashchange', () => display(true));
display(false);

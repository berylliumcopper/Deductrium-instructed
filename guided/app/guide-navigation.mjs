// Directory and history follow the current guide's reading order.
export function indexSection(nav,title,expanded){
    const group=document.createElement('details');
    group.open=expanded;
    const heading=document.createElement('summary');
    heading.textContent=title;
    group.append(heading);
    nav.append(group);
    return group;
}
export function indexQuestion(group,anchor,current){
    if(current){
        anchor.setAttribute('aria-current','true');
        group.open=true;
    }
    group.append(anchor);
}
export function locateQuestion(nav){
    const selected=nav.querySelector('[aria-current=true]');
    if(!selected)return;
    const rect=selected.getBoundingClientRect(),bounds=nav.getBoundingClientRect();
    if(rect.top<bounds.top)nav.scrollTop+=rect.top-bounds.top;
    else if(rect.bottom>bounds.bottom)nav.scrollTop+=rect.bottom-bounds.bottom;
}
export function adjacentQuestions(order,n,makeLink){
    const footer=document.createElement('nav');
    footer.className='navlinks';
    if(n>0){
        const prev=makeLink(order[n-1]);
        prev.prepend('‹ ');
        footer.append(prev);
    }
    if(n+1<order.length){
        const next=makeLink(order[n+1]);
        next.append(' ›');
        footer.append(next);
    }
    return footer;
}

// Store paths within this article only. Reopen outer details first so a
// lazy command page exists by the time we resolve its descendant links.
function pathInArticle(node){
    const path=[];
    while(node&&node.id!=='solution'){
        path.unshift(Array.prototype.indexOf.call(node.parentElement.children,node));
        node=node.parentElement;
    }
    return path;
}
export function rememberCitation(anchor,hash,from){
    const article=document.getElementById('solution'),filter=article.querySelector('.reference-filter');
    const bookmark={
        y:scrollY,focus:pathInArticle(anchor),filter:filter?.value,
        opened:[...article.querySelectorAll('details[open]')].map(pathInArticle),
        beforeFilter:[...article.querySelectorAll('.source-group')].map(group=>group.dataset.wasOpen)
    };
    history.replaceState({...history.state,bookmark},'');
    history.pushState({from},'',hash);
}
export function restoreBookmark(article,bookmark,openPanel=box=>{if(box)box.open=true}){
    const resolve=path=>path.reduce((node,index)=>node?.children[index],article);
    const filter=article.querySelector('.reference-filter');
    if(bookmark.filter&&filter){
        filter.value=bookmark.filter;filter.oninput();
        article.querySelectorAll('.source-group').forEach((group,i)=>{
            group.dataset.wasOpen=bookmark.beforeFilter[i];
        });
    }
    for(const box of article.querySelectorAll('details[open]'))box.open=false;
    for(const path of bookmark.opened)openPanel(resolve(path));
    resolve(bookmark.focus)?.focus({preventScroll:true});
    window.scrollTo(0,bookmark.y);
}
export function citationBar(fromTitle,text,destination=false){
    const bar=document.getElementById('citation-bar'),button=document.getElementById('citation-back');
    // Existing code links use a separate tab (noopener). Closing that tab
    // returns to the intact proof, even if the source and use are in one table.
    const newTab=!fromTitle&&history.length===1&&document.referrer.split(/[?#]/)[0]===location.origin+location.pathname;
    bar.hidden=!destination&&!fromTitle;
    const label=document.getElementById('citation-location');
    if(bar.hidden){
        label.textContent=label.title=button.title='';
        button.onclick=null;
        return;
    }
    button.hidden=!fromTitle&&!newTab;
    button.textContent=newTab?'关闭此页，回到引用处':'返回引用处';
    button.title=fromTitle?'返回「'+fromTitle+'」':button.textContent;
    button.onclick=()=>newTab?window.close():history.back();
    label.textContent=text;label.title=text;
}

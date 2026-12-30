// Local display preferences only. Neither saves nor lesson unlocks depend
// on the size, orientation or visibility of a pane.
const key='guided.workbench.layout';
function read(){
    try{
        const value=JSON.parse(localStorage.getItem(key));
        if(value&&typeof value==='object'&&!Array.isArray(value))return value;
    }catch{}
    return {};
}
const preferences=read();
function remember(name,value){
    if(value==null)delete preferences[name];
    else preferences[name]=value;
    try{localStorage.setItem(key,JSON.stringify(preferences));}catch{}
}
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));

function splitter(handle,measure,apply,reset){
    let drag;
    handle.title='拖动或用方向键调整大小，双击恢复默认';
    handle.onpointerdown=event=>{
        if(event.button!==0)return;
        drag=measure();
        drag.start=drag.vertical?event.clientX:event.clientY;
        handle.setPointerCapture(event.pointerId);
        handle.classList.add('dragging');
        event.preventDefault();
    };
    handle.onpointermove=event=>{
        if(!drag||!handle.hasPointerCapture(event.pointerId))return;
        const delta=(drag.vertical?event.clientX:event.clientY)-drag.start;
        apply(drag.value+delta*drag.sign,false);
    };
    handle.onlostpointercapture=()=>{
        handle.classList.remove('dragging');
        if(drag)apply(measure().value,true);
        drag=null;
    };
    handle.ondblclick=reset;
    handle.onkeydown=event=>{
        const {value,vertical,sign}=measure();
        const negative=vertical?'ArrowLeft':'ArrowUp',positive=vertical?'ArrowRight':'ArrowDown';
        if(event.key==='Home')reset();
        else if(event.key===negative||event.key===positive)
            apply(value+(event.key===negative?-1:1)*sign*(event.shiftKey?40:12),true);
        else return;
        event.preventDefault();
    };
}
function range(handle,min,max,value){
    handle.setAttribute('aria-valuemin',min);
    handle.setAttribute('aria-valuemax',max);
    handle.setAttribute('aria-valuenow',Math.round(clamp(value,min,max)));
    handle.setAttribute('aria-valuetext',Math.round(value)+' 像素');
}
function lanes(area){
    const grid=area.querySelector('.lanes'),shelf=grid.querySelector('.reference-lane');
    const change=area.querySelector('.toggle-layout'),handle=grid.querySelector('.lane-divider');
    const key=area.id+'.layout';
    const stacked=()=>area.classList.contains('stacked');
    const sizeKey=()=>area.id+(stacked()?'.height':'.width');
    const size=()=>stacked()?grid.clientHeight:grid.clientWidth;
    const measure=()=>({vertical:!stacked(),sign:1,value:stacked()?shelf.offsetHeight:shelf.offsetWidth});
    function apply(px,save){
        const total=size();
        if(!total)return;
        const min=stacked()?100:230;
        const max=Math.max(min,Math.floor(Math.min(total*.68,total-(stacked()?225:330))));
        const n=clamp(px,min,max);
        grid.style.setProperty('--reference-size',n+'px');
        range(handle,min,max,n);
        if(save)remember(sizeKey(),n/total);
    }
    function refresh(){
        if(!grid.clientWidth||!grid.clientHeight||handle.classList.contains('dragging'))return;
        const pref=preferences[key];
        const stack=grid.clientWidth>650&&grid.clientHeight>=330&&pref==='stack';
        area.classList.toggle('stacked',stack);
        change.hidden=grid.clientHeight<330;
        change.textContent=stack?'左右排列':'上下排列';
        change.title=stack?'将参考表移到证明左侧':'将参考表移到证明上方';
        handle.setAttribute('aria-orientation',stack?'horizontal':'vertical');
        const ratio=preferences[sizeKey()];
        const fallback=stack ? .30 : .35;
        apply(Math.round(size()*(Number.isFinite(ratio)?ratio:fallback)),false);
    }
    change.onclick=()=>{
        remember(key,stacked()?'side':'stack');
        refresh();
    };
    splitter(handle,measure,apply,()=>{remember(sizeKey(),null);refresh();});
    refresh();
    return refresh;
}

export function attachDeskLayout(){
    const areas=[...document.querySelectorAll('#panel .work-area')];
    const refresh=areas.map(lanes);
    const panel=areas[0],handle=panel.querySelector('.input-divider');
    const input=panel.querySelector('#action-input');
    const keypadTabs=panel.querySelector('.command-toolbar [role=tablist]');
    const measure=()=>({value:input.offsetHeight,sign:-1});
    function height(px,save){
        // Keep some actual proof rows above the prompt even after dragging
        // the shelf down and then expanding the command field.
        const max=Math.max(34,Math.floor(Math.min(innerHeight*.32,innerHeight-225))),min=32;
        panel.style.setProperty('--input-limit',max+'px');
        if(Number.isFinite(px)){
            const n=clamp(px,min,max);
            input.style.height=n+'px';
            if(save)remember('input',n);
        }else input.style.removeProperty('height');
        range(handle,min,max,measure().value);
    }
    splitter(handle,measure,height,()=>{remember('input',null);height();});
    // The book usually takes part of the screen. Give the existing
    // organiser dialogs the entire viewport without moving the iframe.
    const dialogs=[...document.querySelectorAll('#rule-manager,dialog.type-folders')];
    const frame=window.frameElement;
    const expand=new MutationObserver(()=>frame?.classList.toggle('organizing',dialogs.some(d=>d.open)));
    for(const dialog of dialogs)expand.observe(dialog,{attributeFilter:['open']});
    // A boot (including a save import) replaces the whole panel. Observe
    // just the live lanes, never the generated reference or proof rows.
    const observer=new ResizeObserver(()=>{
        refresh.forEach(update=>update());
        keypadTabs.setAttribute('aria-orientation',getComputedStyle(keypadTabs).flexDirection==='row'?'horizontal':'vertical');
        if(!handle.classList.contains('dragging'))height(preferences.input);
    });
    for(const area of areas)observer.observe(area.querySelector('.lanes'));
    return ()=>{
        observer.disconnect();
        expand.disconnect();
        frame?.classList.remove('organizing');
    };
}

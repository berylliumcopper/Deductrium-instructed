import {attachBracketHighlight} from '../bracket-highlight.js';
import {expressionRanges} from './expression-ranges.js';

// Positions in the editable source and its read-only colour layer are identical.
// Keep the overlay's token and bracket spans intact, including compact Lx and Px.
function rangeIndex(pre){
    const nodes=[],walker=document.createTreeWalker(pre,NodeFilter.SHOW_TEXT);
    let end=0;
    while(walker.nextNode()){
        const node=walker.currentNode,start=end;
        end+=node.length;
        nodes.push({node,start,end});
    }
    function boundary(offset){
        let lo=0,hi=nodes.length;
        while(lo<hi){
            const mid=(lo+hi)>>1;
            if(nodes[mid].end<=offset)lo=mid+1;
            else hi=mid;
        }
        return nodes[lo];
    }
    return ({start,end})=>{
        const a=boundary(start),b=boundary(end-1),range=new Range();
        range.setStart(a.node,start-a.start);
        range.setEnd(b.node,end-b.start);
        return range;
    };
}

function targetAt(tokens,offset){
    let lo=0,hi=tokens.length;
    while(lo<hi){
        const mid=(lo+hi)>>1;
        if(tokens[mid].end<=offset)lo=mid+1;
        else hi=mid;
    }
    const token=tokens[lo];
    if(!token)return;
    if(offset>=token.start)return token;
    const start=tokens[lo-1]?.end;
    if(token.gap&&offset>=start)return {start,end:token.start,range:token.gap};
}

function watch(source){
    const controller=new AbortController(),options={signal:controller.signal};
    const pre=source.previousElementSibling;
    let tokens,toRange,painted,pointer,active,frame,composing=false;
    const clear=()=>{
        CSS.highlights.delete('tt-expression');
        CSS.highlights.delete('tt-binding');
        active=null;
    };
    function hovered(){
        const {x,y}=pointer;
        const point=document.caretPositionFromPoint(x,y);
        if(point?.offsetNode!==source)return;
        // Hit testing returns the nearest caret between letters. Inspect both
        // sides so the left and right halves of an operator behave identically.
        for(const pos of [point.offset,point.offset-1]){
            const token=targetAt(tokens,pos);
            if(!token)continue;
            for(const r of toRange(token).getClientRects()){
                if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom)return token;
            }
        }
    }
    function render(){
        frame=0;
        if(composing||!source.isConnected||source.selectionStart!==source.selectionEnd)return clear();
        const text=source.value;
        if(text!==painted){
            clear();
            if(pre.textContent!==text)return;
            painted=text;
            tokens=expressionRanges(text,source.id==='tactic-input');
            toRange=tokens.length?rangeIndex(pre):null;
        }
        const caret=source.selectionStart;
        const token=pointer?hovered():targetAt(tokens,caret-1)??targetAt(tokens,caret);
        if(!token)return clear();
        if(token.range!==active?.range)
            CSS.highlights.set('tt-expression',new Highlight(toRange(token.range)));
        if(token.group!==active?.group){
            if(token.group){
                const linked=new Highlight();
                for(const item of token.group)linked.add(toRange(item));
                CSS.highlights.set('tt-binding',linked);
            }else CSS.highlights.delete('tt-binding');
        }
        active=token;
    }
    function schedule(){
        if(!frame)frame=requestAnimationFrame(render);
    }
    function caret(){
        pointer=null;
        schedule();
    }
    function invalidate(){
        painted=undefined;
        caret();
    }
    if(document.caretPositionFromPoint){
        source.addEventListener('pointermove',event=>{
            if(event.buttons||event.pointerType==='touch')return;
            pointer={x:event.clientX,y:event.clientY};
            schedule();
        },options);
    }
    source.addEventListener('compositionstart',()=>{composing=true;clear()},options);
    source.addEventListener('compositionend',()=>{composing=false;invalidate()},options);
    for(const event of ['pointerdown','pointerleave','keydown','selectionchange','scroll'])
        source.addEventListener(event,caret,options);
    source.addEventListener('input',invalidate,options);
    schedule();
    return {invalidate,stop(){
        controller.abort();
        cancelAnimationFrame(frame);
        clear();
    }};
}

// Only the focused editor owns the document's two highlight ranges.
// Keep bracket pairing and syntax colours independent of this setting.
let enabled=false;
const editors=new WeakMap();
export function setExpressionHighlight(on){
    enabled=on;
    editors.get(document.activeElement)?.();
}

export function attachExpressionHighlight(source,options){
    const base=attachBracketHighlight(source,options);
    if(!globalThis.CSS?.highlights||!globalThis.Highlight)return base;
    let current;
    const blur=()=>{current?.stop();current=null};
    const focus=()=>{if(enabled)current??=watch(source);else blur()};
    editors.set(source,focus);
    source.addEventListener('focus',focus);
    source.addEventListener('blur',blur);
    if(document.activeElement===source)focus();
    return {
        refresh(){base.refresh();current?.invalidate()},
        dispose(){
            blur();
            editors.delete(source);
            source.removeEventListener('focus',focus);
            source.removeEventListener('blur',blur);
            base.dispose();
        }
    };
}

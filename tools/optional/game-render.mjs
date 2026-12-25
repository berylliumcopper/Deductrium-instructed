// node tools/optional/browser.mjs gameRender [--compare]
import assert from 'node:assert/strict';
import {newBook} from '../../guided/course/library.mjs';
import {lessonFor} from '../../guided/content/types/tt.mjs';
import {credit} from '../../guided/optional/ledger.mjs';

// Start on the real input event, before application handlers. Stop after
// feedback and syntax spans are laid out and a paint opportunity has passed.
// rAF intervals include main-thread stalls. This is a browser measurement,
// not a hardware monitor's presentation timestamp.
export async function measure(p, kind, act) {
    await p.evaluate(kind=>{
        const work=document.querySelector('#engine').contentDocument;
        const input=kind==='row';
        const el=input?work.activeElement:document.querySelector(kind==='import'?'#import-preview button':'#target .primary');
        if(!el)throw Error('missing control '+kind);
        window.renderSample=new Promise((resolve,reject)=>{
            el.addEventListener(input?'keydown':'click',()=>{
                const start=performance.now();
                let last=start,gap=0,frames=0,readyAt=0;
                const visible=node=>{
                    if(!node || !node.getClientRects().length)return false;
                    const rect=node.getBoundingClientRect();
                    const clip=node.closest('.lane-scroll')?.getBoundingClientRect();
                    return rect.height>0 && rect.bottom>(clip?.top??0) && rect.top<(clip?.bottom??innerHeight);
                };
                function tick(){
                    const now=performance.now();
                    gap=Math.max(gap,now-last);
                    last=now;frames++;
                    if(now-start>(input?3000:90000))return reject(Error('render timed out '+kind+' '+
                        (input?JSON.stringify(['#type-notes-scroll','.tt-row-feedback','.inhabitat-div','.tt-ast-node'].map(s=>{
                            const n=s[0]==='#'?work.querySelector(s):el.parentElement.querySelector(s);
                            return [s,n?.getBoundingClientRect().toJSON(),n?.textContent.slice(0,35)];
                        })):'')+
                        document.querySelector('#save-result').textContent+' '+work.querySelector('#tt-status').textContent+
                        ' '+document.querySelector('#target').textContent.slice(-160)));
                    const idle=!document.body.hasAttribute('aria-busy');
                    const done=kind==='import'?idle&&!document.querySelector('#save-dialog').open&&
                        !work.querySelector('#inhabit-list .pending')&&
                        visible(work.querySelector('#inhabit-list .wrapper .tt-ast-node')):
                        input?visible(el.parentElement.querySelector('.tt-row-feedback.ok'))&&
                            visible(el.parentElement.querySelector('.inhabitat-div .tt-ast-node')):
                        idle&&visible(document.querySelector('#target .feedback'));
                    if(done&&readyAt)return resolve({ms:Math.round(now-start),maxFrameMs:Math.round(gap),frames});
                    readyAt=done?now:0;
                    requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            },{once:true,capture:true});
        });
    },kind);
    await act();
    const sample=await p.evaluate(()=>window.renderSample);
    console.log(' ',kind,sample);
    return sample;
}

export async function measureGamePage(p,f,engine,games,rows,lookup){
    const cancel=games.at(-1),ticket=games.find(q=>q.id==='opt.game.ticket');
    assert.equal(cancel.id,'opt.game.cancel');
    const section=lessonFor(lookup(cancel.anchor)).section;
    const book={...newBook(),question:cancel.id,section,opened:[section],layer:'tt'};
    for(const q of games)if(q!==cancel && q!==ticket)credit(engine.current.global,q,false);
    const last=rows.pop();
    Object.assign(engine.current,{id:cancel.id,layer:'tt',tt:JSON.stringify(rows)});
    const data=JSON.stringify({format:'deductrium-guided',version:1,engine,book});
    await p.locator('#open-save').click();
    await p.locator('#import-file').setInputFiles({name:'games.json',mimeType:'application/json',buffer:Buffer.from(data)});
    const load=p.locator('#import-preview button');
    await load.waitFor();
    await measure(p,'import',()=>load.click());
    assert.equal(await f.locator('#inhabit-list .tt-row-feedback.ok').count(),rows.length);
    const submit=async(kind,pattern)=>{
        const button=p.locator('#target .primary');
        await button.waitFor();
        await measure(p,kind,()=>button.click());
        assert.match(await p.locator('#target .feedback').innerText(),pattern);
    };
    const insert=async text=>{
        await f.locator('#add-btn').click();
        const box=f.locator('#inhabit-list .type-source').last();
        await box.fill(text);
        await measure(p,'row',()=>box.press('Enter'));
    };
    await submit('absent',/暂未找到/);
    await insert(last);
    await submit('last',/已验证.*本次已领/);
    // The earlier proof belongs to a different section. Navigate through
    // the book, retaining the same notebook and the already checked rows.
    await p.locator('#search').fill(ticket.title);
    await p.locator('[data-search=questions]').click();
    await p.locator('#question-results .question-row[data-elective="'+ticket.id+'"]').click();
    await p.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
    await p.locator('#page .question-row.selected[data-elective="'+ticket.id+'"]').waitFor();
    await submit('earlier',/已验证.*本次已领/);
    await insert('twins');
    await submit('alias',/已验证/);
    assert.doesNotMatch(await p.locator('#target .feedback').innerText(),/本次已领/);
}

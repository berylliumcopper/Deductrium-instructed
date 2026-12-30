// A sheet is also a UI location. Its ID, label, cursor and last rule do
// not constitute proof work. An unfinished command can exist without rows.
export function hasProofWork({rows,input,pending}={}){
    return !!(rows?.length||typeof input==='string'&&input.trim()||Array.isArray(pending)&&pending.some(token=>
        typeof token==='number'||typeof token==='string'&&token.trim()&&token!=='## error'));
}

export function questionProof(draft){
    if(draft?.proof)return draft.proof;
    if(Array.isArray(draft?.props))return {rows:draft.props,input:draft.commandText||''};
}

export function hasQuestionWork(draft,kind){
    if(kind==='p'||kind==='d')return hasProofWork(questionProof(draft));
    return !!draft?.ttDraft?.goal;
}

export function sameProof(a,b){
    const data=s=>[s.rows,s.rowNames??[],s.input||'',s.pending??[],s.inline??[],!!s.batchRetry,!!s.localInput,!!s.optionalDraft];
    return JSON.stringify(data(a))===JSON.stringify(data(b));
}

export function sameQuestionWork(saved,current,kind){
    if(!saved||!current||saved.id!==current.id||saved.zone!==current.zone)return false;
    if(kind!=='p'&&kind!=='d')return JSON.stringify(saved.ttDraft)===JSON.stringify(current.ttDraft);
    const a=questionProof(saved),b=questionProof(current);
    return !!a&&!!b&&(!a.id||a.id===b.id)&&sameProof(a,b);
}

// Earlier books created an extra tab for {props: []}, without retaining
// its ID. Only merge a redundant, untouched placeholder if the book also
// contains a matching empty draft. A label alone is not evidence.
export function migrateQuestionDrafts(book,engine,questions){
    const legacy=new Set(),emptyIds=new Set(),inUse=new Set();
    for(const [id,draft] of Object.entries(book.drafts)){
        const kind=questions.get(id)?.kind;
        if(!kind||draft?.version!==1||draft.id!==id||draft.restoreFailed)continue;
        const proof=questionProof(draft);
        if(kind==='p'||kind==='d'){
            if(!Array.isArray(proof?.rows)||proof.originalCommands||proof.cmds||proof.inline?.length||
                (proof.input!=null&&typeof proof.input!=='string')||(proof.pending!=null&&!Array.isArray(proof.pending))||
                hasProofWork(proof)){
                if(proof?.id)inUse.add(proof.id);
                continue;
            }
            if(proof.id)emptyIds.add(proof.id);
            else if(Array.isArray(draft.props))legacy.add(draft.zone);
        }else if(draft.ttDraft)continue;
        delete book.drafts[id];
    }
    if(!engine||(!legacy.size&&!emptyIds.size))return;
    const workspaces=[[engine.zone||'',engine.current],['',engine.base],...Object.entries(engine.labs||{})];
    for(const [zone,state] of workspaces){
        const table=state?.hsTable?.classic;
        if(!Array.isArray(table?.sheets)||!Number.isInteger(table.index)||!table.sheets[table.index])continue;
        const blank=s=>Array.isArray(s.rows)&&!s.pending?.length&&typeof s.input==='string'&&!hasProofWork(s)&&
            !s.originalCommands&&!s.inline?.length&&!s.lastDeduction&&s.notebookIndex==null;
        const fallback=table.sheets.find(s=>s.name!=='恢复的草稿'&&blank(s));
        if(!fallback)continue;
        const current=table.sheets[table.index];
        const keep=table.sheets.filter(s=>s.name!=='恢复的草稿'||s.userNamed||!blank(s)||inUse.has(s.id)||
            !(emptyIds.has(s.id)||legacy.has(zone)));
        if(keep.length===table.sheets.length)continue;
        table.sheets=keep;
        table.index=keep.indexOf(keep.includes(current)?current:fallback);
    }
}

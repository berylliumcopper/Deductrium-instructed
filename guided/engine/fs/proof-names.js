// Read 1.0 references identically in the live command and the saved draft.
// These lexical helpers never generate a rule or execute a command.
export const commandText = value => value.replaceAll("`", "'");
export const isMetaShortcut = (gui,word) => word.startsWith("m") && gui.metarules?.includes(word.slice(1));
export function commandWords(input) {
    return input.replaceAll(/\s([@=\+\-\*XUI><&\|\\]|<>)\s/g, "$1").replaceAll(/([,\(\:])\s+/g, "$1").split(" ").filter(Boolean);
}

// Names belong to a single proof sheet. The kernel and 1.0 always receive
// ordinary indices. Never resolve a name against a different sheet or rule.
export const validProofName=name=>typeof name==='string'&&/^[a-z][a-zA-Z0-9_]*$/.test(name)&&!/^p\d+$/.test(name);

export function proofIndex(rows,value,extended=true){
    if(typeof value!=='string'&&typeof value!=='number')return -1;
    const text=String(value).trim();
    if(!text)return -1;
    if(extended&&validProofName(text))return rows.findIndex(row=>row.proofName===text);
    // 1.0 uses Number for a supplied premise, including a negative offset.
    // Only a decimal row label carries the guide's optional p prefix.
    const index=extended&&/^\.{1,5}$/.test(text)?-text.length:Number(text.replace(/^p(?=\d+$)/i,''));
    if(!Number.isInteger(index))return -1;
    const i=index<0?rows.length+index:index;
    if(i<0||i>=rows.length||!rows[i])return -1;
    return i===0?0:i; // Store both 0 and -0 as the first row.
}

export function saveProofNames(rows){
    const names=[];
    for(const [i,row] of rows.entries())if(row.proofName)names.push([i,row.proofName]);
    return names;
}

export function validProofNames(rows,names){
    if(names===undefined)return true;
    const used=new Set(),positions=new Set();
    return Array.isArray(names)&&names.every(entry=>{
        if(!Array.isArray(entry)||entry.length!==2)return false;
        const [i,name]=entry;
        if(!Number.isInteger(i)||!rows[i]||!validProofName(name)||used.has(name)||positions.has(i))return false;
        used.add(name);positions.add(i);
        return true;
    });
}

// Called only after replay or when re-opening an already checked sheet.
export function attachProofNames(rows,names){
    if(!validProofNames(rows,names))throw Error('推理表中有无效或重复的行名。');
    for(const [i,name] of names??[])rows[i].proofName=name;
}

// The URL selects the notebook. Neither the last tab nor a backup may
// silently switch the mode of the open workbench.
export const creative=globalThis.location?.search==='?creative';
export const mode=creative?'creative':'survival';
export const suffix=creative?'?creative':'';
export const modeName=creative?'创造模式':'生存模式';
export const otherName=creative?'生存模式':'创造模式';
export const savedMode=state=>(state?.base??state?.current)?.mode;
export function assertMode(value){
    if((value==='survival'||value==='creative')&&value!==mode)throw Error('这是'+otherName+'的存档，请在「存档与设置」切换到'+otherName+'后再载入。');
}

import {guideChannel,readGuideOptions} from './storage.mjs';

// Subscribe before the first read so that a save in another window cannot
// slip between initial rendering and the start of live updates.
export function watchGuideOptions(onChange){
  let enabled,reading=false,changed=false;
  const refresh=async()=>{
    if(reading){changed=true;return}
    reading=true;
    let next;
    do{
      changed=false;
      next=await readGuideOptions();
    }while(changed);
    reading=false;
    const previous=enabled;
    enabled=next;
    if(previous!==undefined&&previous!==next)onChange(next);
    return next;
  };
  try{
    const channel=new BroadcastChannel(guideChannel);
    channel.onmessage=refresh;
  }catch{
    window.addEventListener('focus',refresh);
  }
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh()});
  return refresh();
}

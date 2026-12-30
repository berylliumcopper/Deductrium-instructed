import {mode,savedMode,assertMode} from '../mode.mjs';
import {readOptions} from '../optional/options.mjs';
const databaseName='deductrium-guide';
let opening,connection,revision,writing,lastSaved,prefix,lastEnabled;
const slotFor=primary=>mode===primary?'':mode+'/';
const ownerOf=record=>savedMode(record?.engine)==='creative'?'creative':'survival';
const exitRange=slot=>IDBKeyRange.bound(slot+'exit/',slot+'exit0',false,true);
const follows=(version,backup)=>version===backup.base||version===backup.writing;
const enabledIn=record=>readOptions(record?.engine?.options).enabled;

// Preview the same pending saves that loadBook would accept, in key order.
// Neither the old single-slot owner check nor the guide consumes these saves.
function previewSlot(data,slot,done){
  const current=data.get(slot+'current'),head=data.get(slot+'revision');
  const exits=data.getAll(exitRange(slot));
  exits.onsuccess=()=>{
    let record=current.result,version=head.result??0;
    for(const backup of exits.result)if(follows(version,backup)){
      record=backup.record;version=backup.id;
    }
    done(record);
  };
}

// The guide never joins the notebook's write session or restores a workbench.
export function readGuideOptions(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(databaseName,1);
    request.onupgradeneeded=()=>request.transaction.abort(); // No notebook yet.
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const database=request.result;
      if(!database.objectStoreNames.contains('data')){database.close();resolve(false);return}
      const tx=database.transaction('data','readonly'),data=tx.objectStore('data');
      database.close();
      const owner=data.get('originalMode');
      let enabled=false;
      owner.onsuccess=()=>{
        const slot=owner.result?slotFor(owner.result):'';
        previewSlot(data,slot,record=>{
          if(owner.result||ownerOf(record)===mode)enabled=enabledIn(record);
        });
      };
      tx.oncomplete=()=>resolve(enabled);
      tx.onabort=()=>reject(tx.error);
    };
  }).catch(()=>false);
}

export const guideChannel=databaseName+'/options/'+mode;
function notifyGuide(){
  // Only signal a possible change. A stale exit save cannot switch the guide.
  try{
    const channel=new BroadcastChannel(guideChannel);
    channel.postMessage(null);channel.close();
  }catch{} // The guide also refreshes on focus without BroadcastChannel.
}
// Existing clients stored one notebook. It can already be a native
// creative import. Leave those keys in place and assign the other mode
// its own namespace, including conflict checks and last-second saves.
function selectSlot(database){
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('data','readwrite'),data=tx.objectStore('data');
    const owner=data.get('originalMode');
    owner.onsuccess=()=>{
      if(owner.result){prefix=slotFor(owner.result);return}
      previewSlot(data,'',record=>{
        const primary=ownerOf(record);
        data.put(primary,'originalMode');prefix=slotFor(primary);
      });
    };
    tx.oncomplete=()=>resolve(database);
    tx.onabort=()=>reject(tx.error||Error('无法确定本地存档模式'));
  });
}
function db(){
  return opening??=new Promise((resolve,reject)=>{
    const r=indexedDB.open(databaseName,1);
    r.onupgradeneeded=()=>r.result.createObjectStore('data');
    r.onsuccess=()=>resolve(selectSlot(connection=r.result));r.onerror=()=>reject(r.error);
  });
}
const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const conflict='另一个页面已保存了新进度。请先导出本页的完整备份，再刷新。';

// Read the revision and publish the next one in a single IndexedDB transaction.
// Existing records without a revision start at zero. Revision IDs stay local.
async function transact(record){
  const database=await db();
  if(record)assertMode(savedMode(record.engine));
  const serialized=record&&JSON.stringify(record);
  if(record&&serialized===lastSaved)return;
  const next=record?token():null;
  if(next)writing=next;
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('data','readwrite'),data=tx.objectStore('data');
    const head=data.get(prefix+'revision'),pending=data.openCursor(exitRange(prefix));
    let value,version,error,recovered;
    head.onsuccess=()=>{version=head.result??0};
    pending.onsuccess=()=>{
      const cursor=pending.result;
      if(cursor){
        const backup=cursor.value;
        // A late write from a stale tab must never replace newer work.
        if(follows(version,backup)){
          recovered=true;
          version=backup.id;
          data.put(backup.record,prefix+'current');data.put(version,prefix+'revision');
        }
        cursor.delete();cursor.continue();return;
      }
      if(!record){
        const read=data.get(prefix+'current');
        read.onsuccess=()=>{value=read.result};
      }else if(version!==revision){
        error=new Error(conflict);
      }else{
        data.put(record,prefix+'current');data.put(version=next,prefix+'revision');
      }
    };
    tx.oncomplete=()=>{
      const enabled=enabledIn(record??value);
      if(recovered||(!error&&record&&enabled!==lastEnabled))notifyGuide();
      if(error){reject(error);return}
      lastEnabled=enabled;
      revision=version;lastSaved=serialized??JSON.stringify(value);
      resolve(value);
    };
    tx.onabort=()=>reject(tx.error||Error('本地写入中断'));
  }).finally(()=>{if(next)writing=null});
}
export function loadBook(){return transact()}
export function storeBook(record){return transact(structuredClone(record))}
// On a failed restore offer exactly what this tab read, before any draft
// migration. A new loadBook() here would silently adopt another tab's revision.
export function lastSavedText(){return lastSaved}

// Navigation can discard postMessage replies and database callbacks. Queue one
// self-contained write before returning to the browser. The next transaction
// checks its parent revision, including a save already in flight in this tab.
export function saveOnExit(record){
  if(!connection||revision===undefined||(!writing&&JSON.stringify(record)===lastSaved))return;
  assertMode(savedMode(record.engine));
  const tx=connection.transaction('data','readwrite');
  const id=token();
  tx.objectStore('data').put({id,base:revision,writing,record},prefix+'exit/'+id);
  tx.commit?.();
  // An unloading page may not receive oncomplete. The guide reads in a
  // separate transaction, which waits for this write to commit or abort.
  if(enabledIn(record)!==lastEnabled)notifyGuide();
}

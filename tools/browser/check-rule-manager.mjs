import assert from 'node:assert/strict';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';

// Works with either a Frame or a FrameLocator. Only the closed shelf lives
// under #panel-1. All open-window interactions stay inside the same iframe.
export function ruleManager(frame){
  const dialog=frame.locator('body > dialog#rule-manager.rule-manager');
  const launcher=frame.locator('#panel-1 [data-shelf-page="rules"] #organize');
  const closeButton=dialog.locator('[data-shelf-page="rules"] #organize');
  async function open(){
    await launcher.click();
    await closeButton.waitFor();
    assert(await dialog.evaluate(el=>el.matches(':modal')),'整理窗口应在工作台内以模态打开');
    assert.equal(await closeButton.innerText(),'关闭');
  }
  async function assertClosed(){
    await launcher.waitFor();
    assert.equal(await dialog.evaluate(el=>el.open),false);
    assert.equal(await launcher.innerText(),'整理');
    assert(await frame.locator('#bulk').isHidden());
  }
  async function close(){
    await closeButton.click();
    await assertClosed();
  }
  return {dialog,toolbar:dialog.locator('#bulk'),open,close,assertClosed};
}

// Called from the end-to-end browser suite with the user's real save and a
// three-rule beginner save. Test only through the public rule shelf.
export async function checkRuleManager(page,backup,large,importText,exportText,roundTrip){
  const frame=page.frameLocator('#engine'),list=frame.locator('#deduct-list');
  const manager=ruleManager(frame);
  const row=name=>list.locator('[data-name='+JSON.stringify(name)+']');
  const assertSelected=async n=>{
    await page.waitForFunction(n=>document.querySelector('#engine').contentDocument?.getElementById('selection-count')?.textContent==='已选 '+n+' 项',n,{timeout:7000});
  };
  const codec=new LegacyCodec('survival');
  const orderFrom=code=>JSON.parse(codec.deserializeStr(code).split('-(=)-')[2]).at(-2);
  function rootEntries(order){
    const entries=[];
    for(let i=0;i<order.length;i++){
      const raw=order[i];
      if(raw.startsWith('< f >')){
        const [name,size]=raw.slice(5).split('::');entries.push(name);i+=Number(size);
      }else entries.push(raw);
    }
    return entries;
  }
  async function scrollToEnd(){
    await list.evaluate(el=>{
      for(let node=el;node;node=node.parentElement){
        if(node.scrollHeight>node.clientHeight+4&&/auto|scroll/.test(getComputedStyle(node).overflowY)){
          node.scrollTop=node.scrollHeight;return;
        }
      }
    });
  }
  const rootEntriesBefore=rootEntries(JSON.parse(large.engine.current.fs).at(-2));
  await frame.locator('#rule-search').fill('s35');
  const formula=row('s35').locator('.rule-formula');
  assert.notEqual(await formula.textContent(),'s35','长档检索结果应显示 s35 的公式');
  await formula.hover();
  assert(await formula.locator('span').count()>0,'悬停后应能选取公式中的子式');
  await frame.locator('#rule-search').fill('');
  await manager.open();
  assert.equal(await frame.getByRole('button',{name:'下一页',exact:true}).count(),0);
  await row(rootEntriesBefore[0]).click();
  const rootCount=parseInt(await frame.locator('#pages').innerText(),10);
  assert(rootCount>=rootEntriesBefore.length);
  assert(await list.locator('.rule-row').count()<100,'长档只渲染视口里的规则');
  await page.keyboard.press('Control+a');await assertSelected(rootCount);
  await row(rootEntriesBefore[0]).click();
  await scrollToEnd();
  await list.locator('[data-index="'+(rootCount-1)+'"]').click({modifiers:['Shift']});
  await assertSelected(rootCount);
  const longFolder='长档整理';
  page.once('dialog',dialog=>dialog.accept(longFolder));
  await manager.toolbar.locator('#new-folder').click();
  await row(longFolder).waitFor();
  await frame.locator('#rule-path button').first().click();
  await row('mp').click();await row('a1').click({modifiers:['Control']});
  await page.keyboard.press('Control+x');
  await frame.locator('#rule-search').fill(longFolder);
  await row(longFolder).locator('.folder').dblclick();await page.keyboard.press('Control+v');
  await row('mp').waitFor();await row('a1').waitFor();
  await manager.close();
  const updated=await exportText(false);
  const topology=orderFrom(updated);
  assert(topology.some(x=>x.startsWith('< f >'+longFolder+'::2::')));
  const upstream=await roundTrip(updated);
  assert.deepEqual(orderFrom(upstream),topology,'原版应保留长档整理后的目录和逐项顺序');

  await importText(JSON.stringify(backup));
  await manager.open();
  const folderName='测试 · 常用推理';
  page.once('dialog',dialog=>dialog.accept('待命名文件夹'));
  await manager.toolbar.locator('#new-folder').click();
  await row('待命名文件夹').click();
  page.once('dialog',dialog=>dialog.accept(folderName));
  await manager.toolbar.locator('#rename-item').click();
  const top=frame.locator('#rule-path').getByRole('button',{name:'规则库',exact:true});
  if(!await row('mp').isVisible())await top.click();
  const group=row(folderName);
  await group.waitFor();
  assert.equal(await row('待命名文件夹').count(),0);
  await row('mp').click();
  await row('a2').click({modifiers:['Control']});
  await assertSelected(2);
  await row('a2').click({modifiers:['Control']});
  await assertSelected(1);
  await row('a1').click({modifiers:['Control']});
  await row('a1').dragTo(group);
  assert.deepEqual(await list.locator('.rule-name').allTextContents(),['a2'],'默认只显示当前目录的项目');
  await group.locator('.folder').dblclick();
  await row('mp').waitFor();await row('a1').waitFor();
  assert.equal(await row('a2').count(),0);
  await top.click();
  await frame.locator('#rule-search').fill('mp');
  await row('mp').click();
  await manager.toolbar.locator('#locate-item').click();
  assert.equal(await frame.locator('#rule-search').inputValue(),'');
  assert.equal(await frame.locator('#rule-path [aria-current]').innerText(),folderName);
  assert.equal(await row('mp').getAttribute('aria-selected'),'true');
  await row('a1').waitFor();
  await row('mp').click();await page.keyboard.press('Control+a');await assertSelected(2);
  await row('mp').dragTo(top);
  await top.click();
  await row('mp').waitFor();await row('a1').waitFor();
  await manager.close();
  const exported=orderFrom(await exportText(false));
  assert(exported.some(x=>x.startsWith('< f >'+folderName+'::0::')),'拖出文件夹应更新原版目录计数');
  const names=exported.filter(x=>!x.startsWith('< f >'));
  assert.deepEqual([...names].sort(),JSON.parse(backup.engine.current.fs).at(-2).slice().sort(),'多选移动应保留全部规则');
  assert(names.indexOf('mp')<names.indexOf('a1'),'移动应保留所选项的相对顺序');
  const raw=await exportText(false);await importText(raw);
  assert.deepEqual(orderFrom(await exportText(false)),exported,'目录及顺序应能用原版格式往返');
  console.log('浏览器通过：真实长档连续滚动、跨屏范围、全选、多选拖入与移出、原生目录导出与回读。');
}

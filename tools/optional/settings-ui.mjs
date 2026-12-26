// The guide must read the same saved setting as a second textbook tab.
// Change it through the book, including the confirmation and the save.
export async function toggleExtras(page,enabled){
    await page.locator('#open-save').click();
    await page.locator('#optional-switch[aria-checked='+!enabled+']').click();
    if(enabled)await page.locator('#optional-confirm').click();
    await page.locator('#optional-switch[aria-checked='+enabled+']').waitFor();
    await page.waitForFunction(()=>!document.body.hasAttribute('aria-busy')&&
        document.getElementById('sync').textContent==='已保存到本机');
    await page.locator('#save-dialog .close').click();
}

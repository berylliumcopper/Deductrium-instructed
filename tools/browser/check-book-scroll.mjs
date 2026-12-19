import assert from 'node:assert/strict';

export async function checkBookScroll(browser, base) {
  const page = await browser.newPage();
  try {
    for (const viewport of [{width:1280, height:720}, {width:900, height:380}, {width:360, height:640}]) {
      await page.setViewportSize(viewport);
      await page.goto(base);
      await page.waitForFunction(() => document.querySelector('#sync')?.textContent === '已保存到本机');

      async function checkEnd(scrollSelector, lastSelector) {
        const pane = page.locator(scrollSelector);
        const row = pane.locator(lastSelector).last();
        await row.waitFor();
        await pane.evaluate(el => { el.scrollTop = el.scrollHeight; });
        const bounds = await row.evaluate((el, selector) => {
          const pane = el.closest(selector);
          const area = pane.getBoundingClientRect();
          const rect = el.getBoundingClientRect();
          const x = (rect.left + rect.right) / 2;
          const visible = y => el.contains(document.elementFromPoint(x, y));
          return {
            top:rect.top, bottom:rect.bottom,
            first:Math.max(0, area.top + pane.clientTop),
            last:Math.min(innerHeight, area.top + pane.clientTop + pane.clientHeight),
            hit:visible(rect.top + 2) && visible(rect.bottom - 2)
          };
        }, scrollSelector);
        assert(bounds.top >= bounds.first - 1 && bounds.bottom <= bounds.last + 1 && bounds.hit,
          `${viewport.width}×${viewport.height} ${scrollSelector} 末项 ${JSON.stringify(bounds)}`);
      }

      await checkEnd('#book', '.page-end button');
      await page.locator('#open-index').click();
      await checkEnd('#library-dialog', '#index-results > :last-child > summary');
      await page.locator('#library-dialog .close').click();
      await page.locator('#search').click();
      await page.locator('#search-tabs [data-search="hints"]').click();
      await checkEnd('#search-dialog', '#question-results > :last-child');
      await page.locator('#search-tabs [data-search="routes"]').click();
      await checkEnd('#search-dialog', '#unlock-routes > details > summary');
      await page.locator('#search-dialog .close').click();
      if (viewport.width <= 740) await page.locator('#mobile-pane').click();
      await page.locator('#target').getByRole('button', {name:'分步提示', exact:true}).click();
      await checkEnd('#hint-sheet', '#hint-pane > :last-child');
      await page.locator('#hint-sheet .close').click();
      if (viewport.width <= 740) await page.locator('#mobile-pane').click();
      await page.locator('[data-layer=progress]').click();
      // Each navigation restores the last selected progress tab. Exercise
      // both panels explicitly, also checking which one was restored.
      const chapters=page.getByRole('button',{name:'章节进度',exact:true});
      await chapters.waitFor();
      assert.equal(await chapters.getAttribute('aria-pressed'),String(viewport.width===1280));
      await chapters.click();
      await checkEnd('#progress', '#chapter-progress > button');
      await page.getByRole('button', {name:'成就', exact:true}).click();
      await checkEnd('#progress', '.achievement-cell');
      await page.locator('[data-layer=fs]').click();
      await page.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
    }
  } finally {
    await page.close();
  }
}

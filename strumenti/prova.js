/* Prova automatica: node strumenti/prova.js [http://localhost:8765/index.html]
   Apre l'app a 6 larghezze, carica l'esempio, controlla sbordature ed errori e scarica il .probundle. */
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch(), errors = [];
  for (const [w, h] of [[360, 740], [390, 844], [820, 1180], [1024, 768], [1440, 900], [1920, 1080]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, acceptDownloads: true }), p = await ctx.newPage();
    p.on('pageerror', e => errors.push(w + ': ' + e.message));
    await p.goto(URL); await p.waitForTimeout(900); await p.click('[data-act="example"]'); await p.waitForTimeout(700);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) errors.push(w + ': pagina più larga di ' + over + ' px');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('.pc-go')]); if (!/\.probundle$/.test(d.suggestedFilename())) errors.push(w + ': nome file ' + d.suggestedFilename());
    await ctx.close();
  }
  console.log(errors.length ? errors.join('\n') : 'Tutto a posto su tutti gli schermi'); await b.close(); process.exit(errors.length ? 1 : 0);
})();

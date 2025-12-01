import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';

function getBrowserPath() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return p;
    } catch (_) {}
  }
  return null;
}

async function run() {
  const url = process.env.APP_URL || 'http://localhost:5173/';
  const executablePath = getBrowserPath();
  const browser = await puppeteer.launch({ headless: true, executablePath: executablePath || undefined });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'networkidle0' });

  const THEMES = ['CLASSIC', 'CYBERPUNK', 'LOVECRAFT', 'GHIBLI'];
  const TYPES = [
    { label: '角色', id: 'CHARACTER' },
    { label: '白卡', id: 'WHITE' },
    { label: '黑卡', id: 'BLACK' },
    { label: '隐士', id: 'HERMIT' },
    { label: '地图', id: 'AREA' }
  ];
  
  // Factions to check for Characters
  const FACTIONS = [
    { label: 'S', id: 'SHADOW' },
    { label: 'H', id: 'HUNTER' },
    { label: 'C', id: 'CIVILIAN' }
  ];

  const outDir = path.join(process.cwd(), 'captures');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

  const reports = [];

  for (const theme of THEMES) {
    console.log(`Testing Theme: ${theme}`);
    await page.select('select', theme);
    
    for (const type of TYPES) {
      console.log(`  Testing Type: ${type.id}`);
      
      // Click type button
      await page.evaluate((label) => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes(label));
        if (btn) btn.click();
      }, type.label);

      // If Character, iterate factions
      let currentFactions = [{ label: null, id: null }];
      
      if (type.id === 'CHARACTER') {
         currentFactions = FACTIONS;
      }

      for (const faction of currentFactions) {
        if (faction.id) {
           console.log(`    Faction: ${faction.id}`);
           await page.evaluate((label) => {
              // Find button with exact text content or containing it
              const buttons = Array.from(document.querySelectorAll('button'));
              const btn = buttons.find(b => b.textContent.trim() === label);
              if (btn) btn.click();
           }, faction.label);
           // Small wait for state update
           await new Promise(r => setTimeout(r, 200));
        }

        // Wait for generate button to be enabled
        try {
          await page.waitForFunction(() => {
              const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('生成'));
              return btn && !btn.disabled;
          }, { timeout: 10000 });
        } catch (e) {
          console.error("Timeout waiting for Generate button enabled");
        }

        // Get current card ID if exists
        const oldCardId = await page.evaluate(() => {
            const el = document.querySelector('div[id^="card-"]');
            return el ? el.id : null;
        });

        // Click generate
        await page.evaluate(() => {
          const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('生成'));
          if (btn) btn.click();
        });

        // Wait for new card
        try {
          await page.waitForFunction((oldId) => {
              const el = document.querySelector('div[id^="card-"]');
              return el && el.id !== oldId;
          }, { timeout: 20000 }, oldCardId);
        } catch (e) {
          console.error(`Timeout waiting for card ${theme} ${type.id} ${faction.id || ''}`);
          continue;
        }

        const cards = await page.$$('div[id^="card-"]');
        if (cards.length > 0) {
          const el = cards[0];
          const box = await el.boundingBox();
          if (box) {
            const suffix = faction.id ? `_${faction.id}` : '';
            const file = path.join(outDir, `${theme}_${type.id}${suffix}.png`);
            await page.screenshot({ path: file, clip: { x: Math.max(box.x, 0), y: Math.max(box.y, 0), width: Math.min(box.width, 1440), height: Math.min(box.height, 900) } });
          }

          // Extract text content for validation
          const data = await page.evaluate((cardHandle) => {
            const el = cardHandle;
            const nameEl = el.querySelector('h2');
            const name = nameEl ? nameEl.innerText.trim() : '';
            const text = el.innerText.trim();
            return { name, text };
          }, el);

          // Heuristic checks by type
          const checks = { nonEmptyName: !!data.name, nonEmptyText: !!data.text, minLengthOk: (data.text || '').length >= 20 };
          
          if (type.id === 'CHARACTER') {
            checks.hasWinLabel = /胜利条件/.test(data.text);
            if (faction.id === 'SHADOW') {
                checks.shadowWinCondition = /消灭3个平民或者场上所有猎人/.test(data.text);
            }
            if (faction.id === 'HUNTER') {
                checks.hunterWinCondition = /消灭场上所有暗影/.test(data.text);
            }
            if (faction.id === 'CIVILIAN') {
                checks.civilianWinUnique = !/消灭所有敌人/.test(data.text);
            }
          }
          
          if (type.id === 'HERMIT') {
            checks.hasEffectLabel = /效果/.test(data.text);
          }
          if (type.id === 'AREA') {
            checks.hasDigits = /\d/.test(data.text);
          }
          if (type.id === 'WHITE' || type.id === 'BLACK') {
            checks.hasEffectDesc = (data.text || '').length >= 30;
          }

          reports.push({ theme, type: type.id, faction: faction.id, name: data.name, textLength: (data.text || '').length, checks });
        }
      }
    }
  }

  // Write validation report
  const reportFile = path.join(outDir, 'report.json');
  fs.writeFileSync(reportFile, JSON.stringify({ generatedAt: new Date().toISOString(), reports }, null, 2), 'utf-8');
  console.log(`Report saved to ${reportFile}`);

  await browser.close();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});

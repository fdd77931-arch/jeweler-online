import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';
const CHROME =
  process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const GEMS = ['white', 'blue', 'green', 'red', 'black'];
const GEM_LABELS = {
  钻石: 'white',
  蓝宝石: 'blue',
  祖母绿: 'green',
  红宝石: 'red',
  缟玛瑙: 'black',
};

await mkdir('test-results/e2e', { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const errors = [];

function collectErrors(page, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${label}: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`${label} pageerror: ${error.message}`));
}

function parseTarget(label) {
  const costText = label.split('费用 ')[1] ?? '';
  const costs = {};
  for (const match of costText.matchAll(/(\d+) 枚(钻石|蓝宝石|祖母绿|红宝石|缟玛瑙)/g)) {
    costs[GEM_LABELS[match[2]]] = Number(match[1]);
  }
  const entries = Object.entries(costs);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  if (total === 3 && entries.length === 1) {
    return {
      costs,
      plan: [
        { need: { [entries[0][0]]: 2 } },
        { need: { [entries[0][0]]: 1 }, fill: 2 },
      ],
    };
  }
  if (total === 3 && entries.length === 2) {
    const high = entries.find(([, count]) => count === 2)[0];
    const low = entries.find(([, count]) => count === 1)[0];
    return {
      costs,
      plan: [
        { need: { [high]: 1, [low]: 1 }, fill: 1 },
        { need: { [high]: 1 }, fill: 2 },
      ],
    };
  }
  if (total === 4 && entries.length === 2) {
    const high = entries.find(([, count]) => count >= 2)[0];
    const low = entries.find(([, count]) => count === 1)?.[0];
    if (entries.every(([, count]) => count === 2)) {
      return {
        costs,
        plan: [{ need: { [entries[0][0]]: 2 } }, { need: { [entries[1][0]]: 2 } }],
      };
    }
    if (high && low) {
      return {
        costs,
        plan: [
          { need: { [high]: 2 } },
          { need: { [high]: 1, [low]: 1 }, fill: 1 },
        ],
      };
    }
  }
  return null;
}

async function createPair(attempt) {
  const hostContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const guestContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  collectErrors(host, 'host');
  collectErrors(guest, 'guest');
  const hostName = '林先生';
  const guestName = '苏小姐';

  await host.goto(BASE, { waitUntil: 'networkidle' });
  await host.getByRole('button', { name: '开设一张牌桌' }).first().click();
  await host.locator('.modal-panel input').nth(0).fill(hostName);
  await host.locator('.modal-panel input').nth(1).fill('周五夜 · 老友局');
  await host.locator('.modal-panel .segmented__item').filter({ hasText: '2' }).first().click();
  await host.locator('.modal-panel button[type=submit]').click();
  await host.waitForURL(/\/table\/[A-Z0-9]{5}$/, { timeout: 15000 });
  await host.waitForSelector('.waiting__head');
  const roomCode = new URL(host.url()).pathname.split('/').pop();

  await guest.goto(`${BASE.replace(/\/$/, '')}/table/${roomCode}`, { waitUntil: 'networkidle' });
  await guest.waitForSelector('.gate__room', { timeout: 15000 });
  await guest.locator('.gate__field input').fill(guestName);
  await guest.getByRole('button', { name: '确认入席' }).click();
  await guest.waitForSelector('.waiting__inner', { timeout: 15000 });
  await host.waitForFunction(
    (name) => document.querySelector('.waiting__inner')?.textContent?.includes(name),
    guestName,
    { timeout: 15000 },
  );
  await host.waitForFunction(
    () =>
      [...document.querySelectorAll('.wait-seat.is-filled')].length === 2 &&
      [...document.querySelectorAll('.wait-seat.is-filled')].every(
        (seat) => !seat.textContent?.includes('连接中断'),
      ),
    null,
    { timeout: 8000 },
  );
  await host.waitForFunction(() => document.querySelectorAll('.toast').length === 0, null, {
    timeout: 6000,
  });
  await host.screenshot({ path: 'test-results/e2e/01-waiting.png' });
  await host.getByRole('button', { name: '开始对局' }).click();
  await Promise.all([host.waitForSelector('.board'), guest.waitForSelector('.board')]);
  return { host, guest, hostContext, guestContext, roomCode, hostName, guestName };
}

async function myTurn(page) {
  const prompt = await page.locator('.board__prompt').innerText().catch(() => '');
  return prompt.includes('轮到你了');
}

async function waitForTurn(pages, timeout = 20000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const page of pages) {
      if (await myTurn(page)) return page;
    }
    await pages[0].waitForTimeout(100);
  }
  throw new Error('Timed out waiting for a human turn');
}

async function bankCounts(page) {
  const labels = await page.locator('button.bank-token .bank-token__disc > b').allInnerTexts();
  return labels.map(Number);
}

async function clickColor(page, color, times = 1) {
  const index = GEMS.indexOf(color);
  for (let i = 0; i < times; i += 1) {
    await page.locator('button.bank-token').nth(index).click();
  }
}

async function confirmTake(page) {
  const button = page.locator('.bank__confirm');
  await page.waitForTimeout(120);
  if (await button.isDisabled()) {
    throw new Error(`Take button disabled: ${await page.locator('.bank__copy small').innerText()}`);
  }
  await button.click();
  await turnPassed(page);
}

async function turnPassed(page) {
  // Wait for the server state to arrive before checking whose turn is next,
  // otherwise the previous prompt can still say "your turn".
  await page.waitForFunction(
    () => !document.querySelector('.board__prompt')?.textContent?.includes('轮到你了'),
    null,
    { timeout: 8000 },
  );
  await page.waitForTimeout(80);
}

async function helperTake(page, targetColors) {
  const counts = await bankCounts(page);
  const unrelated = GEMS.map((color, index) => ({ color, count: counts[index], index }))
    .filter((item) => !targetColors.has(item.color) && item.count > 0)
    .sort((a, b) => b.count - a.count);
  const picks = unrelated.slice(0, 3);
  for (const color of GEMS) {
    if (picks.length >= 3) break;
    const index = GEMS.indexOf(color);
    if (counts[index] > 0 && !picks.some((item) => item.index === index)) {
      picks.push({ color, count: counts[index], index });
    }
  }
  for (const pick of picks) await clickColor(page, pick.color);
  await confirmTake(page);
}

async function buyerTake(page, need, fill, targetColors) {
  const counts = await bankCounts(page);
  for (const [color, times] of Object.entries(need)) {
    await clickColor(page, color, times);
  }
  if (fill) {
    const already = new Set(Object.keys(need));
    const fillerPool = GEMS.map((color, index) => ({ color, count: counts[index], index }))
      .filter((item) => !already.has(item.color) && item.count > 0)
      .sort(
        (a, b) =>
          Number(targetColors.has(a.color)) - Number(targetColors.has(b.color)) || b.count - a.count,
      );
    if (fillerPool.length < fill) throw new Error('Not enough filler gem colors available');
    for (const item of fillerPool.slice(0, fill)) await clickColor(page, item.color);
  }
  await confirmTake(page);
}

async function reserveOne(page) {
  await page.locator('.market-tier__cards .gem-card-hit:not(.gem-card-hit--mini)').first().click();
  await page.waitForSelector('.modal-panel');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: '预留卡牌' }).click();
  await page.waitForSelector('.modal-panel', { state: 'detached', timeout: 5000 });
  await turnPassed(page);
}

async function runScenario() {
  let pair;
  let target = null;
  for (let attempt = 0; attempt < 4 && !target; attempt += 1) {
    if (pair) {
      await pair.hostContext.close();
      await pair.guestContext.close();
    }
    pair = await createPair(attempt);
    const labels = await pair.host
      .locator('.market-tier')
      .last()
      .locator('.gem-card-hit:not(.gem-card-hit--mini)')
      .evaluateAll((elements) => elements.map((element) => element.getAttribute('aria-label') ?? ''));
    for (let index = 0; index < labels.length; index += 1) {
      const parsed = parseTarget(labels[index]);
      if (parsed) {
        target = { index, label: labels[index], ...parsed };
        break;
      }
    }
  }
  if (!pair || !target) throw new Error('No suitable tier-1 target card after four attempts');
  const { host, guest, guestName, roomCode } = pair;
  const targetColors = new Set(Object.keys(target.costs));
  console.log(`room ${roomCode} · target ${target.label}`);

  let buyerActions = 0;
  for (let guard = 0; guard < 15; guard += 1) {
    const active = await waitForTurn([host, guest]);
    if (active === host) {
      if (buyerActions < target.plan.length) {
        const step = target.plan[buyerActions];
        await buyerTake(host, step.need, step.fill ?? 0, targetColors);
        buyerActions += 1;
      } else {
        const card = host
          .locator('.market-tier')
          .last()
          .locator('.gem-card-hit:not(.gem-card-hit--mini)')
          .nth(target.index);
        await card.click();
        await host.waitForSelector('.modal-panel');
        await host.waitForTimeout(300);
        const buyButton = host.locator('.modal-panel .btn--primary');
        if (await buyButton.isDisabled()) {
          throw new Error(
            `Buy button disabled: ${await host.locator('.pay-ledger__short').innerText().catch(() => 'no reason')}`,
          );
        }
        await host.screenshot({ path: 'test-results/e2e/02-buy-modal.png' });
        await buyButton.click();
        await host.waitForSelector('.modal-panel', { state: 'detached', timeout: 5000 });
        await turnPassed(host);
        break;
      }
    } else {
      await helperTake(guest, targetColors);
    }
  }
  if (buyerActions !== target.plan.length) throw new Error('Buyer never completed the purchase');

  await host.waitForFunction(
    () => [...document.querySelectorAll('.feed-item__copy p')].some((node) => node.textContent?.includes('购入了')),
    null,
    { timeout: 8000 },
  );
  await guest.waitForFunction(
    () => [...document.querySelectorAll('.feed-item__copy p')].some((node) => node.textContent?.includes('购入了')),
    null,
    { timeout: 8000 },
  );
  const feedOnGuest = await guest.locator('.feed').innerText();
  if (!feedOnGuest.includes('购入了')) throw new Error('Purchase did not synchronize to guest');

  // Guest reserves a card (receiving a gold token), then host does the same.
  await waitForTurn([host, guest]); // guest's turn after the purchase
  await reserveOne(guest);
  await waitForTurn([host, guest]);
  await reserveOne(host);
  await host.waitForFunction(
    () => document.querySelector('.player-card.is-self .player-card__meta')?.textContent?.includes('留牌 1'),
    null,
    { timeout: 8000 },
  );
  await guest.waitForFunction(
    () => [...document.querySelectorAll('.feed-item__copy p')].some((node) => node.textContent?.includes('预留了')),
    null,
    { timeout: 8000 },
  );

  // Share a chat message and confirm it appears live on both screens.
  await host.locator('.topbar-chat').click();
  await guest.locator('.topbar-chat').click();
  await host.waitForSelector('.side-panel.is-open');
  await guest.waitForSelector('.side-panel.is-open');
  await host.locator('.side-tab').filter({ hasText: '闲谈' }).click();
  await guest.locator('.side-tab').filter({ hasText: '闲谈' }).click();
  const message = '今晚的宝石，我全都要。';
  await guest.locator('.chat-input').fill(message);
  await guest.locator('.chat-input').press('Enter');
  await host.waitForFunction(
    (text) => [...document.querySelectorAll('.chat-message__body p')].some((node) => node.textContent?.includes(text)),
    message,
    { timeout: 8000 },
  );
  await host.screenshot({ path: 'test-results/e2e/03-game-chat.png' });

  // Reload the guest: the stored seat credential must reconnect without a join gate.
  await guest.reload({ waitUntil: 'networkidle' });
  await guest.waitForSelector('.board', { timeout: 15000 });
  const gateCount = await guest.locator('.gate').count();
  if (gateCount > 0) throw new Error('Reloaded guest was sent back to the invite gate');
  await guest.locator('.topbar-chat').click();
  await guest.waitForSelector('.side-panel.is-open');
  await guest.locator('.side-tab').filter({ hasText: '闲谈' }).click();
  await guest.waitForFunction(
    (text) => [...document.querySelectorAll('.chat-message__body p')].some((node) => node.textContent?.includes(text)),
    message,
    { timeout: 8000 },
  );

  console.log('PASS: invite → join → start → take gems → buy → reserve gold → live chat → reconnect');
  console.log(`guest: ${guestName}`);
  await hostContextCleanup(pair);
}

async function hostContextCleanup(pair) {
  await pair.guestContext.close();
  await pair.hostContext.close();
}

try {
  await runScenario();
  if (errors.length) {
    console.error('Browser console errors:');
    for (const error of errors) console.error(' -', error);
    process.exitCode = 1;
  } else {
    console.log('No browser console or page errors.');
  }
} catch (error) {
  console.error('E2E FAILED:', error);
  if (errors.length) {
    console.error('Browser console errors:');
    for (const entry of errors) console.error(' -', entry);
  }
  process.exitCode = 1;
} finally {
  await browser.close();
}

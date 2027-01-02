import { createServer } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
process.env.VITE_FIREBASE_API_KEY = '';
process.env.VITE_AUTH_TEST_MODE = '1';
process.env.VITE_API_URL = 'http://127.0.0.1:8057';
const server = await createServer({
  server: { host: '127.0.0.1', port: 5147, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(16000);
  page.on('pageerror', (err) => console.error(err.message.slice(0, 300)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text().slice(0, 250));
  });
  const entries = [
    {
      id: 'one',
      kind: 'piece',
      name: 'Blue denim',
      piece: {
        name: 'Blue denim',
        slot: 'Bottom',
        tags: '1990s',
        description: 'blue jeans',
      },
    },
    {
      id: 'two',
      kind: 'piece',
      name: 'Black slacks',
      piece: {
        name: 'Black slacks',
        slot: 'Bottom',
        tags: 'formal',
        description: 'black pants',
      },
    },
  ];
  await page.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.port === '5147') return r.continue();
    if (url.port !== '8057') return r.abort();
    const data = url.pathname.endsWith('/studio')
      ? { entries, jobs: [] }
      : url.pathname.endsWith('/entities')
        ? [
            {
              id: '00000000-0000-4000-8000-000000000001',
              entityType: 'personal',
              name: 'Test',
            },
          ]
        : url.pathname.endsWith('/characters')
          ? []
          : { balance: 42 };
    return r.fulfill({
      json: { success: true, data, pagination: { hasNextPage: false } },
    });
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      'characterbuilder.devUser',
      JSON.stringify({
        uid: 'test',
        email: 'test@example.test',
        displayName: 'Test',
      })
    )
  );
  await page.goto('http://127.0.0.1:5147/en/sheets');
  await page
    .getByText('Create costumes', { exact: true })
    .first()
    .waitFor()
    .catch(async (e) => {
      console.log((await page.locator('body').innerText()).slice(0, 800));
      throw e;
    });
  await page.getByText('Add to outfit', { exact: true }).first().click();
  await page.getByText('Add to outfit', { exact: true }).last().click();
  await page
    .getByText('Keep current selection', { exact: true })
    .first()
    .click();
  for (const tab of ['Sheets', 'Groups', 'Results', 'Library']) {
    await page.getByRole('button', { name: tab, exact: true }).first().click();
  }
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(250);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 2
      ),
      'horizontal overflow at ' + width
    );
  }
  console.log(
    'Wardrobe, conflict resolution, tabs, desktop and mobile widths passed'
  );
} finally {
  await browser.close();
  await server.close();
}

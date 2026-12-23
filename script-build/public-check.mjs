// node script-build/public-check.mjs [local-build-dir]
// Isolated browser. Intercept the dummy message before it leaves the browser.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';

const origin = 'https://map-styles.public.mesospharo.link';
const local = process.argv[2];
const dummy = 'sk-ant-test-only-1234567890';
const browser = await chromium.launch();
try {
	const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
	const unexpected = [], calls = [];
	await page.route('**/*', async route => {
		const request = route.request();
		const url = new URL(request.url());
		if (url.origin === origin && request.method() === 'GET') {
			if (local) return route.fulfill({ path: path.join(local, url.pathname === '/' ? 'index.html' : url.pathname) });
			return route.continue();
		}
		if (url.origin === 'https://api.anthropic.com' && url.pathname.startsWith('/v1/messages')) {
			const headers = await request.allHeaders();
			calls.push(headers['x-api-key'] === dummy || headers.authorization === 'Bearer ' + dummy);
			return route.fulfill({ status: 401, json: { type: 'error', error: { type: 'authentication_error', message: 'Dummy key intercepted' } } });
		}
		unexpected.push(url.origin);
		return route.abort();
	});
	const response = await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 60000 });
	assert.equal(response.status(), 200);
	if (!local) assert.match(response.headers()['content-security-policy'], /connect-src 'self' https:\/\/api\.anthropic\.com blob: data:;/);
	const exact = text => page.getByText(text, { exact: true }).first();
	await exact('Editor').click();
	// A map is kept in the browser, says so, and is there again after a reload. No place but the
	// browser is offered: no account to move it to, nothing to sign in to.
	await page.locator('.map-showcase-editor-tile.is-blank .map-showcase-editor-tile-hit').click();
	await page.locator('.map-showcase-editor-draft').waitFor();
	// The maps of the browser are assets of a partition kept in its database (react-doc: the storage
	// type browser), each with a record of kind map there; nothing of a map is in the local storage.
	const keptIdList = () => page.evaluate(async () => {
		const db = await new Promise((resolve, reject) => {
			const request = indexedDB.open('react-doc-asset-storage-browser');
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		const idList = [];
		for (const name of db.objectStoreNames) {
			const rowList = await new Promise((resolve, reject) => {
				const request = db.transaction(name).objectStore(name).getAll(IDBKeyRange.bound('r/', 'r/\uffff'));
				request.onsuccess = () => resolve(request.result);
				request.onerror = () => reject(request.error);
			});
			idList.push(...rowList.filter(row => row.kind === 'map').map(row => row.key));
		}
		db.close();
		return idList.sort();
	});
	await page.waitForFunction(() => document.querySelector('.map-showcase-version-count')?.textContent.trim() === '1');
	const idList = await keptIdList();
	assert.equal(idList.length, 1);
	assert.equal(await page.evaluate(() => localStorage.getItem('map-styles.showcase.draftList')), null);
	// Every Save keeps a version: the map renamed and saved has two, an earlier one is looked at and
	// switched to, and the history is there again after a reload.
	const versionCount = page.locator('.map-showcase-editor-head .map-showcase-version-count');
	await page.locator('.map-showcase-editor-name .map-showcase-icon-button').click();
	await page.locator('.map-showcase-editor-name-field').fill('Saved once');
	await page.keyboard.press('Enter');
	await page.locator('.map-showcase-editor-head').getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForFunction(() => document.querySelector('.map-showcase-version-count')?.textContent.trim() === '2');
	await page.locator('.map-showcase-version-button').click();
	const versionRow = number => page.locator('.map-showcase-version .folder-body-row').filter({ has: page.locator('.map-showcase-version-number', { hasText: new RegExp('^' + number + '$') }) });
	await versionRow(1).click();
	assert.equal(await page.locator('.map-showcase-version-mark').innerText(), 'Earlier version');
	await page.locator('.map-showcase-version-fit .map-block-map').waitFor();
	await page.locator('.map-showcase-version').getByRole('button', { name: 'Switch to this version' }).click();
	await page.locator('.map-showcase-version-said', { hasText: 'Version 1 is in the editor now.' }).waitFor();
	assert.match(await versionRow(1).innerText(), /current/);
	assert.equal(await page.locator('.map-showcase-version .map-showcase-version-number').count(), 2);
	await page.keyboard.press('Escape');
	assert.equal((await versionCount.innerText()).trim(), '1 / 2');
	assert.equal(await page.locator('.map-showcase-editor-head-name').innerText(), 'New map');
	await page.reload({ waitUntil: 'domcontentloaded' });
	await page.locator('.map-showcase-editor-row:not(.is-home)').first().waitFor();
	assert.deepEqual(await keptIdList(), idList);
	await page.locator('.map-showcase-editor-row:not(.is-home)').first().click();
	await page.waitForFunction(() => document.querySelector('.map-showcase-version-count')?.textContent.trim() === '1 / 2');
	await page.locator('.map-showcase-editor-row.is-home').click();
	assert.equal(await page.locator('.map-showcase-editor-row .map-styles-keep-mark[data-place="browser"]').count(), 1);
	assert.equal(await page.locator('.map-styles-keep-mark[data-place="account"], .map-styles-keep-switch').count(), 0);
	await page.locator('.map-showcase-editor-row-more').first().click();
	assert.doesNotMatch(await page.locator('.doc-edit-mode-menu').last().innerText(), /account/i);
	await page.keyboard.press('Escape');
	await page.locator('.map-showcase-assistant-toggle').click();
	await page.getByText(/paste one first/i).first().waitFor();
	assert.doesNotMatch(await page.locator('body').innerText(), /Sign in|shared key/i);
	assert.equal(calls.length, 0);
	await exact('Key: none').click();
	await exact('Paste a key…').click();
	await page.getByPlaceholder('Paste a key of your own').fill(dummy);
	await exact('Save').click();
	await page.keyboard.press('Escape');
	const input = page.locator('.ai-chat-box-typing');
	await input.click();
	await page.keyboard.type('Show my maps');
	const answer = page.waitForResponse(r => r.url().startsWith('https://api.anthropic.com/v1/messages'), {timeout: 12000});
	await page.locator('.ai-chat-box-send').click({timeout:5000});
	await answer;
	assert.deepEqual(calls, [true]);
	// The conversation is kept in the browser too: listed again after a reload, marked as the browser's.
	await page.reload({ waitUntil: 'domcontentloaded' });
	await page.locator('.map-showcase-assistant-toggle').waitFor();
	if (!await page.locator('.ai-conversation-button').count()) await page.locator('.map-showcase-assistant-toggle').click();
	await page.locator('.ai-conversation-button').click();
	await page.locator('.ai-conversation-row').first().waitFor();
	assert.match(await page.locator('.ai-conversation-row').first().innerText(), /Show my maps/);
	assert.doesNotMatch(await page.locator('body').innerText(), /Sign in|shared key|Your account/i);
	// The documents of the package are behind the bar of the portal: its overview first, the design
	// documents in the side panel as the package arranges them, then what is of this site.
	await page.goto(origin, { waitUntil: 'domcontentloaded' });
	await exact('Documents').click();
	// (the item of the side panel: the overview links to the same documents in its text)
	const docItem = id => page.locator(`a[href*="${encodeURIComponent('/__doc-item/' + id)}"]`).first();
	await docItem('map-block-data').waitFor();
	assert.ok(await page.locator('a[href*="__doc-item"]').count() >= 20);
	await page.locator('.map-block-object-view').first().waitFor();
	await docItem('site').click();
	await page.getByText(/stay in this browser/).first().waitFor();
	assert.deepEqual(unexpected, []);
	console.log('Public editor opened without sign-in. A map and a conversation were kept in the browser and read back, the map with its versions: saved twice, switched to the first, the history there after a reload. Only the direct Claude request left the site, with the visitor key. The documents of the package open from the bar.');
} finally {
	await browser.close();
}

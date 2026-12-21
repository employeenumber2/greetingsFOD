const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { readFile } = require('node:fs/promises');
const { chromium } = require('playwright');

const site = process.env.GFOD_URL || pathToFileURL(resolve(__dirname, '../index.html')).href;
let browser;

before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

async function visit(t, route = 'home') {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(response.url());
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(site + '#' + route);
  await page.waitForSelector('#' + route);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

test('typed commands, script switch, long press and help', async t => {
  const page = await visit(t);
  await page.tap('#language');
  await page.reload();
  await page.waitForSelector('html.translated');
  assert.match(await page.innerText('h1'), /𐑜𐑮𐑰𐑑𐑦𐑙𐑟/);
  await page.click('.menu a', { delay: 650 });
  await page.waitForSelector('html:not(.translated)');
  assert.ok(await page.isVisible('#home'));
  await page.keyboard.type('read');
  assert.equal(await page.innerText('#response'), '𐑮𐑰𐑛');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#cover');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#home');
  await page.fill('#command', 'hello from outer darkness and welcome to the great big world of words');
  const menu = await page.locator('.menu').boundingBox();
  const output = await page.locator('#response').boundingBox();
  assert.ok(output.y >= menu.y + menu.height);
  await page.keyboard.press('Enter');
  assert.match(await page.innerText('#response'), /Unknown command/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  await page.tap('[data-command=play]');
  await page.waitForSelector('#study');
  assert.equal(await page.isVisible('#guide'), false);
});

async function swipe(page, dx, dy = 0) {
  const session = await page.context().newCDPSession(page);
  const bounds = await page.locator('#pages').boundingBox();
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  const move = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  await move('touchStart', [{ x, y }]);
  for (let i = 1; i <= 5; i++) await move('touchMove', [{ x: x + dx * i/5, y: y + dy * i/5 }]);
  await move('touchEnd', []);
  await session.detach();
}

test('swiping, bookmarks and finishing the sample', async t => {
  const page = await visit(t, 'chapter');
  await page.tap('#begin');
  const controls = page.locator('.reader-controls');
  const start = await controls.boundingBox();
  await swipe(page, 30, -60);
  assert.equal(await page.innerText('#page-count'), '1 / 3');
  await swipe(page, -140);
  assert.equal(await page.innerText('#page-count'), '2 / 3');
  assert.equal((await controls.boundingBox()).y, start.y);
  await page.tap('#page-count');
  await page.tap('#text-size');
  await page.tap('.back');
  await page.waitForSelector('#bookmark.saved');
  assert.match(await page.innerText('#bookmark'), /2\/3/);
  await page.reload();
  await page.tap('.menu a[href="#chapter"]');
  await page.waitForSelector('#reader.large');
  assert.equal(await page.innerText('#page-count'), '2 / 3');
  await swipe(page, 140);
  assert.equal(await page.innerText('#page-count'), '1 / 3');
  await page.keyboard.press('ArrowRight');
  await page.tap('#next');
  await swipe(page, -140);
  assert.equal(await page.innerText('#page-count'), '3 / 3');
  await page.tap('#next');
  await page.waitForSelector('#home');
  assert.equal(await page.innerText('#bookmark'), 'Book One');
});

test('sound key, one wrong attempt, one revealed answer and a focused retry', async t => {
  const page = await visit(t, 'principles');
  const key = await page.locator('#sound-key .shaw').allTextContents();
  assert.equal(key.join(''), '𐑗𐑨𐑐𐑑𐑼𐑢𐑳𐑯');
  await page.tap('#practice');
  await page.tap('#answers [value="k key"]');
  await page.tap('#reference');
  await page.tap('#practice');
  assert.ok(await page.isDisabled('#answers [value="k key"]'));
  const choose = async value => {
    await page.tap('#answers [value="' + value + '"]');
    await page.tap('#advance');
  };
  await choose('ch chair');
  await page.tap('#reveal');
  await page.tap('#advance');
  for (const sound of ['p pen','t tea','er letter','w wind','u sun','n net']) await choose(sound);
  assert.match(await page.innerText('#result'), /6 of 8/);
  await page.tap('#retry');
  assert.equal(await page.innerText('#score'), '1 / 2');
  await choose('ch chair');
  await choose('a cat');
  assert.match(await page.innerText('#result'), /2 of 2/);
  assert.equal(await page.isVisible('#retry'), false);
  await page.tap('#replay');
  assert.equal(await page.innerText('#score'), '1 / 8');
});

test('a Shavian command opens Cache and both faces link to the original postcard', async t => {
  const page = await visit(t);
  await page.fill('#command', '𐑒𐑨𐑖');
  await page.tap('#terminal button');
  await page.tap('#card');
  assert.ok(await page.isVisible('.reverse'));
  const path = resolve(__dirname, '../assets/neffs-gondola.webp');
  if (site.startsWith('file:')) {
    assert.equal(await page.innerText('#cache .action'), 'Open front');
    const [image] = await Promise.all([page.context().waitForEvent('page'), page.tap('#cache .action')]);
    await image.waitForURL(pathToFileURL(path).href);
    await image.close();
  } else {
    assert.equal(await page.innerText('#cache .action'), 'Save front');
    const [download] = await Promise.all([page.waitForEvent('download'), page.tap('#cache .action')]);
    assert.deepEqual(await readFile(await download.path()), await readFile(path));
  }
  await page.tap('#flip');
  assert.ok(await page.isVisible('#card .postcard'));
});

test('phone, tablet and desktop layouts keep navigation and practice controls in view', async t => {
  const page = await visit(t);
  await page.tap('.menu a[href="#principles"]');
  await page.tap('#practice');
  const sizes = [[320,568],[360,640],[375,667],[390,844],[412,800],[430,932],[568,320],
    [667,375],[740,360],[844,390],[852,393],[915,412],[1024,600],[768,1024],[1024,768],
    [1080,1920],[1280,720],[1440,900],[1920,1080]];
  const overflow = [];
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    for (const route of ['home','chapter','cache','principles']) {
      await page.evaluate(hash => location.hash = hash, route);
      await page.waitForSelector('#' + route);
      const [w,h] = await page.evaluate(() => [document.documentElement.scrollWidth, document.body.scrollHeight]);
      if (w > width || h > height + 1) overflow.push({width,height,route,w,h});
    }
  }
  assert.deepEqual(overflow, []);
});

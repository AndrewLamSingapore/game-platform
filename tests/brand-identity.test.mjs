import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const publicHost = 'https://living-worlds-andrew-lam-singapore.vercel.app';

test('Living Worlds is the only customer-facing product name', () => {
  for (const path of ['index.html', 'product-previews.html', 'docs/repository-banner.svg']) {
    const content = read(path);
    assert.match(content, /Living Worlds|LIVING WORLDS/, `${path} uses the Living Worlds identity`);
    assert.doesNotMatch(content, /Game Platform|GAME PLATFORM/, `${path} does not expose the retired brand`);
  }
  assert.equal(JSON.parse(read('package.json')).name, 'living-worlds');
});

test('public metadata uses the verified Living Worlds domain', () => {
  assert.ok(read('index.html').includes(`<link rel="canonical" href="${publicHost}/">`));
  assert.ok(read('product-previews.html').includes(`<link rel="canonical" href="${publicHost}/product-previews.html">`));
  assert.ok(read('robots.txt').includes(`${publicHost}/sitemap.xml`));
  assert.ok(read('sitemap.xml').includes(`${publicHost}/`));
  assert.ok(read('ecosystem-link.js').includes(`${publicHost}/`));
});

test('the public showcase promotes only current Living Worlds imagery and honest previews', () => {
  const showcase = read('product-previews.html');
  assert.doesNotMatch(showcase, /<video\b|live-capture-v2-|game-trailer-60s|game-teaser-15s/,
    'historical pre-rename recordings must not be presented as current product videos');
  assert.match(showcase, /Interface preview only/);
  assert.match(showcase, /not yet a saved or playable game/);
  assert.match(showcase, /Read the deployment status and release gates/);
  const status = read('docs/PRODUCTION_DEPLOYMENT_STATUS_20261129.md');
  assert.match(status, /Tabletop Mode is not a live playable or saved game/);
  assert.match(status, /NO-GO/);
  for (const asset of ['ashen-gate-cast.webp', 'neon-midnight-cast.webp',
    'last-expedition-cast.webp', 'ashen-gate.webp']) {
    assert.ok(showcase.includes(`/assets/worlds/${asset}`));
    assert.ok(existsSync(new URL(`../assets/worlds/${asset}`, import.meta.url)));
  }
  assert.match(read('index.html'), /Explore Living Worlds and tabletop previews/);
});

test('outdated public capture URLs are retired through a narrow Vercel redirect', () => {
  const redirects = JSON.parse(read('vercel.json')).redirects;
  assert.deepEqual(redirects, [{
    source: '/assets/previews/live-capture-v2-20261024-45a79efc/:path*',
    destination: '/product-previews',
    permanent: true,
  }]);
  assert.doesNotMatch(read('product-previews.html'), /live-capture-v2-20261024-45a79efc/);
});

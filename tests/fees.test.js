// Run: node --test test/fees.test.js
// Walmart cases are Walmart's own published WFS examples; Amazon cases come from the 2026 and 2027 rate cards.
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../fees.js');

const wfs = (l, w, h, weight, price = 20) => F.r2(F.wfsFee({ l, w, h, weight, price }, F.CAT.home).lines.reduce((s, x) => s + x[1], 0));

test('WFS matches every example on Walmart\'s pricing pages', () => {
  assert.equal(wfs(1, 1, 2, 0.13), 3.45);          // lip balm
  assert.equal(wfs(18.6, 10.5, 3, 3.7), 6.15);     // frying pan
  assert.equal(wfs(14.5, 7, 7, 5.97), 6.95);       // bedding set
  assert.equal(wfs(28.74, 12.6, 11.42, 15.9), 14.55); // vacuum
  assert.equal(wfs(49, 7.7, 26.4, 25.6), 28.95);   // mountain bike (oversize)
  assert.equal(wfs(22.85, 9.85, 20.09, 36.3), 16.95); // office chair
  assert.equal(wfs(43, 17, 17, 55.8), 36.15);      // queen mattress (oversize by girth)
  assert.equal(wfs(12, 10, 10, 6), 7.75);          // bike basket, WFS calculator example
});

test('WFS surcharges', () => {
  const low = F.wfsFee({ l: 6, w: 4, h: 2, weight: 0.5, price: 8 }, F.CAT.home).lines.map(l => l[1]);
  assert.deepEqual(low, [3.45, 1]);
  const apparel = F.wfsFee({ l: 10, w: 8, h: 1, weight: 0.5, price: 20 }, F.CAT.clothing).lines.map(l => l[1]);
  assert.deepEqual(apparel, [3.45, 0.5]);
});

test('Amazon size tiers', () => {
  assert.equal(F.amazonTier({ weight: 0.375, l: 8, w: 6, h: 0.5 }), 'small');
  assert.equal(F.amazonTier({ weight: 0.375, l: 8, w: 6, h: 1 }), 'large');
  assert.equal(F.amazonTier({ weight: 1.2, l: 8, w: 6, h: 0.5 }), 'large');
  assert.equal(F.amazonTier({ weight: 5, l: 20, w: 10, h: 6 }), 'bulky');
  assert.equal(F.amazonTier({ weight: 22, l: 16, w: 12, h: 8 }), 'bulky');
});

test('FBA fulfillment fee with the 3.5% surcharge', () => {
  const small = { weight: 6 / 16, l: 8, w: 6, h: 0.5, price: 25 };
  assert.equal(F.fbaFee({ ...small, card: '2026' }).base, 3.45);     // amzprep worked example
  assert.equal(F.fbaFee({ ...small, card: '2026' }).fee, F.r2(3.45 * 1.035));
  assert.equal(F.fbaFee({ ...small, card: '2027' }).base, 3.92);
  assert.equal(F.fbaFee({ ...small, price: 8, card: '2027' }).base, 2.80);
  assert.equal(F.fbaFee({ ...small, price: 60, card: '2027' }).base, 4.47);
  // large standard billed on dimensional weight: 10x8x3 = 1.73 lb
  assert.equal(F.fbaFee({ weight: 1, l: 10, w: 8, h: 3, price: 30, card: '2027' }).base, 5.72);
  // exactly $10 and $50 use the $10 to $50 band
  assert.equal(F.fbaFee({ weight: 1, l: 10, w: 8, h: 3, price: 10, card: '2027' }).base, 5.72);
  assert.equal(F.fbaFee({ weight: 1, l: 10, w: 8, h: 3, price: 50, card: '2027' }).base, 5.72);
  // over 3 lb: base + $0.08 per 4 oz
  assert.equal(F.fbaFee({ weight: 4.1, l: 10, w: 8, h: 4, price: 30, card: '2027' }).base, F.r2(7.16 + 0.4));
  assert.equal(F.fbaFee({ weight: 5, l: 20, w: 10, h: 6, price: 30 }), null);
});

test('Amazon referral rules', () => {
  const ref = (cat, price) => F.channelCosts('fbm', { cat, price }).lines[0].amount;
  assert.equal(ref('beauty', 9.99), 0.80);
  assert.equal(ref('beauty', 12), 1.80);
  assert.equal(ref('clothing', 25), 4.25);
  assert.equal(ref('clothing', 12), 0.60);
  assert.equal(ref('elec_acc', 150), 19.00);
  assert.equal(ref('toys', 1.5), 0.30);      // $0.30 minimum
  assert.equal(ref('grocery', 2), 0.16);     // no minimum
  assert.equal(ref('electronics', 200), 16.00);
});

test('Walmart referral rules', () => {
  const ref = (cat, price) => F.channelCosts('wmp', { cat, price }).lines[0].amount;
  assert.equal(ref('clothing', 25), 3.75);   // Walmart tops out at 15% for apparel
  assert.equal(ref('baby', 9), 0.72);
  assert.equal(ref('elec_acc', 150), 19.00);
});

test('Media closing fee and Individual plan', () => {
  const lines = F.channelCosts('fbm', { cat: 'books', price: 20, plan: 'individual' }).lines.map(l => l.amount);
  assert.deepEqual(lines, [3.00, 1.80, 0.99]);
});

test('Unit cost includes tax and cashback', () => {
  assert.equal(F.unitCost({ buy: 10, taxPct: 7.5, cashbackPct: 5 }), F.r2(10 * 1.075 * 0.95));
});

test('analyze: verdict and max shelf price are consistent', () => {
  const deal = { buy: 12, taxPct: 7, price: 34.99, cat: 'toys', weight: 1.2, l: 10, w: 8, h: 3, inboundPerLb: 0.4, labelCost: 6, card: '2027', qty: 3 };
  const rules = { minRoi: 30, minProfit: 3 };
  const a = F.analyze(deal, rules);
  assert.equal(a.list.length, 6);
  assert.ok(['buy', 'maybe', 'pass'].includes(a.verdict));
  const at = F.analyze({ ...deal, buy: a.maxShelf, taxPct: 7 }, rules);
  assert.ok(at.best.profit >= 3 - 0.02, 'profit at max shelf ' + at.best.profit);
  assert.ok(at.best.roi >= 30 - 0.2, 'roi at max shelf ' + at.best.roi);
  assert.equal(a.qtyProfit, F.r2(a.best.profit * 3));
});

test('priceFor finds the lowest price for a target profit on every channel', () => {
  const deal = { buy: 8, cat: 'beauty', weight: 0.5, l: 6, w: 4, h: 2, labelCost: 5, card: '2027' };
  for (const ch of F.CHANNELS) {
    for (const target of [2, 5, 15]) {
      const p = F.priceFor(ch.id, deal, target);
      assert.ok(p != null, ch.id);
      assert.ok(F.outcome(ch.id, { ...deal, price: p }).profit >= target, `${ch.id} ${target} at ${p}`);
      assert.ok(F.outcome(ch.id, { ...deal, price: F.r2(p - 0.01) }).profit < target, `${ch.id} ${target} below ${p}`);
    }
  }
});

test('Mileage rate by date', () => {
  assert.equal(F.mileageRate('2026-06-30'), 0.725);
  assert.equal(F.mileageRate('2026-07-01'), 0.76);
});

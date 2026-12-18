/* Endcap fee engine: what it costs to resell a retail item on Amazon, Walmart and eBay (US sellers).
   Rates checked on 2026-12-17 against the pages linked in SOURCES.
   Pure functions only: no DOM, no storage. Used by app.html, index.html and test/fees.test.js.

   A deal looks like:
     { buy, qty, taxPct, cashbackPct,          what you pay at the store
       price, cat, weight, l, w, h,             what it sells for, its category, unit weight (lb) and box (in)
       labelCost, inboundPerLb, prepPerUnit,    your shipping and prep costs
       storageMonths, card, plan, buyerTaxPct,  FBA storage, rate card ('2027' or '2026'), 'pro' or 'individual'
       fbaOverride, hazmat }                    exact FBA fee from Amazon, if you have it */
(function (root) {
  'use strict';

  var VERIFIED = '2026-12-17';
  var INF = 1e12;
  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function num(v) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : 0; }

  /* Referral rules. A number is a flat percent. band: the whole total at one rate, picked by total.
     portion: each slice of the total at its own rate. */
  function applyRule(r, total) {
    if (typeof r === 'number') return total * r / 100;
    var i;
    if (r.band) { for (i = 0; i < r.band.length; i++) if (total <= r.band[i][0]) return total * r.band[i][1] / 100; }
    if (r.portion) {
      var fee = 0, prev = 0;
      for (i = 0; i < r.portion.length; i++) {
        var cap = r.portion[i][0], part = Math.min(total, cap) - prev;
        if (part > 0) fee += part * r.portion[i][1] / 100;
        prev = cap; if (total <= cap) break;
      }
      return fee;
    }
    return total * 0.15;
  }
  function ruleText(r) {
    if (typeof r === 'number') return r + '%';
    if (r.band) return r.band.map(function (b, i) { return b[1] + '%' + (b[0] < INF ? ' up to $' + b[0] : ' above $' + r.band[i - 1][0]); }).join(', ');
    if (r.portion) return r.portion.map(function (b, i) { return b[1] + '%' + (b[0] < INF ? ' on the first $' + b[0] : ' above $' + r.portion[i - 1][0]); }).join(', ');
    return '15%';
  }

  /* Categories, with Amazon's and Walmart Marketplace's referral rules. */
  var CATS = [
    { id: 'toys', name: 'Toys & games', amz: 15, wmt: 15 },
    { id: 'home', name: 'Home & kitchen', amz: 15, wmt: 15 },
    { id: 'beauty', name: 'Beauty, health & personal care', amz: { band: [[10, 8], [INF, 15]] }, wmt: { band: [[10, 8], [INF, 15]] } },
    { id: 'grocery', name: 'Grocery', amz: { band: [[15, 8], [INF, 15]] }, wmt: { band: [[15, 8], [INF, 15]] }, noMin: true },
    { id: 'baby', name: 'Baby', amz: { band: [[10, 8], [INF, 15]] }, wmt: { band: [[10, 8], [INF, 15]] } },
    { id: 'clothing', name: 'Clothing & accessories', amz: { band: [[15, 5], [20, 10], [INF, 17]] }, wmt: { band: [[15, 5], [20, 10], [INF, 15]] }, apparel: true },
    { id: 'shoes', name: 'Shoes, handbags & sunglasses', amz: 15, wmt: 15 },
    { id: 'elec_acc', name: 'Electronics accessories', amz: { portion: [[100, 15], [INF, 8]] }, wmt: { portion: [[100, 15], [INF, 8]] } },
    { id: 'electronics', name: 'Consumer electronics', amz: 8, wmt: 8 },
    { id: 'games', name: 'Video games', amz: 15, wmt: 15, noMin: true, closing: 1.8 },
    { id: 'consoles', name: 'Video game consoles', amz: 8, wmt: 8, noMin: true, closing: 1.8 },
    { id: 'sports', name: 'Sports & outdoors', amz: 15, wmt: 15 },
    { id: 'office', name: 'Office products', amz: 15, wmt: 15 },
    { id: 'pet', name: 'Pet supplies', amz: 15, wmt: 15 },
    { id: 'tools', name: 'Tools & home improvement', amz: 15, wmt: 15 },
    { id: 'auto', name: 'Automotive', amz: 12, wmt: 12 },
    { id: 'books', name: 'Books', amz: 15, wmt: 15, closing: 1.8 },
    { id: 'other', name: 'Everything else', amz: 15, wmt: 15 }
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c.id] = c; });

  /* Amazon FBA fulfillment fees, non-apparel, non-peak, before the 3.5% fuel and logistics surcharge.
     Price bands: under $10, $10 to $50 (both ends included), over $50. */
  var FBA = {
    '2026': {
      label: '2026 rates (until Jan 14, 2027)',
      small: [[2, [2.43, 3.32, 3.58]], [4, [2.49, 3.42, 3.68]], [6, [2.56, 3.45, 3.71]], [8, [2.66, 3.54, 3.80]], [10, [2.77, 3.68, 3.94]], [12, [2.82, 3.78, 4.04]], [14, [2.92, 3.91, 4.17]], [16, [2.95, 3.96, 4.22]]],
      large: [[0.25, [2.91, 3.73, 3.99]], [0.5, [3.13, 3.95, 4.21]], [0.75, [3.38, 4.20, 4.46]], [1, [3.78, 4.60, 4.86]], [1.25, [4.22, 5.04, 5.30]], [1.5, [4.60, 5.42, 5.68]], [1.75, [4.75, 5.57, 5.83]], [2, [5.00, 5.82, 6.08]], [2.25, [5.10, 5.92, 6.18]], [2.5, [5.28, 6.10, 6.36]], [2.75, [5.44, 6.26, 6.52]], [3, [5.85, 6.67, 6.93]]],
      over3: [6.15, 6.97, 7.23]
    },
    '2027': {
      label: '2027 rates (from Jan 15, 2027)',
      small: [[2, [2.64, 3.75, 4.31]], [4, [2.72, 3.78, 4.34]], [6, [2.80, 3.92, 4.47]], [8, [2.83, 3.97, 4.53]], [10, [2.87, 4.06, 4.62]], [12, [2.92, 4.16, 4.73]], [14, [2.96, 4.30, 4.85]], [16, [2.99, 4.32, 4.88]]],
      large: [[0.25, [2.91, 3.79, 4.35]], [0.5, [3.13, 4.01, 4.57]], [0.75, [3.38, 4.26, 4.83]], [1, [3.78, 4.67, 5.23]], [1.25, [4.22, 5.19, 5.75]], [1.5, [4.60, 5.57, 6.14]], [1.75, [4.75, 5.72, 6.29]], [2, [5.00, 5.98, 6.54]], [2.25, [5.10, 6.08, 6.64]], [2.5, [5.28, 6.26, 6.83]], [2.75, [5.44, 6.42, 6.99]], [3, [5.85, 6.85, 7.41]]],
      over3: [6.15, 7.16, 7.73]
    }
  };
  var FUEL = 0.035;          // fuel and logistics surcharge on the FBA fulfillment fee, since April 17, 2026
  var FBA_STORAGE = 0.78;    // per cubic foot per month, standard size, January to September
  var WFS_STORAGE = 0.75;    // per cubic foot per month

  function dims(d) {
    var s = [num(d.l), num(d.w), num(d.h)].sort(function (a, b) { return b - a; });
    return { a: s[0], b: s[1], c: s[2], cuft: s[0] * s[1] * s[2] / 1728, dimWt: s[0] * s[1] * s[2] / 139 };
  }

  /* Amazon size tier: small standard, large standard, or bulky (anything bigger). */
  function amazonTier(d) {
    var w = num(d.weight), x = dims(d);
    if (w <= 1 && x.a <= 15 && x.b <= 12 && x.c <= 0.75) return 'small';
    if (x.a <= 18 && x.b <= 14 && x.c <= 8 && Math.max(w, x.dimWt) <= 20) return 'large';
    return 'bulky';
  }
  function band(price) { return price < 10 ? 0 : price <= 50 ? 1 : 2; }

  /* FBA fulfillment fee per unit, surcharge included. null when the item is bulky (use Amazon's calculator). */
  function fbaFee(d) {
    var C = FBA[d.card] || FBA['2027'], b = band(num(d.price)), t = amazonTier(d), x = dims(d), w = num(d.weight), base = null, i;
    if (t === 'small') { var oz = w * 16; for (i = 0; i < C.small.length; i++) if (oz <= C.small[i][0] + 1e-9) { base = C.small[i][1][b]; break; } }
    else if (t === 'large') {
      var sw = Math.max(w, x.dimWt);
      for (i = 0; i < C.large.length; i++) if (sw <= C.large[i][0] + 1e-9) { base = C.large[i][1][b]; break; }
      if (base == null) base = C.over3[b] + 0.08 * Math.ceil((sw - 3) / 0.25 - 1e-9);
    }
    if (base == null) return null;
    return { tier: t, base: r2(base), fee: r2(base * (1 + FUEL)), shipWt: t === 'small' ? w : Math.max(w, x.dimWt) };
  }

  /* Walmart Fulfillment Services fee per unit. */
  function wfsShipWt(d) {
    var w = num(d.weight), x = dims(d);
    var basis = w < 1 ? w : Math.max(w, x.dimWt);
    return Math.max(1, Math.ceil(basis + 0.25 - 1e-9));
  }
  function wfsFee(d, cat) {
    var x = dims(d), sw = wfsShipWt(d), lines = [];
    var girth = x.a + 2 * (x.b + x.c);
    var over2 = x.a > 96 || girth > 130;
    var over1 = !over2 && (x.a > 48 || x.b > 30 || girth > 105);
    var lb = over2 ? Math.max(sw, 90) : sw;
    var base = lb <= 1 ? 3.45 : lb === 2 ? 4.95 : lb === 3 ? 5.45 : lb <= 20 ? 5.75 + 0.4 * (lb - 4) : lb <= 30 ? 15.55 + 0.4 * (lb - 21) : lb <= 50 ? 14.55 + 0.4 * (lb - 31) : 17.55 + 0.4 * (lb - 51);
    lines.push(['WFS fulfillment (' + lb + ' lb)', base]);
    if (cat && cat.apparel) lines.push(['Apparel surcharge', 0.5]);
    if (d.hazmat) lines.push(['Hazmat surcharge', 0.5]);
    if (num(d.price) < 10) lines.push(['Under-$10 surcharge', 1]);
    if (over1) lines.push(['Oversize surcharge', 3]);
    if (over2) lines.push(['Oversize surcharge', 20]);
    return { lines: lines, shipWt: sw };
  }

  function amazonReferral(cat, total) {
    var f = applyRule(cat.amz, total);
    return cat.noMin ? f : Math.max(f, 0.3);
  }

  var CHANNELS = [
    { id: 'fba', name: 'Amazon FBA', short: 'Amazon FBA', market: 'amazon' },
    { id: 'fbm', name: 'Amazon, you ship', short: 'Amazon FBM', market: 'amazon' },
    { id: 'wfs', name: 'Walmart WFS', short: 'Walmart WFS', market: 'walmart' },
    { id: 'wmp', name: 'Walmart, you ship', short: 'Walmart', market: 'walmart' },
    { id: 'ebay', name: 'eBay', short: 'eBay', market: 'ebay' },
    { id: 'local', name: 'Local / cash', short: 'Local', market: 'local' }
  ];
  var CH = {}; CHANNELS.forEach(function (c) { CH[c.id] = c; });

  function unitCost(d) {
    return r2(num(d.buy) * (1 + num(d.taxPct) / 100) * (1 - num(d.cashbackPct) / 100));
  }

  /* Fees and costs for one channel at one sale price. Returns lines that come out of the sale. */
  function channelCosts(id, d) {
    var cat = CAT[d.cat] || CAT.other, p = num(d.price), x = dims(d), lines = [], note = '';
    if (p <= 0) return { lines: [], total: 0, note: '' };
    if (id === 'fba' || id === 'fbm') {
      lines.push(['Referral (' + ruleText(cat.amz) + ')', amazonReferral(cat, p)]);
      if (cat.closing) lines.push(['Closing fee (media)', cat.closing]);
      if (d.plan === 'individual') lines.push(['Individual plan per-item fee', 0.99]);
      if (id === 'fba') {
        var f = num(d.fbaOverride) > 0 ? { fee: num(d.fbaOverride), tier: 'manual', shipWt: Math.max(num(d.weight), x.dimWt) } : fbaFee(d);
        if (!f) { note = 'Bulky item: enter the FBA fee from Amazon\'s Revenue Calculator.'; }
        else {
          lines.push([f.tier === 'manual' ? 'FBA fulfillment (your figure)' : 'FBA fulfillment, ' + (f.tier === 'small' ? 'small' : 'large') + ' standard, incl. 3.5% surcharge', f.fee]);
          if (cat.apparel && f.tier !== 'manual') note = 'Clothing uses Amazon\'s apparel rate card, which runs a little higher. Enter the exact FBA fee for a precise number.';
        }
        var sm = num(d.storageMonths);
        if (sm > 0) lines.push(['Storage, ' + sm + ' mo', x.cuft * FBA_STORAGE * sm]);
        var inb = num(d.inboundPerLb) * Math.max(num(d.weight), x.dimWt);
        if (inb > 0) lines.push(['Shipping to Amazon', inb]);
        if (num(d.prepPerUnit) > 0) lines.push(['Prep and labels', num(d.prepPerUnit)]);
      } else if (num(d.labelCost) > 0) lines.push(['Your shipping label', num(d.labelCost)]);
    } else if (id === 'wfs' || id === 'wmp') {
      lines.push(['Referral (' + ruleText(cat.wmt) + ')', applyRule(cat.wmt, p)]);
      if (id === 'wfs') {
        var wf = wfsFee(d, cat); lines = lines.concat(wf.lines);
        var sm2 = num(d.storageMonths);
        if (sm2 > 0) lines.push(['Storage, ' + sm2 + ' mo', x.cuft * WFS_STORAGE * sm2]);
        var inb2 = num(d.inboundPerLb) * Math.max(num(d.weight), x.dimWt);
        if (inb2 > 0) lines.push(['Shipping to Walmart', inb2]);
        if (num(d.prepPerUnit) > 0) lines.push(['Prep and labels', num(d.prepPerUnit)]);
      } else if (num(d.labelCost) > 0) lines.push(['Your shipping label', num(d.labelCost)]);
    } else if (id === 'ebay') {
      var t = p + p * num(d.buyerTaxPct) / 100;
      lines.push(['Final value fee (13.6%)', 0.136 * t]);
      lines.push(['Per-order fee', t > 10 ? 0.4 : 0.3]);
      if (num(d.labelCost) > 0) lines.push(['Your shipping label', num(d.labelCost)]);
    }
    var out = lines.map(function (l) { return { label: l[0], amount: r2(l[1]) }; });
    return { lines: out, total: r2(out.reduce(function (s, l) { return s + l.amount; }, 0)), note: note };
  }

  function outcome(id, d) {
    var c = channelCosts(id, d), cost = unitCost(d), p = num(d.price);
    var profit = r2(p - c.total - cost);
    return { id: id, name: CH[id].name, costs: c, unitCost: cost, profit: profit, roi: cost > 0 ? profit / cost * 100 : null, margin: p > 0 ? profit / p * 100 : null, blocked: !!c.note && /^Bulky/.test(c.note) };
  }

  /* Analyze every channel, rank by profit, and judge against the buy rules. */
  function analyze(d, rules, ids) {
    rules = rules || {};
    var list = (ids || CHANNELS.map(function (c) { return c.id; })).map(function (id) { return outcome(id, d); });
    list.sort(function (a, b) { return (a.blocked - b.blocked) || (b.profit - a.profit); });
    var best = list.filter(function (o) { return !o.blocked; })[0] || list[0];
    var minRoi = num(rules.minRoi), minProfit = num(rules.minProfit);
    var okP = best.profit >= minProfit, okR = best.roi != null && best.roi >= minRoi;
    var verdict = best.profit <= 0 ? 'pass' : okP && okR ? 'buy' : okP || okR ? 'maybe' : 'pass';
    // Highest landed cost that still meets both rules on the best channel, and the shelf price that implies.
    var p0 = r2(num(d.price) - best.costs.total);
    var maxCost = Math.min(p0 - minProfit, p0 / (1 + minRoi / 100));
    var factor = (1 + num(d.taxPct) / 100) * (1 - num(d.cashbackPct) / 100);
    return { list: list, best: best, verdict: verdict, maxCost: r2(Math.max(0, maxCost)), maxShelf: factor > 0 ? r2(Math.max(0, maxCost) / factor) : 0, qtyProfit: r2(best.profit * Math.max(1, num(d.qty) || 1)) };
  }

  /* Lowest sale price that reaches a target profit on a channel (null if none under $100,000).
     Fees step at price bands, so after the binary search we scan the $6 below for a cheaper answer. */
  function priceFor(id, d, target) {
    target = num(target);
    function prof(p) { var o = {}; for (var k in d) o[k] = d[k]; o.price = p; return outcome(id, o).profit; }
    var hi = 1; while (prof(hi) < target && hi < 1e5) hi *= 2;
    if (prof(hi) < target) return null;
    var lo = 0;
    for (var i = 0; i < 60 && hi - lo > 0.001; i++) { var m = (lo + hi) / 2; if (prof(m) >= target) hi = m; else lo = m; }
    var c = Math.ceil(hi * 100 - 1e-6);
    while (prof(c / 100) < target) c++;
    for (var c2 = c - 1, end = Math.max(1, c - 600); c2 >= end; c2--) if (prof(c2 / 100) >= target) c = c2;
    return c / 100;
  }

  /* IRS standard mileage rate (business) by date of travel. */
  var MILEAGE = [{ from: '2024-01-01', rate: 0.67 }, { from: '2025-01-01', rate: 0.70 }, { from: '2026-01-01', rate: 0.725 }, { from: '2026-07-01', rate: 0.76 }];
  function mileageRate(date) { var r = MILEAGE[0].rate; for (var i = 0; i < MILEAGE.length; i++) if (String(date) >= MILEAGE[i].from) r = MILEAGE[i].rate; return r; }
  function seTax(net) { net = num(net); return net >= 400 ? r2(net * 0.9235 * 0.153) : 0; }

  var SOURCES = [
    ['Amazon referral fees and selling plans', 'https://sell.amazon.com/pricing'],
    ['Amazon 2027 FBA rate card (as reported)', 'https://ppc.land/amazon-sellers-face-average-0-19-fba-fee-rise-from-january-15-2027/'],
    ['Amazon 2026 FBA rate card and surcharge', 'https://amzprep.com/amazon-fba-fees/'],
    ['Amazon size tiers (unchanged for 2027)', 'https://www.sellerlabs.com/blog/amazon-fba-size-tiers-2026-packaging/'],
    ['Walmart referral fees', 'https://marketplacelearn.walmart.com/guides/Getting%20started/Onboarding/Referral-fee-schedule-for-contract-categories'],
    ['Walmart WFS fees', 'https://marketplacelearn.walmart.com/guides/Getting%20started/Getting%20started%20with%20WFS/WFS-fees'],
    ['eBay selling fees', 'https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4822']
  ];

  var api = {
    VERIFIED: VERIFIED, CATS: CATS, CAT: CAT, CHANNELS: CHANNELS, CH: CH, FBA: FBA, MILEAGE: MILEAGE, SOURCES: SOURCES,
    applyRule: applyRule, ruleText: ruleText, amazonTier: amazonTier, fbaFee: fbaFee, wfsFee: wfsFee, wfsShipWt: wfsShipWt,
    unitCost: unitCost, channelCosts: channelCosts, outcome: outcome, analyze: analyze, priceFor: priceFor,
    mileageRate: mileageRate, seTax: seTax, r2: r2, dims: dims,
    FORM_1099K: 'Federal 2026 rule: a marketplace sends a 1099-K when you pass $20,000 AND 200 sales with it. Some states use lower limits.'
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EndcapFees = api;
})(typeof self !== 'undefined' ? self : this);

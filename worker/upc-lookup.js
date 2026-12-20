/* Endcap barcode lookup: a free Cloudflare Worker.
   GET /upc/<8 to 14 digits>  ->  { found, name, brand, category, source }
   It asks UPCitemdb's free trial service first (general merchandise), then Open Food Facts and
   Open Beauty Facts (groceries and beauty). Answers are cached at Cloudflare's edge so the same
   barcode is only looked up once a month, which keeps well inside the free limits.
   Nothing about the person scanning is stored or logged. */

const ALLOWED = ['https://endcapapp.github.io', 'http://localhost:8765'];
const UA = 'Endcap barcode lookup (https://endcapapp.github.io)';
const DAY = 86400;

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Vary': 'Origin'
  };
}

function reply(body, origin, maxAge) {
  return new Response(JSON.stringify(body), {
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${maxAge}` }, cors(origin))
  });
}

const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 90);

async function getJSON(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' }, cf: { cacheTtlByStatus: { '200-299': 30 * DAY, '404': DAY, '400-403': 0, '405-599': 0 } } });
  if (res.status === 429) return { limited: true };
  if (!res.ok) return null;
  return res.json();
}

async function fromUpcItemDb(code) {
  const j = await getJSON(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`);
  if (!j) return null;
  if (j.limited) return { limited: true };
  const it = j.items && j.items[0];
  if (!it || !it.title) return null;
  return { name: clean(it.title), brand: clean(it.brand), category: clean(it.category), source: 'upcitemdb' };
}

async function fromFacts(host, code, cat) {
  const j = await getJSON(`https://${host}/api/v2/product/${code}.json?fields=product_name,brands`);
  const p = j && j.status === 1 && j.product;
  if (!p || !p.product_name) return null;
  const brand = clean(String(p.brands || '').split(',')[0]);
  const name = clean(brand && !p.product_name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${p.product_name}` : p.product_name);
  return { name, brand, category: cat, source: host };
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });
    if (request.method !== 'GET') return reply({ error: 'GET only' }, origin, 0);

    const url = new URL(request.url);
    const m = url.pathname.match(/^\/upc\/(\d{8,14})$/);
    if (!m) return reply({ error: 'Use /upc/<barcode digits>' }, origin, DAY);
    const code = m[1].length === 13 && m[1][0] === '0' ? m[1].slice(1) : m[1];

    const cache = caches.default;
    const key = new Request(`https://endcap-lookup.cache/upc/${code}`);
    const hit = await cache.match(key);
    if (hit) {
      const body = await hit.json();
      return reply(body, origin, DAY);
    }

    let found = null, limited = false;
    try {
      const a = await fromUpcItemDb(code);
      if (a && a.limited) limited = true; else if (a) found = a;
      if (!found) found = await fromFacts('world.openfoodfacts.org', code, 'grocery');
      if (!found) found = await fromFacts('world.openbeautyfacts.org', code, 'beauty');
    } catch (e) { /* a source was down: fall through to not found */ }

    const body = found ? Object.assign({ found: true }, found) : { found: false, limited };
    // Found items are kept for 30 days. Misses are kept for a day, and rate-limited misses not at all, so they get retried.
    const ttl = found ? 30 * DAY : limited ? 0 : DAY;
    if (ttl) ctx.waitUntil(cache.put(key, new Response(JSON.stringify(body), { headers: { 'Cache-Control': `public, max-age=${ttl}` } })));
    return reply(body, origin, found ? DAY : 0);
  }
};

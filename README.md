# Endcap

Endcap is a retail arbitrage profit checker and bookkeeper for people who buy products at stores like Walmart, Target and Best Buy and resell them on Amazon, Walmart Marketplace and eBay. It is a plain HTML, CSS and JavaScript site with no server, no build step and no account. Everything a user enters stays in their own browser.

## What is in this folder

| File | What it does |
|---|---|
| `index.html` | Landing page with a free deal checker |
| `fees-2027.html` | A page comparing every 2027 Amazon FBA fee with 2026, built from `fees.js` so it can bring in search traffic. It is plain HTML, so if Amazon changes fees again, ask Claude to rebuild it from the updated `fees.js` |
| `share-card.jpg` | Example deal picture used on the landing page and in link previews |
| `app.html` | The app: deal checker, inventory, sales, profit, taxes |
| `fees.js` | The fee engine for every marketplace (also used by the tests) |
| `config.js` | The only file you edit to start selling Pro |
| `manifest.webmanifest`, `sw.js`, icons | Lets people install it on a phone and use it offline |
| `tests/fees.test.js` | Unit tests for the fee engine |

## Put it online for free with GitHub Pages

1. Make a GitHub account and create a new public repository, for example `endcap`.
2. Click "Add file", then "Upload files", and drag in everything in this folder (keep `tests/` if you want).
3. Open Settings, then Pages. Under "Build and deployment" choose "Deploy from a branch", pick `main` and `/ (root)`, and save.
4. After a minute your site is live at `https://YOURNAME.github.io/endcap/ (or https://YOURNAME.github.io/ if you name the repository YOURNAME.github.io)`. The app is at `/app.html`.

Netlify Drop and Cloudflare Pages also work: drag the folder in and you are done.

## Two quick settings once the site is live

1. In `config.js`, set `siteUrl` to your address (for example `yourname.github.io/endcap`). It is printed at the bottom of every deal picture people share, so each post points back to you.
2. In `index.html`, change `content="share-card.jpg"` in the `og:image` line to the full address, for example `https://yourname.github.io/endcap/share-card.jpg`. Facebook, iMessage and X need the full address to show the preview picture.

## Test the barcode scanner on your phone

Open the live site on your phone (it must be the https address, not a file), go to Check, tap the barcode button next to UPC, and allow the camera. The scanner was tested with a simulated camera in Chrome, so try a few real boxes on your iPhone before you promote the feature. The first scan downloads a small barcode reader from jsDelivr, and after that the app keeps a copy for scanning with no signal.

## Start selling Pro

1. On Gumroad, create a digital product called "Endcap Pro" at $29.
2. In the product's Content tab, turn on "Generate a unique license key per sale" and copy the product ID shown there.
3. Open `config.js`, paste the product's link into `checkoutUrl` and the product ID into `gumroadProductId`.
4. Leave `gating: false` for your first week so early users get everything free and you collect feedback. Change it to `true` when you are ready for the free plan limits (25 inventory buys, no exports) to apply.
5. Buy it once yourself with a real card and paste the key into the app under More, then Pro, to confirm it unlocks. Refund yourself afterward in Gumroad.

The license check talks to Gumroad straight from the browser. Gumroad's license API allows this from any website (checked December 18, 2026), so no server is needed.

## Keep the fees current

Amazon, Walmart and eBay change fees, usually in January. The numbers live at the top of `fees.js` (`CATS`, `FBA`, `FUEL`, storage rates, `MILEAGE`). After editing, run the tests:

```
node --test tests/fees.test.js
```

When you change any file, also bump `CACHE` in `sw.js` (for example `endcap-v9`) so installed copies pick up the update.

## Disclaimers to keep

Endcap estimates fees from published rate cards and does not pull live data from Amazon, Walmart or eBay. It is not tax advice. It is not affiliated with or endorsed by Amazon, Walmart, eBay, Target or any store. The landing page footer already says this, so please keep it.

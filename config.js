/* Endcap settings: the one file to edit before you start selling Pro.

   1. On Gumroad, create a product called "Endcap Pro" and turn on
      "Generate a unique license key per sale" (Content tab).
   2. Paste the product's checkout link into checkoutUrl and its product ID
      (shown in that license-key section) into gumroadProductId.
   3. Put your site address in siteUrl so shared deal pictures point people to you.
   4. Flip gating to true. Until then every feature is unlocked for everyone. */
window.ENDCAP_CONFIG = {
  siteUrl: 'endcapapp.github.io',              // your site address, printed on shared deal cards, e.g. 'yourname.github.io/endcap'
  checkoutUrl: 'https://endcapapp.gumroad.com/l/endcap-pro',          // e.g. 'https://yourname.gumroad.com/l/endcap-pro'
  gumroadProductId: 'CP3sH7RyYmRBIiMp7cGZsQ==',     // from the product's Content tab
  gating: true,             // false = beta, everything free. true = free plan limits apply.
  freeLotLimit: 25,         // inventory buys a free user can track (deal checks are always free)
  maxActivations: 3,        // devices one license key can unlock
  priceLabel: '$29 one-time',
  supportEmail: '',
  lookupUrl: 'https://endcap-lookup.endcapapp.workers.dev'  // fills in product names from barcodes; leave '' to use only the free food and beauty databases
};

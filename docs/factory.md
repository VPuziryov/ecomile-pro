# Digital product release checklist

## Isolated test

Use Node 22+ and install the repository dependencies on a trusted machine. Keep all books outside the publish directory and Git. Never commit keys, access links, email addresses, or session data.

1. Run `node scripts/stage-pps.cjs /private/final` for offline validation. With NETLIFY_SITE_ID checked against the intended site and NETLIFY_AUTH_TOKEN supplied privately, append `--stage-test` to create missing test objects only and verify readback. A mismatch stops the process. Preserve the existing DP-001 test fixture.
2. Run `LOCAL_PPS_INPUT=/private/final node --test tests/factory.test.cjs`. Stripe, Blobs, Pixel and Telegram are simulated. These checks do not certify external delivery.
3. Restrict Functions credentials to the trusted preview branch. Set FACTORY_STRIPE_TEST_KEY to a sandbox key, FACTORY_TEST_ENABLED to true. Use the exact reviewed preview hostname in the context allowlist. Never grant untrusted PRs keys. No live credentials, real recipients or live trackers. Redeploy that preview only.
4. Check GET factory-checkout for live=false and enabled=true. For each language verify cancellation, unpaid denial, a sandbox card checkout and the confirmed return. Public sandbox serves four samples only. Check full hashes offline. Check sample integrity, unpaid or missing-cookie denial, valid paid return, wrong product, refund and repeated webhook. Test DP-001 via the same checkout API with original download flow. Check duplicate Purchase suppression and sandbox notifications with a test sink.
5. Run `node scripts/factory-stats.cjs YYYY-MM-DD` with a test key. Reconcile open, expired and paid counts against Stripe by product. Sessions are not unique visitors or net revenue.

## PPS simple delivery

Stripe Checkout collects the buyer email and processes the payment. Return to the paid page immediately, with two HTML reading buttons and two PDF download buttons. Use the existing Stripe session and browser cookie to verify the paid order on every request. No account, password, recovery code, separate access link, external mail provider, or post-payment signup form. Stripe is the order/customer source. If the purchase email or download is lost, the buyer may contact support with their checkout email. No marketing consent is inferred from payment.

## Release and rollback

Require owner approval, legal and tax review, durable confirmation of terms, verified private live assets and a tested Stripe checkout/return. Record the last good deploy and environment settings. After approval merge reviewed changes, smoke-test the existing product, then separately enable PPS checkout via its release flag. Monitor errors, receipts, download failures and product counts. On failure stop new PPS checkout, preserve existing buyers and data, restore prior deploy and settings if needed and arrange continuity for outstanding PPS purchases before rollback. Never delete order records or change DP-001 prices.

## Next product

Add a unique code in netlify/lib/factory-products.json with localized slug/languages or fixed success path, integer minor units, currency, release flag and asset keys with download names, byte lengths and SHA-256. Add the approved public page and bind its product, consent, delivery UI. Extend the private staging manifest and cross-product negative tests. Check the registry-driven webhook and report. Repeat the isolated checklist before requesting approval.

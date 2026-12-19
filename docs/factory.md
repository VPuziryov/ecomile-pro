# Digital product release checklist

## Isolated test

Use Node 22+ and install the repository dependencies on a trusted machine. Keep all books outside the publish directory and Git. Never commit keys, access links, email addresses, or session data.

1. Run `node scripts/stage-pps.cjs /private/final` for offline validation. With NETLIFY_SITE_ID checked against the intended site and NETLIFY_AUTH_TOKEN supplied privately, append `--stage-test` to create missing test objects only and verify readback. A mismatch stops the process. Preserve the existing DP-001 test fixture.
2. Run `LOCAL_PPS_INPUT=/private/final node --test tests/factory.test.cjs`. Stripe, Blobs, Pixel and Telegram are simulated. These checks do not certify external delivery.
3. Restrict Functions credentials to the trusted preview branch. Set FACTORY_STRIPE_TEST_KEY to a sandbox key, FACTORY_TEST_ENABLED to true. Use the exact reviewed preview hostname in the context allowlist. Never grant untrusted PRs keys. No live credentials, real recipients or live trackers. Redeploy that preview only.
4. Check GET factory-checkout for live=false and enabled=true. For each language verify cancellation, unpaid denial, a sandbox card checkout and the confirmed return. Public sandbox serves four samples only. Check full hashes offline. Check sample integrity, the same access link in a clean browser without a cookie, missing or invalid token, wrong product, refund and repeated webhook. Test DP-001 via the same checkout API with original download flow. Ensure optional preferences never block delivery. Check opt-out, duplicate Purchase suppression and sandbox notifications with a test sink.
5. Run `node scripts/factory-stats.cjs YYYY-MM-DD` with a test key. Reconcile open, expired and paid counts against Stripe by product. Sessions are not unique visitors or net revenue.

## PPS simple delivery

A paid checkout opens the guide immediately. The access address has an unguessable token in its fragment; the token is validated against the paid Stripe order at every download. The buyer can copy it or open it in a different browser. The browser removes the secret fragment before analytics starts; the page retains access in history state. No account, password or recovery code. Email and marketing consent are separate: the order supplies the email automatically; support handles lost links after verifying the order. The transactional confirmation is sent once through Brevo (FACTORY_MAIL_KEY, existing active DiveAds sender vitaly@puziryov.com, reply-to hello@ecomile.pro), on verified return or Stripe webhook, whichever happens first. Do not enable live PPS before confirming delivery and the webhook. Sandbox defaults to no actual mail; only FACTORY_MAIL_TEST_KEY plus an exact FACTORY_MAIL_TEST_TO matching the buyer allow one sandbox message. Never use live mail credentials in previews. Test the actual email link, including the fragment, in a clean browser. Review pending mail claims before retrying ambiguous sends.

## Release and rollback

Require owner approval, legal and tax review, durable confirmation of terms, verified private live assets and a tested transactional email channel. Record the last good deploy and environment settings. After approval merge reviewed changes, smoke-test the existing product, then separately enable PPS checkout via its release flag. Monitor errors, receipts, download failures and product counts. On failure stop new PPS checkout, preserve existing buyers and data, restore prior deploy and settings if needed and arrange continuity for outstanding PPS purchases before rollback. Never delete order records or change DP-001 prices.

## Next product

Add a unique code in netlify/lib/factory-products.json with localized slug/languages or fixed success path, integer minor units, currency, release flag and asset keys with download names, byte lengths and SHA-256. Add the approved public page and bind its product, consent, delivery UI. Extend the private staging manifest and cross-product negative tests. Check the registry-driven webhook and report. Repeat the isolated checklist before requesting approval.

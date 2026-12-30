# ECOMILE STARTER PACKAGE v1.0 — draft specification

This is a portable specification, not executable checkout code. No production changes. Notion Digital Asset Factory is the decision authority.

## Configuration
Use config.example.json as an unfilled input contract. Nulls must be resolved before deployment, except explicitly optional integrations. Separate site profile from product profile. Never commit secrets, master codes, buyer records or paid originals. Validate allowed origins, language routes, unique product ID, integer minor units, currency exponent, entitlement and asset manifests. No implicit default to ecomile.pro or PPS. Existing site IDs and services are reused only after verification.

## Reference implementations
- ecomile-pro: docs/factory.md, netlify/lib/factory-products.json, netlify/functions/factory-checkout.js, netlify/lib/factory-notify.js, pps/access.js, assets/js/pixel.js.
- asia-explorer-hub: netlify/lib/checkout.mjs, assets/dp002-delivery.js, scripts/checkout.test.mjs; merged PR 4.
- PPS hardcodes origin, product, currency, event names and withdrawal waiver in UI and server. Factory notification currently accepts paid/pdf/html/error and zero orders. Do not copy unchanged.
- HUB uses site catalog but checkout is still DP-002-specific. Server Purchase is the proposed portable default, not a confirmed live delivery result.

## Contract
1. Localized public landing, correct lang, explicit language switch if applicable, preserve language through Stripe and delivery. Localized terms, privacy, support and seller details. Explicit bundle vs single-edition entitlement.
2. Direct Stripe Checkout, no account or Brevo. PPS approved statutory withdrawal rights retained; verify actual terms, precontract disclosures and durable confirmation. Remove waiver text and new-order waiver requirement together; retain legacy paid orders. No automatic tax changes.
3. Validate signed webhook, trusted product/site/mode/currency/amount, discount, PaymentIntent and refund/dispute state. Full discount requires verified completed zero order. Private assets with size and SHA-256, cookie-bound access, deny unpaid/wrong product/language. Separate preview samples and live originals. Existing paid access survives release disable and analytics outages.
4. Meta: PageView, ViewContent, unique ViewContent_PRODUCT_7s after 7000ms once per view, InitiateCheckout, Purchase. Consent/GPC; no analytics dependency for checkout. Proposed server-only Purchase via verified webhook with stable event ID and idempotent retry; if dual transport is explicitly selected, same event name/ID for deduplication. Never send paid Purchase for zero orders. Actual amount/currency.
5. GA4: existing site stream, one tag path (gtag or GTM); page_view, view_item, begin_checkout, purchase. Stable transaction_id, items, actual value/currency; consent and client/session attribution. Proposed server Purchase via Measurement Protocol. Verify actual receipt, not merely HTTP success. GSC and SEO are site-level; public indexing explicit, private delivery noindex.
6. Telegram: one positive paid order notification, product/language/value/currency/order ID. No downloads, HTML or free orders. Errors in technical logs. Idempotent notification, do not replay ambiguous Telegram send automatically.
7. Attribution: preserve allowed UTM and click identifiers only with applicable consent; no sensitive data in logs. Analytics failures must not prevent verified delivery. Retry independently.
8. QA: validate config, mock negative and positive tests, preview sandbox, private asset integrity, mobile/languages/links, real master-code order for each language, one positive live payment for unchanged shared infrastructure; repeat when payment architecture changes. Verify Meta Test Events and production reports, GA4 DebugView/Realtime and purchase report, Telegram, Stripe reconciliation. Free tests do not certify paid Purchase.
9. Release: owner approval, record last good deploy, product flag, smoke tests of existing products, rollback preserving paid access. No advertising or live changes without approval.

## Open gates
PPS: four browser events confirmed 30 Dec; Purchase pending Overview recheck 31 Dec. GA4/CAPI not yet verified or implemented for PPS. Direct checkout and Telegram changes approved but implementation held for package approval. HUB server event code reviewed; live event delivery and original terms text still need verification. No executable reusable core extracted yet.

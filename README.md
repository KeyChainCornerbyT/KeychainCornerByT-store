# KeychainCornerByT

This repository contains a sample catalog for handmade beaded keychains and a separate test server. All photos, prices and quantities are examples. Real orders and payments are disabled.

## Public sample shop

Use Node.js 24 or later. Run `node scripts/test-pages.mjs` to build and test the public preview. Deploy only the contents of `dist/pages` to Cloudflare Pages with the included advanced-mode Worker. Ensure the host runs `_worker.js`. The preview has no seller login or payment endpoint. It shows example shipping and tax. Customers can try search, favorites and cart changes.

This version uses four sample records. Without a database it reads the bundled samples. Use only an isolated test D1 binding named DB with the schema in `drizzle/0000_store.sql`. Do not apply this migration twice. Check existing tables before using a migration tool on a manually initialized database. Never bind a production database to this preview.

## Separate server and local practice shop

Run `node test.mjs` and `node scripts/validate-artifact.mjs` for simulated provider, inventory and access checks. Run `node preview.mjs` only on a private computer. This local preview skips seller authentication. Never deploy it. The full server requires separate identity and test payment configuration before use. Keep credentials, order records and personal data out of the repository.

## Start here

Open **KeychainCornerByT.html** in Chrome or Edge on Windows. If you see a file preview, download the HTML file first and open it from File Explorer. Use **Insert plus F7** in JAWS to find the **Seller dashboard** link. There is also a **Keyboard guide** link in the footer.

This is a practice store. No payment information is needed. Please use made-up data. The four images are generated examples. Names, descriptions, quantities, prices, the $4.50 US shipping rate and the 8 percent practice tax are examples. No order ships. Your browser saves this copy's practice data on this computer. A different browser or file path has separate practice data. Clearing browser storage can erase that data.

The standalone file skips sign-in so you can try selling. **Do not upload this HTML file as the public store.** The server project in the ZIP provides a separate protected dashboard and database. Editing the HTML copy does not update an online store.

## Try a purchase

1. In JAWS browse mode, press E to find **Search keychains**. Press Enter if needed to edit it. Type Ocean. Tab through the style, availability and price lists. Use the arrow keys to change an option.
2. Open Ocean Swirl. The product link includes the photo description. For listings with several photos, use the numbered photo buttons to hear each description.
3. Set Quantity and choose **Add to cart**. Listen for the product name and new cart count. Open **View cart**. Edit the quantity and press Tab to apply it. The field may regain focus after totals refresh. Tab again for **Remove**.
4. Select **Guest checkout**. For one Ocean Swirl, expect $12.00 plus $4.50 shipping and $0.96 example tax. The total is $17.46.
5. Choose **Simulate failed payment**. Return to the cart and try checkout again. Select **Simulate successful payment**. Listen for **Test order confirmed**. No money moves.
6. For a repeatable demonstration, open **Seller dashboard**, then find the **Checkout demonstration** heading. Choose **Run three checkout tests**. Read the numbered results below the heading. The test uses a separate copy of the stock.

## Work with JAWS and a keyboard

Tab moves forward and Shift plus Tab moves back. Press Enter on a link. Press Space on a button or check box. In browse mode, H moves between headings and T moves to a table. Use Control plus Alt and the arrow keys for table cells. Press Insert plus F7 for a list of links. The first link, **Skip to content**, moves to the main area.

### Add a listing

1. Open **Seller dashboard** and choose **Add product**. On a configured host, first sign in with your authorized account and enter the current six-digit authenticator code.
2. Enter the product name and a unique SKU. A SKU is your short product code, such as DA-05. Begin with a letter or number. Use letters, numbers, dashes or underscores.
3. Enter a style and description. For price, enter 14.50 without a dollar sign. Use whole numbers for available stock and the low-stock threshold. When stock reaches the threshold, the inventory table shows Low stock. Zero means Sold out.
4. Choose one to three JPEG, PNG or WebP photos up to 8 MB each, or select a sample design for practice. If you choose both a file and a sample, the file wins. The first photo appears in search. Describe each angle in its own field. For example, “Back view of the blue and white beads, showing the cream cord knot and gold-tone swivel clasp.” Use that description only if it matches the photo.
5. Choose **Preview changes**. Review the details, price, quantity and photo descriptions. Use **Back to editing** for corrections or **Save product** to finish. Focus returns to the saved product's Edit link. If another person reserved stock during editing, reopen the record and check its new quantity before saving.

### Change price or stock, archive or restore

In **Inventory**, locate **Edit** followed by the product name. Change the price or stock. Available stock excludes quantities on hold. Review the old and new values and save. A canceled reservation returns units to available stock. Previously paid orders retain the original price.

Select **Archive and hide from shop** to take a listing off the storefront. Preview and save. The record stays in Inventory. Clear the same check box and save to restore it.

### Review an order and export stock

Choose **Orders** and open the order number. Check the date, status, item, SKU, quantity, unit price, shipping, tax and total. The server shows up to 200 recent orders. Reserved means the customer has started checkout. Failed, canceled and expired orders are unpaid. All paid entries here are tests. Do not ship them.

Choose **Export CSV for Excel** on the dashboard. Open KeychainCornerByT-inventory.csv in Excel. Import the SKU column as text if you use leading zeros. The CSV is a snapshot. Editing it does not update the store. Keep inventory exports private. On the hosted store choose **Lock dashboard** when finished.

## Run the source project locally

Extract the source ZIP into a new folder. Install Node.js 24 or later from [nodejs.org](https://nodejs.org/) if necessary. No package installation is needed to run the tests or local store. From a terminal in the extracted folder run these commands in order.

```sh
node test.mjs
node scripts/validate-artifact.mjs
node preview.mjs
```

Open [the local practice store](http://127.0.0.1:4173/) on the same computer. Press Control plus C in the terminal to stop it. Windows users can also run Start-preview.cmd. This loopback-only server uses sample.sqlite. It skips authentication and omits Stripe. Never expose it to the internet. The current workspace could not reach its loopback server from Chrome, so the manual tests used the standalone HTML preview.

To regenerate that preview separately, run the following commands.

```sh
node scripts/build.mjs
node scripts/offline.mjs
```

Open dist/KeychainCornerByT.html. This file includes its images and the browser practice database adapter. TEST-OUTPUT.txt records the SQLite checks. TEST-REPORT.md describes the manual checks and remaining gaps.

## Publish the test server from GitHub

These are deployment instructions. A public repository and a working hosted URL have yet to be verified. Keep all payment settings in test mode. The public build must serve the Worker entry point, never the project folder, HTML preview, local database or GitHub Pages.

1. Use the clean source ZIP. Create an empty public GitHub repository named **KeychainCornerByT** under the intended owner. In the extracted folder initialize Git, review the staged file list, commit it and push main. Replace OWNER in the command below with the correct account. Keep every key, database, order export, photo containing private information and customer record out of Git.
2. Create a Cloudflare Worker called **keychaincornerbyt** and a separate managed D1 database called **keychaincornerbyt-test**. Use a test hostname you control. Configure HTTPS and require a valid certificate. Set up a Cloudflare Access self-hosted application for **/owner/** and every path underneath it on that host. Limit it to your own account and require MFA. Leave the public catalog and signed /webhook route accessible to visitors and Stripe.
3. Copy wrangler.example.json to wrangler.json and fill in the D1 database ID. The binding must stay DB. The example disables workers.dev and preview URLs. Bind the intended test hostname in the Worker settings. The example contains no custom domain. Keep the dashboard and checkout closed until the access rules are verified.
4. The source ZIP includes a build configuration generator. Set the build environment variable D1_DATABASE_ID to the test database ID. Use **Settings**, **Builds**, then **Connect** on the Worker to select the GitHub repository and main branch. Use Node 24. Use `node scripts/cloudflare-build.mjs` for the build and `npx wrangler deploy` for the deploy command. Use a restricted deployment credential and protect main. Disable preview deployments for untrusted branches.
5. Before the first deployment, run the D1 migrations against the empty test database using the commands below on an authorized machine. Inspect the database before applying future migrations. Keep encrypted backups and prove a restore works in an isolated environment. Do not keep plaintext exports.
6. Configure the access and payment settings below. Check the deployed HTTPS address anonymously and with the owner account. Verify anonymous requests cannot read inventory or orders, change products or enter the dashboard. Confirm an ordinary signed-in account is also denied. Check the hosted seller sign-in and checkout with JAWS before inviting shoppers.

```sh
git init -b main
git add .
git diff --cached --name-only
git commit -m "Add KeychainCornerByT test store"
git remote add origin https://github.com/OWNER/KeychainCornerByT.git
git push -u origin main
```

```sh
node scripts/build.mjs
npx wrangler login
npx wrangler d1 migrations apply keychaincornerbyt-test --remote
```

### Hosted seller access

Configure these runtime values in the hosting dashboard. Use secret storage for sensitive values. Never put them into a public file, a browser script, build output or chat. Do not enable LOCAL_DEMO on a host.

- **ACCESS_TEAM** is your Cloudflare Access team name without the domain. **ACCESS_AUD** is the protected application's audience tag. **OWNER_ID** must be the verified subject identifier of the authorized owner for that application. Check the signed identity with the provider administrator. A display name or email cannot substitute for that identifier.
- **TOTP_SECRET** is a unique 32-character uppercase Base32 secret enrolled privately in the seller's authenticator. Use a standard six-digit code with a 30-second period. **SESSION_SECRET** is a separate cryptographically random secret of at least 32 characters. Store recovery information privately. Locking the dashboard revokes the server session. Sessions last up to 30 minutes.
- Keep **SITES_IDENTITY** unset for direct Cloudflare hosting. That option is reserved for a separate trusted Sites deployment. Only one identity system should be configured. Keep **PRIVATE_PRACTICE** unset on a public host.
- **DATA_KEY** is a separate random 32-byte key represented by 64 hexadecimal characters. It encrypts buyer contact and shipping fields with AES-GCM. Store and protect a recovery copy separately. Plan key rotation and restoration before using real customer data. The deployment must also verify encryption of the database and every backup. Local practice storage is for sample data only.

### Stripe test setup

1. In the merchant's Stripe sandbox, verify card acceptance and any eligible wallets. Configure business information, shipping, tax settings and registrations appropriate to the test. The adapter requests a one-time card checkout. Stripe controls eligible wallet presentation. The storefront does not advertise any specific wallet.
2. Create the sandbox event destination at the store's public HTTPS **/webhook** path. Include checkout.session.completed, checkout.session.expired, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed and payment_intent.payment_failed. Set **STRIPE_KEY** to the sandbox secret and **WEBHOOK_SECRET** to this endpoint's signing secret. DATA_KEY must also be configured. The application rejects live keys and live events.
3. Use only Stripe's sandbox payment methods and synthetic customer details. Check that the final tax, shipping and total appear before payment. The app checks the raw signed event, re-reads the Checkout Session and verifies the order reference, payment state, currency and totals. Never fulfill from a return link. A failed attempt closes its checkout session so the buyer may need to begin again.
4. Repeat the successful, declined, canceled, expired, duplicated-event and last-item cases on the host. A reservation lasts about 31 minutes. Expiration events and later catalog or seller requests reconcile expired reservations. If a provider status cannot be confirmed, investigate before releasing stock manually.

### Before any launch

Replace all generated sample designs, example prices and quantities with the seller's verified listings. Review the shop story, contact information, shipping, returns, privacy terms and taxes. Complete the open tests in TEST-REPORT.md. Check rate limits, logs, backups, MFA recovery, monitoring and payment reconciliation on the chosen host. Obtain the owner's explicit go-live approval. This version has no live mode switch.

### Reference links

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [Stripe Checkout](https://docs.stripe.com/payments/checkout) and [webhook handling](https://docs.stripe.com/webhooks)
- [Cloudflare Workers Git builds](https://developers.cloudflare.com/workers/ci-cd/builds/) and [D1 data security](https://developers.cloudflare.com/d1/reference/data-security/)
- [Cloudflare Access token validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

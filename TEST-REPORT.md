# KeychainCornerByT test report

December 15, 2026. Test store only. No charge, shipment or live customer information.

## What worked with JAWS

The manual sessions used Windows, JAWS Professional 2026, Google Chrome and Microsoft Edge. They used the standalone practice store with generated product images. Keyboard actions, interface text, focus position and selected spoken announcements were checked. These are results for the tested workflows. A full WCAG 2.2 AA review remains open.

### Chrome

- **Search and product page.** Searching for Lilac returned one result, Lilac Flutter. Its product page exposed a labeled quantity spinner. JAWS spoke the product name and cart count after adding one.
- **Quantity and removal.** Changing quantity to two recalculated the total to $39.06. The quantity field regained focus after recalculation. The next Tab reached Remove Lilac Flutter. Removing the final item brought focus back to Your cart and produced an empty cart message.
- **Payment declined.** Peach Blossom began with eight available. A checkout reserved one. Simulating a failed payment displayed Payment failed and confirmed the hold was released. The cart again said eight in stock.
- **Payment succeeded.** Retrying the same cart confirmed the test order. The receipt showed $14.50 for the item, $4.50 shipping and $1.16 sample tax, totaling $20.16. The cart count became zero.
- **Seller tasks.** JAWS announced Seller dashboard and Add product. The test listing used SKU DEMO-5, a sample daisy image and a description of the beads and clasp. Preview showed $13.25 and five available. Save returned focus to Edit Test Daisy. The next preview showed the change to $16.75 and nine units. The saved confirmation matched. The Orders page listed the failed and paid attempts separately. JAWS announced Order details. The paid order retained its $14.50 unit price.

### Edge

- **Keyboard search.** JAWS announced the search field. Typing Ocean narrowed the list to Ocean Swirl. The product link included the blue marbling, clip, wood grain and cord. JAWS announced the product heading and Add to cart button. The status region contained the new quantity. The short audio sample did not capture the entire live message.
- **Payment succeeded.** The guest summary showed $12.00 plus $4.50 shipping and $0.96 sample tax, totaling $17.46. JAWS spoke Test order confirmed. The order was marked paid in the practice database.
- **Seller tasks.** Added Test Daisy with the sample image and descriptive text. Previewed and saved the listing. Enter reopened the saved record. Changed $13.25 to $16.75 and stock from five to nine. The review screen showed both changes. Opened the paid order and confirmed the original $12.00 item and $17.46 total. JAWS announced Order details.
- **Follow-up on the delivered preview.** A newly rebuilt copy matched the downloaded preview byte for byte. JAWS announced that one Ocean Swirl was added and that the cart quantity was one. The $17.46 practice order failed on request. JAWS spoke “Payment failed.” The page confirmed that the reservation was released. Returning to the cart showed exactly one left. A second checkout was canceled and again showed one left. A third checkout succeeded and the inventory table marked Ocean Swirl sold out.
- **Archive and restore.** A keyboard user archived Peach Blossom, reopened its Edit link and restored it. Both previews showed $14.50 and eight available. The table changed from Archived to In stock.
- **Invalid price.** Entering 12.345 kept the seller on the edit page. JAWS began reading the allowed price range. The alert specified the two-decimal limit. The recording ended before the final words of the message.

## Two shoppers and one remaining item

The local server test ran two concurrent checkout requests against one SQLite database with a single Ocean Swirl. One received a reservation. The other received HTTP 409, meaning the stock changed. The database showed one order and zero available. Delivering the failure twice returned just one unit. Canceling and expiring separate reservations also restored one each. Repeating a successful payment left zero available. Editing the listing afterwards did not change the price paid.

In the downloaded HTML file, choose Seller dashboard, then Run three checkout tests. This separate browser demonstration exercises the practice database. Use node test.mjs for the server checks.

## Automated checks

TEST-OUTPUT.txt contains the results from the runnable Node test suite. It uses an in-memory SQLite database and a simulated Stripe endpoint. The tests include authorization, price validation, stale inventory changes, duplicate item lines, concurrent checkout, expiry and cancellation, signed event handling, rejection of unpaid sessions and live keys, encryption of buyer fields, and repeat delivery. A simulated owner sign-in tested a second factor, rejection of reused codes, rejection of an altered session cookie, and session revocation.

The automated suite is separate from Stripe sandbox testing. No merchant capabilities or hosted payment screens were verified.

## Follow-up checks before launch

1. Complete the hosted sign-in, authenticator, account recovery and lock flows in both browsers. Check ordinary shoppers cannot read or alter seller records.
2. Test Stripe Checkout with JAWS on Windows in Chrome and Edge. Include address validation, the actual tax and shipping summary, eligible payment options, declines, authentication prompts, cancellation, time limits and the return to the store. Record spoken error text, focus order and confirmation. Check the webhook against Stripe's sandbox and replay it.
3. Exercise two independent hosted browser sessions against D1 with one unit left. Confirm one paid order at most and verify expired, canceled and failed holds. Test interrupted provider requests and webhook retries.
4. Check the complete store with 200 and 400 percent zoom, narrow screens, touch, high contrast, text spacing, screen magnification and keyboard-only navigation. Test the remaining error states, dynamic stock messages and session expiry. Verify CSV behavior in Excel with JAWS, photo upload, multiple angles and archive and restore on the host.
5. The final build separates each local file's storage by path and improves field errors and stock announcements. Repeat the manual workflows on the deployed build. The original browser tests used a development copy. No WCAG conformance certification is claimed.
6. Verify HTTPS, account permissions, encrypted backups, private logs and a successful restore. Obtain the seller's approval of actual product photos, prices, stock and store policies. Keep payments disabled for real purchases until separately approved.

# Subscriber accounts

Use Sign In / Register → Sign Up for a free account. The Worker handles signup, login, session refresh and logout through /api/member. The latest login replaces the previous session. Email addresses are unverified. Review the payer independently before approving a receipt. Account-linked orders follow the subscriber across logins. Existing guest pass codes are separate. Password recovery is unavailable. Use payments.sql for new databases. For a previously created passes table without accountId, add that TEXT column before creating the account_orders index.

# Manual business payments

For manual review set CHECKOUT_MODE to manual, CHECKOUT_ORIGIN to the exact HTTPS origin and BKASH_BUSINESS_NUMBER to the approved public business payment number. Leave unset until approved. Bind an isolated D1 database as PAYMENTS and apply payments.sql. Keep existing administrator secrets configured. No PGW credentials are required in this mode. Test with a private preview first.

Customers save a private pass, pay with their order reference and submit a transaction ID. In Membership, sign in as administrator and verify the received amount, reference and transaction ID against the business statement. Reject mismatches. Approval starts the calendar term. The database prevents duplicate approved transaction IDs. Keep manual and gateway deployments separate.

# bKash checkout pilot

Use an isolated preview Worker and KV namespace. Set CHECKOUT_ORIGIN to the exact public HTTPS origin without a trailing slash and CHECKOUT_MODE to sandbox. Configure BKASH_USERNAME, BKASH_PASSWORD, BKASH_APP_KEY and BKASH_APP_SECRET as Worker secrets from the merchant PGW onboarding process. Never commit them. Use /api/checkout/callback on that origin as the return URL.

Confirm the merchant supports tokenized checkout v1.2.0-beta, mode 0011. Test every plan, cancellation, network interruption, delayed KV replication, repeated returns, status reconciliation, pass restoration and expiration in the provider sandbox. Verify merchantInvoiceNumber and currency in real execute and query responses. Sandbox orders never unlock production. The return requires the same browser cookie. Restore the pass and check payment if the return fails. Reconcile unresolved orders with bKash before retrying.

The four prices are server-selected in src/membershipPlans.ts. One-time passes use calendar months from checkout creation in Bangladesh time, clamped to month end. There is no recurring debit. The pass is transferable and cannot be recovered automatically if lost. It controls dashboard UI access only. Administrator APIs remain separate.

Before switching to live, verify server authorization for premium data, implement rate limits, review refunds and lost-pass handling, confirm approval for the service with bKash and run provider acceptance tests. Use separate live secrets and storage.

## Signup and Approval Desk

Sign Up / Restore Pass opens membership. The private pass is the login credential. Treat the submitted email and name as unverified contact details. Review pending requests in Approval Desk. Check the reference, amount and transaction in the business account before approving.

For optional trial-only onboarding, leave BKASH_BUSINESS_NUMBER unset and set TRIAL_DAYS to a whole number from 1 through 30 in manual mode. Trial length is stored in the months field as days only for zero-value rows. Trial requests cannot submit a payment and require admin approval. In manual mode with neither TRIAL_DAYS nor a business number, only existing receipt submission is available. This creates a pending request directly at signup. Confirm the payer, amount and transaction against the actual receipt before approving. The request reference is generated after submission. The support number is for enquiries only.

For an existing pilot database created before signup fields were added, run these once before upgrading. Fresh databases only need payments.sql.

```sql
ALTER TABLE passes ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE passes ADD COLUMN email TEXT NOT NULL DEFAULT '';
```

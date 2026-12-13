# Manual business payments

For manual review set CHECKOUT_MODE to manual, CHECKOUT_ORIGIN to the exact HTTPS origin and BKASH_BUSINESS_NUMBER to the approved public business payment number. Leave unset until approved. Bind an isolated D1 database as PAYMENTS and apply payments.sql. Keep existing administrator secrets configured. No PGW credentials are required in this mode. Test with a private preview first.

Customers save a private pass, pay with their order reference and submit a transaction ID. In Membership, sign in as administrator and verify the received amount, reference and transaction ID against the business statement. Reject mismatches. Approval starts the calendar term. The database prevents duplicate approved transaction IDs. Keep manual and gateway deployments separate.

# bKash checkout pilot

Use an isolated preview Worker and KV namespace. Set CHECKOUT_ORIGIN to the exact public HTTPS origin without a trailing slash and CHECKOUT_MODE to sandbox. Configure BKASH_USERNAME, BKASH_PASSWORD, BKASH_APP_KEY and BKASH_APP_SECRET as Worker secrets from the merchant PGW onboarding process. Never commit them. Use /api/checkout/callback on that origin as the return URL.

Confirm the merchant supports tokenized checkout v1.2.0-beta, mode 0011. Test every plan, cancellation, network interruption, delayed KV replication, repeated returns, status reconciliation, pass restoration and expiration in the provider sandbox. Verify merchantInvoiceNumber and currency in real execute and query responses. Sandbox orders never unlock production. The return requires the same browser cookie. Restore the pass and check payment if the return fails. Reconcile unresolved orders with bKash before retrying.

The four prices are server-selected in src/membershipPlans.ts. One-time passes use calendar months from checkout creation in Bangladesh time, clamped to month end. There is no recurring debit. The pass is transferable and cannot be recovered automatically if lost. It controls dashboard UI access only. Administrator APIs remain separate.

Before switching to live, verify server authorization for premium data, implement rate limits, review refunds and lost-pass handling, confirm approval for the service with bKash and run provider acceptance tests. Use separate live secrets and storage.

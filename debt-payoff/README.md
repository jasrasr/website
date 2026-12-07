# Debt Payoff Planner

Baseline PHP app for private, per-user loan tracking and payoff planning.

## Backend Storage
- Storage is plain JSON, not JSONL and not a database.
- Account records live in `data/accounts.json`.
- Each user's debt dataset lives in `data/users/<username>.json`.
- Each user's audit trail lives in `data/audit/<username>.json`.
- Each user's backups live in `data/backups/<username>/*.json`.

## Default Testing Account
- User: `user`
- Password: `test`

## Admin Setup
- The first newly registered account becomes admin if no admin exists yet.

## Baseline Features
- User registration and login
- Private per-user JSON data files
- Owner-controlled viewer and editor sharing with other users
- Loan tracking across major debt types
- Per-loan amortization and accelerated payoff tables
- Snowball and avalanche strategy comparisons
- Admin-only user management with storage-usage visibility only
- Explicit promote/demote controls for admin role changes
- Per-user audit history with revert controls
- Daily first-login backups plus manual backup/recover controls

## Backup and Recovery
- On the first successful login of a given day, the app automatically creates one backup snapshot for that user.
- Users can also create a manual backup from the dashboard.
- Recovering a backup replaces the current dataset with the snapshot contents and writes a new audit entry.
- Backup retention is capped at the newest `99` snapshots per user.

## Audit Behavior
- Loan adds, loan updates, loan deletes, strategy budget changes, share grants, share revokes, backup recovery, and audit reverts are all written to the per-user audit log.
- Each audit entry stores the full before and after dataset state so a revert can restore the prior version cleanly.
- Audit revert restores the entire dataset to the saved pre-change snapshot for that audit event.

## Revisioning Rule
- Initial baseline starts at `1.0.0`
## Shared sign-in

Register project ID `debt-payoff` with its actual URL in User Management. Under **Link existing project accounts**, choose **Link a Debt Payoff account**, preview the existing plan and central account, and confirm ownership. The first approved portal link switches Debt Payoff to shared sign-in. Link all intended users during the cutover so everyone can open their existing plans. A site administrator should back up the live data directory and verify that the host denies direct HTTP access to it before applying links. Users whose links were just approved need to sign back into User Management, then click the Debt Payoff tile.

### Existing installations with a private mapping file

An existing private mapping file takes precedence. Keep its verified links in place if you already use it. For manual activation, register project ID `debt-payoff` at its deployed path in User Management and grant `member` access or higher to each intended user.

On the host, create `debt-payoff/data/identity.json` with a verified one-to-one map from permanent User Management account IDs to existing Debt Payoff usernames. Keep this file out of Git and create it only when the mappings are ready.

```json
{
  "links": {
    "CENTRAL_ACCOUNT_ID": "existing-debt-payoff-username"
  }
}
```

The config file activates shared sign-in. Verify each linked user can open their existing plan and retains the intended sharing permissions. Test logout and revoked project access. Shared mode requires an existing local account and plan for each link. Local registration and account administration are disabled in this mode. Account and project access are managed in User Management.

To roll back a private-file activation, remove the config file from its live path and retain a private backup. Portal approval records live in the central directory. For a portal cutover rollback, use the previous Debt Payoff code during maintenance and retain the central records and private backups. Both methods keep the same saved plans.

## CSV import/export (1.1.0)
Sign in, select your dataset, open CSV Import / Export, upload a UTF-8 CSV (up to 1 MB), review the preview, then confirm within 10 minutes. Imports require edit permission; exports require view access. Existing account name or creditor/type/last-four matches update a record; review matches carefully. An older or undated balance cannot overwrite a dated balance. Two rows cannot update the same existing account. Existing plans are retained when the plan column is blank. A pre-import snapshot and audit record allow owner recovery. Download CSV for the header schema. Keep the exported dp_text_encoding column to preserve leading apostrophes and spreadsheet-safe text on reimport. `flex_plans_json` is an array of plan objects with plan_number, status (active/pending/paid_off), original_principal, remaining_principal, monthly_payment, monthly_fee, interest_rate_percent (nullable), included_in_parent_balance (true). Parent balance and minimum include active plans. Edit plan JSON in the loan form; adjust parent minimum before activating pending plans. Estimates assume unknown APR is zero, fixed fees recur while principal remains, and lender allocation may differ. The individual projection applies extra payments to the base balance first, then to outstanding plans in saved order. Financing costs currently appear in interest totals. Do not commit personal CSVs.

## 1.2.0 dashboard
Use Payments for the recorded minimum and modeled next payment. Choose Avalanche, Snowball or minimum-only. Forecasts assume no new borrowing, fixed rates and recorded minimums. Bulk updates allow blank accounts to be skipped, with optional activity or complete calculated activity; historical dates are supported and edits are audited. Same-day corrections use History. Active installment balances and minimums must remain consistent with their parent; update installment details before entering a balance below active plan principal. Chart filters are remembered locally; history is not invented and combined history requires a known observation for each selected account. Full account setup and CSV, backups, sharing and audit tools remain available in expandable panels. The last known balance cannot be deleted without a recoverable prior balance.\n
# Analytics permissions rollout (review only)

| Account | Read after cutover | Submit new analytics files | Manage roles |
| --- | --- | --- | --- |
| 9050 owner, active administrator | All analytics transaction rows | Only via the separately approved, file-only endpoint after launch | Server-side only |
| Active auditor, if separately approved | All analytics transaction rows | No | No |
| Active viewer or operations account, if separately approved | Only the explicitly assigned branch | No | No |
| New/inactive account | No transaction rows | No | No |
| Signed out | No analytics tables | No | No |

Do not activate or change anyone else's role or branch without the owner's instructions. The anonymous read cutoff requires an observed password sign-in by 9050 and an authenticated transaction read. Do not count an email recovery link, a browser session, or an old Auth timestamp as that evidence. The SQL review file contains sentinels so it cannot be run unchanged. Do not treat frontend visibility as database authorization.

The transaction table has no direct write path for app users. The ingestion review SQL is separate and must remain undeployed and disabled until that rollout is approved. When enabled, it accepts a separately selected file from an active administrator, ignores a confirmed retry of the same parsed batch and declines the entire batch on ambiguous overlap. It does not resolve ambiguous voucher reuse or deduplicate history. An overlap needs review to confirm which rows are truly new before re-upload; there is no force-save switch. Keep the original file.

The existing device archive is not the cloud backup and is not a shared data source. The branch permission applies to analytics transaction rows; it does not change the separate fleet project's permissions.

### Original office export

For the first cloud upload release, accept a single-sheet SpreadsheetML export with an `.xls` or `.xml` extension. This is not a general-purpose Excel importer. Other supported spreadsheet formats still work in the local import path. Reject changed headers, duplicate headers, additional sheets, formula cells, and ambiguous numeric IDs before any request. Timestamps without a timezone are Saudi local time; the database derives `sheet_date` in `Asia/Riyadh`. The cloud path stores the existing analytics table's mapped columns, not a copy of the workbook or unmapped source columns. Keep the original export separately.

Installing the upload RPC and enabling the web control need separate checks. Audit the live table shape and privileges before running the reviewed SQL and verify the final grants, lock and scope before making the control available. Never use business-data samples or dummy writes on the live database. If rollout has to stop, turn the feature flag off and revoke execute on `public.submit_analytics_upload(jsonb)` from `authenticated`; leave the data and receipt history intact. Overlap against any historical branch/voucher/sequence combination blocks the entire batch and requires separate review. Do not overwrite history to bypass the check.

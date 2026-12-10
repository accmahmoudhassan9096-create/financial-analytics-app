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

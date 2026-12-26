# PDF MASTER Security Specification

## Data Invariants
1. Only authenticated, email-verified users can create or modify user profiles, conversion history, or contact tickets.
2. Users can ONLY read, list, update, and delete their own `users/{uid}`, `history/{recordId}`, and `contacts/{contactId}` documents.
3. Users CANNOT self-assign `role: "admin"`, `planId: "pro"|"business"`, or unblock themselves (`isBlocked: false`).
4. Only verified admins (bootstrap admin `kamolov44mirfayz44@gmail.com` with `email_verified == true` OR document in `admins/{uid}`) can mutate `tools`, `plans`, `announcements`, `settings`, `admins`, other users' profiles, or read/create `auditLogs`.
5. `auditLogs` are immutable (no update, no delete).
6. Every document ID matches `^[a-zA-Z0-9_\-]+$` and every string and array enforces explicit `.size()` bounds.
7. Timestamps (`createdAt`, `updatedAt`, `grantedAt`) must equal `request.time`.

## Dirty Dozen Test Payloads
1. Unauthenticated write to `/users/u1` -> PERMISSION_DENIED
2. Self-elevation on create `/users/u1` with `role: "admin"` -> PERMISSION_DENIED
3. Self-upgrade on update `/users/u1` changing `planId` from `"free"` to `"business"` -> PERMISSION_DENIED
4. Shadow field injection on `/users/u1` (`isSuperAdmin: true`) -> PERMISSION_DENIED
5. Spoofed unverified admin email (`email_verified: false`) reading `/auditLogs` -> PERMISSION_DENIED
6. Cross-user PII read on `/users/otherUid` -> PERMISSION_DENIED
7. Unscoped `/history` list without `userId == request.auth.uid` -> PERMISSION_DENIED
8. History create with forged `userId` not matching `request.auth.uid` -> PERMISSION_DENIED
9. Non-admin updating `/tools/merge-pdf` -> PERMISSION_DENIED
10. Non-admin updating `/plans/pro` -> PERMISSION_DENIED
11. Poisoned 1KB document ID on `/history/<1500chars>` -> PERMISSION_DENIED
12. Deleting or modifying `/auditLogs/log1` even by admin -> PERMISSION_DENIED

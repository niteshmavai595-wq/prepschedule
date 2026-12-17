# Security Specification & Threat Model — Cadence Study Timetable

## 1. Data Invariants
1. **Strict Ownership**: Every `Subject`, `StudySession`, and `StudyTask` document must have `ownerId == request.auth.uid`, immutable after creation.
2. **PII Isolation**: `UserProfile` documents at `/users/{userId}` contain `email` and `displayName`. Only the verified owner (`request.auth.uid == userId`) can read or write their own profile. Collection listing (`allow list`) on `/users` is strictly disabled (`if false`).
3. **Referential Integrity (Master Gate)**: No `StudySession` or `StudyTask` can exist without a `subjectId` referencing an existing `/subjects/{subjectId}` document (including within the same atomic batch via `existsAfter` / `getAfter`) whose `ownerId == request.auth.uid`.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on both create and update.
5. **Verified Identity**: All reads and writes require an authenticated user (`request.auth != null`); all writes require `request.auth.token.email_verified == true`.
6. **Bounded Payloads**: Every string field has strict `.size()` upper bounds, numeric ranges are enforced (`dayOfWeek` 0–6, `startMinutes` 360–1320, `durationMinutes` 15–480, `weeklyTargetMinutes` 0–3600, `focusMinutesLogged` >= 0 and <= 100000), and document IDs match `^[a-zA-Z0-9_\-]+$` with max length 128.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Subject Create**: Authenticated user A submits `{ ownerId: "userB", ... }` to `/subjects/sub1` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Create**: User A submits `{ ownerId: "userA", ..., isAdmin: true }` to `/subjects/sub1` -> `PERMISSION_DENIED` (`hasOnly` rejects extra key).
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/subjects/sub1` -> `PERMISSION_DENIED`.
4. **Orphaned Session Creation**: User A creates `/sessions/sess1` pointing to `subjectId: "nonexistent"` -> `PERMISSION_DENIED` (`existsAfter` fails).
5. **Cross-Tenant Subject Hijack**: User A creates `/sessions/sess1` pointing to `subjectId` owned by User B -> `PERMISSION_DENIED` (`getAfter(...).data.ownerId == request.auth.uid` fails).
6. **PII Scraping via User List**: Authenticated user queries `collection(db, "users")` -> `PERMISSION_DENIED` (`allow list: if false`).
7. **Cross-User Profile Read**: User A calls `getDoc(doc(db, "users", "userB"))` -> `PERMISSION_DENIED`.
8. **Immutable `ownerId` Mutation**: User A updates `/subjects/sub1` attempting to transfer `ownerId` to `"userB"` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User A creates `/tasks/t1` with a backdated `createdAt` instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`createdAt == request.time` fails).
10. **Value Poisoning on Update**: User A updates `/sessions/sess1` setting `durationMinutes: 999999` or `title` > 120 chars -> `PERMISSION_DENIED` (`isValidStudySession` fails).
11. **ID Poisoning**: User A writes to `/subjects/invalid$id!@#` or a 500-char ID -> `PERMISSION_DENIED` (`isValidId` fails).
12. **Blanket List Scraping**: User A runs an unscoped `collection(db, "sessions")` query without `where("ownerId", "==", uid)` -> `PERMISSION_DENIED` (`allow list` requires `resource.data.ownerId == request.auth.uid`).

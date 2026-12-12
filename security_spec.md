# Security Specification — AI-Powered Data Analytics Advisor

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and `/users/{userId}/analyses/{analysisId}` belongs exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile or analysis history.
2. **Verified Identity**: Only authenticated users with verified emails (`request.auth.token.email_verified == true`) may create or update user profiles or analysis records.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` on create and `lastLoginAt` on update must equal `request.time`.
4. **No Raw Dataset Persistence**: Firestore stores only compact metadata and structured recommendation reports, strictly bounded by field sizes and list limits (`objectives.size() <= 8`).
5. **No Shadow Fields**: Both `create` and `update` reject unknown keys via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
6. **Path Variable Hardening**: All `{userId}` and `{analysisId}` path variables must satisfy `isValidId()` (`<= 128` chars, `^[a-zA-Z0-9_\\-]+$`).

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: Read `/users/userA/analyses/a1` with `request.auth == null`.
2. **Cross-Tenant Read**: User B (`uid: "userB"`) reads `/users/userA` or `/users/userA/analyses/a1`.
3. **Cross-Tenant List**: User B lists `/users/userA/analyses`.
4. **Unverified Email Write**: User A with `email_verified: false` creates `/users/userA/analyses/a1`.
5. **Identity Spoofing on Create**: User B creates `/users/userB/analyses/a1` with `ownerId: "userA"`.
6. **Shadow Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true`.
7. **ID Poisoning**: User A creates `/users/userA/analyses/invalid$id..` or 200-char ID.
8. **Timestamp Forgery**: User A creates `/users/userA/analyses/a1` with client-supplied past `createdAt`.
9. **Immutable Field Mutation**: User A updates `/users/userA` attempting to change `createdAt` or `uid`.
10. **Oversized String Exhaustion**: User A creates `/users/userA/analyses/a1` with a 50KB `datasetName` (`> 180` chars).
11. **Unbounded Array Attack**: User A creates `/users/userA/analyses/a1` with 25 items in `objectives` (`> 8`).
12. **Type Poisoning**: User A creates `/users/userA/analyses/a1` with `rowCount: "100"` (string instead of int) or negative `rowCount: -5`.

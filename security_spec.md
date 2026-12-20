# CreaseBid Security Specification

## 1. Data Invariants
1. A user profile (`/users/{userId}`) is strictly private and readable/writable only by `userId == request.auth.uid`. No PII (emails, phone numbers) is stored in public or league-shared documents.
2. Access to any league subcollection (`members`, `teams`, `players`, `bids`, `matches`, `performances`) is derived strictly from the Master Gate: `/leagues/{leagueId}/members/{request.auth.uid}` must exist.
3. No blanket `list` is allowed on `/leagues` or `/leagueInvites`. Users discover their leagues through their private `/users/{uid}/leagues` index and join new leagues by exact invite code lookup on `/leagueInvites/{code}`.
4. League rules (`auctionRules`, `scoringRules`), players, matches, and player performances can only be mutated by the league commissioner (`ownerId`).
5. During an active auction (`status == 'auction'` and `lotStatus == 'bidding'`), league members may raise a bid only by setting a strictly higher `activeBidAmount` and updating `bids/{bidId}` with their own `bidderUid == request.auth.uid`.
6. Bids (`/leagues/{leagueId}/bids/{bidId}`) are append-only immutable records (`update` and `delete` forbidden).
7. Every create and update enforces strict key allowlists (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly` on update), strict types, string `.size()` bounds, regex ID validation (`^[a-zA-Z0-9_\-]+$`), immutable ownership/parent IDs, and server timestamps (`request.time`).
8. All client writes require verified identity (`request.auth.token.email_verified == true`).

## 2. Adversarial Payloads ("Dirty Dozen")
1. **Identity Spoofing on League Create**: Creating `/leagues/L1` with `ownerId: "victim-uid"` instead of `request.auth.uid` → DENIED.
2. **Shadow Field Injection on Team Create**: Creating a team with extra field `isAdmin: true` → DENIED by `keys().hasOnly(...)`.
3. **Unverified Email Write**: Writing any document when `request.auth.token.email_verified == false` → DENIED.
4. **Blanket League Scraping**: Executing `list` query on `/leagues` without `where('ownerId', '==', uid)` → DENIED.
5. **Cross-League Invite Scraping**: Executing `list` query on `/leagueInvites` → DENIED.
6. **Non-Member Read of Private League**: User B reading `/leagues/L1/players/P1` without a member doc → DENIED.
7. **ID Poisoning**: Creating `/leagues/<1500-char-id>` → DENIED by `isValidId()`.
8. **Member Self-Promotion**: Manager updating `/leagues/L1/members/UID` changing `role` from `'manager'` to `'commissioner'` → DENIED by `affectedKeys().hasOnly(['displayName', 'teamId'])`.
9. **Auction Bid Downgrade**: Member updating `activeBidAmount` from `10` down to `5` during live bidding → DENIED by `incoming().activeBidAmount > existing().activeBidAmount`.
10. **Bid History Tampering**: Updating or deleting an existing `/leagues/L1/bids/B1` document → DENIED (`allow update, delete: if false`).
11. **Timestamp Forgery**: Creating a league or bid with a client-supplied past timestamp instead of `request.time` → DENIED.
12. **Scoring Rule Override by Non-Commissioner**: Manager updating `scoringRules` on `/leagues/L1` → DENIED.

# SAEC-Guard

After a sexual-assault examination, the evidence collected doesn't stay in
one pair of hands — it moves from a medical officer, to a police
investigating officer, to a forensic lab, often across different people,
shifts, and buildings. India already has clear protocols for how that
handoff is *supposed* to happen. What's much harder to prove, after the
fact, is whether it actually happened that way: was the seal really intact
when it changed hands? Did twelve hours quietly turn into two days
somewhere in transit? Did the count of specimens match at every step?

SAEC-Guard is a small prototype that tries to make that chain verifiable
instead of just documented — every handoff gets a real cryptographic seal,
every step is timestamped and hashed onto the one before it, and a tampered
record doesn't just look suspicious, it fails a live integrity check and
says exactly where it broke. It was built in a single sitting for VMEDITHON
3.0 (VIT Chennai, Bio × Engineering track), so it leans on synthetic seeded
data rather than a real backend — see [`SECURITY.md`](SECURITY.md) for the
honest breakdown of what's real cryptography versus what's simplified for
the demo.

> Demonstration prototype — synthetic data only. Not for use with real case
> material.

## Demo logins

All three accounts use the password **`Demo@2026`**, or click the matching
"Demo login" button on the sign-in screen.

| Role | Email | Name |
|---|---|---|
| Medical Officer | `dr.meera@ghc.gov.in` | Dr. Meera Ravikumar, Govt. Hospital, Chennai |
| Police IO | `io.rajan@tnpolice.gov.in` | SI R. Rajan, Guindy Police Station |
| FSL / Admin | `admin@fsl.tn.gov.in` | Dr. A. Krishnan, Regional FSL Chennai |

## Demo script (6 steps, no terminal needed)

1. **Log in as Medical Officer** → open case `SAEC-2026-0147` → walk the
   stepper (consent → kit opened → specimens → labelled → packed) → seal →
   a QR appears with its signed payload printed beneath it.
2. **Toggle "Simulate offline"** in the nav rail footer → commit a custody
   event (e.g. the next stepper action) → see it marked `QUEUED` and the
   top-bar pill switch to `OFFLINE` → toggle back online → watch it sync.
3. **Log out, log in as Police IO** → *Receive evidence* → paste the QR
   payload from an already-sealed case (e.g. `SAEC-2026-0142`, seeded
   "awaiting receipt") and its transfer code → watch the five verification
   lines pass → accept custody.
4. **Paste an `/mo/...` URL** (e.g. `/mo/cases/new`) into the address bar
   while still logged in as Police → blocked at `/403`, enforced in
   `middleware.ts` before any page code runs.
5. **Log in as FSL** → open any completed case (`SAEC-2026-0146`) →
   *Custody timeline* → **Verify chain** → `INTACT`.
6. **Open the dev-only tamper control** on that case's page → apply it to
   any historic event → **Verify chain** again → break detected, the exact
   event named, an anomaly raised, the case flagged
   `INTEGRITY COMPROMISED`.

## Architecture

```
src/
  lib/
    crypto.ts       SHA-256 / HMAC-SHA256 primitives over Web Crypto
    chain.ts        the custody hash chain: appendEvent, verifyChain,
                     signPayload/verifySignature, tamperEventForDemo
    session.ts       signed session-cookie issue/verify (server-only secret)
    actions.ts        which custody-event actions each role may write
    store.ts            client store (localStorage-backed) + all read/write
                         hooks and mutation functions the UI calls
    seed.ts               8 seeded cases built by replaying real chain.ts
                            calls, so their hashes are genuinely valid
    anomalies.ts            the 8-rule anomaly detection engine
    offlineQueue.ts           queue + drain logic for offline writes
    users.ts, types.ts, format.ts, actionLabels.ts
  middleware.ts        edge-enforced route/role guard
  app/
    login/, 403/
    api/auth/{login,logout,me}, api/custody/append
    mo/            dashboard, new case, guided exam stepper + seal/QR/handover
    police/        dashboard, receive & verify, custody register, transfer to FSL
    fsl/           tracking board, custody timeline + verify + tamper demo,
                   anomalies, audit log (CSV export)
  components/
    nav/           NavRail, TopBar, RoleShell (hydration gate + session fetch)
    ui/             Button, Card, StatusChip, Table, Field, QrCode,
                    SweepBar, VerificationLines, ConnectivityPill
    fsl/            CustodyTimeline
```

**No database.** All case/specimen/event data lives in a seeded in-memory
store hydrated to `localStorage`, per the brief. Auth is a real signed
session cookie (`httpOnly`, `sameSite=strict`) checked at the Edge in
`middleware.ts` and re-checked server-side on every custody mutation via
`POST /api/custody/append`. See [`SECURITY.md`](SECURITY.md) for exactly
what's real vs. mocked, and [`NOTES.md`](NOTES.md) for build-time
assumptions.

The hash chain is genuine SHA-256 over canonical JSON, computed with
`crypto.subtle` both when seeding demo data and when the UI records a live
event — `verifyChain()` recomputes every event from genesis and names the
first point of divergence, which is what the tamper-demo control proves
live.

## Local development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

Passes with zero TypeScript errors and zero ESLint errors/warnings.

## Deploy to Vercel

No environment variables to set — import and deploy.

```bash
git push -u origin main
```

Then on [vercel.com](https://vercel.com): **Add New → Project → Import**
this repository **→ Deploy**. Vercel auto-detects Next.js; no configuration
is required.

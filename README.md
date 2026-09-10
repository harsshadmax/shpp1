# SAEC-Guard

After a sexual-assault examination, the evidence collected doesn't stay in
one pair of hands — it moves from a medical officer, to a police
investigating officer, to a forensic lab, often across different people,
shifts, and buildings. India already has clear protocols for how that
handoff is *supposed* to happen. What's much harder to prove, after the
fact, is whether it actually happened that way: was the seal really intact
when it changed hands? Did twelve hours quietly turn into two days
somewhere in transit? Did the specimen count match at every step?

SAEC-Guard makes that chain verifiable instead of just documented. Every
handoff gets a real cryptographic seal, every step is timestamped and
hashed onto the one before it, and a tampered record doesn't just look
suspicious — it fails a live integrity check and says exactly where it
broke. Built in a single sitting for **VMEDITHON 3.0** (VIT Chennai,
Bio × Engineering track).

> Demonstration prototype — synthetic data only. Not for use with real case
> material.

**Live demo:** [shpp1.vercel.app](https://shpp1.vercel.app)

---

## What it does, in five bullets

- Guides a Medical Officer through a fixed collection sequence they cannot skip or reorder.
- Seals each case with a signed QR code that a Police officer scans (or pastes) to verify five things before accepting custody.
- Chains every event to the one before it with SHA-256, so any after-the-fact edit is mathematically detectable.
- Keeps working with no network — actions queue locally and sync the moment connectivity returns.
- Flags suspicious patterns on its own: mismatched seals, missing steps, and handoffs that took too long.

---

## Architecture

```mermaid
flowchart TB
    subgraph UI["Browser — Role Dashboards"]
        MO["Medical Officer\nintake · seal · handover"]
        PO["Police\nreceive · verify · transfer"]
        FS["Forensic Lab\ntimeline · verify chain · audit"]
    end

    subgraph ENGINE["Client Engine (runs in the browser)"]
        STORE["Custody store\nlocalStorage-backed"]
        CHAIN["Hash-chain engine\nSHA-256 + HMAC, Web Crypto"]
        RULES["Anomaly rules engine"]
    end

    subgraph EDGE["Edge — Access Control"]
        MW["middleware.ts\nverifies session + role on every request"]
    end

    subgraph API["Server Route Handlers"]
        LOGIN["/api/auth/login"]
        APPEND["/api/custody/append\nre-checks role before ack"]
    end

    MO --> STORE
    PO --> STORE
    FS --> STORE
    STORE --> CHAIN
    CHAIN --> RULES

    Request(["Any page request"]) --> MW
    MW -->|"role matches"| UI
    MW -->|"role mismatch / no session"| FORBIDDEN["/403"]
    UI -->|"sign in"| LOGIN
    LOGIN -->|"signed cookie"| MW
    STORE -->|"role-checked write"| APPEND
```

> **Jury checkpoint — why no traditional backend?**
> There's deliberately no database. Every custody record lives in the
> browser's own hash chain, and the only server-side code that exists is
> there to enforce *who is allowed to do what* — session verification at
> the network edge, and a second, independent role check on every write.
> That means the two things a judge would actually want to inspect —
> "is the crypto real?" and "is the access control real?" — are both
> small, readable files (`src/lib/chain.ts`, `src/middleware.ts`), not
> buried behind infrastructure. The honest tradeoffs of this choice are
> written up in [`SECURITY.md`](SECURITY.md).

---

## Sequence: signing in and loading a dashboard

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser (client store)
    participant M as Edge Middleware
    participant A as /api/auth/login

    U->>B: Open the app
    B->>B: Hydrate custody data from localStorage (or seed demo cases)
    U->>B: Click a "Demo login" button
    B->>A: POST email + password
    A->>A: Check against seeded accounts
    A-->>B: Signed, httpOnly session cookie
    B->>M: Request role dashboard (e.g. /fsl)
    M->>M: Verify cookie signature and match role to route
    alt role matches
        M-->>B: Serve the dashboard
    else role does not match, or no session
        M-->>B: Redirect to /login or /403
    end
```

> **Jury checkpoint — why this matters.** The role check happens at the
> **routing layer**, before any page component ever runs — not as an
> `if` statement inside the UI that a user could bypass by editing
> requests. It's directly demoable: log in as Police, then paste an
> `/mo/...` URL into the address bar. You get blocked before any Medical
> Officer content is ever sent to the browser.

---

## Data flow: recording one custody event

```mermaid
flowchart LR
    ACTION["User action\ne.g. 'Seal specimen'"] --> HASH["Hash the event\nSHA-256, chained to the\nprevious event's hash"]
    HASH --> LOCAL["Commit locally\nvisible in the UI immediately"]
    LOCAL --> ACK["POST /api/custody/append\nserver re-checks the role"]
    ACK -->|"online + authorized"| SYNCED["Marked synced"]
    ACK -->|"offline"| QUEUE["Queued in localStorage"]
    QUEUE -.->|"connection returns"| ACK
    SYNCED --> TIMELINE["Custody timeline"]
    SYNCED --> ANOMALY["Anomaly rules engine"]
    ANOMALY -->|"rule violated"| FLAG["Flagged on the FSL dashboard"]
```

> **Jury checkpoint — why offline-first.** A hospital basement or a police
> van doesn't always have signal. Nothing here blocks on the network: the
> event is hashed and shown to the user instantly, and syncing is a
> background concern. You can demo this directly — flip "Simulate
> offline," record a step, watch it queue, flip back online, watch it
> drain.

---

## The tamper demo (the actual point of the project)

Open any completed case as FSL, click **Verify chain** — it recomputes
every hash from the beginning and reports `INTACT`. Then use the dev-only
control on that same page to silently alter one historic event, and click
**Verify chain** again:

```mermaid
flowchart LR
    T["Dev control mutates\none past event's data\n(hash left unchanged)"] --> V["Verify chain\nrecomputes every hash\nfrom genesis"]
    V --> B["Mismatch found at\nthe exact tampered event"]
    B --> S["Case flagged\nINTEGRITY COMPROMISED"]
    B --> AN["Anomaly raised\nwith the event ID"]
```

> **Jury checkpoint.** This is the whole pitch in one interaction:
> protocols describe what *should* happen; this system proves what *did*
> happen, and names the exact point where a record stops being trustworthy.

---

## Demo logins

All three accounts use the password **`Demo@2026`**, or click the matching
"Demo login" button on the sign-in screen. There's also a **"View demo
dashboard"** button that skips sign-in entirely and drops you straight
into the fullest view (FSL).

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
   event → see it marked `QUEUED` and the top-bar pill switch to `OFFLINE`
   → toggle back online → watch it sync.
3. **Log out, log in as Police IO** → *Receive evidence* → paste the QR
   payload from an already-sealed case (e.g. `SAEC-2026-0142`) and its
   transfer code → watch the five verification lines pass → accept custody.
4. **Paste an `/mo/...` URL** into the address bar while still logged in
   as Police → blocked at `/403`.
5. **Log in as FSL** → open any completed case (`SAEC-2026-0146`) →
   *Custody timeline* → **Verify chain** → `INTACT`.
6. **Open the dev-only tamper control** → apply it to any historic event
   → **Verify chain** again → break detected, exact event named, anomaly
   raised, case flagged `INTEGRITY COMPROMISED`.

## Project layout

```
src/
  lib/          chain.ts, crypto.ts, session.ts, store.ts, anomalies.ts,
                seed.ts, offlineQueue.ts, actions.ts, types.ts
  middleware.ts edge-enforced route/role guard
  app/          login/, 403/, api/, mo/, police/, fsl/
  components/   nav/, ui/, fsl/
```

See [`SECURITY.md`](SECURITY.md) for exactly what's real cryptography vs.
simplified for the demo, and [`NOTES.md`](NOTES.md) for build-time
assumptions.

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

## Deploy

Already live at [shpp1.vercel.app](https://shpp1.vercel.app), auto-deploying
from this repository's `main` branch. To deploy your own copy: import this
repo at [vercel.com/new](https://vercel.com/new) — no environment variables
needed, Next.js is auto-detected.

# Architecture

One Next.js 16 application (React, TypeScript, Tailwind, shadcn/ui) with Supabase for PostgreSQL, sign-in and private
files, and Gemini for AI. There is no separate AI service. Detail and the data model: [docs/architecture.md](../docs/architecture.md).

## System

```mermaid
flowchart LR
  U["Office (browser) and technician (phone)"] --> P["proxy.ts: session, script policy"]
  subgraph R["Render: Next.js server"]
    P --> S["Pages and server actions"]
    P --> API["Routes: upload, AI, notifications"]
    S --> Q["At most 4 database requests at once"]
  end
  Q -- "as the signed-in person (row-level security)" --> DB[("Supabase PostgreSQL")]
  S --> A["Supabase Auth"]
  API -- "server key, after an access check" --> F[("Private storage")]
  API --> G["Gemini API"]
```

**Request flow.** Sign-in cookie → member and role loaded → reads run as that person, so the database filters rows →
writes are validated with Zod and go through database functions that check role, company and rules and write history.

**Boundaries.** The secret key is read only on the server. The model has no tools and no database access; it returns
text that code validates.

## AI extraction

```mermaid
flowchart LR
  A[Upload] --> B[Type from content, 8 MB limit] --> C[Gemini copies printed values]
  C --> D[Schema check and masking] --> E[Fixed rules compare with application]
  E --> F[Person accepts or corrects] --> G[Person verifies or rejects]
  C -. fails .-> H[Person types values] --> E
```

## Application lifecycle

Stages belong to a versioned scheme and are recorded in order (optional ones may be skipped). An official stage
needs a source and evidence. Status is separate from stage.

```mermaid
stateDiagram-v2
  [*] --> Open: customer onboarded
  Open --> Open: record next stage (documents verified)
  Open --> OnHold
  OnHold --> Open
  Open --> Completed
  Open --> Withdrawn
  Open --> ClosedByAuthority: with evidence
  Completed --> Open: reopen
  Withdrawn --> Open: reopen
```

The diagram is simplified; the database functions hold the exact rules.

## Desktop (branch `claude/project-thread-412nd3`)

```mermaid
flowchart LR
  subgraph PC["Windows computer"]
    E["Electron window: sandboxed, no Node access"] --> N["Next.js server on 127.0.0.1, free port"]
    K["%APPDATA%\\SuryaFlow\\suryaflow.env (server key)"] --> N
  end
  N --> S[("Supabase, cloud")]
  N --> G["Gemini, cloud"]
```

Pages and server code run locally; data, sign-in, files and AI need the internet. **It is not offline capable.**

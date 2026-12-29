# Appendix: Windows desktop experiment

**Not part of the submission to evaluate. Use the web application.** It was built as an extra engineering experiment on
branch `claude/project-thread-412nd3` (`b0c7345`, unmerged).

- Windows x64 only; requires internet; **not offline capable**; not code-signed; no auto-update.
- Built and tried on the developer's machine only. No clean-machine installation.
- **Not suitable for distribution:** it needs the Supabase secret key on the user's computer, which grants access to the
  whole database. The installer alone does not start.

## How it runs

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

The window is sandboxed with context isolation on and Node access off, navigation is held to the local app, and the
server listens on 127.0.0.1 only.

## Built files (developer's computer, not committed)

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `SuryaFlow-Setup.exe` | 128,471,040 | `017c344876d310a36d0c408146caec47ed859ae284fbf5e43f14c3e3033b546e` |
| `SuryaFlow-Portable.exe` | 114,426,072 | `e2d26fa990069501de13b8e491d7d17e3ca8cae1fab1498499812715aea5ae06` |

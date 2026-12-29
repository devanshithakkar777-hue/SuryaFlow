# Release manifest

| | |
| --- | --- |
| Product, version | SuryaFlow 0.1.0 (web and desktop) |
| Date | 29 December 2026 |
| Repository | https://github.com/devanshithakkar777-hue/SuryaFlow |
| Web branch, code commit | `claude/project-thread-ycu371`, `8ccbe52` (later commits add documents only) |
| Desktop branch, commit | `claude/project-thread-412nd3`, `b0c7345`, based on `8ccbe52`; not merged |
| Web address | https://suryaflow.onrender.com. Which commit it serves was not confirmed (`8a8a413` was seen deployed) |
| Database | Migrations through `20261228090000`; hosted files through `update-20261228.sql` |
| Runtime | Node.js 22; Supabase; optional Gemini key. Desktop: Windows x64, internet |
| Tests | 550 automated, 11/11 smoke, 28/29 local walkthrough, 4/4 desktop helpers |
| Limitations | [Known limitations](../12-KNOWN-LIMITATIONS.md) |
| Approval | **Not yet approved by the developer** |

## Desktop files

On the developer's computer, `C:\Users\devan\suryaflow-desktop\desktop\dist` (not committed). Not code-signed.

| File | Bytes | SHA-256 |
| --- | --- | --- |
| `SuryaFlow-Setup.exe` | 128,471,040 | `017c344876d310a36d0c408146caec47ed859ae284fbf5e43f14c3e3033b546e` |
| `SuryaFlow-Portable.exe` | 114,426,072 | `e2d26fa990069501de13b8e491d7d17e3ca8cae1fab1498499812715aea5ae06` |

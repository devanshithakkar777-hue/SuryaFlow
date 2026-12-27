# Design system

Phase 2, 27 December 2026. The proposal comes first; the last section records what was built and checked.

## What was wrong with the previous look

The colours were right. The composition was still a template:

- Four identical cards with an icon in a tinted square, the usual admin dashboard opening.
- Every fact in a coloured pill. "Open" in green on 14 rows says nothing, and it hides the rows that need work.
- Everything in the same white rounded card, so nothing led the eye.
- A heavy dark sidebar that was the strongest thing on every page.
- Seven menu entries in one flat list, and a sign-out icon instead of an account menu.

## Direction: a calm work desk

The frame recedes, the work surface is brightest, and colour is spent only where somebody has to act.

1. **Colour means action.** Red: act now. Amber: check soon. Blue: waiting on someone outside. Normal states stay plain.
2. **One surface, divided by lines.** Key figures share one strip. Fewer boxes, no decorative icons.
3. **The record's name leads.** Then the reason, then the detail. Dates and references are quiet.
4. **Solar in one place at a time.** Amber marks where you are: the current page and the current stage.
5. **No sparkle for AI.** AI output has its own calm surface colour and always says "Read by AI".

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `canvas` | `#efece4` | Frame: sidebar and page edge |
| `background` | `#fbfaf7` | Work area |
| `card` | `#ffffff` | Work surface |
| `muted`, `secondary` | `#f6f4ee`, `#ebe7dd` | Table heads, quiet fills |
| `foreground`, `muted-foreground` | `#1a1f1c`, `#59615b` | Text, supporting text |
| `border`, `border-strong`, `input` | `#e7e2d7`, `#d3ccbd`, `#8f897a` | Lines, controls |
| `primary`, `primary-hover` | `#1f4d3a`, `#173b2c` | Main action |
| `brand-deep` | `#12281e` | Sign-in panel, technician header |
| `solar` | `#e3a12f` | Current place. Never text |
| `destructive`, `warning`, `info`, `success` | `#a1301f`, `#7d4c00`, `#1f4e79`, `#1f5c41` | Status text, each with a pale surface |
| `ai` | `#0f5c66` on `#e8f3f3` | Content read or suggested by AI |

The colour of a reason for attention comes from `conditionTone()` in `src/modules/monitoring/rules.ts`, so the same
reason looks the same on every page.

Status is always written in words with its own icon shape, so colour is never the only signal.

## Typography, spacing, shape

- Geist for text and Geist Mono for reference, consumer and phone numbers. It is already loaded, has even-width figures and stays clear at 12 px.
- Page title 26/32, section title 15/24, body 14/20, supporting 12/16, key figure 28/32.
- 4 px steps. 20 px inside surfaces, 24 px between them, 16 px on phones.
- Radius 5 for status marks, 8 for controls, 12 for surfaces. Shadows only for things that float.
- One focus ring everywhere. Motion is 150 to 200 ms and off when the device asks.

## Navigation

| Group | Entries today | Joins when the page exists |
| --- | --- | --- |
| Workspace | Overview | Action centre |
| Operations | Applications, Customers, Documents, Tasks | |
| Intelligence | AI evaluation | AI workspace, Analytics |
| Administration | Settings | |

There is no "Field operations" entry, because the office has no such page. Technicians keep their own two-tab phone
layout. The account menu holds name, role, account, team (owners only) and sign out. The notification entry is
Phase 1's blocked-task alert, which shows real records.

## Components

| Asked for | Answer |
| --- | --- |
| PageHeader | Improved: breadcrumb trail, tighter title |
| SectionHeader | Existing `Section` |
| MetricCard | New `MetricStrip` and `Metric`. `StatCard` stays for the evaluation page, whose screens are frozen for now |
| StatusBadge | Existing `Badge`, now with an icon per meaning, plus `info` and `ai` |
| DataTable | Improved: sortable headers for lists that really sort, right-aligned figures |
| FilterToolbar, SearchInput | New, from the old search form. A changed filter applies at once |
| EmptyState, ErrorState, LoadingSkeleton | Existing, refined |
| DetailPanel | New `DetailList` for label and value pairs |
| ActivityTimeline | Shared layout taken out of the activity feed |
| ConfirmationDialog | New, used before removing a member's access |
| FormField | Improved: required mark, error icon |
| ActionMenu | Existing dropdown, used by the account menu |
| Unsaved changes | New: the browser asks before a changed form is closed |
| PriorityBadge | Urgent, high, normal and low, each with its own icon. Built for the tasks work; no screen uses it yet |
| AIInsightPanel, NotificationItem | Not built. No insight or notification exists to show |
| EvidencePreview | Built in Phase 6, where the documents are |

## Overview

Phase 3 decides its content. Phase 2 arranges what is there today:

```
Overview                                            [New application]
27 Dec 2026

17 Active        | 10 Need attention | 10 To review    | 3 Overdue tasks     one strip, each opens its list

Needs action                              | Applications by stage
  Name, reference, city                   |   one line per stage
  Stage, last progress, owner             |
  Reasons, most serious first             | Recent activity
```

## Files

`src/app/globals.css`, `src/components/**`, the sign-in and no-access pages, and the visual parts of the overview,
customer, task, technician and settings pages. The structure of the application pages belongs to Phase 5 and of the
document pages to Phase 6. The timed case keeps its wording, fields and timing.

## Checks

Type check, lint, 76 tests and the production build pass. Every page was opened at 1440 and 390 px as an owner and a
technician, and the lists also at 820 px, with no automated accessibility findings and no sideways scrolling. The
office, technician and document review workflows were run in a browser on local synthetic data. With the account menu
open, the checker notes that the menu sits outside the page landmarks, which is how the menu library places it.
Not checked: a real phone, a screen reader, Safari and Firefox.

After all workstreams were combined, every page was opened again at 1440, 820 and 390 px as owner and technician, with
an automatic accessibility check: no findings and no sideways scrolling. Sign-in, the overview, tasks and monitoring
were also walked through with the keyboard. On a phone the search box fills the top bar while it is in use.

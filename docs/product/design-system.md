# Design system

SuryaFlow, Solar Operations Intelligence. Version 2, 27 December 2026. It replaces the Phase 2 look (warm paper and
muted green). Only the foundation owner changes `src/app/globals.css` and `src/components/**`, on request.

## Direction

A forest rail holds the frame, the work surface is the brightest thing, and colour is spent only where somebody has to act.

1. **Colour means action.** Red: act now. Amber: check soon. Blue: waiting on someone outside. Normal states stay plain.
2. **One lead per row.** Name the record, then the main reason in a sentence, then one next step. No rows of badges.
3. **One surface, divided by lines.** Fewer boxes. No icon tiles, trend arrows or charts without data behind them.
4. **Amber marks where you are:** the current page and the current stage.
5. **AI is quiet.** Its own surface colour and the words "Read by AI" or "Suggested by AI". No sparkles.
6. **Colour is never the only signal.** Every status has words and its own icon shape.

## Tokens

Each colour in `src/app/globals.css` is `light-dark(light, dark)`. Use the token classes (`bg-card`, `text-warning`), never a
hex value and almost never `dark:`. `tests/design-tokens.test.ts` checks text pairs at 4.5:1 in both themes and on the rail.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `background`, `card` | `#f8f9f6`, `#ffffff` | `#0d1614`, `#14201d` | Page, work surface |
| `muted`, `secondary` | `#f3f5f1`, `#e9ede7` | `#192723`, `#20302b` | Table heads, quiet fills |
| `foreground`, `muted-foreground` | `#17211f`, `#586560` | `#e8eeea`, `#a3b3ac` | Text, supporting text |
| `primary` | `#18795c` | `#4fbf97` | Main action, links |
| `brand-deep` | `#102c26` | same | Rail, sign-in, technician header |
| `solar` | `#f4ad38` | same | Current place. Never text |
| `destructive`, `warning`, `info`, `success`, `ai` | | | Status text, each with a `-surface` |
| `chart-1`, `chart-2`, `chart-3` | `#0b7d5b #c07a0c #2f6fb0` | `#2f9e79 #c98a26 #4d8fce` | Series, always in this order. Add a legend or labels |
| `border`, `border-strong`, `input` | | | Lines, control outlines |

`.theme-deep` gives the usual class names light-on-dark values inside the forest rail.

**Theme.** Light is the default. A person can choose Light, Dark or Device in the user menu or under Settings, Your
account. The choice is a cookie on that device, read on the server, so a page never flashes in the wrong theme.

**Type.** Inter for text. Geist Mono for reference, consumer and phone numbers. Page title 24/32, section title 15/24, body
14/20, supporting 12/16, key figure 28/32.

**Space and shape.** Steps of 4 px. 20 px inside surfaces, 24 px between them, 16 px on phones. Content is at most 88rem wide.
Radius 5 for status marks, 8 for controls, 10 for surfaces. Surfaces have a hairline and a faint shadow, floating things
a stronger one. Motion is 150 to 200 ms and off when the device asks.

## Shell

- Rail from 1024 px, which can be collapsed. A drawer below that. Entries come from `shell/nav.ts`, filtered by role.
- Header: search (Ctrl K or Cmd K), notifications, and Create (from 640 px): New application, Add customer, Write a message.
- User menu at the foot of the rail: account, team for owners, theme, sign out.
- Technicians keep a two-tab phone layout with the forest header.

## Components

All in `src/components`. Pages do not build their own version.

### Page and surface

```tsx
<PageHeader title="Applications" description="15 active" actions={<Button>New application</Button>} />
<PageHeader title={name} back={{ href: "/applications", label: "Applications" }} />
<Section id="documents" title="Documents" note="3 of 4 verified" action={<Button size="sm" variant="outline">Upload</Button>}>…</Section>
<MetricStrip>
  <Metric label="Overdue tasks" value={3} note="Past their due date" tone="danger" href="/tasks?due=overdue" />
</MetricStrip>
<DetailList columns items={[["System size", "3.24 kWp"], ["DISCOM", "UGVCL"]]} />
```

One main action per page. Set a metric `tone` only while the figure needs action. Each figure opens the list behind it.

### Attention, source and stage

```tsx
<ul className="divide-y">
  <AttentionItem
    tone="danger"
    title="Task overdue"
    next={{ label: "Finish the task or change its date", href }}
    who="Demo Coordinator"
    actions={<Button size="sm" variant="outline">Create task</Button>}
  >
    Get the agreement signed, due 26 Dec 2026
  </AttentionItem>
</ul>
<SourceTag source="official" />
<SourceTag source="verified">Checked by Asha on 12 Dec 2026</SourceTag>
<StageTrack step={4} total={15} label="Vendor selected" />
<StageTrack step={4} total={15} label="Vendor selected" bare />
```

- `AttentionItem`: words come from `assessCase()` and the tone from `conditionTone()`, never from the page. `who={null}` says
  that nobody is responsible yet.
- `SourceTag`: `official` (recorded by staff), `internal` (our own status), `ai` (read by AI, not checked), `verified`
  (checked by a person). It stands beside a value and never replaces its status.
- `StageTrack`: `bare` hides the words when the stage name is already beside it. Screen readers still get them.

### Status

```tsx
<Badge variant="warning">Evidence missing</Badge>
<PriorityBadge level="urgent" />
```

Variants: `neutral`, `danger`, `warning`, `info`, `success`, `ai`. Each has its own icon. At most one badge per list row.

### Lists and filters

```tsx
<FilterToolbar label="Filter applications">
  <SearchInput name="q" label="Find an application" />
  <SelectField name="status" label="Status" options={options} />
</FilterToolbar>
<LinkTabs label="Tasks" tabs={tabs} />
```

`DataTable` turns each row into a stacked entry on phones; `Pager` follows it. Filters stay in the address.

### Forms and actions

```tsx
<FormField name="consumer_number" label="Consumer number" hint="From the latest bill" errors={errors} />
<ConfirmDialog trigger={<Button variant="outline">Turn off access</Button>} title="Turn off access?" confirmLabel="Turn off access" destructive onConfirm={turnOff}>
  They can no longer sign in.
</ConfirmDialog>
<Tooltip content="Counted from the last stage or verified document"><button type="button">12 days</button></Tooltip>
toast("Message copied");
```

- `Button` variants: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`.
- `Tooltip` only on something that takes focus, and only for extra detail. Phones do not show it.
- `toast` only confirms something small that stays true if missed. Errors stay beside the field or action.
- `ui/sheet` for quick detail and phone filters. `UnsavedChanges` warns before a changed form is closed.

### Loading, empty and error

```tsx
<ListLoading title="Tasks" />
<DetailLoading title="Application" back={{ href: "/applications", label: "Applications" }} />
<SkeletonMetrics />
<SkeletonSection rows={4} />
<EmptyState title="No tasks yet" action={<Button variant="outline">Add a task</Button>}>Tasks appear here when someone adds one.</EmptyState>
<ErrorState title="This page could not be loaded" action={<Button onClick={reset}>Try again</Button>}>Check your connection.</ErrorState>
<SectionFailed />
```

Add `loading.tsx` per page, not for the whole office group: a group-level one turns redirects into streamed pages.

### History

`ActivityTimeline` lays out every history: who, what, when, newest first.

## Checks

Foundation, 27 December 2026, on local synthetic data without a Gemini key.

- Type check, lint, the full unit and database test suite, the production build and the 11-step browser walkthrough pass.
- Every page was opened at 1440, 820 and 390 px, as owner and technician in both themes and as admin and coordinator in the
  light one: no automated accessibility findings and no sideways scrolling.
- With the user menu open, the checker notes that the menu sits outside the page landmarks, which is how the menu library
  places it.
- Not checked: a real phone, Safari, Firefox, a screen reader, hosted Supabase and Render.

## Application page

- Order: where it stands, the next action, what needs attention, then links to each part of the page (`CaseNav`).
- Stages that are official carry the word "Official" in the timeline. A date there is what staff recorded, never a portal reading.
- The list shows one reason per application, the most pressing one, with an icon and words. All reasons are on the application page.
- History entries that replace a value show the previous and the new one. If two records changed in the same moment, the values
  are left out rather than guessed.

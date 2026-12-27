# Database changes

The files in `supabase/migrations` define the database. `setup.sql` and the `update-*.sql` files contain the same SQL,
joined for the Supabase SQL editor. Nothing in this release deletes rows, columns or tables.

## Order

| Run | Contains migrations | Adds |
| --- | --- | --- |
| `setup.sql` | 20261226000001 to 000005 | Tables, access rules, stages of PM Surya Ghar |
| `update-20261226000006.sql` | 000006, 000007 | Overview and attention reasons, tasks for technicians |
| `update-20261226000008.sql` | 000008 | Application list and workspace |
| `update-20261226001000.sql` | 001000 | Document reading, review and evaluation |
| `update-20261226001500.sql` | 001500 | Blocked-task alert, stricter document, stage and closing rules |
| `update-20261227.sql` | 20261227001000 to 140000, twelve files | Full version only: document list, AI history, application workspace, monitoring, field work, automatic tasks, customer messages, notifications, case rules and timeline, analytics |
| `update-20261228.sql` | 20261228010000 to 090000, fourteen files | Customer notes, contact changes, consent, contact log and follow-ups, AI wording of messages, monitoring history, loan dates, escalation, company settings and stage targets, daily AI limits, removal of a stored file, equipment, records behind each figure |

The smaller release (`feature/platform-quality`) ends at `update-20261226001500.sql`. **After `update-20261227.sql` has run
on a database, do not use the smaller release or the older `main` with it.** That file replaces functions they call.

## New hosted database

Tested locally on 27 December 2026: all migrations on an empty database, and `update-20261228.sql` on a database with
the earlier files and demo data. No row was lost, `verify.sql` passed, and the result equals a new database.
Step by step for the practice project: [deployment.md](deployment.md).

1. Open the SQL editor of an empty Supabase project. Run `setup.sql` once.
2. Run each update file once, in the order above.
3. Run [verify.sql](../supabase/verify.sql). Every row must show `ok = true`.

If you use the Supabase CLI instead: `npx supabase link --project-ref <ref>`, then `npx supabase db push`. The SQL files
record what they applied, so you can switch to the CLI later.

## Updating an existing database

Run the files the database does not have yet, in the order of the table. Each file runs as one transaction: if anything
fails, nothing is changed.

**The practice project** has everything up to `update-20261227.sql`. It needs only `update-20261228.sql`. Run that file
first and start the new app after it. The previous app version keeps working in between: it passed the smoke test on the
updated database.

**The project with the timed results** ends at `update-20261226001000.sql`. It needs three files:

1. Make a backup. See below.
2. **Start the new version of the app first.** Until step 3, its pages name the missing files. This is expected.
3. In the SQL editor, run `update-20261226001500.sql` once, then `update-20261227.sql` once,
   then `update-20261228.sql` once. Never run `setup.sql` or an
   older update file again on a database that has it.
4. Run `verify.sql`, then open the overview.
5. Open **AI Evaluation** and check that every timed case is still there. None of the files touches that table.

The order matters. The app that is on `main` today does not know the new attention reasons, so its overview fails once
the SQL has run.

### Backup

The free Supabase plan has no automatic backups. With Docker running and the connection string from **Connect**:

```
npx supabase db dump --db-url "<connection string>" --data-only -f backup.sql
```

The file holds business data, so keep it out of the repository. It does not include the uploaded files themselves. This
command was not tested on the hosted project. The 12 timed results are also saved in
`benchmark/results/suryaflow-benchmark-v1.json`.

## Going back

- **Before step 3:** start the previous version of the app. The database has not changed.
- **After step 3:** do not go back to an older app or to the smaller release. Fix forward with a new migration.

## Adding a change

1. Create a new file in `supabase/migrations` with a later number. Never edit one that has been applied.
2. `npm run db:reset`, then `npm run db:types`, then `npm test`.
3. `npm run db:bundle -- <day>` (for example `20261228`) writes that day's update file for the SQL editor. Once a file has
   been run on a hosted project, use a new day.
4. Add an entry to `src/lib/supabase/required-updates.ts`, so the app can name the file if someone skips it.
5. Add the file to the table above.

A new table needs `org_id`, row-level security and no direct write access. A new function needs `search_path = ''` and
explicit grants.

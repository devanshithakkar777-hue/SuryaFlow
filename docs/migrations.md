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
| `update-20261227.sql` | 20261227001000 to 140000, twelve files | Release 2 only: document list, AI history, application workspace, monitoring, field work, automatic tasks, customer messages, notifications, case rules and timeline, analytics |

Release 1 ends at `update-20261226001500.sql`. Do not run `update-20261227.sql` with the release 1 app.

## New hosted database

1. Open the SQL editor of an empty Supabase project. Run `setup.sql` once.
2. Run each update file once, in the order above.
3. Run [verify.sql](../supabase/verify.sql). Every row must show `ok = true`.

If you use the Supabase CLI instead: `npx supabase link --project-ref <ref>`, then `npx supabase db push`. The SQL files
record what they applied, so you can switch to the CLI later.

## Updating an existing database

Release 1 adds `update-20261226001500.sql`. Release 2 needs that file first, then `update-20261227.sql`. Each file runs
as one transaction: if anything fails, nothing is changed.

1. **Wait until all 12 timed benchmark cases are saved.**
2. Make a backup. The free Supabase plan has no automatic ones. With the connection string from **Connect**:
   `npx supabase db dump --db-url "<connection string>" --data-only -f backup.sql`. The file holds business data, so
   keep it out of the repository. It does not include the uploaded files themselves. This command was not tested on the hosted project.
3. **Start the new version of the app first.** Until step 4, its pages name the missing files. This is expected.
4. Run `update-20261226001500.sql` once in the SQL editor. For release 2, then run `update-20261227.sql` once.
5. Run `verify.sql`, then open the overview.

The order matters. The app that is on `main` today does not know the new attention reasons, so its overview fails once the
SQL has run.

## Going back

- **Before step 4:** start the previous version of the app. The database has not changed.
- **After step 4:** do not go back to the old app. Fix forward with a new migration.

## Adding a change

1. Create a new file in `supabase/migrations` with a later number. Never edit one that has been applied.
2. `npm run db:reset`, then `npm run db:types`, then `npm test`.
3. `npm run db:bundle -- <version>` writes the update file for the SQL editor.
4. Add an entry to `src/lib/supabase/required-updates.ts`, so the app can name the file if someone skips it.
5. Add the file to the table above.

A new table needs `org_id`, row-level security and no direct write access. A new function needs `search_path = ''` and
explicit grants.

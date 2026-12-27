# Deploy SuryaFlow

**The real app is not deployed yet.** A practice copy runs since 27 December 2026. First do a practice run on a second, empty Supabase project. Then, after approval, deploy
with the real project.

> **Never use your current Supabase project for the practice run.** Its database holds your 12 timed results. The
> practice run uses a new folder, a new Supabase project and a new Render service, so nothing it does can reach them.

## Part 1. Practice run

Do one step at a time. If something looks different from what is written, stop and ask.

### A. New Supabase project

1. Open the [Supabase dashboard](https://supabase.com/dashboard) and choose **New project**. The free plan allows two
   active projects.
2. Name it `suryaflow-rehearsal`, choose the region **Southeast Asia (Singapore)** and create it. Keep the database
   password in your password manager.
3. When it is ready, look at the name at the top of the page. It must say `suryaflow-rehearsal` for all of part A.
   **Check it again before each SQL file.**
4. Open **SQL Editor**. In a new query, paste all of `supabase/setup.sql` and choose **Run**. Expect "Success".
5. Do the same for each of these files, one at a time, in this order. Supabase may warn that a query is destructive.
   That is expected here, because the files replace older functions and rules in an empty project.
   1. `supabase/update-20261226000006.sql`
   2. `supabase/update-20261226000008.sql`
   3. `supabase/update-20261226001000.sql`
   4. `supabase/update-20261226001500.sql`
   5. `supabase/update-20261227.sql`
   6. `supabase/update-20261228.sql`
6. Run `supabase/verify.sql`. All six rows must show `ok = true`. If a file failed, stop. Do not run the next one.
7. Open **Storage**. There is one bucket, `documents`, and it is not public. `setup.sql` made it.
8. Open **Authentication > Sign In / Providers**. Turn off **Allow new users to sign up** and save.
9. Open **Project Settings > API Keys**. You need three values in part B: the project URL, the publishable key and a
   secret key. Do not paste them into a chat.

### B. Demo data, from a new folder

Your existing SuryaFlow folder points to the real project, so do not run these commands there.

1. Open PowerShell and run:

   ```
   git clone -b claude/project-thread-9zs1nq https://github.com/devanshithakkar777-hue/suryaflow.git "$HOME\suryaflow-rehearsal"
   cd "$HOME\suryaflow-rehearsal"
   npm ci
   copy .env.example .env.local
   notepad .env.local
   ```

2. Fill in the file and save it:

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL of `suryaflow-rehearsal` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Its publishable key |
   | `SUPABASE_SECRET_KEY` | Its secret key |
   | `SEED_PASSWORD` | A new password of 10 characters or more, for the demo accounts |

   Leave the two `GEMINI_` lines empty. Seeding does not need them.
3. Compare the URL in the file with the browser once more. It must be the rehearsal project.
4. Run `npm run seed:demo`. Expect "added 16 of 16 demo applications" and four accounts.
5. Run `npm run seed:documents`. Expect three documents for Jignesh Harilal Parmar and two for Varsha Kanubhai Modi.

### C. New Render service

1. In the [Render dashboard](https://dashboard.render.com), choose **New > Blueprint** and connect the `suryaflow`
   repository.
2. Name it `suryaflow-rehearsal`. Set the branch to `claude/project-thread-9zs1nq`. Leave the Blueprint path as
   `render.yaml`.
3. Enter the four values it asks for. Do not add `SEED_PASSWORD`.

   | Name | Value |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL of `suryaflow-rehearsal` |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Its publishable key |
   | `SUPABASE_SECRET_KEY` | Its secret key |
   | `GEMINI_API_KEY` | Your Gemini key |

4. Choose **Deploy Blueprint** and wait until the service shows **Live**. If the build fails, copy the last lines of the
   log. They contain no keys.
5. Open the Blueprint's **Settings** and set **Auto Sync** to **No**, so that a later push cannot change the service.
6. Open the address Render shows. The sign-in page should load.
7. Do the [hosted check](smoke-test.md#after-a-deployment).

### D. Updating the practice app

This order was tested on a local copy. Each step needs Devanshi's yes.

1. In the SQL editor of `suryaflow-rehearsal`, run `supabase/update-20261228.sql` once. Then run `supabase/verify.sql`.
2. In Render, open the practice service and choose **Manual Deploy > Deploy latest commit**. Wait for **Live**.
3. In PowerShell, in the `suryaflow-rehearsal` folder:

   ```
   git pull
   npm ci
   npm run seed:demo
   npx tsx --env-file=.env.local scripts/hosted-check.ts
   ```

   The last command goes through the app as all four roles in about five minutes. It refuses the project that holds the
   timed results, and never shows the password.

### E. Afterwards

Keep the rehearsal until the real deployment works. Then suspend its Render service and pause its Supabase project.
A free Supabase project pauses by itself after about seven quiet days, and can be resumed.

## Part 2. The real deployment

**Each step marked "approval" needs Devanshi's explicit yes.**

1. The practice run passed, and `npm run check` passes on the final commit.
2. Save a backup of the real database. See [migrations.md](migrations.md#backup). Check that
   `benchmark/results/suryaflow-benchmark-v1.json` is in the repository. It is the copy of the 12 timed results.
3. **Approval:** merge the final commit into `main`.
4. **Approval:** in Render, create a second Blueprint as in part C, with the branch `main` and the values of the real
   project. Wait until it shows **Live**. The app now names the three SQL files it is missing. This is expected.
5. **Approval:** in the real Supabase project, run `update-20261226001500.sql`, then `update-20261227.sql`,
   then `update-20261228.sql`. Run nothing else. In particular, do not run `setup.sql` or the older update files there again.
6. Run `verify.sql`. All six rows must show `ok = true`.
7. Open **AI Evaluation**. It must still show all 12 timed cases.
8. Do the [hosted check](smoke-test.md#after-a-deployment). The demo accounts keep their old password there.

## Going back

- **Before step 5:** open the service's **Deploys** page in Render, choose **Rollback** beside an earlier deployment, or
  keep using the old copy. The database has not changed.
- **After step 5:** stay on the full version and fix forward. The smaller release (`feature/platform-quality`) and the
  older `main` do not work with a database that has `update-20261227.sql`.
- **To submit the smaller release instead,** decide before step 5. It needs only `update-20261226001500.sql`.

## Good to know

- A push to `main` does not change the live app. Choose **Manual Deploy > Deploy latest commit** when you are ready.
- The two `NEXT_PUBLIC_` values are built into the app. After changing one, deploy again.
- Render asks for the secret values only when it creates a service. Change them later under **Environment**.
- The free Render plan sleeps when nobody uses it. The first page can take about a minute, so open it before a demonstration.
- The health check loads the sign-in page. It proves that the app runs, not that the database answers.
- Logs contain error codes and short messages, not keys, documents or customer details.

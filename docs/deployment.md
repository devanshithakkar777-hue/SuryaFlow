# Deploy to Render

**Not done yet.** The build and start commands were tested on a clean local copy. Nothing has run on Render. Deploying
needs Devanshi's approval.

## Before

- All 12 timed benchmark cases are saved.
- The release is merged into `main`, and `npm run check` passes on that commit.
- You have a database backup. See [migrations.md](migrations.md).
- New sign-ups are turned off in Supabase.

## First deployment

1. In Render, choose **New > Blueprint** and select this repository. It reads [render.yaml](../render.yaml): one free
   web service in Singapore.
2. Enter the four values it asks for: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` and `GEMINI_API_KEY`. Do not add `SEED_PASSWORD`.
3. Wait for the build, then open the address that Render shows. The sign-in page should load.
4. Run `update-20261226001500.sql` in the Supabase SQL editor, then `verify.sql`. Until you do, the app names the file it
   is missing.
5. Follow the short hosted check in [smoke-test.md](smoke-test.md#after-a-deployment).

## Later deployments

`render.yaml` turns automatic deployment off. A push to `main` does not change the live app. Choose **Manual Deploy >
Deploy latest commit** when you are ready.

- The two `NEXT_PUBLIC_` values are built into the app. After changing one, deploy again.
- Render ignores new `sync: false` entries when it updates an existing Blueprint. Add new secrets by hand under
  **Environment**.

## Good to know

- The free plan sleeps when nobody uses it. The first page can then take about a minute, so open the app before a demonstration.
- The health check loads the sign-in page. It proves that the app runs, not that the database answers.
- Logs contain error codes and short messages, not keys, documents or customer details.

## Going back

In Render, open **Events**, find the earlier deployment and choose **Rollback**. This is safe only until
`update-20261226001500.sql` has run. After that, fix forward: the older app cannot show the new attention reasons.

# Troubleshooting

| What you see | Why | What to do |
| --- | --- | --- |
| "Missing or invalid environment variables" | `.env.local` is missing, or a name or value is wrong | Compare it with `.env.example`, then restart. On Render, deploy again |
| "The database needs an update", with a file name | That SQL file has not been run | Run the named files in order. See [migrations.md](migrations.md) |
| The overview fails right after new SQL | The old app is running with the new database | Start the new version of the app |
| "Email or password is incorrect" for a demo account | The account keeps the password of its first seed | Set a new password for that user in Supabase, under **Authentication > Users** |
| Sign-in returns to the sign-in page on a phone or in Safari, using a local production build | The session cookie is sent over HTTPS only. Some browsers accept plain `http://localhost`, but no browser accepts another plain address | Use `npm run dev`, or the Render address |
| "Your account has no access" | The account has no company, or an owner turned it off | An owner turns access on in **Settings > Team** |
| Many people cannot sign in at the same time | Supabase limits sign-ins per address, and all come from the one server | Wait a few minutes. See **Authentication > Rate Limits** |
| "AI reading is not set up on this server" | `GEMINI_API_KEY` is empty | Add it and restart, or type the values by hand |
| "The AI service refused the server's key" | The key is wrong, deleted or restricted | Create a new key in Google AI Studio and replace the value |
| "The AI service is busy or its limit is used up" | The free Gemini limit is reached | Try again in a minute, or type the values by hand |
| A file is refused | It is over 8 MB, or it is not really a PDF, JPG, PNG or WebP | Save it again in one of those formats |
| A stage cannot be recorded | A required document is unverified, or no longer matches the application | The message names it. Open **Documents** for that application |
| "The next stage is official" | An office administrator cannot record official stages | Ask a coordinator or the owner |
| A technician cannot see a task | It is finished, or assigned to someone else | Check **Assigned to** in the office view |
| The first page takes about a minute on Render | The free plan was asleep | Wait. Open the app before a demonstration |
| Tests refuse to start | They run only against a local database | Use the local values from `npx supabase status` |
| `npm run test:smoke` finds no browser | Chrome is not installed | Set `SMOKE_BROWSER` to the path of a Chromium browser |
| The smoke test cannot sign in | `SEED_PASSWORD` differs from the one used for the first seed | Correct it, or run `npx supabase db reset` locally and seed again |

Still stuck? Look at the terminal, or at **Logs** in Render. The browser never shows technical details.

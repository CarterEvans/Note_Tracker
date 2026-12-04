# Note_Tracker
Tracks notes played on Electric Keyboard

## Shared patterns

Carter created patterns (and their rhythms) can be the same in every browser: on that page open "☁ Same patterns in every browser", make a sync code in one browser and type the same code in the others. Syncing merges both copies, so nothing saved in either browser is lost.

To set it up, in the same Supabase project as the shared ratings: open SQL Editor, paste all of `setup/shared-patterns.sql`, and run it. The database only keeps a hash of each sync code, and the public key can only get or save a library through `pl_get` / `pl_put` with its code.

## Shared ratings

Sight reading ratings (👍 / 👎 and tags) can be pooled from everyone who uses the app, so the Quick mode generator learns from all of them. Each browser sends its votes with a random id, nothing personal. Without a shared database the app uses only the ratings made in that browser, and ratings made offline are sent later.

To set it up (free Supabase project):

1. Create a project at supabase.com.
2. Open SQL Editor, paste all of `setup/shared-ratings.sql`, and run it.
3. In Project Settings, API Keys, copy the project URL and the publishable key into `URL` and `KEY` at the top of `shared-ratings.js`.

The publishable key is meant to be public: it can only send a rating and read pooled totals through the two functions in the SQL file. It can't read, change or delete the stored ratings. Never put the secret (service role) key in the app.

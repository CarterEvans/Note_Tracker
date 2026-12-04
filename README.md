# Note_Tracker
Tracks notes played on Electric Keyboard

## Shared ratings

Sight reading ratings (👍 / 👎 and tags) can be pooled from everyone who uses the app, so the Quick mode generator learns from all of them. Each browser sends its votes with a random id, nothing personal. Without a shared database the app uses only the ratings made in that browser, and ratings made offline are sent later.

To set it up (free Supabase project):

1. Create a project at supabase.com.
2. Open SQL Editor, paste all of `setup/shared-ratings.sql`, and run it.
3. In Project Settings, API Keys, copy the project URL and the publishable key into `URL` and `KEY` at the top of `shared-ratings.js`.

The publishable key is meant to be public: it can only send a rating and read pooled totals through the two functions in the SQL file. It can't read, change or delete the stored ratings. Never put the secret (service role) key in the app.

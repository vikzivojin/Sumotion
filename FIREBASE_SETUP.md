# Setting up Google sign-in (Firebase)

The app's code for Guest mode, Google sign-in, and cloud-saved progress is
already built. It needs one thing from you to go live: a Firebase project,
since creating one requires signing in with your own Google account -- not
something I can do on your behalf. This takes about 10 minutes.

Until you do this, the app works exactly as before: everyone is "Guest",
progress stays on-device, and the "Sign in" button is visibly disabled.

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and sign in with whichever
   Google account you want to own this project.
2. Click **Add project**, give it a name (e.g. "sumotion"), and click
   through the setup (Google Analytics is optional -- you can skip it).

## 2. Register a Web App

1. On the project's home page, click the **</>** (Web) icon to add a web app.
2. Give it a nickname (e.g. "sumotion-web"). You don't need Firebase
   Hosting -- the site is already deployed on Netlify.
3. Firebase will show you a `firebaseConfig` object with values like
   `apiKey`, `authDomain`, `projectId`, etc. Keep this page open -- you'll
   need these in step 5.

## 3. Turn on Google sign-in

1. In the left sidebar, go to **Build -> Authentication**, click
   **Get started**, then the **Sign-in method** tab.
2. Click **Google** in the provider list, toggle it **Enable**, pick a
   support email, and **Save**.

## 4. Turn on Firestore (the database progress is saved to)

1. In the left sidebar, go to **Build -> Firestore Database**, click
   **Create database**.
2. Choose **Start in production mode** (the repo already has the right
   security rules -- see below) and pick a location close to your players.
3. Once it's created, open the **Rules** tab and paste in the contents of
   this repo's `firestore.rules` file (replacing whatever's there), then
   click **Publish**. These rules make sure a player can only ever read or
   write their own saved progress, never anyone else's.

## 5. Add the config to the app

1. Copy `frontend/.env.example` to `frontend/.env.local` (this file is
   gitignored -- it never gets committed).
2. Fill in the six `VITE_FIREBASE_*` values from the `firebaseConfig`
   object in step 2.
3. Run the app locally (`npm run dev` inside `frontend/`) and you should
   see a working "Sign in" button and be able to sign in with Google.

## 6. Add the same config to Netlify (for the live site)

1. In the Netlify dashboard, open this site -> **Site configuration ->
   Environment variables**.
2. Add the same six `VITE_FIREBASE_*` variables with the same values as
   your `.env.local`.
3. Trigger a new deploy (push a commit, or **Trigger deploy** in Netlify)
   so the live build picks them up.

## 7. Add your Netlify domain as an authorized domain

Firebase only allows sign-in popups from domains you've explicitly
approved:

1. Back in **Authentication -> Settings -> Authorized domains**, `localhost`
   is already there by default.
2. Click **Add domain** and add your Netlify domain (e.g.
   `your-site.netlify.app`, or your custom domain if you have one).

That's it -- once all of the above is done, "Sign in" on the live site will
let players create an account with Google and have their score, rank, and
unlocked levels saved to it.

## 8. Set up your hidden admin login

There's a data-only admin view at `/admin` on your site (e.g.
`your-site.netlify.app/admin`) -- nothing links to it anywhere, you just
type the URL. It signs in with the same Google button as everyone else,
but only the Google account(s) you designate as admin can actually see the
player list; everyone else gets "not authorized."

You need to have done steps 1-6 above first, and signed in to the live (or
local) site with Google **at least once** with the account you want to use
as admin, before doing this -- that's how you'll get your UID.

1. In the Firebase console, go to **Build -> Authentication -> Users**.
   Find the row for the Google account you signed in with, and copy its
   **User UID** column (a long string like `aB3xQ...`).
2. Open this repo's `firestore.rules` and replace
   `"REPLACE_WITH_YOUR_ADMIN_UID"` with that UID (keep the quotes), e.g.:
   ```
   allow read: if request.auth != null
     && request.auth.uid in ["aB3xQZ9f8s7D6k5J4h3G2f1A0"];
   ```
   You can list more than one UID in that array, comma-separated, if more
   than one person should have admin access.
3. Paste the updated `firestore.rules` into the Firebase console's
   **Firestore Database -> Rules** tab again and **Publish** (same as step
   4, just with your real UID in it this time).
4. Add the same UID(s) to `frontend/.env.local` (and to Netlify's
   environment variables) as `VITE_ADMIN_UIDS` -- comma-separated if more
   than one, e.g. `VITE_ADMIN_UIDS=aB3xQZ9f8s7D6k5J4h3G2f1A0`.
5. Redeploy (Netlify) or restart `npm run dev` (local) so the new env var
   is picked up.
6. Visit `/admin` and sign in with that same Google account -- you should
   see a table of every player who has ever signed in: name/email, score,
   rank, and each shape's unlocked level.

Only the UID(s) listed in `firestore.rules` can actually read other
players' data -- `VITE_ADMIN_UIDS` just decides what the page *shows*; the
real lock is in the database rules.

## 9. Publish the daily-puzzle leaderboard rules

The Daily section (homepage's "Daily Puzzle" card) adds one more thing to
`firestore.rules`: a public `dailyScores/{date}/entries/{uid}` collection
that powers each day's leaderboard. It's already in the repo's
`firestore.rules` alongside the `users/{uid}` rule from step 4 -- you just
need to publish the updated file (same as step 4: paste the whole current
`firestore.rules` into the Firebase console's **Firestore Database ->
Rules** tab and **Publish**) if you haven't already since this was added.

Nothing else to configure -- it reuses the same Google sign-in from steps
3 and 5. Anyone can *view* a day's leaderboard (even signed out); signing
in is only required to *submit* a time to it.

A player's recorded *time* for a date is permanent the moment it's first
submitted -- the rules only ever allow creating that field, never
changing it, so nobody can quietly post a faster fake time later. Their
*name* on that same entry is the one thing that stays editable
afterward -- flipping the "play anonymously" toggle (see the leaderboard
panel itself) renames an already-submitted entry in place, and the rules
enforce that this kind of update can never touch `timeSeconds`, only
`displayName`. If you're republishing `firestore.rules` for an earlier
version of this project, make sure the current file's `allow update` line
for `dailyScores/{date}/entries/{uid}` made it into what you paste --
an older copy may still say `allow update: if false`, which would make
"play anonymously" silently fail to rename an already-played day.

## 10. Publish the completions rules (admin "Puzzles Played")

The admin page's new "Puzzles Played" section adds one more thing to
`firestore.rules`: a `completions/{id}` collection that logs one document
per puzzle completion (which shape, or "daily"), so the admin page can
count how many of each were played in a given day/month/year. It's
already in the repo's `firestore.rules` -- publish the updated file the
same way as before (paste the whole current `firestore.rules` into the
Firebase console's **Firestore Database -> Rules** tab and **Publish**)
if you haven't already since this was added.

The first time you open `/admin` and look at "Puzzles Played", Firestore
will most likely show an error saying the query needs an index -- this is
normal for a brand-new collection, not a bug. The error includes a direct
link that creates the exact index needed with one click:

1. Click the link in the error message (it opens the Firebase console
   with the index's fields already filled in).
2. Click **Create Index**.
3. Wait a minute or two for Firestore to finish building it (it shows as
   "Building" then "Enabled" in **Firestore Database -> Indexes**).
4. Reload `/admin` -- the counts should load normally from then on. This
   is a one-time setup step; you won't see the error again afterward.

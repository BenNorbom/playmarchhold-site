# playmarchhold.com

The MarchHold website: Vite + TypeScript, published to GitHub Pages by `.github/workflows/deploy.yml` on
every push to `main`. All page text is in `src/content.json`; the page is `src/pages/marchhold.ts`.

## Editing the site's text in the browser

It works like the admin on bennorbom.github.io: an **✎ Edit text** button on the page itself.

**Set up (once):** open **https://playmarchhold.com/admin/**. Choose a username and a password (at
least 12 characters), and paste a GitHub key: a fine-grained personal access token for
`BenNorbom/playmarchhold-site` only, with Repository permissions → Contents: Read and write (the
page links to GitHub's form with the name filled in). The key is saved in this repo only encrypted
under your username and password (`public/admin-lock.json`, AES-256-GCM, PBKDF2-SHA256 600,000
rounds); the password itself is never saved or sent anywhere.

**Edit:** sign in on `/admin/` with that username and password, open the MarchHold page, click
**✎ Edit text** in the Admin bar at the bottom, click any outlined text and type (Enter finishes a
field, Shift+Enter is a new line). Edits are kept in this browser until you click **Publish**, which
commits `src/content.json`; the site rebuilds in about a minute. **Discard changes** throws away
what you haven't published. Sign out on `/admin/`.

Visitors never load the editor: it is fetched only in a signed-in browser. `/admin/` is not indexed.
Download links (`installer`, `notes`) are set by each MarchHold release.

The closed beta's downloads come from the relay (`src/pages/beta.ts`). The Mac button and its
opening steps show by themselves when the newest release has a Mac version, and are gone when it has none.

Code: `admin/index.html`, `src/admin/adminPage.ts` (sign-in), `src/admin/auth.ts` (the lock and
GitHub), `src/admin/editor.ts` (the Admin bar and in-page editing), `src/siteContent.ts` (drafts).

## Local development

```powershell
npm install
npm run dev
```

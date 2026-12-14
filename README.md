# playmarchhold.com

The MarchHold website: Vite + TypeScript, published to GitHub Pages by `.github/workflows/deploy.yml` on
every push to `main`. All page text is in `src/content.json`; the page is `src/pages/marchhold.ts`.

## Editing the site's text in the browser

1. **Make a GitHub key (once):** <https://github.com/settings/personal-access-tokens/new>, a fine-grained
   token with *Only select repositories* → `BenNorbom/playmarchhold-site` and *Repository permissions →
   Contents: Read and write* (nothing else). Keep it in your password manager.
2. **Sign in:** open **https://playmarchhold.com/admin/**, paste the key, optionally tick *Remember on this
   computer*, and click **Load the site text**.
3. **Edit:** change any field. Fields marked *Set by each release* (version, size, download links) are
   overwritten by the next release.
4. **Publish:** click **Publish changes**. That commits `src/content.json` to `main`, and the site
   republishes in about two minutes (there's a link to watch the build).
5. **Sign out** removes the key from that browser.

Only someone holding a GitHub key with write access to this repository can publish: the key stays in your
browser and goes only to api.github.com, and nothing secret is in the repository or the site. The page
inserts all text escaped, so anything typed shows as plain text. If a key leaks, delete it at
<https://github.com/settings/personal-access-tokens>. More detail: [ADMIN.md](./ADMIN.md).

## Local development

```powershell
npm install
npm run dev
```

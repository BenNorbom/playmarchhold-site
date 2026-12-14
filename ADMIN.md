# Editing the site's text

All the words on playmarchhold.com live in `src/content.json`. To change them without code:

1. Open https://playmarchhold.com/admin/ (not linked from the site, and hidden from search).
2. The first time, make a fine-grained personal access token on GitHub: Settings → Developer
   settings → Personal access tokens → Fine-grained tokens → Generate new token. Repository
   access: only `BenNorbom/playmarchhold-site`. Repository permissions → Contents: Read and write.
   Paste it into the page. Tick "Remember on this computer" to skip this next time; the token is
   kept in that browser only and sent only to api.github.com.
3. Edit any text and press Publish. The page commits `src/content.json` to `main`, and the Pages
   workflow republishes the site in about two minutes.

Release fields (version, size, installer, notes) are marked: each MarchHold release sets them.

Code: `admin/index.html` and `src/admin/` (`github.ts` reads and commits the file, `fields.ts`
finds and edits its strings, `admin.ts` is the page).

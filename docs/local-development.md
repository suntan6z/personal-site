# Local Development

You only need this for template, CSS or portal work — writing and publishing happen in the portal.

## The site

```bash
brew install hugo     # extended edition; see the version note below
git submodule update --init --recursive
hugo server           # http://localhost:1313, live reload
```

The design lives in the `trotter` submodule (`themes/trotter`). A clone without `--recurse-submodules` has an empty theme directory and Hugo cannot build.

A production build is `hugo --minify`, but you rarely run it by hand — see [Deployment](deployment.md).

**On versions:** the site is built in production with the image pinned in [`statichost.yml`](../statichost.yml) (currently Hugo 0.165.0 extended). Homebrew will usually be a version or two ahead, and that is fine: `.github/workflows/hugo-build.yml` builds every push with the pinned image, so drift shows up as a failed check rather than a broken deploy. It must be the **extended** edition either way — the homepage hero is resized to WebP through Hugo Pipes.

There are no tests or linters for the site itself, apart from `node scripts/image-metadata.mjs [--fix]`, which checks that no image carries metadata (camera, dates, GPS). CI runs it, and so does the Hugo build for bundle images; `--fix` needs `jpegtran` (`brew install jpeg-turbo`).

## The admin portal

The portal is the sibling `admin-portal` checkout, next to this repo.

```bash
cd ../admin-portal
npm install
npm run dev        # http://localhost:5180
```

The dev server runs in **local mode**: it reads and writes this working tree directly, instead of committing to GitHub. Saving an article really does change `content/` — check `git diff` before committing. Its own state (drafts, sessions) goes to `admin-portal/.state/`.

Set `ALLOW_DEV_LOGIN=1` in `admin-portal/.env` to skip the passkey locally. It works only under `npm run dev` in local mode. Secrets, deployment and recovery: `admin-portal/DEPLOY.md`.

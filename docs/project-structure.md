# Project Structure

Two deployable things live in this repo, each with its own way of shipping (see [Deployment](deployment.md)). The portal is the sibling [admin-portal](https://github.com/suntan6z/admin-portal) repository.

```
the Hugo site        content/ static/ assets/ data/ i18n/ hugo.toml statichost.yml
the theme            themes/trotter/ (layouts, CSS, fonts, theme JS)
the form functions   functions/
```

Hugo ignores `functions/` — it is not content, so it never affects the build.

## The site

```
hugo.toml                  → site config: params, languages, menus, output formats
statichost.yml             → the exact Hugo image production builds with

content/
  about.md, contact.md, privacy-policy.md          → static pages (+ .fr/.it siblings)
  now/                                              → Now page bundle: index(.fr/.it).md + now.json + cover/logos
  blog/<slug>/index.md     → one page bundle per article, images co-located
  gallery/<city>/index.md  → headless bundle per city, photos co-located
  redirects/               → meta-refresh stubs pinned to exact old URLs (written by the
                             portal when an article is renamed; never rendered as pages)

data/
  gallery_cities.json      → the gallery filter tabs
  gallery_photos.json      → caption / alt text per photo

i18n/{en,fr,it}.toml       → every interface string, one key per line, in all three files

assets/                    → Hugo Pipes sources only (processed: resources.Get, .Resize)
  img/hero.webp, hero.jpeg → homepage hero, WebP + JPEG fallback

static/                    → copied verbatim to the site root
  img/                     → logo, favicon, personal pictures
  _headers                 → security headers, incl. the CSP
  404.html                 → also bounces prefix-less paths to /en/<path>

layouts/404.html           → this site's 404 copy; other layouts come from the theme

themes/trotter/         → the reusable theme (submodule)
  layouts/                 → templates, including search, gallery, Now
  static/css, fonts, js    → look and theme scripts; the portal derives its brand from these
  archetypes/blog.md
```

## The admin portal

The portal lives in [admin-portal](https://github.com/suntan6z/admin-portal). It commits to this repository. Local mode expects the two checkouts to sit next to each other. Deployment notes are in that repo's `DEPLOY.md`.

## The form functions (`functions/`)

Dependency-free Node handlers for the contact form and newsletter signup, deployed by `functions/deploy.sh` — see [Forms & Email](forms-and-email.md).

## Not in git

`public/` and `resources/` are build output. The repo holds source only.

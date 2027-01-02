# Portfolio V2

Personal portfolio for Jagman Sidhu.

## Content archive

All bio, education, experience, projects, skills, links, and photo paths live in:

[`content/portfolio-content.json`](content/portfolio-content.json)

Photos, screenshots, and documents remain under `public/assets/`.

## Pages

- `/` is the résumé: intro, featured work, experience, projects, volunteering, research, education and skills. Printing it gives a one-page résumé.
- `/work/<slug>` is the write-up behind each entry on the résumé.
- `/books` and `/music` are the library and listening pages.
- `/experience`, `/projects` and `/data` redirect to their section on `/`.

On the home page, `when` is the date label, `line` is the one-liner under the title, `slug` names its write-up, `summary` and `tech` are what the printed résumé shows (`tech` can be `{ "project name": [...] }` to give each project its own line), `current: true` highlights the date, and `hidden: true` on a project keeps it and its write-up page off the site. The research section isn't printed either.

## Write-ups

Each entry's story is a Markdown file in [`content/work/`](content/work), named after its `slug`. Write under the headings, or change them. A heading with nothing under it stays off the site, and so do `<!-- notes -->`, though anyone can read those in the repo if it's public. Write `{pending}` where a number isn't confirmed yet. It shows "Still measuring" with an info icon that explains why.

For bar charts, write a ```` ```bars ```` block: a title, then one `name | value` line per bar. Start a line with `*` to highlight it, end the title with "of 50" to make 50 a full bar, and leave a blank line before the next chart.

To compare ways of doing something, write a ```` ```steps ```` block: a title, then one `step | note` line per step (the note is optional). Start a line with `*` where people gave up, and everything after it fades. Start it with `✓` to show a tick instead of a number. Leave a blank line before the next one.

Images go in `public/assets/` and are added with `![what it shows](/assets/name.webp)`.

For `books`, `pages` sets the spine thickness, `height` is the edition's height in mm, `published` is the year written (negative for BC), and `face` is `serif`, `sans` or `narrow`.

Spines carry the outer edge of the cover round the hinge, with the title set over it. To use a real one, crop a photo to just the spine, save it under `public/assets/spines/` and set `spine` to its path. Otherwise `spineText` changes the title colour on the art, and `plainSpine: true` uses a flat `spineColor` where the cover's edge doesn't suit.

After changing `books`, run `npm run covers` (needs `brew install webp`). It saves each cover from its Open Library `cover` link to `public/assets/covers/` and writes the previews and spine art to `content/covers.json`, so the site never waits on Open Library.

After changing `music.tracks`, give each new track a `deezerId` and two `colors`, then run `npm run grooves` (macOS) to cut its waveform into `content/grooves.json`. Tracks without one aren't shown.

## Credits

Home page inspired by [Chris Rodriguez](https://www.chrisrodriguez.me/) and [Austin Valleskey](https://www.austinvalleskey.com/).

## Dev

```bash
npm install
npm run dev
npm test
```

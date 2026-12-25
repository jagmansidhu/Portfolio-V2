# Portfolio V2

Personal portfolio for Jagman Sidhu.

## Content archive

All bio, education, experience, projects, skills, links, and photo paths live in:

[`content/portfolio-content.json`](content/portfolio-content.json)

Photos, screenshots, and documents remain under `public/assets/`.

## Pages

- `/` is the résumé: intro, featured work, experience, projects, research, education and skills. Printing it gives a one-page résumé.
- `/books` and `/music` are the library and listening pages.
- `/experience`, `/projects` and `/data` redirect to their section on `/`.

On the home page, `when` is the date label, `summary` is the one-line description, and `current: true` highlights the date. The longer `desc` text is kept as an archive and isn't shown.

## Credits

Home page inspired by [Chris Rodriguez](https://www.chrisrodriguez.me/) and [Austin Valleskey](https://www.austinvalleskey.com/).

## Dev

```bash
npm install
npm run dev
```

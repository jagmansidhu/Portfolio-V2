# Design System

A résumé that reads in one pass. Plain type on a plain page; the work is the only decoration.

**Audience:** recruiters and engineers
**Page job:** say who Jagman is and show the strongest work before the first scroll

**Inspiration:** [Austin Valleskey](https://www.austinvalleskey.com/) for the narrow column and quiet intro, [Chris Rodriguez](https://www.chrisrodriguez.me/) for the dated rows, location and clock, and single accent.

## Home (`/`)

| Principle | Application |
|---|---|
| Lead with proof | Name, hackathon win, live products and contact links fit in the first desktop viewport. |
| One column | 40rem wide. Dates sit in an 8.5rem left column and stack above the entry on phones. |
| One line of story | Each entry is a title, a one or two sentence summary, and its stack. |
| Accent means now | Green marks current roles and the award. Nothing else uses it. |
| It prints | The print stylesheet turns the page into a one-page résumé in either theme. |

## Tokens

Defined in `src/index.css`. `data-theme` on `<html>` follows the system until the visitor uses the toggle.

| Token | Light | Dark |
|---|---|---|
| `--page` | `#f5f5f5` | `#191816` |
| `--raised` | `#ffffff` | `#262522` |
| `--text` | `#171717` | `#f8f7f4` |
| `--text-body` | `#333333` | `#c9c7c2` |
| `--text-soft` | `#6b6b6b` | `#97948d` |
| `--accent` | `#1c7a4c` | `#7fd4a4` |

**Type:** Geist, 400 to 600. Body is 15px; the name is 22px and the largest text on the page. Cormorant Garamond is used only on book spines and covers.

## Library (`/books`)

Shared page colours with wooden shelves of real spines.

- Dwell about 500ms before a full pull.
- Pull moves in Z; neighbours do not shift.
- Put-away is two-phase: rotate to spine-forward, then slide flat into the row.
- Respect `prefers-reduced-motion`.

## Don't

Add cards, pills, icons for every link, numbered sections or scroll effects. If something new goes on the home page, it should earn its place over something already there.

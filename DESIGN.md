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

**Type:** Geist, 400 to 600. Body is 15px; the name is 22px and the largest text on the page. Cormorant Garamond and Barlow Condensed are used only on book spines and covers.

## Library (`/books`)

Books stand face out on plain shelves. A list view gives the same books as text.

- Thickness is page count and height is the size of the edition, so a book in the hand feels its length. Spine colours come from the cover.
- The order changes and the books move to it. One set of books, never a swapped view.
- A book steps forward on hover, and leaves the shelf when picked. Neighbours stay still.
- In the hand it can be turned by dragging. Put back, it returns to its own gap.
- Boards are plain so the books carry the colour.

## Music (`/music`)

The record is the chart. Its groove is the song's waveform on a spiral at the real 33⅓ rpm.

- Ticks are as long as the moment is loud. Low sounds take the cover's first colour, bright ones the second.
- What has played is lit. The needle always sits on the moment you hear.
- The ring is the live spectrum, bass at the bottom.
- The page takes a wash of the cover's colour. This is the only page that leaves the shared background.

Both pages respect `prefers-reduced-motion`: books don't fly, the disc doesn't spin, and the groove still fills in.

## Don't

Add cards, pills, icons for every link, numbered sections or scroll effects to the home page. If something new goes on the home page, it should earn its place over something already there.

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
| One line of story | Each entry is a title and the one thing most worth knowing. The stack, the links and the rest of the story are a click away. A round arrow on each entry says so: the row lights up and the arrow fills as you reach for it. |
| Accent means now | The strongest tone, white on dark and black on light, marks current roles and the award. Everything else on that line is softer. No hues: the books, records and screenshots bring the colour. |
| It prints | The print stylesheet turns the page into a one-page résumé in either theme. |

## Tokens

Defined in `src/index.css`. `data-theme` on `<html>` follows the system until the visitor uses the toggle.

| Token | Light | Dark |
|---|---|---|
| `--page` | `#f5f5f5` | `#151515` |
| `--raised` | `#ffffff` | `#232323` |
| `--text` | `#171717` | `#f7f7f7` |
| `--text-body` | `#333333` | `#c6c6c6` |
| `--text-soft` | `#6b6b6b` | `#929292` |
| `--accent` | `#171717` | `#ffffff` |

**Type:** Geist, 400 to 600. Body is 15px; the name is 22px and the largest text on the page. Cormorant Garamond and Barlow Condensed are used only on book spines and covers.

## Write-ups (`/work/…`)

Each entry on the résumé opens its own page, in the same narrow column: what I did, how, the problems, what improved. Text is 16px here, since it's for reading rather than scanning. A heading with nothing written under it isn't shown.

## Library (`/books`)

The page opens as a list, with the book you point at standing beside it. The covers view stands the same books face out on plain, lit shelves. Both run now, next, then back through the years, and what's being read leads the first shelf, larger.

- Thickness is page count and height is the size of the edition, so a book in the hand feels its length. The spine carries the cover's edge round the hinge, or shows a photo of the real one.
- Shelves are filled evenly, with extra space and a named label where a group begins and a quiet one where it carries on.
- The page is simply there: no entrance, covers served by the site and fetched before the click.
- A book steps forward on hover, and leaves the shelf when picked. Neighbours stay still.
- In the hand it holds still. Put back, it returns to its own gap.
- The whole bookcase is one scene drawn on the graphics chip (`src/lib/bookStage.js`), because dozens of 3D page elements can't move smoothly. Real buttons lie over it for clicks, keyboard and screen readers. Without WebGL 2 the list stands in.
- Books have rounded spines, pages set in from the covers, and one light. Movement is springs, so anything can be sent elsewhere mid-way without a jolt.
- Eye level follows the window, so shelves show their tops below it and their undersides above. The mouse shifts it slightly.
- Light, shadow and depth come from the room. Boards stay plain so the books carry the colour.
- The address holds the view and the open book. Back puts the book away.

## Music (`/music`)

The record is the chart. Its groove is the song's waveform on a spiral at the real 33⅓ rpm.

- Ticks are as long as the moment is loud. Low sounds take the cover's first colour, bright ones the second.
- What has played is lit. The needle always sits on the moment you hear.
- The ring is the live spectrum, bass at the bottom.
- The page takes a wash of the cover's colour. This is the only page that leaves the shared background.

Both pages respect `prefers-reduced-motion`: books don't glide to the hand, the room stays still, the disc doesn't spin, and the groove still fills in.

## Directory

The résumé, library and write-ups list their headings at the left edge, as short lines that open into names when you reach for them, with the current one brighter. Under 84rem there's no room beside the page, so a button at the bottom names where you are and opens the same list. It appears once you've scrolled to the first heading. In a write-up, smaller headings are indented under the one they belong to.

## Don't

Add cards, pills, more icons, numbered sections or scroll effects to the home page. If something new goes on the home page, it should earn its place over something already there.

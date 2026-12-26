import content from '../../content/portfolio-content.json';
import covers from '../../content/covers.json';
import { bookKey, groupBooks } from './shelving';

/** Every book, with the cover saved by `npm run covers`. */
export const books = content.books.map((book) => ({ ...book, ...covers[bookKey(book)] }));

const inOrder = groupBooks(books, 'read').flatMap((g) => g.books);
const warm = []; // held so the browser keeps them ready

/** Fetches covers before they're on screen, front row first. */
export function warmCovers(count = inOrder.length) {
  for (let i = warm.length; i < count; i++) {
    const img = new Image();
    img.src = inOrder[i].cover;
    warm.push(img);
  }
}

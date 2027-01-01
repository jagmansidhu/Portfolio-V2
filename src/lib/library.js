import content from '../../content/portfolio-content.json';
import covers from '../../content/covers.json';
import { createBookStage } from './bookStage';
import { bookKey, groupBooks } from './shelving';

/** Every book, with the cover saved by `npm run covers`. */
export const books = content.books.map((book) => ({ ...book, ...covers[bookKey(book)] }));

export const groups = groupBooks(books);

/** One stage for the whole visit, so coming back to the library costs nothing. Front row first. */
export const stage = createBookStage(groups.flatMap((g) => g.books));

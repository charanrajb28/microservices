import { Pool } from 'pg';
import {
  ConflictError,
  NotFoundError,
  ValkeyClientWrapper,
  createDomainEvent,
  insertOutboxEvent,
  withTransaction,
} from '@college-library/common-utils';
import {
  BookCreatedPayload,
  BookUpdatedPayload,
  KAFKA_TOPICS,
} from '@college-library/event-schemas';
import { CopyStatus } from '@college-library/shared-types';
import { BookDto, BookRepository } from '../repositories/bookRepository';

export class BookService {
  constructor(
    private readonly pool: Pool,
    private readonly repo: BookRepository,
    private readonly valkey: ValkeyClientWrapper
  ) {}

  async createBook(
    input: {
      title: string;
      isbn: string;
      publisher?: string;
      publishedYear?: number;
      edition?: string;
      description?: string;
      categoryName: string;
      authorNames: string[];
      initialCopies?: number;
      location?: string;
    },
    correlationId?: string
  ): Promise<BookDto> {
    const existing = await this.repo.findBookByIsbn(input.isbn);
    if (existing) {
      throw new ConflictError(`Book with ISBN ${input.isbn} already exists`);
    }

    const bookId = await withTransaction(this.pool, async (client) => {
      const categoryId = await this.repo.upsertCategory(client, input.categoryName);
      const authorIds: string[] = [];
      for (const name of input.authorNames) {
        authorIds.push(await this.repo.upsertAuthor(client, name));
      }

      const id = await this.repo.createBook(client, {
        title: input.title,
        isbn: input.isbn,
        publisher: input.publisher,
        publishedYear: input.publishedYear,
        edition: input.edition,
        description: input.description,
        categoryId,
        authorIds,
      });

      const copiesCount = Math.max(0, input.initialCopies ?? 1);
      for (let i = 0; i < copiesCount; i++) {
        await this.repo.createCopy(client, {
          bookId: id,
          location: input.location,
        });
      }

      const event = createDomainEvent<BookCreatedPayload>(
        'BOOK_CREATED',
        'book-service',
        {
          bookId: id,
          title: input.title,
          isbn: input.isbn,
          authorNames: input.authorNames,
          categoryName: input.categoryName,
        },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.BOOK_CREATED, event, id);

      return id;
    });

    await this.valkey.delByPrefix('books:stats');
    const created = await this.repo.findBookById(bookId);
    if (!created) throw new NotFoundError('Book not found after creation');
    return created;
  }

  async getBookById(bookId: string): Promise<BookDto> {
    const cacheKey = `book:${bookId}`;
    const cached = await this.valkey.getJson<BookDto>(cacheKey);
    if (cached) return cached;

    const book = await this.repo.findBookById(bookId);
    if (!book) throw new NotFoundError('Book not found');

    await this.valkey.setJson(cacheKey, book, 300);
    return book;
  }

  async updateBook(
    bookId: string,
    updates: {
      title?: string;
      publisher?: string;
      publishedYear?: number;
      edition?: string;
      description?: string;
      categoryName?: string;
      isArchived?: boolean;
    },
    correlationId?: string
  ): Promise<BookDto> {
    const existing = await this.repo.findBookById(bookId);
    if (!existing) throw new NotFoundError('Book not found');

    await withTransaction(this.pool, async (client) => {
      let categoryId: string | undefined;
      if (updates.categoryName) {
        categoryId = await this.repo.upsertCategory(client, updates.categoryName);
      }

      await this.repo.updateBook(client, bookId, {
        title: updates.title,
        publisher: updates.publisher,
        publishedYear: updates.publishedYear,
        edition: updates.edition,
        description: updates.description,
        categoryId,
        isArchived: updates.isArchived,
      });

      const event = createDomainEvent<BookUpdatedPayload>(
        'BOOK_UPDATED',
        'book-service',
        { bookId, title: updates.title ?? existing.title },
        correlationId
      );
      await insertOutboxEvent(client, KAFKA_TOPICS.BOOK_UPDATED, event, bookId);
    });

    await this.valkey.del(`book:${bookId}`);
    await this.valkey.delByPrefix('books:stats');

    const updated = await this.repo.findBookById(bookId);
    if (!updated) throw new NotFoundError('Book not found');
    return updated;
  }

  async addCopies(bookId: string, count: number, location?: string) {
    const existing = await this.repo.findBookById(bookId);
    if (!existing) throw new NotFoundError('Book not found');

    const copies = await withTransaction(this.pool, async (client) => {
      const created = [];
      for (let i = 0; i < count; i++) {
        created.push(await this.repo.createCopy(client, { bookId, location }));
      }
      return created;
    });

    await this.valkey.del(`book:${bookId}`);
    await this.valkey.delByPrefix('books:stats');
    return copies;
  }

  async updateCopyStatus(
    copyId: string,
    status: CopyStatus,
    location?: string,
    correlationId?: string
  ) {
    const existing = await this.repo.findCopyById(copyId);
    if (!existing) throw new NotFoundError('Physical copy not found');

    const updated = await this.repo.updateCopyStatus(copyId, status, location);
    await this.valkey.del(`book:${existing.bookId}`);
    await this.valkey.delByPrefix('books:stats');

    const book = await this.repo.findBookById(existing.bookId);
    if (book) {
      await withTransaction(this.pool, async (client) => {
        const event = createDomainEvent<BookUpdatedPayload>(
          'BOOK_UPDATED',
          'book-service',
          {
            bookId: book.id,
            title: book.title,
            availableCopies: book.availableCopies,
            totalCopies: book.totalCopies,
          },
          correlationId
        );
        await insertOutboxEvent(client, KAFKA_TOPICS.BOOK_UPDATED, event, book.id);
      });
    }

    return updated;
  }

  async getStats() {
    const cacheKey = 'books:stats';
    const cached = await this.valkey.getJson(cacheKey);
    if (cached) return cached;

    const stats = await this.repo.getStats();
    await this.valkey.setJson(cacheKey, stats, 60);
    return stats;
  }
}

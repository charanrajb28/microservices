import { Pool, PoolClient } from 'pg';
import { CopyStatus } from '@college-library/shared-types';

export interface BookDto {
  id: string;
  title: string;
  isbn: string;
  publisher: string | null;
  publishedYear: number | null;
  edition: string | null;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  authors: Array<{ id: string; name: string }>;
  totalCopies: number;
  availableCopies: number;
  isArchived: boolean;
  createdAt: Date;
}

export interface PhysicalCopyDto {
  id: string;
  bookId: string;
  bookTitle?: string;
  accessionNumber: string;
  status: CopyStatus;
  location: string;
  conditionNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class BookRepository {
  constructor(private readonly pool: Pool) {}

  async listBooks(params: {
    q?: string;
    categoryId?: string;
    author?: string;
    availableOnly?: boolean;
    includeArchived?: boolean;
    page: number;
    limit: number;
  }): Promise<{ books: BookDto[]; total: number }> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (!params.includeArchived) {
      conditions.push(`b.is_archived = FALSE`);
    }
    if (params.q) {
      values.push(`%${params.q}%`);
      const idx = values.length;
      conditions.push(
        `(b.title ILIKE $${idx} OR b.isbn ILIKE $${idx} OR EXISTS (
          SELECT 1 FROM book_authors ba2 JOIN authors a2 ON a2.id = ba2.author_id
          WHERE ba2.book_id = b.id AND a2.name ILIKE $${idx}
        ))`
      );
    }
    if (params.categoryId) {
      values.push(params.categoryId);
      conditions.push(`b.category_id = $${values.length}`);
    }
    if (params.author) {
      values.push(`%${params.author}%`);
      conditions.push(
        `EXISTS (SELECT 1 FROM book_authors ba3 JOIN authors a3 ON a3.id = ba3.author_id WHERE ba3.book_id = b.id AND a3.name ILIKE $${values.length})`
      );
    }
    if (params.availableOnly) {
      conditions.push(
        `EXISTS (SELECT 1 FROM physical_copies pc2 WHERE pc2.book_id = b.id AND pc2.status = 'AVAILABLE')`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (params.page - 1) * params.limit;

    const countRes = await this.pool.query<{ count: string }>(
      `SELECT COUNT(DISTINCT b.id) AS count FROM books b ${whereClause}`,
      values
    );

    values.push(params.limit, offset);
    const { rows } = await this.pool.query(
      `SELECT b.*, c.name AS category_name,
              COALESCE(
                json_agg(DISTINCT jsonb_build_object('id', a.id, 'name', a.name))
                FILTER (WHERE a.id IS NOT NULL),
                '[]'
              ) AS authors,
              COUNT(DISTINCT pc.id) AS total_copies,
              COUNT(DISTINCT pc.id) FILTER (WHERE pc.status = 'AVAILABLE') AS available_copies
       FROM books b
       LEFT JOIN categories c ON c.id = b.category_id
       LEFT JOIN book_authors ba ON ba.book_id = b.id
       LEFT JOIN authors a ON a.id = ba.author_id
       LEFT JOIN physical_copies pc ON pc.book_id = b.id
       ${whereClause}
       GROUP BY b.id, c.name
       ORDER BY b.created_at DESC
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values
    );

    return {
      books: rows.map((r) => this.mapBookRow(r)),
      total: Number(countRes.rows[0]?.count || 0),
    };
  }

  async findBookById(id: string): Promise<BookDto | null> {
    const { rows } = await this.pool.query(
      `SELECT b.*, c.name AS category_name,
              COALESCE(
                json_agg(DISTINCT jsonb_build_object('id', a.id, 'name', a.name))
                FILTER (WHERE a.id IS NOT NULL),
                '[]'
              ) AS authors,
              COUNT(DISTINCT pc.id) AS total_copies,
              COUNT(DISTINCT pc.id) FILTER (WHERE pc.status = 'AVAILABLE') AS available_copies
       FROM books b
       LEFT JOIN categories c ON c.id = b.category_id
       LEFT JOIN book_authors ba ON ba.book_id = b.id
       LEFT JOIN authors a ON a.id = ba.author_id
       LEFT JOIN physical_copies pc ON pc.book_id = b.id
       WHERE b.id = $1
       GROUP BY b.id, c.name`,
      [id]
    );
    return rows[0] ? this.mapBookRow(rows[0]) : null;
  }

  async findBookByIsbn(isbn: string): Promise<BookDto | null> {
    const { rows } = await this.pool.query(`SELECT id FROM books WHERE isbn = $1`, [isbn]);
    if (!rows[0]) return null;
    return this.findBookById(rows[0].id);
  }

  async upsertCategory(client: PoolClient, name: string): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO categories (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name.trim()]
    );
    return rows[0].id;
  }

  async upsertAuthor(client: PoolClient, name: string): Promise<string> {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO authors (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name.trim()]
    );
    return rows[0].id;
  }

  async createBook(
    client: PoolClient,
    input: {
      title: string;
      isbn: string;
      publisher?: string;
      publishedYear?: number;
      edition?: string;
      description?: string;
      categoryId: string | null;
      authorIds: string[];
    }
  ): Promise<string> {
    const res = await client.query<{ id: string }>(
      `INSERT INTO books (title, isbn, publisher, published_year, edition, description, category_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        input.title,
        input.isbn,
        input.publisher || null,
        input.publishedYear || null,
        input.edition || null,
        input.description || null,
        input.categoryId,
      ]
    );
    const bookId = res.rows[0].id;

    for (const authorId of input.authorIds) {
      await client.query(
        `INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [bookId, authorId]
      );
    }
    return bookId;
  }

  async updateBook(
    client: PoolClient,
    bookId: string,
    updates: {
      title?: string;
      publisher?: string;
      publishedYear?: number;
      edition?: string;
      description?: string;
      categoryId?: string | null;
      isArchived?: boolean;
    }
  ): Promise<void> {
    await client.query(
      `UPDATE books
       SET title = COALESCE($2, title),
           publisher = COALESCE($3, publisher),
           published_year = COALESCE($4, published_year),
           edition = COALESCE($5, edition),
           description = COALESCE($6, description),
           category_id = COALESCE($7, category_id),
           is_archived = COALESCE($8, is_archived),
           updated_at = NOW()
       WHERE id = $1`,
      [
        bookId,
        updates.title ?? null,
        updates.publisher ?? null,
        updates.publishedYear ?? null,
        updates.edition ?? null,
        updates.description ?? null,
        updates.categoryId ?? null,
        updates.isArchived ?? null,
      ]
    );
  }

  async createCopy(
    client: PoolClient,
    input: { bookId: string; location?: string; conditionNotes?: string }
  ): Promise<PhysicalCopyDto> {
    const seqRes = await client.query<{ seq: string }>(`SELECT nextval('accession_seq') AS seq`);
    const year = new Date().getFullYear();
    const accessionNumber = `ACC-${year}-${String(seqRes.rows[0].seq).padStart(6, '0')}`;

    const { rows } = await client.query(
      `INSERT INTO physical_copies (book_id, accession_number, status, location, condition_notes)
       VALUES ($1, $2, 'AVAILABLE', $3, $4)
       RETURNING *`,
      [input.bookId, accessionNumber, input.location || 'Main Stacks', input.conditionNotes || null]
    );
    return this.mapCopyRow(rows[0]);
  }

  async getCopiesByBookId(bookId: string): Promise<PhysicalCopyDto[]> {
    const { rows } = await this.pool.query(
      `SELECT pc.*, b.title AS book_title
       FROM physical_copies pc
       JOIN books b ON b.id = pc.book_id
       WHERE pc.book_id = $1
       ORDER BY pc.created_at ASC`,
      [bookId]
    );
    return rows.map((r) => this.mapCopyRow(r));
  }

  async findCopyById(copyId: string): Promise<PhysicalCopyDto | null> {
    const { rows } = await this.pool.query(
      `SELECT pc.*, b.title AS book_title
       FROM physical_copies pc
       JOIN books b ON b.id = pc.book_id
       WHERE pc.id = $1`,
      [copyId]
    );
    return rows[0] ? this.mapCopyRow(rows[0]) : null;
  }

  async findCopyByAccession(accessionNumber: string): Promise<PhysicalCopyDto | null> {
    const { rows } = await this.pool.query(
      `SELECT pc.*, b.title AS book_title
       FROM physical_copies pc
       JOIN books b ON b.id = pc.book_id
       WHERE UPPER(pc.accession_number) = UPPER($1)`,
      [accessionNumber]
    );
    return rows[0] ? this.mapCopyRow(rows[0]) : null;
  }

  async updateCopyStatus(
    copyId: string,
    status: CopyStatus,
    location?: string
  ): Promise<PhysicalCopyDto | null> {
    const { rows } = await this.pool.query(
      `UPDATE physical_copies
       SET status = $2,
           location = COALESCE($3, location),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [copyId, status, location ?? null]
    );
    return rows[0] ? this.mapCopyRow(rows[0]) : null;
  }

  async listCategories() {
    const { rows } = await this.pool.query(`SELECT * FROM categories ORDER BY name ASC`);
    return rows;
  }

  async listAuthors() {
    const { rows } = await this.pool.query(`SELECT * FROM authors ORDER BY name ASC`);
    return rows;
  }

  async getStats() {
    const { rows } = await this.pool.query(`
      SELECT
        (SELECT COUNT(*) FROM books WHERE is_archived = FALSE) AS total_books,
        (SELECT COUNT(*) FROM physical_copies) AS total_copies,
        (SELECT COUNT(*) FROM physical_copies WHERE status = 'AVAILABLE') AS available_copies,
        (SELECT COUNT(*) FROM physical_copies WHERE status = 'BORROWED') AS borrowed_copies,
        (SELECT COUNT(*) FROM physical_copies WHERE status = 'RESERVED') AS reserved_copies,
        (SELECT COUNT(*) FROM physical_copies WHERE status IN ('LOST', 'DAMAGED')) AS unavailable_copies
    `);
    const r = rows[0];
    return {
      totalBooks: Number(r.total_books),
      totalCopies: Number(r.total_copies),
      availableCopies: Number(r.available_copies),
      borrowedCopies: Number(r.borrowed_copies),
      reservedCopies: Number(r.reserved_copies),
      unavailableCopies: Number(r.unavailable_copies),
    };
  }

  private mapBookRow(row: Record<string, unknown>): BookDto {
    return {
      id: row.id as string,
      title: row.title as string,
      isbn: row.isbn as string,
      publisher: (row.publisher as string) || null,
      publishedYear: (row.published_year as number) || null,
      edition: (row.edition as string) || null,
      description: (row.description as string) || null,
      categoryId: (row.category_id as string) || null,
      categoryName: (row.category_name as string) || null,
      authors: (row.authors as Array<{ id: string; name: string }>) || [],
      totalCopies: Number(row.total_copies || 0),
      availableCopies: Number(row.available_copies || 0),
      isArchived: Boolean(row.is_archived),
      createdAt: row.created_at as Date,
    };
  }

  private mapCopyRow(row: Record<string, unknown>): PhysicalCopyDto {
    return {
      id: row.id as string,
      bookId: row.book_id as string,
      bookTitle: (row.book_title as string) || undefined,
      accessionNumber: row.accession_number as string,
      status: row.status as CopyStatus,
      location: row.location as string,
      conditionNotes: (row.condition_notes as string) || null,
      createdAt: row.created_at as Date,
      updatedAt: row.updated_at as Date,
    };
  }
}

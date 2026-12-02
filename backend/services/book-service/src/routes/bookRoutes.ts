import { Router } from 'express';
import { z } from 'zod';
import {
  asyncHandler,
  NotFoundError,
  requireRoles,
  validateBody,
} from '@college-library/common-utils';
import { CopyStatus, UserRole } from '@college-library/shared-types';
import { BookRepository } from '../repositories/bookRepository';
import { BookService } from '../services/bookService';

const createBookSchema = z.object({
  title: z.string().min(1).max(500),
  isbn: z.string().min(5).max(32),
  publisher: z.string().max(255).optional(),
  publishedYear: z.number().int().min(1400).max(2100).optional(),
  edition: z.string().max(64).optional(),
  description: z.string().max(4000).optional(),
  categoryName: z.string().min(1).max(128),
  authorNames: z.array(z.string().min(1)).min(1),
  initialCopies: z.number().int().min(0).max(100).optional(),
  location: z.string().max(128).optional(),
});

const updateBookSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  publisher: z.string().max(255).optional(),
  publishedYear: z.number().int().min(1400).max(2100).optional(),
  edition: z.string().max(64).optional(),
  description: z.string().max(4000).optional(),
  categoryName: z.string().min(1).max(128).optional(),
  isArchived: z.boolean().optional(),
});

const addCopiesSchema = z.object({
  count: z.number().int().min(1).max(50).default(1),
  location: z.string().max(128).optional(),
});

const updateCopyStatusSchema = z.object({
  status: z.enum([
    CopyStatus.AVAILABLE,
    CopyStatus.BORROWED,
    CopyStatus.RESERVED,
    CopyStatus.LOST,
    CopyStatus.DAMAGED,
  ]),
  location: z.string().max(128).optional(),
});

export function createBookRouter(bookService: BookService, repo: BookRepository): Router {
  const router = Router();

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const stats = await bookService.getStats();
      res.json({ success: true, data: stats });
    })
  );

  router.get(
    '/categories',
    asyncHandler(async (_req, res) => {
      const categories = await repo.listCategories();
      res.json({ success: true, data: categories });
    })
  );

  router.get(
    '/authors',
    asyncHandler(async (_req, res) => {
      const authors = await repo.listAuthors();
      res.json({ success: true, data: authors });
    })
  );

  router.get(
    '/copies/accession/:accessionNumber',
    asyncHandler(async (req, res) => {
      const copy = await repo.findCopyByAccession(String(req.params.accessionNumber));
      if (!copy) throw new NotFoundError('Physical copy not found');
      res.json({ success: true, data: copy });
    })
  );

  router.get(
    '/copies/:copyId',
    asyncHandler(async (req, res) => {
      const copy = await repo.findCopyById(String(req.params.copyId));
      if (!copy) throw new NotFoundError('Physical copy not found');
      res.json({ success: true, data: copy });
    })
  );

  router.patch(
    '/copies/:copyId/status',
    validateBody(updateCopyStatusSchema),
    asyncHandler(async (req, res) => {
      const copy = await bookService.updateCopyStatus(
        String(req.params.copyId),
        req.body.status,
        req.body.location,
        req.correlationId
      );
      res.json({ success: true, data: copy });
    })
  );

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const result = await repo.listBooks({
        q: req.query.q as string | undefined,
        categoryId: req.query.categoryId as string | undefined,
        author: req.query.author as string | undefined,
        availableOnly: req.query.availableOnly === 'true',
        includeArchived: req.query.includeArchived === 'true',
        page,
        limit,
      });
      res.json({
        success: true,
        data: result.books,
        meta: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    })
  );

  router.post(
    '/',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(createBookSchema),
    asyncHandler(async (req, res) => {
      const book = await bookService.createBook(req.body, req.correlationId);
      res.status(201).json({ success: true, data: book });
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const book = await bookService.getBookById(String(req.params.id));
      res.json({ success: true, data: book });
    })
  );

  router.patch(
    '/:id',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(updateBookSchema),
    asyncHandler(async (req, res) => {
      const book = await bookService.updateBook(String(req.params.id), req.body, req.correlationId);
      res.json({ success: true, data: book });
    })
  );

  router.delete(
    '/:id',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    asyncHandler(async (req, res) => {
      const book = await bookService.updateBook(
        String(req.params.id),
        { isArchived: true },
        req.correlationId
      );
      res.json({ success: true, data: book });
    })
  );

  router.get(
    '/:id/copies',
    asyncHandler(async (req, res) => {
      const copies = await repo.getCopiesByBookId(String(req.params.id));
      res.json({ success: true, data: copies });
    })
  );

  router.post(
    '/:id/copies',
    requireRoles(UserRole.LIBRARIAN, UserRole.ADMIN),
    validateBody(addCopiesSchema),
    asyncHandler(async (req, res) => {
      const copies = await bookService.addCopies(
        String(req.params.id),
        req.body.count,
        req.body.location
      );
      res.status(201).json({ success: true, data: copies });
    })
  );

  return router;
}

# API Documentation

All endpoints are exposed through the **API Gateway** (`NEXT_PUBLIC_API_URL`, default `http://localhost:4000`).

## Authentication (`/api/auth/*`)
- `POST /api/auth/register` — Register Student or Faculty with USN/Employee ID.
- `POST /api/auth/login` — Authenticate and receive JWT access + refresh tokens.
- `POST /api/auth/refresh` — Rotate refresh token and issue new access token.
- `POST /api/auth/logout` — Revoke refresh token.

## Users (`/api/users/*`)
- `GET /api/users/me` — Get current user profile.
- `PATCH /api/users/me` — Update current user profile.
- `GET /api/users` — Search/list users (`LIBRARIAN`, `ADMIN`).
- `POST /api/users/staff` — Create Librarian or Admin account (`ADMIN`).
- `PATCH /api/users/:id/status` — Activate/deactivate/suspend user (`LIBRARIAN`, `ADMIN`).
- `GET /api/users/stats` — User counts by role.

## Books (`/api/books/*`)
- `GET /api/books` — Search books (`q`, `categoryId`, `author`, `availableOnly`, `page`, `limit`).
- `GET /api/books/:id` — Get book details with availability.
- `POST /api/books` — Create book + initial physical copies (`LIBRARIAN`, `ADMIN`).
- `PATCH /api/books/:id` — Update book metadata (`LIBRARIAN`, `ADMIN`).
- `DELETE /api/books/:id` — Archive book (`LIBRARIAN`, `ADMIN`).
- `GET /api/books/:id/copies` — List physical copies for a book.
- `POST /api/books/:id/copies` — Add physical copies (`LIBRARIAN`, `ADMIN`).
- `GET /api/books/stats` — Catalog and copy availability statistics.

## Borrowing (`/api/borrowing/*`)
- `POST /api/borrowing/issue` — Issue copy by `usn`/`userId` and `accessionNumber` (`LIBRARIAN`, `ADMIN`).
- `POST /api/borrowing/return` — Return copy by `accessionNumber` (`LIBRARIAN`, `ADMIN`).
- `POST /api/borrowing/:id/renew` — Renew active borrowing.
- `GET /api/borrowing/my` — Current user's borrowings.
- `GET /api/borrowing` — All borrowings (`LIBRARIAN`, `ADMIN`).
- `GET /api/borrowing/stats` — Circulation, department, and top-books analytics (`LIBRARIAN`, `ADMIN`).
- `GET /api/borrowing/policies` & `PATCH /api/borrowing/policies/:role` (`ADMIN`).

## Reservations (`/api/reservations/*`)
- `POST /api/reservations` — Reserve a book (`bookId`).
- `GET /api/reservations/my` — Current user's reservations.
- `GET /api/reservations` — All reservations (`LIBRARIAN`, `ADMIN`).
- `POST /api/reservations/:id/cancel` — Cancel reservation.
- `POST /api/reservations/:id/fulfill` — Mark `READY` reservation as fulfilled (`LIBRARIAN`, `ADMIN`).

## Fines (`/api/fines/*`)
- `GET /api/fines/my` & `GET /api/fines/my/summary` — User fines and pending totals.
- `POST /api/fines/:id/pay` — Record fine payment.
- `POST /api/fines/:id/waive` — Waive fine with reason (`LIBRARIAN`, `ADMIN`).
- `GET /api/fines/reports` — Fine collection reports (`LIBRARIAN`, `ADMIN`).
- `GET /api/fines/policies` & `PATCH /api/fines/policies` (`ADMIN`).

## Notifications (`/api/notifications/*`)
- `GET /api/notifications/my` — User's in-app notifications.
- `PATCH /api/notifications/:id/read` — Mark notification as read.
- `POST /api/notifications/announcements` — Send announcement (`LIBRARIAN`, `ADMIN`).

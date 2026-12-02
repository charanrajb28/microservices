# College Library Management Platform

Microservices-based College Library Management Platform organized into two sibling directories:

- `backend/` — API Gateway (`4000`) and 5 isolated microservices (`user-service` `4001`, `book-service` `4002`, `borrowing-service` `4003`, `reservation-service` `4004`, `fine-service` `4005`), shared packages, Docker setup, and database/Kafka infrastructure.
- `frontend/` — Next.js web application.

## Quick Start

### Backend (Docker)
```bash
cd backend
cp .env.example .env
docker compose up --build
```

### Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

## Deployment
- **Backend (Render):** Connect this repository with **Root Directory** set to `backend` and **Runtime** set to `Docker`.
- **Frontend (Vercel):** Connect this repository with **Root Directory** set to `frontend` and set `NEXT_PUBLIC_API_URL` to your Render backend URL.

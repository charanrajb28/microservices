# Render Deployment (`RENDER_DEPLOYMENT.md`)

All backend services are deployed on **Render** using the root `render.yaml` Blueprint:

| Render Service | Type | Dockerfile | Public |
|---|---|---|---|
| `api-gateway` | Web Service (`web`) | `services/api-gateway/Dockerfile` | Yes |
| `user-service` | Private Service (`pserv`) | `services/user-service/Dockerfile` | No |
| `book-service` | Private Service (`pserv`) | `services/book-service/Dockerfile` | No |
| `borrowing-service` | Private Service (`pserv`) | `services/borrowing-service/Dockerfile` | No |
| `reservation-service` | Private Service (`pserv`) | `services/reservation-service/Dockerfile` | No |
| `fine-service` | Private Service (`pserv`) | `services/fine-service/Dockerfile` | No |
| `notification-service` | Private Service (`pserv`) | `services/notification-service/Dockerfile` | No |
| `notification-worker` | Background Worker (`worker`) | `services/notification-service/Dockerfile` | No |

## Deployment Steps

1. Push the repository to GitHub.
2. In Render Dashboard, select **New + -> Blueprint** and connect your GitHub repository.
3. Render reads `render.yaml` and creates the `clms-shared-secrets` environment group and all 8 services in the `singapore` region.
4. Populate the `sync: false` secrets in `clms-shared-secrets` and each service (Aiven `*_DATABASE_URL`, `KAFKA_BROKERS`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, `KAFKA_CA_CERT`, `VALKEY_URL`, `CORS_ORIGIN`).
5. Deploy the Next.js `frontend/` directory to **Vercel** with `NEXT_PUBLIC_API_URL` set to the public `api-gateway` URL.

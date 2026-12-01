# Render Deployment (`RENDER_DEPLOYMENT.md`)

All backend services are deployed on **Render** using the root `render.yaml` Blueprint on the **Free (`plan: free`) Web Service** tier, connected to **Aiven** managed PostgreSQL, Apache Kafka, and Valkey:

| Render Service | Type | Plan | Dockerfile | Access Control |
|---|---|---|---|---|
| `api-gateway` | Web Service (`web`) | `free` | `services/api-gateway/Dockerfile` | Public (JWT + Rate Limit) |
| `user-service` | Web Service (`web`) | `free` | `services/user-service/Dockerfile` | Protected by `INTERNAL_SERVICE_SECRET` |
| `book-service` | Web Service (`web`) | `free` | `services/book-service/Dockerfile` | Protected by `INTERNAL_SERVICE_SECRET` |
| `borrowing-service` | Web Service (`web`) | `free` | `services/borrowing-service/Dockerfile` | Protected by `INTERNAL_SERVICE_SECRET` |
| `reservation-service` | Web Service (`web`) | `free` | `services/reservation-service/Dockerfile` | Protected by `INTERNAL_SERVICE_SECRET` |
| `fine-service` | Web Service (`web`) | `free` | `services/fine-service/Dockerfile` | Protected by `INTERNAL_SERVICE_SECRET` |

> **Security Note:** Because Render's free tier only supports `type: web`, all 5 internal microservices enforce `requireInternalSecret` (`x-internal-service-secret` header) on every route except `/health` and `/ready`. Only `api-gateway` and `ServiceHttpClient` know `INTERNAL_SERVICE_SECRET`.
>
> **Free-Tier Sleep Note:** Render free web services spin down after 15 minutes of inactivity and take ~30–50 seconds to wake on the first request.

## Deployment Steps

1. Push the repository to GitHub.
2. In Render Dashboard, select **New + -> Blueprint** and connect your GitHub repository.
3. Render reads `render.yaml` and creates the `clms-shared-secrets` environment group and all 6 free web services in the `singapore` region, automatically wiring `*_SERVICE_URL` via `fromService`.
4. Populate the `sync: false` secrets in `clms-shared-secrets` and each service (Aiven `*_DATABASE_URL`, `KAFKA_BROKERS`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, `KAFKA_CA_CERT`, `VALKEY_URL`, `CORS_ORIGIN`).
5. Deploy the Next.js `frontend/` directory to **Vercel** (free Hobby tier) with `NEXT_PUBLIC_API_URL` set to the public `api-gateway` URL.

# Ameena Fabrics — Backend API

A NestJS + Prisma + PostgreSQL REST API for Ameena Fabrics, a women's clothing
e-commerce store (dresses, abayas, kurtis, stitched/unstitched suits).

## Tech stack

- NestJS (TypeScript)
- Prisma ORM + PostgreSQL
- JWT auth (access + refresh tokens), bcrypt password hashing
- class-validator / class-transformer DTOs with a global `ValidationPipe`
- Global exception filter (`{ statusCode, message, error, timestamp, path }`)
- Global response interceptor (`{ data, meta? }`)

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Start local Postgres via Docker
docker compose up -d

# 3. Copy env file and adjust if needed
cp .env.example .env

# 4. Run migrations
npx prisma migrate dev --name init

# 5. Seed sample data (categories, products, users, coupons, reviews)
npx prisma db seed

# 6. Start the dev server (http://localhost:4000)
npm run start:dev
```

> **Note:** `docker-compose.yml` maps the Postgres container to **host port
> 5433** (the container itself still runs Postgres on its default 5432)
> because this dev machine already had a native/local PostgreSQL instance
> bound to port 5432, which caused connection/authentication mismatches when
> Prisma connected to `localhost:5432`. `.env.example` is set up to match
> (`localhost:5433`). If your machine's port 5432 is free, you can change
> both the compose port mapping and `DATABASE_URL` back to 5432.

## Seeded accounts

| Role     | Email                          | Password      |
|----------|---------------------------------|---------------|
| Admin    | admin@ameenafabrics.com         | Admin@123     |
| Customer | ayesha.khan@example.com         | Customer@123  |
| Customer | sana.malik@example.com          | Customer@123  |

Seed data also includes 6 categories (2 with sub-categories), ~20 products
with variants/images, 3 coupons (`WELCOME10`, `FLAT500`, `EID25`), and a
handful of product reviews.

## Environment variables

See `.env.example`:

- `DATABASE_URL` — Postgres connection string
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` — JWT signing secrets
- `JWT_ACCESS_EXPIRES` (default `15m`) / `JWT_REFRESH_EXPIRES` (default `7d`)
- `PORT` (default `4000`)
- `CORS_ORIGIN` (default `http://localhost:3000`)

## API summary

All responses are wrapped as `{ data, meta? }`; errors as
`{ statusCode, message, error, timestamp, path }`.

### Auth (`/auth`)
- `POST /auth/register` `{name, email, password}`
- `POST /auth/login` `{email, password}`
- `POST /auth/refresh` `{refreshToken}`
- `POST /auth/logout` `{refreshToken}` → 204
- `POST /auth/forgot-password` `{email}` (stub — logs a reset token to the console)
- `POST /auth/reset-password` `{token, password}`
- `GET /auth/me` (bearer)

### Users (`/users`, bearer required)
- `GET /users/me`, `PATCH /users/me`
- `GET /users/me/addresses`, `POST /users/me/addresses`
- `PATCH /users/me/addresses/:id`, `DELETE /users/me/addresses/:id`

### Categories (`/categories`)
- `GET /categories` — full tree with nested children
- `GET /categories/:slug`
- `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` (admin only)

### Products (`/products`)
- `GET /products?query=&category=&size=&color=&fabric=&occasion=&minPrice=&maxPrice=&sort=&page=&limit=`
- `GET /products/:slug` — includes variants, review summary, and up to 4 related products
- `POST /products`, `PATCH /products/:id`, `DELETE /products/:id` (admin only)

### Cart (`/cart`, bearer required)
- `GET /cart`
- `POST /cart/items` `{productId, variantId?, quantity}`
- `PATCH /cart/items/:itemId` `{quantity}`
- `DELETE /cart/items/:itemId`
- `POST /cart/apply-coupon` `{code}`

### Orders (`/orders`, bearer required)
- `POST /orders` `{addressId, items:[{productId, variantId?, quantity}], couponCode?}`
  (mock payment — order is created with status `CONFIRMED` immediately)
- `GET /orders` (mine, paginated)
- `GET /orders/:id` (mine, or admin)
- `PATCH /orders/:id/status` `{status}` (admin only)

### Reviews
- `GET /products/:productId/reviews`
- `POST /products/:productId/reviews` `{rating, comment}` (bearer required)

### Wishlist (`/wishlist`, bearer required)
- `GET /wishlist`
- `POST /wishlist/items` `{productId}`
- `DELETE /wishlist/items/:productId`

### Admin (`/admin`, admin role only)
- `GET /admin/dashboard/stats`
- `GET /admin/orders` (paginated, filterable by `status`)
- `GET /admin/customers` (paginated)
- `GET /admin/coupons`, `POST /admin/coupons`, `PATCH /admin/coupons/:id`, `DELETE /admin/coupons/:id`

## Scripts

- `npm run start:dev` — start with hot reload
- `npm run build` — compile to `dist/`
- `npm run start:prod` — run the compiled server (`node dist/main`)
- `npx prisma studio` — browse the database
- `npx prisma migrate dev` — create/apply a migration
- `npx prisma db seed` — re-run the seed script

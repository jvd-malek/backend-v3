# Negar API

REST API for dual-platform art education & marketplace — supports **neynegar** and **naghshnegar** under a shared authentication system with **multi-project data isolation**.

Built with **Fastify 5**, **TypeScript**, **Drizzle ORM**, and **PostgreSQL**.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 18+, TypeScript 5 |
| Framework | Fastify 5 |
| ORM | Drizzle ORM |
| Database | PostgreSQL |
| Validation | Typebox |
| Auth | JWT (`@fastify/jwt`), bcrypt |
| SMS | ippanel (Faraz) |
| Payment | ZarinPal |
| Security | Helmet, CORS, Rate Limit |
| File Upload | `@fastify/multipart`, local storage via `@fastify/static` |
| Docs | Swagger / OpenAPI (`@fastify/swagger` + `@fastify/swagger-ui`) |

## Multi-Project Architecture

The API serves **two independent platforms** (neynegar.com & naghshnegar.com) from a single backend with full data isolation.

### How It Works

1. **`projects` table** stores each platform as a row (slug, name, frontendUrl, logo, isActive)
2. **Every project-scoped request** must include the `X-Project-Slug` header:
   - `X-Project-Slug: neynegar`
   - `X-Project-Slug: naghshnegar`
3. **`resolveProject` middleware** reads the header, looks up the project, and decorates `request.project` with `{ id, slug, name, frontendUrl }`
4. All scoped routes (courses, articles, products, categories, orders, etc.) filter by `projectId`
5. **Users are shared** across both platforms; roles are per-project via `instructor_projects`

### Project-Scoped Tables

The following entities have a `projectId` column and are fully isolated:
`courses`, `articles`, `products`, `categories`, `subscriptions`, `coupons`, `orders`, `carts`, `tickets`, `notifications`

### Admin Access

- `admin` role has **global access** across all projects
- `instructor` role is scoped — must be assigned via `instructor_projects` table

## Quick Start

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env
# Edit .env with your values

# Generate and run migrations
npm run db:generate
npm run db:migrate

# Seed projects (neynegar + naghshnegar)
npx tsx src/db/seed-projects.ts

# Start development server
npm run dev
```

Server runs at `http://localhost:3000`
Swagger docs at `http://localhost:3000/docs`

## Project Structure

```
src/
├── index.ts                          # App entry point
├── db/
│   ├── index.ts                      # Drizzle client
│   ├── migrate.ts                    # Migration runner
│   └── schema/                       # Database schemas (30 tables)
├── middlewares/
│   ├── auth.ts                       # JWT verification
│   ├── isAdmin.ts                    # Admin role guard
│   └── resolveProject.ts             # X-Project-Slug → request.project
├── modules/
│   ├── auth/                         # OTP login, password login, me
│   ├── user/                         # User CRUD, roles, instructor profiles
│   ├── category/                     # Category tree + breadcrumb
│   ├── course/                       # Course CRUD + listing with sort
│   ├── session/                      # Session CRUD per course
│   ├── enrollment/                   # Enrollment + progress tracking
│   ├── article/                      # Article + sections CRUD
│   ├── product/                      # Product + images + features CRUD
│   ├── cart/                         # Cart with guest merge support
│   ├── order/                        # Order + ZarinPal payment
│   ├── coupon/                       # Coupon management + validation
│   ├── subscription/                 # Subscription plans
│   ├── wishlist/                     # Wishlist toggle
│   ├── comment/                      # Comments with replies + pagination
│   ├── rating/                       # 1-5 star ratings
│   ├── faq/                          # FAQ per entity
│   ├── ticket/                       # Support tickets + messages
│   ├── notification/                 # Personal + broadcast notifications
│   ├── search/                       # Full-text search
│   └── admin/                        # Reports + inventory + discounts
└── utils/
    ├── hash.ts                       # bcrypt hash/compare
    ├── otp.ts                        # OTP generation + Faraz SMS
    ├── zarinpal.ts                   # ZarinPal payment integration
    └── upload.ts                     # Multipart file upload handling
```

## Database Schema (32 Tables)

### Core
- `users` — Students, instructors, admins (shared across platforms)
- `instructor_profiles` — Extended instructor info
- `otps` — SMS verification codes
- `projects` — Platform definitions (neynegar / naghshnegar)
- `instructor_projects` — Instructor-to-project assignment (per-project role gating)
- `categories` — Nested category tree (self-referencing, per-project)
- `subscriptions` — Subscription plans (per-project)
- `user_subscriptions` — User subscription records

### Courses
- `courses` — Educational courses (free / subscription / purchase)
- `sessions` — Course sessions (video / text)
- `enrollments` — Course enrollments with source tracking
- `course_progress` — Per-session watch progress

### Content
- `articles` — Blog articles
- `article_sections` — Article content blocks (title + text + image)

### Products
- `products` — Marketplace products with condition and status
- `product_images` — Product gallery images
- `product_features` — Key-value product specifications
- `inventory_logs` — Stock change audit trail

### Commerce
- `carts` — User shopping carts (1 per user per project, composite unique userId+projectId)
- `cart_items` — Cart line items (courses, products, subscriptions)
- `orders` — Orders with ZarinPal + manual payment support (per-project)
- `order_items` — Order line items
- `coupons` — Discount coupons with targeting and usage limits (per-project)
- `coupon_usages` — Coupon usage audit

### Engagement
- `wishlists` — User wishlist (courses, articles, products)
- `comments` — Nested comments with replies
- `ratings` — 1–5 star ratings
- `faqs` — FAQs per entity or general

### Support
- `tickets` — Support tickets with priority and status
- `ticket_messages` — Ticket conversation threads

### Notifications
- `notifications` — Personal and broadcast notifications
- `notification_reads` — Read receipt tracking per user

## API Endpoints

### Auth
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/send-otp` | - | Send SMS verification code |
| POST | `/api/auth/verify-otp` | - | Verify code → login/register |
| POST | `/api/auth/login` | - | Password login (instructor/admin only) |
| GET | `/api/auth/me` | ✅ | Current user profile |

### Users
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/users` | Admin | List users with filters |
| GET | `/api/users/:id` | Admin | User details |
| PATCH | `/api/users/:id` | Owner/Admin | Update profile (multipart) |
| PATCH | `/api/users/:id/role` | Admin | Change role |
| PATCH | `/api/instructors/:id/profile` | Owner/Admin | Update instructor profile |

### Categories
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/categories` | - | Full category tree |
| GET | `/api/categories/:id` | - | Category with breadcrumb |
| POST | `/api/categories` | Admin | Create category |
| PATCH | `/api/categories/:id` | Admin | Update category |
| DELETE | `/api/categories/:id` | Admin | Delete (guards children + linked items) |

### Courses
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/courses` | - | List (sort, filter, paginate) |
| GET | `/api/courses/:id` | - | Detail with sessions (enrolled/free) |
| POST | `/api/courses` | Instructor/Admin | Create (multipart) |
| PATCH | `/api/courses/:id` | Owner/Admin | Update |
| DELETE | `/api/courses/:id` | Admin | Delete |

### Sessions
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/courses/:courseId/sessions` | - | Sessions (free only or all if enrolled) |
| POST | `/api/courses/:courseId/sessions` | Owner/Admin | Create session |
| PATCH | `/api/courses/:courseId/sessions/:id` | Owner/Admin | Update |
| DELETE | `/api/courses/:courseId/sessions/:id` | Admin | Delete |

### Enrollments & Progress
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/enrollments` | ✅ | Enroll in free course |
| GET | `/api/enrollments/my` | ✅ | My enrollments with progress summary |
| POST | `/api/enrollments/progress` | ✅ | Upsert session progress |
| GET | `/api/enrollments/progress/:courseId` | ✅ | Full course progress |

### Articles
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/articles` | - | List (sort, filter, paginate) |
| GET | `/api/articles/:slug` | - | Article with sections (increments views) |
| POST | `/api/articles` | Instructor/Admin | Create article |
| PATCH | `/api/articles/:id` | Owner/Admin | Update |
| DELETE | `/api/articles/:id` | Admin | Delete |
| POST | `/api/articles/:id/sections` | Owner/Admin | Add section |
| PATCH | `/api/articles/:id/sections/:sectionId` | Owner/Admin | Update section |
| DELETE | `/api/articles/:id/sections/:sectionId` | Admin | Delete section |

### Products
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/products` | - | List (sort, filter, paginate) |
| GET | `/api/products/:id` | - | Detail with images and features |
| POST | `/api/products` | Admin | Create product (multipart) |
| PATCH | `/api/products/:id` | Admin | Update |
| DELETE | `/api/products/:id` | Admin | Delete |
| POST | `/api/products/:id/images` | Admin | Add image |
| DELETE | `/api/products/:id/images/:imageId` | Admin | Remove image |
| POST | `/api/products/:id/features` | Admin | Add feature |
| PATCH | `/api/products/:id/features/:featureId` | Admin | Update feature |
| DELETE | `/api/products/:id/features/:featureId` | Admin | Remove feature |

### Cart
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/cart` | ✅ | Get cart |
| POST | `/api/cart/items` | ✅ | Add item (checks showStock for products) |
| POST | `/api/cart/merge` | ✅ | Merge guest cart on login |
| DELETE | `/api/cart/items/:itemId` | ✅ | Remove item |
| DELETE | `/api/cart` | ✅ | Clear cart |

### Orders
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/orders` | Admin | List all orders |
| GET | `/api/orders/my` | ✅ | My orders |
| GET | `/api/orders/:id` | Owner/Admin | Order detail |
| POST | `/api/orders` | ✅ | Create order (zarinpal or manual) |
| GET | `/api/orders/verify` | - | ZarinPal payment callback |
| PATCH | `/api/orders/:id/status` | Admin | Update order status |

### Coupons
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/coupons` | Admin | List all coupons |
| POST | `/api/coupons` | Admin | Create coupon |
| POST | `/api/coupons/validate` | ✅ | Validate coupon code |
| PATCH | `/api/coupons/:id` | Admin | Update coupon |
| DELETE | `/api/coupons/:id` | Admin | Delete coupon |

### Subscriptions
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/subscriptions` | - | List active plans |
| POST | `/api/subscriptions` | Admin | Create plan |
| PATCH | `/api/subscriptions/:id` | Admin | Update plan |
| DELETE | `/api/subscriptions/:id` | Admin | Delete plan |

### Wishlist
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/wishlist` | ✅ | My wishlist (filterable by type) |
| POST | `/api/wishlist` | ✅ | Toggle item (add/remove) |

### Comments
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/comments` | - | List comments (paginated + nested replies) |
| POST | `/api/comments` | ✅ | Add comment or reply |
| PATCH | `/api/comments/:id/approve` | Admin | Approve comment |
| DELETE | `/api/comments/:id` | Owner/Admin | Delete comment |

### Ratings
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/ratings` | - | Get average rating for an item |
| POST | `/api/ratings` | ✅ | Rate item (upsert, syncs to model) |

### FAQs
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/faqs` | - | List FAQs (by targetType + targetId) |
| POST | `/api/faqs` | Admin | Create FAQ |
| PATCH | `/api/faqs/:id` | Admin | Update FAQ |
| DELETE | `/api/faqs/:id` | Admin | Delete FAQ |

### Tickets
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/tickets` | ✅ | My tickets (admin sees all) |
| POST | `/api/tickets` | ✅ | Create ticket + first message |
| GET | `/api/tickets/:id` | Owner/Admin | Ticket with messages |
| PATCH | `/api/tickets/:id/status` | Admin | Update status |
| POST | `/api/tickets/:id/messages` | Owner/Admin | Reply to ticket |

### Notifications
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/notifications/unread-count` | ✅ | Unread count (personal + broadcast) |
| GET | `/api/notifications` | ✅ | List notifications |
| PATCH | `/api/notifications/:id/read` | ✅ | Mark as read |
| POST | `/api/notifications/broadcast` | Admin | Broadcast to all users |

### Search
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/search?q=&type=` | - | Full-text search across entities |

### Admin Reports
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/admin/reports/sales` | Admin | Sales summary + revenue by day |
| GET | `/api/admin/reports/enrollments` | Admin | Enrollment stats by source |
| GET | `/api/admin/reports/inventory` | Admin | Inventory movement audit |
| GET | `/api/admin/reports/users` | Admin | User stats + role breakdown |
| GET | `/api/admin/reports/top-courses` | Admin | Top 10 by enrollment |
| GET | `/api/admin/reports/top-products` | Admin | Top 10 by orders |
| GET | `/api/admin/reports/top-articles` | Admin | Top 10 by views |
| GET | `/api/admin/reports/coupons` | Admin | Coupon usage stats |
| GET | `/api/admin/inventory/low-stock` | Admin | Products below threshold |
| POST | `/api/admin/categories/:id/discount` | Admin | Apply discount to all products in category |

## Authentication Flow

### Students — SMS OTP
1. `POST /api/auth/send-otp` — Send phone number
2. `POST /api/auth/verify-otp` — Verify code → returns JWT
- New users are auto-registered as `student`
- Rate limited to 3 attempts per 10 minutes

### Instructors / Admins — Password
1. `POST /api/auth/login` — Phone + password → returns JWT

All protected endpoints require: `Authorization: Bearer <token>`

## Multi-Project Header

**Every request to a project-scoped endpoint** must include:
```
X-Project-Slug: neynegar
```
or
```
X-Project-Slug: naghshnegar
```

Without this header, the API returns `400 Bad Request: Project not found`.

Project-scoped endpoints include all routes under: `/api/courses`, `/api/articles`, `/api/products`, `/api/categories`, `/api/cart`, `/api/orders`, `/api/coupons`, `/api/subscriptions`, `/api/tickets`, `/api/notifications`, `/api/admin`, `/api/search`

Auth routes (`/api/auth`) and user routes (`/api/users`) are **not** project-scoped (users are shared).

## Payment Flow (ZarinPal)

1. `POST /api/orders` with `paymentMethod: "zarinpal"` → returns `paymentURL`
2. Redirect user to `paymentURL`
3. User pays → ZarinPal redirects to `GET /api/orders/verify?Authority=...&Status=OK`
4. Server verifies with ZarinPal → marks order as `paid` → fulfills (enrollment / subscription / stock)

Manual orders: `POST /api/orders` with `paymentMethod: "manual"` → immediately fulfilled

## Stock Management

Products have two stock fields:
- `stock` — Real warehouse inventory
- `showStock` — Purchasable quantity shown to users

After each purchase, `showStock` decreases. When `showStock` reaches 0 and `stock > 0`, one unit is automatically moved from `stock` to `showStock`.

## Search Behavior

`GET /api/search?q=query&type=all`

- Splits query into individual words
- Searches each word with PostgreSQL `ILIKE` on title + description
- Words combined with AND, fields combined with OR
- Type filter: `courses`, `articles`, `products`, or `all`

## File Uploads

- Accepted: JPEG, PNG, WebP
- Max size: 5 MB
- Storage: `./uploads/avatars/`, `./uploads/thumbnails/`
- Served at: `/uploads/`

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Required JWT signing secret |
| `COOKIE_SECRET` | Required independent cookie secret |
| `JWT_EXPIRES_IN` | Token expiry (default: `60d`) |
| `HOST` | Bind address (default: `0.0.0.0`) |
| `PORT` | Server port (default: `3010`) |
| `UPLOADS_PATH` | Upload directory (default: `./uploads`) |
| `FRONTEND_URL` | Frontend URL for payment redirects |
| `SMS_USERNAME` | ippanel (Faraz) username |
| `SMS_PASSWORD` | ippanel (Faraz) password |
| `FRONTEND_URL` | Legacy frontend URL (fallback for payment redirects) |
| `NEYNEGAR_FRONTEND_URL` | Neynegar frontend URL (used in seed script) |
| `NAGHSHNEGAR_FRONTEND_URL` | Naghshnegar frontend URL (used in seed script) |
| `SMS_FROM` | Sender number (default: `3000505`) |
| `SMS_PATTERN_CODE` | ippanel OTP pattern code |
| `ZARINPAL_MERCHANT_ID` | ZarinPal merchant ID |
| `ZARINPAL_API_BASE_URL` | ZarinPal request endpoint |
| `ZARINPAL_API_VERIFY` | ZarinPal verify endpoint |
| `ZARINPAL_PAYMENT_URL` | ZarinPal payment redirect base |
| `ZARINPAL_CALLBACK_URL` | Your callback URL for ZarinPal |

## Development

```bash
# Type check
npx tsc --noEmit

# Generate migrations
npm run db:generate

# Apply migrations
npm run db:migrate

# Dev server with hot reload
npm run dev
```
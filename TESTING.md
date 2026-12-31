# اجرای تست‌های نی‌نگار

با Node.js 24 و npm ci از ریشه مخزن شروع کنید. هر دستور تست ابتدا TypeScript را بیلد می‌کند. در حالت معمول نیازی به فایل env یا حساب واقعی نیست.

| دستور | کاربرد |
|---|---|
| `npm test` | تست‌های مستقل و در صورت تنظیم TEST_DATABASE_URL تست‌های PostgreSQL |
| `npm run test:unit` | تست‌های بدون دیتابیس، شامل درخواست‌های Fastify با inject |
| `npm run test:integration` | فقط تست‌های دیتابیس. در نبود تنظیمات با خطا تمام می‌شود |
| `npm run test:watch` | کامپایل پیوسته و اجرای تست‌های مستقل بعد از تغییر. با Ctrl+C خارج شوید |
| `npm run test:coverage` | پوشش فایل‌های اجرایی بارگذاری‌شده از dist در تست‌های انتخاب‌شده |
| `npm run typecheck` | بررسی تایپ‌ها بدون تولید فایل |

## اجرای کامل روی PostgreSQL آزمایشی

یک سرور PostgreSQL محلی مخصوص تست با کاربری دارای CREATEDB لازم است. نمونه زیر برای نقش محلی test_user است. نام کاربر و پورت را مطابق محیط محلی تنظیم کنید. اگر رمز لازم است مقدار متغیر را در محیط محلی به صورت خصوصی تنظیم کنید. در CI دستور integration را هم صریح اجرا کنید تا نبود سرور پنهان نماند.

Git Bash یا Bash

```bash
export TEST_DATABASE_URL=postgres://test_user@127.0.0.1:5432/postgres
npm test
npm run test:coverage
```

PowerShell

```powershell
$env:TEST_DATABASE_URL = 'postgres://test_user@127.0.0.1:5432/postgres'
npm test
```

اسکریپت فقط آدرس مستقیم 127.0.0.1 با مسیر /postgres و بدون پارامتر را می‌پذیرد. از سرور واقعی یا تونل به محیط اصلی استفاده نکنید. اسکریپت DATABASE_URL برنامه را کنار می‌گذارد و کلیدهای موقت می‌سازد. روی اتصال مدیریتی فقط دیتابیس جدید با نام تصادفی ney_test_ می‌سازد و پس از پایان همان را حذف می‌کند. مهاجرت‌ها و داده‌های نمونه در دیتابیس جدید اجرا می‌شوند. در قطع ناگهانی فرایند ممکن است دیتابیس موقت باقی بماند.

## افزودن تست

تست مستقل را در tests با پسوند .test.mjs و تست دیتابیس را با پسوند .integration.test.mjs بسازید. تست‌های دیتابیس یک اجرای مشترک ممکن است هم‌زمان باشند. داده‌ی هر تست را با شناسه و فیلتر مشخص جدا کنید و اتصال‌ها را با t.after ببندید. با اضافه‌شدن فایل جدید watch را دوباره راه بیندازید.

تست‌های فعلی پرداخت دستی، هویت، دفترچه آدرس، مالکیت سفارش، انتشار مدرس، فیلترهای فهرست و جستجو را با داده ساختگی بررسی می‌کنند. آزمون زمان رزرو فقط محاسبه مهلت را می‌سنجد. پرداخت واقعی، ارسال پیامک، کسر موجودی SKU و رقابت هم‌زمان رزرو جزو این آزمون‌ها نیستند.

## Search benchmark 5.3.0.1

Set TEST_DATABASE_URL as above and run `npm run benchmark:search`. The runner creates and drops a dedicated database. Fastify inject uses simulated separate clients, warm-up then 20 samples per case. Four concurrent requests run in five batches. Times include validation, count, logging and serialization, excluding network. SQL counts use postgres.js debug callbacks including connection setup. RSS is a Node snapshot, not peak or database memory. EXPLAIN ANALYZE covers the ranked candidate query only. The run used title/body trigram and title FTS indexes at all sizes.

Local PostgreSQL 19, synthetic short descriptions. Cells are mean / nearest-rank p95 in ms. The two-word query matches 2.1%, the common word 10%.

| Rows | List مرکب آبی | Global type=products مرکب آبی x4 | List کتاب |
|---|---|---|---|
| 1000 | 13.73 / 25.83 | 32.15 / 61.86 | 13.72 / 24.34 |
| 10000 | 23.22 / 34.52 | 28.63 / 44.72 | 21.50 / 30.86 |
| 100000 | 52.88 / 60.09 | 87.20 / 114.15 | 89.29 / 100.97 |

List 4 SQL calls, global product scope 3–3.3 per request. RSS snapshots 120–304 MiB. These are exploratory measurements, not production guarantees. Recheck with representative descriptions, feature rows and category distributions after import.

## 5.3.1 — simple SKU

Typecheck, build, Drizzle generation with no diff, fresh migrations and repeat migration, npm start health 200, 15 tests passed on local PostgreSQL 19. Run npm test with TEST_DATABASE_URL. The SKU test covers simple and selectable creation, cross-product IDs, shared discount, price filtering, stock limits, two competing last-unit transactions and concurrent/repeated confirmations with a mocked gateway. The accounts integration test exercises manual checkout with a default SKU. No real gateway or production data was used.

npm run benchmark:search now seeds a default SKU per product. Local filtered list (مرکب آبی, minPrice=1500, inStock=true, first 10, 20 sequential samples) mean / p95 ms at 1k, 10k and 100k products respectively were 9.55 / 14.06, 19.28 / 22.48 and 47.65 / 55.74. Five SQL calls per request including analytics. This synthetic run does not estimate production latency or multi-option distributions.

## 5.3.2.1 — checkout reservations

Run npm test with TEST_DATABASE_URL as above. tests/reservation.integration.test.mjs checks ten concurrent customers competing for the last visible quantity, one active physical checkout per user, HTTP replay, duplicate sweeps, concurrent partial reservations, repeated confirmation, failure and cancellation. The final local PostgreSQL run took 86 ms for the ten competing service calls with mocked gateway and notifications. Exactly one gateway creation succeeded. This is a concurrency check, not a production latency estimate.

All 16 tests passed. Separately verified npm start, GET /api/health and background release on an isolated local database by moving the expiration into the past and checking availability after 6.2 seconds without a second checkout. No real payment was made.

# Authentication

`/admin` is protected by one username and password.

- `ADMIN_USERNAME` and `ADMIN_PASSWORD_HASH` come from the environment; `SESSION_SECRET` signs the cookie. Startup fails naming any missing variable.
- The hash is scrypt (`scrypt:N:r:p:salt:hash`). Create one with `printf '%s' "$PASSWORD" | pnpm admin:hash`; keep the password in 1Password and set only the hash as a Fly secret.
- Login (`POST /admin/login`) sets a signed `session` cookie: HMAC-SHA256, expiry inside the signed payload, constant-time comparison, 30 days, `HttpOnly`, `SameSite=Lax`, `Secure` when `BASE_URL` is https. `POST /admin/logout` clears it.
- The login page (`src/pages/admin/login.astro`) uses the shared layout; a wrong login or a rate-limited one shows the message on the page with status 401 or 429.
- A wrong username and a wrong password give the same 401 message. After 5 failed attempts per IP in a minute the login answers 429 with `Retry-After`, even for correct credentials. The counter is in memory (one machine) and the IP is Fly's `fly-client-ip`.
- Any non-GET request must carry an `Origin` equal to `BASE_URL`, otherwise 403.
- Without a valid cookie, pages under `/admin` redirect to `/admin/login` and `/admin/api/*` answers 401.
- Every file under `src/pages/admin` must be listed in `src/server/auth/admin-routes.ts`; `auth-coverage.test.ts` fails for one that is not. An unlisted path is denied by default.

## Local development

`.env.example` has a dev hash for the password `brew-dev-password` with the username `admin`.

# Supplier — Modern Rewrite

A modern rewrite of the legacy Supplier system using .NET 10, React, TypeScript, and the existing SQL Server database.

- Backend: ASP.NET Core 10, Clean Architecture, modular monolith
- Data: SQL Server, EF Core foundation and Dapper for legacy views/stored procedures
- Frontend: React, TypeScript, Vite, Tailwind CSS, Lucide
- UX: Persian-first RTL, responsive, light/dark themes, per-user preferences

## Layout

```
src/backend/{Supplier.Api,Supplier.Application,Supplier.Domain,Supplier.Infrastructure}
src/frontend/supplier-web
docs/
```

## Run

Backend:

```bash
dotnet run --project src/backend/Supplier.Api
```

Frontend:

```bash
cd src/frontend/supplier-web
npm install
npm run dev
```

During frontend development, Vite proxies `/api` to `https://localhost:7001`. If the API listens on another URL, set `SUPPLIER_API_TARGET` before starting Vite.

## Database configuration

The API reads the existing SQL Server connection string from `ConnectionStrings:Supplier`. Configure it with .NET user-secrets or an environment variable; do not commit credentials.

Example using user-secrets:

```bash
dotnet user-secrets init --project src/backend/Supplier.Api
dotnet user-secrets set "ConnectionStrings:Supplier" "<your SQL Server connection string>" --project src/backend/Supplier.Api
```

Environment variable alternative: `ConnectionStrings__Supplier`.

## Authentication API

- `POST /api/auth/login`: validates credentials against the legacy `dbo.Vw_wrpTaminKonandehLogin` view, rejects inactive users, issues an HttpOnly authentication cookie, and records the legacy `FillLogEvents` Login event.
- `GET /api/auth/me`: returns the current authenticated user.
- `POST /api/auth/logout`: clears the cookie and records the legacy Logout event.

The legacy login view currently validates passwords using the existing database comparison contract. This preserves compatibility with the old application; a password-hashing migration should be planned separately. The API does not expose password-change or business-data write endpoints.

Business modules remain explicitly marked as demo/pending API integration until their real SQL schema and read contracts are confirmed. The dashboard does not present mock metrics as live data.

The legacy application remains in the `Supplier` repository on `master`. New rewrite work is in this repository on `main`. No production database migrations have been generated or applied.

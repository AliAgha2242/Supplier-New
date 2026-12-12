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

```bash
dotnet user-secrets init --project src/backend/Supplier.Api
dotnet user-secrets set "ConnectionStrings:Supplier" "<your SQL Server connection string>" --project src/backend/Supplier.Api
```

Environment variable alternative: `ConnectionStrings__Supplier`.

## Authentication and read APIs

- `POST /api/auth/login`: validates credentials against `dbo.Vw_wrpTaminKonandehLogin`, checks account status, issues an HttpOnly cookie and records the legacy Login event.
- `GET /api/auth/me`: returns the current user.
- `POST /api/auth/logout`: clears the cookie and records the legacy Logout event.
- `GET /api/reports`: returns only report names assigned to the signed-in user through `TblDetailAccessTaminKonandeh` and `TblDetailAccessReport`.
- `GET /api/admin/users`: administrator-only, read-only user list from `Vw_wrpTaminKonandehLogin`. Password columns are never selected or returned.
- `GET /api/admin/access-groups`: administrator-only, read-only access groups with assigned reports and user IDs, using `TblGroupAccessTaminKonandeh`, `TblDetailAccessReport`, and `TblDetailAccessTaminKonandeh`.

The report menu is grouped using the legacy application's report categories. Report execution endpoints are not yet migrated; the new UI currently shows the user's authorized report catalogue without pretending the old report pages have already been ported.

System management is read-only in this phase, consistent with the API's read-only data contract. Business-management sections are present in navigation but remain marked as pending integration until their real read endpoints and data contracts are migrated. No mock business records are presented as live data.

The legacy login view currently validates passwords using the existing database comparison contract. This preserves compatibility with the old application; a password-hashing migration should be planned separately. No password-change or business-data write endpoints are exposed.

No production database migrations have been generated or applied.

# Supplier — Modern Rewrite

A modern rewrite of the legacy Supplier system using .NET 10, React, TypeScript, and the existing SQL Server database.

- Backend: ASP.NET Core 10, Clean Architecture, modular monolith
- Data: SQL Server, EF Core foundation and Dapper for legacy views/stored procedures
- Frontend: React, TypeScript, Vite, Tailwind CSS, Lucide, AG Grid Community
- UX: Persian-first RTL, separate administrator and supplier areas

## Application areas

- `/admin`: administrator area. The frontend checks the signed-in role and every administrative API is independently protected by the server-side `IsAdmin` claim.
- `/portal`: supplier/user area. It displays only report names assigned to the signed-in supplier through the legacy access tables.
- Both areas use the same login cookie and the existing authentication API. Successful login routes administrators to `/admin` and ordinary users to `/portal`.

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

During frontend development, Vite proxies `/api` to `https://localhost:7001`. If the API listens on another URL, set `SUPPLIER_API_TARGET` before starting Vite. Configure the web server to serve the SPA entry point for both `/admin` and `/portal`.

## Database configuration

The API reads the existing SQL Server connection string from `ConnectionStrings:Supplier`. Configure it with .NET user-secrets or an environment variable; do not commit credentials.

```bash
dotnet user-secrets init --project src/backend/Supplier.Api
dotnet user-secrets set "ConnectionStrings:Supplier" "<your SQL Server connection string>" --project src/backend/Supplier.Api
```

Environment variable alternative: `ConnectionStrings__Supplier`.

## Authentication and access APIs

- `POST /api/auth/login`: validates credentials against `dbo.Vw_wrpTaminKonandehLogin`, checks account status, issues an HttpOnly cookie and records the legacy Login event.
- `GET /api/auth/me`: returns the current user.
- `POST /api/auth/logout`: clears the cookie and records the legacy Logout event.
- `GET /api/reports`: returns every report defined in `TblDetailAccessReport` for administrators, regardless of group membership; ordinary suppliers receive only reports assigned through `TblDetailAccessTaminKonandeh` and `TblDetailAccessReport`.
- `GET /api/admin/users`: administrator-only user list. Password columns are never selected or returned.
- `GET /api/admin/access-groups`: administrator-only groups with assigned reports and supplier IDs.
- `PUT /api/admin/users/{taminKonandehSN}/access-groups`: administrator-only replacement of a supplier's group memberships. It writes only the legacy access-assignment table, validates the supplier and all requested groups, and uses a serializable transaction.

## Reports and grid

AG Grid Community is the report grid foundation. The reusable `ReportGrid` supports sorting, filtering, resizing, pagination, quick search and CSV export.

The legacy report catalogue and access checks are available. `GET /api/reports/{reportName}/data` is a read-only, server-authorized execution endpoint. The migrated reports currently include `ForooshMojoodiShoab`, `ForooshMojoodiKala`, `ForooshMojoodiKalaShoab`, `ForooshMojoodiKalaShoabMahanehNew`, `RavandForooshNew`, `AmalkardeKalaeeyMoshtariyan`, `AmalkardeKalaeeyMoshtariyan_Address`, `ForooshMojodi_Codegeneric`, `VazyateEnghezayeKala`, `ForooshPakhshKala`, `TaminMojoodiWebService`, `TaminForooshWebService`, `TaghirNerkhWebService`, `ForooshkhalesMojoodi`, `ZamaneBeroozResani`, `MojoodiTaminkonandeganParsdaroo`, and `ForooshTaminkonandehgan`. The endpoint enforces report assignment for ordinary suppliers and resolves requested supplier IDs against the legacy `GetTaminKonandeh` scope; administrators bypass supplier/group assignment. Results use API pagination (`page`, `pageSize`, maximum 500). The legacy `ForooshWebService` page remains catalogue-only: the old `ReportGroupController` contains its page action but no matching `_Read` data action, so its underlying data contract must be identified before it can be migrated safely. Legacy server-side Excel export actions are not carried over; report results are delivered as JSON for the new grid. Unsupported report names return HTTP 501 rather than fake data. The portal runs migrated reports through the read-only API and renders returned rows in AG Grid. For report names whose old MVC data action has not yet been migrated, the API responds with HTTP 501 and the portal displays that status instead of fake data.

The legacy group membership contract is preserved for ordinary suppliers: a supplier receives report permissions by being assigned to one or more rows in `TblDetailAccessTaminKonandeh`; each group supplies its report list from `TblDetailAccessReport`. Administrators bypass this assignment check and receive the complete report catalogue.

The legacy login view currently validates passwords using the existing database comparison contract. This preserves compatibility with the old application; a password-hashing migration should be planned separately. No password-change or business-data write endpoints are exposed.

No production database migrations have been generated or applied.

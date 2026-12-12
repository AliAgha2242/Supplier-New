# Supplier — Modern Rewrite

A fresh rewrite of the legacy Supplier system using .NET 10, React, TypeScript, and the existing SQL Server database.

- Backend: ASP.NET Core 10, Clean Architecture, modular monolith
- Data: SQL Server, EF Core for transactional CRUD, Dapper for reporting/stored procedures
- Frontend: React, TypeScript, Vite, Tailwind CSS, Lucide
- UX: Persian-first RTL, responsive, light/dark themes, per-user preferences

## Layout
```
src/backend/{Supplier.Api,Supplier.Application,Supplier.Domain,Supplier.Infrastructure}
src/frontend/supplier-web
docs/
```

## Run
Backend: `dotnet run --project src/backend/Supplier.Api`

Frontend: `cd src/frontend/supplier-web && npm install && npm run dev`

Set `ConnectionStrings__Supplier` using .NET user-secrets or environment variables. Never commit secrets.

The legacy application remains on `master`. New work belongs on `rewrite/dotnet10`. The current SQL schema is retained; no production migrations should run until its compatibility has been reviewed.

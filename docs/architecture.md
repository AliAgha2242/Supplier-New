# Architecture

## Approach
Modular monolith + Clean Architecture boundaries + vertical slices for use cases. Keep deployment simple and avoid premature microservices.

## Projects
- Domain: business concepts and invariants; no infrastructure dependencies.
- Application: use cases, commands/queries, contracts, validation and authorization requirements.
- Infrastructure: SQL Server, EF Core, Dapper, identity persistence and external integrations.
- Api: HTTP endpoints, middleware and composition root.
- Frontend: React SPA and shared design system.

## Data strategy
Keep the existing SQL Server database as source of truth initially. Use EF Core for transactional CRUD and Dapper for complex reports and existing stored procedures. Preserve stored procedures until behavior is documented and regression-checked. Do not apply migrations to production during bootstrap.

## UX
Persian-first RTL, responsive layouts, system/light/dark appearance, accent palettes, density, font scale and collapsible sidebar. Preferences start in browser storage and will later sync with the authenticated user profile.

## Security
No secrets in source control. Use user-secrets locally and environment/managed secret providers in deployments. Enforce authorization in the API, not only in frontend navigation.

## Migration
1. Inventory workflows, reports, procedures, roles and permissions.
2. Map existing tables and relationships without changing them.
3. Build identity, audit and shared UI foundations.
4. Migrate one vertical slice at a time.
5. Compare report results with legacy before cutover.

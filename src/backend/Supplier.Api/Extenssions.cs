using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Supplier.Infrastructure.Authentication;
using Supplier.Infrastructure.Directory;
using Supplier.Infrastructure.Reports;
using System.Security.Claims;

namespace Supplier.Api
{
    public static class Extenssions
    {

        public static IServiceCollection AddInitServices( this IServiceCollection services)
        {
            services.AddOpenApi();
            services.AddProblemDetails();
            services.AddHealthChecks();
            services.AddScoped<LegacyAuthService>();
            services.AddScoped<LegacyDirectoryService>();
            services.AddScoped<LegacyReportService>();
            return services;

        } 
        public static void AddAuthRouhteGroup(this WebApplication builder, RouteGroupBuilder auth)
        {
            auth.MapPost("/login", async (LoginRequest request, LegacyAuthService service,
             HttpContext context, CancellationToken cancellationToken) =>
            {
                if (string.IsNullOrWhiteSpace(request.UserName) || string.IsNullOrEmpty(request.Password))
                    return Results.BadRequest(new { message = "نام کاربری و کلمه عبور الزامی است." });

                LegacyUser? user;
                try
                {
                    user = await service.LoginAsync(request.UserName.Trim(), request.Password, cancellationToken);
                }
                catch (InvalidOperationException)
                {
                    return Results.Problem("اتصال پایگاه داده تنظیم نشده است.", statusCode: StatusCodes.Status503ServiceUnavailable);
                }

                if (user is null)
                    return Results.Json(new { message = "نام کاربری یا کلمه عبور اشتباه است." }, statusCode: StatusCodes.Status401Unauthorized);
                if (!user.UserStatus)
                    return Results.Json(new { message = "حساب کاربری غیرفعال است. برای فعال‌سازی با پشتیبانی تماس بگیرید." },
                        statusCode: StatusCodes.Status403Forbidden);

                var claims = new List<Claim>
                {
                new(ClaimTypes.NameIdentifier, user.UserName),
                new(ClaimTypes.Name, user.TaminKonandehDs ?? user.UserName),
                new("TaminKonandehSN", user.TaminKonandehSN.ToString(System.Globalization.CultureInfo.InvariantCulture)),
                new("TaminKonandehLoginSN", user.TaminKonandehLoginSN.ToString(System.Globalization.CultureInfo.InvariantCulture)),
                //new("VahedeTejariSN", user.TaminKonandehSN?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? ""),
                new("IsAdmin", (user.IsAdmin ?? false).ToString())
                };
                if (user.IsAdmin == true) claims.Add(new Claim(ClaimTypes.Role, "admin"));

                await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
                    new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)));
                await service.RecordEventAsync(user.UserName, "Login", cancellationToken);

                return Results.Ok(new
                {
                    userName = user.UserName,
                    displayName = user.TaminKonandehDs ?? user.UserName,
                    taminKonandehSN = user.TaminKonandehSN,
                    isAdmin = user.IsAdmin ?? false
                });
            }).AllowAnonymous();

            auth.MapGet("/me", (ClaimsPrincipal principal) =>
            {
                var userName = principal.FindFirstValue(ClaimTypes.NameIdentifier);
                return Results.Ok(new
                {
                    userName,
                    displayName = principal.FindFirstValue(ClaimTypes.Name),
                    taminKonandehSN = principal.FindFirstValue("TaminKonandehSN"),
                    isAdmin = bool.TryParse(principal.FindFirstValue("IsAdmin"), out var isAdmin) && isAdmin
                });
            }).RequireAuthorization();

            auth.MapPost("/logout", async (ClaimsPrincipal principal, LegacyAuthService service,
                HttpContext context, CancellationToken cancellationToken) =>
            {
                var userName = principal.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!string.IsNullOrWhiteSpace(userName))
                    await service.RecordEventAsync(userName, "LogOut", cancellationToken);
                await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                return Results.NoContent();
            }).RequireAuthorization();

        }
        public static void AddAdminRouhteGroup(this WebApplication builder, RouteGroupBuilder admin)
        {

            admin.MapGet("/users", async (LegacyDirectoryService directory, CancellationToken cancellationToken) =>
                Results.Ok(await directory.GetUsersAsync(cancellationToken)));

            admin.MapGet("/access-groups", async (LegacyDirectoryService directory, CancellationToken cancellationToken) =>
                Results.Ok(await directory.GetAccessGroupsAsync(cancellationToken)));

            admin.MapPut("/users/{taminKonandehSN}/access-groups", async (
                decimal taminKonandehSN, AccessGroupAssignmentRequest request,
                LegacyDirectoryService directory, CancellationToken cancellationToken) =>
            {
                if (taminKonandehSN <= 0 || request.GroupIds is null || request.GroupIds.Any(id => id <= 0))
                    return Results.BadRequest(new { message = "شناسه تأمین‌کننده یا گروه دسترسی نامعتبر است." });

                var saved = await directory.SetUserAccessGroupsAsync(taminKonandehSN, request.GroupIds, cancellationToken);
                return saved
                    ? Results.NoContent()
                    : Results.NotFound(new { message = "تأمین‌کننده یا یکی از گروه‌های انتخاب‌شده پیدا نشد." });
            });
        }
        public static void AddReportsRouhteGroup(this WebApplication builder, RouteGroupBuilder reports,ILogger logger)
        {
            reports.MapGet("/", async (ClaimsPrincipal principal, LegacyDirectoryService directory,
            CancellationToken cancellationToken) =>
            {
                // Administrators are not restricted by supplier/group assignments.
                if (bool.TryParse(principal.FindFirstValue("IsAdmin"), out var isAdmin) && isAdmin)
                    return Results.Ok(await directory.GetAllReportsAsync(cancellationToken));

                if (!decimal.TryParse(principal.FindFirstValue("TaminKonandehSN"),
                    System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var taminKonandehSN))
                    return Results.Forbid();

                var names = await directory.GetAccessibleReportsAsync(taminKonandehSN, cancellationToken);
                return Results.Ok(names);
            });
            reports.MapGet("/lookups/products", async (
                HttpContext context, ClaimsPrincipal principal, LegacyReportService reportService,
                CancellationToken cancellationToken) =>
            {
                var isAdmin = bool.TryParse(principal.FindFirstValue("IsAdmin"), out var adminFlag) && adminFlag;
                if (!decimal.TryParse(principal.FindFirstValue("TaminKonandehSN"),
                    System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var supplierId))
                    return Results.Forbid();

                var query = context.Request.Query;
                var products = await reportService.GetProductsAsync(
                    supplierId, isAdmin, query["taminKonandehSNs"].ToString(),
                    bool.TryParse(query["byKalaNO"], out var byKalaNo) && byKalaNo,
                    cancellationToken);
                return Results.Ok(products);
            });
            reports.MapGet("/lookups/suppliers", async (
                HttpContext context, ClaimsPrincipal principal, LegacyDirectoryService directory,
                CancellationToken cancellationToken) =>
            {
                if (!decimal.TryParse(principal.FindFirstValue("TaminKonandehSN"),
                    System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var supplierId))
                    return Results.Forbid();
                var isDrug = bool.TryParse(context.Request.Query["isDrug"], out var drugFlag) && drugFlag;
                return Results.Ok(await directory.GetSuppliersAsync(supplierId, isDrug, cancellationToken));
            }).RequireAuthorization();

            reports.MapGet("/lookups/branches", async (LegacyDirectoryService directory, CancellationToken cancellationToken) =>
                Results.Ok(await directory.GetBranchesAsync(cancellationToken))).RequireAuthorization();

            reports.MapGet("/lookups/years", async (LegacyDirectoryService directory, CancellationToken cancellationToken) =>
                Results.Ok(await directory.GetYearsAsync(cancellationToken))).RequireAuthorization();

            reports.MapGet("/lookups/months", async (LegacyDirectoryService directory, CancellationToken cancellationToken) =>
                Results.Ok(await directory.GetMonthsAsync(cancellationToken))).RequireAuthorization();

            reports.MapGet("/lookups/customer-types", async (LegacyDirectoryService directory, CancellationToken cancellationToken) =>
                Results.Ok(await directory.GetCustomerTypesAsync(cancellationToken))).RequireAuthorization();

            reports.MapGet("/{reportName}/data", async (
                string reportName, HttpContext context, ClaimsPrincipal principal,
                LegacyDirectoryService directory, LegacyReportService reportService,
                CancellationToken cancellationToken) =>
            {
                var isAdmin = bool.TryParse(principal.FindFirstValue("IsAdmin"), out var adminFlag) && adminFlag;
                if (!isAdmin)
                {
                    if (!decimal.TryParse(principal.FindFirstValue("TaminKonandehSN"),
                        System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var currentSupplier))
                        return Results.Forbid();
                    var allowed = await directory.GetAccessibleReportsAsync(currentSupplier, cancellationToken);
                    if (!allowed.Contains(reportName, StringComparer.OrdinalIgnoreCase))
                        return Results.Forbid();
                }

                if (!decimal.TryParse(principal.FindFirstValue("TaminKonandehSN"),
                    System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var supplierId) ||
                    !decimal.TryParse(principal.FindFirstValue("TaminKonandehLoginSN"),
                    System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var loginId))
                    return Results.Forbid();

                if (!LegacyReportService.Supports(reportName))
                    return Results.Problem("اجرای این گزارش هنوز به API جدید منتقل نشده است.", statusCode: StatusCodes.Status501NotImplemented);

                var defaultBusinessUnit = decimal.TryParse(principal.FindFirstValue("VahedeTejariSN"),
                    System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var defaultBranch)
                    ? defaultBranch
                    : await directory.GetUserBusinessUnitAsync(loginId, cancellationToken);
                var query = context.Request.Query;
                var page = int.TryParse(query["page"], out var requestedPage) ? Math.Max(1, requestedPage) : 1;
                var pageSize = int.TryParse(query["pageSize"], out var requestedSize) ? (requestedSize == -1 ? int.MaxValue : Math.Clamp(requestedSize, 1, 500)) : 100;
                try
                {
                    var result = await reportService.ExecuteAsync(
                        reportName, supplierId, loginId, defaultBusinessUnit, isAdmin,
                        query["taminKonandehSNs"].ToString(), query["kalaSNs"].ToString(),
                        query["vahedeTejariSNs"].ToString(), query["sals"].ToString(),
                        query["mahs"].ToString(), int.TryParse(query["type"], out var reportType) ? reportType : null,
                        query["startDate"].ToString(), query["endDate"].ToString(),
                        int.TryParse(query["typeShobe"], out var typeShobe) ? typeShobe : null,
                        int.TryParse(query["typeMojoodi"], out var typeMojoodi) ? typeMojoodi : null,
                        int.TryParse(query["factorDateIsChecked"], out var factorDateIsChecked) ? factorDateIsChecked : null,
                        int.TryParse(query["typeRooz"], out var typeRooz) ? typeRooz : null,
                        bool.TryParse(query["showWithCustomersInfo"], out var showWithCustomersInfo) ? showWithCustomersInfo : null,
                        query["noeAsnafSNs"].ToString(), query["kalaNOs"].ToString(), query["tarikh"].ToString(),
                        page, pageSize, cancellationToken);
                    return Results.Ok(result);
                }
                catch (UnauthorizedAccessException ex)
                {
                    return Results.Problem(ex.Message, statusCode: StatusCodes.Status403Forbidden);
                }
                catch (ArgumentException ex)
                {
                    return Results.BadRequest(new { message = ex.Message });
                }
                catch (Exception ex)
                {
                    logger.LogError(ex, "Legacy report {ReportName} execution failed for user {UserName}.",
                        reportName, principal.FindFirstValue(ClaimTypes.NameIdentifier));
                    return Results.Problem("اجرای گزارش با خطای سرویس یا پایگاه داده مواجه شد. جزئیات خطا در گزارش رخدادهای سرور ثبت شده است.",
                        statusCode: StatusCodes.Status500InternalServerError);
                }
            });
        }


    }
}

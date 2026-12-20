using System.Security.Claims;
using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Supplier.Infrastructure;
using Supplier.Infrastructure.Authentication;
using Supplier.Infrastructure.Directory;
using Supplier.Infrastructure.Reports;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddScoped<LegacyAuthService>();
builder.Services.AddScoped<LegacyDirectoryService>();
builder.Services.AddScoped<LegacyReportService>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "Supplier.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        // The Vite dev proxy calls the API over HTTPS, but the browser may
        // access Vite over plain HTTP (for example http://10.0.0.1:5173).
        // SameAsRequest would then emit a Secure cookie that the browser
        // rejects on that HTTP origin. Keep dev cookies non-Secure; require
        // Secure cookies in every non-development environment.
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.None
            : CookieSecurePolicy.Always;
        options.SlidingExpiration = true;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
    policy.WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
        ?? ["http://localhost:5173"])
        .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

var app = builder.Build();
app.UseExceptionHandler();
app.UseHttpsRedirection();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
if (app.Environment.IsDevelopment()) app.MapOpenApi();
app.MapHealthChecks("/health");
app.MapGet("/", () => Results.Ok(new { name = "Supplier API", version = "1.2.0", status = "running" }))
    .WithTags("System");

var auth = app.MapGroup("/api/auth").WithTags("Authentication");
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

var reports = app.MapGroup("/api/reports").WithTags("Reports").RequireAuthorization();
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
        app.Logger.LogError(ex, "Legacy report {ReportName} execution failed for user {UserName}.",
            reportName, principal.FindFirstValue(ClaimTypes.NameIdentifier));
        return Results.Problem("اجرای گزارش با خطای سرویس یا پایگاه داده مواجه شد. جزئیات خطا در گزارش رخدادهای سرور ثبت شده است.",
            statusCode: StatusCodes.Status500InternalServerError);
    }
});

var admin = app.MapGroup("/api/admin").WithTags("System Management")
    .RequireAuthorization(policy => policy.RequireAssertion(context =>
        bool.TryParse(context.User.FindFirstValue("IsAdmin"), out var isAdmin) && isAdmin));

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


admin.MapGet("/lookups/suppliers", async (LegacyDirectoryService directory, CancellationToken ct) =>
    Results.Ok(await directory.GetAllSuppliersForAdminAsync(ct)));

admin.MapPost("/users", async (CreateLegacyUserRequest request, LegacyDirectoryService directory, CancellationToken ct) =>
{
    if (request.SupplierId <= 0 || string.IsNullOrWhiteSpace(request.UserName) || string.IsNullOrWhiteSpace(request.Password))
        return Results.BadRequest(new { message = "تأمین‌کننده، نام کاربری و رمز عبور الزامی است." });
    try { return Results.Created($"/api/admin/users", new { taminKonandehLoginSN = await directory.CreateUserAsync(request, ct) }); }
    catch (InvalidOperationException ex) { return Results.Conflict(new { message = ex.Message }); }
});

admin.MapPut("/users/{loginId:decimal}", async (decimal loginId, UpdateLegacyUserRequest request, LegacyDirectoryService directory, CancellationToken ct) =>
{
    if (loginId <= 0 || request.SupplierId <= 0 || string.IsNullOrWhiteSpace(request.UserName))
        return Results.BadRequest(new { message = "اطلاعات کاربر معتبر نیست." });
    try { return await directory.UpdateUserAsync(loginId, request, ct) ? Results.NoContent() : Results.NotFound(); }
    catch (InvalidOperationException ex) { return Results.Conflict(new { message = ex.Message }); }
});

admin.MapDelete("/users/{loginId:decimal}", async (decimal loginId, LegacyDirectoryService directory, CancellationToken ct) =>
{
    try { return await directory.DeleteUserAsync(loginId, ct) ? Results.NoContent() : Results.NotFound(); }
    catch (SqlException) { return Results.Conflict(new { message = "این حساب به سوابق دیگری وابسته است؛ ابتدا وضعیت وابستگی‌ها را بررسی کنید." }); }
});

admin.MapPost("/access-groups", async (CreateAccessGroupRequest request, LegacyDirectoryService directory, CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.Number) || string.IsNullOrWhiteSpace(request.Title))
        return Results.BadRequest(new { message = "شماره و عنوان گروه الزامی است." });
    try { return Results.Created("/api/admin/access-groups", new { groupAccessTaminKonandehSN = await directory.CreateAccessGroupAsync(request, ct) }); }
    catch (InvalidOperationException ex) { return Results.Conflict(new { message = ex.Message }); }
});

admin.MapPut("/access-groups/{groupId:decimal}", async (decimal groupId, UpdateAccessGroupRequest request, LegacyDirectoryService directory, CancellationToken ct) =>
    await directory.UpdateAccessGroupAsync(groupId, request, ct) ? Results.NoContent() : Results.NotFound());

admin.MapDelete("/access-groups/{groupId:decimal}", async (decimal groupId, LegacyDirectoryService directory, CancellationToken ct) =>
{
    try
    {
        return await directory.DeleteAccessGroupAsync(groupId, ct) ? Results.NoContent() :
            Results.Conflict(new { message = "گروه وجود ندارد یا هنوز گزارش/عضو وابسته دارد." });
    }
    catch (SqlException)
    {
        return Results.Conflict(new { message = "به دلیل وجود وابستگی در جداول دیگر، حذف گروه امکان‌پذیر نیست." });
    }
});

admin.MapPut("/access-groups/{groupId:decimal}/reports", async (decimal groupId, GroupReportsRequest request, LegacyDirectoryService directory, CancellationToken ct) =>
    request.ReportNames is null ? Results.BadRequest() :
    await directory.SetGroupReportsAsync(groupId, request.ReportNames, ct) ? Results.NoContent() : Results.NotFound());


app.Run();

public sealed record LoginRequest(string UserName, string Password);
public sealed record AccessGroupAssignmentRequest(IReadOnlyList<decimal> GroupIds);
public sealed record GroupReportsRequest(IReadOnlyList<string> ReportNames);
public partial class Program { }

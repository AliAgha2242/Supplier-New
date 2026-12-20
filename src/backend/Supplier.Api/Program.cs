using System.Security.Claims;
using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Supplier.Api;
using Supplier.Infrastructure;
using Supplier.Infrastructure.Authentication;
using Supplier.Infrastructure.Directory;
using Supplier.Infrastructure.Reports;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddInitServices();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "Supplier.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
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
var reports = app.MapGroup("/api/reports").WithTags("Reports").RequireAuthorization();
var admin = app.MapGroup("/api/admin").WithTags("System Management")
    .RequireAuthorization(policy => policy.RequireAssertion(context =>
        bool.TryParse(context.User.FindFirstValue("IsAdmin"), out var isAdmin) && isAdmin));

app.AddAuthRouhteGroup(auth);
app.AddReportsRouhteGroup(reports,app.Logger);
app.AddAdminRouhteGroup(admin);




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

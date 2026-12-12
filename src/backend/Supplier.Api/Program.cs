using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Supplier.Infrastructure;
using Supplier.Infrastructure.Authentication;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddScoped<LegacyAuthService>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "Supplier.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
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
app.MapGet("/", () => Results.Ok(new { name = "Supplier API", version = "1.0.0", status = "running" }))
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
        new(ClaimTypes.Name, user.TaminKonandehDs),
        new("TaminKonandehSN", user.TaminKonandehSN.ToString(System.Globalization.CultureInfo.InvariantCulture)),
        new("TaminKonandehLoginSN", user.TaminKonandehLoginSN.ToString(System.Globalization.CultureInfo.InvariantCulture)),
        new("IsAdmin", (user.IsAdmin ?? false).ToString())
    };
    if (user.IsAdmin == true) claims.Add(new Claim(ClaimTypes.Role, "admin"));

    await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
        new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme)));
    await service.RecordEventAsync(user.UserName, "Login", cancellationToken);

    return Results.Ok(new
    {
        userName = user.UserName,
        displayName = user.TaminKonandehDs,
        taminKonandehSN = user.TaminKonandehSN,
        isAdmin = user.IsAdmin ?? false
    });
}).AllowAnonymous();

auth.MapGet("/me", (ClaimsPrincipal principal) =>
{
    var userName = principal.Identity?.Name;
    if (string.IsNullOrWhiteSpace(userName)) userName = principal.FindFirstValue(ClaimTypes.NameIdentifier);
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

app.Run();

public sealed record LoginRequest(string UserName, string Password);
public partial class Program { }

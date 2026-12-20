using System.Security.Claims;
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



app.Run();

public sealed record LoginRequest(string UserName, string Password);
public sealed record AccessGroupAssignmentRequest(IReadOnlyList<decimal> GroupIds);
public partial class Program { }

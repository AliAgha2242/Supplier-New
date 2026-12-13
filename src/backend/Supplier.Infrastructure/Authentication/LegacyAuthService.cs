using System.Data;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace Supplier.Infrastructure.Authentication;

public sealed record LegacyUser(
    decimal TaminKonandehLoginSN,
    decimal TaminKonandehSN,
    string TaminKonandehDs,
    string UserName,
    bool? IsAdmin,
    bool UserStatus,
    decimal? VahedeTejariSN);

public sealed class LegacyAuthService(IConfiguration configuration)
{
    private const string LoginSql = """
        SELECT TaminKonandehLoginSN,
               TaminKonandehDs,
               TaminKonandehSN,
               UserName,
               FlagAdmin AS IsAdmin,
               UserStatus,
               VahedeTejariSN
        FROM dbo.Vw_wrpTaminKonandehLogin
        WHERE UserName = @UserName AND Password = @Password;
        """;

    private string ConnectionString =>
        configuration.GetConnectionString("Supplier")
        ?? throw new InvalidOperationException("ConnectionStrings:Supplier is not configured.");

    public async Task<LegacyUser?> LoginAsync(string userName, string password, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        return await connection.QuerySingleOrDefaultAsync<LegacyUser>(
            new CommandDefinition(LoginSql, new { UserName = userName, Password = password },
                cancellationToken: cancellationToken));
    }

    public async Task RecordEventAsync(string userName, string eventDescription, CancellationToken cancellationToken)
    {
        try
        {
            await using var connection = new SqlConnection(ConnectionString);
            await connection.ExecuteAsync(new CommandDefinition(
                "dbo.FillLogEvents",
                new { UserName = userName, EventDescription = eventDescription },
                commandType: CommandType.StoredProcedure,
                cancellationToken: cancellationToken));
        }
        catch
        {
            // The legacy application also treats audit logging as best-effort.
        }
    }
}

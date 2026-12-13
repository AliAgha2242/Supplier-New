using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace Supplier.Infrastructure.Directory;

public sealed record LegacyUserSummary(
    decimal TaminKonandehLoginSN,
    decimal TaminKonandehSN,
    string? TaminKonandehDs,
    string UserName,
    bool? IsAdmin,
    bool? UserStatus,
    string? TaminKonandehNo,
    decimal? VahedeTejariSN);

public sealed record LegacyAccessGroup(
    decimal GroupAccessTaminKonandehSN,
    string? GroupAccessTaminKonandehNO,
    string? GroupAccessTaminKonandehDS,
    IReadOnlyList<string> Reports,
    IReadOnlyList<decimal> UserIds);

public sealed record AccessGroupRow(
    decimal GroupAccessTaminKonandehSN,
    string? GroupAccessTaminKonandehNO,
    string? GroupAccessTaminKonandehDS,
    string? ReportName,
    decimal? TaminKonandehSN);

public sealed class LegacyDirectoryService(IConfiguration configuration)
{
    private string ConnectionString =>
        configuration.GetConnectionString("Supplier")
        ?? throw new InvalidOperationException("ConnectionStrings:Supplier is not configured.");

    public async Task<IReadOnlyList<string>> GetAccessibleReportsAsync(
        decimal taminKonandehSN, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT DISTINCT r.ReportName
            FROM dbo.TblDetailAccessReport AS r
            INNER JOIN dbo.TblDetailAccessTaminKonandeh AS a
                ON a.GroupAccessTaminKonandehSN = r.GroupAccessTaminKonandehSN
            WHERE a.TaminKonandehSN = @TaminKonandehSN
            ORDER BY r.ReportName;
            """;
        await using var connection = new SqlConnection(ConnectionString);
        var reports = await connection.QueryAsync<string>(
            new CommandDefinition(sql, new { TaminKonandehSN = taminKonandehSN },
                cancellationToken: cancellationToken));
        return reports.AsList();
    }

    public async Task<IReadOnlyList<LegacyUserSummary>> GetUsersAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT TaminKonandehLoginSN,
                   TaminKonandehSN,
                   TaminKonandehDs,
                   UserName,
                   FlagAdmin AS IsAdmin,
                   UserStatus,
                   TaminKonandehNo,
                   VahedeTejariSN
            FROM dbo.Vw_wrpTaminKonandehLogin
            ORDER BY TaminKonandehDs, UserName;
            """;
        await using var connection = new SqlConnection(ConnectionString);
        var users = await connection.QueryAsync<LegacyUserSummary>(
            new CommandDefinition(sql, cancellationToken: cancellationToken));
        return users.AsList();
    }

    public async Task<IReadOnlyList<LegacyAccessGroup>> GetAccessGroupsAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT g.GroupAccessTaminKonandehSN,
                   g.GroupAccessTaminKonandehNO,
                   g.GroupAccessTaminKonandehDS,
                   r.ReportName,
                   a.TaminKonandehSN
            FROM dbo.TblGroupAccessTaminKonandeh AS g
            LEFT JOIN dbo.TblDetailAccessReport AS r
                ON r.GroupAccessTaminKonandehSN = g.GroupAccessTaminKonandehSN
            LEFT JOIN dbo.TblDetailAccessTaminKonandeh AS a
                ON a.GroupAccessTaminKonandehSN = g.GroupAccessTaminKonandehSN
            ORDER BY g.GroupAccessTaminKonandehDS, r.ReportName;
            """;
        await using var connection = new SqlConnection(ConnectionString);
        var rows = await connection.QueryAsync<AccessGroupRow>(
            new CommandDefinition(sql, cancellationToken: cancellationToken));

        return rows.GroupBy(x => x.GroupAccessTaminKonandehSN)
            .Select(group =>
            {
                var first = group.First();
                return new LegacyAccessGroup(
                    first.GroupAccessTaminKonandehSN,
                    first.GroupAccessTaminKonandehNO,
                    first.GroupAccessTaminKonandehDS,
                    group.Where(x => !string.IsNullOrWhiteSpace(x.ReportName))
                        .Select(x => x.ReportName!).Distinct(StringComparer.OrdinalIgnoreCase).ToArray(),
                    group.Where(x => x.TaminKonandehSN.HasValue)
                        .Select(x => x.TaminKonandehSN!.Value).Distinct().ToArray());
            }).ToArray();
    }
}

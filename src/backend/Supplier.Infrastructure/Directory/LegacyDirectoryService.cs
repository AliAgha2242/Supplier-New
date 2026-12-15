using System.Data;
using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace Supplier.Infrastructure.Directory;

public sealed record LegacyLookupOption(string Id, string Title);
public sealed record LegacySupplierLookup(decimal? TaminKonandehSN, string? TaminKonandehDs);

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

    public async Task<IReadOnlyList<string>> GetAllReportsAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT DISTINCT ReportName
            FROM dbo.TblDetailAccessReport
            WHERE NULLIF(LTRIM(RTRIM(ReportName)), '') IS NOT NULL
            ORDER BY ReportName;
            """;
        await using var connection = new SqlConnection(ConnectionString);
        var reports = await connection.QueryAsync<string>(
            new CommandDefinition(sql, cancellationToken: cancellationToken));
        var legacyCatalogue = new[]
        {
            "ForooshMojoodiShoab", "ForooshMojoodiKala", "ForooshMojoodiKalaShoab",
            "ForooshMojoodiKalaShoabMahanehNew", "RavandForooshNew",
            "AmalkardeKalaeeyMoshtariyan", "AmalkardeKalaeeyMoshtariyan_Address",
            "ForooshPakhshKala", "TaminMojoodiWebService", "TaminForooshWebService",
            "ForooshkhalesMojoodi", "ForooshWebService",
            "TaghirNerkhWebService", "ForooshMojodi_Codegeneric", "VazyateEnghezayeKala",
            "ZamaneBeroozResani", "MojoodiTaminkonandeganParsdaroo", "ForooshTaminkonandehgan"
        };
        return reports.Concat(legacyCatalogue)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderBy(name => name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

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


    public async Task<IReadOnlyList<LegacyLookupOption>> GetSuppliersAsync(
        decimal supplierId, bool isDrug, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        var procedure = isDrug ? "GetTaminKonandeh_Daroo" : "GetTaminKonandeh";
        var rows = await connection.QueryAsync<LegacySupplierLookup>(
            new CommandDefinition(procedure, new { TaminKonandehSN = (decimal?)supplierId },
                commandType: CommandType.StoredProcedure, cancellationToken: cancellationToken));
        return rows.OrderBy(row => row.TaminKonandehSN).Select(row => new LegacyLookupOption(
            row.TaminKonandehSN?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "",
            row.TaminKonandehDs ?? "")).ToArray();
    }

    public async Task<decimal?> GetUserBusinessUnitAsync(decimal loginId, CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT TOP (1) VahedeTejariSN
            FROM dbo.Vw_wrpTaminKonandehLogin
            WHERE TaminKonandehLoginSN = @LoginId;
            """;
        await using var connection = new SqlConnection(ConnectionString);
        return await connection.QuerySingleOrDefaultAsync<decimal?>(
            new CommandDefinition(sql, new { LoginId = loginId }, cancellationToken: cancellationToken));
    }

    public async Task<IReadOnlyList<LegacyLookupOption>> GetBranchesAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT Cast(VahedeTejariSN as varchar) AS Id,
                   REPLACE(VahedeTejariDs, N'ي', N'ی') AS Title
            FROM dbo.Vw_wrpShoabeGhasem
            ORDER BY VahedeTejariDs;
            """;
        IEnumerable<LegacyLookupOption> rows;
        await using var connection = new SqlConnection(ConnectionString);
        try
        {
             rows = await connection.QueryAsync<LegacyLookupOption>(
                new CommandDefinition(sql, cancellationToken: cancellationToken));

        }
        catch (Exception ex)
        {

            throw;
        }
        return rows.AsList();
    }

    public async Task<IReadOnlyList<LegacyLookupOption>> GetYearsAsync(CancellationToken cancellationToken)
    {
        const string sql = "SELECT Cast(SalCode as varchar) AS Id, SalDs AS Title FROM dbo.rpSal ORDER BY SalCode DESC;";
        await using var connection = new SqlConnection(ConnectionString);
        var rows = await connection.QueryAsync<LegacyLookupOption>(
            new CommandDefinition(sql, cancellationToken: cancellationToken));
        return rows.AsList();
    }

    public async Task<IReadOnlyList<LegacyLookupOption>> GetMonthsAsync(CancellationToken cancellationToken)
    {
        const string sql = "SELECT Cast(MahCode as varchar) AS Id, MahDs AS Title FROM dbo.rpMah ORDER BY MahCode;";
        await using var connection = new SqlConnection(ConnectionString);
        var rows = await connection.QueryAsync<LegacyLookupOption>(
            new CommandDefinition(sql, cancellationToken: cancellationToken));
        return rows.AsList();
    }

    public async Task<IReadOnlyList<LegacyLookupOption>> GetCustomerTypesAsync(CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT Cast(NoeAsnafSN as varchar) AS Id, NoeAsnafDs AS Title
            FROM dbo.Vw_wrpNoeAsnaf
            ORDER BY NoeAsnafSN;
            """;
        await using var connection = new SqlConnection(ConnectionString);
        var rows = await connection.QueryAsync<LegacyLookupOption>(
            new CommandDefinition(sql, cancellationToken: cancellationToken));
        return rows.AsList();
    }

    public async Task<bool> SetUserAccessGroupsAsync(
        decimal taminKonandehSN, IReadOnlyCollection<decimal> requestedGroupIds,
        CancellationToken cancellationToken)
    {
        var groupIds = requestedGroupIds.Distinct().ToArray();
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var transaction = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);

        var userExists = await connection.ExecuteScalarAsync<int>(
            new CommandDefinition(
                "SELECT COUNT(1) FROM dbo.Vw_wrpTaminKonandehLogin WHERE TaminKonandehSN = @TaminKonandehSN;",
                new { TaminKonandehSN = taminKonandehSN }, transaction, cancellationToken: cancellationToken));
        if (userExists == 0)
        {
            await transaction.RollbackAsync(cancellationToken);
            return false;
        }

        if (groupIds.Length > 0)
        {
            var existingIds = (await connection.QueryAsync<decimal>(
                new CommandDefinition(
                    "SELECT GroupAccessTaminKonandehSN FROM dbo.TblGroupAccessTaminKonandeh WHERE GroupAccessTaminKonandehSN IN @GroupIds;",
                    new { GroupIds = groupIds }, transaction, cancellationToken: cancellationToken))).ToHashSet();
            if (existingIds.Count != groupIds.Length)
            {
                await transaction.RollbackAsync(cancellationToken);
                return false;
            }
        }

        await connection.ExecuteAsync(new CommandDefinition(
            "DELETE FROM dbo.TblDetailAccessTaminKonandeh WHERE TaminKonandehSN = @TaminKonandehSN;",
            new { TaminKonandehSN = taminKonandehSN }, transaction, cancellationToken: cancellationToken));

        foreach (var groupId in groupIds)
        {
            var nextId = await connection.ExecuteScalarAsync<decimal>(
                new CommandDefinition(
                    "SELECT ISNULL(MAX(DetailAccessTaminKonandehSN), 0) + 1 FROM dbo.TblDetailAccessTaminKonandeh WITH (UPDLOCK, HOLDLOCK);",
                    transaction: transaction, cancellationToken: cancellationToken));
            await connection.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO dbo.TblDetailAccessTaminKonandeh
                    (DetailAccessTaminKonandehSN, GroupAccessTaminKonandehSN, TaminKonandehSN)
                VALUES (@DetailAccessTaminKonandehSN, @GroupAccessTaminKonandehSN, @TaminKonandehSN);
                """,
                new { DetailAccessTaminKonandehSN = nextId, GroupAccessTaminKonandehSN = groupId, TaminKonandehSN = taminKonandehSN },
                transaction, cancellationToken: cancellationToken));
        }

        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}

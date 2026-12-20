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

    // Legacy tables do not use IDENTITY. Generate keys under SERIALIZABLE
    // transactions with UPDLOCK/HOLDLOCK to avoid concurrent MAX()+1 collisions.
    private static async Task<decimal> NextIdAsync(
        SqlConnection connection, System.Data.Common.DbTransaction transaction,
        string table, string column, CancellationToken cancellationToken)
    {
        // table/column are fixed internal constants, never user input.
        var sql = $"SELECT ISNULL(MAX([{column}]), 0) + 1 FROM dbo.[{table}] WITH (UPDLOCK, HOLDLOCK);";
        return await connection.ExecuteScalarAsync<decimal>(
            new CommandDefinition(sql, transaction: transaction, cancellationToken: cancellationToken));
    }

    public async Task<IReadOnlyList<LegacyLookupOption>> GetAllSuppliersForAdminAsync(CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        var rows = await connection.QueryAsync<LegacySupplierLookup>(
            new CommandDefinition("GetTaminKonandeh", new { TaminKonandehSN = (decimal?)null },
                commandType: CommandType.StoredProcedure, cancellationToken: cancellationToken));
        return rows.OrderBy(x => x.TaminKonandehSN).Select(x => new LegacyLookupOption(
            x.TaminKonandehSN?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "",
            x.TaminKonandehDs ?? "")).ToArray();
    }

    public async Task<decimal> CreateUserAsync(CreateLegacyUserRequest request, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var duplicate = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM dbo.wrpTaminKonandehLogin WITH (UPDLOCK, HOLDLOCK) WHERE UserName=@UserName;",
            new { request.UserName }, tx, cancellationToken: cancellationToken));
        if (duplicate > 0) throw new InvalidOperationException("این نام کاربری قبلاً ثبت شده است.");
        var id = await NextIdAsync(connection, tx, "wrpTaminKonandehLogin", "TaminKonandehLoginSN", cancellationToken);
        await connection.ExecuteAsync(new CommandDefinition("""
            INSERT dbo.wrpTaminKonandehLogin
                (TaminKonandehLoginSN,TaminKonandehSN,UserName,Password,LPasswordTag,FlagAdmin,
                 PasswordEn,UserType,OperatorName,Tel,LastEdit,SpecialUser,ShowVazn,ApiHash,UserStatus)
            VALUES
                (@Id,@SupplierId,@UserName,@Password,0,@IsAdmin,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,@UserStatus);
            """, new { Id=id, request.SupplierId, request.UserName, request.Password,
                request.IsAdmin, request.UserStatus }, tx, cancellationToken: cancellationToken));
        await tx.CommitAsync(cancellationToken);
        return id;
    }

    public async Task<bool> UpdateUserAsync(decimal loginId, UpdateLegacyUserRequest request, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var exists = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM dbo.wrpTaminKonandehLogin WITH (UPDLOCK,HOLDLOCK) WHERE TaminKonandehLoginSN=@loginId;",
            new { loginId }, tx, cancellationToken: cancellationToken));
        if (exists == 0) return false;
        var duplicate = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM dbo.wrpTaminKonandehLogin WHERE UserName=@UserName AND TaminKonandehLoginSN<>@loginId;",
            new { request.UserName, loginId }, tx, cancellationToken: cancellationToken));
        if (duplicate > 0) throw new InvalidOperationException("این نام کاربری قبلاً ثبت شده است.");
        var sql = """
            UPDATE dbo.wrpTaminKonandehLogin
            SET TaminKonandehSN=@SupplierId, UserName=@UserName,
                FlagAdmin=@IsAdmin, UserStatus=@UserStatus,
                Password=CASE WHEN @Password IS NULL OR @Password='' THEN Password ELSE @Password END,
                PasswordEn=NULL
            WHERE TaminKonandehLoginSN=@loginId;
            """;
        await connection.ExecuteAsync(new CommandDefinition(sql, new { loginId, request.SupplierId,
            request.UserName, request.Password, request.IsAdmin, request.UserStatus }, tx,
            cancellationToken: cancellationToken));
        await tx.CommitAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteUserAsync(decimal loginId, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        var affected = await connection.ExecuteAsync(new CommandDefinition(
            "DELETE FROM dbo.wrpTaminKonandehLogin WHERE TaminKonandehLoginSN=@loginId;",
            new { loginId }, cancellationToken: cancellationToken));
        return affected > 0;
    }

    public async Task<decimal> CreateAccessGroupAsync(CreateAccessGroupRequest request, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var duplicate = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM dbo.TblGroupAccessTaminKonandeh WITH (UPDLOCK,HOLDLOCK) WHERE GroupAccessTaminKonandehNO=@Number;",
            new { request.Number }, tx, cancellationToken: cancellationToken));
        if (duplicate > 0) throw new InvalidOperationException("شماره گروه تکراری است.");
        var id = await NextIdAsync(connection, tx, "TblGroupAccessTaminKonandeh", "GroupAccessTaminKonandehSN", cancellationToken);
        await connection.ExecuteAsync(new CommandDefinition("""
            INSERT dbo.TblGroupAccessTaminKonandeh
                (GroupAccessTaminKonandehSN,GroupAccessTaminKonandehNO,GroupAccessTaminKonandehDS)
            VALUES (@Id,@Number,@Title);
            """, new { Id=id, request.Number, request.Title }, tx, cancellationToken: cancellationToken));
        await tx.CommitAsync(cancellationToken);
        return id;
    }

    public async Task<bool> UpdateAccessGroupAsync(decimal groupId, UpdateAccessGroupRequest request, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        var affected = await connection.ExecuteAsync(new CommandDefinition("""
            UPDATE dbo.TblGroupAccessTaminKonandeh
            SET GroupAccessTaminKonandehNO=@Number, GroupAccessTaminKonandehDS=@Title
            WHERE GroupAccessTaminKonandehSN=@groupId;
            """, new { groupId, request.Number, request.Title }, cancellationToken: cancellationToken));
        return affected > 0;
    }

    public async Task<bool> DeleteAccessGroupAsync(decimal groupId, CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var referenced = await connection.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT
              (SELECT COUNT(1) FROM dbo.TblDetailAccessReport WHERE GroupAccessTaminKonandehSN=@groupId) +
              (SELECT COUNT(1) FROM dbo.TblDetailAccessTaminKonandeh WHERE GroupAccessTaminKonandehSN=@groupId);
            """, new { groupId }, tx, cancellationToken: cancellationToken));
        if (referenced > 0) return false;
        var affected = await connection.ExecuteAsync(new CommandDefinition(
            "DELETE dbo.TblGroupAccessTaminKonandeh WHERE GroupAccessTaminKonandehSN=@groupId;",
            new { groupId }, tx, cancellationToken: cancellationToken));
        await tx.CommitAsync(cancellationToken);
        return affected > 0;
    }

    public async Task<bool> SetGroupReportsAsync(decimal groupId, IReadOnlyCollection<string> reportNames, CancellationToken cancellationToken)
    {
        var names = reportNames.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var tx = await connection.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
        var exists = await connection.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(1) FROM dbo.TblGroupAccessTaminKonandeh WHERE GroupAccessTaminKonandehSN=@groupId;",
            new { groupId }, tx, cancellationToken: cancellationToken));
        if (exists == 0) return false;
        await connection.ExecuteAsync(new CommandDefinition(
            "DELETE dbo.TblDetailAccessReport WHERE GroupAccessTaminKonandehSN=@groupId;",
            new { groupId }, tx, cancellationToken: cancellationToken));
        foreach (var name in names)
        {
            var id = await NextIdAsync(connection, tx, "TblDetailAccessReport", "DetailAccessReportSN", cancellationToken);
            await connection.ExecuteAsync(new CommandDefinition("""
                INSERT dbo.TblDetailAccessReport(DetailAccessReportSN,GroupAccessTaminKonandehSN,ReportName)
                VALUES(@id,@groupId,@name);
                """, new { id, groupId, name }, tx, cancellationToken: cancellationToken));
        }
        await tx.CommitAsync(cancellationToken);
        return true;
    }
}

public sealed record CreateLegacyUserRequest(decimal SupplierId, string UserName, string Password, bool IsAdmin, bool UserStatus);
public sealed record UpdateLegacyUserRequest(decimal SupplierId, string UserName, string? Password, bool IsAdmin, bool UserStatus);
public sealed record CreateAccessGroupRequest(string Number, string Title);
public sealed record UpdateAccessGroupRequest(string Number, string Title);

using Dapper;
using Microsoft.Data.SqlClient;

namespace Supplier.Infrastructure.Reports;

public sealed record LegacyReportPage(IReadOnlyList<IDictionary<string, object?>> Rows, int Total, int Page, int PageSize);

public sealed class LegacyReportService(IConfiguration configuration)
{
    private string ConnectionString =>
        configuration.GetConnectionString("Supplier")
        ?? throw new InvalidOperationException("ConnectionStrings:Supplier is not configured.");

    private static readonly IReadOnlyDictionary<string, string> Procedures =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["ForooshMojoodiShoab"] = "wrpSPR_AmalkardeShoabTaminKonandehKhas_NEW2",
            ["ForooshMojoodiKala"] = "wrpSPR_AmalkardeShoabTaminKonandehKhasKala2",
            ["ForooshMojoodiKalaShoab"] = "wrpSPR_AmalkardeTaminKonandehKhas_NEW2",
            ["ForooshMojoodiKalaShoabMahanehNew"] = "GetAmareChardahMahaneh2"
        };

    public static bool Supports(string reportName) => Procedures.ContainsKey(reportName);

    public async Task<LegacyReportPage> ExecuteAsync(
        string reportName,
        decimal supplierId,
        decimal loginId,
        bool isAdmin,
        string? requestedSupplierIds,
        string? productIds,
        string? businessUnitIds,
        string? years,
        string? months,
        int? type,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        if (!Procedures.TryGetValue(reportName, out var procedure))
            throw new KeyNotFoundException("اجرای این گزارش هنوز به API جدید منتقل نشده است.");

        await using var connection = new SqlConnection(ConnectionString);
        var supplierIds = await ResolveSupplierScopeAsync(
            connection, supplierId, isAdmin, requestedSupplierIds, cancellationToken);

        var parameters = new DynamicParameters();
        parameters.Add("TaminKonandeSN", supplierIds);
        parameters.Add("TaminKonandehLoginSN", loginId);

        switch (reportName)
        {
            case "ForooshMojoodiShoab":
                parameters.Add("VahedeTejariSN", businessUnitIds);
                break;
            case "ForooshMojoodiKala":
                parameters.Add("KalaSN", productIds);
                break;
            case "ForooshMojoodiKalaShoab":
                parameters.Add("VahedeTejariSN", businessUnitIds);
                parameters.Add("KalaSN", productIds);
                break;
            case "ForooshMojoodiKalaShoabMahanehNew":
                parameters.Add("Sal", years);
                parameters.Add("Mah", months);
                parameters.Add("VahedeTejariSn", businessUnitIds);
                parameters.Add("Type", type);
                break;
        }

        var result = await connection.QueryAsync(
            new CommandDefinition(procedure, parameters, commandType: System.Data.CommandType.StoredProcedure,
                commandTimeout: 500, cancellationToken: cancellationToken));

        var allRows = result.Select(row =>
            (IDictionary<string, object?>)(IDictionary<string, object>)row).ToList();
        var total = allRows.Count;
        var rows = allRows.Skip((page - 1) * pageSize).Take(pageSize).ToArray();
        return new LegacyReportPage(rows, total, page, pageSize);
    }

    private static async Task<string> ResolveSupplierScopeAsync(
        SqlConnection connection,
        decimal supplierId,
        bool isAdmin,
        string? requestedSupplierIds,
        CancellationToken cancellationToken)
    {
        if (isAdmin)
            return string.IsNullOrWhiteSpace(requestedSupplierIds) ? string.Empty : requestedSupplierIds;

        var permitted = (await connection.QueryAsync<decimal>(
            new CommandDefinition("GetTaminKonandeh",
                new { TaminKonandehSN = supplierId },
                commandType: System.Data.CommandType.StoredProcedure,
                cancellationToken: cancellationToken))).Append(supplierId).Distinct().ToHashSet();

        if (permitted.Count == 0)
            throw new UnauthorizedAccessException("برای این حساب تأمین‌کننده‌ای تعریف نشده است.");

        if (string.IsNullOrWhiteSpace(requestedSupplierIds))
            return string.Join(",", permitted);

        var requested = requestedSupplierIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(value => decimal.TryParse(value, System.Globalization.NumberStyles.Number,
                System.Globalization.CultureInfo.InvariantCulture, out var id) ? (decimal?)id : null)
            .Where(value => value.HasValue).Select(value => value!.Value).Distinct().ToArray();

        var selected = requested.Where(permitted.Contains).ToArray();
        if (selected.Length == 0)
            throw new UnauthorizedAccessException("به تأمین‌کننده انتخاب‌شده دسترسی ندارید.");

        return string.Join(",", selected);
    }
}

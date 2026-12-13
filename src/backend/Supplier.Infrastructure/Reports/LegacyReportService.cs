using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;

namespace Supplier.Infrastructure.Reports;

public sealed record LegacyReportPage(IReadOnlyList<IDictionary<string, object?>> Rows, int Total, int Page, int PageSize);
public sealed record LegacyProductOption(string KalaSN, string KalaDs);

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
            ["ForooshMojoodiKalaShoabMahanehNew"] = "GetAmareChardahMahaneh2",
            ["RavandForooshNew"] = "_rpSPG_RavandeForoosh",
            ["AmalkardeKalaeeyMoshtariyan_Address"] = "GetAmalkardeKalaeeyMoshtariyan_New",
            ["ForooshTaminkonandehgan"] = "WrpSpr_GetForooshDarkhast",
            ["ForooshMojodi_Codegeneric"] = "wrpSPR_ForooshMojodi_Codegeneric",
            ["VazyateEnghezayeKala"] = "SPG_VazyateEnghezayeKala",
            ["ForooshPakhshKala"] = "SP_ForooshPakhshKala",
            ["TaminMojoodiWebService"] = "SP_TaminMojoodiWebService",
            ["TaminForooshWebService"] = "SP_ForooshForTaminKonandeh_WS",
            ["ForooshWebService"] = "SP_ForooshForTaminKonandeh_WS",
            ["TaghirNerkhWebService"] = "SP_TaghirNerkhWebService",
            ["ForooshkhalesMojoodi"] = "_rpSpG_GetForooshMojoodi_ForWS",
            ["AmalkardeKalaeeyMoshtariyan"] = "GetAmalkardeKalaeeyMoshtariyan_New"
        };

    private static readonly IReadOnlyDictionary<string, string> TextQueries =
        new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["ZamaneBeroozResani"] = "SELECT * FROM Vw_TimeRecord ORDER BY CAST(REPLACE(LastDate, '/', '') AS int) DESC, CAST(REPLACE(LastTime, ':', '') AS int) DESC",
            ["MojoodiTaminkonandeganParsdaroo"] = "SELECT * FROM tblMojoodiParsDaroo"
        };

    public static bool Supports(string reportName) => Procedures.ContainsKey(reportName) || TextQueries.ContainsKey(reportName);

    public async Task<IReadOnlyList<LegacyProductOption>> GetProductsAsync(
        decimal supplierId, bool isAdmin, string? requestedSupplierIds, bool byKalaNo,
        CancellationToken cancellationToken)
    {
        await using var connection = new SqlConnection(ConnectionString);
        var supplierIds = await ResolveSupplierScopeAsync(
            connection, supplierId, isAdmin, requestedSupplierIds, cancellationToken);
        const string sql = """
            SELECT CASE WHEN @ByKalaNo = 1 THEN CAST(KalaNO AS varchar(50))
                        ELSE CAST(KalaSN AS varchar(50)) END AS KalaSN,
                   REPLACE(KalaDs, N'ي', N'ی') + N'---' + KalaNO AS KalaDs
            FROM dbo.wrpKalaTaminKonandehForoosh
            WHERE ISNULL(@TaminKonandeSNs, '') = ''
               OR TaminKonandeSN IN (SELECT col1 FROM dbo.StrToTable(@TaminKonandeSNs))
            ORDER BY KalaDs;
            """;
        var rows = await connection.QueryAsync<LegacyProductOption>(
            new CommandDefinition(sql, new { TaminKonandeSNs = supplierIds, ByKalaNo = byKalaNo },
                cancellationToken: cancellationToken));
        return rows.AsList();
    }

    public async Task<LegacyReportPage> ExecuteAsync(
        string reportName,
        decimal supplierId,
        decimal loginId,
        decimal? defaultVahedeTejariSN,
        bool isAdmin,
        string? requestedSupplierIds,
        string? productIds,
        string? businessUnitIds,
        string? years,
        string? months,
        int? type,
        string? startDate,
        string? endDate,
        int? typeShobe,
        int? typeMojoodi,
        int? factorDateIsChecked,
        int? typeRooz,
        bool? showWithCustomersInfo,
        string? noeAsnafSNs,
        string? kalaNOs,
        string? tarikh,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var isProcedure = Procedures.TryGetValue(reportName, out var procedure);
        if (!isProcedure && !TextQueries.TryGetValue(reportName, out procedure))
            throw new KeyNotFoundException("اجرای این گزارش هنوز به API جدید منتقل نشده است.");
        reportName = Procedures.Keys.Concat(TextQueries.Keys)
            .First(name => string.Equals(name, reportName, StringComparison.OrdinalIgnoreCase));

        await using var connection = new SqlConnection(ConnectionString);
        if (string.Equals(reportName, "RavandForooshNew", StringComparison.OrdinalIgnoreCase) && factorDateIsChecked == 0)
            procedure = "_rpSPG_RavandeForooshByDateDarkhast";

        var supplierIds = await ResolveSupplierScopeAsync(
            connection, supplierId, isAdmin, requestedSupplierIds, cancellationToken);

        var defaultStart = string.Equals(reportName, "RavandForooshNew", StringComparison.OrdinalIgnoreCase)
            ? PersianMonthStart(DateTime.Today)
            : PersianDate(DateTime.Today.AddDays(-30));
        startDate = NormalizePersianDate(startDate, defaultStart);
        endDate = NormalizePersianDate(endDate, PersianDate(DateTime.Today));
        tarikh = NormalizePersianDate(tarikh, PersianDate(DateTime.Today.AddDays(-30)));
        if (DateOnly.TryParseExact(startDate, "yyyyMMdd", System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out var parsedStart) &&
            DateOnly.TryParseExact(endDate, "yyyyMMdd", System.Globalization.CultureInfo.InvariantCulture,
                System.Globalization.DateTimeStyles.None, out var parsedEnd) &&
            parsedStart > parsedEnd)
            throw new ArgumentException("بازه تاریخ نامعتبر است؛ تاریخ شروع باید کوچک‌تر یا مساوی تاریخ پایان باشد.");

        var selectedBusinessUnits = string.IsNullOrWhiteSpace(businessUnitIds) ? null : businessUnitIds;
        var selectedProducts = string.IsNullOrWhiteSpace(productIds) ? null : productIds;
        var selectedKalaNumbers = string.IsNullOrWhiteSpace(kalaNOs) ? null : kalaNOs;
        var parameters = new DynamicParameters();
        switch (reportName)
        {
            case "RavandForooshNew":
                parameters.Add("KalaSN", selectedProducts);
                parameters.Add("VahedeTejariSN", selectedBusinessUnits);
                parameters.Add("TaminKonandehSN", supplierIds);
                parameters.Add("FromDate", startDate);
                parameters.Add("ToDate", endDate);
                parameters.Add("TypeShobe", typeShobe ?? 1);
                parameters.Add("TypeRooz", typeRooz ?? 1);
                break;
            case "ForooshMojoodiShoab":
                parameters.Add("TaminKonandeSN", supplierIds);
                parameters.Add("TaminKonandehLoginSN", loginId);
                parameters.Add("VahedeTejariSN", string.IsNullOrWhiteSpace(businessUnitIds) ? defaultVahedeTejariSN?.ToString(System.Globalization.CultureInfo.InvariantCulture) : businessUnitIds);
                break;
            case "ForooshMojoodiKala":
                parameters.Add("TaminKonandeSN", supplierIds);
                parameters.Add("TaminKonandehLoginSN", loginId);
                parameters.Add("KalaSN", selectedProducts);
                break;
            case "ForooshMojoodiKalaShoab":
                parameters.Add("TaminKonandeSN", supplierIds);
                parameters.Add("TaminKonandehLoginSN", loginId);
                parameters.Add("VahedeTejariSN", selectedBusinessUnits);
                parameters.Add("KalaSN", selectedProducts);
                break;
            case "ForooshMojoodiKalaShoabMahanehNew":
                parameters.Add("TaminKonandeSN", supplierIds);
                parameters.Add("TaminKonandehLoginSN", null);
                parameters.Add("Sal", years);
                parameters.Add("Mah", months);
                parameters.Add("VahedeTejariSn", selectedBusinessUnits);
                parameters.Add("Type", type);
                break;
            case "ForooshMojodi_Codegeneric":
                parameters.Add("TaminKonandeSN", supplierIds);
                parameters.Add("VahedeTejariSN", selectedBusinessUnits);
                parameters.Add("KalaLatinDS", selectedProducts);
                parameters.Add("Type", typeShobe ?? 0);
                parameters.Add("ShowType", typeMojoodi ?? 0);
                break;
            case "VazyateEnghezayeKala":
                parameters.Add("TaminKonandehSNs", supplierIds);
                parameters.Add("KalaSNs", selectedProducts);
                parameters.Add("VahedeTejariSNs", selectedBusinessUnits);
                break;
            case "ForooshPakhshKala":
                parameters.Add("TaminKonandehSN", supplierIds);
                parameters.Add("VahedeTejariSN", selectedBusinessUnits);
                parameters.Add("KalaSN", selectedProducts);
                parameters.Add("StartDate", startDate);
                parameters.Add("EndDate", endDate);
                break;
            case "TaminMojoodiWebService":
                parameters.Add("TaminKonandehSN", supplierIds);
                parameters.Add("VahedeTejariSN", selectedBusinessUnits);
                parameters.Add("Tarikh", tarikh);
                break;
            case "TaminForooshWebService":
            case "ForooshWebService":
                parameters.Add("TaminKonandehSN", supplierIds);
                parameters.Add("VahedeTejariSN", selectedBusinessUnits);
                parameters.Add("AzTarikh", startDate);
                parameters.Add("TaTarikh", endDate);
                parameters.Add("withoutMoshtariInfo", string.Equals(reportName, "ForooshWebService", StringComparison.OrdinalIgnoreCase) || (showWithCustomersInfo ?? false));
                break;
            case "TaghirNerkhWebService":
                parameters.Add("TaminKonandehSN", supplierIds);
                parameters.Add("AzTarikh", startDate);
                parameters.Add("TaTarikh", endDate);
                break;
            case "ForooshkhalesMojoodi":
                var firstSupplierId = supplierIds?.Split(',')[0] ?? string.Empty;
                parameters.Add("TaminkonandehSn", decimal.TryParse(firstSupplierId, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var selectedSupplier) ? selectedSupplier : supplierId);
                parameters.Add("Aztarikh", startDate);
                parameters.Add("Tatarikh", endDate);
                break;
            case "AmalkardeKalaeeyMoshtariyan":
            case "AmalkardeKalaeeyMoshtariyan_Address":
                parameters.Add("TaminKonandeSN", supplierIds);
                parameters.Add("Sal", years);
                parameters.Add("Mah", months);
                parameters.Add("NoeAsnafSN", noeAsnafSNs);
                parameters.Add("vahedeTejari", selectedBusinessUnits);
                parameters.Add("KalaNO", selectedKalaNumbers);
                break;
        }

        var result = await connection.QueryAsync(
            new CommandDefinition(procedure, parameters, commandType: isProcedure ? System.Data.CommandType.StoredProcedure : System.Data.CommandType.Text,
                commandTimeout: 500, cancellationToken: cancellationToken));

        var allRows = result.Select(row =>
            (IDictionary<string, object?>)(IDictionary<string, object>)row).ToList();
        var total = allRows.Count;
        var offset = pageSize == int.MaxValue ? 0 : (page - 1) * pageSize;
        var rows = allRows.Skip(offset).Take(pageSize).ToArray();
        return new LegacyReportPage(rows, total, page, pageSize);
    }

    private static string NormalizePersianDate(string? value, string fallback)
    {
        if (string.IsNullOrWhiteSpace(value)) return fallback;
        var normalized = value.Trim()
            .Replace('۰', '0').Replace('۱', '1').Replace('۲', '2').Replace('۳', '3').Replace('۴', '4')
            .Replace('۵', '5').Replace('۶', '6').Replace('۷', '7').Replace('۸', '8').Replace('۹', '9')
            .Replace('٠', '0').Replace('١', '1').Replace('٢', '2').Replace('٣', '3').Replace('٤', '4')
            .Replace('٥', '5').Replace('٦', '6').Replace('٧', '7').Replace('٨', '8').Replace('٩', '9');
        var digits = new string(normalized.Where(character => character >= '0' && character <= '9').ToArray());
        return digits.Length == 8 ? digits : normalized.Replace("/", "").Replace("-", "");
    }

    private static string PersianDate(DateTime date)
    {
        var calendar = new System.Globalization.PersianCalendar();
        return $"{calendar.GetYear(date):0000}{calendar.GetMonth(date):00}{calendar.GetDayOfMonth(date):00}";
    }

    private static string PersianMonthStart(DateTime date)
    {
        var calendar = new System.Globalization.PersianCalendar();
        var firstDay = calendar.ToDateTime(calendar.GetYear(date), calendar.GetMonth(date), 1, 0, 0, 0, 0);
        return PersianDate(firstDay);
    }

    private static async Task<string?> ResolveSupplierScopeAsync(
        SqlConnection connection,
        decimal supplierId,
        bool isAdmin,
        string? requestedSupplierIds,
        CancellationToken cancellationToken)
    {
        if (isAdmin)
            return string.IsNullOrWhiteSpace(requestedSupplierIds) ? null : requestedSupplierIds;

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

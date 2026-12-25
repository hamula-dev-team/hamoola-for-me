using System.Reflection;
using Hamoola.Modules.Finance.Application.Features.Treasury;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Hamoola.Modules.Finance.Application.Features.Reporting;

/// <summary>
/// Generates executive A4 Arabic (RTL) and English (LTR) PDF financial statements and reports
/// using QuestPDF with embedded Cairo TTF fonts (zero external browser process required).
/// </summary>
internal sealed class HamoolaPdfStatementRenderer
{
    private const string PrimaryHex = "#3B2878";
    private const string CopperHex = "#EF7800";
    private const string InkHex = "#14213D";
    private const string MutedHex = "#64748B";
    private const string SurfaceSubtleHex = "#F8FAFC";
    private const string BorderHex = "#E2E8F0";
    private const string SuccessHex = "#047857";
    private const string SuccessBgHex = "#ECFDF5";
    private const string DangerHex = "#B91C1C";
    private const string DangerBgHex = "#FEF2F2";
    private const string FontFamilyName = "Cairo";
    private const string WhiteHex = "#FFFFFF";

    private const string HamoolaLogoSvg =
        """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><path d="M12 2.2L20.5 7.1V16.9L12 21.8L3.5 16.9V7.1L12 2.2Z" stroke="#3B2878" stroke-width="2.1" stroke-linejoin="round"/><path d="M7.2 10.6L11.4 8.2H16.8L14.9 6.6M16.8 8.2L14.9 9.8" stroke="#14213D" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.8 15.8L11.4 13.1H17.2M17.2 13.1L14.9 11.4M17.2 13.1L14.9 14.8" stroke="#EF7800" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"/></svg>""";

    private static readonly object InitLock = new();
    private static bool _initialized;

    public HamoolaPdfStatementRenderer()
    {
        EnsureInitialized();
    }

    private static void EnsureInitialized()
    {
        if (_initialized) return;
        lock (InitLock)
        {
            if (_initialized) return;
            QuestPDF.Settings.License = LicenseType.Community;

            var asm = typeof(HamoolaPdfStatementRenderer).Assembly;
            foreach (var resName in asm.GetManifestResourceNames())
            {
                if (resName.EndsWith(".ttf", StringComparison.OrdinalIgnoreCase))
                {
                    using var stream = asm.GetManifestResourceStream(resName);
                    if (stream is not null)
                    {
                        QuestPDF.Drawing.FontManager.RegisterFontFromStream(stream);
                    }
                }
            }

            _initialized = true;
        }
    }

    public byte[] RenderUserStatementPdf(UserAccountStatementDto stmt, bool isArabic, string? generatedByLabel = null)
    {
        var title = stmt.FilterScope == "SpecificAccount"
            ? (isArabic ? "كشف حساب مالي فرعي" : "Sub-Account Financial Statement")
            : stmt.FilterScope == "SpecificProvider"
                ? (isArabic ? "كشف حركات قناة مالية" : "Provider Channel Statement")
                : (isArabic ? "كشف حساب مالي شامل" : "Official Account Statement");

        var scopeLabel = stmt.SelectedAccount is not null
            ? $"{(isArabic ? stmt.SelectedAccount.ProviderNameAr : stmt.SelectedAccount.ProviderNameEn)} — {stmt.SelectedAccount.AccountNumberOrIdentifier}"
            : stmt.SelectedProviderNameAr is not null
                ? (isArabic ? stmt.SelectedProviderNameAr : stmt.SelectedProviderNameEn ?? stmt.SelectedProviderNameAr)
                : (isArabic ? "جميع الحسابات المالية المرتبطة" : "All Linked Financial Accounts");

        var periodText = FormatPeriodRange(stmt.FromUtc, stmt.ToUtc, isArabic);

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(24);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(8.5f).FontColor(InkHex));

                page.Header().Element(c => ApplyDirection(c, isArabic)
                    .Element(d => BuildHeader(d, title, stmt.StatementReference, stmt.GeneratedAtUtc, generatedByLabel, isArabic)));

                page.Content().Element(c => ApplyDirection(c, isArabic).PaddingVertical(10).Column(col =>
                {
                    col.Spacing(10);

                    // Meta Card
                    col.Item().Border(0.75f).BorderColor(BorderHex).Background(SurfaceSubtleHex).Padding(10).Row(row =>
                    {
                        row.RelativeItem(2).Column(info =>
                        {
                            info.Item().Text(isArabic ? "صاحب الحساب" : "Account Holder").FontSize(7.5f).FontColor(MutedHex);
                            info.Item().Text(stmt.OwnerDisplayName).FontSize(10.5f).Bold();
                            if (!string.IsNullOrWhiteSpace(stmt.OwnerRoleLabel))
                                info.Item().Text(LocalizeRole(stmt.OwnerRoleLabel, isArabic)).FontSize(8f).FontColor(PrimaryHex).SemiBold();
                        });

                        row.RelativeItem(2).Column(info =>
                        {
                            info.Item().Text(isArabic ? "نطاق الكشف" : "Statement Scope").FontSize(7.5f).FontColor(MutedHex);
                            info.Item().Text(scopeLabel).FontSize(8.8f).SemiBold();
                            info.Item().Text($"{(isArabic ? "العملة" : "Currency")}: {stmt.CurrencyCode}").FontSize(8f).FontColor(MutedHex);
                        });

                        row.RelativeItem(1.5f).Column(info =>
                        {
                            info.Item().Text(isArabic ? "الفترة الزمنية" : "Period").FontSize(7.5f).FontColor(MutedHex);
                            info.Item().Text(periodText).FontSize(8.5f).SemiBold();
                        });
                    });

                    // 4 Summary KPI Boxes
                    var isChannelScoped = stmt.FilterScope != "AllAccounts";
                    col.Item().Row(row =>
                    {
                        row.Spacing(6);
                        SummaryBox(row, isArabic ? "الرصيد قبل الفترة" : "Opening Balance", FormatMoney(stmt.OpeningBalanceBeforePeriod, stmt.CurrencyCode), InkHex, SurfaceSubtleHex);
                        SummaryBox(row, isArabic ? "إجمالي الوارد (+)" : "Total Inflow (+)", $"+{FormatMoney(stmt.PeriodInflowTotal, stmt.CurrencyCode)}", SuccessHex, SuccessBgHex);
                        SummaryBox(row, isArabic ? "إجمالي الصادر (-)" : "Total Outflow (-)", $"-{FormatMoney(stmt.PeriodOutflowTotal, stmt.CurrencyCode)}", DangerHex, DangerBgHex);
                        SummaryBox(
                            row,
                            isChannelScoped
                                ? (isArabic ? "صافي التدفق عبر القناة" : "Net Channel Flow")
                                : (isArabic ? "الرصيد المتاح الختامي" : "Closing Available"),
                            FormatMoney(isChannelScoped ? stmt.ChannelNetFlow : stmt.ClosingAvailableBalance, stmt.CurrencyCode),
                            PrimaryHex,
                            SurfaceSubtleHex);
                    });

                    if (!isChannelScoped && stmt.ClosingHeldBalance > 0m)
                    {
                        col.Item().Text(
                            isArabic
                                ? $"ملاحظة: يوجد مبلغ محجوز حالياً بقيمة {FormatMoney(stmt.ClosingHeldBalance, stmt.CurrencyCode)} (ضمانات شحنات أو طلبات سحب قيد التنفيذ)."
                                : $"Note: Held balance currently stands at {FormatMoney(stmt.ClosingHeldBalance, stmt.CurrencyCode)} (active escrow or pending payouts).")
                            .FontSize(7.8f).FontColor(CopperHex).SemiBold();
                    }

                    // Posted Movements Table
                    col.Item().Text(isArabic ? $"الحركات المالية المرحلة ({stmt.Lines.Count})" : $"Posted Movements ({stmt.Lines.Count})")
                        .FontSize(10f).Bold().FontColor(PrimaryHex);

                    if (stmt.Lines.Count == 0)
                    {
                        col.Item().Border(0.75f).BorderColor(BorderHex).Padding(16).AlignCenter()
                            .Text(isArabic ? "لا توجد حركات مرحلة خلال الفترة المحددة." : "No posted movements in the selected period.")
                            .FontColor(MutedHex);
                    }
                    else
                    {
                        col.Item().Table(table =>
                        {
                            table.ColumnsDefinition(cols =>
                            {
                                cols.ConstantColumn(68);
                                cols.ConstantColumn(58);
                                cols.RelativeColumn(2.1f);
                                cols.RelativeColumn(1.8f);
                                cols.ConstantColumn(68);
                                cols.ConstantColumn(68);
                                cols.ConstantColumn(74);
                            });

                            table.Header(h =>
                            {
                                HeaderCell(h, isArabic ? "التاريخ" : "Date");
                                HeaderCell(h, isArabic ? "المرجع" : "Ref");
                                HeaderCell(h, isArabic ? "البيان" : "Description");
                                HeaderCell(h, isArabic ? "الحساب / القناة" : "Account / Channel");
                                HeaderCell(h, isArabic ? "وارد (+)" : "Inflow (+)");
                                HeaderCell(h, isArabic ? "صادر (-)" : "Outflow (-)");
                                HeaderCell(h, isArabic ? "الرصيد" : "Balance");
                            });

                            var idx = 0;
                            foreach (var line in stmt.Lines)
                            {
                                var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                                idx++;
                                var isIn = line.Direction == "Inflow";
                                var accountDesc = BuildAccountLineText(line, isArabic);

                                DataCell(table, line.PostedAtUtc.ToString("yyyy-MM-dd HH:mm"), bg, 7.3f, MutedHex, ltr: true);
                                DataCell(table, line.FriendlyOperationCode, bg, 7.3f, InkHex, ltr: true);
                                DataCell(table, isArabic ? line.TitleAr : line.TitleEn, bg, 7.8f, InkHex);
                                DataCell(table, accountDesc, bg, 7.3f, MutedHex);
                                DataCell(table, isIn ? $"+{FormatNum(line.Amount, stmt.CurrencyCode)}" : "—", bg, 7.8f, isIn ? SuccessHex : MutedHex, ltr: true);
                                DataCell(table, !isIn ? $"-{FormatNum(line.Amount, stmt.CurrencyCode)}" : "—", bg, 7.8f, !isIn ? DangerHex : MutedHex, ltr: true);
                                DataCell(table, FormatNum(line.RunningBalance, stmt.CurrencyCode), bg, 7.8f, InkHex, bold: true, ltr: true);
                            }
                        });
                    }

                    // Separate Non-Posted Pending/Rejected Section
                    if (stmt.PendingOrRejectedRequests.Count > 0)
                    {
                        col.Item().PaddingTop(6).Text(
                            isArabic
                                ? $"طلبات قيد المراجعة أو مرفوضة — غير مؤثرة على الرصيد ({stmt.PendingOrRejectedRequests.Count})"
                                : $"Pending / Rejected Requests — Excluded from Posted Balance ({stmt.PendingOrRejectedRequests.Count})")
                            .FontSize(9.5f).Bold().FontColor(MutedHex);

                        col.Item().Table(table =>
                        {
                            table.ColumnsDefinition(cols =>
                            {
                                cols.ConstantColumn(68);
                                cols.ConstantColumn(58);
                                cols.RelativeColumn(1.2f);
                                cols.RelativeColumn(1.8f);
                                cols.ConstantColumn(78);
                                cols.RelativeColumn(1.4f);
                            });

                            table.Header(h =>
                            {
                                HeaderCell(h, isArabic ? "التاريخ" : "Date");
                                HeaderCell(h, isArabic ? "الرمز" : "Code");
                                HeaderCell(h, isArabic ? "النوع" : "Type");
                                HeaderCell(h, isArabic ? "القناة" : "Channel");
                                HeaderCell(h, isArabic ? "المبلغ" : "Amount");
                                HeaderCell(h, isArabic ? "الحالة" : "Status");
                            });

                            var idx = 0;
                            foreach (var r in stmt.PendingOrRejectedRequests)
                            {
                                var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                                idx++;
                                DataCell(table, r.CreatedAtUtc.ToString("yyyy-MM-dd"), bg, 7.5f, MutedHex, ltr: true);
                                DataCell(table, r.FriendlyCode, bg, 7.5f, InkHex, ltr: true);
                                DataCell(table, r.RequestKind == "TopUp" ? (isArabic ? "طلب شحن" : "Top-Up") : (isArabic ? "طلب سحب" : "Payout"), bg, 7.8f, InkHex);
                                DataCell(table, $"{(isArabic ? r.ProviderNameAr : r.ProviderNameEn)} {r.UserAccountIdentifier ?? ""}".Trim(), bg, 7.5f, MutedHex);
                                DataCell(table, FormatMoney(r.Amount, r.CurrencyCode), bg, 7.8f, InkHex, ltr: true);
                                DataCell(table, LocalizeRequestStatus(r.Status, isArabic), bg, 7.5f, MutedHex);
                            }
                        });
                    }
                }));

                page.Footer().Element(c => ApplyDirection(c, isArabic)
                    .Element(f => BuildFooter(f, stmt.IntegrityHash, isArabic)));
            });
        }).GeneratePdf();
    }

    public byte[] RenderTreasuryStatementPdf(TreasuryAccountStatementDto stmt, bool isArabic, string? generatedByLabel = null)
    {
        var acc = stmt.Account;
        var shortName = FinancialReportingService.ShortenTreasuryName(
            isArabic ? acc.accountDisplayNameArSafe() : acc.accountDisplayNameEnSafe(),
            isArabic ? acc.ProviderNameAr : acc.ProviderNameEn);
        var title = isArabic ? $"كشف حركات حساب الخزينة — {shortName}" : $"Treasury Statement — {shortName}";
        var refCode = $"TRS-{DateTimeOffset.UtcNow:yyyyMMdd}-{acc.PlatformAccountId.ToString("N")[^6..].ToUpperInvariant()}";
        var hash = FinancialReportingService.ComputeIntegrityHash($"{refCode}|{acc.PlatformAccountId:N}|{stmt.ClosingLedgerBalance}|{stmt.Lines.Count}");

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(24);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(8.5f).FontColor(InkHex));

                page.Header().Element(c => ApplyDirection(c, isArabic)
                    .Element(d => BuildHeader(d, title, refCode, DateTimeOffset.UtcNow, generatedByLabel, isArabic)));

                page.Content().Element(c => ApplyDirection(c, isArabic).PaddingVertical(10).Column(col =>
                {
                    col.Spacing(10);

                    col.Item().Border(0.75f).BorderColor(BorderHex).Background(SurfaceSubtleHex).Padding(10).Row(row =>
                    {
                        row.RelativeItem(2).Column(info =>
                        {
                            info.Item().Text(isArabic ? "حساب الخزينة" : "Treasury Account").FontSize(7.5f).FontColor(MutedHex);
                            info.Item().Text(shortName).FontSize(10.5f).Bold();
                            info.Item().Text(acc.AccountNumberOrIdentifier).FontSize(8.5f).FontColor(MutedHex);
                        });
                        row.RelativeItem(1.5f).Column(info =>
                        {
                            info.Item().Text(isArabic ? "العملة" : "Currency").FontSize(7.5f).FontColor(MutedHex);
                            info.Item().Text(acc.CurrencyCode).FontSize(10f).Bold().FontColor(PrimaryHex);
                        });
                        row.RelativeItem(1.5f).Column(info =>
                        {
                            info.Item().Text(isArabic ? "الفترة الزمنية" : "Period").FontSize(7.5f).FontColor(MutedHex);
                            info.Item().Text(FormatPeriodRange(stmt.FromUtc, stmt.ToUtc, isArabic)).FontSize(8.5f).SemiBold();
                        });
                    });

                    col.Item().Row(row =>
                    {
                        row.Spacing(6);
                        SummaryBox(row, isArabic ? "الرصيد قبل الفترة" : "Opening Balance", FormatMoney(stmt.OpeningBalanceBeforePeriod, acc.CurrencyCode), InkHex, SurfaceSubtleHex);
                        SummaryBox(row, isArabic ? "الوارد (+)" : "Inflow (+)", $"+{FormatMoney(stmt.PeriodInflowTotal, acc.CurrencyCode)}", SuccessHex, SuccessBgHex);
                        SummaryBox(row, isArabic ? "الصادر (-)" : "Outflow (-)", $"-{FormatMoney(stmt.PeriodOutflowTotal, acc.CurrencyCode)}", DangerHex, DangerBgHex);
                        SummaryBox(row, isArabic ? "الرصيد الختامي" : "Closing Balance", FormatMoney(stmt.ClosingLedgerBalance, acc.CurrencyCode), PrimaryHex, SurfaceSubtleHex);
                    });

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(68);
                            cols.ConstantColumn(58);
                            cols.RelativeColumn(2.2f);
                            cols.RelativeColumn(1.3f);
                            cols.ConstantColumn(68);
                            cols.ConstantColumn(68);
                            cols.ConstantColumn(74);
                        });

                        table.Header(h =>
                        {
                            HeaderCell(h, isArabic ? "التاريخ" : "Date");
                            HeaderCell(h, isArabic ? "الرمز" : "Ref");
                            HeaderCell(h, isArabic ? "الطرف المقابل والبيان" : "Counterparty");
                            HeaderCell(h, isArabic ? "مرجع الحوالة" : "Ext. Ref");
                            HeaderCell(h, isArabic ? "وارد (+)" : "Inflow (+)");
                            HeaderCell(h, isArabic ? "صادر (-)" : "Outflow (-)");
                            HeaderCell(h, isArabic ? "الرصيد" : "Balance");
                        });

                        var idx = 0;
                        foreach (var l in stmt.Lines)
                        {
                            var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                            idx++;
                            var isIn = l.Direction == "Inflow";
                            DataCell(table, l.PostedAtUtc.ToString("yyyy-MM-dd HH:mm"), bg, 7.3f, MutedHex, ltr: true);
                            DataCell(table, l.FriendlyOperationCode, bg, 7.3f, InkHex, ltr: true);
                            DataCell(table, isArabic ? l.CounterpartyNameAr : l.CounterpartyNameEn, bg, 7.8f, InkHex);
                            DataCell(table, l.ExternalReference ?? "—", bg, 7.3f, MutedHex, ltr: true);
                            DataCell(table, isIn ? $"+{FormatNum(l.Amount, acc.CurrencyCode)}" : "—", bg, 7.8f, isIn ? SuccessHex : MutedHex, ltr: true);
                            DataCell(table, !isIn ? $"-{FormatNum(l.Amount, acc.CurrencyCode)}" : "—", bg, 7.8f, !isIn ? DangerHex : MutedHex, ltr: true);
                            DataCell(table, FormatNum(l.RunningBalance, acc.CurrencyCode), bg, 7.8f, InkHex, bold: true, ltr: true);
                        }
                    });
                }));

                page.Footer().Element(c => ApplyDirection(c, isArabic).Element(f => BuildFooter(f, hash, isArabic)));
            });
        }).GeneratePdf();
    }

    public byte[] RenderTrialBalancePdf(MultiCurrencyTrialBalanceDto report, bool isArabic, string? generatedByLabel = null)
    {
        var title = isArabic ? "ميزان المراجعة والملاءة المالية" : "Multi-Currency Trial Balance";

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(24);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(8.5f).FontColor(InkHex));

                page.Header().Element(c => ApplyDirection(c, isArabic)
                    .Element(d => BuildHeader(d, title, report.ReportReference, report.AsOfUtc, generatedByLabel, isArabic)));

                page.Content().Element(c => ApplyDirection(c, isArabic).PaddingVertical(10).Column(col =>
                {
                    col.Spacing(14);
                    foreach (var cur in report.Currencies)
                    {
                        col.Item().Column(block =>
                        {
                            block.Spacing(6);
                            block.Item().Row(r =>
                            {
                                r.RelativeItem().Text($"{(isArabic ? "عملة" : "Currency")}: {cur.CurrencyCode}").FontSize(11f).Bold().FontColor(PrimaryHex);
                                r.ConstantItem(140).Element(e => isArabic ? e.AlignLeft() : e.AlignRight()).Text(cur.IsBalanced ? (isArabic ? "ميزان متزن 100%" : "Balanced 100%") : (isArabic ? "تنبيه فارق" : "Variance"))
                                    .FontSize(8.5f).Bold().FontColor(cur.IsBalanced ? SuccessHex : DangerHex);
                            });

                            block.Item().Row(r =>
                            {
                                r.Spacing(6);
                                SummaryBox(r, isArabic ? "سيولة الخزينة" : "Treasury Liquidity", FormatMoney(cur.TotalTreasuryLiquidity, cur.CurrencyCode), PrimaryHex, SurfaceSubtleHex);
                                SummaryBox(r, isArabic ? "التزامات العملاء" : "Customer Liabilities", FormatMoney(cur.TotalCustomerLiabilities, cur.CurrencyCode), InkHex, SurfaceSubtleHex);
                                SummaryBox(r, isArabic ? "إيرادات العمولات" : "Revenue", FormatMoney(cur.TotalEarnedRevenue, cur.CurrencyCode), SuccessHex, SuccessBgHex);
                                SummaryBox(r, isArabic ? "نسبة التغطية" : "Coverage", $"{cur.CoveragePercent}%", cur.CoveragePercent >= 100 ? SuccessHex : DangerHex, SurfaceSubtleHex);
                            });

                            if (cur.Lines.Count > 0)
                            {
                                block.Item().Table(table =>
                                {
                                    table.ColumnsDefinition(cols =>
                                    {
                                        cols.ConstantColumn(72);
                                        cols.RelativeColumn(2.5f);
                                        cols.ConstantColumn(96);
                                        cols.ConstantColumn(96);
                                    });
                                    table.Header(h =>
                                    {
                                        HeaderCell(h, isArabic ? "التصنيف" : "Group");
                                        HeaderCell(h, isArabic ? "الحساب" : "Account");
                                        HeaderCell(h, isArabic ? "مدين" : "Debit");
                                        HeaderCell(h, isArabic ? "دائن" : "Credit");
                                    });
                                    var idx = 0;
                                    foreach (var l in cur.Lines)
                                    {
                                        var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                                        idx++;
                                        DataCell(table, LocalizeGroup(l.AccountGroup, isArabic), bg, 7.6f, MutedHex);
                                        DataCell(table, isArabic ? l.LabelAr : l.LabelEn, bg, 8f, InkHex);
                                        DataCell(table, l.DebitBalance > 0 ? FormatNum(l.DebitBalance, cur.CurrencyCode) : "—", bg, 8f, InkHex, ltr: true);
                                        DataCell(table, l.CreditBalance > 0 ? FormatNum(l.CreditBalance, cur.CurrencyCode) : "—", bg, 8f, InkHex, ltr: true);
                                    }
                                    DataCell(table, isArabic ? "الإجمالي" : "Totals", SurfaceSubtleHex, 8f, PrimaryHex, bold: true);
                                    DataCell(table, cur.CurrencyCode, SurfaceSubtleHex, 8f, PrimaryHex, bold: true);
                                    DataCell(table, FormatNum(cur.TotalDebits, cur.CurrencyCode), SurfaceSubtleHex, 8f, PrimaryHex, bold: true, ltr: true);
                                    DataCell(table, FormatNum(cur.TotalCredits, cur.CurrencyCode), SurfaceSubtleHex, 8f, PrimaryHex, bold: true, ltr: true);
                                });
                            }
                            else
                            {
                                block.Item().Border(0.5f).BorderColor(BorderHex).Padding(8)
                                    .Text(isArabic ? "لا توجد قيود مسجلة بهذه العملة." : "No ledger entries for this currency.")
                                    .FontSize(8f).FontColor(MutedHex);
                            }
                        });
                    }
                }));

                page.Footer().Element(c => ApplyDirection(c, isArabic).Element(f => BuildFooter(f, report.IntegrityHash, isArabic)));
            });
        }).GeneratePdf();
    }

    public byte[] RenderSettlementsReportPdf(SettlementsReportDto report, bool isArabic, string? generatedByLabel = null)
    {
        var title = isArabic ? "تقرير الشحن والسحب والتسويات" : "Top-Ups & Payouts Settlements Report";

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4.Landscape());
                page.Margin(22);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(8f).FontColor(InkHex));

                page.Header().Element(c => ApplyDirection(c, isArabic)
                    .Element(d => BuildHeader(d, title, report.ReportReference, report.GeneratedAtUtc, generatedByLabel, isArabic)));

                page.Content().Element(c => ApplyDirection(c, isArabic).PaddingVertical(10).Column(col =>
                {
                    col.Spacing(10);
                    col.Item().Row(row =>
                    {
                        row.Spacing(6);
                        SummaryBox(row, isArabic ? "إجمالي الشحن المعتمد" : "Approved Top-Ups", FormatMoney(report.TopUpApprovedTotal, report.CurrencyCode), SuccessHex, SuccessBgHex);
                        SummaryBox(row, isArabic ? "إجمالي السحب المصروف" : "Disbursed Payouts", FormatMoney(report.PayoutDisbursedTotal, report.CurrencyCode), PrimaryHex, SurfaceSubtleHex);
                        SummaryBox(row, isArabic ? "رسوم السحب" : "Payout Fees", FormatMoney(report.TotalPayoutFees, report.CurrencyCode), InkHex, SurfaceSubtleHex);
                        SummaryBox(row, isArabic ? "قيد المراجعة" : "Pending", report.PendingCount.ToString(), CopperHex, SurfaceSubtleHex);
                    });

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.ConstantColumn(62);
                            cols.ConstantColumn(56);
                            cols.ConstantColumn(48);
                            cols.RelativeColumn(1.7f);
                            cols.RelativeColumn(1.3f);
                            cols.ConstantColumn(68);
                            cols.ConstantColumn(56);
                            cols.ConstantColumn(70);
                            cols.RelativeColumn(1.1f);
                        });
                        table.Header(h =>
                        {
                            HeaderCell(h, isArabic ? "التاريخ" : "Date");
                            HeaderCell(h, isArabic ? "الرمز" : "Code");
                            HeaderCell(h, isArabic ? "النوع" : "Type");
                            HeaderCell(h, isArabic ? "المستخدم" : "User");
                            HeaderCell(h, isArabic ? "المزوّد" : "Provider");
                            HeaderCell(h, isArabic ? "المبلغ" : "Gross");
                            HeaderCell(h, isArabic ? "الرسوم" : "Fee");
                            HeaderCell(h, isArabic ? "الصافي" : "Net");
                            HeaderCell(h, isArabic ? "الحالة" : "Status");
                        });
                        var idx = 0;
                        foreach (var r in report.Rows)
                        {
                            var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                            idx++;
                            DataCell(table, r.CreatedAtUtc.ToString("yyyy-MM-dd"), bg, 7.2f, MutedHex, ltr: true);
                            DataCell(table, r.FriendlyCode, bg, 7.2f, InkHex, ltr: true);
                            DataCell(table, r.Kind == "TopUp" ? (isArabic ? "شحن" : "TopUp") : (isArabic ? "سحب" : "Payout"), bg, 7.5f, InkHex);
                            DataCell(table, r.OwnerDisplayName, bg, 7.6f, InkHex);
                            DataCell(table, isArabic ? r.ProviderNameAr : r.ProviderNameEn, bg, 7.5f, MutedHex);
                            DataCell(table, FormatNum(r.GrossAmount, report.CurrencyCode), bg, 7.5f, InkHex, ltr: true);
                            DataCell(table, r.FeeAmount > 0 ? FormatNum(r.FeeAmount, report.CurrencyCode) : "—", bg, 7.5f, MutedHex, ltr: true);
                            DataCell(table, FormatNum(r.NetAmount, report.CurrencyCode), bg, 7.5f, PrimaryHex, bold: true, ltr: true);
                            DataCell(table, LocalizeRequestStatus(r.Status, isArabic), bg, 7.2f, MutedHex);
                        }
                    });
                }));

                page.Footer().Element(c => ApplyDirection(c, isArabic).Element(f => BuildFooter(f, report.IntegrityHash, isArabic)));
            });
        }).GeneratePdf();
    }

    public byte[] RenderEscrowAgingPdf(EscrowAgingReportDto report, bool isArabic, string? generatedByLabel = null)
    {
        var title = isArabic ? "تقرير أرصدة الضمان وتقادمها" : "Escrow & Holds Aging Report";
        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(24);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(8.5f).FontColor(InkHex));

                page.Header().Element(c => ApplyDirection(c, isArabic)
                    .Element(d => BuildHeader(d, title, report.ReportReference, report.AsOfUtc, generatedByLabel, isArabic)));

                page.Content().Element(c => ApplyDirection(c, isArabic).PaddingVertical(10).Column(col =>
                {
                    col.Spacing(10);
                    col.Item().Row(row =>
                    {
                        row.Spacing(6);
                        foreach (var b in report.Buckets)
                        {
                            SummaryBox(row, isArabic ? b.LabelAr : b.LabelEn, $"{FormatMoney(b.TotalHoldAmount, report.CurrencyCode)} ({b.Count})", b.BucketKey == "30_plus" ? DangerHex : PrimaryHex, SurfaceSubtleHex);
                        }
                    });

                    if (report.Items.Count == 0)
                    {
                        col.Item().Border(0.75f).BorderColor(BorderHex).Padding(16).AlignCenter()
                            .Text(isArabic ? "لا توجد ضمانات مالية معلقة حالياً بهذه العملة." : "No active escrow holds for this currency.")
                            .FontColor(MutedHex);
                    }
                    else
                    {
                        col.Item().Table(table =>
                        {
                            table.ColumnsDefinition(cols =>
                            {
                                cols.ConstantColumn(60);
                                cols.RelativeColumn(2f);
                                cols.RelativeColumn(1.2f);
                                cols.ConstantColumn(52);
                                cols.ConstantColumn(78);
                                cols.ConstantColumn(68);
                            });
                            table.Header(h =>
                            {
                                HeaderCell(h, isArabic ? "الشحنة" : "Load");
                                HeaderCell(h, isArabic ? "الشاحن" : "Owner");
                                HeaderCell(h, isArabic ? "المرحلة" : "Stage");
                                HeaderCell(h, isArabic ? "العمر (يوم)" : "Days");
                                HeaderCell(h, isArabic ? "المبلغ المحجوز" : "Held Amount");
                                HeaderCell(h, isArabic ? "تاريخ الحجز" : "Held Since");
                            });
                            var idx = 0;
                            foreach (var item in report.Items)
                            {
                                var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                                idx++;
                                DataCell(table, item.FriendlyLoadCode, bg, 7.6f, InkHex, ltr: true);
                                DataCell(table, item.OwnerDisplayName, bg, 7.8f, InkHex);
                                DataCell(table, item.OperationStage, bg, 7.3f, MutedHex);
                                DataCell(table, item.DaysOld.ToString(), bg, 7.8f, item.DaysOld > 15 ? DangerHex : InkHex, bold: item.DaysOld > 15, ltr: true);
                                DataCell(table, FormatMoney(item.TotalHoldAmount, item.CurrencyCode), bg, 7.8f, PrimaryHex, bold: true, ltr: true);
                                DataCell(table, item.HeldAtUtc.ToString("yyyy-MM-dd"), bg, 7.3f, MutedHex, ltr: true);
                            }
                        });
                    }
                }));

                page.Footer().Element(c => ApplyDirection(c, isArabic).Element(f => BuildFooter(f, report.IntegrityHash, isArabic)));
            });
        }).GeneratePdf();
    }

    public byte[] RenderCashflowReportPdf(FinancialAnalyticsReportDto report, bool isArabic, string? generatedByLabel = null)
    {
        var title = isArabic ? "تقرير التدفقات النقدية والإيرادات" : "Cashflow & Revenue Analytics";
        var refCode = $"CF-{DateTimeOffset.UtcNow:yyyyMMdd}-{report.CurrencyCode}";
        var hash = FinancialReportingService.ComputeIntegrityHash($"{refCode}|{report.TotalCustomerTopUpsInflow}|{report.TotalCustomerPayoutsOutflow}|{report.TotalEarnedRevenue}");

        return Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(24);
                page.DefaultTextStyle(x => x.FontFamily(FontFamilyName).FontSize(8.5f).FontColor(InkHex));

                page.Header().Element(c => ApplyDirection(c, isArabic)
                    .Element(d => BuildHeader(d, title, refCode, DateTimeOffset.UtcNow, generatedByLabel, isArabic)));

                page.Content().Element(c => ApplyDirection(c, isArabic).PaddingVertical(10).Column(col =>
                {
                    col.Spacing(10);
                    col.Item().Text(FormatPeriodRange(report.FromUtc, report.ToUtc, isArabic)).FontSize(8.5f).FontColor(MutedHex);

                    col.Item().Row(row =>
                    {
                        row.Spacing(6);
                        SummaryBox(row, isArabic ? "إجمالي الوارد" : "Total Inflow", $"+{FormatMoney(report.TotalCustomerTopUpsInflow, report.CurrencyCode)}", SuccessHex, SuccessBgHex);
                        SummaryBox(row, isArabic ? "إجمالي الصادر" : "Total Outflow", $"-{FormatMoney(report.TotalCustomerPayoutsOutflow, report.CurrencyCode)}", DangerHex, DangerBgHex);
                        SummaryBox(row, isArabic ? "صافي التدفق" : "Net Cashflow", FormatMoney(report.NetOperatingCashflow, report.CurrencyCode), PrimaryHex, SurfaceSubtleHex);
                        SummaryBox(row, isArabic ? "صافي الإيرادات" : "Earned Revenue", FormatMoney(report.TotalEarnedRevenue, report.CurrencyCode), SuccessHex, SurfaceSubtleHex);
                    });

                    col.Item().Text(isArabic ? "أداء القنوات المالية" : "Channel Performance").FontSize(10f).Bold().FontColor(PrimaryHex);
                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(cols =>
                        {
                            cols.RelativeColumn(2f);
                            cols.ConstantColumn(74);
                            cols.ConstantColumn(74);
                            cols.ConstantColumn(68);
                            cols.ConstantColumn(78);
                        });
                        table.Header(h =>
                        {
                            HeaderCell(h, isArabic ? "البنك / المحفظة" : "Channel");
                            HeaderCell(h, isArabic ? "الشحن" : "Top-Ups");
                            HeaderCell(h, isArabic ? "السحب" : "Payouts");
                            HeaderCell(h, isArabic ? "الرسوم" : "Fees");
                            HeaderCell(h, isArabic ? "الرصيد الحالي" : "Live Balance");
                        });
                        var idx = 0;
                        foreach (var ch in report.ProviderChannels)
                        {
                            var bg = idx % 2 == 0 ? WhiteHex : SurfaceSubtleHex;
                            idx++;
                            DataCell(table, isArabic ? ch.ProviderNameAr : ch.ProviderNameEn, bg, 8f, InkHex);
                            DataCell(table, FormatNum(ch.TopUpTotalAmount, report.CurrencyCode), bg, 7.6f, SuccessHex, ltr: true);
                            DataCell(table, FormatNum(ch.PayoutTotalAmount, report.CurrencyCode), bg, 7.6f, DangerHex, ltr: true);
                            DataCell(table, FormatNum(ch.EarnedFeesAmount, report.CurrencyCode), bg, 7.6f, InkHex, ltr: true);
                            DataCell(table, FormatNum(ch.CurrentLiquidityBalance, report.CurrencyCode), bg, 7.8f, PrimaryHex, bold: true, ltr: true);
                        }
                    });
                }));

                page.Footer().Element(c => ApplyDirection(c, isArabic).Element(f => BuildFooter(f, hash, isArabic)));
            });
        }).GeneratePdf();
    }

    private static IContainer ApplyDirection(IContainer container, bool isArabic) =>
        isArabic ? container.ContentFromRightToLeft() : container.ContentFromLeftToRight();

    private static void BuildHeader(IContainer container, string title, string refCode, DateTimeOffset generatedAtUtc, string? generatedBy, bool isArabic)
    {
        container.BorderBottom(1.5f).BorderColor(PrimaryHex).PaddingBottom(8).Row(row =>
        {
            row.ConstantItem(32).Height(32).Svg(HamoolaLogoSvg);
            row.RelativeItem().PaddingHorizontal(8).Column(col =>
            {
                col.Item().Text(isArabic ? "شركة حمولة للخدمات اللوجستية" : "Hamoola Logistics Platform")
                    .FontSize(9.5f).Bold().FontColor(PrimaryHex);
                col.Item().Text(title).FontSize(13f).Bold().FontColor(InkHex);
            });
            row.ConstantItem(165).Element(e => isArabic ? e.AlignLeft() : e.AlignRight()).Column(col =>
            {
                col.Item().Text(refCode).FontSize(8.5f).Bold().FontColor(InkHex);
                col.Item().Text(generatedAtUtc.ToString("yyyy-MM-dd HH:mm UTC")).FontSize(7.2f).FontColor(MutedHex);
                if (!string.IsNullOrWhiteSpace(generatedBy))
                    col.Item().Text($"{(isArabic ? "أُصدر بواسطة" : "By")}: {generatedBy}").FontSize(7.2f).FontColor(MutedHex);
            });
        });
    }

    private static void BuildFooter(IContainer container, string integrityHash, bool isArabic)
    {
        container.BorderTop(0.5f).BorderColor(BorderHex).PaddingTop(6).Row(row =>
        {
            row.RelativeItem().Text(
                isArabic
                    ? $"كشف إلكتروني موثّق • بصمة التحقق: {integrityHash}"
                    : $"Official electronic statement • Verification hash: {integrityHash}")
                .FontSize(7.2f).FontColor(MutedHex);
            row.ConstantItem(90).Element(e => isArabic ? e.AlignLeft() : e.AlignRight()).Text(t =>
            {
                t.DefaultTextStyle(x => x.FontSize(7.2f).FontColor(MutedHex));
                t.Span(isArabic ? "صفحة " : "Page ");
                t.CurrentPageNumber();
                t.Span(isArabic ? " من " : " / ");
                t.TotalPages();
            });
        });
    }

    private static void SummaryBox(RowDescriptor row, string label, string value, string valueColor, string bgColor)
    {
        row.RelativeItem().Border(0.6f).BorderColor(BorderHex).Background(bgColor).Padding(8).Column(c =>
        {
            c.Item().Text(label).FontSize(7.2f).FontColor(MutedHex);
            c.Item().PaddingTop(2).Text(value).FontSize(10f).Bold().FontColor(valueColor);
        });
    }

    private static void HeaderCell(TableCellDescriptor header, string text)
    {
        header.Cell().Background(PrimaryHex).PaddingVertical(5).PaddingHorizontal(5)
            .Text(text).FontSize(7.5f).Bold().FontColor(Colors.White);
    }

    private static void DataCell(TableDescriptor table, string text, string bg, float size, string color, bool bold = false, bool ltr = false)
    {
        var cell = table.Cell().BorderBottom(0.5f).BorderColor(BorderHex).Background(bg).PaddingVertical(4.5f).PaddingHorizontal(5);
        if (ltr) cell = cell.ContentFromLeftToRight();
        var span = cell.Text(text).FontSize(size).FontColor(color);
        if (bold) span.Bold();
    }

    private static string LocalizeGroup(string group, bool isArabic) => group switch
    {
        "Asset" => isArabic ? "الأصول (الخزينة)" : "Assets",
        "Liability" => isArabic ? "الالتزامات" : "Liabilities",
        "Equity" => isArabic ? "حقوق الملكية" : "Equity",
        "Revenue" => isArabic ? "الإيرادات" : "Revenue",
        "Expense" => isArabic ? "المصروفات" : "Expenses",
        _ => group,
    };

    private static string BuildAccountLineText(UserStatementLineDto line, bool isArabic)
    {
        var prov = isArabic ? line.ProviderNameAr : line.ProviderNameEn;
        if (!string.IsNullOrWhiteSpace(line.UserAccountIdentifier) && !string.IsNullOrWhiteSpace(prov))
            return $"{prov} • {line.UserAccountIdentifier}";
        if (!string.IsNullOrWhiteSpace(prov))
            return prov;
        var treasury = isArabic ? line.TreasuryAccountShortNameAr : line.TreasuryAccountShortNameEn;
        return !string.IsNullOrWhiteSpace(treasury) ? treasury : "—";
    }

    private static string FormatPeriodRange(DateTimeOffset? fromUtc, DateTimeOffset? toUtc, bool isArabic)
    {
        if (!fromUtc.HasValue && !toUtc.HasValue) return isArabic ? "كامل السجل" : "All Time";
        var from = fromUtc?.ToString("yyyy-MM-dd") ?? (isArabic ? "البداية" : "Start");
        var to = toUtc?.ToString("yyyy-MM-dd") ?? (isArabic ? "الآن" : "Now");
        return $"{from} → {to}";
    }

    private static string FormatMoney(decimal amount, string currency) =>
        $"{FormatNum(amount, currency)} {currency}";

    private static string FormatNum(decimal amount, string currency) =>
        string.Equals(currency, "YER", StringComparison.OrdinalIgnoreCase)
            ? amount.ToString("#,##0")
            : amount.ToString("#,##0.00");

    private static string LocalizeRole(string rawRole, bool isArabic) => rawRole.Trim() switch
    {
        "SHIPPER_INDIVIDUAL" or "ShipperIndividual" => isArabic ? "شاحن عادي" : "Individual Shipper",
        "SHIPPER_BUSINESS" or "ShipperBusiness" or "ShipperOwner" => isArabic ? "شاحن تجاري" : "Business Shipper",
        "TRANSPORT_PARTNER" or "TransportPartner" or "PARTNER_DISPATCHER" => isArabic ? "شريك نقل" : "Transport Partner",
        "INDEPENDENT_DRIVER" or "IndependentDriver" => isArabic ? "سائق مستقل" : "Independent Driver",
        _ => rawRole,
    };

    private static string LocalizeRequestStatus(string status, bool isArabic) => status switch
    {
        "PendingFinanceReview" => isArabic ? "قيد المراجعة المالية" : "Pending Review",
        "PendingPayment" => isArabic ? "بانتظار الدفع" : "Pending Payment",
        "ApprovedProcessing" => isArabic ? "قيد التنفيذ" : "Processing",
        "ApprovedCredited" => isArabic ? "معتمد ومشحون" : "Credited",
        "Disbursed" => isArabic ? "تم الصرف" : "Disbursed",
        "Rejected" => isArabic ? "مرفوض" : "Rejected",
        "Failed" => isArabic ? "فشل" : "Failed",
        _ => status,
    };
}

file static class TreasuryAccountMonitorExtensions
{
    public static string accountDisplayNameArSafe(this TreasuryAccountMonitorDto dto) => dto.AccountDisplayNameAr;
    public static string accountDisplayNameEnSafe(this TreasuryAccountMonitorDto dto) => dto.AccountDisplayNameEn;
}

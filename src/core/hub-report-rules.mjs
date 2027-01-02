// Columns, addresses, months and row limits of the three Hub reports.
const HUB_REPORT_ORIGIN = "https://hub24.apollo.vn:7777";
export const MAX_REPORT_ROWS = 1e4;
export const MAX_REPORT_BYTES = 12 * 1024 * 1024;
export const HUB_REPORTS = Object.freeze({
  transfer: { path: "/report/TransferPaymentList", regionKey: "region", label: "Transfer PaymentList", dateField: "Transfer date" },
  export: { path: "/report/PaymentByCourse", regionKey: "regionId", label: "Payment By Course", dateField: "Contract full date" },
  payment: { path: "/report/PaymentList", regionKey: "region", label: "PaymentList", dateField: "Invoice date", centers: "87_66_27_59_74_78_36_95_67_44_45_99_70_23" }
});
export function reportPeriod(month) {
  if (typeof month !== "string" || !/^20\d{2}-(?:0[1-9]|1[0-2])$/.test(month)) return null;
  const [year, m] = month.split("-").map(Number), last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { from: month + "-01", to: month + "-" + last };
}
export function reportURL(report, month, pageSize = 1) {
  const spec = Object.hasOwn(HUB_REPORTS, report) ? HUB_REPORTS[report] : null, period = reportPeriod(month);
  if (!spec || !period || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > MAX_REPORT_ROWS) throw Error("Báo cáo, tháng hoặc số dòng Hub không hợp lệ.");
  const url = new URL(spec.path, HUB_REPORT_ORIGIN);
  for (const [k, v] of Object.entries({ fromDate: period.from, toDate: period.to, [spec.regionKey]: "1", ...spec.centers ? { centers: spec.centers } : {}, ps: String(pageSize) })) url.searchParams.set(k, v);
  return url.href;
}
const norm = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function detailHeaders(headers, report) {
  if (!Array.isArray(headers) || !headers.length || headers.length > 256 || headers.some((v) => typeof v !== "string" || v.length > 300)) return false;
  const h = headers.map(norm), has = (...names) => names.some((n) => h.includes(n));
  if (report === "payment") return has("paymentcode") && has("contractno", "contractcode") && has("studentid", "studentcode") && has("invoicedate") && has("vatinvoiceno");
  if (report === "export") return has("contractno", "contractcode") && has("studentcode", "studentid") && has("finalpayamountcontract", "finalpaymentamountcontract") && has("totalfinalpaymentamountinvoice", "totalinvoiceamount");
  if (report === "transfer") return has("transfertype") && has("transferdate") && has("fromstudentid") && has("tostudentid") && has("fromcontractdepositno", "fromcontractno") && has("tocontractno");
  return false;
}
export function flattenHeaders(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 8) throw Error("Không nhận diện được tiêu đề bảng chi tiết.");
  const grid = [];
  for (let r = 0; r < rows.length; r++) {
    grid[r] ??= [];
    let c = 0;
    for (const cell of rows[r]) {
      while (grid[r][c] !== void 0) c++;
      const cs = cell.colSpan ?? 1, rs = cell.rowSpan ?? 1;
      if (!Number.isInteger(cs) || !Number.isInteger(rs) || cs < 1 || rs < 1 || c + cs > 256 || r + rs > 8) throw Error("Tiêu đề gộp ô không được hỗ trợ.");
      for (let y = r; y < r + rs; y++) {
        grid[y] ??= [];
        for (let x = c; x < c + cs; x++) grid[y][x] = String(cell.text ?? "").trim();
      }
      c += cs;
    }
  }
  const width = Math.max(...grid.map((r) => r.length));
  return Array.from({ length: width }, (_, c) => {
    const parts = [...new Set(grid.map((r) => r[c]).filter(Boolean))], leaf = parts.at(-1) ?? "", parent = parts.slice(0, -1).findLast((p) => /^(?:from|to)(?:\s|$)/i.test(p));
    return parent && /^(?:student|contract|deposit)/i.test(leaf) && !/^(?:from|to)\b/i.test(leaf) ? parent + " " + leaf : leaf;
  });
}
export function reportDateStatus(headers, rows, report, month) {
  if (!reportPeriod(month) || !Array.isArray(headers) || !Array.isArray(rows)) return "mismatch";
  if (!rows.length) return "ok";
  const name = Object.hasOwn(HUB_REPORTS, report) ? norm(HUB_REPORTS[report].dateField) : "", columns = headers.map((h, i) => norm(h) === name ? i : -1).filter((i) => i >= 0);
  if (!columns.length && report === "export" && detailHeaders(headers, "export") && headers.filter((h) => norm(h) === "invoicedate").length === 1) return "not_rendered";
  if (!name || columns.length !== 1) return "missing";
  for (const row of rows) {
    const text = typeof row?.[columns[0]] === "string" ? row[columns[0]].trim() : "", iso = /^(20\d{2})-(\d{2})-(\d{2})(?:\b|T)/.exec(text), dmy = /^(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/.exec(text);
    if (!iso && !dmy) return "mismatch";
    const [year, m, day] = iso ? iso.slice(1).map(Number) : [Number(dmy[3]), Number(dmy[2]), Number(dmy[1])], date = new Date(Date.UTC(year, m - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== day || `${year}-${String(m).padStart(2, "0")}` !== month) return "mismatch";
  }
  return "ok";
}

var PromotionHubCourse = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name3 in all)
      __defProp(target, name3, { get: all[name3], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/core/hub-course.mjs
  var hub_course_exports = {};
  __export(hub_course_exports, {
    COURSE_FIELDS: () => COURSE_FIELDS,
    COURSE_LABELS: () => COURSE_LABELS,
    amountsFromTable: () => amountsFromTable,
    contractAmountsReadable: () => contractAmountsReadable,
    contractInputPlan: () => contractInputPlan,
    courseFailure: () => courseFailure,
    courseLabel: () => courseLabel,
    coursePageFromDocument: () => coursePageFromDocument,
    coursePayload: () => coursePayload,
    courseReadComplete: () => courseReadComplete,
    courseRequest: () => courseRequest,
    fillContractInputs: () => fillContractInputs,
    filterContractAmounts: () => filterContractAmounts,
    hubMoney: () => hubMoney,
    mergeContractAmounts: () => mergeContractAmounts,
    missingContractInputs: () => missingContractInputs,
    parseCoursePage: () => parseCoursePage,
    projectContractAmounts: () => projectContractAmounts,
    readContractInputs: () => readContractInputs
  });

  // src/core/hub-discount.mjs
  var clean = (value) => value.trim().replace(/\s+/g, " ");
  var benefit = /^\d[\d.,]*(?:[ \t]+\d{3})*\s*(?:%|months?|tháng|vnd|vnđ|đ|₫)\s*/iu;
  var amountOnly = /^\d[\d.,\s]*(?:%|months?|tháng|vnd|vnđ|đ|₫)?$/iu;
  var noOffer = /^(?:0|[-—]+|none|no discount|n\/a)$/i;
  function normalizeHubDiscount(value, { wrappedOnly = false } = {}) {
    if (typeof value !== "string" || value.length > 2e3) return null;
    const entries = [];
    let depth = 0, start = 0;
    for (let i = 0; i < value.length; i++) {
      if (value[i] === "(") depth++;
      else if (value[i] === ")") depth = Math.max(0, depth - 1);
      else if (depth === 0 && /[;\r\n]/.test(value[i])) {
        entries.push(value.slice(start, i));
        start = i + 1;
      }
    }
    entries.push(value.slice(start));
    const names = [];
    let zero = false;
    for (const entry of entries) {
      let rest = entry.trim();
      if (!rest) continue;
      if (noOffer.test(rest)) {
        zero = true;
        continue;
      }
      if (amountOnly.test(rest)) continue;
      if (!benefit.test(rest)) {
        if (!wrappedOnly) names.push(clean(rest));
        continue;
      }
      while (rest) {
        const prefix = benefit.exec(rest);
        if (!prefix || rest[prefix[0].length] !== "(") return null;
        const open = prefix[0].length;
        let nested = 1, close = open + 1;
        for (; close < rest.length && nested; close++) {
          if (rest[close] === "(") nested++;
          else if (rest[close] === ")") nested--;
        }
        if (nested) return null;
        const name3 = clean(rest.slice(open + 1, close - 1));
        if (!name3) return null;
        names.push(name3);
        rest = rest.slice(close).trim();
      }
    }
    const unique = [...new Set(names)];
    if (unique.length > 100) return null;
    return unique.length ? unique.join(";") : zero && !wrappedOnly ? "0" : null;
  }

  // src/core/pricing-key.mjs
  var priceText = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[–—_]/g, " ").replace(/\s+/g, " ").trim();
  var single = (values) => {
    const distinct = [...new Set(values)];
    return distinct.length === 1 ? distinct[0] : null;
  };
  var courseText = (value) => priceText(value).replace(/new\s*price\s*(?=20\d{2})/g, "new price ").replace(/(atls|agls|ielts|ahp|premium)(?=new|20\d{2}|layer)/g, "$1 ").replace(/(20\d{2})(?=layer|vtdh)/g, "$1 ").replace(/[.;,:|_()[\]{}]/g, " ").replace(/\s+/g, " ").trim();
  var isWeeklyCourse = (value) => /\b(?:goi\s*tuan|tuan|weekly|weeks)\b/.test(courseText(value));
  function weeklyHours(value) {
    const s = priceText(value);
    if (/^\d+(?:[.,]\d+)?$/.test(s)) return Number(s.replace(",", "."));
    return single([...s.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(?:hrs?|hours?|gio|h)\s*(?:\/|per|moi|[.;,])\s*(?:weeks?|tuan|w)\b/g)].map((m) => Number(m[1].replace(",", "."))));
  }
  function packageIdentity(value, { weekly = false } = {}) {
    const s = priceText(value).replace(/^[\s;:,.]+/, "").replace(/(\d)[.;:,]\s*(?=[a-z])/g, "$1 "), n = /^(\d+(?:[.,]\d+)?)\s*(?:months?|thang|t)(?:\b|$)/.exec(s), months = n ? Number(n[1].replace(",", ".")) : /^\d+(?:[.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : null;
    if (weekly || /\b(?:weeks?|tuan)\b/.test(s)) {
      const w = Number(/^(\d+(?:[.,]\d+)?)/.exec(s)?.[1]?.replace(",", "."));
      return { months: null, weeks: w > 0 ? w : null, unit: "weeks", key: w > 0 ? w + " WEEKS" : null, variant: "weekly" };
    }
    if (/\bsplit\b|chia doi|siblings?/.test(s)) {
      const total = /^(\d+(?:[.,]\d+)?)\s*(?:(?:months?|thang)\s*)?(?:split\b|\(?chia\s*doi\b)/.exec(s)?.[1]?.replace(",", ".");
      return { months: total ? Number(total) / 2 : months, key: total ? `${total} SPLIT` : months ? `${months * 2} SPLIT` : null, variant: "split" };
    }
    const summer = /\bs\d{2}(?:\s*[-/]\s*\d+)?\b/.exec(s)?.[0]?.replace(/[\s/]/g, (c) => c === "/" ? "-" : "").toUpperCase();
    if (summer || /summer|combo he/.test(s)) return { months, key: months ? `${summer ?? "SUMMER"}|${months}M` : null, variant: "summer" };
    return { months, key: months, variant: /upsell|upgrade|nang cap/.test(s) ? "upgrade" : /trai nghiem|trial/.test(s) ? "trial" : "standard" };
  }
  function pricingIdentity(course, hours, pkg, context = {}) {
    const s = courseText(course), p = packageIdentity(pkg, { weekly: isWeeklyCourse(course) }), years = [...new Set(s.match(/\b20\d{2}\b/g) ?? [])], layers = [...s.matchAll(/\b(?:layer|l)\s*[-:]?\s*([0123])\b/g)].map((m) => Number(m[1]));
    const families = [...s.matchAll(/\b(atls|agls|ielts|ahp|premium)\b/g)].map((m) => m[1].toUpperCase()), family = single(families) ?? (families.length && families.every((f) => ["ATLS", "AGLS"].includes(f)) ? "ATLS" : !families.length ? "ATLS" : null);
    const ahp = /\bahp\b|apollo\s*@\s*home/.test(s), vtdh = /\bvtdh\b|vung tin dong hanh/.test(s) || /\bvtdh\b|vung tin dong hanh/.test(priceText(pkg)) && !/vtdh[ -]*full/.test(priceText(pkg));
    const variant = p.variant === "weekly" ? "weekly" : ahp ? "ahp" : vtdh ? "vtdh" : family === "IELTS" ? "ielts" : family === "PREMIUM" ? "premium" : p.variant;
    if (variant === "premium") {
      const size = /\bgroup\s*:?\s*0?([125])(?:\s*[-–]\s*0?([48]))?\s*(?:persons?|people|hv)/.exec(s);
      if (size && p.months === 4.5) p.key = size[1] + (size[2] ? "-" + size[2] : "") + "|4.5M";
    }
    const year = years.length === 1 ? Number(years[0]) : null, layer = ahp ? 2 : single(layers), weekly = weeklyHours(hours);
    const conflicts = [];
    if (years.length > 1) conflicts.push("nhi\u1EC1u n\u0103m gi\xE1");
    if (new Set(layers).size > 1 && !ahp) conflicts.push("nhi\u1EC1u layer");
    if (new Set(families).size > 1 && !ahp && !families.every((f) => ["ATLS", "AGLS"].includes(f))) conflicts.push("nhi\u1EC1u ch\u01B0\u01A1ng tr\xECnh");
    const courseHours = weeklyHours(course), namedMonths = /(\d+)\s*(?:thang|months?)\s*dong\s*(?:1|mot)\s*lan/.exec(s), paymentMode = /dong\s*(?:1|mot)\s*lan/.test(s) ? "once" : vtdh ? "staged" : null;
    if (namedMonths && !String(pkg ?? "").trim() && variant === "standard") {
      p.months = Number(namedMonths[1]);
      p.key = p.months;
    }
    if (courseHours && weekly && courseHours !== weekly) conflicts.push("gi\u1EDD trong Course Fee kh\xE1c Hour/week");
    if (namedMonths && p.months && Number(namedMonths[1]) !== p.months) conflicts.push("s\u1ED1 th\xE1ng trong Course Fee kh\xE1c Package");
    return {
      group: ahp ? "AHP" : family,
      family: ahp ? "ATLS" : family,
      year,
      layer,
      hours: weekly,
      months: p.months,
      weeks: p.weeks ?? null,
      unit: p.unit ?? "months",
      courseMonths: namedMonths ? Number(namedMonths[1]) : null,
      paymentMode,
      packageKey: p.key,
      variant,
      conflicts,
      courseKey: [ahp ? "AHP" : family ?? "?", year ?? "?", `layer${layer ?? "?"}`, variant === "weekly" ? "goituan" : namedMonths ? namedMonths[1] + "thang" : variant, paymentMode === "once" ? "dong1lan" : ""].filter(Boolean).join("|"),
      key: [ahp ? "AHP" : family ?? "?", year ?? "?", layer ?? "?", weekly ?? "?", variant, p.key ?? "?"].join("|")
    };
  }

  // src/core/hub-policy.mjs
  var HUB_POLICY_SCHEMA = "apollo-hub-policy/v1";
  var HUB_POLICY_ERRORS = ["context", "price", "groups", "timeout", "permission", "unsupported", "format"];
  var num = (x) => typeof x === "number" && Number.isFinite(x);
  var id = (x) => Number.isSafeInteger(Number(x)) && Number(x) > 0 && Number(x) < 1e15 ? Number(x) : null;
  var text = (x) => typeof x === "string" ? x.trim().replace(/\s+/g, " ") : "";
  var name = (x) => text(x).length <= 2e3 ? text(x) : "";
  var plain = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  var keys = (o, allowed) => plain(o) && Object.keys(o).every((k) => allowed.includes(k));
  var day = (x) => {
    if (typeof x !== "string" || x.length > 50 || !/^\d{4}-\d{2}-\d{2}(?:$|T| )/.test(x)) return null;
    const d = x.slice(0, 10), n = /* @__PURE__ */ new Date(d + "T00:00:00Z");
    return Number.isFinite(+n) && n.toISOString().slice(0, 10) === d ? d : null;
  };
  var list = (x, max = 500) => {
    if (typeof x === "string" && x.length <= 1e6) {
      try {
        x = JSON.parse(x);
      } catch {
        return null;
      }
    }
    return Array.isArray(x) && x.length <= max ? x : null;
  };
  function validateHubPolicy(v) {
    if (!keys(v, ["schema", "ct", "contractId", "centerCode", "createdDate", "capturedAt", "context", "firstGroupId", "voucher", "product", "groups"]) || v.schema !== HUB_POLICY_SCHEMA || !/^\w+-CT-\d{4,20}$/.test(v.ct) || id(v.contractId) !== v.contractId || !name(v.centerCode) || v.centerCode.length > 200 || day(v.createdDate) !== v.createdDate || typeof v.capturedAt !== "string" || !Number.isFinite(Date.parse(v.capturedAt)) || v.firstGroupId !== null && !id(v.firstGroupId)) return false;
    if (v.voucher !== null && (!keys(v.voucher, ["code", "type", "amount", "rate", "maximum", "typeId"]) || !name(v.voucher.code) || v.voucher.code.length > 150 || !["amount", "percent"].includes(v.voucher.type) || !num(v.voucher.maximum) || v.voucher.maximum < 0 || v.voucher.maximum > 1e13 || v.voucher.typeId !== null && id(v.voucher.typeId) !== v.voucher.typeId || v.voucher.type === "amount" && (!num(v.voucher.amount) || v.voucher.amount <= 0 || v.voucher.amount > 1e13 || v.voucher.rate !== null) || v.voucher.type === "percent" && (!num(v.voucher.rate) || v.voucher.rate <= 0 || v.voucher.rate > 1 || v.voucher.amount !== null))) return false;
    const c = v.context, p = v.product;
    if (!keys(c, ["centerId", "groupPeopleId", "productTypeId", "contractTypeId", "bundleId", "giftCodeTypeId", "installment", "upgrade"]) || ["centerId", "groupPeopleId", "productTypeId", "contractTypeId"].some((k) => id(c[k]) !== c[k]) || ["bundleId", "giftCodeTypeId"].some((k) => c[k] !== null && id(c[k]) !== c[k]) || typeof c.installment !== "boolean" || typeof c.upgrade !== "boolean") return false;
    if (!keys(p, ["groupId", "priceId", "typeId", "packageId", "hourWeekId", "priceName", "packageName", "hourWeekName", "units", "unitPrice", "monthHours", "weekHours"]) || ["groupId", "priceId", "packageId", "hourWeekId"].some((k) => id(p[k]) !== p[k]) || ![1, 2].includes(p.typeId) || ["priceName", "packageName", "hourWeekName"].some((k) => !name(p[k]) || p[k].length > 200) || !num(p.units) || p.units <= 0 || p.units > 520 || !num(p.unitPrice) || p.unitPrice <= 0 || p.unitPrice > 1e10 || ["monthHours", "weekHours"].some((k) => p[k] !== null && (!num(p[k]) || p[k] <= 0 || p[k] > 1e3))) return false;
    if (!list(v.groups, 100) || new Set(v.groups.map((g) => g?.id)).size !== v.groups.length || JSON.stringify(v).length > 3e5) return false;
    return v.groups.every((g) => keys(g, ["id", "name", "type", "priority", "sort", "max", "with", "discounts"]) && id(g.id) === g.id && !!name(g.name) && [1, 2, 3].includes(g.type) && num(g.priority) && Math.abs(g.priority) < 1e6 && num(g.sort) && Math.abs(g.sort) < 1e6 && num(g.max) && g.max >= 0 && g.max <= 100 && (g.with === null || !!list(g.with, 100) && g.with.every((n) => id(n) === n)) && !!list(g.discounts, 200) && new Set(g.discounts.map((d) => d?.id)).size === g.discounts.length && g.discounts.every((d) => keys(d, ["id", "name", "detail"]) && id(d.id) === d.id && !!name(d.name) && keys(d.detail, ["groupId", "rule", "installment", "percent", "amount", "months", "installmentPercent", "installmentAmount", "installmentMonths"]) && d.detail.groupId === p.groupId && (d.detail.rule === null || ["default", "last"].includes(d.detail.rule)) && (d.detail.installment === null || typeof d.detail.installment === "boolean") && ["percent", "amount", "months", "installmentPercent", "installmentAmount", "installmentMonths"].every((k) => d.detail[k] === null || num(d.detail[k]) && d.detail[k] >= 0 && d.detail[k] <= (k.toLowerCase().includes("percent") ? 100 : k.toLowerCase().includes("months") ? 120 : 1e13))));
  }

  // src/core/hub-document.mjs
  var HUB = "https://hub24.apollo.vn:7777";
  var hubDocumentCode = (value) => {
    const code = String(value ?? "").trim().toUpperCase();
    return /^[A-Z0-9]+-(?:CT|DEP)-\d{4,20}$/.test(code) ? code : null;
  };
  function hubDocumentId(value, code) {
    try {
      const u = new URL(value), kind = hubDocumentCode(code)?.includes("-DEP-") ? "deposit" : "contract";
      if (!hubDocumentCode(code) || u.origin !== HUB || u.username || u.password || u.hash) return null;
      const match = new RegExp("^/" + kind + "/(?:" + (kind === "deposit" ? "detail|view" : "detail") + ")/([1-9]\\d{0,14})/?$", "i").exec(u.pathname);
      if (match && !u.search) return match[1];
      if (kind === "deposit" && /^\/deposit\/(?:detail|view)\/?$/i.test(u.pathname) && u.searchParams.size === 1) {
        const id4 = u.searchParams.get("id") ?? u.searchParams.get("depositId");
        if (/^[1-9]\d{0,14}$/.test(id4 ?? "")) return id4;
      }
      return null;
    } catch {
      return null;
    }
  }

  // src/core/hub-payment-kind.mjs
  var hubPaymentType = (p) => String(p?.PaymentTypeName || p?.PaymentType || p?.type || "").trim();
  var outgoingHubPayment = (p) => Number(p?.PaymentTypeId ?? p?.typeId) === 8 || /\b(?:moving|transfer)[\s-]*out\b/i.test(hubPaymentType(p));
  var internalMethod = (method) => /deposit[\s-]+to[\s-]+contract/i.test(method) || /^\s*(?:internal[\s-]+)?(?:transfer|moving)(?:[\s-]*(?:in|out|fee))?\s*$/i.test(method);
  function internalHubPayment(p) {
    const type = hubPaymentType(p);
    return outgoingHubPayment(p) || Number(p?.PaymentTypeId ?? p?.typeId) === 10 || /^other$/i.test(type) || /transfer|moving|deposit[\s-]+to[\s-]+contract/i.test(type) || internalMethod(String(p?.method ?? ""));
  }
  var PAID_STATUS = /^(?:paid|completed?|done|success(?:ful)?|đã thanh toán|đã thu|hoàn thành|hoàn tất)$/i;
  var UNPAID_STATUS = /^(?:unpaid|pending|waiting|cancel(?:l?ed)?|void|failed|chưa thanh toán|chờ thanh toán|đã hủy|hủy)$/i;
  function hubPaymentPaid(raw) {
    const flag = raw?.IsComplete ?? raw?.IsPaid ?? raw?.Complete;
    if (flag === true || flag === 1 || /^(?:true|1)$/i.test(typeof flag === "string" ? flag.trim() : "")) return true;
    if (flag === false || flag === 0 || /^(?:false|0)$/i.test(typeof flag === "string" ? flag.trim() : "")) return false;
    const status = [raw?.StatusName, raw?.PaymentStatusName, raw?.Status, raw?.PaymentStatus].find((v) => typeof v === "string" && v.trim());
    if (!status) return null;
    const s = status.trim().replace(/\s+/g, " ");
    return PAID_STATUS.test(s) ? true : UNPAID_STATUS.test(s) ? false : null;
  }

  // src/core/hub-upgrade.mjs
  var HUB2 = "https://hub24.apollo.vn:7777";
  var text2 = (v) => typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  var id2 = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? "")) ? String(v) : null;
  var ct = (v) => hubDocumentCode(v)?.includes("-CT-") ? hubDocumentCode(v) : null;
  var upgradeDate = (v) => {
    const s = text2(v), m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s), day2 = m ? m[3] + "-" + m[2] + "-" + m[1] : /^\d{4}-\d\d-\d\d(?:$|T| )/.test(s) ? s.slice(0, 10) : null;
    return day2 && Number.isFinite(Date.parse(day2)) && (/* @__PURE__ */ new Date(day2 + "T00:00:00Z")).toISOString().slice(0, 10) === day2 ? day2 : null;
  };
  var upgradeDirection = (value) => ({ "upgrade from contract": "from", "upgraded from contract": "from", "upgrade to contract": "to", "upgraded to contract": "to" })[text2(value).toLowerCase().replace(/[\s:*]+$/, "")] ?? null;
  var urlFor = (value) => HUB2 + "/contract/detail/" + value;
  var linkId = (value) => {
    try {
      return hubDocumentId(new URL(value, HUB2).href, "QA-CT-000001");
    } catch {
      return null;
    }
  };
  function validUpgradeLinks(values) {
    return Array.isArray(values) && values.length <= 20 && values.every((v) => v && Object.keys(v).every((k) => ["direction", "ct", "id", "url", "date"].includes(k)) && ["from", "to"].includes(v.direction) && (v.ct === null || ct(v.ct) === v.ct) && id2(v.id) === v.id && v.url === urlFor(v.id) && (v.date === null || upgradeDate(v.date) === v.date));
  }
  function projectUpgradeLinks(root) {
    const rows = [];
    for (const [direction, prefixes] of [["from", ["UpgradeFromContract", "UpgradedFromContract"]], ["to", ["UpgradeToContract", "UpgradedToContract"]]]) {
      for (const prefix of prefixes) {
        const nested = root?.[prefix], object = nested && typeof nested === "object" ? nested : {};
        const value = id2(root?.[prefix + "Id"] ?? object.ContractId ?? object.Id);
        if (!value) continue;
        const code = ct(root?.[prefix + "No"] ?? root?.[prefix + "Code"] ?? object.ContractNo ?? object.ContractCode ?? nested);
        const date2 = upgradeDate(root.UpgradeDate ?? root.UpgradedDate ?? (direction === "from" ? root.CreatedDate ?? root.CreatedTime : null));
        rows.push({ direction, ct: code, id: value, url: urlFor(value), date: date2 });
      }
    }
    return [...new Map(rows.map((r) => [r.direction + "|" + r.id, r])).values()];
  }
  function upgradeLinksFromDocument(root, { staticDocument = false } = {}) {
    const visible = (e) => !!e && !e.hidden && e.getAttribute?.("aria-hidden") !== "true" && !e.closest?.('[hidden],[aria-hidden="true"],.ng-hide,script,template') && (staticDocument || !e.getClientRects || e.getClientRects().length > 0);
    const query = (e, s) => [...e?.querySelectorAll?.(s) ?? []], rows = [];
    for (const label2 of query(root, 'label,dt,th,td,.control-label,.form-label,[class*="col-"]')) {
      const direction = upgradeDirection(label2.textContent);
      if (!direction || !visible(label2)) continue;
      let cursor = label2;
      for (let depth = 0; cursor && depth < 4; depth++, cursor = cursor.parentElement) {
        const sibling = cursor.nextElementSibling;
        if (!sibling || !visible(sibling)) continue;
        const links = query(sibling, "a[href]");
        if (sibling.tagName === "A") links.push(sibling);
        const choices = links.filter(visible).map((a) => {
          const code = ct(a.innerText ?? a.textContent), value = linkId(a.getAttribute?.("href") ?? a.href);
          return code && value ? { direction, ct: code, id: value, url: urlFor(value), date: null } : null;
        }).filter(Boolean);
        if (choices.length) {
          rows.push(...choices);
          break;
        }
        if (query(sibling, "label,dt,th,.control-label").length) break;
      }
    }
    return [...new Map(rows.map((r) => [r.direction + "|" + r.id, r])).values()].slice(0, 20);
  }
  function mergeUpgradeLinks(facts, links) {
    if (!facts || !validUpgradeLinks(links)) return facts;
    const rows = [...facts.upgrades ?? [], ...links], byKey = /* @__PURE__ */ new Map();
    for (const row of rows) {
      if (row.id === facts.contractId || row.ct === facts.ct) continue;
      const key = row.direction + "|" + row.id, prior = byKey.get(key);
      byKey.set(key, prior ? { ...prior, ct: prior.ct ?? row.ct, date: prior.date ?? row.date } : row);
    }
    return { ...facts, upgrades: [...byKey.values()] };
  }
  function upgradeEdges(facts) {
    const docs = (facts ?? []).filter(Boolean), byId = new Map(docs.map((f) => [f.contractId, f])), edges = [];
    for (const f of docs) for (const link of f.upgrades ?? []) {
      if (!validUpgradeLinks([link])) continue;
      const other = byId.get(link.id), otherCode = link.ct ?? other?.ct;
      if (!ct(otherCode) || other && other.ct !== otherCode || otherCode === f.ct) continue;
      const from = link.direction === "from" ? otherCode : f.ct, to = link.direction === "from" ? f.ct : otherCode;
      const fromId = link.direction === "from" ? link.id : f.contractId, toId = link.direction === "from" ? f.contractId : link.id;
      const date2 = link.date ?? (link.direction === "from" ? f.contractDate : other?.contractDate) ?? null;
      edges.push({ from, to, fromId, toId, date: date2, url: link.url });
    }
    return [...new Map(edges.map((e) => [JSON.stringify([e.from, e.to, e.date]), e])).values()];
  }
  function upgradeAncestors(facts) {
    const docs = [facts, ...facts?.relatedFinance ?? []], edges = upgradeEdges(docs), known = /* @__PURE__ */ new Set([facts?.ct]);
    for (let depth = 0; depth < 16; depth++) {
      const n = known.size;
      for (const e of edges) if (known.has(e.to)) known.add(e.from);
      for (const f of docs) if (known.has(f?.ct) && f.movements?.state === "read") {
        for (const m of f.movements.rows) if (m.to === f.ct && m.amount > 0) known.add(m.from);
      }
      if (known.size === n) break;
    }
    return known;
  }

  // src/core/hub-invoice.mjs
  var clean2 = (v) => typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  var invoiceNumber = (v) => {
    const s = typeof v === "number" && Number.isSafeInteger(v) ? String(v) : clean2(v);
    return /^\d{1,20}$/.test(s) && /[1-9]/.test(s) ? s : null;
  };
  var eInvoiceKey = (v) => {
    const s = clean2(v);
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? s : null;
  };
  var invoiceReference = (v) => invoiceNumber(v) ?? eInvoiceKey(v);
  function paymentReceiptReference(value, invoiceColumn = false) {
    const marked = typeof value === "string" && /\(E-Invoice\)\s*$/i.test(value);
    const ref = marked ? value.replace(/\s*\(E-Invoice\)\s*$/i, "") : value;
    return invoiceColumn || marked ? invoiceReference(ref) : eInvoiceKey(ref);
  }
  function invoiceKeyFromURL(value) {
    try {
      const u = new URL(value, "https://hub24.apollo.vn:7777");
      if (u.origin !== "https://hub24.apollo.vn:7777" || u.username || u.password || u.search || u.hash) return null;
      const m = /^\/Downloads\/EInvoice\/([^/]+)\.pdf$/i.exec(u.pathname);
      return eInvoiceKey(m?.[1]);
    } catch {
      return null;
    }
  }
  function invoiceDay(v) {
    const s = clean2(v);
    let day2 = /^(\d{4}-\d{2}-\d{2})(?:$|T| )/.exec(s)?.[1];
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (!day2 && m) day2 = m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
    return day2 && Number.isFinite(Date.parse(day2)) && (/* @__PURE__ */ new Date(day2 + "T00:00:00Z")).toISOString().slice(0, 10) === day2 ? day2 : null;
  }
  var money = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1e13 ? v : null;
  function validateInvoice(v) {
    return !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).every((k) => ["number", "date", "amount", "source", "conflicts"].includes(k)) && invoiceNumber(v.number) === v.number && (v.date === null || invoiceDay(v.date) === v.date) && (v.amount === null || money(v.amount) === v.amount) && ["payment-api", "learner-payments", "e-invoice-pdf"].includes(v.source) && Array.isArray(v.conflicts) && v.conflicts.length <= 4 && v.conflicts.every((k) => ["number", "date", "amount", "key"].includes(k));
  }
  function projectPaymentInvoice(raw, source = "payment-api") {
    const receipt = paymentReceiptReference(raw?.ReceiptNo);
    const key = [raw?.EInvoiceFKey, raw?.EInvoiceGuid, raw?.EInvoiceId, raw?.EInvoice, receipt].map(eInvoiceKey).find(Boolean);
    let number2 = [raw?.InvoiceNo, raw?.InvoiceNumber, raw?.EInvoiceNo, receipt].map(invoiceNumber).find(Boolean);
    if (!number2 && key && typeof raw.EInvoiceCode === "string") {
      const suffix = raw.EInvoiceCode.split(key + "_");
      if (suffix.length === 2) number2 = invoiceNumber(suffix[1]);
    }
    const ref = number2 ?? key ?? invoiceReference(raw?.EInvoiceId ?? raw?.EInvoice);
    return {
      ...ref ? { invoiceRef: ref } : {},
      ...key ? { eInvoiceKey: key } : {},
      ...[1, 2].includes(raw?.EInvoiceVersion) ? { eInvoiceVersion: raw.EInvoiceVersion } : {},
      ...number2 ? { invoice: { number: number2, date: invoiceDay(raw.InvoiceDate ?? raw.EInvoiceDate ?? raw.IssueDate), amount: money(raw.InvoiceAmount ?? raw.InvoiceTotal), source, conflicts: [] } } : {}
    };
  }
  function mergePaymentInvoice(row, extra) {
    const a = row.invoice, b = extra?.invoice;
    let invoice = a ?? b;
    const conflicts = [...a?.conflicts ?? [], ...b?.conflicts ?? []];
    const numberA = a?.number ?? invoiceNumber(row.invoiceRef), numberB = b?.number ?? invoiceNumber(extra?.invoiceRef);
    const numberConflict = !!numberA && !!numberB && numberA.replace(/^0+/, "") !== numberB.replace(/^0+/, "");
    if (numberConflict) conflicts.push("number");
    if (a && b) {
      if (a.date && b.date && a.date !== b.date) conflicts.push("date");
      if (a.amount !== null && b.amount !== null && Math.abs(a.amount - b.amount) > 1) conflicts.push("amount");
      invoice = { ...a, number: b.source === "e-invoice-pdf" ? b.number : a.number, date: a.date ?? b.date, amount: a.amount ?? b.amount, source: b.source === "e-invoice-pdf" ? b.source : a.source };
    }
    const keyA = row.eInvoiceKey ?? eInvoiceKey(row.invoiceRef), keyB = extra?.eInvoiceKey ?? eInvoiceKey(extra?.invoiceRef);
    if (keyA && keyB && keyA.toLowerCase() !== keyB.toLowerCase()) conflicts.push("key");
    if (!invoice && numberConflict) invoice = { number: numberA, date: null, amount: null, source: "payment-api" };
    if (invoice && !numberConflict && numberA && numberB) invoice = { ...invoice, number: numberA.length >= numberB.length ? numberA : numberB };
    if (invoice) invoice = { ...invoice, conflicts: [...new Set(conflicts)] };
    return {
      ...row,
      ...!row.invoiceRef && extra?.invoiceRef ? { invoiceRef: extra.invoiceRef } : {},
      ...!row.eInvoiceKey && (keyA || keyB) ? { eInvoiceKey: keyA ?? keyB } : {},
      ...!row.eInvoiceVersion && extra?.eInvoiceVersion ? { eInvoiceVersion: extra.eInvoiceVersion } : {},
      ...invoice ? { invoice } : {}
    };
  }
  var HUB_FINANCE_REVISION = 4;

  // src/core/hub-contract.mjs
  var HUB_CONTRACT_SCHEMA = "apollo-hub-contract/v1";
  var plain2 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  var text3 = (v) => typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  var id3 = (v) => /^[1-9]\d{0,14}$/.test(String(v ?? "")) ? String(v) : null;
  var number = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e13 ? v : null;
  var date = (v) => typeof v === "string" && v.length <= 50 && /^\d{4}-\d\d-\d\d(?:$|T| )/.test(v) && Number.isFinite(Date.parse(v)) ? v.slice(0, 10) : null;
  var exact = (v, names) => plain2(v) && Object.keys(v).every((k) => names.includes(k));
  function hubList(v, max = 500) {
    if (typeof v === "string" && v.length <= 1e6) {
      try {
        v = JSON.parse(v);
      } catch {
        return null;
      }
    }
    return Array.isArray(v) && v.length <= max ? v : null;
  }
  function contractDiscountFacts(root) {
    const values = ["ListDiscount", "Discounts"].map((k) => hubList(root?.[k], 100)).filter(Boolean);
    if (!values.length) return null;
    const rows = values.find((v) => v.length) ?? values[0], result = [];
    for (const r of rows) {
      if (!plain2(r)) return null;
      const group = text3(r.GroupDiscountName), name3 = normalizeHubDiscount(text3(r.DiscountName ?? r.Name)) ?? text3(r.DiscountName ?? r.Name);
      const full = normalizeHubDiscount(group && name3 && !name3.toLowerCase().startsWith(group.toLowerCase()) ? group + " - " + name3 : name3);
      if (!full || full === "0" || full.length > 2e3) return null;
      const type = [1, 2, 3].includes(r.GroupDiscountTypeId) ? r.GroupDiscountTypeId : null;
      result.push({ label: full, groupId: id3(r.GroupDiscountId), discountId: id3(r.DiscountId ?? r.ContractDiscountId), type, percent: number(r.PercentDiscount), amount: number(r.AmountDiscount), months: number(r.GiftMonths) });
    }
    return result;
  }
  var invoiceEvidence = invoiceReference;
  var paymentOwner = (v) => v.ContractDepositId ?? v.ContractId ?? v.DepositId;
  var hasPaymentOwner = (v, owner) => owner == null || paymentOwner(v) == null || id3(paymentOwner(v)) === String(owner);
  function paymentList(value, owner) {
    for (let depth = 0; depth < 3; depth++) {
      if (typeof value === "string" && value.length <= 1e6) {
        try {
          value = JSON.parse(value);
        } catch {
          return null;
        }
      }
      const list2 = hubList(value, 500);
      if (list2) return list2.every((r) => plain2(r) && hasPaymentOwner(r, owner)) ? list2 : null;
      if (!plain2(value) || !hasPaymentOwner(value, owner)) return null;
      value = value.ListPayment ?? value.ListPayments ?? value.Data ?? value.data ?? value.Result ?? value.result;
    }
    return null;
  }
  var paidAmount = (p) => number(p?.PaidAmount ?? p?.Amount);
  var paymentCode = (value) => /^[A-Z0-9]+-PAY-[A-Z0-9-]{3,30}$/i.test(text3(value)) ? text3(value).toUpperCase() : null;
  var outgoingKey = (p) => JSON.stringify([p.code, p.amount, p.date]);
  function mergeHubOutgoingPayments(...lists) {
    return [...new Map(lists.flat().map((p) => [outgoingKey(p), p])).values()].slice(0, 500);
  }
  function outgoingFromRaw(rows) {
    return mergeHubOutgoingPayments(rows.flatMap((p) => {
      if (!outgoingHubPayment(p) || hubPaymentPaid(p) !== true) return [];
      const code = paymentCode(p.PaymentCode), date2 = moveDay(p.TransferDate ?? p.CompleteDate ?? p.PaymentDate), amount = paidAmount(p);
      return code && date2 && amount > 0 ? [{ code, amount, date: date2 }] : [];
    }));
  }
  function projectContractPayments(value, contractId) {
    const list2 = paymentList(value, contractId);
    if (!list2) return null;
    const rows = [];
    for (const r of list2) {
      if (outgoingHubPayment(r)) continue;
      if (!id3(r.PaymentId) || paidAmount(r) === null) return null;
      const code = text3(r.PaymentCode);
      if (code.length > 150 || code && !/^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(code)) return null;
      rows.push({ id: id3(r.PaymentId), code, amount: paidAmount(r), totalAmount: number(r.TotalAmount), remaining: number(r.RemainAmount), typeId: id3(r.PaymentTypeId), type: hubPaymentType(r).slice(0, 200), method: text3(r.PaymentMethodTypeName || r.PaymentMethodName).slice(0, 200), scheduledDate: moveDay(r.ScheduledDate), completeDate: moveDay(r.CompleteDate ?? r.PaymentDate), complete: hubPaymentPaid(r), ...projectPaymentInvoice(r) });
    }
    return new Set(rows.map((r) => r.id)).size === rows.length ? rows : null;
  }
  var contractCode = hubDocumentCode;
  var moveDay = (v) => {
    const iso = date(v);
    if (iso) return iso;
    const match = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s|$)/.exec(text3(v));
    if (!match) return null;
    const candidate = match[3] + "-" + match[2] + "-" + match[1];
    return Number.isFinite(Date.parse(candidate)) && (/* @__PURE__ */ new Date(candidate + "T00:00:00Z")).toISOString().slice(0, 10) === candidate ? candidate : null;
  };
  function projectHubMovements(root, extraPayments = []) {
    if (!plain2(root)) return null;
    const ct2 = contractCode(root.ContractNo ?? root.ContractCode ?? root.DepositNo ?? root.DepositCode);
    if (!ct2) return null;
    const lists = [["out", ["ListMovingOut", "ListTransferOut", "MovingOut"]], ["in", ["ListMovingIn", "ListTransferIn", "MovingIn"]]];
    const rows = [];
    let hasList = false;
    for (const [direction, names] of lists) {
      const existing = names.find((name3) => root[name3] != null);
      if (!existing) continue;
      const list2 = hubList(root[existing], 200);
      if (!list2) return null;
      hasList = true;
      for (const item of list2) {
        if (!plain2(item)) return null;
        const from = contractCode(item.FromContractNo ?? item.FromContractCode ?? item.FromDepositNo ?? item.MovingInFrom ?? (direction === "out" ? ct2 : null));
        const to = contractCode(item.ToContractNo ?? item.ToContractCode ?? item.ToDepositNo ?? item.TransferTo ?? (direction === "in" ? ct2 : null));
        const amount = number(item.TransferAmount ?? item.MovingAmount ?? item.Amount);
        if (!from || !to || from === to || amount === null || amount <= 0) return null;
        if (direction === "out" && from !== ct2 || direction === "in" && to !== ct2) return null;
        const day2 = moveDay(item.TransferDate ?? item.MovingDate ?? item.MovingInDate ?? item.MovingOutDate ?? item.Date);
        const reference = text3(item.PaymentCode ?? item.TransferCode ?? "");
        if (!day2 || reference.length > 150 || reference && !/^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(reference)) return null;
        rows.push({ from, to, amount, date: day2, reference, direction });
      }
    }
    const explicitMoves = [...rows];
    for (const p of [...paymentList(root, id3(root.ContractId ?? root.DepositId ?? root.Id)) ?? [], ...extraPayments]) {
      const type = hubPaymentType(p), other = contractCode(p.RelatedContractDepositNo ?? p.RelatedContractNo ?? p.RelatedDepositNo), amount = paidAmount(p), day2 = moveDay(p.TransferDate ?? p.CompleteDate ?? p.PaymentDate), reference = text3(p.PaymentCode);
      const direction = outgoingHubPayment(p) || ct2.includes("-DEP-") && /deposit[ -]+to[ -]+contract/i.test(type) ? "out" : "in";
      if (!other || other === ct2 || hubPaymentPaid(p) !== true || !(amount > 0) || !day2 || /refund/i.test(type)) continue;
      if (direction === "in" && !internalHubPayment({ ...p, method: p.PaymentMethodTypeName || p.PaymentMethodName })) continue;
      if (reference && !/^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(reference)) continue;
      const from = direction === "out" ? ct2 : other, to = direction === "out" ? other : ct2;
      if (!explicitMoves.some((m) => m.from === from && m.to === to && m.date === day2) && !rows.some((m) => m.direction === direction && m.reference === reference && m.from === from && m.to === to && m.amount === amount && m.date === day2)) rows.push({ from, to, amount, date: day2, reference, direction });
      hasList = true;
    }
    return hasList ? rows : null;
  }
  function projectHubLearner(root) {
    const leadId = id3(root?.LeadId), kidId = id3(root?.KidId);
    return leadId && kidId ? { leadId, kidId, url: "https://hub24.apollo.vn:7777/lead/detail/" + leadId + "?s=" + kidId } : null;
  }
  function projectHubContract(root, { payments = null, paymentResponse, paymentState = "pending", capturedAt = (/* @__PURE__ */ new Date()).toISOString() } = {}) {
    const contractId = id3(root?.ContractId ?? root?.DepositId ?? root?.Id);
    const detailPayments = projectContractPayments(root, contractId);
    const endpointPayments = payments ?? projectContractPayments(paymentResponse, contractId);
    const rows = detailPayments?.length ? mergePaymentRows(detailPayments, endpointPayments ?? [], true) : endpointPayments ?? [];
    const responseRows = paymentList(paymentResponse, contractId) ?? [];
    const moves = projectHubMovements(root, responseRows);
    const outgoingPayments = outgoingFromRaw([...paymentList(root, contractId) ?? [], ...responseRows]);
    const result = {
      schema: HUB_CONTRACT_SCHEMA,
      ct: text3(root?.ContractNo ?? root?.ContractCode ?? root?.DepositNo ?? root?.DepositCode).toUpperCase(),
      contractId,
      capturedAt,
      discounts: contractDiscountFacts(root),
      payments: { state: endpointPayments !== null || detailPayments?.length ? "read" : paymentState, rows },
      movements: { state: moves === null ? "pending" : "read", rows: moves ?? [] },
      ...outgoingPayments.length ? { outgoingPayments } : {},
      financeRevision: HUB_FINANCE_REVISION
    };
    result.contractDate = upgradeDate(root?.CreatedDate ?? root?.CreatedTime);
    result.upgrades = projectUpgradeLinks(root);
    const learner = projectHubLearner(root);
    if (learner) result.learner = learner;
    result.payments = withoutOutgoingPayments(result.payments, result.movements, outgoingPayments);
    return validateHubContract(result) ? result : null;
  }
  function validateHubContract(v, depth = 0) {
    if (!exact(v, ["schema", "ct", "contractId", "capturedAt", "discounts", "payments", "movements", "learner", "relatedFinance", "financeRevision", "upgrades", "contractDate", "outgoingPayments"]) || v.schema !== HUB_CONTRACT_SCHEMA || hubDocumentCode(v.ct) !== v.ct || id3(v.contractId) !== v.contractId || typeof v.capturedAt !== "string" || !Number.isFinite(Date.parse(v.capturedAt)) || v.financeRevision !== void 0 && ![2, 3, HUB_FINANCE_REVISION].includes(v.financeRevision)) return false;
    if (v.outgoingPayments !== void 0 && (!hubList(v.outgoingPayments, 500) || !v.outgoingPayments.every((p2) => exact(p2, ["code", "amount", "date"]) && paymentCode(p2.code) === p2.code && number(p2.amount) === p2.amount && p2.amount > 0 && moveDay(p2.date) === p2.date && p2.date))) return false;
    if (v.upgrades !== void 0 && (!validUpgradeLinks(v.upgrades) || v.upgrades.some((r) => r.id === v.contractId || r.ct === v.ct))) return false;
    if (v.contractDate !== void 0 && v.contractDate !== null && upgradeDate(v.contractDate) !== v.contractDate) return false;
    if (v.learner !== void 0) {
      const l = v.learner;
      if (!exact(l, ["leadId", "kidId", "url"]) || id3(l.leadId) !== l.leadId || id3(l.kidId) !== l.kidId || l.url !== "https://hub24.apollo.vn:7777/lead/detail/" + l.leadId + "?s=" + l.kidId) return false;
    }
    if (v.relatedFinance !== void 0) {
      if (depth > 0 || !hubList(v.relatedFinance, 32) || new Set(v.relatedFinance.map((f) => f?.ct)).size !== v.relatedFinance.length || !v.relatedFinance.every((f) => f.ct !== v.ct && f.discounts === null && f.relatedFinance === void 0 && validateHubContract(f, depth + 1))) return false;
      const ancestors = upgradeAncestors(v);
      if (v.relatedFinance.some((f) => !(v.learner && f.learner?.kidId === v.learner.kidId) && !ancestors.has(f.ct))) return false;
    }
    if (v.discounts !== null && (!hubList(v.discounts, 100) || !v.discounts.every((d) => exact(d, ["label", "groupId", "discountId", "type", "percent", "amount", "months"]) && !!text3(d.label) && d.label.length <= 2e3 && ["groupId", "discountId"].every((k) => d[k] === null || id3(d[k]) === d[k]) && (d.type === null || [1, 2, 3].includes(d.type)) && ["percent", "amount", "months"].every((k) => d[k] === null || number(d[k]) === d[k] && d[k] >= 0 && d[k] <= (k === "percent" ? 100 : k === "months" ? 120 : 1e13))))) return false;
    if (v.movements !== void 0) {
      const m = v.movements;
      if (!exact(m, ["state", "rows"]) || !["read", "pending"].includes(m.state) || !hubList(m.rows, 400) || m.state === "pending" && m.rows.length) return false;
      if (!m.rows.every((x) => exact(x, ["from", "to", "amount", "date", "reference", "direction"]) && contractCode(x.from) === x.from && contractCode(x.to) === x.to && x.from !== x.to && number(x.amount) === x.amount && x.amount > 0 && moveDay(x.date) === x.date && typeof x.reference === "string" && x.reference.length <= 150 && (!x.reference || /^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(x.reference)) && ["out", "in"].includes(x.direction) && (x.direction === "out" && x.from === v.ct || x.direction === "in" && x.to === v.ct))) return false;
    }
    const p = v.payments;
    if (!exact(p, ["state", "rows"]) || !["read", "pending", "unavailable"].includes(p.state) || !hubList(p.rows, 500) || p.state !== "read" && p.rows.length || new Set(p.rows.map((r) => r.id ?? r.code)).size !== p.rows.length) return false;
    return p.rows.every((r) => exact(r, ["id", "code", "amount", "totalAmount", "remaining", "typeId", "type", "method", "scheduledDate", "completeDate", "complete", "invoiceRef", "eInvoiceKey", "eInvoiceVersion", "invoice"]) && (r.id === null && !!r.code || id3(r.id) === r.id) && typeof r.code === "string" && r.code.length <= 150 && (!r.code || /^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(r.code)) && number(r.amount) === r.amount && ["totalAmount", "remaining"].every((k) => r[k] === null || number(r[k]) === r[k]) && (r.typeId === null || id3(r.typeId) === r.typeId) && ["type", "method"].every((k) => typeof r[k] === "string" && r[k].length <= 200) && ["scheduledDate", "completeDate"].every((k) => r[k] === null || date(r[k]) === r[k]) && (r.complete === null || typeof r.complete === "boolean") && (r.invoiceRef === void 0 || invoiceEvidence(r.invoiceRef) === r.invoiceRef) && (r.eInvoiceKey === void 0 || eInvoiceKey(r.eInvoiceKey) === r.eInvoiceKey) && (r.eInvoiceVersion === void 0 || [1, 2].includes(r.eInvoiceVersion)) && (r.invoice === void 0 || validateInvoice(r.invoice))) && JSON.stringify(v).length <= 12e5;
  }
  var line = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
  var vnd = (v) => {
    const x = line(v).replace(/\s*(?:VND|VNĐ|đ|₫)\s*$/i, "").replace(/\s/g, "");
    if (!/^-?\d{1,3}(?:\.\d{3})*(?:,\d+)?$|^-?\d+(?:,\d+)?$/.test(x)) return null;
    const n = Number(x.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && Math.abs(n) <= 1e13 ? n : null;
  };
  var ddmmyyyy = (v) => {
    const match = /(\d{2})\/(\d{2})\/(\d{4})/.exec(line(v));
    if (!match) return null;
    const result = match[3] + "-" + match[2] + "-" + match[1];
    return moveDay(result);
  };
  var indexed = (headers, names) => {
    for (const name3 of names) {
      const i = headers.findIndex((h) => line(h).toLowerCase() === name3);
      if (i >= 0) return i;
    }
    return -1;
  };
  function mergePaymentRows(primary, extra, append = false) {
    const compatible = (a, b) => a.code && a.code.toUpperCase() === b.code.toUpperCase() && Math.abs(a.amount - b.amount) <= 1 && (!a.completeDate || !b.completeDate || a.completeDate === b.completeDate);
    const rows = primary.map((p) => {
      const matches = extra.filter((q2) => compatible(p, q2));
      if (matches.length !== 1) return p;
      const q = matches[0];
      const type = internalHubPayment(q) || !p.type || /^payment$/i.test(p.type) && q.type ? q.type : p.type;
      return mergePaymentInvoice({ ...p, type, typeId: p.typeId ?? q.typeId, method: p.method || q.method, completeDate: p.completeDate ?? q.completeDate, complete: p.complete ?? q.complete }, q);
    });
    return append ? [...rows, ...extra.filter((q) => !primary.some((p) => p.id && p.id === q.id || p.code && p.code.toUpperCase() === q.code.toUpperCase()))] : rows;
  }
  function withoutOutgoingPayments(payments, movements, observed = []) {
    if (payments?.state !== "read") return payments;
    const typed = new Set(observed.map((m) => m.code));
    const out = (movements?.rows ?? []).filter((m) => m.direction === "out" && m.reference);
    const rows = payments.rows.filter((p) => !outgoingHubPayment(p) && !typed.has(p.code.toUpperCase()) && !out.some((m) => m.reference.toUpperCase() === p.code.toUpperCase() && m.date === p.completeDate && Math.abs(m.amount - p.amount) <= 1));
    return { ...payments, rows };
  }
  var receiptHeaders = ["invoice no", "invoice number", "e-invoice", "e-invoice id", "receipt no", "receipt number"];
  function mergeMovementRows(first, second, acrossViews = false) {
    const exactKey = (m) => JSON.stringify([m.from, m.to, m.date, m.amount, m.direction, m.reference]);
    const byReference = (rows) => [...new Map(rows.map((m) => [exactKey(m), m])).values()];
    if (!acrossViews) return byReference([...first, ...second]);
    const groups = /* @__PURE__ */ new Map();
    for (const [index, list2] of [byReference(first), byReference(second)].entries()) for (const m of list2) {
      const key = JSON.stringify([m.from, m.to, m.date, m.amount, m.direction]);
      if (!groups.has(key)) groups.set(key, [[], []]);
      groups.get(key)[index].push(m);
    }
    return [...groups.values()].flatMap(([a, b]) => b.length > a.length || b.length === a.length && b.filter((m) => m.reference).length > a.filter((m) => m.reference).length ? b : a);
  }
  function projectHubDisplayedTables(tables, ct2) {
    const current = contractCode(ct2);
    if (!current || !Array.isArray(tables) || tables.length > 100) return null;
    let payments = null, movements = null;
    const outgoing = [];
    for (const table of tables) {
      if (!Array.isArray(table?.headers) || !Array.isArray(table.rows) || table.rows.length > 300) continue;
      const headers = table.headers.map((value) => line(value).toLowerCase().replace(/[?*]+$/, "").replace(/moving[ -]+(in|out)/g, "moving $1").trim()), rows = table.rows;
      const pcode = indexed(headers, ["payment code"]), paid = indexed(headers, ["paid amount"]), completed = indexed(headers, ["completed date"]);
      const pamount = indexed(headers, ["payment amount"]);
      if (pcode >= 0 && paid >= 0 && completed >= 0 && pamount >= 0) {
        const values = [], typeIndex = indexed(headers, ["payment type"]), invoiceIndex = indexed(headers, receiptHeaders);
        for (const [rowIndex, r] of rows.entries()) {
          if (!Array.isArray(r) || r.length < headers.length) continue;
          const code = paymentCode(r[pcode]), amount = vnd(r[paid]), total = vnd(r[pamount]), done = ddmmyyyy(r[completed]);
          if (!code || amount === null || total === null || amount < 0 || total < 0 || amount > total) continue;
          const type = line(r[typeIndex]).slice(0, 200) || "Payment";
          if (outgoingHubPayment({ type })) {
            if (done && amount > 0) outgoing.push({ code, amount, date: done });
            continue;
          }
          const linked = Array.isArray(table.invoices) ? table.invoices.find((x) => x.row === rowIndex && eInvoiceKey(x.key)) : null;
          const invoiceRef = paymentReceiptReference(r[invoiceIndex], !!headers[invoiceIndex] && !headers[invoiceIndex].startsWith("receipt ")) ?? linked?.key;
          const invoiceKey = linked?.key ?? eInvoiceKey(invoiceRef);
          values.push({ id: null, code, amount, totalAmount: total, remaining: vnd(r[indexed(headers, ["remain amount"])]) ?? null, typeId: null, type, method: line(r[indexed(headers, ["payment method"])]).slice(0, 200), scheduledDate: ddmmyyyy(r[indexed(headers, ["scheduled date"])]), completeDate: done, complete: !!done && amount > 0, ...invoiceRef ? { invoiceRef } : {}, ...invoiceKey ? { eInvoiceKey: invoiceKey } : {}, ...[1, 2].includes(linked?.version) ? { eInvoiceVersion: linked.version } : {} });
        }
        if (values.length && new Set(values.map((v) => v.code)).size === values.length) payments = values;
      }
      const out = indexed(headers, ["moving out amount"]), to = indexed(headers, ["transfer to", "moving out to"]), transferDate = indexed(headers, ["transfer date", "moving out date"]);
      const inAmount = indexed(headers, ["moving in amount"]), from = indexed(headers, ["moving in from", "transfer from"]), inDate = indexed(headers, ["moving in date", "transfer date"]);
      const direction = out >= 0 && to >= 0 && transferDate >= 0 ? "out" : inAmount >= 0 && from >= 0 && inDate >= 0 ? "in" : null;
      if (direction) {
        const list2 = [];
        for (const r of rows) {
          if (!Array.isArray(r) || r.length < headers.length) continue;
          const other = contractCode(r[direction === "out" ? to : from]), amt = vnd(r[direction === "out" ? out : inAmount]), day2 = ddmmyyyy(r[direction === "out" ? transferDate : inDate]);
          if (!other || other === current || amt === null || amt <= 0 || !day2) continue;
          const reference = line(r[indexed(headers, ["payment code", "transfer code"])]);
          if (reference && !/^[A-Za-z0-9][A-Za-z0-9_.:/-]*$/.test(reference)) continue;
          list2.push({ from: direction === "out" ? current : other, to: direction === "out" ? other : current, amount: amt, date: day2, reference, direction });
        }
        if (list2.length) movements = [...movements ?? [], ...list2];
      }
    }
    return { payments, movements, ...outgoing.length ? { outgoingPayments: mergeHubOutgoingPayments(outgoing) } : {} };
  }
  function mergeDisplayedHubContract(facts, tables, ct2) {
    if (!validateHubContract(facts) || facts.ct !== ct2) return null;
    const extra = projectHubDisplayedTables(tables, ct2);
    if (!extra) return facts;
    const payments = facts.payments.state === "read" && facts.payments.rows.length ? {
      ...facts.payments,
      rows: mergePaymentRows(facts.payments.rows, extra.payments ?? [], true)
    } : extra.payments !== null ? { state: "read", rows: extra.payments } : facts.payments;
    const rows = mergeMovementRows(facts.movements?.rows ?? [], extra.movements ?? [], true);
    const movements = facts.movements?.state === "read" || extra.movements !== null ? { state: "read", rows } : facts.movements ?? { state: "pending", rows: [] };
    const outgoing = mergeHubOutgoingPayments(facts.outgoingPayments ?? [], extra.outgoingPayments ?? []);
    const result = { ...facts, payments: withoutOutgoingPayments(payments, movements, outgoing), movements, ...outgoing.length ? { outgoingPayments: outgoing } : {} };
    return validateHubContract(result) ? result : facts;
  }
  function hubDisplayedTablesFromDocument(root, { staticDocument = false } = {}) {
    const result = [];
    const visible = (node) => !!node && !node.hidden && node.getAttribute?.("aria-hidden") !== "true" && !node.closest?.('[hidden],[aria-hidden="true"],.ng-hide') && (staticDocument || !node.getClientRects || node.getClientRects().length > 0);
    const value = (node) => line((staticDocument ? node.textContent : node.innerText ?? node.textContent) ?? "");
    const normalized = (v) => line(v).toLowerCase().replace(/moving[ -]+(in|out)/g, "moving $1").replace(/[?*]+$/, "").trim();
    for (const table of [...root.querySelectorAll("table")].slice(0, 100)) {
      if (!visible(table)) continue;
      let headers = null, rows = [], invoices = [];
      const flush = () => {
        if (headers) result.push({ headers, rows, ...invoices.length ? { invoices } : {} });
        headers = null;
        rows = [];
        invoices = [];
      };
      for (const tr of [...table.querySelectorAll("tr")].slice(0, 1e3)) {
        if (tr.closest("table") !== table || !visible(tr)) continue;
        const cells = [...tr.children].filter((n) => ["TH", "TD"].includes(n.tagName) && visible(n));
        const expanded = cells.flatMap((n) => Array.from({ length: Math.min(30, Math.max(1, Number(n.colSpan) || 1)) }, () => n)), values = expanded.map(value), folded = values.map(normalized);
        const hasHeader = cells.some((n) => n.tagName === "TH") || folded.includes("payment code");
        if (hasHeader) {
          flush();
          if (folded.includes("payment code") && folded.some((v) => /amount/.test(v))) headers = values;
          continue;
        }
        if (cells.length === 1 && /^(?:payment|moving[ -]?(?:in|out))$/i.test(value(cells[0]))) {
          flush();
          continue;
        }
        if (!headers || values.length !== headers.length || rows.length >= 300) continue;
        const invoiceIndex = indexed(headers.map(normalized), receiptHeaders), cell = expanded[invoiceIndex];
        if (cell) {
          const keys2 = new Set((value(cell).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) ?? []).filter(eInvoiceKey));
          let version;
          for (const a of [...cell.querySelectorAll?.("a") ?? []]) if (visible(a)) {
            const key = invoiceKeyFromURL(a.getAttribute?.("href"));
            if (key) keys2.add(key);
            const click = a.getAttribute?.("ng-click") ?? a.getAttribute?.("data-ng-click") ?? "", literal = /printEInvoice\(\s*['"]([0-9a-f-]{36})['"]\s*,\s*([12])\s*\)/i.exec(click);
            if (literal && eInvoiceKey(literal[1])) {
              keys2.add(literal[1]);
              version = Number(literal[2]);
            }
          }
          if (keys2.size === 1) invoices.push({ row: rows.length, key: [...keys2][0], ...version ? { version } : {} });
        }
        rows.push(values);
      }
      flush();
    }
    return result;
  }

  // src/core/voucher-errors.mjs
  var SKIPPABLE_VOUCHER_ERRORS = Object.freeze(["timeout", "hub_timeout", "hub_busy", "hub_unavailable", "hub_frame_unavailable"]);
  var skippableVoucherError = (code) => SKIPPABLE_VOUCHER_ERRORS.includes(code) || /^voucher_/.test(code ?? "");

  // src/core/hub-contract-amounts.mjs
  var AMOUNT_ROWS_LIMIT = 1e4;
  var LIMIT = 1e13;
  var plain3 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  var safeKey = (k) => typeof k === "string" && /^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(k) && !/token|session|pass|auth|secret|credential/i.test(k);
  var fold = (v) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  var contractCode2 = (v) => {
    const ct2 = hubDocumentCode(v);
    return ct2?.includes("-CT-") ? ct2 : null;
  };
  function hubMoney(value) {
    if (typeof value === "number") return Number.isFinite(value) && Math.abs(value) <= LIMIT ? Math.round(value * 100) / 100 : null;
    if (typeof value !== "string") return null;
    let s = value.replace(/\s|₫|đ|vnd|VND|VNĐ/g, "");
    if (!/^-?[\d.,]{1,24}$/.test(s) || !/\d/.test(s)) return null;
    const negative = s.startsWith("-");
    s = s.replace(/^-/, "");
    const decimal = /[.,](\d{1,2})$/.exec(s);
    const whole = (decimal ? s.slice(0, decimal.index) : s).replace(/[.,]/g, "");
    if (!/^\d+$/.test(whole)) return null;
    const n = Number(whole) + (decimal ? Number(decimal[1].padEnd(2, "0")) / 100 : 0);
    return Number.isFinite(n) && n <= LIMIT ? negative ? -n : n : null;
  }
  var ROLES = {
    paid: {
      names: ["PaidAmount", "TotalPaidAmount", "TotalPaid", "AmountPaid", "PaidMoney", "TotalPaidMoney", "MoneyPaid", "PaidTotal", "Paid"],
      pattern: /paid/i,
      exclude: /unpaid|remain|debt|need|must|before|percent|rate|date|time|status|^is|count|type|hour|id$/i
    },
    total: {
      names: ["FinalAmount", "FinalPayAmount", "FinalPaymentAmount", "TotalFinalAmount", "FinalPrice", "ContractAmount", "TotalAmount", "TotalMoney", "AmountAfterDiscount", "TotalPrice"],
      pattern: /^(?:final|total|contract)\w*(?:amount|money|price)$/i,
      exclude: /paid|remain|debt|discount|before|percent|rate|hour|count|gift/i
    },
    remaining: {
      names: ["RemainAmount", "RemainingAmount", "RemainMoney", "DebtAmount", "TotalDebt", "Debt", "UnpaidAmount", "OwedAmount", "TotalRemain", "Remain", "Remaining"],
      pattern: /remain|debt|unpaid|owe/i,
      exclude: /date|time|status|^is|count|percent|rate|hour|day/i
    }
  };
  var STUDENT = ["StudentCode", "KidCode", "StudentNo", "KidNo", "LearnerCode"];
  var STUDENT_NAME = ["StudentName", "KidName", "FullName", "KidFullName", "StudentFullName", "LearnerName"];
  var studentCode = (v) => typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(v.trim()) ? v.trim() : typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? String(v) : "";
  var name2 = (v) => typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, 200) : "";
  function records(value) {
    for (let depth = 0; depth < 4; depth++) {
      if (Array.isArray(value)) return value.length <= AMOUNT_ROWS_LIMIT ? value : null;
      if (!plain3(value)) return null;
      value = value.Data ?? value.data ?? value.Result ?? value.result ?? value.ListData ?? value.Items ?? value.items;
    }
    return null;
  }
  function pick(keys2, role) {
    const lower = new Map(keys2.map((k) => [k.toLowerCase(), k]));
    for (const n of role.names) {
      const k = lower.get(n.toLowerCase());
      if (k) return k;
    }
    const found = keys2.filter((k) => role.pattern.test(k) && !role.exclude.test(k));
    return found.length === 1 ? found[0] : null;
  }
  function projectContractAmounts(value) {
    const list2 = records(value);
    if (!list2) return null;
    const numeric = /* @__PURE__ */ new Set(), strings = /* @__PURE__ */ new Set();
    for (const r of list2.slice(0, 200)) {
      if (!plain3(r)) continue;
      for (const [k, v] of Object.entries(r)) {
        if (!safeKey(k)) continue;
        if (hubMoney(v) !== null && typeof v !== "boolean") numeric.add(k);
        else if (typeof v === "string") strings.add(k);
      }
    }
    const keys2 = [...numeric];
    const fields = { paid: pick(keys2, ROLES.paid), total: pick(keys2, ROLES.total), remaining: pick(keys2, ROLES.remaining) };
    for (const role of ["paid", "total", "remaining"]) if (fields[role] && Object.entries(fields).some(([other, k]) => other !== role && k === fields[role])) fields[role] = null;
    const all = [.../* @__PURE__ */ new Set([...numeric, ...strings])], lower = new Map(all.map((k) => [k.toLowerCase(), k]));
    fields.student = STUDENT.map((n) => lower.get(n.toLowerCase())).find(Boolean) ?? null;
    fields.studentName = STUDENT_NAME.map((n) => lower.get(n.toLowerCase())).find(Boolean) ?? null;
    const derived = !fields.paid && !!fields.total && !!fields.remaining;
    const rows = [];
    for (const r of list2) {
      if (!plain3(r)) continue;
      const ct2 = contractCode2(r.ContractNo);
      if (!ct2) continue;
      const total = fields.total ? hubMoney(r[fields.total]) : null, remaining = fields.remaining ? hubMoney(r[fields.remaining]) : null;
      const paid = fields.paid ? hubMoney(r[fields.paid]) : derived && total !== null && remaining !== null ? Math.round((total - remaining) * 100) / 100 : null;
      rows.push({ ct: ct2, paid, total, remaining, student: fields.student ? studentCode(r[fields.student]) : "", studentName: fields.studentName ? name2(r[fields.studentName]) : "" });
    }
    return { source: "network", fields, derived, rows, numericKeys: keys2.slice(0, 40), count: list2.length };
  }
  function mergeContractAmounts(a, b) {
    if (!a) return b ?? null;
    if (!b) return a;
    const better = b.fields.paid || b.derived ? b : a;
    const rows = new Map([...a.rows, ...b.rows].map((r) => [r.ct, r]));
    return { ...better, rows: [...rows.values()].slice(0, AMOUNT_ROWS_LIMIT), numericKeys: [.../* @__PURE__ */ new Set([...a.numericKeys, ...b.numericKeys])].slice(0, 40), count: a.count + b.count };
  }
  var TABLE = {
    paid: /^(?:total )?paid(?: amount| money)?$|^amount paid$|^(?:so )?tien da (?:dong|thu|thanh toan)$|^da (?:dong|thu|thanh toan)$|^tong (?:tien )?da (?:dong|thu|thanh toan)$/,
    total: /^(?:final )?(?:total )?(?:amount|money|price)(?: after discount)?$|^final pay(?:ment)? amount(?: contract)?$|^(?:gia tri|tong tien) (?:hop dong|ct)$|^contract amount$/,
    remaining: /^(?:remain|remaining|debt|unpaid)(?: amount| money)?$|^(?:so tien )?con (?:lai|no|thieu)$/,
    student: /^student (?:code|id|no)$|^ma (?:hoc vien|hv)$/,
    studentName: /^student(?: full)? name$|^(?:ten |ho ten |ho va ten )?hoc vien$|^full name$/
  };
  function amountsFromTable(table) {
    const headers = (table?.headers ?? []).map(fold);
    if (!headers.length || !Array.isArray(table.rows)) return null;
    const col = (role) => {
      const found = headers.map((h, i) => TABLE[role].test(h) ? i : -1).filter((i) => i >= 0);
      return found.length === 1 ? found[0] : -1;
    };
    const index = { paid: col("paid"), total: col("total"), remaining: col("remaining"), student: col("student"), studentName: col("studentName") };
    const derived = index.paid < 0 && index.total >= 0 && index.remaining >= 0, raw = table.headers;
    const fields = {
      paid: index.paid >= 0 ? String(raw[index.paid]).trim().slice(0, 60) : null,
      total: index.total >= 0 ? String(raw[index.total]).trim().slice(0, 60) : null,
      remaining: index.remaining >= 0 ? String(raw[index.remaining]).trim().slice(0, 60) : null,
      student: index.student >= 0 ? String(raw[index.student]).trim().slice(0, 60) : null,
      studentName: index.studentName >= 0 ? String(raw[index.studentName]).trim().slice(0, 60) : null
    };
    const rows = [];
    for (const cells of table.rows.slice(0, AMOUNT_ROWS_LIMIT)) {
      if (!Array.isArray(cells)) continue;
      const codes = [...new Set(cells.map((c) => String(c ?? "").match(/[A-Z0-9]+-CT-\d{4,20}/i)?.[0]).map(contractCode2).filter(Boolean))];
      if (codes.length !== 1) continue;
      const at = (i) => i >= 0 ? hubMoney(String(cells[i] ?? "")) : null, total = at(index.total), remaining = at(index.remaining);
      const paid = index.paid >= 0 ? at(index.paid) : derived && total !== null && remaining !== null ? Math.round((total - remaining) * 100) / 100 : null;
      rows.push({ ct: codes[0], paid, total, remaining, student: index.student >= 0 ? studentCode(String(cells[index.student] ?? "")) : "", studentName: index.studentName >= 0 ? name2(String(cells[index.studentName] ?? "")) : "" });
    }
    return { source: "table", fields, derived, rows, numericKeys: [], headers: raw.map((h) => String(h).trim().slice(0, 60)).filter(Boolean).slice(0, 40), count: rows.length };
  }
  function filterContractAmounts(value, codes) {
    if (!plain3(value) || !["network", "table"].includes(value.source) || !plain3(value.fields) || !Array.isArray(value.rows) || value.rows.length > AMOUNT_ROWS_LIMIT) return null;
    const label2 = (v) => v === null || v === void 0 ? null : typeof v === "string" && v.length <= 60 && !/[<>]/.test(v) ? v : void 0;
    const fields = {};
    for (const k of ["paid", "total", "remaining", "student", "studentName"]) {
      const v = label2(value.fields[k]);
      if (v === void 0) return null;
      fields[k] = v;
    }
    const wanted = codes ? new Set(codes.map(contractCode2).filter(Boolean)) : null, money2 = (v) => v === null || typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= LIMIT;
    const rows = /* @__PURE__ */ new Map();
    for (const r of value.rows) {
      if (!plain3(r)) return null;
      const ct2 = contractCode2(r.ct);
      if (!ct2 || !money2(r.paid) || !money2(r.total) || !money2(r.remaining)) return null;
      if (typeof r.student !== "string" || r.student && !studentCode(r.student) || typeof r.studentName !== "string" || r.studentName.length > 200) return null;
      if (wanted && !wanted.has(ct2)) continue;
      rows.set(ct2, { ct: ct2, paid: r.paid, total: r.total, remaining: r.remaining, student: r.student, studentName: r.studentName });
    }
    const names = (list2) => Array.isArray(list2) ? list2.filter((v) => typeof v === "string" && v.length <= 60 && !/[<>]/.test(v)).slice(0, 40) : [];
    return { source: value.source, fields, derived: value.derived === true, rows: [...rows.values()], numericKeys: names(value.numericKeys), headers: names(value.headers), count: Number.isSafeInteger(value.count) && value.count >= 0 ? Math.min(value.count, 1e6) : 0 };
  }
  var contractAmountsReadable = (value) => !!value && (!!value.fields?.paid || value.derived === true);

  // src/core/hub-course.mjs
  var HUB3 = "https://hub24.apollo.vn:7777";
  var text4 = (v) => String(v ?? "").trim().replace(/\s+/g, " ");
  var label = (v) => text4(v).replace(/[\s:*]+$/, "").replace(/\s*\/\s*/g, "/").toLowerCase();
  var courseLabel = (v) => COURSE_LABELS[label(v)] ?? null;
  var COURSE_FIELDS = ["courseFee", "hoursPerWeek", "package", "giftcode", "discount", "groupKoc", "contractType"];
  var courseReadComplete = (payload) => !!payload && (payload.readFinance ? payload.hubContract?.payments?.state === "read" || payload.hubContract?.movements?.state === "read" || !!payload.hubContract?.outgoingPayments?.length : payload.courseState === "empty" || ["courseFee", "hoursPerWeek", "package", "giftcode", "discount"].every((k) => payload[k] != null));
  var COURSE_LABELS = {
    "price name": "courseFee",
    "course fee koc": "courseFee",
    "hour/week": "hoursPerWeek",
    "hours/week": "hoursPerWeek",
    "hours per week": "hoursPerWeek",
    "package": "package",
    "package before discount": "package",
    "package (before discount)": "package",
    "student id": "student",
    "student code": "student",
    "giftcode no": "giftcode",
    "giftcode no.": "giftcode",
    "giftcode": "giftcode",
    "gift code": "giftcode",
    "discount apply": "discount",
    "promotion apply": "discount",
    "discount": "discount",
    "group koc": "groupKoc",
    "contract type": "contractType",
    "contract no": "contract",
    "contract no.": "contract",
    "contract code": "contract",
    "contract number": "contract",
    "deposit no": "contract",
    "deposit no.": "contract",
    "deposit code": "contract"
  };
  function coursePageFromDocument(root, { staticDocument = false, readFinance = false } = {}) {
    const visible = (e) => !!e && !e.hidden && e.getAttribute?.("aria-hidden") !== "true" && (!staticDocument ? !e.getClientRects || e.getClientRects().length > 0 : !e.closest?.('[hidden],[aria-hidden="true"],script,template'));
    const query = (e, s) => [...e?.querySelectorAll?.(s) ?? []];
    const controls = 'input:not([type="hidden"]):not([type="password"]),select,textarea';
    const valueOf = (element, key) => {
      if (!visible(element) || courseLabel(element.textContent)) return null;
      const inputs = ["INPUT", "SELECT", "TEXTAREA"].includes(element.tagName) ? [element] : query(element, controls).filter(visible);
      if (inputs.length) {
        if (inputs.length !== 1) return null;
        const input = inputs[0];
        if (["password", "hidden"].includes(String(input.type).toLowerCase()) || /token|session|pass|auth|secret|credential/i.test(input.name ?? "")) return null;
        return input.tagName === "SELECT" ? [...input.selectedOptions ?? []].map((e) => e.textContent).join(";") : input.value;
      }
      if (query(element, "label,dt,th,.control-label").some((e) => visible(e) && courseLabel(e.textContent))) return null;
      const value = element.innerText ?? element.textContent;
      return value;
    };
    const pairs = [];
    for (const node of query(root, 'label,dt,th,td,.control-label,.form-label,[class*="col-"]')) {
      const key = courseLabel(node.textContent);
      if (!key || !visible(node)) continue;
      const id4 = node.getAttribute?.("for"), control = node.control || (id4 ? root.getElementById?.(id4) : null);
      let value = control ? valueOf(control, key) : null;
      if (value == null) {
        let current = node;
        for (let level = 0; current && level < 4; level++, current = current.parentElement) {
          if (["BODY", "FORM", "TABLE", "FIELDSET"].includes(current.tagName)) break;
          const sibling = current.nextElementSibling;
          if (sibling) {
            value = valueOf(sibling, key);
            if (text4(value)) break;
          }
          const parent = current.parentElement;
          if (!parent || query(parent, "label,dt,th,.control-label,.form-label").filter((e) => visible(e) && courseLabel(e.textContent)).length > 1) break;
        }
      }
      if (key === "discount" && !normalizeHubDiscount(value, { wrappedOnly: label(node.textContent) === "discount" })) continue;
      if (text4(value)) pairs.push({ label: node.textContent, value: key === "discount" ? String(value).trim() : text4(value) });
    }
    return { titles: query(root, 'h1,h2,h3,h4,h5,h6,[role="heading"],.page-title,.content-header,.breadcrumb').filter(visible).map((e) => e.textContent), pairs, upgradeLinks: upgradeLinksFromDocument(root, { staticDocument }), ...readFinance ? { financeTables: hubDisplayedTablesFromDocument(root, { staticDocument }) } : {} };
  }
  function courseFailure(reason, fields = []) {
    const messages = { identity: "Kh\xF4ng x\xE1c minh \u0111\u01B0\u1EE3c duy nh\u1EA5t m\xE3 CT tr\xEAn ti\xEAu \u0111\u1EC1 ho\u1EB7c tr\u01B0\u1EDDng Contract code / Contract No.", student: "Student ID tr\xEAn Hub kh\xF4ng kh\u1EDBp h\u1ECDc vi\xEAn \u0111ang \u0111\u1ED1i chi\u1EBFu.", conflict: "C\xF3 nhi\u1EC1u gi\xE1 tr\u1ECB kh\xE1c nhau cho c\xF9ng tr\u01B0\u1EDDng Course info.", empty: "Ch\u01B0a t\xECm th\u1EA5y tr\u01B0\u1EDDng Course info c\xF3 nh\xE3n \u0111\u1ECDc \u0111\u01B0\u1EE3c tr\xEAn Hub.", format: "\u0110\u1ECBnh d\u1EA1ng d\u1EEF li\u1EC7u Course info ch\u01B0a h\u1EE3p l\u1EC7.", loading: "Hub v\u1EABn \u0111ang t\u1EA3i Course info khi h\u1EBFt th\u1EDDi gian ch\u1EDD.", navigation: "Hub \u0111\xE3 chuy\u1EC3n kh\u1ECFi URL chi ti\u1EBFt CT \u0111\u01B0\u1EE3c y\xEAu c\u1EA7u." };
    const key = Object.hasOwn(messages, reason) ? reason : "empty", known = fields.filter((f) => COURSE_FIELDS.includes(f));
    return { type: "error", code: "course_unavailable", message: messages[key] + (known.length ? " Tr\u01B0\u1EDDng: " + known.join(", ") + "." : "") + " Ch\u01B0a l\u01B0u d\u1EEF li\u1EC7u CT n\xE0y.", diagnostic: { stage: "course", reason: key, fields: known } };
  }
  function courseRequest(v) {
    if (!v || typeof v !== "object" || typeof v.ct !== "string" || typeof v.student !== "string" || typeof v.url !== "string") return null;
    const ct2 = v.ct.trim().toUpperCase(), student = v.student.trim();
    if (!(v.readFinance === true ? hubDocumentCode(ct2) : /^[A-Z0-9]+-CT-\d{4,20}$/.test(ct2)) || !/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,149}$/.test(student) || Object.hasOwn(Object.prototype, student)) return null;
    try {
      const u = new URL(v.url);
      if (u.origin !== HUB3 || u.username || u.password || u.hash || !(v.readFinance === true ? hubDocumentId(u.href, ct2) : !u.search && /^\/contract\/detail\/[1-9]\d{0,14}\/?$/i.test(u.pathname)) || v.readPolicy !== void 0 && typeof v.readPolicy !== "boolean" || v.readFinance !== void 0 && typeof v.readFinance !== "boolean" || v.refreshFinance !== void 0 && typeof v.refreshFinance !== "boolean") return null;
      return { ct: ct2, student, url: u.href, ...v.readPolicy !== void 0 ? { readPolicy: v.readPolicy } : {}, ...v.readFinance !== void 0 ? { readFinance: v.readFinance } : {}, ...v.refreshFinance !== void 0 ? { refreshFinance: v.refreshFinance } : {} };
    } catch {
      return null;
    }
  }
  function coursePayload(v, expected) {
    const request = courseRequest(expected);
    if (!request || !v || typeof v !== "object" || Object.keys(v).some((k) => !["ct", "student", "url", "readPolicy", "readFinance", "refreshFinance", "courseState", "inheritedCourses", "hubContract", "hubPolicy", "hubPolicyError", ...COURSE_FIELDS].includes(k)) || v.ct !== request.ct || v.student !== request.student || v.url !== request.url) return null;
    const result = { ct: request.ct, student: request.student, url: request.url };
    if (request.readFinance === true) {
      if (!validateHubContract(v.hubContract) || v.hubContract.ct !== request.ct || v.hubContract.contractId !== hubDocumentId(request.url, request.ct)) return null;
      return { ...result, readFinance: true, courseState: "empty", ...Object.fromEntries(COURSE_FIELDS.map((k) => [k, null])), hubContract: { ...v.hubContract, discounts: null } };
    }
    for (const key of COURSE_FIELDS) {
      if (v[key] != null && (typeof v[key] !== "string" || !text4(v[key]) || text4(v[key]).length > (key === "discount" ? 2e3 : 200))) return null;
      result[key] = v[key] == null ? null : key === "discount" ? normalizeHubDiscount(v[key]) : text4(v[key]);
    }
    if (v.courseState !== void 0 && v.courseState !== "empty") return null;
    if (v.courseState === "empty") {
      if (!validateHubContract(v.hubContract) || v.hubContract.ct !== request.ct || v.hubContract.contractId !== request.url.replace(/\/$/, "").split("/").pop() || ["courseFee", "hoursPerWeek", "package"].some((k) => result[k] != null)) return null;
      result.courseState = "empty";
    }
    if (!COURSE_FIELDS.some((k) => result[k] !== null) && result.courseState !== "empty") return null;
    if (v.inheritedCourses !== void 0) {
      if (!Array.isArray(v.inheritedCourses) || v.inheritedCourses.length > 20 || new Set(v.inheritedCourses.map((s) => s?.ct)).size !== v.inheritedCourses.length) return null;
      const inherited = [];
      for (const source of v.inheritedCourses) {
        if (!source || source.inheritedCourses !== void 0 || source.ct === request.ct || source.student !== request.student) return null;
        const parsed = coursePayload(source, source);
        if (!parsed) return null;
        inherited.push(parsed);
      }
      result.inheritedCourses = inherited;
    }
    if (result.giftcode && /^\d[\d.,\s]*\s*(?:vnd|vnđ|đ|₫|%)$/i.test(result.giftcode)) result.giftcode = null;
    if (result.hoursPerWeek) {
      const hours = weeklyHours(result.hoursPerWeek);
      if (!(hours > 0 && hours <= 168)) return null;
      result.hoursPerWeek = hours + " hrs/week";
    }
    if (result.hoursPerWeek && !(parseFloat(result.hoursPerWeek) > 0 && parseFloat(result.hoursPerWeek) <= 168)) return null;
    const identity = pricingIdentity(result.courseFee, result.hoursPerWeek, result.package);
    if (identity.unit === "weeks" && identity.weeks) result.package = identity.weeks + " weeks";
    if (!result.package && identity.paymentMode === "once" && identity.courseMonths && identity.variant === "standard") result.package = identity.courseMonths + " months";
    if (v.hubPolicy != null) {
      if (!validateHubPolicy(v.hubPolicy) || v.hubPolicy.ct !== request.ct || String(v.hubPolicy.contractId) !== request.url.replace(/\/$/, "").split("/").pop()) return null;
      result.hubPolicy = v.hubPolicy;
    }
    if (v.hubPolicyError != null) {
      if (!HUB_POLICY_ERRORS.includes(v.hubPolicyError)) return null;
      result.hubPolicyError = v.hubPolicyError;
    }
    if (v.hubContract != null) {
      if (!validateHubContract(v.hubContract) || v.hubContract.ct !== request.ct || v.hubContract.contractId !== request.url.replace(/\/$/, "").split("/").pop()) return null;
      result.hubContract = v.hubContract;
    }
    return result;
  }
  function parseCoursePage(page, expected) {
    const request = courseRequest(expected);
    if (!request || page.url !== request.url) return { error: "identity" };
    const identity = [...page.titles ?? [], ...(page.pairs ?? []).filter((p) => courseLabel(p.label) === "contract").map((p) => p.value)];
    const linked = new Set(validUpgradeLinks(page.upgradeLinks) ? page.upgradeLinks.map((l) => l.ct).filter((ct2) => ct2 !== request.ct) : []);
    const codes = [...new Set(identity.flatMap((t) => text4(t).match(/[A-Z0-9]+-(?:CT|DEP)-\d{4,20}\b/gi) ?? []).map((v) => v.toUpperCase()))].filter((ct2) => !linked.has(ct2));
    if (codes.length !== 1 || codes[0] !== request.ct) return { error: "identity" };
    if (request.readFinance === true) {
      const facts = projectHubContract({ ContractId: hubDocumentId(request.url, request.ct), ContractNo: request.ct, ListCourseInfo: [] });
      const hubContract = mergeUpgradeLinks(mergeDisplayedHubContract(facts, page.financeTables ?? [], request.ct), page.upgradeLinks ?? []);
      const payload2 = coursePayload({ ...request, hubContract }, request);
      return payload2 ? { payload: payload2 } : { error: "format" };
    }
    const pairs = page.pairs ?? [], hasBefore = pairs.some((p) => /before discount/i.test(p.label) && COURSE_LABELS[label(p.label)] === "package"), values = {};
    for (const pair of pairs) {
      const key = COURSE_LABELS[label(pair.label)];
      if (!key || key === "contract" || hasBefore && key === "package" && !/before discount/i.test(pair.label)) continue;
      let value = key === "discount" ? normalizeHubDiscount(pair.value, { wrappedOnly: label(pair.label) === "discount" }) : text4(pair.value);
      if (!value) continue;
      if (["giftcode", "discount"].includes(key) && /^(?:0|[-—]+|none|no (?:giftcode|discount)|n\/a)$/i.test(value)) value = "0";
      else if (/^[-—]+$/.test(value) || value === "0") continue;
      (values[key] ??= /* @__PURE__ */ new Set()).add(value);
    }
    const conflicts = Object.entries(values).filter(([k, s]) => k !== "discount" && s.size > 1).map(([k]) => k);
    if (conflicts.length) return { error: "conflict", fields: conflicts };
    if (values.student && [...values.student][0] !== request.student) return { error: "student" };
    const upgradeFacts = page.upgradeLinks?.length ? mergeUpgradeLinks(projectHubContract({ ContractId: hubDocumentId(request.url, request.ct), ContractNo: request.ct, ListCourseInfo: [] }), page.upgradeLinks) : null;
    const payload = coursePayload({ ...request, ...Object.fromEntries(COURSE_FIELDS.map((k) => [k, values[k] ? [...values[k]].join(k === "discount" ? ";" : "") : null])), ...upgradeFacts ? { hubContract: upgradeFacts } : {} }, request);
    return payload ? { payload } : { error: COURSE_FIELDS.some((k) => values[k]) ? "format" : "empty", fields: COURSE_FIELDS.filter((k) => values[k]) };
  }
  function missingContractInputs(row) {
    if (row?.kind !== "contract" || !String(row.ct || row.cells?.contractTotal || "").includes("-CT-")) return [];
    const c = row.cells ?? {}, missing = ["H", "I", "J"].filter((k) => !text4(c[k]));
    if (row.hubReadMissing?.includes("giftcode") || !text4(c.K) || text4(c.K) === "0" && (Number(c.V) > 0 || text4(row.context?.voucherDescription) && text4(row.context.voucherDescription) !== "0")) missing.push("K");
    if (row.hubReadMissing?.includes("discount") || !text4(c.L) || text4(c.L) === "0" && Number(c.U) > 0) missing.push("L");
    return missing;
  }
  function contractInputPlan(rows, { refresh = false, completed = [], needsVoucher = () => false, needsPolicy = () => false } = {}) {
    const unique = /* @__PURE__ */ new Map(), students = /* @__PURE__ */ new Map();
    for (const row of rows ?? []) {
      const ct2 = text4(row.ct || row.cells?.contractTotal), student = text4(row.cells?.F);
      if (row.kind !== "contract" || !/^[A-Z0-9]+-CT-\d{4,20}$/.test(ct2) || !/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,149}$/.test(student) || Object.hasOwn(Object.prototype, student)) continue;
      (students.get(ct2) ?? (students.set(ct2, /* @__PURE__ */ new Set()), students.get(ct2))).add(student);
      unique.set(ct2 + "|" + student, row);
    }
    const done = new Set(completed);
    return [...unique.values()].filter((r) => (refresh || missingContractInputs(r).length > 0 || needsVoucher(r) || needsPolicy(r)) && students.get(text4(r.ct || r.cells.contractTotal)).size === 1 && !done.has(text4(r.ct || r.cells.contractTotal) + "|" + text4(r.cells.F)));
  }
  async function fillContractInputs(rows, io) {
    const results = [];
    for (const [index, row] of rows.entries()) {
      if (io.signal?.aborted) break;
      const ct2 = text4(row.ct || row.cells.contractTotal), student = text4(row.cells.F);
      let stage = "input";
      try {
        await io.progress?.("\u0110ang l\u1EA5y Input theo " + ct2 + "\u2026", { ct: ct2, student, studentName: String(row.cells.G ?? ""), index: index + 1, total: rows.length });
        let link = await io.loadLink(ct2);
        if (!courseRequest({ ct: ct2, student, url: link?.url ?? "" })) {
          const found = await io.lookup(ct2);
          if (io.signal?.aborted) break;
          if (found.ct !== ct2 || !courseRequest({ ct: ct2, student, url: found.url })) throw Error("Link Hub kh\xF4ng kh\u1EDBp CT nh\u1EADn.");
          link = await io.saveLink({ ct: ct2, url: found.url, version: link?.version ?? 0 });
        }
        if (io.signal?.aborted) break;
        const expected = { ct: ct2, student, url: link.url }, payload = await readContractInputs(row, expected, io);
        if (!payload) throw Error("Th\xF4ng tin tr\u1EA3 v\u1EC1 kh\xF4ng kh\u1EDBp CT / Student ID.");
        if (io.signal?.aborted) break;
        const saved = await io.save(row, payload);
        stage = "voucher";
        const completion = await io.afterSave?.(row, payload, saved);
        stage = "checkpoint";
        const checkpoint = await io.checkpoint?.(row, payload, saved);
        results.push({ ct: ct2, status: checkpoint?.complete === false ? "partial" : "saved", fields: [...COURSE_FIELDS.filter((k) => payload[k] !== null), ...payload.hubContract ? ["hubContract"] : [], ...payload.hubPolicy ? ["hubPolicy"] : []], missing: checkpoint?.missing ?? [], hubPolicyError: payload.hubPolicyError ?? null, ...completion ? { voucher: completion } : {} });
        io.saved?.(row, payload);
      } catch (e) {
        if (io.signal?.aborted) break;
        const skippedVoucher = stage === "voucher" && skippableVoucherError(e.code);
        results.push({ ct: ct2, status: "check", message: String(e.message ?? e) + (skippedVoucher ? " B\u1ECF qua Voucher c\u1EE7a CT n\xE0y trong l\u01B0\u1EE3t hi\u1EC7n t\u1EA1i; ti\u1EBFp t\u1EE5c CT kh\xE1c. CT c\xF2n thi\u1EBFu s\u1EBD \u0111\u01B0\u1EE3c th\u1EED l\u1EA1i khi l\u1EA5y ti\u1EBFp." : ""), ...skippedVoucher ? { voucher: { state: "unavailable" } } : {} });
        if (!skippedVoucher && !["index_unresolved", "not_found", "course_invalid", "course_empty", "course_unavailable", "timeout", "hub_timeout", "hub_frame_unavailable", "hub_busy"].includes(e.code)) break;
      }
      io.update?.([...results]);
    }
    return results;
  }
  async function readContractInputs(row, expected, io) {
    const payload = coursePayload(await io.read(expected), expected);
    if (!payload) return null;
    if (["courseFee", "hoursPerWeek", "package"].every((k) => payload[k] != null) || !row.sourceContracts?.length) return payload;
    const inherited = [];
    for (const ct2 of row.sourceContracts.slice(0, 20)) {
      if (io.signal?.aborted) break;
      try {
        await io.progress?.("CT " + expected.ct + " thi\u1EBFu Course info; \u0111ang \u0111\u1ECDc CT chuy\u1EC3n v\xE0o " + ct2 + "\u2026");
        let link = await io.loadLink(ct2);
        if (!courseRequest({ ct: ct2, student: expected.student, url: link?.url ?? "" })) {
          const found = await io.lookup(ct2);
          if (found.ct !== ct2 || !courseRequest({ ct: ct2, student: expected.student, url: found.url })) throw Object.assign(Error("Link CT chuy\u1EC3n v\xE0o kh\xF4ng kh\u1EDBp."), { code: "course_unavailable" });
          link = await io.saveLink({ ct: ct2, url: found.url, version: link?.version ?? 0 });
        }
        const donor = { ct: ct2, student: expected.student, url: link.url }, source = coursePayload(await io.read(donor), donor);
        if (source) inherited.push(source);
      } catch (e) {
        if (io.signal?.aborted) break;
        if (!["index_unresolved", "not_found", "course_invalid", "course_empty", "course_unavailable", "timeout", "hub_timeout", "hub_frame_unavailable"].includes(e.code)) throw e;
      }
    }
    return { ...payload, inheritedCourses: inherited };
  }
  return __toCommonJS(hub_course_exports);
})();

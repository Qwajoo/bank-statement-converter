export type Transaction = {
  date: string;
  description: string;
  debit: string;
  credit: string;
  balance: string | null;
  page: number;
  snippet: string;
  flags: string[];
};
export type SourceLine = { text: string; page: number; y?: number };
const amountPattern =
  /(?:^|\s)(\(?[-+]?(?:[$\u00a3\u20ac])?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}-?\)?(?:\s+(?:CR|DR))?)(?=\s|$)/gi;
function amountMatches(text: string) {
  return [...text.matchAll(amountPattern)];
}
type AmountInfo = { value: bigint; direction: "debit" | "credit" | null };
function amountInfo(raw: string): AmountInfo {
  const token = raw.trim().toUpperCase();
  return {
    value: cents(token),
    direction: /\bCR$/.test(token) || token.startsWith("+")
      ? "credit"
      : /\bDR$/.test(token) || token.startsWith("-") || token.startsWith("(") || /-$/.test(token)
        ? "debit"
        : null,
  };
}
function absoluteDecimal(value: bigint) {
  return decimal(value < 0n ? -value : value);
}
export function cents(value: string): bigint {
  const s = value.trim().replace(/[$\u00a3\u20ac\s,]/g, "").replace(/(?:CR|DR)$/i, "");
  if (!/^\(?[-+]?\d+(?:\.\d{1,2})?-?\)?$/.test(s))
    throw Error("invalid_amount");
  const negative = s.startsWith("-") || s.startsWith("(") || s.endsWith("-");
  const [a, b = ""] = s.replace(/[()+-]/g, "").split(".");
  return (BigInt(a) * 100n + BigInt(b.padEnd(2, "0"))) * (negative ? -1n : 1n);
}
export function decimal(n: bigint) {
  return (
    (n < 0n ? "-" : "") +
    (n < 0n ? -n : n) / 100n +
    "." +
    String((n < 0n ? -n : n) % 100n).padStart(2, "0")
  );
}
// Balance/summary lines (opening/closing balance, previous/new balance,
// brought/carried forward, b/f, b/fwd, c/d, c/fwd) are account states, not
// transactions, so they are skipped before amount parsing and never appended
// to a previous row's description.
function isBalanceLine(text: string) {
  return /\bopening\b|\bclosing\b|\bbalance\b|\bprevious\s+balance\b|\bnew\s+balance\b|\bbrought\s+forward\b|\bcarried\s+forward\b|\bb\/f(?:wd)?\b|\bc\/d\b|\bc\/f(?:wd)?\b/i.test(
    text,
  );
}
const dateSource =
  "(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[\\/-]\\d{1,2}(?:[\\/-]\\d{2,4})?|\\d{1,2}\\s+[A-Za-z]{3}(?:\\s+\\d{4})?)";
const rowStartPattern = new RegExp(`^(${dateSource})\\s+(.+)export type Transaction = {
  date: string;
  description: string;
  debit: string;
  credit: string;
  balance: string | null;
  page: number;
  snippet: string;
  flags: string[];
};
export type SourceLine = { text: string; page: number; y?: number };
const amountPattern =
  /(?:^|\s)(\(?[-+]?(?:[$\u00a3\u20ac])?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}-?\)?(?:\s+(?:CR|DR))?)(?=\s|$)/gi;
function amountMatches(text: string) {
  return [...text.matchAll(amountPattern)];
}
type AmountInfo = { value: bigint; direction: "debit" | "credit" | null };
function amountInfo(raw: string): AmountInfo {
  const token = raw.trim().toUpperCase();
  return {
    value: cents(token),
    direction: /\bCR$/.test(token) || token.startsWith("+")
      ? "credit"
      : /\bDR$/.test(token) || token.startsWith("-") || token.startsWith("(") || /-$/.test(token)
        ? "debit"
        : null,
  };
}
function absoluteDecimal(value: bigint) {
  return decimal(value < 0n ? -value : value);
}
export function cents(value: string): bigint {
  const s = value.trim().replace(/[$\u00a3\u20ac\s,]/g, "").replace(/(?:CR|DR)$/i, "");
  if (!/^\(?[-+]?\d+(?:\.\d{1,2})?-?\)?$/.test(s))
    throw Error("invalid_amount");
  const negative = s.startsWith("-") || s.startsWith("(") || s.endsWith("-");
  const [a, b = ""] = s.replace(/[()+-]/g, "").split(".");
  return (BigInt(a) * 100n + BigInt(b.padEnd(2, "0"))) * (negative ? -1n : 1n);
}
export function decimal(n: bigint) {
  return (
    (n < 0n ? "-" : "") +
    (n < 0n ? -n : n) / 100n +
    "." +
    String((n < 0n ? -n : n) % 100n).padStart(2, "0")
  );
}
// Balance/summary lines (opening/closing balance, previous/new balance,
// brought/carried forward, b/f, b/fwd, c/d, c/fwd) are account states, not
// transactions, so they are skipped before amount parsing and never appended
// to a previous row's description.
function isBalanceLine(text: string) {
  return /\bopening\b|\bclosing\b|\bbalance\b|\bprevious\s+balance\b|\bnew\s+balance\b|\bbrought\s+forward\b|\bcarried\s+forward\b|\bb\/f(?:wd)?\b|\bc\/d\b|\bc\/f(?:wd)?\b/i.test(
    text,
  );
}
);
const trailingPostDatePattern = new RegExp(`^${dateSource}\\s+`);
function isCreditCardPaymentToken(raw: string) {
  const token = raw.trim().toUpperCase();
  return (
    token.startsWith("(") ||
    token.startsWith("-") ||
    token.endsWith("-") ||
    /CR$/.test(token)
  );
}
function isPageHeaderLine(text: string) {
  return (
    /^\s*(?:page\s*\d+(?:\s*(?:of|\/)\s*\d+)?|\d+\s*(?:of|\/)\s*\d+|\d{1,3})\s*$/i.test(
      text,
    ) ||
    /\bbank\b|\bcredit\s+card\b|\baccount\b|\bacct\b|\ba\/c\b|\bcard\s+(?:number|no|ending)\b|\bstatement\s+period\b/i.test(
      text,
    ) ||
    (/\b(?:description|details|particulars)\b/i.test(text) &&
      /\b(?:amount|date|debit|credit|post)\b/i.test(text)) ||
    /\b(?:post|posting|transaction|trans)\s+date\b/i.test(text)
  );
}
export function parseStatement(lines: SourceLine[]): Transaction[] {
  const rows: Transaction[] = [];
  const header = lines.map((l) => l.text).join("\n");
  if (
    /^\s*(?:tax\s+)?invoice\b/im.test(header) &&
    !/\b(statement|account activity|transaction history)\b/i.test(header)
  )
    return [];
  const year = header.match(/\b20\d{2}\b/)?.[0];
  const hasBalanceHeading = /\bbalance\b/i.test(header);
  const hasDebitCreditHeading = /\bdebit\b[\s\S]*\bcredit\b/i.test(header);
  const isCreditCard =
    /credit\s+card|card\s+statement|minimum\s+payment|payment\s+due|credit\s+limit/i.test(
      header,
    );
  const firstTxnOnPage = new Map<number, number>();
  lines.forEach((l, i) => {
    if (
      !firstTxnOnPage.has(l.page) &&
      rowStartPattern.test(l.text.trim()) &&
      !isBalanceLine(l.text)
    )
      firstTxnOnPage.set(l.page, i);
  });
  const beginText = lines.find((l) =>
    /beginning\s+balance|opening\s+balance|previous\s+balance|balance\s+brought\s+forward/i.test(
      l.text,
    ),
  )?.text;
  const begin = beginText ? amountMatches(beginText).at(-1)?.[1] : undefined;
  let previous = begin ? cents(begin) : null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.text.trim().match(rowStartPattern);
    if (!m) {
      const last = rows.at(-1);
      if (!last || !line.text.trim() || isBalanceLine(line.text)) continue;
      const firstTxn = firstTxnOnPage.get(line.page);
      if (
        line.page !== last.page &&
        ((firstTxn !== undefined && i < firstTxn) ||
          isPageHeaderLine(line.text))
      )
        continue;
      if (
        !/balance|statement|account|page|date|debit|credit|total/i.test(
          line.text,
        ) &&
        !/[\d,.]+\.\d{2}/.test(line.text)
      ) {
        last.description += " " + line.text.trim();
        last.snippet += "\n" + line.text;
      }
      continue;
    }
    if (isBalanceLine(line.text)) continue;
    // Strip a leading Post Date when the row carries Transaction Date + Post Date.
    const body = m[2].replace(trailingPostDatePattern, "");
    const nums = amountMatches(body);
    if (!nums.length) {
      rows.push({
        date: m[1],
        description: body,
        debit: "0.00",
        credit: "0.00",
        balance: null,
        page: line.page,
        snippet: line.text,
        flags: ["Amount columns unresolved; edit this candidate row"],
      });
      continue;
    }
    const columns = nums.length >= 3 ? nums.slice(-3) : nums,
      flags: string[] = [];
    const description = body.slice(0, columns[0].index).trim();
    if (isBalanceLine(description)) continue;
    const parsed = columns.map((n) => amountInfo(n[1]));
    let debit = "0.00",
      credit = "0.00",
      balance: string | null = null;
    if (parsed.length === 3) {
      debit = absoluteDecimal(parsed[0].value);
      credit = absoluteDecimal(parsed[1].value);
      balance = decimal(parsed[2].value);
      flags.push("Verify debit/credit column mapping");
    } else if (parsed.length === 2 && hasDebitCreditHeading && !hasBalanceHeading) {
      debit = absoluteDecimal(parsed[0].value);
      credit = absoluteDecimal(parsed[1].value);
    } else {
      const amount = parsed[0];
      const balanceValue = parsed[1]?.value ?? null;
      if (balanceValue !== null) balance = decimal(balanceValue);
      let amountValue = amount.value;
      let direction = amount.direction;
      if (balanceValue !== null && previous !== null) {
        const change = balanceValue - previous;
        const magnitude = amountValue < 0n ? -amountValue : amountValue;
        if (magnitude === 0n && change !== 0n) {
          amountValue = change;
          direction = change < 0n ? "debit" : "credit";
        } else if (direction === null && magnitude === (change < 0n ? -change : change)) {
          direction = change < 0n ? "debit" : "credit";
        }
      }
      if (balanceValue === null && isCreditCard)
        direction = isCreditCardPaymentToken(columns[0][1])
          ? "credit"
          : "debit";
      if (direction === null)
        direction = /deposit|salary|refund|credit|interest/i.test(description)
          ? "credit"
          : "debit";
      if (direction === "credit") credit = absoluteDecimal(amountValue);
      else debit = absoluteDecimal(amountValue);
      flags.push("Verify debit/credit direction");
    }
    if (balance !== null) previous = cents(balance);
    let date = m[1];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      flags.push("Ambiguous date; verify date order and statement year");
      const parts = date.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/);
      if (parts && (parts[3] || year)) {
        const dayFirst = Number(parts[1]) > 12;
        date =
          (parts[3] || year) +
          "-" +
          (dayFirst ? parts[2] : parts[1]).padStart(2, "0") +
          "-" +
          (dayFirst ? parts[1] : parts[2]).padStart(2, "0");
      }
    }
    rows.push({
      date,
      description,
      debit,
      credit,
      balance,
      page: line.page,
      snippet: line.text,
      flags,
    });
  }
  return rows;
}
export function balanceCheck(lines: SourceLine[], rows: Transaction[]) {
  const find = (re: RegExp) => {
    const l = lines.find((l) => re.test(l.text));
    return l ? amountMatches(l.text).at(-1)?.[1] : undefined;
  };
  const opening = find(
      /beginning\s+balance|opening\s+balance|previous\s+balance|balance\s+brought\s+forward/i,
    ),
    closing = find(
      /closing\s+balance|ending\s+balance|new\s+balance|balance\s+carried\s+forward/i,
    );
  if (!opening || !closing) return "Balance check unavailable";
  try {
    const text = lines.map((l) => l.text).join("\n");
    const liability =
      /credit\s+card|minimum\s+payment|payment\s+due|credit\s+limit/i.test(text);
    const net = rows.reduce(
      (s, r) => s + cents(r.credit) - cents(r.debit),
      0n,
    );
    const difference =
      cents(opening) + (liability ? -net : net) - cents(closing);
    return difference === 0n
      ? "Balance check: Matched"
      : "Balance difference: " + decimal(difference);
  } catch {
    return "Balance check unavailable";
  }
}
export async function readStatement(
  file: File,
  progress: (p: number, t: number, partial: Transaction[]) => void,
  cancelled: () => boolean,
  password?: string,
) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    password,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
  });
  let timer: ReturnType<typeof setInterval> | undefined;
  timer = setInterval(() => {
    if (cancelled()) void task.destroy();
  }, 80);
  try {
    const pdf = await task.promise;
    const lines: SourceLine[] = [];
    for (let page = 1; page <= pdf.numPages; page++) {
      if (cancelled()) throw Error("cancelled");
      const p = await pdf.getPage(page);
      const content = await p.getTextContent();
      const groups = new Map<number, { x: number; text: string }[]>();
      for (const item of content.items)
        if ("str" in item) {
          const y = Math.round(item.transform[5] / 3) * 3;
          const list = groups.get(y) || [];
          list.push({ x: item.transform[4], text: item.str });
          groups.set(y, list);
        }
      for (const [y, words] of [...groups].sort((a, b) => b[0] - a[0]))
        lines.push({
          page,
          y,
          text: words
            .sort((a, b) => a.x - b.x)
            .map((w) => w.text)
            .join(" "),
        });
      p.cleanup();
      progress(page, pdf.numPages, parseStatement(lines));
      await new Promise((r) => setTimeout(r, 0));
    }
    return { rows: parseStatement(lines), lines, pages: pdf.numPages };
  } finally {
    clearInterval(timer);
    await task.destroy();
  }
}
export function safeCell(v: string) {
  return /^[\s\u0000-\u001f]*[=+@-]/.test(v) && !/^[-+]?\d+(\.\d+)?$/.test(v)
    ? "'" + v
    : v;
}
export function csvBytes(
  rows: Transaction[],
  includeBalance = true,
  delimiter = ",",
) {
  return (
    "\ufeff" +
    [
      [
        "Date",
        "Description",
        "Debit",
        "Credit",
        ...(includeBalance ? ["Balance"] : []),
      ],
      ...rows.map((r) => [
        r.date,
        r.description,
        r.debit,
        r.credit,
        ...(includeBalance ? [r.balance ?? ""] : []),
      ]),
    ]
      .map((r) =>
        r
          .map((v) => '"' + safeCell(v).replaceAll('"', '""') + '"')
          .join(delimiter),
      )
      .join("\r\n")
  );
}

export async function statementPages(file: File, password?: string) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    password,
  });
  try {
    return (await task.promise).numPages;
  } finally {
    await task.destroy();
  }
}

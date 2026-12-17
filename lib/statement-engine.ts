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
export function cents(value: string): bigint {
  const s = value.trim().replace(/[$£€,\s]/g, "");
  if (!/^[-+]?\d+(?:\.\d{1,2})?$/.test(s) && !/^\(\d+(?:\.\d{1,2})?\)$/.test(s))
    throw Error("invalid_amount");
  const negative = s.startsWith("-") || s.startsWith("(");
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
export function parseStatement(lines: SourceLine[]): Transaction[] {
  const rows: Transaction[] = [];
  const header = lines.map((l) => l.text).join("\n");
  if (
    /^\s*(?:tax\s+)?invoice\b/im.test(header) &&
    !/\b(statement|account activity|transaction history)\b/i.test(header)
  )
    return [];
  const year = header.match(/\b20\d{2}\b/)?.[0];
  const begin = lines
    .find((l) =>
      /beginning balance|opening balance|balance brought forward/i.test(l.text),
    )
    ?.text.match(/[-+]?[$£€]?[\d,]+\.\d{2}/g)
    ?.at(-1);
  let previous = begin ? cents(begin) : null;
  for (const line of lines) {
    const m = line.text
      .trim()
      .match(
        /^(\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?|\d{1,2}\s+[A-Za-z]{3}(?:\s+\d{4})?)\s+(.+)$/,
      );
    if (!m) {
      if (
        rows.length &&
        line.text.trim() &&
        !/balance|statement|account|page|date|debit|credit|total/i.test(
          line.text,
        ) &&
        !/[\d,.]+\.\d{2}/.test(line.text)
      ) {
        rows[rows.length - 1].description += " " + line.text.trim();
        rows[rows.length - 1].snippet += "\n" + line.text;
      }
      continue;
    }
    const nums = [
      ...m[2].matchAll(
        /(?:^|\s)([-+]?[$£€]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}|\([$£€]?[\d,.]+\))(?=\s|$)/g,
      ),
    ];
    if (!nums.length) {
      rows.push({
        date: m[1],
        description: m[2],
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
    const description = m[2].slice(0, columns[0].index).trim();
    if (/opening|closing|brought forward|carried forward/i.test(description))
      continue;
    const values = columns.map((n) => decimal(cents(n[1])));
    let debit = "0.00",
      credit = "0.00",
      balance: string | null = null;
    if (values.length === 3) {
      [debit, credit, balance] = values;
      flags.push("Verify debit/credit column mapping");
    } else {
      balance = values[1] ?? null;
      const amount = cents(values[0]);
      if (
        columns[0][1].startsWith("+") ||
        /deposit|salary|refund|credit|interest/i.test(description)
      )
        credit = decimal(amount < 0n ? -amount : amount);
      else debit = decimal(amount < 0n ? -amount : amount);
      flags.push("Verify debit/credit direction");
    }
    if (balance !== null && previous !== null && values.length === 2) {
      const change = cents(balance) - previous;
      if (
        (change < 0n ? -change : change) ===
        (cents(values[0]) < 0n ? -cents(values[0]) : cents(values[0]))
      ) {
        debit = change < 0n ? decimal(-change) : "0.00";
        credit = change > 0n ? decimal(change) : "0.00";
      }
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
    return l?.text.match(/[-+]?[$£€]?[\d,]+\.\d{2}|\([\d,.]+\)/g)?.at(-1);
  };
  const opening = find(
      /beginning balance|opening balance|balance brought forward/i,
    ),
    closing = find(/closing balance|ending balance|balance carried forward/i);
  if (!opening || !closing) return "Balance check unavailable";
  try {
    const difference =
      cents(opening) +
      rows.reduce((s, r) => s + cents(r.credit) - cents(r.debit), 0n) -
      cents(closing);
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

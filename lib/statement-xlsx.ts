import type { Transaction } from "./statement-engine";
export async function xlsxBytes(rows: Transaction[], includeBalance = true) {
  const XLSX = await import("xlsx");
  const data: unknown[][] = [
    [
      "Date",
      "Description",
      "Debit",
      "Credit",
      ...(includeBalance ? ["Balance"] : []),
    ],
    ...rows.map((r) => [
      /^\d{4}-\d{2}-\d{2}$/.test(r.date)
        ? new Date(r.date + "T00:00:00Z")
        : r.date,
      r.description,
      Number(r.debit),
      Number(r.credit),
      ...(includeBalance ? [r.balance === null ? "" : Number(r.balance)] : []),
    ]),
  ];
  const sheet = XLSX.utils.aoa_to_sheet(data, {
    cellDates: true,
    dateNF: "yyyy-mm-dd",
  });
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Transactions");
  return new Uint8Array(
    XLSX.write(book, { bookType: "xlsx", type: "array", cellDates: true }),
  );
}

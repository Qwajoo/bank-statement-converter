import type { Transaction } from "./statement-engine";
import { cents, decimal } from "./statement-engine";
export function accountingBytes(
  rows: Transaction[],
  format: "qbo" | "ofx",
  account: {
    bankId: string;
    accountId: string;
    currency: string;
    intuBid: string;
  },
) {
  if (
    !account.bankId ||
    !account.accountId ||
    !/^\w{3}$/.test(account.currency) ||
    (format === "qbo" && !account.intuBid)
  )
    throw Error(
      "Enter bank ID, account ID, currency and QBO institution ID in Export options",
    );
  const xml = (s: string) =>
    s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  if (
    rows.some(
      (r) =>
        !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
        !Number.isFinite(Date.parse(r.date)),
    )
  )
    throw Error("Review transaction dates before accounting export");
  const tx = rows
    .map((r, i) => {
      const n = cents(r.credit) - cents(r.debit);
      return `<STMTTRN><TRNTYPE>${n < 0n ? "DEBIT" : "CREDIT"}</TRNTYPE><DTPOSTED>${r.date.replaceAll("-", "")}120000</DTPOSTED><TRNAMT>${decimal(n)}</TRNAMT><FITID>${r.date.replaceAll("-", "")}-${i + 1}</FITID><NAME>${xml(r.description)}</NAME></STMTTRN>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><?OFX OFXHEADER="200" VERSION="220" SECURITY="NONE" OLDFILEUID="NONE" NEWFILEUID="NONE"?><OFX><SIGNONMSGSRSV1><SONRS><STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS><DTSERVER>${new Date().toISOString().slice(0, 10).replaceAll("-", "")}120000</DTSERVER><LANGUAGE>ENG</LANGUAGE>${format === "qbo" ? "<INTU.BID>" + xml(account.intuBid) + "</INTU.BID>" : ""}</SONRS></SIGNONMSGSRSV1><BANKMSGSRSV1><STMTTRNRS><TRNUID>1</TRNUID><STATUS><CODE>0</CODE><SEVERITY>INFO</SEVERITY></STATUS><STMTRS><CURDEF>${xml(account.currency)}</CURDEF><BANKACCTFROM><BANKID>${xml(account.bankId)}</BANKID><ACCTID>${xml(account.accountId)}</ACCTID><ACCTTYPE>CHECKING</ACCTTYPE></BANKACCTFROM><BANKTRANLIST><DTSTART>${rows[0].date.replaceAll("-", "")}000000</DTSTART><DTEND>${rows.at(-1)!.date.replaceAll("-", "")}235959</DTEND>${tx}</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;
}

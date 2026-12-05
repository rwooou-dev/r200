import type { Dict } from "@/lib/i18n";
import type { Status } from "@/lib/util";

export function StatusBadge({ s, t }: { s: Status; t: Dict }) {
  return <span className={`badge st-${s}`}>{t.status[s] ?? s}</span>;
}

const CT: Record<string, string> = { draft: "st-new", issued: "st-site_visit", signed: "st-contracted", cancelled: "st-lost" };
export function ContractBadge({ s, t }: { s: string; t: Dict }) {
  return <span className={`badge ${CT[s] ?? ""}`}>{t.contract.st[s as keyof Dict["contract"]["st"]] ?? s}</span>;
}

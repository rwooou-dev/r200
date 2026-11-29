import type { Dict } from "@/lib/i18n";
import type { Status } from "@/lib/util";

export function StatusBadge({ s, t }: { s: Status; t: Dict }) {
  return <span className={`badge st-${s}`}>{t.status[s] ?? s}</span>;
}

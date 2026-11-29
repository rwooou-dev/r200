"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/Icon";

export type NavItem = { href: string; label: string; icon: string; count?: number };

export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav>
      {items.map((i) =>
        i.href === "sep" ? <div key={i.label} className="sep" /> : (
          <Link key={i.href} href={i.href}
                aria-current={(i.href === "/admin" ? path === "/admin" : path.startsWith(i.href)) ? "page" : undefined}
                onClick={(e) => (e.currentTarget.closest("details") as HTMLDetailsElement | null)?.removeAttribute("open")}>
            <Icon name={i.icon} />
            <span>{i.label}</span>
            {!!i.count && <span className="badge-count">{i.count}</span>}
          </Link>
        ),
      )}
    </nav>
  );
}

/** يعيد المستخدم لنفس الصفحة بعد تبديل اللغة */
export function BackInput() {
  const path = usePathname();
  return <input type="hidden" name="back" value={path} />;
}

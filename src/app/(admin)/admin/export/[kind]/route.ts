import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// تصدير CSV للمدير فقط — نسخة احتياطية يدوية سريعة (يفتح في Excel مع دعم العربية)
const SPEC = {
  clients: {
    select: "client_no, type, name, contact_person, phone, email, city, vat_number, cr_number, building_number, street_name, district, postal_code, additional_number, notes, created_at",
    order: "created_at",
  },
  requests: {
    select: "request_no, status, service, source, city, phone, description, site_location, preferred_date, created_at, status_changed_at, clients(client_no, name)",
    order: "created_at",
  },
} as const;

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  // حماية من حقن الصيغ في Excel
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (kind !== "clients" && kind !== "requests") return new NextResponse("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return new NextResponse("Forbidden", { status: 403 });

  const spec = SPEC[kind];
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const table = supabase.from(kind) as any;
    const { data, error } = (await table.select(spec.select as string).order(spec.order).range(from, from + 999)) as {
      data: Record<string, unknown>[] | null; error: unknown;
    };
    if (error) return new NextResponse("Error", { status: 500 });
    rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < 1000) break;
  }
  const flat = rows.map((r) => {
    const { clients, ...rest } = r as Record<string, unknown> & { clients?: { client_no: string; name: string } | null };
    return kind === "requests" ? { ...rest, client_no: clients?.client_no ?? "", client_name: clients?.name ?? "" } : rest;
  });
  const cols = flat.length ? Object.keys(flat[0]) : spec.select.split(",").map((s) => s.trim());
  const csv = "﻿" + [cols.join(","), ...flat.map((r) => cols.map((c) => cell((r as Record<string, unknown>)[c])).join(","))].join("\r\n");
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

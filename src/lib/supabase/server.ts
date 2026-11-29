import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseEnv } from "./env";

/** عميل بجلسة الموظف (من الكوكيز) — كل الاستعلامات تمر عبر RLS بصلاحياته. */
export async function createClient() {
  const env = supabaseEnv();
  if (!env) throw new Error("SUPABASE_NOT_CONFIGURED");
  const cookieStore = await cookies();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // يُستدعى أحياناً من مكوّن خادم لا يسمح بكتابة الكوكيز؛ proxy.ts يتولى التحديث
        }
      },
    },
  });
}

/** عميل زائر بلا جلسة — لنموذج «اطلب معاينة» فقط (لا يملك إلا استدعاء دالة الإرسال). */
export function createAnonClient() {
  const env = supabaseEnv();
  if (!env) throw new Error("SUPABASE_NOT_CONFIGURED");
  return createPlainClient(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "@/lib/supabase/env";

// صفحات الإدارة المتاحة دون تسجيل دخول
const PUBLIC_ADMIN = ["/admin/login", "/admin/signup", "/admin/forgot", "/admin/auth/"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const env = supabaseEnv();
  let response = NextResponse.next({ request });
  if (!env) return response; // النظام غير مهيأ بعد — صفحات الإدارة تعرض رسالة ذلك

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // يحدّث الجلسة ويتحقق منها لدى خادم Supabase (وليس من الكوكيز فقط)
  const { data: { user } } = await supabase.auth.getUser();

  const isPublic = PUBLIC_ADMIN.some((p) => pathname === p || pathname.startsWith(p));
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = pathname !== "/admin" ? `?next=${encodeURIComponent(pathname)}` : "";
    return NextResponse.redirect(url);
  }
  if (user && (pathname === "/admin/login" || pathname === "/admin/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

-- =====================================================================
-- إصلاح: حماية «آخر مدير نشط» كانت تمنع صاحب مشروع Supabase من حذف
-- الحساب نفسه من لوحة Supabase (Authentication → Users → Delete user).
-- الآن: إذا كان الحذف ناتجاً عن حذف الحساب من auth.users (حذف متتالي)
-- يُسمح به. أما تعطيل أو تخفيض آخر مدير من داخل المنصة فيبقى ممنوعاً.
-- =====================================================================
create or replace function public.protect_profiles()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if coalesce(current_setting('app.applying_invitation', true), 'off') <> 'on' then
      if new.organization_id is distinct from old.organization_id then
        raise exception 'لا يمكن نقل موظف بين الشركات' using errcode = '42501';
      end if;
      if new.id = auth.uid() and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
        raise exception 'لا يمكنك تغيير صلاحيتك أو حالة حسابك بنفسك' using errcode = '42501';
      end if;
    end if;
    new.email := old.email;
  end if;
  -- حذف الحساب من Supabase Auth يحذف ملفه تلقائياً: مسموح لصاحب المشروع
  if tg_op = 'DELETE' and not exists (select 1 from auth.users where id = old.id) then
    return old;
  end if;
  if old.role = 'admin' and old.is_active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.is_active)
     and not exists (select 1 from public.profiles
                     where role = 'admin' and is_active and id <> old.id and organization_id = old.organization_id) then
    raise exception 'يجب أن يبقى مدير نشط واحد على الأقل' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

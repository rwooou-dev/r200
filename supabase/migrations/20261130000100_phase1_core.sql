-- =====================================================================
-- منصة ساحل البحر الأحمر — المرحلة الأولى
-- بنية متعددة الشركات (SaaS): كل صف مرتبط بشركة organization_id،
-- وسياسات RLS تمنع أي موظف من رؤية بيانات شركة أخرى.
-- الزائر لا يقرأ أي جدول، ويرسل طلب المعاينة فقط عبر submit_site_visit_request.
-- =====================================================================

-- ---------- الأنواع ----------
create type public.app_role       as enum ('admin', 'staff');
create type public.client_type    as enum ('individual', 'company');
create type public.service_type   as enum ('demolition', 'excavation', 'structural', 'finishing', 'other');
create type public.request_status as enum ('new', 'contacted', 'site_visit', 'quoted', 'contracted', 'lost');
create type public.request_source as enum ('website', 'whatsapp', 'phone', 'walk_in', 'referral', 'other');

-- ---------- دوال عامة ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- توحيد أرقام الجوال السعودية: +9665XXXXXXXX / 009665… / 5XXXXXXXX / أرقام عربية → 05XXXXXXXX
create or replace function public.normalize_phone(p text)
returns text language plpgsql immutable set search_path = '' as $$
declare d text;
begin
  if p is null then return null; end if;
  d := regexp_replace(translate(p, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[^0-9+]', '', 'g');
  if d ~ '^\+?9665[0-9]{8}$' then return '0' || right(d, 9); end if;
  if d ~ '^009665[0-9]{8}$'  then return '0' || right(d, 9); end if;
  if d ~ '^5[0-9]{8}$'       then return '0' || d; end if;
  return d;
end $$;

-- ---------- الشركات (المستأجرون) + بياناتها الرسمية للعقود والفواتير لاحقاً ----------
create table public.organizations (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  legal_name_ar      text not null check (char_length(legal_name_ar) between 2 and 200),
  legal_name_en      text check (char_length(legal_name_en) <= 200),
  cr_number          text check (cr_number is null or cr_number ~ '^[0-9]{10}$'),
  vat_number         text check (vat_number is null or vat_number ~ '^3[0-9]{13}3$'),
  phone              text,
  email              text,
  website            text,
  -- العنوان الوطني (مطلوب في الفاتورة الضريبية)
  building_number    text check (building_number is null or building_number ~ '^[0-9]{4}$'),
  street_name        text check (char_length(street_name) <= 120),
  district           text check (char_length(district) <= 120),
  city               text check (char_length(city) <= 60),
  postal_code        text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  additional_number  text check (additional_number is null or additional_number ~ '^[0-9]{4}$'),
  country_code       text not null default 'SA' check (country_code ~ '^[A-Z]{2}$'),
  bank_name          text check (char_length(bank_name) <= 120),
  iban               text check (iban is null or iban ~ '^SA[0-9]{22}$'),
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create trigger organizations_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();

insert into public.organizations (slug, legal_name_ar, legal_name_en, cr_number, phone, email, city, website)
values ('sahel-redsea', 'شركة ساحل البحر الأحمر للمقاولات العامة', 'Sahel Red Sea General Contracting Co.',
        '1010368624', '0540452581', 'trustbuild.sa@gmail.com', 'الرياض', 'https://red-pied-tau.vercel.app');

-- ---------- الموظفون ----------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  organization_id  uuid references public.organizations (id) on delete restrict,
  full_name        text not null default '' check (char_length(full_name) <= 120),
  email            text,
  role             public.app_role not null default 'staff',
  is_active        boolean not null default false,  -- لا وصول قبل الربط بشركة والتفعيل
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (not is_active or organization_id is not null)
);
create index profiles_org_idx on public.profiles (organization_id);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- دعوات الموظفين: المدير يضيف البريد والصلاحية، ويُفعَّل الحساب تلقائياً عند إنشائه
create table public.staff_invitations (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  email            text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  full_name        text check (char_length(full_name) <= 120),
  role             public.app_role not null default 'staff',
  invited_by       uuid references public.profiles (id) on delete set null,
  accepted_at      timestamptz,
  created_at       timestamptz not null default now()
);
create unique index staff_invitations_email_uq on public.staff_invitations (lower(email)) where accepted_at is null;

-- ---------- دوال الصلاحيات (security definer لتجنّب تكرار RLS) ----------
create or replace function public.current_org_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.organization_id from public.profiles p join public.organizations o on o.id = p.organization_id
   where p.id = auth.uid() and p.is_active and o.is_active;
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.organizations o on o.id = p.organization_id
                 where p.id = auth.uid() and p.is_active and o.is_active);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.organizations o on o.id = p.organization_id
                 where p.id = auth.uid() and p.is_active and o.is_active and p.role = 'admin');
$$;

-- صف تابع لشركة الموظف الحالي؟
create or replace function public.in_my_org(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select org is not null and org = public.current_org_id() and public.is_staff();
$$;

-- عند إنشاء حساب: إن وُجدت دعوة لبريده يُربط بالشركة ويُفعَّل، وإلا يبقى بلا صلاحية
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare inv public.staff_invitations;
begin
  select * into inv from public.staff_invitations
   where lower(email) = lower(new.email) and accepted_at is null
   order by created_at desc limit 1;
  insert into public.profiles (id, email, full_name, organization_id, role, is_active)
  values (new.id, new.email,
          coalesce(nullif(inv.full_name, ''), new.raw_user_meta_data ->> 'full_name', ''),
          inv.organization_id, coalesce(inv.role, 'staff'), inv.id is not null)
  on conflict (id) do nothing;
  if inv.id is not null then
    update public.staff_invitations set accepted_at = now() where id = inv.id;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- إن كان صاحب البريد قد أنشأ حسابه قبل الدعوة: تُطبَّق الدعوة فوراً
create or replace function public.apply_invitation()
returns trigger language plpgsql security definer set search_path = '' as $$
declare pid uuid;
begin
  new.email := lower(btrim(new.email));
  -- المدير يدعو لشركته فقط؛ الإعداد الأولي (من محرر SQL دون مستخدم) يمرّر الشركة صراحة
  if auth.uid() is not null then new.organization_id := public.current_org_id(); end if;
  new.invited_by := auth.uid();
  select id into pid from public.profiles where lower(email) = new.email and organization_id is null;
  if pid is not null then
    perform set_config('app.applying_invitation', 'on', true);
    update public.profiles
       set organization_id = new.organization_id, role = new.role, is_active = true,
           full_name = coalesce(nullif(new.full_name, ''), full_name)
     where id = pid;
    perform set_config('app.applying_invitation', 'off', true);
    new.accepted_at := now();
  end if;
  return new;
end $$;
create trigger staff_invitations_apply before insert on public.staff_invitations
  for each row execute function public.apply_invitation();

-- حماية ملفات الموظفين: لا أحد يغيّر صلاحيته بنفسه، ولا نقل بين الشركات،
-- ويجب أن يبقى مدير نشط واحد على الأقل في كل شركة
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
  if old.role = 'admin' and old.is_active
     and (tg_op = 'DELETE' or new.role <> 'admin' or not new.is_active)
     and not exists (select 1 from public.profiles
                     where role = 'admin' and is_active and id <> old.id and organization_id = old.organization_id) then
    raise exception 'يجب أن يبقى مدير نشط واحد على الأقل' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger profiles_protect before update or delete on public.profiles
  for each row execute function public.protect_profiles();

-- ---------- العملاء ----------
create sequence public.client_no_seq;
create table public.clients (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references public.organizations (id) on delete restrict,
  client_no          text not null default ('C-' || lpad(nextval('public.client_no_seq')::text, 5, '0')),
  type               public.client_type not null default 'individual',
  name               text not null check (char_length(name) between 2 and 160),
  contact_person     text check (char_length(contact_person) <= 120),
  phone              text not null check (phone ~ '^\+?[0-9]{8,15}$'),
  email              text check (email is null or (char_length(email) <= 160 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  city               text check (char_length(city) <= 60),
  vat_number         text check (vat_number is null or vat_number ~ '^3[0-9]{13}3$'),
  cr_number          text check (cr_number is null or cr_number ~ '^[0-9]{10}$'),
  building_number    text check (building_number is null or building_number ~ '^[0-9]{4}$'),
  street_name        text check (char_length(street_name) <= 120),
  district           text check (char_length(district) <= 120),
  postal_code        text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  additional_number  text check (additional_number is null or additional_number ~ '^[0-9]{4}$'),
  notes              text check (char_length(notes) <= 4000),
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (organization_id, phone),
  unique (organization_id, client_no),
  unique (organization_id, id)
);
create index clients_org_created_idx on public.clients (organization_id, created_at desc);
create index clients_org_name_idx on public.clients (organization_id, lower(name));
create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

create or replace function public.clients_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.phone := public.normalize_phone(new.phone);
  new.name  := btrim(new.name);
  new.email := nullif(lower(btrim(new.email)), '');
  new.vat_number := nullif(btrim(new.vat_number), '');
  new.cr_number  := nullif(btrim(new.cr_number), '');
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    -- الموظف لا يستطيع إنشاء عميل لشركة أخرى؛ دالة الموقع تمرّر الشركة صراحة
    if auth.uid() is not null then new.organization_id := public.current_org_id(); end if;
  else
    new.organization_id := old.organization_id;
    new.created_by := old.created_by;
    new.client_no  := old.client_no;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
create trigger clients_before_write before insert or update on public.clients
  for each row execute function public.clients_before_write();

-- ---------- الطلبات ----------
create sequence public.request_no_seq;
create table public.requests (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references public.organizations (id) on delete restrict,
  request_no         text not null default ('R-' || to_char(now() at time zone 'Asia/Riyadh', 'YYYY') || '-' || lpad(nextval('public.request_no_seq')::text, 5, '0')),
  client_id          uuid not null,
  service            public.service_type not null,
  city               text not null check (char_length(city) between 2 and 60),
  phone              text not null check (phone ~ '^\+?[0-9]{8,15}$'),
  status             public.request_status not null default 'new',
  source             public.request_source not null default 'phone',
  description        text check (char_length(description) <= 4000),
  site_location      text check (char_length(site_location) <= 300),
  preferred_date     date,
  assigned_to        uuid references public.profiles (id) on delete set null,
  status_changed_at  timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (organization_id, request_no),
  unique (organization_id, id),
  -- العميل يجب أن يكون من نفس الشركة (مفتاح مركّب يمنع التداخل حتى على مستوى القاعدة)
  foreign key (organization_id, client_id) references public.clients (organization_id, id) on delete restrict
);
create index requests_org_status_idx  on public.requests (organization_id, status, created_at desc);
create index requests_org_created_idx on public.requests (organization_id, created_at desc);
create index requests_client_idx      on public.requests (client_id);
create index requests_phone_idx       on public.requests (phone, created_at desc);
create trigger requests_updated_at before update on public.requests
  for each row execute function public.set_updated_at();

create or replace function public.requests_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.phone := public.normalize_phone(new.phone);
  new.city  := btrim(new.city);
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if auth.uid() is not null then
      new.organization_id := public.current_org_id();
      if new.source = 'website' then new.source := 'other'; end if;  -- «الموقع» محجوز لنموذج الموقع
    end if;
    new.status_changed_at := now();
  else
    new.organization_id := old.organization_id;
    new.created_by := old.created_by;
    new.request_no := old.request_no;
    new.created_at := old.created_at;
    new.source     := old.source;
    new.status_changed_at := case when new.status is distinct from old.status then now() else old.status_changed_at end;
  end if;
  if new.assigned_to is not null and not exists (
       select 1 from public.profiles where id = new.assigned_to and organization_id = new.organization_id and is_active) then
    raise exception 'الموظف المسؤول ليس من نفس الشركة' using errcode = '23503';
  end if;
  return new;
end $$;
create trigger requests_before_write before insert or update on public.requests
  for each row execute function public.requests_before_write();

-- ---------- الملاحظات ----------
create table public.request_notes (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  request_id       uuid not null,
  body             text not null check (char_length(btrim(body)) between 1 and 4000),
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  foreign key (organization_id, request_id) references public.requests (organization_id, id) on delete cascade
);
create index request_notes_req_idx on public.request_notes (request_id, created_at desc);

-- ---------- المرفقات (الملفات في حاوية Storage خاصة) ----------
create table public.attachments (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  request_id       uuid not null,
  storage_path     text not null unique,
  file_name        text not null check (char_length(file_name) between 1 and 200),
  mime_type        text,
  size_bytes       bigint check (size_bytes between 0 and 10485760),
  uploaded_by      uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  foreign key (organization_id, request_id) references public.requests (organization_id, id) on delete cascade
);
create index attachments_req_idx on public.attachments (request_id, created_at desc);

-- الملاحظة/المرفق يأخذ شركة الطلب، ويُسجَّل كاتبه تلقائياً
create or replace function public.child_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select organization_id into new.organization_id from public.requests where id = new.request_id;
  if new.organization_id is null or new.organization_id is distinct from public.current_org_id() then
    raise exception 'الطلب غير موجود' using errcode = '42501';
  end if;
  new.created_at := now();
  if tg_table_name = 'request_notes' then
    new.created_by := auth.uid();
  else
    new.uploaded_by := auth.uid();
    -- المسار: <الشركة>/requests/<الطلب>/<الملف>
    if new.storage_path !~ ('^' || new.organization_id::text || '/requests/' || new.request_id::text || '/[^/]{1,220}$') then
      raise exception 'مسار الملف غير صالح' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
create trigger request_notes_before_insert before insert on public.request_notes
  for each row execute function public.child_before_insert();
create trigger attachments_before_insert before insert on public.attachments
  for each row execute function public.child_before_insert();

-- ---------- سجل العمليات (لا يُعدَّل ولا يُحذف) ----------
create table public.audit_log (
  id               bigint generated always as identity primary key,
  organization_id  uuid,
  at               timestamptz not null default now(),
  actor            uuid,
  actor_name       text,
  action           text not null check (action in ('insert', 'update', 'delete')),
  entity           text not null,
  entity_id        text,
  request_id       uuid,
  summary          text,
  changes          jsonb
);
create index audit_log_org_at_idx on public.audit_log (organization_id, at desc);
create index audit_log_req_idx    on public.audit_log (request_id, at desc) where request_id is not null;

create or replace function public.audit_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_changes jsonb;
  v_actor uuid := auth.uid();
  v_name text;
  k text;
begin
  if tg_op = 'UPDATE' then
    v_changes := '{}'::jsonb;
    for k in select jsonb_object_keys(v_new) loop
      if k not in ('updated_at', 'status_changed_at') and (v_new -> k) is distinct from (v_old -> k) then
        v_changes := v_changes || jsonb_build_object(k, jsonb_build_object('from', v_old -> k, 'to', v_new -> k));
      end if;
    end loop;
    if v_changes = '{}'::jsonb then return null; end if;
  else
    v_changes := v_row - 'updated_at';
  end if;

  if v_actor is not null then
    select coalesce(nullif(full_name, ''), email) into v_name from public.profiles where id = v_actor;
  else
    v_name := case when current_setting('app.via_website', true) = 'on' then 'نموذج الموقع' else 'النظام' end;
  end if;

  insert into public.audit_log (organization_id, actor, actor_name, action, entity, entity_id, request_id, summary, changes)
  values (
    case tg_table_name when 'organizations' then (v_row ->> 'id')::uuid else (v_row ->> 'organization_id')::uuid end,
    v_actor, v_name, lower(tg_op), tg_table_name, v_row ->> 'id',
    case tg_table_name when 'requests' then (v_row ->> 'id')::uuid
                       when 'request_notes' then (v_row ->> 'request_id')::uuid
                       when 'attachments' then (v_row ->> 'request_id')::uuid end,
    case tg_table_name when 'requests' then v_row ->> 'request_no'
                       when 'clients' then (v_row ->> 'client_no') || ' — ' || (v_row ->> 'name')
                       when 'attachments' then v_row ->> 'file_name'
                       when 'profiles' then coalesce(nullif(v_row ->> 'full_name', ''), v_row ->> 'email')
                       when 'staff_invitations' then v_row ->> 'email'
                       when 'organizations' then v_row ->> 'legal_name_ar'
                       when 'request_notes' then left(v_row ->> 'body', 80) end,
    v_changes);
  return null;
end $$;

create trigger audit_organizations     after update on public.organizations for each row execute function public.audit_trigger();
create trigger audit_profiles          after insert or update or delete on public.profiles          for each row execute function public.audit_trigger();
create trigger audit_staff_invitations after insert or delete on public.staff_invitations           for each row execute function public.audit_trigger();
create trigger audit_clients           after insert or update or delete on public.clients           for each row execute function public.audit_trigger();
create trigger audit_requests          after insert or update or delete on public.requests          for each row execute function public.audit_trigger();
create trigger audit_request_notes     after insert or delete on public.request_notes               for each row execute function public.audit_trigger();
create trigger audit_attachments       after insert or delete on public.attachments                 for each row execute function public.audit_trigger();

-- ---------- نموذج «اطلب معاينة» ----------
create or replace function public.submit_site_visit_request(
  p_name text,
  p_phone text,
  p_city text,
  p_service text,
  p_description text default null,
  p_preferred_date date default null,
  p_email text default null,
  p_org_slug text default 'sahel-redsea'
) returns text language plpgsql security definer set search_path = '' as $$
declare
  v_org   uuid;
  v_phone text := public.normalize_phone(p_phone);
  v_name  text := btrim(coalesce(p_name, ''));
  v_city  text := btrim(coalesce(p_city, ''));
  v_desc  text := nullif(btrim(coalesce(p_description, '')), '');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_today date := (now() at time zone 'Asia/Riyadh')::date;
  v_client uuid;
  v_client_name text;
  v_no text;
begin
  select id into v_org from public.organizations where slug = p_org_slug and is_active;
  if v_org is null then raise exception 'invalid_org' using errcode = '22023'; end if;
  if char_length(v_name) not between 2 and 120 then raise exception 'invalid_name' using errcode = '22023'; end if;
  if v_phone is null or v_phone !~ '^05[0-9]{8}$' then raise exception 'invalid_phone' using errcode = '22023'; end if;
  if char_length(v_city) not between 2 and 60 then raise exception 'invalid_city' using errcode = '22023'; end if;
  if p_service is null or p_service not in ('demolition', 'excavation', 'structural', 'finishing', 'other') then
    raise exception 'invalid_service' using errcode = '22023';
  end if;
  if v_desc is not null and char_length(v_desc) > 2000 then raise exception 'invalid_description' using errcode = '22023'; end if;
  if v_email is not null and (char_length(v_email) > 160 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'invalid_email' using errcode = '22023';
  end if;
  if p_preferred_date is not null and (p_preferred_date < v_today or p_preferred_date > v_today + 365) then
    raise exception 'invalid_date' using errcode = '22023';
  end if;

  -- حماية من الإغراق: 3 طلبات للرقم نفسه في الساعة، و40 طلباً من الموقع لكل شركة كل 10 دقائق
  if (select count(*) from public.requests
       where phone = v_phone and source = 'website' and created_at > now() - interval '1 hour') >= 3
     or (select count(*) from public.requests
       where organization_id = v_org and source = 'website' and created_at > now() - interval '10 minutes') >= 40 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  perform set_config('app.via_website', 'on', true);

  -- الربط بالعميل حسب الجوال داخل نفس الشركة؛ لا نعدّل بيانات عميل موجود من الموقع
  select id, name into v_client, v_client_name from public.clients where organization_id = v_org and phone = v_phone;
  if v_client is null then
    insert into public.clients (organization_id, type, name, phone, email, city)
    values (v_org, 'individual', v_name, v_phone, v_email, v_city)
    returning id, name into v_client, v_client_name;
  end if;

  insert into public.requests (organization_id, client_id, service, city, phone, status, source, description, preferred_date)
  values (v_org, v_client, p_service::public.service_type, v_city, v_phone, 'new', 'website',
          case when v_name is distinct from v_client_name
               then concat_ws(E'\n', 'الاسم في النموذج: ' || v_name, v_desc) else v_desc end,
          p_preferred_date)
  returning request_no into v_no;

  perform set_config('app.via_website', 'off', true);
  return v_no;
end $$;

-- ---------- إحصاءات اللوحة (حسب شركة الموظف فقط) ----------
create or replace function public.dashboard_stats()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare org uuid := public.current_org_id();
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'clients_total',  (select count(*) from public.clients  where organization_id = org),
    'requests_total', (select count(*) from public.requests where organization_id = org),
    'requests_new',   (select count(*) from public.requests where organization_id = org and status = 'new'),
    'requests_open',  (select count(*) from public.requests where organization_id = org and status not in ('contracted', 'lost')),
    'requests_month', (select count(*) from public.requests where organization_id = org
                         and created_at >= (date_trunc('month', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh')),
    'by_status',  coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.requests where organization_id = org group by status) s), '{}'::jsonb),
    'by_service', coalesce((select jsonb_object_agg(service, n) from (select service, count(*) n from public.requests where organization_id = org group by service) s), '{}'::jsonb),
    'by_source',  coalesce((select jsonb_object_agg(source, n) from (select source, count(*) n from public.requests where organization_id = org group by source) s), '{}'::jsonb),
    'by_city',    coalesce((select jsonb_agg(jsonb_build_object('city', city, 'n', n) order by n desc)
                            from (select city, count(*) n from public.requests where organization_id = org
                                  group by city order by n desc limit 8) s), '[]'::jsonb)
  );
end $$;

-- =====================================================================
-- الصلاحيات و RLS
-- =====================================================================
alter table public.organizations     enable row level security;
alter table public.profiles          enable row level security;
alter table public.staff_invitations enable row level security;
alter table public.clients           enable row level security;
alter table public.requests          enable row level security;
alter table public.request_notes     enable row level security;
alter table public.attachments       enable row level security;
alter table public.audit_log         enable row level security;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated, public;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated, public;

grant usage on schema public to anon, authenticated;
-- الزائر: دالة واحدة فقط
grant execute on function public.submit_site_visit_request(text, text, text, text, text, date, text, text) to anon, authenticated;
-- الموظف
grant execute on function public.current_org_id(), public.is_staff(), public.is_admin(), public.in_my_org(uuid),
                          public.dashboard_stats(), public.normalize_phone(text) to authenticated;
grant select, update                 on public.organizations     to authenticated;
grant select, update                 on public.profiles          to authenticated;
grant select, insert, delete         on public.staff_invitations to authenticated;
grant select, insert, update, delete on public.clients           to authenticated;
grant select, insert, update, delete on public.requests          to authenticated;
grant select, insert, delete         on public.request_notes     to authenticated;
grant select, insert, delete         on public.attachments       to authenticated;
grant select                         on public.audit_log         to authenticated;
grant usage on sequence public.client_no_seq, public.request_no_seq to authenticated;

-- organizations: الموظف يرى شركته، والمدير يعدّل بياناتها
create policy org_select on public.organizations for select to authenticated using (id = (select public.current_org_id()));
create policy org_update on public.organizations for update to authenticated
  using (id = (select public.current_org_id()) and (select public.is_admin())) with check (id = (select public.current_org_id()) and (select public.is_admin()));

-- profiles: كل موظف يرى نفسه وزملاءه في شركته؛ المدير فقط يعدّل
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or organization_id = (select public.current_org_id()));
create policy profiles_update on public.profiles for update to authenticated
  using ((select public.is_admin()) and organization_id = (select public.current_org_id()))
  with check ((select public.is_admin()) and organization_id = (select public.current_org_id()));

-- staff_invitations: المدير فقط
create policy inv_select on public.staff_invitations for select to authenticated using ((select public.is_admin()) and organization_id = (select public.current_org_id()));
create policy inv_insert on public.staff_invitations for insert to authenticated with check ((select public.is_admin()));
create policy inv_delete on public.staff_invitations for delete to authenticated using ((select public.is_admin()) and organization_id = (select public.current_org_id()));

-- clients / requests: الموظف يقرأ ويضيف ويعدّل داخل شركته، والحذف للمدير
create policy clients_select on public.clients for select to authenticated using (organization_id = (select public.current_org_id()));
create policy clients_insert on public.clients for insert to authenticated with check (organization_id = (select public.current_org_id()));
create policy clients_update on public.clients for update to authenticated
  using (organization_id = (select public.current_org_id())) with check (organization_id = (select public.current_org_id()));
create policy clients_delete on public.clients for delete to authenticated
  using (organization_id = (select public.current_org_id()) and (select public.is_admin()));

create policy requests_select on public.requests for select to authenticated using (organization_id = (select public.current_org_id()));
create policy requests_insert on public.requests for insert to authenticated with check (organization_id = (select public.current_org_id()));
create policy requests_update on public.requests for update to authenticated
  using (organization_id = (select public.current_org_id())) with check (organization_id = (select public.current_org_id()));
create policy requests_delete on public.requests for delete to authenticated
  using (organization_id = (select public.current_org_id()) and (select public.is_admin()));

-- notes / attachments: حذف الموظف لما كتبه/رفعه فقط، والمدير لأي عنصر
create policy notes_select on public.request_notes for select to authenticated using (organization_id = (select public.current_org_id()));
create policy notes_insert on public.request_notes for insert to authenticated with check (organization_id = (select public.current_org_id()));
create policy notes_delete on public.request_notes for delete to authenticated
  using (organization_id = (select public.current_org_id()) and ((select public.is_admin()) or created_by = auth.uid()));

create policy attachments_select on public.attachments for select to authenticated using (organization_id = (select public.current_org_id()));
create policy attachments_insert on public.attachments for insert to authenticated with check (organization_id = (select public.current_org_id()));
create policy attachments_delete on public.attachments for delete to authenticated
  using (organization_id = (select public.current_org_id()) and ((select public.is_admin()) or uploaded_by = auth.uid()));

-- audit_log: المدير يرى سجل شركته كاملاً، والموظف يرى سجل الطلبات فقط
create policy audit_select on public.audit_log for select to authenticated
  using (organization_id = (select public.current_org_id()) and ((select public.is_admin()) or request_id is not null));

-- =====================================================================
-- التخزين: حاوية خاصة، ومسار كل ملف يبدأ بمعرّف الشركة
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/msword', 'application/vnd.ms-excel'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy attachments_files_select on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and (select public.is_staff())
         and (storage.foldername(name))[1] = (select public.current_org_id())::text);
create policy attachments_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and (select public.is_staff())
              and (storage.foldername(name))[1] = (select public.current_org_id())::text
              and (storage.foldername(name))[2] = 'requests');
create policy attachments_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (select public.is_staff())
         and (storage.foldername(name))[1] = (select public.current_org_id())::text
         and ((select public.is_admin()) or owner_id = auth.uid()::text));

-- =====================================================================
-- العقود وسجل الإشعارات (بدون أي ربط مالي أو فوترة)
-- العقد: مسودة ← صادر ← موقّع (يدوياً) ، أو ملغى.
-- بعد الإصدار يُجمَّد نص العقد وقيمته وبيانات الطرفين (سجل قانوني لا يتغير).
-- =====================================================================

create type public.contract_status as enum ('draft', 'issued', 'signed', 'cancelled');

-- قالب بنود العقد الخاص بكل شركة (إن تُرك فارغاً تُستخدم البنود الافتراضية في المنصة)
alter table public.organizations add column contract_terms text check (char_length(contract_terms) <= 20000);

create sequence public.contract_no_seq;
create table public.contracts (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete restrict,
  request_id       uuid not null,
  client_id        uuid not null,
  contract_no      text not null default ('CT-' || to_char(now() at time zone 'Asia/Riyadh', 'YYYY') || '-' || lpad(nextval('public.contract_no_seq')::text, 5, '0')),
  status           public.contract_status not null default 'draft',
  title            text not null check (char_length(btrim(title)) between 2 and 200),
  scope            text check (char_length(scope) <= 8000),
  site_location    text check (char_length(site_location) <= 300),
  city             text check (char_length(city) <= 60),
  start_date       date,
  duration_days    integer check (duration_days between 1 and 3650),
  contract_value   numeric(14, 2) check (contract_value >= 0),
  payment_terms    text check (char_length(payment_terms) <= 4000),
  terms            text not null check (char_length(terms) between 10 and 20000),
  client_snapshot  jsonb,   -- بيانات العميل كما كانت لحظة الإصدار
  company_snapshot jsonb,   -- بيانات الشركة كما كانت لحظة الإصدار
  issued_at        timestamptz,
  signed_at        timestamptz,
  cancelled_at     timestamptz,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (organization_id, contract_no),
  unique (organization_id, id),
  foreign key (organization_id, request_id) references public.requests (organization_id, id) on delete restrict,
  foreign key (organization_id, client_id)  references public.clients  (organization_id, id) on delete restrict
);
create index contracts_org_created_idx on public.contracts (organization_id, created_at desc);
create index contracts_org_request_idx on public.contracts (organization_id, request_id);
create index contracts_org_client_idx  on public.contracts (organization_id, client_id);
create trigger contracts_updated_at before update on public.contracts
  for each row execute function public.set_updated_at();

create or replace function public.contracts_before_write()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  content_changed boolean;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then new.organization_id := public.current_org_id(); end if;
    -- العميل يُؤخذ من الطلب نفسه (لا يمكن ربط عقد بعميل آخر)
    select client_id into new.client_id from public.requests
     where id = new.request_id and organization_id = new.organization_id;
    if new.client_id is null then raise exception 'الطلب غير موجود' using errcode = '42501'; end if;
    new.status := 'draft';
    new.client_snapshot := null; new.company_snapshot := null;
    new.issued_at := null; new.signed_at := null; new.cancelled_at := null;
    new.created_by := auth.uid();
    new.created_at := now();
    return new;
  end if;

  -- حقول لا تتغير أبداً
  new.organization_id := old.organization_id;
  new.request_id      := old.request_id;
  new.client_id       := old.client_id;
  new.contract_no     := old.contract_no;
  new.created_by      := old.created_by;
  new.created_at      := old.created_at;

  content_changed := (new.title, new.scope, new.site_location, new.city, new.start_date, new.duration_days,
                      new.contract_value, new.payment_terms, new.terms)
          is distinct from (old.title, old.scope, old.site_location, old.city, old.start_date, old.duration_days,
                      old.contract_value, old.payment_terms, old.terms);

  if old.status <> 'draft' and content_changed then
    raise exception 'لا يمكن تعديل عقد بعد إصداره' using errcode = '42501';
  end if;
  if new.client_snapshot is distinct from old.client_snapshot or new.company_snapshot is distinct from old.company_snapshot then
    if not (old.status = 'draft' and new.status = 'issued') then
      new.client_snapshot := old.client_snapshot; new.company_snapshot := old.company_snapshot;
    end if;
  end if;

  if new.status is distinct from old.status then
    if not ((old.status = 'draft'  and new.status in ('issued', 'cancelled'))
         or (old.status = 'issued' and new.status in ('signed', 'cancelled'))
         or (old.status = 'signed' and new.status = 'cancelled')) then
      raise exception 'انتقال غير مسموح لحالة العقد' using errcode = '42501';
    end if;
    if old.status in ('issued', 'signed') and new.status = 'cancelled' and not public.is_admin() then
      raise exception 'إلغاء عقد صادر يحتاج صلاحية المدير' using errcode = '42501';
    end if;
    if new.status = 'issued' then
      new.issued_at := now();
      -- تجميد بيانات الطرفين لحظة الإصدار
      select to_jsonb(c) - 'organization_id' - 'created_by' - 'created_at' - 'updated_at' into new.client_snapshot
        from public.clients c where c.id = old.client_id;
      select to_jsonb(o) - 'is_active' - 'created_at' - 'updated_at' - 'contract_terms' into new.company_snapshot
        from public.organizations o where o.id = old.organization_id;
    elsif new.status = 'signed' then
      new.signed_at := now();
    elsif new.status = 'cancelled' then
      new.cancelled_at := now();
    end if;
  else
    new.issued_at := old.issued_at; new.signed_at := old.signed_at; new.cancelled_at := old.cancelled_at;
  end if;
  return new;
end $$;
create trigger contracts_before_write before insert or update on public.contracts
  for each row execute function public.contracts_before_write();

-- ---------- سجل الإشعارات (بريد / واتساب) ----------
create table public.notifications (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  request_id       uuid not null,
  channel          text not null check (channel in ('email', 'whatsapp')),
  recipient        text check (char_length(recipient) <= 200),
  subject          text check (char_length(subject) <= 300),
  body             text check (char_length(body) <= 4000),
  status           text not null check (status in ('sent', 'failed', 'skipped', 'opened')),
  error            text check (char_length(error) <= 500),
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  foreign key (organization_id, request_id) references public.requests (organization_id, id) on delete cascade
);
create index notifications_req_idx on public.notifications (organization_id, request_id, created_at desc);

create or replace function public.notifications_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select organization_id into new.organization_id from public.requests where id = new.request_id;
  if new.organization_id is null or new.organization_id is distinct from public.current_org_id() then
    raise exception 'الطلب غير موجود' using errcode = '42501';
  end if;
  new.created_by := auth.uid();
  new.created_at := now();
  return new;
end $$;
create trigger notifications_before_insert before insert on public.notifications
  for each row execute function public.notifications_before_insert();

-- ---------- سجل العمليات يشمل العقود والإشعارات ----------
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
      if k not in ('updated_at', 'status_changed_at', 'client_snapshot', 'company_snapshot') and (v_new -> k) is distinct from (v_old -> k) then
        v_changes := v_changes || jsonb_build_object(k, jsonb_build_object('from', v_old -> k, 'to', v_new -> k));
      end if;
    end loop;
    if v_changes = '{}'::jsonb then return null; end if;
  else
    v_changes := v_row - 'updated_at' - 'client_snapshot' - 'company_snapshot' - 'terms';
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
                       when 'attachments' then (v_row ->> 'request_id')::uuid
                       when 'contracts' then (v_row ->> 'request_id')::uuid
                       when 'notifications' then (v_row ->> 'request_id')::uuid end,
    case tg_table_name when 'requests' then v_row ->> 'request_no'
                       when 'clients' then (v_row ->> 'client_no') || ' — ' || (v_row ->> 'name')
                       when 'attachments' then v_row ->> 'file_name'
                       when 'profiles' then coalesce(nullif(v_row ->> 'full_name', ''), v_row ->> 'email')
                       when 'staff_invitations' then v_row ->> 'email'
                       when 'organizations' then v_row ->> 'legal_name_ar'
                       when 'request_notes' then left(v_row ->> 'body', 80)
                       when 'contracts' then (v_row ->> 'contract_no') || ' — ' || (v_row ->> 'title')
                       when 'notifications' then (v_row ->> 'channel') || ' → ' || coalesce(v_row ->> 'recipient', '') || ' (' || (v_row ->> 'status') || ')' end,
    v_changes);
  return null;
end $$;

create trigger audit_contracts     after insert or update or delete on public.contracts for each row execute function public.audit_trigger();
create trigger audit_notifications after insert on public.notifications                for each row execute function public.audit_trigger();

-- ---------- الصلاحيات ----------
alter table public.contracts     enable row level security;
alter table public.notifications enable row level security;
revoke all on public.contracts, public.notifications from anon, authenticated;
revoke all on sequence public.contract_no_seq from anon, authenticated;
revoke all on function public.contracts_before_write(), public.notifications_before_insert() from anon, authenticated, public;

grant select, insert, update, delete on public.contracts     to authenticated;
grant select, insert                 on public.notifications to authenticated;
grant usage on sequence public.contract_no_seq to authenticated;

create policy contracts_select on public.contracts for select to authenticated
  using (organization_id = (select public.current_org_id()));
create policy contracts_insert on public.contracts for insert to authenticated
  with check (organization_id = (select public.current_org_id()));
create policy contracts_update on public.contracts for update to authenticated
  using (organization_id = (select public.current_org_id())) with check (organization_id = (select public.current_org_id()));
create policy contracts_delete on public.contracts for delete to authenticated
  using (organization_id = (select public.current_org_id()) and (select public.is_admin()) and status = 'draft');

create policy notifications_select on public.notifications for select to authenticated
  using (organization_id = (select public.current_org_id()));
create policy notifications_insert on public.notifications for insert to authenticated
  with check (organization_id = (select public.current_org_id()));

-- اختبارات فعلية لسياسات RLS والقيود — تُشغَّل على قاعدة محلية فارغة بعد الترحيل.
-- أي فشل يوقف التشغيل برسالة FAIL. لا تحتوي أي بيانات حقيقية.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = warning;
\o /dev/null

create schema t;
create table t.results (n serial, name text, ok boolean);
grant usage on schema t to anon, authenticated;
grant insert, select on t.results to anon, authenticated;
grant usage on sequence t.results_n_seq to anon, authenticated;

create function t.ok(cond boolean, name text) returns void language plpgsql as $$
begin
  insert into t.results (name, ok) values (name, coalesce(cond, false));
  if not coalesce(cond, false) then raise exception 'FAIL: %', name; end if;
end $$;
-- تتوقع أن يفشل الأمر (رفض صلاحية أو قيد)
create function t.fails(sql text, name text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    insert into t.results (name, ok) values (name, true);
    return;
  end;
  insert into t.results (name, ok) values (name, false);
  raise exception 'FAIL (was allowed): %', name;
end $$;
-- عدد الصفوف المتأثرة
create function t.affected(sql text) returns int language plpgsql as $$
declare n int;
begin execute sql; get diagnostics n = row_count; return n; end $$;
grant execute on all functions in schema t to anon, authenticated;

-- ---------- تجهيز: شركة ثانية + مستخدمون وهميون ----------
insert into public.organizations (slug, legal_name_ar) values ('other-co', 'شركة اختبار أخرى');
insert into public.staff_invitations (organization_id, email, full_name, role)
select id, 'admin.a@test.local', 'مدير أ', 'admin' from public.organizations where slug = 'sahel-redsea';
insert into public.staff_invitations (organization_id, email, full_name, role)
select id, 'staff.a@test.local', 'موظف أ', 'staff' from public.organizations where slug = 'sahel-redsea';
insert into public.staff_invitations (organization_id, email, full_name, role)
select id, 'admin.b@test.local', 'مدير ب', 'admin' from public.organizations where slug = 'other-co';

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'admin.a@test.local'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'staff.a@test.local'),
  ('aaaaaaaa-0000-0000-0000-000000000003', 'stranger@test.local'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'admin.b@test.local');

select t.ok((select is_active and role = 'admin' from public.profiles where email = 'admin.a@test.local'), 'invite: admin A activated on signup');
select t.ok((select is_active and role = 'staff' from public.profiles where email = 'staff.a@test.local'), 'invite: staff A activated on signup');
select t.ok((select not is_active and organization_id is null from public.profiles where email = 'stranger@test.local'), 'signup without invite has no access');

-- بيانات للشركة ب (كمستخدم مدير ب)
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000001', false);
set role authenticated;
insert into public.clients (name, phone, city) values ('عميل الشركة ب', '0500000099', 'جدة');
insert into public.requests (client_id, service, city, phone)
  select id, 'finishing', 'جدة', '0500000099' from public.clients where phone = '0500000099';
reset role;

-- =====================================================================
-- 1) الزائر (anon)
-- =====================================================================
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select t.fails('select 1 from public.clients limit 1',          'anon cannot read clients');
select t.fails('select 1 from public.requests limit 1',         'anon cannot read requests');
select t.fails('select 1 from public.profiles limit 1',         'anon cannot read profiles');
select t.fails('select 1 from public.organizations limit 1',    'anon cannot read organizations');
select t.fails('select 1 from public.audit_log limit 1',        'anon cannot read audit log');
select t.fails('select 1 from public.request_notes limit 1',    'anon cannot read notes');
select t.fails('select 1 from public.attachments limit 1',      'anon cannot read attachments');
select t.fails('select 1 from public.staff_invitations limit 1','anon cannot read invitations');
select t.fails($$insert into public.clients (name, phone) values ('x', '0500000000')$$, 'anon cannot insert clients');
select t.fails('select public.dashboard_stats()',               'anon cannot call dashboard_stats');
select t.ok((select count(*) = 0 from storage.objects), 'anon sees no stored files');

select t.ok(public.submit_site_visit_request('عميل تجريبي', '+966 55 123 4567', 'الرياض', 'demolition', 'هدم فيلا قديمة') like 'R-____-_____', 'website form returns request number');
select t.ok(public.submit_site_visit_request('عميل تجريبي', '0551234567', 'المدينة المنورة', 'finishing') like 'R-%', 'second request same phone ok');
select t.ok(public.submit_site_visit_request('عميل تجريبي', '٠٥٥١٢٣٤٥٦٧', 'الرياض', 'excavation') like 'R-%', 'arabic digits normalized');
select t.fails($$select public.submit_site_visit_request('عميل تجريبي', '0551234567', 'الرياض', 'structural')$$, 'rate limit: 4th request in an hour blocked');
select t.fails($$select public.submit_site_visit_request('x', '0551111111', 'الرياض', 'demolition')$$, 'form: name too short rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '12345', 'الرياض', 'demolition')$$, 'form: invalid phone rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0551111111', 'الرياض', 'hacking')$$, 'form: invalid service rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0551111111', '', 'demolition')$$, 'form: empty city rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0551111111', 'الرياض', 'demolition', repeat('x', 2001))$$, 'form: description too long rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0551111111', 'الرياض', 'demolition', null, '2000-01-01')$$, 'form: past date rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0551111111', 'الرياض', 'demolition', null, null, 'not-an-email')$$, 'form: bad email rejected');
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0551111111', 'الرياض', 'demolition', null, null, null, 'no-such-org')$$, 'form: unknown company rejected');
select t.ok(public.submit_site_visit_request('<script>alert(1)</script>', '0552222222', 'الرياض', 'other', '''; drop table clients; --') like 'R-%', 'form: injection text stored as plain text');
reset role;
select t.ok((select count(*) = 1 from public.clients where phone = '0551234567'), 'website: one client per phone (no duplicates)');
select t.ok((select count(*) = 3 from public.requests r join public.clients c on c.id = r.client_id where c.phone = '0551234567' and r.source = 'website'), 'website: 3 requests linked to the client');
select t.ok((select organization_id = (select id from public.organizations where slug = 'sahel-redsea') from public.clients where phone = '0551234567'), 'website: client belongs to Sahel');
select t.ok((select count(*) >= 3 from public.audit_log where actor_name = 'نموذج الموقع' and entity = 'requests'), 'audit: website submissions logged');
select t.ok(to_regclass('public.clients') is not null, 'injection did not drop clients table');

-- =====================================================================
-- 2) حساب بلا دعوة (غير مفعّل)
-- =====================================================================
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', false);
set role authenticated;
select t.ok((select count(*) = 0 from public.clients), 'inactive: sees 0 clients');
select t.ok((select count(*) = 0 from public.requests), 'inactive: sees 0 requests');
select t.ok((select count(*) = 1 from public.profiles), 'inactive: sees only own profile');
select t.fails($$insert into public.clients (name, phone) values ('محاولة', '0503333333')$$, 'inactive: cannot insert client');
select t.ok(t.affected($$update public.profiles set is_active = true, role = 'admin' where id = auth.uid()$$) = 0, 'inactive: cannot self-activate');
select t.ok((select not is_active from public.profiles where id = auth.uid()), 'inactive: still inactive');
select t.fails('select public.dashboard_stats()', 'inactive: dashboard denied');
reset role;

-- =====================================================================
-- 3) موظف الشركة أ
-- =====================================================================
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
set role authenticated;
select t.ok((select count(*) = 0 from public.clients where phone = '0500000099'), 'staff A: cannot see company B clients');
select t.ok((select count(*) = 0 from public.requests where phone = '0500000099'), 'staff A: cannot see company B requests');
select t.ok((select count(*) = 1 from public.organizations), 'staff A: sees only own company');
select t.ok((select count(*) >= 2 from public.clients), 'staff A: sees Sahel clients');

insert into public.clients (name, phone, city, organization_id)
  values ('عميل وهمي للاختبار', '0504444444', 'الرياض', (select id from public.organizations where slug = 'other-co' union select null limit 1));
select t.ok((select organization_id = public.current_org_id() from public.clients where phone = '0504444444'), 'staff A: new client forced into own company');
select t.ok((select created_by = auth.uid() from public.clients where phone = '0504444444'), 'staff A: created_by set automatically');
select t.fails($$insert into public.clients (name, phone) values ('مكرر', '0504444444')$$, 'clients: duplicate phone rejected');
select t.fails($$insert into public.clients (name, phone, vat_number) values ('رقم ضريبي خطأ', '0505555555', '123')$$, 'clients: invalid VAT number rejected');
insert into public.clients (type, name, phone, vat_number, cr_number, building_number, postal_code, additional_number, street_name, district)
  values ('company', 'شركة وهمية', '0505555555', '300000000000003', '1010000000', '1234', '12345', '5678', 'شارع التجربة', 'حي الاختبار');
select t.ok((select vat_number = '300000000000003' from public.clients where phone = '0505555555'), 'clients: valid VAT + national address saved');

select t.ok(t.affected($$update public.clients set city = 'المدينة المنورة' where phone = '0504444444'$$) = 1, 'staff A: can edit client');
select t.ok(t.affected($$update public.clients set organization_id = (select id from public.organizations limit 1), client_no = 'HACK' where phone = '0504444444'$$) = 1
            and (select client_no <> 'HACK' from public.clients where phone = '0504444444'), 'staff A: client_no/company cannot be changed');
select t.ok(t.affected($$delete from public.clients where phone = '0504444444'$$) = 0, 'staff A: cannot delete clients');
select t.ok(t.affected($$update public.clients set city = 'x' where phone = '0500000099'$$) = 0, 'staff A: cannot edit company B client');

-- طلب يدوي
insert into public.requests (client_id, service, city, phone, source)
  select id, 'structural', 'الرياض', '0504444444', 'website' from public.clients where phone = '0504444444';
select t.ok((select source = 'other' from public.requests where phone = '0504444444'), 'staff A: cannot fake website source');
select t.fails($$insert into public.requests (client_id, service, city, phone)
                 select '00000000-0000-0000-0000-000000000000', 'structural', 'الرياض', '0500000000'$$, 'requests: unknown client rejected');
reset role;
-- معرّف عميل الشركة ب (نقرؤه كمشرف للاختبار فقط)
select set_config('t.client_b', (select id::text from public.clients where phone = '0500000099'), false);
select set_config('t.staff_b', 'bbbbbbbb-0000-0000-0000-000000000001', false);
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
set role authenticated;
select t.fails(format($$insert into public.requests (client_id, service, city, phone) values (%L, 'structural', 'جدة', '0500000099')$$, current_setting('t.client_b')),
               'staff A: cannot attach request to company B client');
select t.fails(format($$update public.requests set assigned_to = %L where phone = '0504444444'$$, current_setting('t.staff_b')),
               'staff A: cannot assign company B employee');
select t.ok(t.affected($$update public.requests set status = 'contacted', assigned_to = auth.uid() where phone = '0504444444'$$) = 1, 'staff A: change status + assign self');
select t.fails($$update public.requests set status = 'unknown' where phone = '0504444444'$$, 'requests: invalid status rejected');
select t.ok(t.affected($$update public.requests set request_no = 'HACK', source = 'website' where phone = '0504444444'$$) = 1
            and (select request_no <> 'HACK' and source = 'other' from public.requests where phone = '0504444444'), 'staff A: request_no/source immutable');
select t.ok(t.affected($$delete from public.requests where phone = '0504444444'$$) = 0, 'staff A: cannot delete requests');

-- ملاحظات
insert into public.request_notes (request_id, body) select id, 'اتصلنا بالعميل وحددنا موعد المعاينة' from public.requests where phone = '0504444444';
select t.ok((select created_by = auth.uid() from public.request_notes limit 1), 'notes: author recorded');
select t.fails($$insert into public.request_notes (request_id, body) values ((select id from public.requests where phone = '0504444444'), '   ')$$, 'notes: empty note rejected');
select t.fails($$update public.request_notes set body = 'تعديل'$$, 'notes: cannot be edited (history integrity)');

-- سجل العمليات
select t.ok((select count(*) > 0 from public.audit_log), 'staff A: sees request history');
select t.ok((select count(*) = 0 from public.audit_log where request_id is null), 'staff A: cannot see non-request audit entries');
select t.ok((select count(*) = 0 from public.audit_log where organization_id <> public.current_org_id()), 'staff A: no company B audit entries');
select t.ok((select count(*) > 0 from public.audit_log where entity = 'requests' and changes ? 'status'), 'audit: status change recorded with from/to');
select t.fails($$update public.audit_log set summary = 'تلاعب'$$, 'audit: cannot be edited');
select t.fails($$delete from public.audit_log$$, 'audit: cannot be deleted');
select t.fails($$insert into public.audit_log (action, entity) values ('insert', 'fake')$$, 'audit: cannot be forged');

-- صلاحيات إدارية ممنوعة على الموظف
select t.ok((select count(*) = 0 from public.staff_invitations), 'staff A: sees no invitations');
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
set role authenticated;
select t.ok(t.affected($$update public.profiles set role = 'admin' where id = auth.uid()$$) = 0, 'staff A: cannot promote self');
select t.ok(t.affected($$update public.organizations set vat_number = '300000000000003'$$) = 0, 'staff A: cannot edit company data');
select t.fails($$insert into public.staff_invitations (organization_id, email) values (public.current_org_id(), 'x@test.local')$$, 'staff A: cannot invite');

-- التخزين
select set_config('t.org_a', public.current_org_id()::text, false);
select set_config('t.req_a', (select id::text from public.requests where phone = '0504444444'), false);
insert into storage.objects (bucket_id, name, owner_id)
  values ('attachments', current_setting('t.org_a') || '/requests/' || current_setting('t.req_a') || '/plan.pdf', auth.uid()::text);
select t.ok(true, 'storage: staff can upload inside own company folder');
insert into public.attachments (request_id, storage_path, file_name, mime_type, size_bytes)
  values (current_setting('t.req_a')::uuid, current_setting('t.org_a') || '/requests/' || current_setting('t.req_a') || '/plan.pdf', 'plan.pdf', 'application/pdf', 1000);
select t.ok((select uploaded_by = auth.uid() from public.attachments), 'attachments: uploader recorded');
select t.fails(format($$insert into storage.objects (bucket_id, name, owner_id) values ('attachments', 'bbbbbbbb-0000-0000-0000-000000000000/requests/x/evil.pdf', %L)$$, auth.uid()),
               'storage: cannot upload into another company folder');
select t.fails(format($$insert into public.attachments (request_id, storage_path, file_name) values (%L, 'elsewhere/evil.pdf', 'evil.pdf')$$, current_setting('t.req_a')),
               'attachments: path must match company/request');
reset role;
insert into storage.objects (bucket_id, name, owner_id) select 'attachments', id::text || '/requests/x/secret-b.pdf', null from public.organizations where slug = 'other-co';
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
set role authenticated;
select t.ok((select count(*) = 0 from storage.objects where name like '%secret-b%'), 'storage: company B files invisible to staff A');
select t.ok((select count(*) = 1 from storage.objects), 'storage: staff A sees own company file');
select t.ok((public.dashboard_stats() ->> 'clients_total')::int = (select count(*) from public.clients), 'dashboard: counts own company only');
reset role;

-- =====================================================================
-- 4) مدير الشركة أ
-- =====================================================================
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
set role authenticated;
select t.fails($$delete from public.clients where phone = '0504444444'$$, 'admin A: cannot delete client that has requests (protects history)');
select t.ok(t.affected($$delete from public.request_notes where request_id = (select id from public.requests where phone = '0504444444')$$) = 1, 'admin A: can delete any note');
select t.ok(t.affected($$delete from public.requests where phone = '0504444444'$$) = 1, 'admin A: can delete request');
select t.ok((select count(*) = 0 from public.attachments), 'delete request cascades to its attachment records');
select t.ok(t.affected($$delete from public.clients where phone = '0504444444'$$) = 1, 'admin A: can delete client without requests');
select t.ok((select count(*) > 0 from public.audit_log where entity = 'clients' and action = 'delete'), 'audit: deletion recorded');
select t.ok((select count(*) > 0 from public.audit_log where request_id is null), 'admin A: sees full company audit');
select t.ok((select count(*) = 0 from public.audit_log where organization_id <> public.current_org_id()), 'admin A: no company B audit entries');
select t.ok(t.affected($$delete from public.clients where phone = '0500000099'$$) = 0, 'admin A: cannot delete company B client');
select t.ok(t.affected($$update public.organizations set vat_number = '311111111111113', building_number = '2345', postal_code = '12211'$$) = 1, 'admin A: can edit company tax data');
select t.fails($$update public.organizations set vat_number = '12345'$$, 'organizations: invalid VAT rejected');
select t.fails($$update public.organizations set iban = 'SA12'$$, 'organizations: invalid IBAN rejected');
select t.ok(t.affected($$update public.organizations set legal_name_ar = 'اختراق' where slug = 'other-co'$$) = 0, 'admin A: cannot edit company B');
select t.fails($$update public.profiles set role = 'staff' where id = auth.uid()$$, 'admin A: cannot demote self');
select t.ok(t.affected($$update public.profiles set role = 'admin' where email = 'staff.a@test.local'$$) = 1, 'admin A: can promote staff');
select t.ok(t.affected($$update public.profiles set role = 'staff' where email = 'staff.a@test.local'$$) = 1, 'admin A: can demote staff');
select t.ok(t.affected($$update public.profiles set is_active = true where email = 'stranger@test.local'$$) = 0, 'admin A: cannot activate users outside company');
select t.ok(t.affected($$update public.profiles set is_active = true where email = 'admin.b@test.local'$$) = 0, 'admin A: cannot touch company B staff');
-- دعوة مستخدم سجّل مسبقاً
insert into public.staff_invitations (organization_id, email, full_name) values (null, 'Stranger@test.local', 'موظف جديد');
select t.ok((select is_active and organization_id = public.current_org_id() from public.profiles where email = 'stranger@test.local'), 'invite: existing account attached to inviting company');
select t.ok(t.affected($$update public.profiles set is_active = false where email = 'stranger@test.local'$$) = 1, 'admin A: can deactivate staff');
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000003', false);
set role authenticated;
select t.ok((select count(*) = 0 from public.clients), 'deactivated staff immediately loses access');
reset role;

-- =====================================================================
-- 5) مدير الشركة ب
-- =====================================================================
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000001', false);
set role authenticated;
select t.ok((select count(*) = 1 from public.clients), 'admin B: sees only own client');
select t.ok((select count(*) = 0 from public.requests where source = 'website'), 'admin B: Sahel website requests invisible');
select t.ok((select count(*) = 0 from public.profiles where organization_id <> public.current_org_id()), 'admin B: Sahel staff invisible');
select t.ok((select count(*) = 0 from public.staff_invitations where organization_id <> public.current_org_id()), 'admin B: Sahel invitations invisible');
select t.ok((select count(*) = 0 from storage.objects where name not like public.current_org_id()::text || '/%'), 'admin B: Sahel files invisible');
select t.fails($$update public.profiles set is_active = false where id = auth.uid()$$, 'admin B: last admin cannot deactivate self');
reset role;

-- آخر مدير لا يمكن تعطيله حتى من قِبل مدير آخر في شركة أخرى أو من النظام
select t.fails($$update public.profiles set is_active = false where email = 'admin.b@test.local'$$, 'system: last active admin of a company protected');


-- =====================================================================
-- 6) تعطيل شركة كاملة يقطع وصول جميع موظفيها
-- =====================================================================
update public.organizations set is_active = false where slug = 'other-co';
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000001', false);
set role authenticated;
select t.ok((select count(*) = 0 from public.clients), 'suspended company: admin B sees nothing');
select t.ok(not public.is_staff(), 'suspended company: not staff anymore');
reset role;
update public.organizations set is_active = true where slug = 'other-co';
update public.organizations set is_active = false where slug = 'other-co';
set role anon;
select t.fails($$select public.submit_site_visit_request('اسم صحيح', '0559999999', 'جدة', 'other', null, null, null, 'other-co')$$, 'suspended company: website form closed');
reset role;
update public.organizations set is_active = true where slug = 'other-co';

-- =====================================================================
-- 7) الأداء: 20,000 طلب — قراءة الموظف بالترقيم يجب أن تبقى سريعة
-- =====================================================================
insert into public.clients (organization_id, name, phone)
  select (select id from public.organizations where slug='sahel-redsea'), 'عميل أداء ' || g, '05' || lpad(g::text, 8, '0')
  from generate_series(10000, 14999) g;
insert into public.requests (organization_id, client_id, service, city, phone, source)
  select c.organization_id, c.id, 'finishing', 'الرياض', c.phone, 'phone'
  from public.clients c cross join generate_series(1,4) where c.name like 'عميل أداء %';
analyze;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
set role authenticated;
do $$
declare t0 timestamptz; ms numeric; n int;
begin
  t0 := clock_timestamp();
  perform id from public.requests order by created_at desc limit 25;
  select count(*) into n from public.requests where status = 'new';
  perform public.dashboard_stats();
  ms := extract(epoch from clock_timestamp() - t0) * 1000;
  raise warning 'perf: page + count + dashboard over 20k rows = % ms', round(ms);
  perform t.ok(ms < 1500, 'performance: list + dashboard on 20k requests < 1.5s');
end $$;
reset role;


-- =====================================================================
-- 9) العقود وسجل الإشعارات
-- =====================================================================
reset role;
select set_config('t.req_web', (select id::text from public.requests where phone = '0551234567' order by created_at limit 1), false);
select set_config('t.req_b2', (select r.id::text from public.requests r join public.organizations o on o.id = r.organization_id where o.slug = 'other-co' limit 1), false);
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000002', false);
set role authenticated;
insert into public.contracts (request_id, client_id, title, terms, status, contract_value)
  values (current_setting('t.req_web')::uuid, '00000000-0000-0000-0000-000000000000', 'عقد هدم فيلا', 'البند الأول: موضوع العقد ...', 'signed', 150000);
select t.ok((select status = 'draft' and client_id = (select client_id from public.requests where id = current_setting('t.req_web')::uuid)
             and organization_id = public.current_org_id() and contract_no like 'CT-____-_____' from public.contracts), 'contracts: new contract is draft, client taken from request, number generated');
select t.fails(format($$insert into public.contracts (request_id, client_id, title, terms) values (%L, %L, 'عقد', 'بنود العقد الكاملة')$$,
               current_setting('t.req_b2'), current_setting('t.req_b2')), 'contracts: cannot create contract on company B request');
select t.ok(t.affected($$update public.contracts set title = 'عقد هدم وإزالة فيلا', duration_days = 30$$) = 1, 'contracts: draft can be edited');
select t.fails($$update public.contracts set status = 'signed'$$, 'contracts: draft cannot jump to signed');
select t.ok(t.affected($$update public.contracts set status = 'issued'$$) = 1, 'contracts: staff can issue');
select t.ok((select issued_at is not null and client_snapshot ->> 'phone' = '0551234567' and company_snapshot ->> 'cr_number' = '1010368624' from public.contracts),
            'contracts: issuing freezes client and company data');
select t.fails($$update public.contracts set contract_value = 1$$, 'contracts: value cannot change after issue');
select t.fails($$update public.contracts set terms = 'تلاعب في البنود بعد الإصدار'$$, 'contracts: terms cannot change after issue');
select t.ok(t.affected($$update public.contracts set client_snapshot = '{}'::jsonb$$) = 1, 'contracts: snapshot overwrite attempt runs');
select t.ok((select client_snapshot ->> 'phone' = '0551234567' from public.contracts), 'contracts: frozen snapshot cannot be overwritten');
select t.fails($$update public.contracts set status = 'draft'$$, 'contracts: cannot go back to draft');
select t.ok(t.affected($$update public.contracts set status = 'signed'$$) = 1, 'contracts: staff marks signed');
select t.ok((select signed_at is not null from public.contracts), 'contracts: signed date recorded');
select t.fails($$update public.contracts set status = 'cancelled'$$, 'contracts: staff cannot cancel a signed contract');
select t.ok(t.affected($$delete from public.contracts$$) = 0, 'contracts: staff cannot delete contracts');
insert into public.notifications (request_id, channel, recipient, subject, status) values (current_setting('t.req_web')::uuid, 'email', 'c@example.com', 'تحديث حالة طلبك', 'sent');
select t.ok((select organization_id = public.current_org_id() and created_by = auth.uid() from public.notifications), 'notifications: logged with company and sender');
select t.fails(format($$insert into public.notifications (request_id, channel, status) values (%L, 'email', 'sent')$$, current_setting('t.req_b2')), 'notifications: cannot log on company B request');
select t.fails($$update public.notifications set status = 'failed'$$, 'notifications: log cannot be edited');
select t.fails($$delete from public.notifications$$, 'notifications: log cannot be deleted');
select t.ok((select count(*) >= 3 from public.audit_log where entity = 'contracts'), 'audit: contract create/issue/sign recorded');
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', false);
set role authenticated;
select t.fails(format($$delete from public.requests where id = %L$$, current_setting('t.req_web')), 'contracts: request with a contract cannot be deleted');
select t.ok(t.affected($$delete from public.contracts$$) = 0, 'contracts: admin cannot delete a signed contract');
select t.ok(t.affected($$update public.contracts set status = 'cancelled'$$) = 1, 'contracts: admin can cancel a signed contract');
select t.ok((select cancelled_at is not null from public.contracts), 'contracts: cancellation date recorded');
insert into public.contracts (request_id, client_id, title, terms) values (current_setting('t.req_web')::uuid, current_setting('t.req_web')::uuid, 'مسودة للحذف', 'بنود مسودة للحذف');
select t.ok(t.affected($$delete from public.contracts where status = 'draft'$$) = 1, 'contracts: admin can delete a draft');
reset role;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000001', false);
set role authenticated;
select t.ok((select count(*) = 0 from public.contracts) and (select count(*) = 0 from public.notifications), 'company B: Sahel contracts and notifications invisible');
reset role;
set role anon;
select t.fails('select 1 from public.contracts limit 1', 'anon cannot read contracts');
select t.fails('select 1 from public.notifications limit 1', 'anon cannot read notifications');
reset role;


-- =====================================================================
-- 8) حذف الحساب من Supabase Auth مسموح لصاحب المشروع حتى لو كان آخر مدير،
--    لكن حذف ملف المدير مباشرة (أو تعطيله) يبقى ممنوعاً
-- =====================================================================
select t.fails($$delete from public.profiles where email = 'admin.b@test.local'$$, 'last admin profile cannot be deleted directly');
delete from auth.users where email = 'admin.b@test.local';
select t.ok((select count(*) = 0 from public.profiles where email = 'admin.b@test.local'), 'project owner can delete last admin account from Supabase Auth');

\o
select format('%s / %s tests passed', count(*) filter (where ok), count(*)) as result from t.results;

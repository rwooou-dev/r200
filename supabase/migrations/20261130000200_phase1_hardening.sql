-- =====================================================================
-- تحسينات بعد فحص Supabase (Security/Performance Advisors)
-- =====================================================================

-- 1) السياسات التي تستدعي auth.uid() مباشرة: تُحسب مرة واحدة لكل استعلام بدل كل صف
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or organization_id = (select public.current_org_id()));

drop policy notes_delete on public.request_notes;
create policy notes_delete on public.request_notes for delete to authenticated
  using (organization_id = (select public.current_org_id())
         and ((select public.is_admin()) or created_by = (select auth.uid())));

drop policy attachments_delete on public.attachments;
create policy attachments_delete on public.attachments for delete to authenticated
  using (organization_id = (select public.current_org_id())
         and ((select public.is_admin()) or uploaded_by = (select auth.uid())));

drop policy attachments_files_delete on storage.objects;
create policy attachments_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'attachments' and (select public.is_staff())
         and (storage.foldername(name))[1] = (select public.current_org_id())::text
         and ((select public.is_admin()) or owner_id = (select auth.uid())::text));

-- 2) فهارس للعلاقات بين الجداول (تسريع الربط والحذف المتتالي)
create index if not exists requests_org_client_idx      on public.requests (organization_id, client_id);
create index if not exists requests_assigned_idx        on public.requests (assigned_to) where assigned_to is not null;
create index if not exists request_notes_org_req_idx    on public.request_notes (organization_id, request_id);
create index if not exists attachments_org_req_idx      on public.attachments (organization_id, request_id);
create index if not exists staff_invitations_org_idx    on public.staff_invitations (organization_id);

-- 3) تقليل الصلاحيات: نموذج الموقع يُستدعى بصلاحية الزائر فقط،
--    و in_my_org لم تعد مستخدمة في السياسات
revoke execute on function public.submit_site_visit_request(text, text, text, text, text, date, text, text) from authenticated;
revoke execute on function public.in_my_org(uuid) from authenticated;

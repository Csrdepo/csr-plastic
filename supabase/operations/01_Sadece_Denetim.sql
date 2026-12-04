-- READ-ONLY. Run in Supabase SQL Editor; share results, not passwords or command bodies.
SELECT jsonb_pretty(jsonb_build_object(
 'tablo_rls',(SELECT jsonb_agg(jsonb_build_object('sema',n.nspname,'tablo',c.relname,'rls',c.relrowsecurity,'anon_select',has_table_privilege('anon',c.oid,'SELECT'),'anon_insert',has_table_privilege('anon',c.oid,'INSERT'),'auth_delete',has_table_privilege('authenticated',c.oid,'DELETE'),'auth_truncate',has_table_privilege('authenticated',c.oid,'TRUNCATE')) ORDER BY n.nspname,c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname IN ('public','csr_hammadde','csr_yetki','csr_yetki_plan','csr_test_arsivi')),
 'roller',(SELECT jsonb_agg(jsonb_build_object('ad',a.gorunen_isim,'rol',a.rol,'izinler',r.izinler,'onayli_profil_var',EXISTS(SELECT 1 FROM csr_yetki_plan.plan_v1 p CROSS JOIN LATERAL jsonb_array_elements(p.icerik->'profiller') x WHERE p.surum='20261128_v1' AND x->>'uid'=a.kullanici_uid::text)) ORDER BY a.gorunen_isim) FROM csr_yetki.atamalar a LEFT JOIN csr_yetki.roller r ON r.kod=a.rol),
 'cron',(SELECT coalesce(jsonb_agg(jsonb_build_object('jobid',j.jobid,'jobname',j.jobname,'schedule',j.schedule,'active',j.active,'uretim_mail',j.command ILIKE '%gunluk-uretim-raporu%','bigbag_rapor',j.command ILIKE '%bigbag%','son_durum',(SELECT d.status FROM cron.job_run_details d WHERE d.jobid=j.jobid ORDER BY d.start_time DESC LIMIT 1),'son_calisma',(SELECT d.start_time FROM cron.job_run_details d WHERE d.jobid=j.jobid ORDER BY d.start_time DESC LIMIT 1)) ORDER BY j.jobid),'[]'::jsonb) FROM cron.job j),
 'cron_timezone',current_setting('cron.timezone',true),
 'storage',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types)),'[]'::jsonb) FROM storage.buckets),
 'storage_policies',(SELECT coalesce(jsonb_agg(jsonb_build_object('table',tablename,'name',policyname,'roles',roles,'cmd',cmd,'permissive',permissive)),'[]'::jsonb) FROM pg_policies WHERE schemaname='storage'),
 'bigbag_son_rapor',(SELECT max(rapor_tarihi) FROM csr_hammadde.bigbag_gunluk_stok_raporlari),
 'mail_log_mevcut',to_regclass('public.csr_uretim_mail_gonderimleri') IS NOT NULL,
 'eski_mail_log_mevcut',to_regclass('public.otomatik_rapor_mailleri') IS NOT NULL,
 'anon_public_rpc',(SELECT coalesce(jsonb_agg(p.proname ORDER BY p.proname),'[]'::jsonb) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND has_function_privilege('anon',p.oid,'EXECUTE') AND p.proname LIKE 'csr_%')
)) AS denetim;

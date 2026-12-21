-- Run after migrations 001-007 on a database that has the Supabase-like stubs.
\pset tuples_only on
select 'chain routes (expect 7):', jsonb_array_length(value -> 'routes') from app_settings where key = 'ai_chain';
select 'new providers start switched OFF (expect 5):', count(*) from app_settings, jsonb_array_elements(value -> 'routes') r where key = 'ai_chain' and (r ->> 'enabled')::boolean = false;
select 'provider column exists (expect 1):', count(*) from information_schema.columns where table_name = 'ai_usage' and column_name = 'provider';
-- students cannot read or change the chain
set role authenticated; set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select 'student sees settings rows (expect 0):', count(*) from app_settings;
do $$ declare n int; begin update app_settings set value = '{}' where key = 'ai_chain'; get diagnostics n = row_count; raise notice 'student changed % settings rows (expect 0)', n; end $$;
reset role;

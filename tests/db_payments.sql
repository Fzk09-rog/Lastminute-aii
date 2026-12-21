\set ON_ERROR_STOP off
\pset tuples_only on
\pset format unaligned
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin execute sql; raise notice 'BAD   %', label; exception when others then raise notice 'GOOD  % (%)', label, left(sqlerrm, 70); end $$;
create or replace function pg_temp.expect_ok(sql text, label text) returns void language plpgsql as $$
begin execute sql; raise notice 'GOOD  %', label; exception when others then raise notice 'BAD   % -> %', label, sqlerrm; end $$;

-- ===== payments not configured yet =====
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select pg_temp.expect_fail($$select create_payment_request('monthly')$$, 'cannot buy before the admin sets a UPI ID');
reset role;
update app_settings set value = '{"upi_id":"owner@upi","payee_name":"LastMinute AI","support_contact":"help@x.com"}' where key='payment_settings';

-- ===== student B (free) =====
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select 'payment info:', get_payment_info();
select pg_temp.expect_fail($$select create_payment_request('platinum')$$, 'unknown plan rejected');
create temp table r1 as select create_payment_request('monthly') as j;
select 'request:', j->>'plan_name', j->>'amount_inr', j->>'status', (j->>'reference') ~ '^LM[0-9A-F]{6}$' as ref_ok from r1;
create temp table r2 as select create_payment_request('monthly') as j;
select 'older unpaid request cancelled:', (select count(*) from payments where status='cancelled');
-- cheating attempts
select pg_temp.expect_fail($$insert into payments(user_id,plan_id,plan_name,amount_inr,duration_days,reference) values ('22222222-2222-2222-2222-222222222222','monthly','x',1,9999,'HACK1')$$, 'student cannot insert a payment directly');
do $$ declare n int; begin update payments set amount_inr = 1, status='approved'; get diagnostics n = row_count; if n = 0 then raise notice 'GOOD  student cannot edit/approve payments (0 rows changed)'; else raise notice 'BAD   student changed % rows', n; end if; exception when others then raise notice 'GOOD  student cannot edit payments (%)', left(sqlerrm,40); end $$;
select pg_temp.expect_fail($$insert into subscriptions(user_id,plan,current_period_end) values ('22222222-2222-2222-2222-222222222222','x', now()+interval '999 days')$$, 'student cannot create own subscription');
select pg_temp.expect_fail($$select admin_approve_payment((select id from payments where status='awaiting_payment' limit 1))$$, 'student cannot call admin approve');
select pg_temp.expect_fail($$select admin_list_payments()$$, 'student cannot list all payments');
do $$ declare n int; begin update plans set price_inr = 1; get diagnostics n = row_count; if n = 0 then raise notice 'GOOD  student cannot change prices (0 rows changed)'; else raise notice 'BAD   student changed % plan rows', n; end if; end $$;
-- UTR validation
select pg_temp.expect_fail(format($$select submit_payment_proof(%L,'12345')$$, (select j->>'id' from r2)), 'short UTR rejected');
select pg_temp.expect_fail(format($$select submit_payment_proof(%L,'abcdefghijkl')$$, (select j->>'id' from r2)), 'non-numeric UTR rejected');
select pg_temp.expect_ok(format($$select submit_payment_proof(%L,'4321 8765 0912')$$, (select j->>'id' from r2)), 'valid UTR accepted (spaces ignored)');
select 'status now:', status, utr from payments where id = (select (j->>'id')::uuid from r2);
select pg_temp.expect_fail(format($$select submit_payment_proof(%L,'432187650912')$$, (select j->>'id' from r2)), 'cannot submit the same payment twice');
reset role;

-- ===== student C tries to reuse B's UTR =====
set role authenticated; set request.jwt.claim.sub='33333333-3333-3333-3333-333333333333';
create temp table c1 as select create_payment_request('semester') as j;
select pg_temp.expect_fail(format($$select submit_payment_proof(%L,'432187650912')$$, (select j->>'id' from c1)), 'a UTR already used by someone else is rejected');
select pg_temp.expect_fail(format($$select submit_payment_proof(%L,'111122223333')$$, (select j->>'id' from r2)), 'cannot submit someone elses payment');
select 'C sees own payments only (expect 1):', count(*) from payments;
reset role;

-- ===== admin =====
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select 'admin list (submitted):', user_name, user_email, plan_name, amount_inr, utr from admin_list_payments('submitted');
select pg_temp.expect_fail($$select admin_approve_payment((select id from payments where status='awaiting_payment' limit 1))$$, 'cannot approve a payment that has no UTR submitted yet');
reset role;
select 'B premium BEFORE:', ai_user_is_premium('22222222-2222-2222-2222-222222222222');
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select 'approve:', admin_approve_payment((select (j->>'id')::uuid from r2));
select pg_temp.expect_fail(format($$select admin_approve_payment(%L)$$, (select j->>'id' from r2)), 'cannot approve the same payment twice');
reset role;
select 'B premium AFTER:', ai_user_is_premium('22222222-2222-2222-2222-222222222222');
select 'B subscription ends in ~30 days:', round(extract(epoch from (current_period_end - now()))/86400) from subscriptions where user_id='22222222-2222-2222-2222-222222222222';

-- extension: C already has 10 days left, buys semester (183 days) -> ends in ~193 days
set role authenticated; set request.jwt.claim.sub='33333333-3333-3333-3333-333333333333';
select submit_payment_proof((select (j->>'id')::uuid from c1), '999988887777');
reset role;
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select admin_approve_payment((select (j->>'id')::uuid from c1));
reset role;
select 'C extended (expect ~193 days):', round(extract(epoch from (max(current_period_end) - now()))/86400) from subscriptions where user_id='33333333-3333-3333-3333-333333333333' and status='active';

-- reject + revoke
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
create temp table r3 as select create_payment_request('monthly') as j;
select submit_payment_proof((select (j->>'id')::uuid from r3), '555566667777');
reset role;
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select admin_reject_payment((select (j->>'id')::uuid from r3), 'Amount does not match');
select 'rejected:', status, reject_reason from payments where id=(select (j->>'id')::uuid from r3);
select admin_revoke_payment((select (j->>'id')::uuid from r2));
reset role;
select 'B premium after revoke:', ai_user_is_premium('22222222-2222-2222-2222-222222222222');
-- a rejected UTR may be resubmitted correctly later
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
create temp table r4 as select create_payment_request('monthly') as j;
select pg_temp.expect_ok(format($$select submit_payment_proof(%L,'555566667777')$$, (select j->>'id' from r4)), 'UTR from a REJECTED payment can be resubmitted');
reset role;
select 'audit log actions:', string_agg(action, ', ' order by created_at) from audit_logs where action like 'payment.%';

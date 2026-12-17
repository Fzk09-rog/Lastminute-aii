\set ON_ERROR_STOP off
\pset tuples_only on
\pset format unaligned
create or replace function pg_temp.expect_fail(sql text, label text) returns void language plpgsql as $$
begin execute sql; raise notice 'BAD   %', label; exception when others then raise notice 'GOOD  % (%)', label, left(sqlerrm, 60); end $$;
create or replace function pg_temp.expect_ok(sql text, label text) returns void language plpgsql as $$
begin execute sql; raise notice 'GOOD  %', label; exception when others then raise notice 'BAD   % -> %', label, sqlerrm; end $$;
create or replace function pg_temp.expect_count(sql text, want int, label text) returns void language plpgsql as $$
declare n int; begin execute sql into n; if n = want then raise notice 'GOOD  % (%)', label, n; else raise notice 'BAD   % (got %, want %)', label, n, want; end if; end $$;

-- A admin (1111), B free student (2222), C premium (3333)
insert into enrollments(user_id,university_id,course_id,course_year_id,semester_id)
 select '22222222-2222-2222-2222-222222222222', u.id, c.id, cy.id, s.id from universities u join courses c on c.university_id=u.id and c.name='B.Com' join course_years cy on cy.course_id=c.id and cy.year_number=2 join semesters s on s.course_year_id=cy.id and s.number=3;
update profiles set full_name='Bina Student' where id='22222222-2222-2222-2222-222222222222';
update profiles set full_name='Chirag Premium' where id='33333333-3333-3333-3333-333333333333';
update profiles set full_name='Anil Admin' where id='11111111-1111-1111-1111-111111111111';

\echo --- announcements
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
insert into announcements(title,body,audience) values ('For everyone','hello','all'),('Premium only','p','premium'),('Free only','f','free');
insert into announcements(title,body,audience,is_active) values ('Switched off','x','all',false);
insert into announcements(title,body,audience,ends_at) values ('Expired','x','all', now() - interval '1 day');
insert into announcements(title,body,audience,starts_at) values ('Scheduled later','x','all', now() + interval '2 days');
select pg_temp.expect_count('select count(*) from announcements', 6, 'admin sees all 6');
reset role;
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select pg_temp.expect_count('select count(*) from announcements', 2, 'free student sees only: for everyone + free only');
select pg_temp.expect_fail($$insert into announcements(title,body) values ('Spam','x')$$, 'student cannot post announcements');
insert into announcement_reads(user_id, announcement_id) select '22222222-2222-2222-2222-222222222222', id from announcements limit 1;
select pg_temp.expect_fail($$insert into announcement_reads(user_id, announcement_id) select '33333333-3333-3333-3333-333333333333', id from announcements limit 1$$, 'cannot mark read for another student');
reset role;
set role authenticated; set request.jwt.claim.sub='33333333-3333-3333-3333-333333333333';
select pg_temp.expect_count('select count(*) from announcements', 2, 'premium student sees: for everyone + premium only');
reset role;

\echo --- questions bank
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
do $$ declare sid uuid; qf uuid; qp uuid; qd uuid; begin
  select id into sid from subjects where name='Financial Accounting';
  insert into questions(subject_id,question_type,marks,question_text,is_premium,is_published) values (sid,'short',2,'Define accounting (FREE)',false,true) returning id into qf;
  insert into question_answers values (qf,'Free answer text',null,null);
  insert into questions(subject_id,question_type,marks,question_text,is_premium,is_published) values (sid,'long',8,'Explain journal (PREMIUM)',true,true) returning id into qp;
  insert into question_answers values (qp,'Premium answer text',null,null);
  insert into questions(subject_id,question_type,marks,question_text,is_published) values (sid,'short',2,'Draft question',false) returning id into qd;
  insert into question_answers values (qd,'Draft answer',null,null);
end $$;
reset role;
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select pg_temp.expect_count('select count(*) from questions', 2, 'free student sees 2 published questions (not the draft)');
select pg_temp.expect_count('select count(*) from question_answers', 1, 'free student can read only the FREE answer');
select pg_temp.expect_count($$select count(*) from question_answers where answer_text like 'Premium%'$$, 0, 'premium answer text is hidden from free student');
select pg_temp.expect_fail($$insert into questions(subject_id,question_type,question_text) select id,'short','hack' from subjects limit 1$$, 'student cannot add questions');
reset role;
set role authenticated; set request.jwt.claim.sub='33333333-3333-3333-3333-333333333333';
select pg_temp.expect_count('select count(*) from question_answers', 2, 'premium student reads both answers (still not the draft)');
reset role;

\echo --- bulk import
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
create temp table imp as select admin_import_questions((select id from subjects where name='Financial Accounting'), '[
 {"chapter":"1","type":"short","marks":"2","question":"What is a ledger?","answer":"A book of accounts."},
 {"type":"mcq","question":"Accounting equation?","answer":"A = L + E","options":["A=L+E","A=L-E","A+L=E","None"],"correct":"1","premium":"true"},
 {"type":"essay","question":"Bad type row","answer":"x"},
 {"chapter":"99","type":"short","question":"Unknown chapter","answer":"x"},
 {"type":"mcq","question":"Bad correct option","answer":"x","options":["a","b"],"correct":"5"}
]'::jsonb) as j;
select 'import result:', j->>'inserted', jsonb_array_length(j->'errors'), j->'errors'->0->>'message', j->'errors'->2->>'message' from imp;
select pg_temp.expect_count($$select count(*) from question_options where question_id in (select id from questions where question_text='Accounting equation?')$$, 4, 'MCQ options saved in order');
select pg_temp.expect_count($$select correct_position from question_answers where question_id=(select id from questions where question_text='Accounting equation?')$$, 1, 'correct option stored');
select pg_temp.expect_count($$select count(*) from questions where question_text in ('Bad type row','Unknown chapter','Bad correct option')$$, 0, 'rejected rows left nothing behind');
reset role;
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select pg_temp.expect_fail($$select admin_import_questions((select id from subjects limit 1), '[]'::jsonb)$$, 'student cannot import');
reset role;

\echo --- academic structure
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
insert into courses(university_id,name) select id,'M.Com' from universities limit 1;
create temp table g1 as select admin_generate_course_structure((select id from courses where name='M.Com'), (select id from academic_regulations limit 1), 2) as j;
select 'generated:', j from g1;
create temp table g2 as select admin_generate_course_structure((select id from courses where name='M.Com'), (select id from academic_regulations limit 1), 2) as j;
select 'run again (should create 0):', j from g2;
select pg_temp.expect_fail($$select admin_generate_course_structure((select id from courses where name='M.Com'), null, 9)$$, 'more than 6 years rejected');
-- deleting a course that students are enrolled in must fail
select pg_temp.expect_fail($$delete from courses where name='B.Com'$$, 'cannot delete a course students are enrolled in');
reset role;
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select pg_temp.expect_fail($$select admin_generate_course_structure((select id from courses limit 1), null, 3)$$, 'student cannot generate structure');
reset role;

\echo --- students and premium
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select 'student list:', full_name, email, course_name, semester_name, (premium_until is not null) as premium, total from admin_list_students(null, 10, 0) order by full_name;
select 'search by email:', full_name from admin_list_students('b@x', 10, 0);
select pg_temp.expect_ok($$select admin_grant_premium('22222222-2222-2222-2222-222222222222', 30, 'scholarship')$$, 'admin grants 30 days manually');
reset role;
select 'B premium:', ai_user_is_premium('22222222-2222-2222-2222-222222222222');
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select pg_temp.expect_fail($$select admin_grant_premium('22222222-2222-2222-2222-222222222222', 9999, 'x')$$, 'absurd number of days rejected');
select 'subscriptions (active):', user_name, plan, source from admin_list_subscriptions('active') order by user_name;
select 'cancel:', admin_cancel_premium('22222222-2222-2222-2222-222222222222');
reset role;
select 'B premium after cancel:', ai_user_is_premium('22222222-2222-2222-2222-222222222222');
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select pg_temp.expect_fail($$select * from admin_list_students()$$, 'student cannot list students');
select pg_temp.expect_fail($$select admin_grant_premium('22222222-2222-2222-2222-222222222222', 365, 'self')$$, 'student cannot grant themselves Premium');
select pg_temp.expect_fail($$select admin_cancel_premium('33333333-3333-3333-3333-333333333333')$$, 'student cannot cancel anyone Premium');
select pg_temp.expect_fail($$select admin_overview_stats()$$, 'student cannot read business stats');
select pg_temp.expect_fail($$select * from admin_list_audit()$$, 'student cannot read the audit log');
select pg_temp.expect_fail($$select * from admin_list_admins()$$, 'student cannot list admins');
reset role;

\echo --- overview, audit, admins
set role authenticated; set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
select 'stats:', admin_overview_stats();
select 'admins:', email from admin_list_admins();
select 'audit actions:', string_agg(distinct action, ', ' order by action) from admin_list_audit(300);
reset role;

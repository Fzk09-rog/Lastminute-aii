\pset format unaligned
\pset tuples_only on
select 'limits now:', value from app_settings where key='ai_limits';
select 'weekly:', value from app_settings where key='ai_limits_weekly';

-- Free user B: mock test limit is 1 per WEEK (and 0 planner)
do $$ declare r jsonb; begin
  r := ai_reserve('22222222-2222-2222-2222-222222222222','mock_test'); raise notice 'B mock #1 -> allowed=% period=% limit=%', r->>'allowed', r->>'period', r->>'limit';
  update ai_usage set created_at = now() - interval '10 seconds', status='ok';
  r := ai_reserve('22222222-2222-2222-2222-222222222222','mock_test'); raise notice 'B mock #2 same week -> allowed=% reason=% period=%', r->>'allowed', r->>'reason', r->>'period';
  r := ai_reserve('22222222-2222-2222-2222-222222222222','planner'); raise notice 'B planner (premium only) -> allowed=% limit=%', r->>'allowed', r->>'limit';
  -- an old usage from 10 days ago should not count toward this week
  update ai_usage set created_at = now() - interval '10 days';
  r := ai_reserve('22222222-2222-2222-2222-222222222222','mock_test'); raise notice 'B mock after 10 days -> allowed=%', r->>'allowed';
  r := ai_reserve('33333333-3333-3333-3333-333333333333','planner'); raise notice 'Premium C planner -> allowed=% limit=% period=%', r->>'allowed', r->>'limit', r->>'period';
end $$;

-- Student can't read answer keys, can't create tests/attempts, only sees own
insert into mock_tests(id,user_id,subject_name,difficulty,question_count,duration_seconds,questions)
 values ('aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','Fin Acc','easy',1,90,'[{"q":"x","options":["a","b","c","d"]}]'),
        ('aaaaaaaa-0000-0000-0000-000000000002','33333333-3333-3333-3333-333333333333','Fin Acc','easy',1,90,'[{"q":"y","options":["a","b","c","d"]}]');
insert into mock_test_keys values ('aaaaaaaa-0000-0000-0000-000000000001','[{"answerIndex":2,"explanation":"secret"}]');
set role authenticated; set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
select 'B sees tests (expect 1):', count(*) from mock_tests;
do $$ begin perform * from mock_test_keys; raise notice 'BAD: student can read answer keys'; exception when others then raise notice 'GOOD: answer keys not readable by students'; end $$;
do $$ begin insert into mock_tests(user_id,subject_name,difficulty,question_count,duration_seconds,questions) values ('22222222-2222-2222-2222-222222222222','x','easy',1,1,'[]'); raise notice 'BAD: student created test'; exception when others then raise notice 'GOOD: student cannot create tests directly'; end $$;
do $$ begin insert into mock_test_attempts(test_id,user_id,answers,score,total,time_taken_seconds,results) values ('aaaaaaaa-0000-0000-0000-000000000001','22222222-2222-2222-2222-222222222222','[]',99,99,1,'[]'); raise notice 'BAD: student wrote own score'; exception when others then raise notice 'GOOD: student cannot write their own score'; end $$;
-- exam dates: own only
insert into exam_dates(user_id,title,exam_date) values ('22222222-2222-2222-2222-222222222222','Financial Accounting', current_date + 10);
do $$ begin insert into exam_dates(user_id,title,exam_date) values ('33333333-3333-3333-3333-333333333333','x', current_date); raise notice 'BAD: wrote exam for another user'; exception when others then raise notice 'GOOD: cannot write exam date for someone else'; end $$;
select 'B quota planner/mock:', public.get_ai_quota() -> 'features' -> 'mock_test', public.get_ai_quota() -> 'features' -> 'planner';
reset role;

-- DEMO / SAMPLE DATA ONLY. Not a real university. Safe to delete later from the admin dashboard.
do $$
declare uid uuid; rid uuid; cid uuid; cyid uuid; sid uuid; c text; y int; s int;
begin
  if exists (select 1 from public.universities where short_name = 'DEMO') then return; end if;

  insert into public.universities (name, short_name, city)
  values ('Demo University (sample data)', 'DEMO', 'Bengaluru') returning id into uid;

  insert into public.academic_regulations (university_id, name)
  values (uid, 'Demo Regulation 2024') returning id into rid;

  foreach c in array array['B.Com', 'BBA', 'BCA', 'BA', 'B.Sc'] loop
    insert into public.courses (university_id, name) values (uid, c) returning id into cid;
    for y in 1..3 loop
      insert into public.course_years (course_id, regulation_id, year_number, name)
      values (cid, rid, y, 'Year ' || y) returning id into cyid;
      for s in (2 * y - 1)..(2 * y) loop
        insert into public.semesters (course_year_id, number, name)
        values (cyid, s, 'Semester ' || s) returning id into sid;
        if c = 'B.Com' and s = 3 then
          insert into public.subjects (semester_id, name, code, sort_order) values
            (sid, 'Financial Accounting', 'DEMO-101', 1),
            (sid, 'Business Statistics', 'DEMO-102', 2),
            (sid, 'Corporate Law', 'DEMO-103', 3),
            (sid, 'Cost Accounting', 'DEMO-104', 4);
        end if;
      end loop;
    end loop;
  end loop;
end $$;

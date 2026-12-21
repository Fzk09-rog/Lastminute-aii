-- LastMinute AI: multi-provider AI (ordered fallback chain across OpenRouter, Groq, NVIDIA, Gemini, Cerebras, Mistral)

alter table public.ai_usage add column if not exists provider text;

-- Build the first chain from the current OpenRouter settings; new providers start switched OFF until their key is added.
do $$
declare m jsonb; routes jsonb := '[]'::jsonb; mdl text;
begin
  if exists (select 1 from public.app_settings where key = 'ai_chain') then return; end if;
  select value into m from public.app_settings where key = 'ai_models';
  for mdl in select jsonb_array_elements_text(jsonb_build_array(coalesce(m ->> 'primary', 'openrouter/free')) || coalesce(m -> 'fallbacks', '[]'::jsonb)) loop
    routes := routes || jsonb_build_array(jsonb_build_object('provider', 'openrouter', 'model', mdl, 'enabled', true, 'tier', 'free'));
  end loop;
  routes := routes || '[
    {"provider":"groq","model":"llama-3.3-70b-versatile","enabled":false,"tier":"free"},
    {"provider":"nvidia","model":"meta/llama-3.3-70b-instruct","enabled":false,"tier":"free"},
    {"provider":"gemini","model":"gemini-2.5-flash","enabled":false,"tier":"free"},
    {"provider":"cerebras","model":"gpt-oss-120b","enabled":false,"tier":"free"},
    {"provider":"mistral","model":"mistral-small-latest","enabled":false,"tier":"free"}
  ]'::jsonb;
  insert into public.app_settings (key, value)
  values ('ai_chain', jsonb_build_object('allow_paid', coalesce((m ->> 'allow_paid')::boolean, false), 'routes', routes));
end $$;

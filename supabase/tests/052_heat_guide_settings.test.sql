begin;
select plan(3);
select is((select value from public.app_settings where key = 'heat_guide.enabled'), 'true'::jsonb, 'heat guide on by default');
select is((select jsonb_array_length(value) from public.app_settings where key = 'heat_guide.bands'), 10, 'ten guidance bands');
select ok((select bool_and(is_public) from public.app_settings where key like 'heat_guide.%'), 'heat guide settings are readable by the app');
select * from finish();
rollback;

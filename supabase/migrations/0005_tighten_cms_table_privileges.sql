-- Build From BASE — Tighten CMS Table Privileges (Non-Destructive)
-- Zero DROP, DELETE, TRUNCATE, or ALTER statements.
-- Preserves all tables, rows, sequences, service_role grants, and existing RLS policies.

revoke all on
  public.site_settings,
  public.navigation_items,
  public.social_links,
  public.hero_trust_benefits,
  public.products,
  public.work_process_stages,
  public.consulting_topics,
  public.booking_steps,
  public.founder_profile,
  public.founder_bio_paragraphs,
  public.founder_social_profiles,
  public.course_lessons,
  public.course_topics
from public, anon, authenticated;

grant select on
  public.site_settings,
  public.navigation_items,
  public.social_links,
  public.hero_trust_benefits,
  public.products,
  public.work_process_stages,
  public.consulting_topics,
  public.booking_steps,
  public.founder_profile,
  public.founder_bio_paragraphs,
  public.founder_social_profiles,
  public.course_lessons,
  public.course_topics
to anon, authenticated;

grant insert, update, delete on
  public.navigation_items,
  public.social_links,
  public.hero_trust_benefits,
  public.products,
  public.work_process_stages,
  public.consulting_topics,
  public.booking_steps,
  public.founder_bio_paragraphs,
  public.founder_social_profiles,
  public.course_lessons,
  public.course_topics
to authenticated;

grant update on
  public.site_settings,
  public.founder_profile
to authenticated;

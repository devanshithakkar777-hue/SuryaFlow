-- AI wording of customer messages counts against a daily limit like every other use of AI.
-- Numbered after 20261228050000, which creates the table.
insert into public.ai_limits (kind, label, per_day, per_five_minutes) values
  ('message_wording', 'Wording of customer messages', 200, 10);

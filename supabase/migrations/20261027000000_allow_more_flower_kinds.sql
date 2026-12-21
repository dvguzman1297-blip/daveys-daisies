-- The app lets a bouquet hold up to 20 flowers across all 14 kinds, but the
-- original check capped the number of distinct kinds at 6, so bigger mixes
-- failed to save. Widen it to match MAX_FLOWERS.
alter table daveys_daisies.bouquets drop constraint if exists bouquets_flowers_check;
alter table daveys_daisies.bouquets
  add constraint bouquets_flowers_check
  check (jsonb_typeof(flowers) = 'array' and jsonb_array_length(flowers) between 1 and 20);

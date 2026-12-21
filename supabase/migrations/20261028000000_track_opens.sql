-- When the letter was last opened (envelope tapped), and on what kind of device.
-- Both stay null until the first time. Only the kind is kept, never the raw user agent or IP.
alter table daveys_daisies.bouquets
  add column if not exists opened_at timestamptz,
  add column if not exists opened_device text
    check (opened_device in ('mobile', 'tablet', 'desktop', 'other'));

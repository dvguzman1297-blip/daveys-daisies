-- When the letter was first opened (envelope tapped), and on what kind of device.
-- Both stay null until then. Only the kind is kept, never the raw user agent or IP.
alter table daveys_daisies.bouquets
  add column if not exists opened_at timestamptz,
  add column if not exists opened_device text
    check (opened_device in ('mobile', 'tablet', 'desktop', 'other'));

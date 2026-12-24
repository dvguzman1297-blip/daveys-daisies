-- Allow the Christmas wrap: evergreen (forest-green paper, tartan ribbon).
-- New flower kinds (poinsettia, holly, pine) need no change: the flowers check
-- only limits how many entries a bouquet holds.
alter table daveys_daisies.bouquets
  drop constraint if exists bouquets_vase_style_check,
  add constraint bouquets_vase_style_check
    check (vase_style in (
      'glass', 'ribbon', 'kraft', 'newspaper', 'tissue',
      'petal', 'noir', 'floral', 'linen', 'evergreen',
      'mason', 'pitcher', 'basket'
    ));

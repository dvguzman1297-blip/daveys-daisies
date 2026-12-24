-- Allow the new paper wraps: petal, noir, floral, linen.
alter table daveys_daisies.bouquets
  drop constraint if exists bouquets_vase_style_check,
  add constraint bouquets_vase_style_check
    check (vase_style in (
      'glass', 'ribbon', 'kraft', 'newspaper', 'tissue',
      'petal', 'noir', 'floral', 'linen',
      'mason', 'pitcher', 'basket'
    ));

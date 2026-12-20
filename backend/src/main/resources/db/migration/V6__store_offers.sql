-- Store offers with real terms, so the server can apply them (20 Dec 2026). Only adds; nothing is removed.
-- offer_pct percent off the items once the items come to offer_min or more.
alter table stores add column offer_pct numeric(5,2) check (offer_pct > 0 and offer_pct < 100);
alter table stores add column offer_min numeric(12,2);
update stores set offer_pct = 20, offer_min = 500, data = data || '{"deal": {"pct": 20, "min": 500}}'::jsonb where id = 'b-burger';

-- what the store offer took off an order; kept apart from promo, which marks a used promo code
alter table service_orders add column discount numeric(12,2) not null default 0;

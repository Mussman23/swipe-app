-- Hardening (19 Dec 2026): swipe+ and token revocation on the user, option holdings on the server,
-- and idempotency keys so a repeated request is answered once.
alter table users add column plus boolean not null default false;
alter table users add column token_version integer not null default 0;

create table option_positions (
  user_id  uuid not null references users(id) on delete cascade,
  key      text not null,          -- symbol|expiry|strategy|strike, as the app writes it
  qty      integer not null check (qty >= 0),
  avg_cost numeric(12,4) not null,
  primary key (user_id, key)
);
insert into option_positions (user_id, key, qty, avg_cost) select id, 'NVDA|1|lc|150', 1, 3.20 from users on conflict do nothing;

create table idempotency_keys (
  user_id    uuid not null references users(id) on delete cascade,
  key        text not null,
  request    text not null,        -- method and path, so a key can't be replayed on another call
  status     integer,              -- null while the first request is still running
  body       text,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);
create index idempotency_keys_created on idempotency_keys (created_at);

-- the delivery fee is refunded once per late order
alter table service_orders add column late_refunded boolean not null default false;

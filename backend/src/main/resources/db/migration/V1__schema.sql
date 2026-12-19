-- swipe core schema. Money is numeric(18,4); every balance change is a ledger entry.

create table users (
  id            uuid primary key,
  email         text unique,
  password_hash text,
  display_name  text not null default 'Guest',
  guest         boolean not null default true,
  national_id_verified boolean not null default false,
  created_at    timestamptz not null default now()
);

-- One JSON document per user and app: the UI state the prototypes keep (addresses, baskets, watchlists, settings ...).
-- Money fields inside it are display copies; the ledger below is the source of truth.
create table app_state (
  user_id    uuid not null references users(id) on delete cascade,
  app        text not null check (app in ('svc', 'fin', 'inv', 'home')),
  doc        jsonb not null,
  rev        bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, app)
);

-- Ledger: one row per account, one entry per movement. kind MAIN = SwipeFinance current account,
-- INVEST = investment cash, VAULT = a savings goal (ref = vault id).
create table accounts (
  id       bigserial primary key,
  user_id  uuid not null references users(id) on delete cascade,
  kind     text not null check (kind in ('MAIN', 'INVEST', 'VAULT')),
  ref      text not null default '',
  currency text not null check (currency in ('TRY', 'USD', 'EUR', 'XAU')),
  balance  numeric(18,4) not null default 0,
  unique (user_id, kind, ref, currency)
);

create table ledger_entries (
  id            bigserial primary key,
  account_id    bigint not null references accounts(id) on delete cascade,
  amount        numeric(18,4) not null,
  balance_after numeric(18,4) not null,
  category      text not null,
  merchant      text not null,
  ref_type      text,
  ref_id        text,
  created_at    timestamptz not null default now()
);
create index ledger_entries_account_idx on ledger_entries (account_id, id desc);

-- ── swipe services catalogue (seeded in V2 from the prototype registry) ──
create table service_configs (
  svc             text primary key,
  name            text not null,
  prefix          text not null,
  plus_free_over  numeric(12,2),
  small_order     numeric(12,2),
  service_fee     numeric(6,4),
  bag             numeric(12,2),
  per_seller_min  numeric(12,2),
  per_seller_fee  numeric(12,2),
  tips            jsonb not null default '[]',
  pay_at_door     boolean not null default false,
  stage_ms        integer not null default 18000,
  stages          integer not null
);

create table stores (
  id      text primary key,
  svc     text not null references service_configs(svc),
  name    text not null,
  fee     numeric(12,2) not null default 0,
  min     numeric(12,2),
  pickup  boolean not null default false,
  closed  text,
  data    jsonb not null
);

create table items (
  id       text primary key,
  store_id text not null references stores(id),
  name     text not null,
  price    numeric(12,2) not null,
  seller   text,
  max_qty  integer,
  sold_out boolean not null default false,
  opts     jsonb not null default '[]',
  data     jsonb not null
);
create index items_store_idx on items (store_id);

create table service_orders (
  user_id    uuid not null references users(id) on delete cascade,
  id         text not null,
  svc        text not null references service_configs(svc),
  store_id   text references stores(id),
  title      text not null,
  mode       text not null,
  pay        text not null check (pay in ('balance', 'card', 'door', 'cash')),
  subtotal   numeric(12,2) not null,
  delivery   numeric(12,2) not null default 0,
  fees       numeric(12,2) not null default 0,
  tip        numeric(12,2) not null default 0,
  promo      numeric(12,2) not null default 0,
  total      numeric(12,2) not null,
  refunded   numeric(12,2) not null default 0,
  status     text not null default 'placed' check (status in ('placed', 'cancelled')),
  scheduled  text,
  stage_ms   integer not null,
  extra      jsonb not null default '{}',
  placed_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table service_order_lines (
  user_id    uuid not null,
  order_id   text not null,
  line_key   text not null,
  item_id    text not null references items(id),
  qty        integer not null check (qty > 0),
  opts       jsonb not null default '{}',
  unit_price numeric(12,2) not null,
  refunded   boolean not null default false,
  primary key (user_id, order_id, line_key),
  foreign key (user_id, order_id) references service_orders(user_id, id) on delete cascade
);

-- ── SwipeFinance ──
create table bills (
  user_id   uuid not null references users(id) on delete cascade,
  id        text not null,
  name      text not null,
  company   text not null,
  due       numeric(12,2) not null,
  paid_at   timestamptz,
  primary key (user_id, id)
);

create table transfers (
  id         bigserial primary key,
  user_id    uuid not null references users(id) on delete cascade,
  to_name    text not null,
  to_iban    text,
  amount     numeric(12,2) not null,
  note       text,
  created_at timestamptz not null default now()
);

create table fx_trades (
  id         bigserial primary key,
  user_id    uuid not null references users(id) on delete cascade,
  from_ccy   text not null,
  to_ccy     text not null,
  sold       numeric(18,4) not null,
  bought     numeric(18,4) not null,
  rate       numeric(18,6) not null,
  created_at timestamptz not null default now()
);

-- ── invest ──
create table instruments (
  symbol   text primary key,
  name     text not null,
  kind     text not null,
  market   text not null,
  currency text not null,
  price    numeric(18,6) not null,
  data     jsonb not null
);

create table invest_orders (
  user_id    uuid not null references users(id) on delete cascade,
  id         text not null,
  symbol     text not null references instruments(symbol),
  side       text not null check (side in ('buy', 'sell')),
  type       text not null,
  qty        numeric(18,8) not null,
  limit_price numeric(18,6),
  fill_price numeric(18,6),
  fees       numeric(12,4) not null default 0,
  status     text not null check (status in ('open', 'filled', 'cancelled')),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table positions (
  user_id  uuid not null references users(id) on delete cascade,
  symbol   text not null references instruments(symbol),
  qty      numeric(18,8) not null,
  avg_cost numeric(18,6) not null,
  primary key (user_id, symbol)
);

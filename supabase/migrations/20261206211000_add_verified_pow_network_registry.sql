-- Curated proof-of-work network registry. Protocol verification is not an investment or payout guarantee.
create table if not exists public.crypto_pow_networks (
  coingecko_id text primary key,
  name text not null,
  symbol text not null,
  consensus_type text not null default 'Proof of Work',
  mining_algorithm text not null,
  mining_hardware text not null,
  official_url text not null,
  protocol_reference_url text not null,
  explorer_url text not null,
  mining_notes text not null,
  verification_status text not null default 'verified_protocol'
    check (verification_status in ('pending','verified_protocol','rejected')),
  last_verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crypto_pow_networks_https_urls check (
    official_url ~ '^https://' and protocol_reference_url ~ '^https://' and explorer_url ~ '^https://'
  )
);

create index if not exists crypto_pow_networks_status_symbol_idx
  on public.crypto_pow_networks (verification_status, symbol);

alter table public.crypto_pow_networks enable row level security;
revoke all on public.crypto_pow_networks from anon, authenticated;
grant select on public.crypto_pow_networks to anon, authenticated;
grant insert, update, delete on public.crypto_pow_networks to authenticated;

drop policy if exists "Public can read verified proof of work networks" on public.crypto_pow_networks;
create policy "Public can read verified proof of work networks"
  on public.crypto_pow_networks for select to anon, authenticated
  using (verification_status = 'verified_protocol');

drop policy if exists "Crypto admins manage proof of work networks" on public.crypto_pow_networks;
create policy "Crypto admins manage proof of work networks"
  on public.crypto_pow_networks for all to authenticated
  using (public.has_role((select auth.uid()), 'admin'))
  with check (public.has_role((select auth.uid()), 'admin'));

insert into public.crypto_pow_networks
  (coingecko_id,name,symbol,mining_algorithm,mining_hardware,official_url,protocol_reference_url,explorer_url,mining_notes,verification_status)
values
  ('bitcoin','Bitcoin','BTC','SHA-256d','Dedicated SHA-256 ASIC miners; ordinary phones and PCs are not competitive.',
   'https://bitcoin.org/','https://developer.bitcoin.org/devguide/mining.html','https://mempool.space/',
   'Real Proof-of-Work network. Mining rewards require substantial hashrate, pool or solo setup, electricity and valid payouts. No phone-mining claim.',
   'verified_protocol'),
  ('litecoin','Litecoin','LTC','Scrypt','Scrypt ASIC miners; use a pool that supports Litecoin.',
   'https://litecoin.com/','https://litecoin.com/learning-center/proof-of-work','https://litecoinspace.org/',
   'Real Proof-of-Work network. Confirm pool fees, minimum payout and hardware economics before joining.',
   'verified_protocol'),
  ('dogecoin','Dogecoin','DOGE','Scrypt / AuxPoW','Scrypt ASIC miners; commonly merge-mined with Litecoin.',
   'https://dogecoin.com/','https://github.com/dogecoin/dogecoin','https://blockchair.com/dogecoin',
   'Real Proof-of-Work network. Merge-mining does not mean free rewards; a compatible pool and hashrate are required.',
   'verified_protocol'),
  ('bitcoin-cash','Bitcoin Cash','BCH','SHA-256','Dedicated SHA-256 ASIC miners.',
   'https://bitcoincash.org/','https://github.com/Bitcoin-ABC/bitcoin-abc','https://blockchair.com/bitcoin-cash',
   'Real Proof-of-Work network. SHA-256 hardware competes with other networks; check current pool support and electricity cost.',
   'verified_protocol'),
  ('monero','Monero','XMR','RandomX','CPU-oriented RandomX mining; only use devices and electricity you are authorized to use.',
   'https://www.getmonero.org/','https://www.getmonero.org/resources/moneropedia/proof-of-work.html','https://xmrchain.net/',
   'Real Proof-of-Work network. Mining profitability depends on CPU, electricity, pool terms and local rules.',
   'verified_protocol'),
  ('kaspa','Kaspa','KAS','kHeavyHash','Dedicated Kaspa ASICs are used on the current network; verify miner and pool compatibility.',
   'https://kaspa.org/','https://kaspa.org/','https://explorer.kaspa.org/',
   'Real Proof-of-Work network using GHOSTDAG. This entry confirms network/algorithm identity, not a profitable provider or guaranteed reward.',
   'verified_protocol'),
  ('ethereum-classic','Ethereum Classic','ETC','Etchash','Compatible GPU or Etchash ASIC hardware; verify current pool support.',
   'https://ethereumclassic.org/','https://ethereumclassic.org/knowledge/base','https://blockscout.com/etc/mainnet',
   'Real Proof-of-Work network. Do not confuse Ethereum Classic mining with Ethereum (ETH), which no longer uses Proof of Work.',
   'verified_protocol'),
  ('zcash','Zcash','ZEC','Equihash','Compatible Equihash mining hardware and supported pool.',
   'https://z.cash/','https://github.com/zcash/zcash','https://zcashblockexplorer.com/',
   'Real Proof-of-Work network. Confirm current pool payout rules, hardware compatibility and local restrictions.',
   'verified_protocol')
on conflict (coingecko_id) do update set
  name=excluded.name,
  symbol=excluded.symbol,
  consensus_type=excluded.consensus_type,
  mining_algorithm=excluded.mining_algorithm,
  mining_hardware=excluded.mining_hardware,
  official_url=excluded.official_url,
  protocol_reference_url=excluded.protocol_reference_url,
  explorer_url=excluded.explorer_url,
  mining_notes=excluded.mining_notes,
  verification_status=excluded.verification_status,
  last_verified_at=now(),
  updated_at=now();

comment on table public.crypto_pow_networks is
  'Curated proof-of-work network identities and algorithms. Verified protocol identity does not certify investment safety, profitability, provider legitimacy, or member payouts.';

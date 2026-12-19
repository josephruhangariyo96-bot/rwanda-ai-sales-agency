-- Apply the owner-approved 20% commission to verified net revenue
-- from the five general member-earning modules. Mining and AI Market
-- continue to use their separate, module-specific settlement pipelines.
--
-- This does not charge membership or contract purchase principal.

update public.module_owner_commission_rules
set commission_rate_bps = 2000,
    updated_at = now()
where module_key in (
  'business_hub',
  'ai_world_studio',
  'jobs_careers',
  'automation_studio',
  'agency_services'
);

comment on table public.module_owner_commission_rules is
  'General member-earning modules use a 20% owner commission on verified eligible net revenue; membership and contract purchase principal are excluded. Crypto Harvest Hub and AI Market use separate settlement rules.';

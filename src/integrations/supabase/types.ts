export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      crypto_ai_generation_runs: {
        Row: {
          assets_synced: number;
          error_message: string | null;
          finished_at: string | null;
          id: string;
          model: string | null;
          started_at: string;
          status: string;
          summaries_generated: number;
          task_date: string;
          task_name: string;
        };
        ComputedFields: never;
        Insert: {
          assets_synced?: number;
          error_message?: string | null;
          finished_at?: string | null;
          id?: string;
          model?: string | null;
          started_at?: string;
          status: string;
          summaries_generated?: number;
          task_date?: string;
          task_name: string;
        };
        Update: {
          assets_synced?: number;
          error_message?: string | null;
          finished_at?: string | null;
          id?: string;
          model?: string | null;
          started_at?: string;
          status?: string;
          summaries_generated?: number;
          task_date?: string;
          task_name?: string;
        };
        Relationships: [];
      };
      crypto_audit_events: {
        Row: {
          action: string;
          actor_user_id: string | null;
          created_at: string;
          id: number;
          metadata: NonNullable<Json>;
          target_id: string | null;
          target_type: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_user_id?: string | null;
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          target_id?: string | null;
          target_type?: string | null;
        };
        Update: {
          action?: string;
          actor_user_id?: string | null;
          created_at?: string;
          id?: never;
          metadata?: NonNullable<Json>;
          target_id?: string | null;
          target_type?: string | null;
        };
        Relationships: [];
      };
      crypto_device_pairing_challenges: {
        Row: {
          approved_at: string | null;
          challenge_secret_hash: string;
          code_hash: string;
          consumed_at: string | null;
          created_at: string;
          device_id: string | null;
          device_name: string;
          expires_at: string;
          id: string;
          operating_system: string;
          status: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          challenge_secret_hash: string;
          code_hash: string;
          consumed_at?: string | null;
          created_at?: string;
          device_id?: string | null;
          device_name: string;
          expires_at: string;
          id?: string;
          operating_system: string;
          status?: string;
          user_id?: string | null;
        };
        Update: {
          approved_at?: string | null;
          challenge_secret_hash?: string;
          code_hash?: string;
          consumed_at?: string | null;
          created_at?: string;
          device_id?: string | null;
          device_name?: string;
          expires_at?: string;
          id?: string;
          operating_system?: string;
          status?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_device_pairing_challenges_device_id_fkey";
            columns: ["device_id"];
            isOneToOne: false;
            referencedRelation: "crypto_devices";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_device_pairing_rate_limits: {
        Row: {
          ip_hash: string;
          request_count: number;
          updated_at: string;
          window_started_at: string;
        };
        ComputedFields: never;
        Insert: {
          ip_hash: string;
          request_count?: number;
          updated_at?: string;
          window_started_at?: string;
        };
        Update: {
          ip_hash?: string;
          request_count?: number;
          updated_at?: string;
          window_started_at?: string;
        };
        Relationships: [];
      };
      crypto_devices: {
        Row: {
          app_version: string | null;
          created_at: string;
          credential_hash: string | null;
          device_name: string;
          id: string;
          last_seen_at: string | null;
          operating_system: string;
          revoked_at: string | null;
          status: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          app_version?: string | null;
          created_at?: string;
          credential_hash?: string | null;
          device_name: string;
          id?: string;
          last_seen_at?: string | null;
          operating_system: string;
          revoked_at?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          app_version?: string | null;
          created_at?: string;
          credential_hash?: string | null;
          device_name?: string;
          id?: string;
          last_seen_at?: string | null;
          operating_system?: string;
          revoked_at?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      crypto_market_assets: {
        Row: {
          ai_model: string | null;
          ai_summary: string | null;
          coingecko_id: string;
          created_at: string;
          current_price_usd: number | null;
          id: string;
          image_url: string | null;
          is_listed: boolean;
          last_ai_generated_at: string | null;
          last_market_synced_at: string;
          market_cap_rank: number | null;
          market_cap_usd: number | null;
          market_source_url: string;
          name: string;
          price_change_percentage_24h: number | null;
          symbol: string;
          total_volume_usd: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          ai_model?: string | null;
          ai_summary?: string | null;
          coingecko_id: string;
          created_at?: string;
          current_price_usd?: number | null;
          id?: string;
          image_url?: string | null;
          is_listed?: boolean;
          last_ai_generated_at?: string | null;
          last_market_synced_at?: string;
          market_cap_rank?: number | null;
          market_cap_usd?: number | null;
          market_source_url?: string;
          name: string;
          price_change_percentage_24h?: number | null;
          symbol: string;
          total_volume_usd?: number | null;
          updated_at?: string;
        };
        Update: {
          ai_model?: string | null;
          ai_summary?: string | null;
          coingecko_id?: string;
          created_at?: string;
          current_price_usd?: number | null;
          id?: string;
          image_url?: string | null;
          is_listed?: boolean;
          last_ai_generated_at?: string | null;
          last_market_synced_at?: string;
          market_cap_rank?: number | null;
          market_cap_usd?: number | null;
          market_source_url?: string;
          name?: string;
          price_change_percentage_24h?: number | null;
          symbol?: string;
          total_volume_usd?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      crypto_mining_contract_payments: {
        Row: {
          admin_note: string | null;
          amount_usd: number;
          created_at: string;
          crypto_network: string | null;
          id: string;
          method: string;
          payer_momo_number: string | null;
          payment_evidence_url: string | null;
          purchase_request_id: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          submitted_at: string;
          transaction_reference: string | null;
          tx_hash: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          amount_usd: number;
          created_at?: string;
          crypto_network?: string | null;
          id?: string;
          method: string;
          payer_momo_number?: string | null;
          payment_evidence_url?: string | null;
          purchase_request_id: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          submitted_at?: string;
          transaction_reference?: string | null;
          tx_hash?: string | null;
          user_id: string;
        };
        Update: {
          admin_note?: string | null;
          amount_usd?: number;
          created_at?: string;
          crypto_network?: string | null;
          id?: string;
          method?: string;
          payer_momo_number?: string | null;
          payment_evidence_url?: string | null;
          purchase_request_id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          submitted_at?: string;
          transaction_reference?: string | null;
          tx_hash?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_mining_contract_payments_purchase_request_id_fkey";
            columns: ["purchase_request_id"];
            isOneToOne: true;
            referencedRelation: "crypto_mining_purchase_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_mining_contracts: {
        Row: {
          contract_months: number;
          created_at: string;
          created_by: string | null;
          description: string;
          electricity_evidence_url: string | null;
          electricity_source: string;
          facility_country: string;
          facility_evidence_url: string | null;
          facility_location: string;
          hardware_details: string;
          hardware_evidence_url: string | null;
          hashrate_unit: string;
          id: string;
          is_active: boolean;
          maintenance_fee_note: string;
          max_units: number;
          min_units: number;
          mining_asset: string;
          network: string;
          payout_terms: string;
          platform_fee_bps: number;
          price_per_unit_usd: number;
          provider_identity_evidence_url: string | null;
          provider_name: string;
          provider_terms_url: string;
          risk_disclosure: string;
          status: string;
          title: string;
          updated_at: string;
          verification_notes: string | null;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          contract_months: number;
          created_at?: string;
          created_by?: string | null;
          description: string;
          electricity_evidence_url?: string | null;
          electricity_source: string;
          facility_country: string;
          facility_evidence_url?: string | null;
          facility_location: string;
          hardware_details: string;
          hardware_evidence_url?: string | null;
          hashrate_unit: string;
          id?: string;
          is_active?: boolean;
          maintenance_fee_note: string;
          max_units: number;
          min_units: number;
          mining_asset: string;
          network: string;
          payout_terms: string;
          platform_fee_bps?: number;
          price_per_unit_usd: number;
          provider_identity_evidence_url?: string | null;
          provider_name: string;
          provider_terms_url: string;
          risk_disclosure: string;
          status?: string;
          title: string;
          updated_at?: string;
          verification_notes?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          contract_months?: number;
          created_at?: string;
          created_by?: string | null;
          description?: string;
          electricity_evidence_url?: string | null;
          electricity_source?: string;
          facility_country?: string;
          facility_evidence_url?: string | null;
          facility_location?: string;
          hardware_details?: string;
          hardware_evidence_url?: string | null;
          hashrate_unit?: string;
          id?: string;
          is_active?: boolean;
          maintenance_fee_note?: string;
          max_units?: number;
          min_units?: number;
          mining_asset?: string;
          network?: string;
          payout_terms?: string;
          platform_fee_bps?: number;
          price_per_unit_usd?: number;
          provider_identity_evidence_url?: string | null;
          provider_name?: string;
          provider_terms_url?: string;
          risk_disclosure?: string;
          status?: string;
          title?: string;
          updated_at?: string;
          verification_notes?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [];
      };
      crypto_mining_payment_audit: {
        Row: {
          actor_user_id: string;
          admin_note: string | null;
          created_at: string;
          id: string;
          new_status: string;
          payment_id: string;
          previous_status: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id: string;
          admin_note?: string | null;
          created_at?: string;
          id?: string;
          new_status: string;
          payment_id: string;
          previous_status: string;
        };
        Update: {
          actor_user_id?: string;
          admin_note?: string | null;
          created_at?: string;
          id?: string;
          new_status?: string;
          payment_id?: string;
          previous_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_mining_payment_audit_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "crypto_mining_contract_payments";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_mining_platform_revenue: {
        Row: {
          confirmed_at: string;
          created_at: string;
          gross_received_usd: number;
          id: string;
          payment_evidence_url: string | null;
          payment_reference: string;
          platform_fee_bps: number;
          platform_revenue_usd: number;
          provider_settlement_usd: number;
          purchase_request_id: string;
        };
        ComputedFields: never;
        Insert: {
          confirmed_at?: string;
          created_at?: string;
          gross_received_usd: number;
          id?: string;
          payment_evidence_url?: string | null;
          payment_reference: string;
          platform_fee_bps: number;
          platform_revenue_usd: number;
          provider_settlement_usd: number;
          purchase_request_id: string;
        };
        Update: {
          confirmed_at?: string;
          created_at?: string;
          gross_received_usd?: number;
          id?: string;
          payment_evidence_url?: string | null;
          payment_reference?: string;
          platform_fee_bps?: number;
          platform_revenue_usd?: number;
          provider_settlement_usd?: number;
          purchase_request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_mining_platform_revenue_purchase_request_id_fkey";
            columns: ["purchase_request_id"];
            isOneToOne: true;
            referencedRelation: "crypto_mining_purchase_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_mining_purchase_requests: {
        Row: {
          activated_at: string | null;
          activation_note: string | null;
          admin_note: string | null;
          completed_at: string | null;
          contract_id: string;
          contract_months_snapshot: number;
          contract_title_snapshot: string;
          created_at: string;
          hashrate_unit_snapshot: string;
          id: string;
          member_note: string | null;
          platform_fee_bps_snapshot: number;
          provider_contract_reference: string | null;
          provider_snapshot: string;
          quoted_amount_usd: number;
          reference: string;
          requested_units: number;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          activated_at?: string | null;
          activation_note?: string | null;
          admin_note?: string | null;
          completed_at?: string | null;
          contract_id: string;
          contract_months_snapshot: number;
          contract_title_snapshot: string;
          created_at?: string;
          hashrate_unit_snapshot: string;
          id?: string;
          member_note?: string | null;
          platform_fee_bps_snapshot?: number;
          provider_contract_reference?: string | null;
          provider_snapshot: string;
          quoted_amount_usd: number;
          reference?: string;
          requested_units: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          activated_at?: string | null;
          activation_note?: string | null;
          admin_note?: string | null;
          completed_at?: string | null;
          contract_id?: string;
          contract_months_snapshot?: number;
          contract_title_snapshot?: string;
          created_at?: string;
          hashrate_unit_snapshot?: string;
          id?: string;
          member_note?: string | null;
          platform_fee_bps_snapshot?: number;
          provider_contract_reference?: string | null;
          provider_snapshot?: string;
          quoted_amount_usd?: number;
          reference?: string;
          requested_units?: number;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_mining_purchase_requests_contract_id_fkey";
            columns: ["contract_id"];
            isOneToOne: false;
            referencedRelation: "crypto_mining_contracts";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_mining_request_audit: {
        Row: {
          actor_user_id: string;
          admin_note: string | null;
          created_at: string;
          id: string;
          new_status: string;
          previous_status: string;
          request_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_user_id: string;
          admin_note?: string | null;
          created_at?: string;
          id?: string;
          new_status: string;
          previous_status: string;
          request_id: string;
        };
        Update: {
          actor_user_id?: string;
          admin_note?: string | null;
          created_at?: string;
          id?: string;
          new_status?: string;
          previous_status?: string;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_mining_request_audit_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "crypto_mining_purchase_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_opportunities: {
        Row: {
          access_model: string;
          asset_contract_address: string | null;
          asset_explorer_url: string | null;
          asset_identity_status: string;
          asset_kind: string;
          asset_network: string | null;
          asset_official_reference_url: string | null;
          asset_symbol: string | null;
          category: string;
          created_at: string;
          created_by: string | null;
          deadline: string | null;
          eligibility: string | null;
          fees_note: string | null;
          geography: string | null;
          id: string;
          last_verified_at: string | null;
          market_listing_url: string | null;
          network: string | null;
          official_url: string;
          payout_conditions: string | null;
          reward_asset: string | null;
          reward_details: string | null;
          risk_level: string;
          supported_devices: string | null;
          title: string;
          updated_at: string;
          verification_status: string;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_model?: string;
          asset_contract_address?: string | null;
          asset_explorer_url?: string | null;
          asset_identity_status?: string;
          asset_kind?: string;
          asset_network?: string | null;
          asset_official_reference_url?: string | null;
          asset_symbol?: string | null;
          category: string;
          created_at?: string;
          created_by?: string | null;
          deadline?: string | null;
          eligibility?: string | null;
          fees_note?: string | null;
          geography?: string | null;
          id?: string;
          last_verified_at?: string | null;
          market_listing_url?: string | null;
          network?: string | null;
          official_url: string;
          payout_conditions?: string | null;
          reward_asset?: string | null;
          reward_details?: string | null;
          risk_level?: string;
          supported_devices?: string | null;
          title: string;
          updated_at?: string;
          verification_status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          access_model?: string;
          asset_contract_address?: string | null;
          asset_explorer_url?: string | null;
          asset_identity_status?: string;
          asset_kind?: string;
          asset_network?: string | null;
          asset_official_reference_url?: string | null;
          asset_symbol?: string | null;
          category?: string;
          created_at?: string;
          created_by?: string | null;
          deadline?: string | null;
          eligibility?: string | null;
          fees_note?: string | null;
          geography?: string | null;
          id?: string;
          last_verified_at?: string | null;
          market_listing_url?: string | null;
          network?: string | null;
          official_url?: string;
          payout_conditions?: string | null;
          reward_asset?: string | null;
          reward_details?: string | null;
          risk_level?: string;
          supported_devices?: string | null;
          title?: string;
          updated_at?: string;
          verification_status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [];
      };
      crypto_opportunity_claims: {
        Row: {
          admin_note: string | null;
          asset_network: string | null;
          asset_symbol: string;
          claimed_amount: number;
          created_at: string;
          evidence_url: string;
          id: string;
          member_note: string | null;
          opportunity_id: string;
          participation_id: string;
          provider_event_id: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
          transaction_hash: string | null;
          user_id: string;
          verified_amount: number | null;
          verified_asset_symbol: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_note?: string | null;
          asset_network?: string | null;
          asset_symbol: string;
          claimed_amount: number;
          created_at?: string;
          evidence_url: string;
          id?: string;
          member_note?: string | null;
          opportunity_id: string;
          participation_id: string;
          provider_event_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          transaction_hash?: string | null;
          user_id: string;
          verified_amount?: number | null;
          verified_asset_symbol?: string | null;
        };
        Update: {
          admin_note?: string | null;
          asset_network?: string | null;
          asset_symbol?: string;
          claimed_amount?: number;
          created_at?: string;
          evidence_url?: string;
          id?: string;
          member_note?: string | null;
          opportunity_id?: string;
          participation_id?: string;
          provider_event_id?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: string;
          transaction_hash?: string | null;
          user_id?: string;
          verified_amount?: number | null;
          verified_asset_symbol?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_opportunity_claims_opportunity_id_fkey";
            columns: ["opportunity_id"];
            isOneToOne: false;
            referencedRelation: "crypto_opportunities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "crypto_opportunity_claims_participation_id_fkey";
            columns: ["participation_id"];
            isOneToOne: false;
            referencedRelation: "crypto_opportunity_participations";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_opportunity_participations: {
        Row: {
          activity_date: string;
          activity_type: string;
          created_at: string;
          id: string;
          member_note: string | null;
          opportunity_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          activity_date?: string;
          activity_type?: string;
          created_at?: string;
          id?: string;
          member_note?: string | null;
          opportunity_id: string;
          user_id: string;
        };
        Update: {
          activity_date?: string;
          activity_type?: string;
          created_at?: string;
          id?: string;
          member_note?: string | null;
          opportunity_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "crypto_opportunity_participations_opportunity_id_fkey";
            columns: ["opportunity_id"];
            isOneToOne: false;
            referencedRelation: "crypto_opportunities";
            referencedColumns: ["id"];
          },
        ];
      };
      crypto_pow_networks: {
        Row: {
          coingecko_id: string;
          consensus_type: string;
          created_at: string;
          explorer_url: string;
          last_verified_at: string;
          mining_algorithm: string;
          mining_hardware: string;
          mining_notes: string;
          name: string;
          official_url: string;
          protocol_reference_url: string;
          symbol: string;
          updated_at: string;
          verification_status: string;
        };
        ComputedFields: never;
        Insert: {
          coingecko_id: string;
          consensus_type?: string;
          created_at?: string;
          explorer_url: string;
          last_verified_at?: string;
          mining_algorithm: string;
          mining_hardware: string;
          mining_notes: string;
          name: string;
          official_url: string;
          protocol_reference_url: string;
          symbol: string;
          updated_at?: string;
          verification_status?: string;
        };
        Update: {
          coingecko_id?: string;
          consensus_type?: string;
          created_at?: string;
          explorer_url?: string;
          last_verified_at?: string;
          mining_algorithm?: string;
          mining_hardware?: string;
          mining_notes?: string;
          name?: string;
          official_url?: string;
          protocol_reference_url?: string;
          symbol?: string;
          updated_at?: string;
          verification_status?: string;
        };
        Relationships: [];
      };
      crypto_referral_attributions: {
        Row: {
          created_at: string;
          referral_code: string;
          referred_user_id: string;
          referrer_user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          referral_code: string;
          referred_user_id: string;
          referrer_user_id: string;
        };
        Update: {
          created_at?: string;
          referral_code?: string;
          referred_user_id?: string;
          referrer_user_id?: string;
        };
        Relationships: [];
      };
      crypto_referral_codes: {
        Row: {
          created_at: string;
          referral_code: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          referral_code: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          referral_code?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      crypto_referral_commissions: {
        Row: {
          asset: string;
          commission_amount: number;
          commission_rate: number;
          created_at: string;
          evidence_url: string | null;
          gross_verified_amount: number;
          id: string;
          paid_at: string | null;
          payout_reference: string | null;
          provider_event_id: string;
          referred_user_id: string;
          referrer_user_id: string;
          source_provider: string;
          status: string;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          asset: string;
          commission_amount: number;
          commission_rate: number;
          created_at?: string;
          evidence_url?: string | null;
          gross_verified_amount: number;
          id?: string;
          paid_at?: string | null;
          payout_reference?: string | null;
          provider_event_id: string;
          referred_user_id: string;
          referrer_user_id: string;
          source_provider: string;
          status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          asset?: string;
          commission_amount?: number;
          commission_rate?: number;
          created_at?: string;
          evidence_url?: string | null;
          gross_verified_amount?: number;
          id?: string;
          paid_at?: string | null;
          payout_reference?: string | null;
          provider_event_id?: string;
          referred_user_id?: string;
          referrer_user_id?: string;
          source_provider?: string;
          status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [];
      };
      crypto_wallet_addresses: {
        Row: {
          asset: string;
          created_at: string;
          id: string;
          is_default: boolean;
          label: string;
          network: string;
          public_address: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          asset: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          label: string;
          network: string;
          public_address: string;
          user_id: string;
        };
        Update: {
          asset?: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          label?: string;
          network?: string;
          public_address?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      crypto_withdrawal_records: {
        Row: {
          amount: number;
          asset: string;
          created_at: string;
          destination_address: string;
          id: string;
          network: string;
          provider_reference: string | null;
          status: string;
          tx_hash: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          asset: string;
          created_at?: string;
          destination_address: string;
          id?: string;
          network: string;
          provider_reference?: string | null;
          status?: string;
          tx_hash?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          asset?: string;
          created_at?: string;
          destination_address?: string;
          id?: string;
          network?: string;
          provider_reference?: string | null;
          status?: string;
          tx_hash?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      daily_morning_editions: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          edition_date: string;
          id: string;
          language: string;
          published_at: string | null;
          source_urls: string[];
          status: string;
          summary: string;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          content?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          edition_date: string;
          id?: string;
          language?: string;
          published_at?: string | null;
          source_urls?: string[];
          status?: string;
          summary?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          edition_date?: string;
          id?: string;
          language?: string;
          published_at?: string | null;
          source_urls?: string[];
          status?: string;
          summary?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      leads: {
        Row: {
          admin_notes: string | null;
          budget: string | null;
          company: string | null;
          consent: boolean;
          country: string | null;
          created_at: string;
          email: string;
          id: string;
          ip_hash: string | null;
          kind: Database["public"]["Enums"]["lead_kind"];
          language: string;
          message: string;
          name: string;
          phone: string | null;
          service: string | null;
          status: Database["public"]["Enums"]["lead_status"];
          timeline: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          admin_notes?: string | null;
          budget?: string | null;
          company?: string | null;
          consent?: boolean;
          country?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          ip_hash?: string | null;
          kind?: Database["public"]["Enums"]["lead_kind"];
          language?: string;
          message: string;
          name: string;
          phone?: string | null;
          service?: string | null;
          status?: Database["public"]["Enums"]["lead_status"];
          timeline?: string | null;
          updated_at?: string;
        };
        Update: {
          admin_notes?: string | null;
          budget?: string | null;
          company?: string | null;
          consent?: boolean;
          country?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          ip_hash?: string | null;
          kind?: Database["public"]["Enums"]["lead_kind"];
          language?: string;
          message?: string;
          name?: string;
          phone?: string | null;
          service?: string | null;
          status?: Database["public"]["Enums"]["lead_status"];
          timeline?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          item_name: string;
          line_total: number | null;
          order_id: string;
          quantity: number;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id?: string;
          item_name: string;
          line_total?: never;
          order_id: string;
          quantity?: number;
          unit_price?: number;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          item_name?: string;
          line_total?: never;
          order_id?: string;
          quantity?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          admin_notes: string | null;
          created_at: string;
          currency: string;
          customer_email: string;
          customer_name: string;
          customer_phone: string | null;
          customer_consent_at: string | null;
          description: string | null;
          id: string;
          order_number: string;
          payment_request_id: string | null;
          quantity: number;
          service: string;
          status: string;
          total_amount: number;
          unit_price: number;
          updated_at: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_notes?: string | null;
          created_at?: string;
          currency?: string;
          customer_email: string;
          customer_name: string;
          customer_phone?: string | null;
          customer_consent_at?: string | null;
          description?: string | null;
          id?: string;
          order_number: string;
          payment_request_id?: string | null;
          quantity?: number;
          service: string;
          status?: string;
          total_amount?: number;
          unit_price?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          admin_notes?: string | null;
          created_at?: string;
          currency?: string;
          customer_email?: string;
          customer_name?: string;
          customer_phone?: string | null;
          description?: string | null;
          id?: string;
          order_number?: string;
          payment_request_id?: string | null;
          quantity?: number;
          service?: string;
          status?: string;
          total_amount?: number;
          unit_price?: number;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "orders_payment_request_id_fkey";
            columns: ["payment_request_id"];
            isOneToOne: false;
            referencedRelation: "payment_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_access_attempts: {
        Row: {
          attempt_key: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempt_key: string;
          created_at?: string;
        };
        Update: {
          attempt_key?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      payment_request_audit_events: {
        Row: {
          action: string;
          actor_user_id: string;
          created_at: string;
          id: string;
          metadata: NonNullable<Json>;
          new_status: Database["public"]["Enums"]["payment_status"];
          payment_request_id: string;
          previous_status: Database["public"]["Enums"]["payment_status"];
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_user_id: string;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          new_status: Database["public"]["Enums"]["payment_status"];
          payment_request_id: string;
          previous_status: Database["public"]["Enums"]["payment_status"];
        };
        Update: {
          action?: string;
          actor_user_id?: string;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          new_status?: Database["public"]["Enums"]["payment_status"];
          payment_request_id?: string;
          previous_status?: Database["public"]["Enums"]["payment_status"];
        };
        Relationships: [
          {
            foreignKeyName: "payment_request_audit_events_payment_request_id_fkey";
            columns: ["payment_request_id"];
            isOneToOne: false;
            referencedRelation: "payment_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_requests: {
        Row: {
          admin_notes: string | null;
          amount_usd: number;
          created_at: string;
          crypto_network: string | null;
          crypto_tx_hash: string | null;
          email: string;
          id: string;
          ip_hash: string | null;
          method: string;
          momo_transaction_id: string | null;
          name: string;
          payer_momo_number: string | null;
          phone: string | null;
          plan: string;
          reference: string;
          status: Database["public"]["Enums"]["payment_status"];
          updated_at: string;
          user_id: string | null;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          admin_notes?: string | null;
          amount_usd: number;
          created_at?: string;
          crypto_network?: string | null;
          crypto_tx_hash?: string | null;
          email: string;
          id?: string;
          ip_hash?: string | null;
          method?: string;
          momo_transaction_id?: string | null;
          name: string;
          payer_momo_number?: string | null;
          phone?: string | null;
          plan: string;
          reference: string;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
          user_id?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          admin_notes?: string | null;
          amount_usd?: number;
          created_at?: string;
          crypto_network?: string | null;
          crypto_tx_hash?: string | null;
          email?: string;
          id?: string;
          ip_hash?: string | null;
          method?: string;
          momo_transaction_id?: string | null;
          name?: string;
          payer_momo_number?: string | null;
          phone?: string | null;
          plan?: string;
          reference?: string;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
          user_id?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [];
      };
      pricing_plans: {
        Row: {
          active: boolean;
          billing: string;
          price_usd: number;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          billing?: string;
          price_usd: number;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          billing?: string;
          price_usd?: number;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          country: string;
          created_at: string;
          full_name: string | null;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          country?: string;
          created_at?: string;
          full_name?: string | null;
          id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          country?: string;
          created_at?: string;
          full_name?: string | null;
          id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          crypto_asset: string;
          crypto_enabled: boolean;
          crypto_network: string;
          crypto_wallet_address: string | null;
          id: number;
          momo_account_name: string | null;
          momo_number: string | null;
          updated_at: string;
          usd_to_rwf_rate: number | null;
        };
        ComputedFields: never;
        Insert: {
          crypto_asset?: string;
          crypto_enabled?: boolean;
          crypto_network?: string;
          crypto_wallet_address?: string | null;
          id?: number;
          momo_account_name?: string | null;
          momo_number?: string | null;
          updated_at?: string;
          usd_to_rwf_rate?: number | null;
        };
        Update: {
          crypto_asset?: string;
          crypto_enabled?: boolean;
          crypto_network?: string;
          crypto_wallet_address?: string | null;
          id?: number;
          momo_account_name?: string | null;
          momo_number?: string | null;
          updated_at?: string;
          usd_to_rwf_rate?: number | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_review_crypto_reward_claim: {
        Args: {
          p_actor_user_id: string;
          p_admin_note?: string;
          p_claim_id: string;
          p_status: string;
          p_verified_amount?: number;
          p_verified_asset_symbol?: string;
        };
        Returns: undefined;
      };
      admin_update_crypto_withdrawal: {
        Args: {
          p_id: string;
          p_provider_reference?: string;
          p_status: string;
          p_tx_hash?: string;
        };
        Returns: undefined;
      };
      admin_update_payment_request: {
        Args: {
          p_admin_notes?: string;
          p_id: string;
          p_status: Database["public"]["Enums"]["payment_status"];
        };
        Returns: undefined;
      };
      admin_update_referral_commission: {
        Args: { p_id: string; p_payout_reference?: string; p_status: string };
        Returns: undefined;
      };
      allow_payment_access_attempt: {
        Args: { p_action: string; p_email: string; p_reference: string };
        Returns: boolean;
      };
      complete_crypto_device_pairing: {
        Args: {
          p_app_version?: string;
          p_challenge_id: string;
          p_challenge_secret_hash: string;
          p_credential_hash: string;
        };
        Returns: string;
      };
      consume_crypto_pairing_rate_limit: {
        Args: { p_ip_hash: string };
        Returns: boolean;
      };
      create_payment_request: {
        Args: { p_ip_hash: string; p_payload: Json };
        Returns: Json;
      };
      create_verified_referral_commission: {
        Args: {
          p_asset: string;
          p_commission_rate: number;
          p_evidence_url: string;
          p_gross_verified_amount: number;
          p_provider_event_id: string;
          p_referred_user_id: string;
          p_source_provider: string;
        };
        Returns: string;
      };
      ensure_crypto_referral_code: {
        Args: { p_user_id: string };
        Returns: string;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      lookup_payment: {
        Args: { p_email: string; p_reference: string };
        Returns: Json;
      };
      start_crypto_ai_generation_run: {
        Args: { p_model: string; p_task_name: string };
        Returns: {
          run_id: string;
          should_run: boolean;
        }[];
      };
      submit_crypto_proof: {
        Args: { p_email: string; p_reference: string; p_tx_hash: string };
        Returns: Json;
      };
      submit_marketplace_order_request: {
        Args: {
          p_customer_name: string;
          p_customer_email: string;
          p_customer_phone: string | null;
          p_service: string;
          p_description: string;
          p_consent: boolean;
          p_quantity?: number;
        };
        Returns: { order_number: string }[];
      };
      submit_lead: {
        Args: { p_ip_hash: string; p_payload: Json };
        Returns: Json;
      };
      submit_payment_proof: {
        Args: {
          p_email: string;
          p_payer_number: string;
          p_reference: string;
          p_transaction_id: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      app_role: "admin" | "user";
      lead_kind: "enquiry" | "brief";
      lead_status: "new" | "contacted" | "qualified" | "closed";
      payment_status: "awaiting_payment" | "submitted" | "verified" | "rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
      lead_kind: ["enquiry", "brief"],
      lead_status: ["new", "contacted", "qualified", "closed"],
      payment_status: ["awaiting_payment", "submitted", "verified", "rejected"],
    },
  },
} as const;

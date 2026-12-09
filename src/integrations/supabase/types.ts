export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      orders: {
        Row: {
          id: string;
          order_number: string;
          customer_name: string;
          customer_email: string | null;
          customer_phone: string | null;
          service: string;
          description: string | null;
          quantity: number;
          unit_price: number;
          total_amount: number;
          currency: string;
          status: string;
          payment_request_id: string | null;
          admin_notes: string | null;
          created_at: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          id?: string;
          order_number?: string;
          customer_name: string;
          customer_email?: string | null;
          customer_phone?: string | null;
          service: string;
          description?: string | null;
          quantity?: number;
          unit_price?: number;
          total_amount: number;
          currency?: string;
          status?: string;
          payment_request_id?: string | null;
          admin_notes?: string | null;
          created_at?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          id?: string;
          order_number?: string;
          customer_name?: string;
          customer_email?: string | null;
          customer_phone?: string | null;
          service?: string;
          description?: string | null;
          quantity?: number;
          unit_price?: number;
          total_amount?: number;
          currency?: string;
          status?: string;
          payment_request_id?: string | null;
          admin_notes?: string | null;
          created_at?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          item_name: string;
          description: string | null;
          quantity: number;
          unit_price: number;
          line_total: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          item_name: string;
          description?: string | null;
          quantity?: number;
          unit_price: number;
          line_total: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          item_name?: string;
          description?: string | null;
          quantity?: number;
          unit_price?: number;
          line_total?: number;
          created_at?: string;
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
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [];
      };
      crypto_opportunities: {
        Row: {
          id: string;
          title: string;
          category: string;
          network: string | null;
          official_url: string;
          eligibility: string | null;
          geography: string | null;
          deadline: string | null;
          fees_note: string | null;
          payout_conditions: string | null;
          risk_level: string;
          verification_status: string;
          verified_at: string | null;
          verified_by: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          access_model: string | null;
          reward_asset: string | null;
          reward_details: string | null;
          supported_devices: string | null;
          last_verified_at: string | null;
          asset_kind: string | null;
          asset_symbol: string | null;
          asset_network: string | null;
          asset_contract_address: string | null;
          asset_explorer_url: string | null;
          market_listing_url: string | null;
          asset_identity_status: string | null;
          asset_official_reference_url: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          category: string;
          network?: string | null;
          official_url: string;
          eligibility?: string | null;
          geography?: string | null;
          deadline?: string | null;
          fees_note?: string | null;
          payout_conditions?: string | null;
          risk_level?: string;
          verification_status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          access_model?: string | null;
          reward_asset?: string | null;
          reward_details?: string | null;
          supported_devices?: string | null;
          last_verified_at?: string | null;
          asset_kind?: string | null;
          asset_symbol?: string | null;
          asset_network?: string | null;
          asset_contract_address?: string | null;
          asset_explorer_url?: string | null;
          market_listing_url?: string | null;
          asset_identity_status?: string | null;
          asset_official_reference_url?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          category?: string;
          network?: string | null;
          official_url?: string;
          eligibility?: string | null;
          geography?: string | null;
          deadline?: string | null;
          fees_note?: string | null;
          payout_conditions?: string | null;
          risk_level?: string;
          verification_status?: string;
          verified_at?: string | null;
          verified_by?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          access_model?: string | null;
          reward_asset?: string | null;
          reward_details?: string | null;
          supported_devices?: string | null;
          last_verified_at?: string | null;
          asset_kind?: string | null;
          asset_symbol?: string | null;
          asset_network?: string | null;
          asset_contract_address?: string | null;
          asset_explorer_url?: string | null;
          market_listing_url?: string | null;
          asset_identity_status?: string | null;
          asset_official_reference_url?: string | null;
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
      site_announcements: {
        Row: {
          id: string;
          title: string;
          body: string;
          severity: string;
          status: string;
          starts_at: string | null;
          ends_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          severity?: string;
          status?: string;
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          severity?: string;
          status?: string;
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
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

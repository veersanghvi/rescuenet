export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      abuse_reports: {
        Row: {
          ai_analysis: Json | null;
          created_at: string;
          description: string;
          id: string;
          latitude: number | null;
          location_text: string;
          longitude: number | null;
          photo_url: string | null;
          reporter_session_id: string;
          reviewer_notes: string | null;
          status: Database["public"]["Enums"]["abuse_report_status"];
          updated_at: string;
          verified_at: string | null;
          verified_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_analysis?: Json | null;
          created_at?: string;
          description: string;
          id?: string;
          latitude?: number | null;
          location_text: string;
          longitude?: number | null;
          photo_url?: string | null;
          reporter_session_id: string;
          reviewer_notes?: string | null;
          status?: Database["public"]["Enums"]["abuse_report_status"];
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Update: {
          ai_analysis?: Json | null;
          created_at?: string;
          description?: string;
          id?: string;
          latitude?: number | null;
          location_text?: string;
          longitude?: number | null;
          photo_url?: string | null;
          reporter_session_id?: string;
          reviewer_notes?: string | null;
          status?: Database["public"]["Enums"]["abuse_report_status"];
          updated_at?: string;
          verified_at?: string | null;
          verified_by?: string | null;
        };
        Relationships: [];
      };
      case_updates: {
        Row: {
          author_id: string | null;
          author_name: string | null;
          case_id: string;
          created_at: string;
          id: string;
          message: string;
          new_status: Database["public"]["Enums"]["case_status"] | null;
        };
        ComputedFields: never;
        Insert: {
          author_id?: string | null;
          author_name?: string | null;
          case_id: string;
          created_at?: string;
          id?: string;
          message: string;
          new_status?: Database["public"]["Enums"]["case_status"] | null;
        };
        Update: {
          author_id?: string | null;
          author_name?: string | null;
          case_id?: string;
          created_at?: string;
          id?: string;
          message?: string;
          new_status?: Database["public"]["Enums"]["case_status"] | null;
        };
        Relationships: [
          {
            foreignKeyName: "case_updates_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "cases";
            referencedColumns: ["id"];
          },
        ];
      };
      cases: {
        Row: {
          assigned_to: string | null;
          created_at: string;
          description: string;
          id: string;
          latitude: number | null;
          location_text: string;
          longitude: number | null;
          photo_url: string | null;
          priority: Database["public"]["Enums"]["case_priority"];
          reporter_contact: string | null;
          reporter_name: string | null;
          reporter_token: string;
          species: string;
          status: Database["public"]["Enums"]["case_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          assigned_to?: string | null;
          created_at?: string;
          description: string;
          id?: string;
          latitude?: number | null;
          location_text: string;
          longitude?: number | null;
          photo_url?: string | null;
          priority?: Database["public"]["Enums"]["case_priority"];
          reporter_contact?: string | null;
          reporter_name?: string | null;
          reporter_token?: string;
          species: string;
          status?: Database["public"]["Enums"]["case_status"];
          updated_at?: string;
        };
        Update: {
          assigned_to?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          latitude?: number | null;
          location_text?: string;
          longitude?: number | null;
          photo_url?: string | null;
          priority?: Database["public"]["Enums"]["case_priority"];
          reporter_contact?: string | null;
          reporter_name?: string | null;
          reporter_token?: string;
          species?: string;
          status?: Database["public"]["Enums"]["case_status"];
          updated_at?: string;
        };
        Relationships: [];
      };
      lost_found: {
        Row: {
          contact: string;
          contact_name: string | null;
          contact_phone: string | null;
          created_at: string;
          description: string;
          id: string;
          last_seen_at: string | null;
          location_text: string;
          photo_url: string | null;
          post_token: string;
          post_type: Database["public"]["Enums"]["lf_type"];
          species: string;
          status: Database["public"]["Enums"]["lf_status"];
        };
        ComputedFields: never;
        Insert: {
          contact: string;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          description: string;
          id?: string;
          last_seen_at?: string | null;
          location_text: string;
          photo_url?: string | null;
          post_token?: string;
          post_type: Database["public"]["Enums"]["lf_type"];
          species: string;
          status?: Database["public"]["Enums"]["lf_status"];
        };
        Update: {
          contact?: string;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          last_seen_at?: string | null;
          location_text?: string;
          photo_url?: string | null;
          post_token?: string;
          post_type?: Database["public"]["Enums"]["lf_type"];
          species?: string;
          status?: Database["public"]["Enums"]["lf_status"];
        };
        Relationships: [];
      };
      merchandise: {
        Row: {
          cost_in_coins: number;
          created_at: string;
          description: string | null;
          id: string;
          image_url: string | null;
          name: string;
          stock: number;
        };
        ComputedFields: never;
        Insert: {
          cost_in_coins: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          image_url?: string | null;
          name: string;
          stock?: number;
        };
        Update: {
          cost_in_coins?: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          image_url?: string | null;
          name?: string;
          stock?: number;
        };
        Relationships: [];
      };
      ngos: {
        Row: {
          address: string | null;
          city: string;
          created_at: string;
          description: string | null;
          email: string | null;
          hours: string | null;
          id: string;
          latitude: number | null;
          longitude: number | null;
          name: string;
          phone: string | null;
          species_support: string[];
          verified: boolean;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city: string;
          created_at?: string;
          description?: string | null;
          email?: string | null;
          hours?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          name: string;
          phone?: string | null;
          species_support?: string[];
          verified?: boolean;
          website?: string | null;
        };
        Update: {
          address?: string | null;
          city?: string;
          created_at?: string;
          description?: string | null;
          email?: string | null;
          hours?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          name?: string;
          phone?: string | null;
          species_support?: string[];
          verified?: boolean;
          website?: string | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          id: string;
          phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          id: string;
          phone?: string | null;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          id?: string;
          phone?: string | null;
        };
        Relationships: [];
      };
      rescue_coin_transactions: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          reference_id: string | null;
          reporter_session_id: string | null;
          signature: string | null;
          type: Database["public"]["Enums"]["coin_transaction_type"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          reference_id?: string | null;
          reporter_session_id?: string | null;
          signature?: string | null;
          type: Database["public"]["Enums"]["coin_transaction_type"];
          user_id?: string | null;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          reference_id?: string | null;
          reporter_session_id?: string | null;
          signature?: string | null;
          type?: Database["public"]["Enums"]["coin_transaction_type"];
          user_id?: string | null;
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
      get_case_by_token: {
        Args: { _token: string };
        Returns: {
          assigned_to: string | null;
          created_at: string;
          description: string;
          id: string;
          latitude: number | null;
          location_text: string;
          longitude: number | null;
          photo_url: string | null;
          priority: Database["public"]["Enums"]["case_priority"];
          reporter_contact: string | null;
          reporter_name: string | null;
          reporter_token: string;
          species: string;
          status: Database["public"]["Enums"]["case_status"];
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "cases";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_case_contact: {
        Args: { _case_id: string };
        Returns: {
          reporter_contact: string;
          reporter_name: string;
        }[];
      };
      get_lost_found_by_token: {
        Args: { _token: string };
        Returns: {
          contact: string;
          contact_name: string | null;
          contact_phone: string | null;
          created_at: string;
          description: string;
          id: string;
          last_seen_at: string | null;
          location_text: string;
          photo_url: string | null;
          post_token: string;
          post_type: Database["public"]["Enums"]["lf_type"];
          species: string;
          status: Database["public"]["Enums"]["lf_status"];
        }[];
        SetofOptions: {
          from: "*";
          to: "lost_found";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      nearby_ngos: {
        Args: {
          _lat: number;
          _lng: number;
          _q?: string;
          _radius_km?: number;
          _species?: string;
        };
        Returns: {
          address: string;
          city: string;
          description: string;
          distance_km: number;
          email: string;
          hours: string;
          id: string;
          latitude: number;
          longitude: number;
          name: string;
          phone: string;
          species_support: string[];
          website: string;
        }[];
      };
      reject_abuse_report: {
        Args: { notes?: string; report_id: string; volunteer_id: string };
        Returns: undefined;
      };
      verify_abuse_report: {
        Args: { notes?: string; report_id: string; volunteer_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      abuse_report_status: "reported" | "under_review" | "verified" | "rejected";
      app_role: "admin" | "volunteer" | "user";
      case_priority: "low" | "medium" | "high" | "critical";
      case_status: "reported" | "assigned" | "in_progress" | "rescued" | "closed" | "cancelled";
      coin_transaction_type: "earn_report" | "earn_review" | "spend_merch";
      lf_status: "open" | "reunited" | "closed";
      lf_type: "lost" | "found";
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
      abuse_report_status: ["reported", "under_review", "verified", "rejected"],
      app_role: ["admin", "volunteer", "user"],
      case_priority: ["low", "medium", "high", "critical"],
      case_status: ["reported", "assigned", "in_progress", "rescued", "closed", "cancelled"],
      coin_transaction_type: ["earn_report", "earn_review", "spend_merch"],
      lf_status: ["open", "reunited", "closed"],
      lf_type: ["lost", "found"],
    },
  },
} as const;

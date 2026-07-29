/**
 * Reflet du schéma public. Régénérer après toute migration :
 *   npm run db:types
 * Ne pas éditer à la main.
 */
export type Json = string | number | boolean | null | { [k: string]: Json } | Json[];

export interface Database {
  public: {
    Tables: {
      note_templates: {
        Row: {
          id: string; user_id: string; name: string; description: string | null;
          is_system: boolean; created_at: string; updated_at: string;
        };
        Insert: { user_id: string; name: string; description?: string | null; is_system?: boolean };
        Update: { name?: string; description?: string | null };
        Relationships: [];
      };
      template_fields: {
        Row: {
          id: string; template_id: string; key: string; label: string; hint: string | null;
          input: 'text' | 'textarea' | 'list'; position: number;
          is_summary: boolean; is_required: boolean;
        };
        Insert: {
          template_id: string; key: string; label: string; hint?: string | null;
          input?: 'text' | 'textarea' | 'list'; position: number;
          is_summary?: boolean; is_required?: boolean;
        };
        Update: {
          key?: string; label?: string; hint?: string | null;
          input?: 'text' | 'textarea' | 'list'; position?: number;
          is_summary?: boolean; is_required?: boolean;
        };
        Relationships: [];
      };
      books: {
        Row: {
          id: string; user_id: string; template_id: string | null; title: string;
          author: string | null; unit_label: string; total_units: number;
          minutes_per_unit: number; pdf_path: string | null; pdf_page_count: number | null;
          pdf_page_offset: number; last_page_read: number | null;
          status: 'a_lire' | 'en_cours' | 'termine' | 'abandonne';
          position: number; created_at: string; updated_at: string;
        };
        Insert: {
          user_id: string; template_id?: string | null; title: string; author?: string | null;
          unit_label?: string; total_units?: number; minutes_per_unit?: number;
          pdf_path?: string | null; pdf_page_count?: number | null;
          pdf_page_offset?: number; position?: number;
        };
        Update: {
          template_id?: string | null; title?: string; author?: string | null;
          unit_label?: string; total_units?: number; minutes_per_unit?: number;
          pdf_path?: string | null; pdf_page_count?: number | null;
          pdf_page_offset?: number; last_page_read?: number | null;
          status?: 'a_lire' | 'en_cours' | 'termine' | 'abandonne'; position?: number;
        };
        Relationships: [];
      };
      units: {
        Row: {
          id: string; book_id: string; number: number; title: string | null;
          status: 'a_lire' | 'en_cours' | 'termine';
          page_start: number | null; page_end: number | null;
          completed_at: string | null; created_at: string; updated_at: string;
        };
        Insert: { book_id: string; number: number; title?: string | null };
        Update: {
          title?: string | null; status?: 'a_lire' | 'en_cours' | 'termine';
          page_start?: number | null; page_end?: number | null;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          id: string; unit_id: string; field_key: string; field_id: string | null;
          content: string; created_at: string; updated_at: string;
        };
        Insert: { unit_id: string; field_key: string; field_id?: string | null; content: string };
        Update: { content?: string; field_id?: string | null };
        Relationships: [];
      };
      explanations: {
        Row: {
          id: string; unit_id: string; question: string; excerpt: string | null;
          answer: string; page: number | null; model: string; created_at: string;
        };
        Insert: {
          unit_id: string; question: string; excerpt?: string | null;
          answer: string; page?: number | null; model: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: {
      book_progress: {
        Row: {
          book_id: string; units_total: number; units_done: number;
          units_in_progress: number; percent: number; minutes_left: number;
          last_completed_at: string | null;
        };
        Relationships: [];
      };
      unit_summaries: {
        Row: {
          book_id: string; unit_id: string; unit_number: number; unit_title: string | null;
          completed_at: string | null; field_key: string; field_label: string;
          field_position: number; content: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      bootstrap_library: { Args: { p_user_id?: string }; Returns: undefined };
      search_notes: {
        Args: { p_query: string; p_limit?: number };
        Returns: {
          note_id: string; unit_id: string; book_id: string; book_title: string;
          unit_label: string; unit_number: number; unit_title: string | null;
          field_key: string; content: string; headline: string; rank: number;
        }[];
      };
    };
    Enums: {
      book_status: 'a_lire' | 'en_cours' | 'termine' | 'abandonne';
      unit_status: 'a_lire' | 'en_cours' | 'termine';
      field_input: 'text' | 'textarea' | 'list';
    };
    CompositeTypes: Record<string, never>;
  };
}


export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_limits": {
                  Row: {
                    "kind": string,"label": string,"per_day": number,"per_five_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": string,"label": string,"per_day": number,"per_five_minutes": number
                  }
                  Update: {
                    "kind"?: string,"label"?: string,"per_day"?: number,"per_five_minutes"?: number
                  }
                  Relationships: [
                    
                  ]
                },"ai_runs": {
                  Row: {
                    "application_id": string | null,"cost_usd": number | null,"created_at": string,"duration_ms": number,"error_code": string | null,"feature": string,"id": string,"input_tokens": number | null,"model": string,"org_id": string,"outcome": Database["public"]['Enums']["ai_outcome"] | null,"outcome_at": string | null,"outcome_by": string | null,"output_tokens": number | null,"prompt_version": string,"provider": string,"requested_by": string,"status": Database["public"]['Enums']["run_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"cost_usd"?: number | null,"created_at"?: string,"duration_ms": number,"error_code"?: string | null,"feature": string,"id"?: string,"input_tokens"?: number | null,"model": string,"org_id": string,"outcome"?: Database["public"]['Enums']["ai_outcome"] | null,"outcome_at"?: string | null,"outcome_by"?: string | null,"output_tokens"?: number | null,"prompt_version": string,"provider": string,"requested_by": string,"status": Database["public"]['Enums']["run_status"]
                  }
                  Update: {
                    "application_id"?: string | null,"cost_usd"?: number | null,"created_at"?: string,"duration_ms"?: number,"error_code"?: string | null,"feature"?: string,"id"?: string,"input_tokens"?: number | null,"model"?: string,"org_id"?: string,"outcome"?: Database["public"]['Enums']["ai_outcome"] | null,"outcome_at"?: string | null,"outcome_by"?: string | null,"output_tokens"?: number | null,"prompt_version"?: string,"provider"?: string,"requested_by"?: string,"status"?: Database["public"]['Enums']["run_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "ai_runs_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "ai_runs_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_runs_org_id_outcome_by_fkey"
      columns: ["org_id","outcome_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "ai_runs_org_id_requested_by_fkey"
      columns: ["org_id","requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"ai_uses": {
                  Row: {
                    "id": number,"kind": string,"member_id": string,"org_id": string,"used_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"kind": string,"member_id": string,"org_id": string,"used_at"?: string
                  }
                  Update: {
                    "id"?: never,"kind"?: string,"member_id"?: string,"org_id"?: string,"used_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_uses_kind_fkey"
      columns: ["kind"]
isOneToOne: false
      referencedRelation: "ai_limits"
      referencedColumns: ["kind"]
    },{
      foreignKeyName: "ai_uses_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_uses_org_id_member_id_fkey"
      columns: ["org_id","member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"application_equipment": {
                  Row: {
                    "application_id": string,"created_at": string,"created_by": string,"id": string,"kind": Database["public"]['Enums']["equipment_kind"],"make": string,"model": string,"org_id": string,"quantity": number,"removal_reason": string | null,"removed_at": string | null,"removed_by": string | null,"serial_numbers": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"created_by": string,"id": string,"kind": Database["public"]['Enums']["equipment_kind"],"make": string,"model": string,"org_id": string,"quantity": number,"removal_reason"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"serial_numbers"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["equipment_kind"],"make"?: string,"model"?: string,"org_id"?: string,"quantity"?: number,"removal_reason"?: string | null,"removed_at"?: string | null,"removed_by"?: string | null,"serial_numbers"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_equipment_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_equipment_org_id_created_by_fkey"
      columns: ["org_id","created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_equipment_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "application_equipment_org_id_removed_by_fkey"
      columns: ["org_id","removed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"application_notes": {
                  Row: {
                    "application_id": string,"body": string,"created_at": string,"created_by": string,"id": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"body": string,"created_at"?: string,"created_by": string,"id": string,"org_id": string
                  }
                  Update: {
                    "application_id"?: string,"body"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_notes_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "application_notes_org_id_created_by_fkey"
      columns: ["org_id","created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "application_notes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"applications": {
                  Row: {
                    "capacity_kwp": number,"consumer_number": string,"created_at": string,"created_by": string | null,"current_stage_id": string,"customer_id": string,"documents_recheck_since": string | null,"financing": Database["public"]['Enums']["financing_type"],"id": string,"last_progress_at": string,"org_id": string,"owner_id": string,"portal_application_no": string | null,"reference_no": number,"scheme_version_id": string,"site_address": string,"site_city": string,"site_pincode": string,"status": Database["public"]['Enums']["application_status"],"status_evidence_id": string | null,"status_reason": string | null,"updated_at": string,"utility_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "capacity_kwp": number,"consumer_number": string,"created_at"?: string,"created_by"?: string | null,"current_stage_id": string,"customer_id": string,"documents_recheck_since"?: string | null,"financing"?: Database["public"]['Enums']["financing_type"],"id"?: string,"last_progress_at"?: string,"org_id": string,"owner_id": string,"portal_application_no"?: string | null,"reference_no"?: never,"scheme_version_id": string,"site_address": string,"site_city": string,"site_pincode": string,"status"?: Database["public"]['Enums']["application_status"],"status_evidence_id"?: string | null,"status_reason"?: string | null,"updated_at"?: string,"utility_code": string
                  }
                  Update: {
                    "capacity_kwp"?: number,"consumer_number"?: string,"created_at"?: string,"created_by"?: string | null,"current_stage_id"?: string,"customer_id"?: string,"documents_recheck_since"?: string | null,"financing"?: Database["public"]['Enums']["financing_type"],"id"?: string,"last_progress_at"?: string,"org_id"?: string,"owner_id"?: string,"portal_application_no"?: string | null,"reference_no"?: never,"scheme_version_id"?: string,"site_address"?: string,"site_city"?: string,"site_pincode"?: string,"status"?: Database["public"]['Enums']["application_status"],"status_evidence_id"?: string | null,"status_reason"?: string | null,"updated_at"?: string,"utility_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_created_by_fkey"
      columns: ["org_id","created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_owner_id_fkey"
      columns: ["org_id","owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_scheme_version_id_current_stage_id_fkey"
      columns: ["scheme_version_id","current_stage_id"]
isOneToOne: false
      referencedRelation: "scheme_stages"
      referencedColumns: ["scheme_version_id","id"]
    },{
      foreignKeyName: "applications_scheme_version_id_fkey"
      columns: ["scheme_version_id"]
isOneToOne: false
      referencedRelation: "scheme_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_status_evidence_fkey"
      columns: ["org_id","id","status_evidence_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "applications_status_evidence_fkey"
      columns: ["org_id","id","status_evidence_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "applications_status_evidence_fkey"
      columns: ["org_id","id","status_evidence_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    }
                  ]
                },"attention_acknowledgements": {
                  Row: {
                    "acknowledged_at": string,"acknowledged_by": string,"application_id": string,"condition_key": string,"id": string,"look_again_on": string,"note": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acknowledged_at"?: string,"acknowledged_by": string,"application_id": string,"condition_key": string,"id"?: string,"look_again_on": string,"note": string,"org_id": string
                  }
                  Update: {
                    "acknowledged_at"?: string,"acknowledged_by"?: string,"application_id"?: string,"condition_key"?: string,"id"?: string,"look_again_on"?: string,"note"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attention_acknowledgements_org_id_acknowledged_by_fkey"
      columns: ["org_id","acknowledged_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_acknowledgements_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"attention_log": {
                  Row: {
                    "appeared_at": string,"application_id": string,"cleared_at": string | null,"cleared_status": Database["public"]['Enums']["application_status"] | null,"condition_key": string,"detail": string,"id": number,"kind": string,"noticed_at": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appeared_at": string,"application_id": string,"cleared_at"?: string | null,"cleared_status"?: Database["public"]['Enums']["application_status"] | null,"condition_key": string,"detail": string,"id"?: never,"kind": string,"noticed_at"?: string,"org_id": string
                  }
                  Update: {
                    "appeared_at"?: string,"application_id"?: string,"cleared_at"?: string | null,"cleared_status"?: Database["public"]['Enums']["application_status"] | null,"condition_key"?: string,"detail"?: string,"id"?: never,"kind"?: string,"noticed_at"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"application_id": string | null,"at": string,"before": Json | null,"entity": string,"entity_id": string,"id": number,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"application_id"?: string | null,"at"?: string,"before"?: Json | null,"entity": string,"entity_id": string,"id"?: never,"org_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"application_id"?: string | null,"at"?: string,"before"?: Json | null,"entity"?: string,"entity_id"?: string,"id"?: never,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"benchmark_trials": {
                  Row: {
                    "ai_ms": number,"case_code": string,"cost_usd": number | null,"dataset_version": string,"familiarity": string,"finished_at": string,"human_ms": number,"id": string,"method": Database["public"]['Enums']["benchmark_method"],"model": string | null,"org_id": string,"participant": string,"prompt_version": string | null,"recorded_by": string,"sequence_no": number,"started_at": string,"submitted": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_ms"?: number,"case_code": string,"cost_usd"?: number | null,"dataset_version": string,"familiarity": string,"finished_at": string,"human_ms": number,"id"?: string,"method": Database["public"]['Enums']["benchmark_method"],"model"?: string | null,"org_id": string,"participant": string,"prompt_version"?: string | null,"recorded_by": string,"sequence_no": number,"started_at": string,"submitted": NonNullable<Json>
                  }
                  Update: {
                    "ai_ms"?: number,"case_code"?: string,"cost_usd"?: number | null,"dataset_version"?: string,"familiarity"?: string,"finished_at"?: string,"human_ms"?: number,"id"?: string,"method"?: Database["public"]['Enums']["benchmark_method"],"model"?: string | null,"org_id"?: string,"participant"?: string,"prompt_version"?: string | null,"recorded_by"?: string,"sequence_no"?: number,"started_at"?: string,"submitted"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "benchmark_trials_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "benchmark_trials_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"checklist_templates": {
                  Row: {
                    "id": string,"is_active": boolean,"items": NonNullable<Json>,"name": string,"org_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_active"?: boolean,"items": NonNullable<Json>,"name": string,"org_id": string,"updated_at"?: string
                  }
                  Update: {
                    "id"?: string,"is_active"?: boolean,"items"?: NonNullable<Json>,"name"?: string,"org_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checklist_templates_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_consents": {
                  Row: {
                    "customer_id": string,"decided_on": string,"decision": string,"id": string,"method": string,"note": string | null,"org_id": string,"purpose": string,"recorded_at": string,"recorded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "customer_id": string,"decided_on": string,"decision": string,"id": string,"method": string,"note"?: string | null,"org_id": string,"purpose": string,"recorded_at"?: string,"recorded_by": string
                  }
                  Update: {
                    "customer_id"?: string,"decided_on"?: string,"decision"?: string,"id"?: string,"method"?: string,"note"?: string | null,"org_id"?: string,"purpose"?: string,"recorded_at"?: string,"recorded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_consents_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_consents_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_consents_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_consents_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_contact_withdrawals": {
                  Row: {
                    "contact_id": string,"org_id": string,"reason": string,"withdrawn_at": string,"withdrawn_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id": string,"org_id": string,"reason": string,"withdrawn_at"?: string,"withdrawn_by": string
                  }
                  Update: {
                    "contact_id"?: string,"org_id"?: string,"reason"?: string,"withdrawn_at"?: string,"withdrawn_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_contact_withdrawals_org_id_contact_id_fkey"
      columns: ["org_id","contact_id"]
isOneToOne: false
      referencedRelation: "customer_contact_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_contact_withdrawals_org_id_contact_id_fkey"
      columns: ["org_id","contact_id"]
isOneToOne: false
      referencedRelation: "customer_contacts"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_contact_withdrawals_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_contact_withdrawals_org_id_withdrawn_by_fkey"
      columns: ["org_id","withdrawn_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_contacts": {
                  Row: {
                    "application_id": string | null,"channel": Database["public"]['Enums']["message_channel"],"contact_name": string | null,"contacted_at": string | null,"contacted_on": string,"customer_id": string,"id": string,"org_id": string,"recorded_at": string,"recorded_by": string,"summary": string,"topic": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"channel": Database["public"]['Enums']["message_channel"],"contact_name"?: string | null,"contacted_at"?: string | null,"contacted_on": string,"customer_id": string,"id"?: string,"org_id": string,"recorded_at"?: string,"recorded_by": string,"summary": string,"topic": string
                  }
                  Update: {
                    "application_id"?: string | null,"channel"?: Database["public"]['Enums']["message_channel"],"contact_name"?: string | null,"contacted_at"?: string | null,"contacted_on"?: string,"customer_id"?: string,"id"?: string,"org_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"summary"?: string,"topic"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_contacts_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_contacts_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_contacts_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_contacts_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_contacts_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_contacts_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_follow_ups": {
                  Row: {
                    "contact_id": string | null,"created_at": string,"message_id": string | null,"org_id": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id"?: string | null,"created_at"?: string,"message_id"?: string | null,"org_id": string,"task_id": string
                  }
                  Update: {
                    "contact_id"?: string | null,"created_at"?: string,"message_id"?: string | null,"org_id"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_follow_ups_org_id_contact_id_fkey"
      columns: ["org_id","contact_id"]
isOneToOne: false
      referencedRelation: "customer_contact_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_contact_id_fkey"
      columns: ["org_id","contact_id"]
isOneToOne: false
      referencedRelation: "customer_contacts"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_message_id_fkey"
      columns: ["org_id","message_id"]
isOneToOne: false
      referencedRelation: "customer_message_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_message_id_fkey"
      columns: ["org_id","message_id"]
isOneToOne: false
      referencedRelation: "customer_messages"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_message_id_fkey"
      columns: ["org_id","message_id"]
isOneToOne: false
      referencedRelation: "metric_messages"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_task_id_fkey"
      columns: ["org_id","task_id"]
isOneToOne: false
      referencedRelation: "metric_tasks"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_task_id_fkey"
      columns: ["org_id","task_id"]
isOneToOne: false
      referencedRelation: "task_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_follow_ups_org_id_task_id_fkey"
      columns: ["org_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_message_events": {
                  Row: {
                    "channel": Database["public"]['Enums']["message_channel"] | null,"id": number,"kind": Database["public"]['Enums']["message_event_kind"],"message_id": string,"note": string | null,"org_id": string,"recorded_at": string,"recorded_by": string,"sent_on": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "channel"?: Database["public"]['Enums']["message_channel"] | null,"id"?: never,"kind": Database["public"]['Enums']["message_event_kind"],"message_id": string,"note"?: string | null,"org_id": string,"recorded_at"?: string,"recorded_by": string,"sent_on"?: string | null
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["message_channel"] | null,"id"?: never,"kind"?: Database["public"]['Enums']["message_event_kind"],"message_id"?: string,"note"?: string | null,"org_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"sent_on"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_message_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_message_events_org_id_message_id_fkey"
      columns: ["org_id","message_id"]
isOneToOne: false
      referencedRelation: "customer_message_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_message_events_org_id_message_id_fkey"
      columns: ["org_id","message_id"]
isOneToOne: false
      referencedRelation: "customer_messages"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_message_events_org_id_message_id_fkey"
      columns: ["org_id","message_id"]
isOneToOne: false
      referencedRelation: "metric_messages"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_message_events_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_messages": {
                  Row: {
                    "application_id": string | null,"body": string,"category": Database["public"]['Enums']["message_category"],"customer_id": string,"id": string,"language": Database["public"]['Enums']["message_language"],"org_id": string,"reviewed_at": string,"reviewed_by": string,"template_version": string,"wording": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id"?: string | null,"body": string,"category": Database["public"]['Enums']["message_category"],"customer_id": string,"id"?: string,"language": Database["public"]['Enums']["message_language"],"org_id": string,"reviewed_at"?: string,"reviewed_by": string,"template_version": string,"wording"?: string
                  }
                  Update: {
                    "application_id"?: string | null,"body"?: string,"category"?: Database["public"]['Enums']["message_category"],"customer_id"?: string,"id"?: string,"language"?: Database["public"]['Enums']["message_language"],"org_id"?: string,"reviewed_at"?: string,"reviewed_by"?: string,"template_version"?: string,"wording"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_messages_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_messages_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_messages_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_messages_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_messages_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_messages_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_notes": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string,"customer_id": string,"id": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"created_by": string,"customer_id": string,"id": string,"org_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string,"customer_id"?: string,"id"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_notes_org_id_created_by_fkey"
      columns: ["org_id","created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_notes_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_notes_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_notes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "created_at": string,"created_by": string | null,"email": string | null,"full_name": string,"id": string,"org_id": string,"phone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name": string,"id"?: string,"org_id": string,"phone": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"org_id"?: string,"phone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_org_id_created_by_fkey"
      columns: ["org_id","created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customers_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"document_types": {
                  Row: {
                    "ai_extraction": boolean,"code": string,"field_can_upload": boolean,"from_customer": boolean,"label": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_extraction"?: boolean,"code": string,"field_can_upload"?: boolean,"from_customer"?: boolean,"label": string
                  }
                  Update: {
                    "ai_extraction"?: boolean,"code"?: string,"field_can_upload"?: boolean,"from_customer"?: boolean,"label"?: string
                  }
                  Relationships: [
                    
                  ]
                },"documents": {
                  Row: {
                    "application_id": string,"document_type": string,"file_deleted_at": string | null,"file_removal_at": string | null,"file_removal_by": string | null,"file_removal_reason": string | null,"id": string,"mime_type": string,"org_id": string,"original_name": string,"rejection_reason": string | null,"reopen_reason": string | null,"replace_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"sha256": string,"size_bytes": number,"status": Database["public"]['Enums']["document_status"],"storage_path": string,"supersedes_id": string | null,"task_id": string | null,"uploaded_at": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"document_type": string,"file_deleted_at"?: string | null,"file_removal_at"?: string | null,"file_removal_by"?: string | null,"file_removal_reason"?: string | null,"id"?: string,"mime_type": string,"org_id": string,"original_name": string,"rejection_reason"?: string | null,"reopen_reason"?: string | null,"replace_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"sha256": string,"size_bytes": number,"status"?: Database["public"]['Enums']["document_status"],"storage_path": string,"supersedes_id"?: string | null,"task_id"?: string | null,"uploaded_at"?: string,"uploaded_by": string
                  }
                  Update: {
                    "application_id"?: string,"document_type"?: string,"file_deleted_at"?: string | null,"file_removal_at"?: string | null,"file_removal_by"?: string | null,"file_removal_reason"?: string | null,"id"?: string,"mime_type"?: string,"org_id"?: string,"original_name"?: string,"rejection_reason"?: string | null,"reopen_reason"?: string | null,"replace_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"sha256"?: string,"size_bytes"?: number,"status"?: Database["public"]['Enums']["document_status"],"storage_path"?: string,"supersedes_id"?: string | null,"task_id"?: string | null,"uploaded_at"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "documents_file_removal_by_fkey"
      columns: ["org_id","file_removal_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_uploaded_by_fkey"
      columns: ["org_id","uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_supersedes_fkey"
      columns: ["org_id","application_id","supersedes_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "documents_supersedes_fkey"
      columns: ["org_id","application_id","supersedes_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "documents_supersedes_fkey"
      columns: ["org_id","application_id","supersedes_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "documents_task_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "metric_tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "documents_task_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "task_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "documents_task_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["org_id","application_id","id"]
    }
                  ]
                },"escalations": {
                  Row: {
                    "application_id": string,"escalated_at": string,"escalated_by": string,"escalated_to": string,"id": string,"org_id": string,"reason": string,"task_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"escalated_at"?: string,"escalated_by": string,"escalated_to": string,"id"?: string,"org_id": string,"reason": string,"task_id": string
                  }
                  Update: {
                    "application_id"?: string,"escalated_at"?: string,"escalated_by"?: string,"escalated_to"?: string,"id"?: string,"org_id"?: string,"reason"?: string,"task_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "escalations_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "metric_tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "escalations_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "task_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "escalations_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "escalations_org_id_escalated_by_fkey"
      columns: ["org_id","escalated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "escalations_org_id_escalated_to_fkey"
      columns: ["org_id","escalated_to"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "escalations_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"extracted_fields": {
                  Row: {
                    "ai_value": string | null,"confidence": Database["public"]['Enums']["confidence_level"],"document_id": string,"evidence": string | null,"field_key": string,"final_value": string | null,"id": string,"org_id": string,"page": number | null,"review": Database["public"]['Enums']["field_review"],"reviewed_at": string | null,"reviewed_by": string | null,"run_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_value"?: string | null,"confidence": Database["public"]['Enums']["confidence_level"],"document_id": string,"evidence"?: string | null,"field_key": string,"final_value"?: string | null,"id"?: string,"org_id": string,"page"?: number | null,"review"?: Database["public"]['Enums']["field_review"],"reviewed_at"?: string | null,"reviewed_by"?: string | null,"run_id": string
                  }
                  Update: {
                    "ai_value"?: string | null,"confidence"?: Database["public"]['Enums']["confidence_level"],"document_id"?: string,"evidence"?: string | null,"field_key"?: string,"final_value"?: string | null,"id"?: string,"org_id"?: string,"page"?: number | null,"review"?: Database["public"]['Enums']["field_review"],"reviewed_at"?: string | null,"reviewed_by"?: string | null,"run_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "extracted_fields_org_id_document_id_fkey"
      columns: ["org_id","document_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extracted_fields_org_id_document_id_fkey"
      columns: ["org_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extracted_fields_org_id_document_id_fkey"
      columns: ["org_id","document_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extracted_fields_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extracted_fields_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extracted_fields_run_fkey"
      columns: ["org_id","document_id","run_id"]
isOneToOne: false
      referencedRelation: "extraction_runs"
      referencedColumns: ["org_id","document_id","id"]
    }
                  ]
                },"extraction_runs": {
                  Row: {
                    "contract_version": string,"cost_usd": number | null,"detected_type": string | null,"document_id": string,"duration_ms": number | null,"error_code": string | null,"finished_at": string | null,"id": string,"input_tokens": number | null,"model": string,"org_id": string,"output_tokens": number | null,"prompt_version": string,"provider": string,"raw_output": Json | null,"requested_by": string | null,"started_at": string,"status": Database["public"]['Enums']["run_status"],"type_confidence": Database["public"]['Enums']["confidence_level"] | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contract_version": string,"cost_usd"?: number | null,"detected_type"?: string | null,"document_id": string,"duration_ms"?: number | null,"error_code"?: string | null,"finished_at"?: string | null,"id"?: string,"input_tokens"?: number | null,"model": string,"org_id": string,"output_tokens"?: number | null,"prompt_version": string,"provider": string,"raw_output"?: Json | null,"requested_by"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["run_status"],"type_confidence"?: Database["public"]['Enums']["confidence_level"] | null
                  }
                  Update: {
                    "contract_version"?: string,"cost_usd"?: number | null,"detected_type"?: string | null,"document_id"?: string,"duration_ms"?: number | null,"error_code"?: string | null,"finished_at"?: string | null,"id"?: string,"input_tokens"?: number | null,"model"?: string,"org_id"?: string,"output_tokens"?: number | null,"prompt_version"?: string,"provider"?: string,"raw_output"?: Json | null,"requested_by"?: string | null,"started_at"?: string,"status"?: Database["public"]['Enums']["run_status"],"type_confidence"?: Database["public"]['Enums']["confidence_level"] | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "extraction_runs_detected_type_fkey"
      columns: ["detected_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "extraction_runs_org_id_document_id_fkey"
      columns: ["org_id","document_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extraction_runs_org_id_document_id_fkey"
      columns: ["org_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extraction_runs_org_id_document_id_fkey"
      columns: ["org_id","document_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "extraction_runs_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "extraction_runs_org_id_requested_by_fkey"
      columns: ["org_id","requested_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"findings": {
                  Row: {
                    "application_id": string,"code": string,"created_at": string,"details": NonNullable<Json>,"document_id": string,"id": string,"message": string,"org_id": string,"related_document_id": string | null,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"run_id": string | null,"severity": Database["public"]['Enums']["finding_severity"],"source": Database["public"]['Enums']["finding_source"],"status": Database["public"]['Enums']["finding_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"code": string,"created_at"?: string,"details"?: NonNullable<Json>,"document_id": string,"id"?: string,"message": string,"org_id": string,"related_document_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"run_id"?: string | null,"severity": Database["public"]['Enums']["finding_severity"],"source": Database["public"]['Enums']["finding_source"],"status"?: Database["public"]['Enums']["finding_status"]
                  }
                  Update: {
                    "application_id"?: string,"code"?: string,"created_at"?: string,"details"?: NonNullable<Json>,"document_id"?: string,"id"?: string,"message"?: string,"org_id"?: string,"related_document_id"?: string | null,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"run_id"?: string | null,"severity"?: Database["public"]['Enums']["finding_severity"],"source"?: Database["public"]['Enums']["finding_source"],"status"?: Database["public"]['Enums']["finding_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "findings_document_fkey"
      columns: ["org_id","application_id","document_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "findings_document_fkey"
      columns: ["org_id","application_id","document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "findings_document_fkey"
      columns: ["org_id","application_id","document_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "findings_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "findings_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "findings_org_id_resolved_by_fkey"
      columns: ["org_id","resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "findings_org_id_run_id_fkey"
      columns: ["org_id","run_id"]
isOneToOne: false
      referencedRelation: "extraction_runs"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "findings_related_document_fkey"
      columns: ["org_id","application_id","related_document_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "findings_related_document_fkey"
      columns: ["org_id","application_id","related_document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "findings_related_document_fkey"
      columns: ["org_id","application_id","related_document_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","application_id","id"]
    }
                  ]
                },"loan_events": {
                  Row: {
                    "application_id": string,"id": string,"kind": string,"note": string | null,"occurred_on": string | null,"org_id": string,"recorded_at": string,"recorded_by": string,"source": Database["public"]['Enums']["stage_source"]
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"id"?: string,"kind": string,"note"?: string | null,"occurred_on"?: string | null,"org_id": string,"recorded_at"?: string,"recorded_by": string,"source": Database["public"]['Enums']["stage_source"]
                  }
                  Update: {
                    "application_id"?: string,"id"?: string,"kind"?: string,"note"?: string | null,"occurred_on"?: string | null,"org_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"source"?: Database["public"]['Enums']["stage_source"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "loan_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "loan_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "loan_events_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "application_id": string,"created_at": string,"event_key": string,"id": number,"kind": string,"org_id": string,"read_at": string | null,"recipient_id": string,"task_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"created_at"?: string,"event_key": string,"id"?: never,"kind": string,"org_id": string,"read_at"?: string | null,"recipient_id": string,"task_id": string,"title": string
                  }
                  Update: {
                    "application_id"?: string,"created_at"?: string,"event_key"?: string,"id"?: never,"kind"?: string,"org_id"?: string,"read_at"?: string | null,"recipient_id"?: string,"task_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "metric_tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "notifications_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "task_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "notifications_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "notifications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_org_id_recipient_id_fkey"
      columns: ["org_id","recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"organisations": {
                  Row: {
                    "address": string | null,"contact_phone": string | null,"created_at": string,"document_grace_days": number,"email": string | null,"external_wait_threshold_days": number,"id": string,"inactivity_threshold_days": number,"is_demo": boolean,"name": string,"official_warning_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"document_grace_days"?: number,"email"?: string | null,"external_wait_threshold_days"?: number,"id"?: string,"inactivity_threshold_days"?: number,"is_demo"?: boolean,"name": string,"official_warning_days"?: number
                  }
                  Update: {
                    "address"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"document_grace_days"?: number,"email"?: string | null,"external_wait_threshold_days"?: number,"id"?: string,"inactivity_threshold_days"?: number,"is_demo"?: boolean,"name"?: string,"official_warning_days"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"email": string,"full_name": string,"id": string,"is_active": boolean,"org_id": string,"role": Database["public"]['Enums']["staff_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"full_name": string,"id": string,"is_active"?: boolean,"org_id": string,"role": Database["public"]['Enums']["staff_role"]
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"is_active"?: boolean,"org_id"?: string,"role"?: Database["public"]['Enums']["staff_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"scheme_document_requirements": {
                  Row: {
                    "basis": Database["public"]['Enums']["requirement_basis"],"document_type": string,"id": string,"note": string | null,"required_for_stage": string,"rule_refs": (string)[],"scheme_version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "basis": Database["public"]['Enums']["requirement_basis"],"document_type": string,"id"?: string,"note"?: string | null,"required_for_stage": string,"rule_refs"?: (string)[],"scheme_version_id": string
                  }
                  Update: {
                    "basis"?: Database["public"]['Enums']["requirement_basis"],"document_type"?: string,"id"?: string,"note"?: string | null,"required_for_stage"?: string,"rule_refs"?: (string)[],"scheme_version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scheme_document_requirements_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "scheme_document_requirements_scheme_version_id_fkey"
      columns: ["scheme_version_id"]
isOneToOne: false
      referencedRelation: "scheme_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scheme_document_requirements_scheme_version_id_required_fo_fkey"
      columns: ["scheme_version_id","required_for_stage"]
isOneToOne: false
      referencedRelation: "scheme_stages"
      referencedColumns: ["scheme_version_id","code"]
    }
                  ]
                },"scheme_intake_status": {
                  Row: {
                    "effective_on": string,"id": string,"is_primary_source": boolean,"note": string | null,"org_id": string,"recorded_at": string,"recorded_by": string | null,"scheme_code": string,"source_title": string,"source_url": string | null,"status": Database["public"]['Enums']["intake_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "effective_on": string,"id"?: string,"is_primary_source": boolean,"note"?: string | null,"org_id": string,"recorded_at"?: string,"recorded_by"?: string | null,"scheme_code": string,"source_title": string,"source_url"?: string | null,"status": Database["public"]['Enums']["intake_status"]
                  }
                  Update: {
                    "effective_on"?: string,"id"?: string,"is_primary_source"?: boolean,"note"?: string | null,"org_id"?: string,"recorded_at"?: string,"recorded_by"?: string | null,"scheme_code"?: string,"source_title"?: string,"source_url"?: string | null,"status"?: Database["public"]['Enums']["intake_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "scheme_intake_status_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scheme_intake_status_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "scheme_intake_status_scheme_code_fkey"
      columns: ["scheme_code"]
isOneToOne: false
      referencedRelation: "schemes"
      referencedColumns: ["code"]
    }
                  ]
                },"scheme_loan_limits": {
                  Row: {
                    "code": string,"internal_days": number,"label": string,"official_days": number | null,"rule_refs": (string)[],"scheme_version_id": string,"source_note": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"internal_days": number,"label": string,"official_days"?: number | null,"rule_refs"?: (string)[],"scheme_version_id": string,"source_note": string
                  }
                  Update: {
                    "code"?: string,"internal_days"?: number,"label"?: string,"official_days"?: number | null,"rule_refs"?: (string)[],"scheme_version_id"?: string,"source_note"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scheme_loan_limits_scheme_version_id_fkey"
      columns: ["scheme_version_id"]
isOneToOne: false
      referencedRelation: "scheme_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"scheme_stages": {
                  Row: {
                    "actor": Database["public"]['Enums']["stage_actor"],"code": string,"deadline_note": string | null,"due_from_stage": string | null,"id": string,"internal_due_days": number | null,"is_official": boolean,"is_skippable": boolean,"label": string,"official_due_days": number | null,"official_due_non_loan_only": boolean,"position": number,"rule_refs": (string)[],"scheme_version_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor": Database["public"]['Enums']["stage_actor"],"code": string,"deadline_note"?: string | null,"due_from_stage"?: string | null,"id"?: string,"internal_due_days"?: number | null,"is_official": boolean,"is_skippable"?: boolean,"label": string,"official_due_days"?: number | null,"official_due_non_loan_only"?: boolean,"position": number,"rule_refs"?: (string)[],"scheme_version_id": string
                  }
                  Update: {
                    "actor"?: Database["public"]['Enums']["stage_actor"],"code"?: string,"deadline_note"?: string | null,"due_from_stage"?: string | null,"id"?: string,"internal_due_days"?: number | null,"is_official"?: boolean,"is_skippable"?: boolean,"label"?: string,"official_due_days"?: number | null,"official_due_non_loan_only"?: boolean,"position"?: number,"rule_refs"?: (string)[],"scheme_version_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scheme_stages_scheme_version_id_due_from_stage_fkey"
      columns: ["scheme_version_id","due_from_stage"]
isOneToOne: false
      referencedRelation: "scheme_stages"
      referencedColumns: ["scheme_version_id","code"]
    },{
      foreignKeyName: "scheme_stages_scheme_version_id_fkey"
      columns: ["scheme_version_id"]
isOneToOne: false
      referencedRelation: "scheme_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"scheme_versions": {
                  Row: {
                    "effective_from": string,"id": string,"is_published": boolean,"scheme_code": string,"source_note": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "effective_from": string,"id"?: string,"is_published"?: boolean,"scheme_code": string,"source_note": string,"version": number
                  }
                  Update: {
                    "effective_from"?: string,"id"?: string,"is_published"?: boolean,"scheme_code"?: string,"source_note"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "scheme_versions_scheme_code_fkey"
      columns: ["scheme_code"]
isOneToOne: false
      referencedRelation: "schemes"
      referencedColumns: ["code"]
    }
                  ]
                },"schemes": {
                  Row: {
                    "code": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"name": string
                  }
                  Update: {
                    "code"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"stage_events": {
                  Row: {
                    "application_id": string,"evidence_document_id": string | null,"from_stage_id": string | null,"id": string,"kind": Database["public"]['Enums']["stage_event_kind"],"note": string | null,"occurred_on": string,"org_id": string,"recorded_at": string,"recorded_by": string,"source": Database["public"]['Enums']["stage_source"],"to_stage_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"evidence_document_id"?: string | null,"from_stage_id"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["stage_event_kind"],"note"?: string | null,"occurred_on": string,"org_id": string,"recorded_at"?: string,"recorded_by": string,"source": Database["public"]['Enums']["stage_source"],"to_stage_id": string
                  }
                  Update: {
                    "application_id"?: string,"evidence_document_id"?: string | null,"from_stage_id"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["stage_event_kind"],"note"?: string | null,"occurred_on"?: string,"org_id"?: string,"recorded_at"?: string,"recorded_by"?: string,"source"?: Database["public"]['Enums']["stage_source"],"to_stage_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_events_evidence_fkey"
      columns: ["org_id","application_id","evidence_document_id"]
isOneToOne: false
      referencedRelation: "document_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "stage_events_evidence_fkey"
      columns: ["org_id","application_id","evidence_document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "stage_events_evidence_fkey"
      columns: ["org_id","application_id","evidence_document_id"]
isOneToOne: false
      referencedRelation: "metric_documents"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "stage_events_from_stage_id_fkey"
      columns: ["from_stage_id"]
isOneToOne: false
      referencedRelation: "scheme_stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "stage_events_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_to_stage_id_fkey"
      columns: ["to_stage_id"]
isOneToOne: false
      referencedRelation: "scheme_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"stage_targets": {
                  Row: {
                    "days": number | null,"id": string,"org_id": string,"stage_code": string
                  }
                  ComputedFields: never
                  Insert: {
                    "days"?: number | null,"id"?: string,"org_id": string,"stage_code": string
                  }
                  Update: {
                    "days"?: number | null,"id"?: string,"org_id"?: string,"stage_code"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stage_targets_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"task_checklist_items": {
                  Row: {
                    "application_id": string,"id": string,"is_required": boolean,"label": string,"note": string | null,"org_id": string,"position": number,"section": string,"state": string,"task_id": string,"updated_at": string | null,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"id"?: string,"is_required": boolean,"label": string,"note"?: string | null,"org_id": string,"position": number,"section": string,"state"?: string,"task_id": string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Update: {
                    "application_id"?: string,"id"?: string,"is_required"?: boolean,"label"?: string,"note"?: string | null,"org_id"?: string,"position"?: number,"section"?: string,"state"?: string,"task_id"?: string,"updated_at"?: string | null,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_checklist_items_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "metric_tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "task_checklist_items_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "task_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "task_checklist_items_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "task_checklist_items_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "task_checklist_items_org_id_updated_by_fkey"
      columns: ["org_id","updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"task_events": {
                  Row: {
                    "actor_id": string | null,"application_id": string,"at": string,"from_value": string | null,"id": number,"kind": string,"org_id": string,"reason": string | null,"task_id": string,"to_value": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"application_id": string,"at"?: string,"from_value"?: string | null,"id"?: never,"kind": string,"org_id": string,"reason"?: string | null,"task_id": string,"to_value"?: string | null
                  }
                  Update: {
                    "actor_id"?: string | null,"application_id"?: string,"at"?: string,"from_value"?: string | null,"id"?: never,"kind"?: string,"org_id"?: string,"reason"?: string | null,"task_id"?: string,"to_value"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_events_org_id_actor_id_fkey"
      columns: ["org_id","actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "task_events_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "metric_tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "task_events_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "task_list"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "task_events_org_id_application_id_task_id_fkey"
      columns: ["org_id","application_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["org_id","application_id","id"]
    },{
      foreignKeyName: "task_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "application_id": string,"assignee_id": string | null,"blocker": string | null,"category": string,"completed_at": string | null,"completed_by": string | null,"completion_note": string | null,"created_at": string,"created_by": string | null,"due_on": string | null,"evidence_required": boolean,"id": string,"instructions": string | null,"is_field_task": boolean,"org_id": string,"outcome": string | null,"priority": string,"progress_note": string | null,"review": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"rule": string | null,"rule_key": string | null,"status": Database["public"]['Enums']["task_status"],"title": string,"updated_at": string,"version": number,"visit_from": string | null,"visit_on": string | null,"visit_to": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "application_id": string,"assignee_id"?: string | null,"blocker"?: string | null,"category"?: string,"completed_at"?: string | null,"completed_by"?: string | null,"completion_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"due_on"?: string | null,"evidence_required"?: boolean,"id"?: string,"instructions"?: string | null,"is_field_task"?: boolean,"org_id": string,"outcome"?: string | null,"priority"?: string,"progress_note"?: string | null,"review"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"rule"?: string | null,"rule_key"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"title": string,"updated_at"?: string,"version"?: number,"visit_from"?: string | null,"visit_on"?: string | null,"visit_to"?: string | null
                  }
                  Update: {
                    "application_id"?: string,"assignee_id"?: string | null,"blocker"?: string | null,"category"?: string,"completed_at"?: string | null,"completed_by"?: string | null,"completion_note"?: string | null,"created_at"?: string,"created_by"?: string | null,"due_on"?: string | null,"evidence_required"?: boolean,"id"?: string,"instructions"?: string | null,"is_field_task"?: boolean,"org_id"?: string,"outcome"?: string | null,"priority"?: string,"progress_note"?: string | null,"review"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"rule"?: string | null,"rule_key"?: string | null,"status"?: Database["public"]['Enums']["task_status"],"title"?: string,"updated_at"?: string,"version"?: number,"visit_from"?: string | null,"visit_on"?: string | null,"visit_to"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_assignee_id_fkey"
      columns: ["org_id","assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_completed_by_fkey"
      columns: ["org_id","completed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_created_by_fkey"
      columns: ["org_id","created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"utilities": {
                  Row: {
                    "code": string,"name": string,"rule_refs": (string)[],"service_area": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"name": string,"rule_refs"?: (string)[],"service_area": string
                  }
                  Update: {
                    "code"?: string,"name"?: string,"rule_refs"?: (string)[],"service_area"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "ai_history": {
                  Row: {
                    "application_id": string | null,"cost_usd": number | null,"created_at": string | null,"document_id": string | null,"duration_ms": number | null,"error_code": string | null,"feature": string | null,"id": string | null,"input_tokens": number | null,"model": string | null,"org_id": string | null,"outcome": Database["public"]['Enums']["ai_outcome"] | null,"output_tokens": number | null,"prompt_version": string | null,"provider": string | null,"reference_no": number | null,"requested_by": string | null,"requester_name": string | null,"status": Database["public"]['Enums']["run_status"] | null,"values_changed": number | null,"values_reviewed": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"ai_use_today": {
                  Row: {
                    "kind": string,"label": string,"org_id": string,"per_day": number,"used": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "ai_uses_kind_fkey"
      columns: ["kind"]
isOneToOne: false
      referencedRelation: "ai_limits"
      referencedColumns: ["kind"]
    },{
      foreignKeyName: "ai_uses_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"application_activity": {
                  Row: {
                    "actor_id": string | null,"application_id": string | null,"at": string | null,"detail": string | null,"kind": string | null,"org_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"application_attention": {
                  Row: {
                    "appeared_at": string | null,"application_id": string | null,"condition_key": string | null,"detail": string | null,"document_type": string | null,"due_on": string | null,"kind": string | null,"note": string | null,"org_id": string | null,"rank": number | null,"record_id": string | null,"record_kind": string | null,"responsible_id": string | null,"since": string | null,"state": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"application_list": {
                  Row: {
                    "attention_state": string | null,"capacity_kwp": number,"consumer_number": string,"created_at": string,"customer_id": string,"customer_name": string,"customer_phone": string,"id": string,"last_progress_at": string,"needs_attention": boolean | null,"org_id": string,"owner_id": string,"owner_name": string,"reference_no": number,"search_text": string | null,"site_city": string,"stage_code": string,"stage_label": string,"stage_position": number,"status": Database["public"]['Enums']["application_status"],"utility_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_owner_id_fkey"
      columns: ["org_id","owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    }
                  ]
                },"application_loans": {
                  Row: {
                    "application_id": string,"applied_on": string | null,"approved_on": string | null,"first_payment_on": string | null,"org_id": string,"rejected_on": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"application_status_history": {
                  Row: {
                    "actor_id": string | null,"application_id": string | null,"at": string,"evidence_document_id": string | null,"from_status": string | null,"id": number,"org_id": string,"reason": string | null,"to_status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "actor_id"?: string | null,"application_id"?: string | null,"at"?: string | null,"evidence_document_id"?: never,"from_status"?: never,"id"?: number | null,"org_id"?: string | null,"reason"?: never,"to_status"?: never
                         }
                        Update: {
                           "actor_id"?: string | null,"application_id"?: string | null,"at"?: string | null,"evidence_document_id"?: never,"from_status"?: never,"id"?: number | null,"org_id"?: string | null,"reason"?: never,"to_status"?: never
                         }
                        Relationships: [
                    {
      foreignKeyName: "audit_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"application_worklist": {
                  Row: {
                    "blocked_tasks": number,"customer_name": string,"documents_complete": boolean | null,"documents_needed": number,"documents_ready": number,"id": string,"last_activity_at": string | null,"needs_attention": boolean | null,"org_id": string,"overdue_tasks": number,"owner_id": string,"owner_name": string,"portal_application_no": string | null,"priority": number | null,"reference_no": number,"search_text": string | null,"site_city": string,"stage_code": string,"stage_label": string,"status": Database["public"]['Enums']["application_status"],"top_reason": Json | null,"unfinished_tasks": number,"utility_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_owner_id_fkey"
      columns: ["org_id","owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    }
                  ]
                },"attention_history": {
                  Row: {
                    "appeared_at": string,"application_id": string,"cleared_at": string | null,"cleared_status": Database["public"]['Enums']["application_status"] | null,"customer_name": string,"detail": string,"id": number,"kind": string,"noticed_at": string,"org_id": string,"reference_no": number
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "attention_log_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "attention_log_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"attention_queue": {
                  Row: {
                    "all_acknowledged": boolean | null,"application_id": string,"customer_name": string,"days_without_progress": number | null,"earliest_due_on": string | null,"evaluated_at": string | null,"kinds": (string)[] | null,"last_progress_at": string,"org_id": string,"owner_id": string,"owner_name": string,"priority": number | null,"reasons": Json | null,"reference_no": number,"responsible_ids": (string)[] | null,"site_city": string,"stage_code": string,"stage_label": string,"state": string | null,"status": Database["public"]['Enums']["application_status"]
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_owner_id_fkey"
      columns: ["org_id","owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_contact_list": {
                  Row: {
                    "application_id": string | null,"channel": Database["public"]['Enums']["message_channel"],"contact_name": string | null,"contacted_at": string | null,"contacted_on": string,"customer_id": string,"customer_name": string,"id": string,"org_id": string,"recorded_at": string,"recorded_by": string,"recorded_by_name": string,"reference_no": number | null,"search_text": string | null,"summary": string,"topic": string,"withdrawn_at": string | null,"withdrawn_by_name": string | null,"withdrawn_reason": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "customer_contacts_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_contacts_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_contacts_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_contacts_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_contacts_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_contacts_org_id_recorded_by_fkey"
      columns: ["org_id","recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"customer_list": {
                  Row: {
                    "application_count": number | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"live_count": number | null,"org_id": string,"phone": string,"search_text": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "application_count"?: never,"created_at"?: string | null,"email"?: string | null,"full_name"?: string | null,"id"?: string | null,"live_count"?: never,"org_id"?: string | null,"phone"?: string | null,"search_text"?: never
                         }
                        Update: {
                           "application_count"?: never,"created_at"?: string | null,"email"?: string | null,"full_name"?: string | null,"id"?: string | null,"live_count"?: never,"org_id"?: string | null,"phone"?: string | null,"search_text"?: never
                         }
                        Relationships: [
                    {
      foreignKeyName: "customers_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"customer_message_list": {
                  Row: {
                    "application_id": string | null,"body": string,"case_changed_since": boolean | null,"category": Database["public"]['Enums']["message_category"],"channel": Database["public"]['Enums']["message_channel"] | null,"customer_id": string,"customer_name": string,"id": string,"language": Database["public"]['Enums']["message_language"],"org_id": string,"reference_no": number | null,"reviewed_at": string,"reviewed_by": string,"search_text": string | null,"sent_on": string | null,"status": string | null,"template_version": string,"wording": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "customer_messages_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_messages_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_messages_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_messages_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_messages_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_messages_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"document_list": {
                  Row: {
                    "application_id": string,"attention": number | null,"customer_id": string,"customer_name": string,"document_label": string,"document_type": string,"file_removed": boolean | null,"id": string,"org_id": string,"original_name": string,"other_problems": number,"owner_id": string,"owner_name": string,"processing": string | null,"reference_no": number,"review": Database["public"]['Enums']["document_status"],"reviewed_at": string | null,"reviewed_by": string | null,"reviewer_name": string | null,"search_text": string | null,"serious": number,"typed_by_hand": boolean,"unreviewed_values": number | null,"uploaded_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "documents_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"loan_steps": {
                  Row: {
                    "application_id": string,"code": string,"done_on": string | null,"internal_days": number,"is_done": boolean | null,"label": string,"official_days": number | null,"org_id": string,"rule_refs": (string)[],"source_note": string,"starts_on": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"metric_applications": {
                  Row: {
                    "awaiting_documents": boolean,"awaiting_official_update": boolean | null,"completed_at": string | null,"created_at": string,"days_at_stage": number | null,"id": string,"is_active": boolean | null,"is_blocked": boolean,"needs_attention": boolean | null,"next_actor": Database["public"]['Enums']["stage_actor"] | null,"next_stage_label": string | null,"no_recent_progress": boolean,"org_id": string,"owner_id": string,"stage_code": string,"stage_label": string,"stage_position": number,"status": Database["public"]['Enums']["application_status"],"utility_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_owner_id_fkey"
      columns: ["org_id","owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    }
                  ]
                },"metric_document_decisions": {
                  Row: {
                    "application_id": string | null,"decided_at": string | null,"decision": string | null,"document_id": string | null,"org_id": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"metric_documents": {
                  Row: {
                    "application_id": string,"application_status": Database["public"]['Enums']["application_status"],"document_type": string,"has_problem": boolean | null,"id": string,"is_current": boolean | null,"is_mismatched": boolean | null,"needs_replacement": boolean | null,"org_id": string,"owner_id": string,"status": Database["public"]['Enums']["document_status"],"uploaded_at": string,"utility_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "documents_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "documents_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "documents_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"metric_messages": {
                  Row: {
                    "application_id": string | null,"category": Database["public"]['Enums']["message_category"],"customer_id": string,"customer_name": string,"id": string,"org_id": string,"reference_no": number | null,"reviewed_at": string,"reviewed_by": string,"sent_on": string | null,"utility_code": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "customer_messages_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_messages_org_id_application_id_customer_id_fkey"
      columns: ["org_id","application_id","customer_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id","customer_id"]
    },{
      foreignKeyName: "customer_messages_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_messages_org_id_customer_id_fkey"
      columns: ["org_id","customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "customer_messages_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "customer_messages_org_id_reviewed_by_fkey"
      columns: ["org_id","reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    }
                  ]
                },"metric_requirements": {
                  Row: {
                    "application_id": string,"document_type": string,"field_can_upload": boolean,"org_id": string,"owner_id": string,"state": string | null,"utility_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "applications_org_id_owner_id_fkey"
      columns: ["org_id","owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "scheme_document_requirements_document_type_fkey"
      columns: ["document_type"]
isOneToOne: false
      referencedRelation: "document_types"
      referencedColumns: ["code"]
    }
                  ]
                },"metric_stage_visits": {
                  Row: {
                    "application_id": string,"days": number | null,"left_on": string | null,"org_id": string,"owner_id": string,"reached_on": string,"stage_code": string,"stage_label": string,"stage_position": number,"utility_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "stage_events_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "stage_events_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"metric_tasks": {
                  Row: {
                    "application_id": string,"application_status": Database["public"]['Enums']["application_status"],"assignee_id": string | null,"completed_at": string | null,"created_at": string,"due_on": string | null,"id": string,"is_blocked": boolean | null,"is_due_soon": boolean | null,"is_field_task": boolean,"is_overdue": boolean | null,"is_to_check": boolean | null,"is_unfinished": boolean | null,"org_id": string,"owner_id": string,"status": Database["public"]['Enums']["task_status"],"utility_code": string,"visit_on": string | null,"visit_state": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "applications_utility_code_fkey"
      columns: ["utility_code"]
isOneToOne: false
      referencedRelation: "utilities"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_assignee_id_fkey"
      columns: ["org_id","assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                },"task_counts": {
                  Row: {
                    "blocked": number,"due_soon": number,"mine": number,"needs_owner": number,"overdue": number,"review": number,"unfinished": number
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"task_list": {
                  Row: {
                    "application_id": string,"assignee_id": string | null,"assignee_name": string | null,"category": string,"completed_at": string | null,"completion_note": string | null,"created_at": string,"customer_name": string,"due_on": string | null,"id": string,"is_unfinished": boolean | null,"needs_owner": boolean | null,"org_id": string,"outcome": string | null,"priority": string,"progress_note": string | null,"reference_no": number,"review": string | null,"rule": string | null,"search_text": string | null,"site_city": string,"status": Database["public"]['Enums']["task_status"],"title": string,"visit_from": string | null,"visit_on": string | null,"visit_to": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_list"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_loans"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "application_worklist"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "attention_queue"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "loan_steps"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_applications"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_application_id_fkey"
      columns: ["org_id","application_id"]
isOneToOne: false
      referencedRelation: "metric_requirements"
      referencedColumns: ["org_id","application_id"]
    },{
      foreignKeyName: "tasks_org_id_assignee_id_fkey"
      columns: ["org_id","assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["org_id","id"]
    },{
      foreignKeyName: "tasks_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organisations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "acknowledge_attention":
{ Args: { "p_application_id": string,"p_condition_key": string,"p_look_again_on": string,"p_note": string }; Returns: undefined
                           },
"add_application_note":
{ Args: { "p_application_id": string,"p_body": string,"p_id": string }; Returns: undefined
                           },
"add_customer_note":
{ Args: { "p_body": string,"p_customer_id": string,"p_id": string }; Returns: undefined
                           },
"add_team_member":
{ Args: { "p_full_name": string,"p_role": Database["public"]['Enums']["staff_role"],"p_user_id": string }; Returns: undefined
                           },
"analytics_records":
{ Args: { "p_figure": string,"p_from": string,"p_limit"?: number,"p_offset"?: number,"p_person"?: string,"p_stage"?: string,"p_status"?: Database["public"]['Enums']["application_status"],"p_to": string,"p_unassigned"?: boolean,"p_utility"?: string }; Returns: {
              "application_id": string,"customer_name": string,"days": number,"happened_on": string,"kind": string,"person": string,"record_id": string,"reference_no": number,"title": string,"total": number
            }[]
                           },
"claim_ai_use":
{ Args: { "p_kind": string,"p_member_id": string }; Returns: string
                           },
"complete_extraction":
{ Args: { "p_result": Json,"p_run_id": string }; Returns: undefined
                           },
"confirm_file_deleted":
{ Args: { "p_document_id": string }; Returns: undefined
                           },
"create_application":
{ Args: { "p_capacity_kwp": number,"p_consumer_number": string,"p_customer_id": string,"p_financing": Database["public"]['Enums']["financing_type"],"p_owner_id": string,"p_portal_application_no"?: string,"p_scheme_code": string,"p_site_address": string,"p_site_city": string,"p_site_pincode": string,"p_utility_code": string }; Returns: string
                           },
"create_follow_up":
{ Args: { "p_assignee_id": string,"p_contact_id"?: string,"p_due_on": string,"p_message_id"?: string,"p_title": string }; Returns: string
                           },
"customer_changes":
{ Args: { "p_customer_id": string }; Returns: {
              "actor_id": string,"at": string,"field": string,"id": number,"new_value": string,"old_value": string
            }[]
                           },
"escalate_application":
{ Args: { "p_application_id": string,"p_due_on"?: string,"p_reason": string,"p_to": string }; Returns: string
                           },
"management_analytics":
{ Args: { "p_from": string,"p_person"?: string,"p_status"?: Database["public"]['Enums']["application_status"],"p_to": string,"p_utility"?: string }; Returns: Json
                           },
"mark_notifications_read":
{ Args: { "p_id"?: number }; Returns: undefined
                           },
"my_finished_sites":
{ Args: Record<PropertyKey, never>; Returns: {
              "reference_no": number,"site_city": string,"task_id": string
            }[]
                           },
"my_task_sites":
{ Args: Record<PropertyKey, never>; Returns: {
              "capacity_kwp": number,"customer_name": string,"customer_phone": string,"office_contact": string,"reference_no": number,"site_address": string,"site_city": string,"site_pincode": string,"task_id": string
            }[]
                           },
"record_ai_outcome":
{ Args: { "p_outcome": Database["public"]['Enums']["ai_outcome"],"p_run_id": string }; Returns: undefined
                           },
"record_benchmark_trial":
{ Args: { "p_trial": Json }; Returns: undefined
                           },
"record_customer_consent":
{ Args: { "p_customer_id": string,"p_decided_on": string,"p_decision": string,"p_id": string,"p_method": string,"p_note"?: string,"p_purpose": string }; Returns: undefined
                           },
"record_customer_contact":
{ Args: { "p_application_id"?: string,"p_channel": Database["public"]['Enums']["message_channel"],"p_contact_name"?: string,"p_contacted_at"?: string,"p_contacted_on": string,"p_customer_id": string,"p_summary": string,"p_topic": string }; Returns: string
                           },
"record_intake_status":
{ Args: { "p_effective_on": string,"p_is_primary_source": boolean,"p_note"?: string,"p_scheme_code": string,"p_source_title": string,"p_source_url"?: string,"p_status": Database["public"]['Enums']["intake_status"] }; Returns: undefined
                           },
"record_loan_event":
{ Args: { "p_application_id": string,"p_kind": string,"p_note"?: string,"p_occurred_on": string,"p_source": Database["public"]['Enums']["stage_source"] }; Returns: undefined
                           },
"record_message_event":
{ Args: { "p_channel"?: Database["public"]['Enums']["message_channel"],"p_kind": Database["public"]['Enums']["message_event_kind"],"p_message_id": string,"p_note"?: string,"p_sent_on"?: string }; Returns: undefined
                           },
"record_password_reset":
{ Args: { "p_failed"?: boolean,"p_member_id": string }; Returns: undefined
                           },
"record_stage":
{ Args: { "p_application_id": string,"p_evidence_document_id"?: string,"p_expected_stage_id": string,"p_kind": Database["public"]['Enums']["stage_event_kind"],"p_note"?: string,"p_occurred_on": string,"p_source": Database["public"]['Enums']["stage_source"],"p_to_stage_id": string }; Returns: undefined
                           },
"refresh_attention_log":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"register_document":
{ Args: { "p_application_id": string,"p_document_type": string,"p_id": string,"p_mime_type": string,"p_original_name": string,"p_replace_reason"?: string,"p_sha256": string,"p_size_bytes": number,"p_storage_path": string,"p_task_id"?: string }; Returns: undefined
                           },
"remove_document_file":
{ Args: { "p_document_id": string,"p_reason": string }; Returns: undefined
                           },
"remove_equipment":
{ Args: { "p_id": string,"p_reason": string }; Returns: undefined
                           },
"reopen_document_review":
{ Args: { "p_document_id": string,"p_reason": string }; Returns: undefined
                           },
"review_document":
{ Args: { "p_decision": Database["public"]['Enums']["document_status"],"p_document_id": string,"p_reason"?: string }; Returns: undefined
                           },
"review_field":
{ Args: { "p_decision": Database["public"]['Enums']["field_review"],"p_field_id": string,"p_final_value"?: string }; Returns: string
                           },
"review_finding":
{ Args: { "p_decision": Database["public"]['Enums']["finding_status"],"p_finding_id": string,"p_note"?: string }; Returns: undefined
                           },
"review_task":
{ Args: { "p_accept": boolean,"p_expected_version"?: number,"p_id": string,"p_reason"?: string }; Returns: undefined
                           },
"save_checklist_template":
{ Args: { "p_id"?: string,"p_is_active"?: boolean,"p_items": Json,"p_name": string }; Returns: string
                           },
"save_company_details":
{ Args: { "p_address"?: string,"p_email"?: string,"p_name": string }; Returns: undefined
                           },
"save_customer":
{ Args: { "p_email"?: string,"p_full_name": string,"p_id"?: string,"p_phone": string }; Returns: string
                           },
"save_equipment":
{ Args: { "p_application_id": string,"p_expected_updated_at"?: string,"p_id": string,"p_kind": Database["public"]['Enums']["equipment_kind"],"p_make": string,"p_model": string,"p_quantity": number,"p_serial_numbers"?: (string)[] }; Returns: undefined
                           },
"save_monitoring_settings":
{ Args: { "p_document_grace_days": number,"p_external_wait_days": number,"p_inactivity_days": number,"p_official_warning_days": number }; Returns: undefined
                           },
"save_reviewed_message":
{ Args: { "p_application_id"?: string,"p_body": string,"p_category": Database["public"]['Enums']["message_category"],"p_customer_id": string,"p_language": Database["public"]['Enums']["message_language"],"p_template_version": string,"p_wording"?: string }; Returns: string
                           },
"save_stage_targets":
{ Args: { "p_scheme_code": string,"p_targets": Json }; Returns: undefined
                           },
"save_task":
{ Args: { "p_application_id": string,"p_assignee_id"?: string,"p_category"?: string,"p_checklist_id"?: string,"p_due_on"?: string,"p_evidence_required"?: boolean,"p_expected_version"?: number,"p_id"?: string,"p_instructions"?: string,"p_priority"?: string,"p_reason"?: string,"p_title": string,"p_visit_from"?: string,"p_visit_on"?: string,"p_visit_to"?: string }; Returns: string
                           },
"set_application_status":
{ Args: { "p_evidence_document_id"?: string,"p_expected_status"?: Database["public"]['Enums']["application_status"],"p_id": string,"p_reason": string,"p_status": Database["public"]['Enums']["application_status"] }; Returns: number
                           },
"set_checklist_item":
{ Args: { "p_item_id": string,"p_note"?: string,"p_state": string }; Returns: undefined
                           },
"set_contact_phone":
{ Args: { "p_phone": string }; Returns: undefined
                           },
"set_task_status":
{ Args: { "p_blocker"?: string,"p_expected_version"?: number,"p_id": string,"p_note"?: string,"p_outcome"?: string,"p_status": Database["public"]['Enums']["task_status"] }; Returns: undefined
                           },
"start_extraction":
{ Args: { "p_contract_version": string,"p_document_id": string,"p_model": string,"p_org_id": string,"p_prompt_version": string,"p_provider": string,"p_requested_by": string }; Returns: string
                           },
"start_manual_entry":
{ Args: { "p_contract_version": string,"p_document_id": string,"p_field_keys": (string)[] }; Returns: undefined
                           },
"sync_rule_findings":
{ Args: { "p_application_id": string,"p_findings": Json,"p_org_id": string }; Returns: undefined
                           },
"update_application":
{ Args: { "p_capacity_kwp": number,"p_consumer_number": string,"p_financing": Database["public"]['Enums']["financing_type"],"p_id": string,"p_owner_id": string,"p_portal_application_no"?: string,"p_site_address": string,"p_site_city": string,"p_site_pincode": string,"p_utility_code": string }; Returns: undefined
                           },
"withdraw_customer_contact":
{ Args: { "p_contact_id": string,"p_reason": string }; Returns: undefined
                           }
          }
          Enums: {
            "ai_outcome": "used"|"edited"|"discarded","application_status": "open"|"on_hold"|"completed"|"withdrawn"|"closed_by_authority","benchmark_method": "manual"|"assisted","confidence_level": "high"|"medium"|"low","document_status": "pending_review"|"verified"|"rejected"|"superseded","equipment_kind": "solar_panel"|"inverter"|"net_meter"|"mounting_structure"|"other","field_review": "pending"|"accepted"|"corrected"|"rejected","financing_type": "self"|"loan","finding_severity": "info"|"warning"|"blocker","finding_source": "rule"|"model","finding_status": "open"|"confirmed"|"dismissed","intake_status": "paused"|"reopening_announced"|"observed_open"|"observed_closed"|"closed","message_category": "document_request"|"document_replacement"|"installation_schedule"|"installation_follow_up"|"progress_update"|"delay_acknowledgement"|"information_request"|"general_follow_up"|"escalation","message_channel": "whatsapp"|"sms"|"email"|"phone"|"in_person","message_event_kind": "copied"|"recorded_sent"|"sent_withdrawn","message_language": "en"|"hi"|"gu","requirement_basis": "official"|"internal","run_status": "running"|"succeeded"|"failed","staff_role": "owner"|"office_admin"|"coordinator"|"field","stage_actor": "installer"|"customer"|"discom"|"government","stage_event_kind": "advance"|"move_back"|"import","stage_source": "portal_screenshot"|"discom_letter"|"customer_confirmation"|"phone_call"|"site_visit"|"internal","task_status": "open"|"in_progress"|"blocked"|"done"|"cancelled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "ai_outcome": ["used", "edited", "discarded"],"application_status": ["open", "on_hold", "completed", "withdrawn", "closed_by_authority"],"benchmark_method": ["manual", "assisted"],"confidence_level": ["high", "medium", "low"],"document_status": ["pending_review", "verified", "rejected", "superseded"],"equipment_kind": ["solar_panel", "inverter", "net_meter", "mounting_structure", "other"],"field_review": ["pending", "accepted", "corrected", "rejected"],"financing_type": ["self", "loan"],"finding_severity": ["info", "warning", "blocker"],"finding_source": ["rule", "model"],"finding_status": ["open", "confirmed", "dismissed"],"intake_status": ["paused", "reopening_announced", "observed_open", "observed_closed", "closed"],"message_category": ["document_request", "document_replacement", "installation_schedule", "installation_follow_up", "progress_update", "delay_acknowledgement", "information_request", "general_follow_up", "escalation"],"message_channel": ["whatsapp", "sms", "email", "phone", "in_person"],"message_event_kind": ["copied", "recorded_sent", "sent_withdrawn"],"message_language": ["en", "hi", "gu"],"requirement_basis": ["official", "internal"],"run_status": ["running", "succeeded", "failed"],"staff_role": ["owner", "office_admin", "coordinator", "field"],"stage_actor": ["installer", "customer", "discom", "government"],"stage_event_kind": ["advance", "move_back", "import"],"stage_source": ["portal_screenshot", "discom_letter", "customer_confirmation", "phone_call", "site_visit", "internal"],"task_status": ["open", "in_progress", "blocked", "done", "cancelled"]
          }
        }
} as const

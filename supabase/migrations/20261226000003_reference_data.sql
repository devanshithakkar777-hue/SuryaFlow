-- Reference data. rule_refs point at the project's regulatory rules library; INT-* are
-- SuryaFlow's own operating targets, not official requirements.

insert into public.utilities (code, name, service_area, rule_refs) values
  ('DGVCL', 'Dakshin Gujarat Vij Company Ltd', 'South Gujarat', '{DIS-001}'),
  ('MGVCL', 'Madhya Gujarat Vij Company Ltd', 'Central Gujarat', '{DIS-001}'),
  ('PGVCL', 'Paschim Gujarat Vij Company Ltd', 'Saurashtra and Kutch', '{DIS-001}'),
  ('UGVCL', 'Uttar Gujarat Vij Company Ltd', 'North Gujarat', '{DIS-001}'),
  ('TPL-AHD', 'Torrent Power, Ahmedabad', 'Ahmedabad and Gandhinagar', '{DIS-001}'),
  ('TPL-SUR', 'Torrent Power, Surat', 'Surat', '{DIS-001}');

insert into public.document_types (code, label, ai_extraction, field_can_upload) values
  ('electricity_bill', 'Electricity bill', true, false),
  ('identity_proof', 'Identity proof', true, false),
  ('bank_proof', 'Bank proof (cheque, passbook or statement)', true, false),
  ('vendor_agreement', 'Consumer-vendor agreement', false, false),
  ('site_photo_before', 'Site photo before installation (geo-tagged)', false, true),
  ('site_photo_after', 'Site photo after installation (geo-tagged)', false, true),
  ('dcr_certificate', 'DCR certificate', false, false),
  ('discom_letter', 'DISCOM letter', false, false),
  ('stage_evidence', 'Stage evidence (portal screenshot, receipt)', false, false),
  ('other', 'Other', false, true);

insert into public.schemes (code, name) values ('PMSG', 'PM Surya Ghar: Muft Bijli Yojana');

insert into public.scheme_versions (id, scheme_code, version, effective_from, source_note) values
  ('00000000-0000-4000-8000-000000000001', 'PMSG', 1, '2026-12-22',
   'MNRE guidelines dated 07-06-2024 as amended by OM dated 21-12-2026 (effective 22-12-2026) and the portal notice of 23-09-2026 on agreement verification.');

insert into public.scheme_stages
  (scheme_version_id, position, code, label, actor, is_official, is_skippable, due_from_stage,
   official_due_days, official_due_non_loan_only, internal_due_days, deadline_note, rule_refs)
select '00000000-0000-4000-8000-000000000001', s.* from (values
  (10, 'onboarded', 'Customer onboarded', 'installer'::public.stage_actor, false, false, null,
   null::int, false, null::int, null, '{}'::text[]),
  (20, 'documents_ready', 'Documents ready', 'installer', false, false, null,
   null, false, null, null, '{}'),
  (30, 'applied', 'Applied on National Portal', 'customer', true, false, null,
   null, false, null, null, '{PMSG-009}'),
  (40, 'vendor_selected', 'Vendor selected', 'customer', true, false, 'applied',
   7, false, 3, 'Portal archives the application if missed.', '{PMSG-022,INT-001}'),
  (50, 'feasibility', 'Feasibility recorded', 'discom', true, true, null,
   null, false, null, 'Deemed feasible up to 10 kW, so usually skipped.', '{GERC-004}'),
  (60, 'agreement_uploaded', 'Agreement uploaded', 'installer', true, false, 'vendor_selected',
   7, false, 3, 'Portal archives the application if missed.', '{PMSG-023,INT-002}'),
  (70, 'agreement_approved', 'Agreement approved by customer', 'customer', true, false, null,
   null, false, null, 'Installation cannot be uploaded until the customer approves. Editing the agreement cancels the approval.', '{PMSG-036}'),
  (80, 'installed', 'Installed on site', 'installer', false, false, null,
   null, false, null, null, '{}'),
  (90, 'installation_submitted', 'Installation details submitted', 'installer', true, false, 'vendor_selected',
   30, true, 21, 'Loan cases count 30 days from the first loan disbursement instead.', '{PMSG-024,PMSG-025,INT-003}'),
  (100, 'meter_installed', 'DISCOM inspected and net meter installed', 'discom', true, false, 'installation_submitted',
   null, false, 7, null, '{DIS-002,INT-005}'),
  (110, 'discom_approved', 'DISCOM approval on portal', 'discom', true, false, null,
   null, false, null, null, '{DIS-002}'),
  (120, 'cfa_requested', 'Central subsidy requested', 'customer', true, false, null,
   null, false, null, null, '{PMSG-009,PMSG-011}'),
  (130, 'cfa_received', 'Central subsidy received', 'government', true, false, 'discom_approved',
   null, false, 20, 'The scheme commits to processing within 15 days of DISCOM approval and the subsidy request. It is not a guarantee.', '{PMSG-010,INT-006}'),
  (140, 'state_topup_claimed', 'State top-up claimed', 'customer', true, true, 'cfa_received',
   null, false, 7, 'Skip where the state top-up does not apply.', '{GOG-003,GOG-009,INT-007}'),
  (150, 'handed_over', 'Handed over', 'installer', false, false, null,
   null, false, null, null, '{}')
) as s;

insert into public.scheme_document_requirements
  (scheme_version_id, document_type, required_for_stage, basis, note, rule_refs) values
  ('00000000-0000-4000-8000-000000000001', 'electricity_bill', 'documents_ready', 'internal',
   'Evidence for the consumer number the scheme asks for.', '{PMSG-011}'),
  ('00000000-0000-4000-8000-000000000001', 'identity_proof', 'documents_ready', 'internal',
   'Used to catch name mismatches before applying.', '{}'),
  ('00000000-0000-4000-8000-000000000001', 'bank_proof', 'documents_ready', 'official',
   'The scheme needs it for the subsidy request; collected early to catch errors.', '{PMSG-011}'),
  ('00000000-0000-4000-8000-000000000001', 'vendor_agreement', 'agreement_uploaded', 'official', null, '{PMSG-023}'),
  ('00000000-0000-4000-8000-000000000001', 'site_photo_before', 'installation_submitted', 'official', null, '{PMSG-011}'),
  ('00000000-0000-4000-8000-000000000001', 'site_photo_after', 'installation_submitted', 'official', null, '{PMSG-011}'),
  ('00000000-0000-4000-8000-000000000001', 'dcr_certificate', 'installation_submitted', 'official', null, '{PMSG-005,PMSG-019}');

update public.scheme_versions set is_published = true where id = '00000000-0000-4000-8000-000000000001';

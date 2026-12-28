# AGENTS-FINAL-03 — Independent guardian consent

- Scoped reviewers with current AAL2 send a 24-hour link to an independently verified mailbox via `POST /admin/guardian/electronic`. A replacement supersedes the previous link. Successful provider acceptance and submission are separate states in the application. The call-writing endpoint is retired.
- `/guardian/challenge` sends a second code to the verified mailbox. `/guardian/verify` exchanges the link and its current code for a short guardian session. Applicant-session authority cannot stand in for guardian verification. Open, private evidence upload and decision submission require the separate guardian session. A repeated identical submission may recover its receipt.
- Accepted proof can be kept when the authorized reviewer requests a correction to another item. The consent retains the exact agreement, terms, privacy, financial contract, guardian identity, plan, share, timestamp and evidence digests. The case reviewers use the existing scoped media gateway for the video and the guardian evidence endpoints for documents.
- Migration 368 contains no legal approval for minors. The readiness contract requires the recorded legal procedure and age range, the agency agreement, required evidence, independent identity and consent review, and the existing account, authorization and financial guards. Only plan B is available to minors.

---

# HOTFIX-04 — Agent review and continuation

- The operations queue lists drafts that contain current documents. The scoped reviewer may view, accept or request a correction for a current document while the application remains a draft. The decision requires the application revision and document version. Replaying the request ID returns the original result.
- An authorized reviewer can issue a continuation link for the existing draft or a correction request. The applicant keeps the existing application and uploaded documents. Submitting a draft advances its revision. Reopening a submitted request with the same capability preserves its state.
- The administrative preview sends `Accept: application/octet-stream` to `POST /admin/documents/view` and receives the authorized media with `Cache-Control: no-store`. Existing clients that request JSON receive the short-lived URL.
- Guardian identity and consent use separate reviews. The current consent action binds the reviewed evidence to the approved mechanism in SQL. The interface follows the documented evidence path introduced in migration 362. The previous call interface is historical.
- Account activation requires the confirmed email and approved agency agreement snapshot. Minor activation additionally requires the approved independent consent procedure and reviewed evidence. The existing financial binding and issuance permissions govern access to selling and payments.

---

# Current overlay — Task19B-INTEGRATION-3

- The own `/me` response includes `issuance_branch_slug` and a derived `can_issue_gift`. With the issuance feature enabled, the account page links to `/agent/pos/:slug`. The SQL coordinator rechecks AAL2, the current grant and signed binding on every write.
- An authorized reviewer of issuance grants uses `oomniah_issuance_admin_context_v1(application)` and `oomniah_issuance_grant_v1`. The grant requires scoped `links.manage` and `agents.approve`. A grant change advances the agent revision. Financial resync uses the same account and the existing separate binding permission.
- `oomniah_issue_order_v1` is the order writer for managed issuance. The financial reader retains pagination and adds issued-link metadata for the same orders. Finance UI keeps settlement, receipt and payout decisions and offers cancellation and refund review to the scoped authorized staff.
- The guardian call record, independent legal policy, document version checks and trusted human actor rules from Integration-2 continue to apply. SQL order and staging dependencies are in [the Integration-3 SQL report](E:/me/oomnia-all/oomniah-integration-19b/TASK19B_INTEGRATION3_SQL_ORDER.md).

---

# Historical overlay — Task19B-INTEGRATION-2

This overlay takes precedence over both historical contracts below. Local implementation only; no hosted SQL, Auth, Storage or deployment was performed.

- `POST /admin/guardian/call` preserves the Auth-verified human JWT into `public.oomniah_guardian_call_v2(p_data)`. Requires `agents.review_identity`, live scoped authority and AAL2 inside SQL. Input: `application_id, request_id, expected_revision, outcome(approved|declined|no_answer|follow_up), script_version, identity_verification_method, capacity_verification_method, notes?`. Actor and timestamp are server-owned; additional fields are rejected. Approved requires both verification descriptions, each 10..500 characters; notes <=500.
- Calls are append-only, versioned with the exact server consent script, guardian document versions and procedure version. An approved call alone does not approve legal consent. `guardian_call_policy.legal_consent_policy_approved` defaults false, has no enabling UI/RPC, and needs a nonblank procedure version. Existing independent legal-policy/document/identity requirements remain in force. Historical calls are not blessed by later policy approval. Recording is limited to pending/reupload minor applications; post-active re-consent is not implemented.
- `/admin/application/details` returns `guardian_call_policy` and last50 `guardian_calls` only for `can_review`. Staff without identity-review permission receive no guardian phone, guardian contact details, document pixels or call history; free-text review notes are redacted from non-reviewer history. The previous `guardian_consent_review:approved` shortcut is rejected with `GUARDIAN_CALL_REQUIRED`.
- Own `/me` now derives `financial_ready`, `financial_account_id`, `issuance_intent_eligible` and B withdrawal eligibility from the actual signed-contract binding, active application/authority/profile/branch and current authority revision. `can_issue_gift` stays false. Identity approval does not bind finances. The separate authorized binding requires **both** `agents.approve` and `finance.adjustments`, with `manual-accounting-v2` in the original signed snapshot and approved policy. No retroactive draft signing.
- `/agent/accounting` and SuperAdmin's existing financial tab use authenticated v2 RPCs. Client flags `VITE_AUTHORITY_V2_ENABLED` and `VITE_MANUAL_ACCOUNTING_V2` are explicit availability controls, never server authorization. Source v1 accounting RPCs are no longer executable by browser/service roles. Existing unmanaged legacy behavior remains under Task16's boundary; managed v2 identities gain no profile-role fallback.
- Bind context: `oomniah_accounting_binding_context_v2(application_uuid)`. Binding: existing `oomniah_accounting_bind_manual_v2(request,application,account,actor_revision,due_day,due_hour)`. Schedule is chosen explicitly for new accounts. Live financial commands and private proof APIs retain the Task19B3 contracts. Current integration details supersede source reports' statements that UI/authority/financial projection were not connected.

See [integration2 handoff](E:/me/oomnia-all/oomniah-integration-19b/TASK19B_INTEGRATION2_HANDOFF.md). Gift publication, first-open activation, renewal and production rollout remain outside this task.

---

# Historical overlay — Task19B-INTEGRATION-1

This section supersedes the historical Task18A provider/admin contract below. Current code is integrated into App/Login/SuperAdmin, not a separate demo. All SQL remains a local candidate; no hosted application or deployment occurred.

- Human admin requests keep their Auth-verified JWT into `oomniah_agent_review_v2`, with live authority-v2 permission, AAL2 and scope checks. No service-role human review or profile-role fallback.
- `POST /manual-review/submit` replaces KYC; `/verification/start` is a compatibility alias that never calls a provider or writes verified.
- `GET /admin/applications?state=&offset=`, `POST /admin/application/details`, `/admin/documents/view`, `/admin/documents/review`, `/admin/identity/review`, `/admin/guardian/identity`, `/admin/guardian/consent`, `/admin/review` consume the versioned manual-review DTO/commands.
- `POST /admin/lifecycle` calls `oomniah_agent_lifecycle_v2(data)`; requires application_id, request_id, expected_revision, expected_authority_revision, decision(suspend/reactivate), reason. Reactivation requires both agents.suspend and agents.approve plus fresh readiness.
- Invitation creation may include branch_id. Its authorized review scope is stored server-side and copied to application.branch_id; it never assigns profiles.page_id or POS privilege. Cross-scope reissue is rejected.
- Own `/me` includes own_review_reason and current documents[].review_reason, never internal notes or reviewer history. Admin details can be status_only for a suspend-only employee.
- App approval and authority status/revision update atomically. Replies include current_state and agent_authority_status/revision; a cached receipt's state is historical and must not reactivate or override these current fields.
- financial_ready/can_issue_gift/can_withdraw remain false. Pending, rejected and suspended accounts cannot issue through this workflow. Minors stay locked without an approved independent legal-consent mechanism.
- Initial recovery triage and the generic onboarding audit require platform-scoped permissions; narrower scopes fail closed. Application review/history is scoped per stored branch/agent. Owner/staff/trusted-admin recovery is excluded from the agent recovery flow.
- App integration is enabled only by the explicit VITE_AUTHORITY_V2_ENABLED flag; onboarding additionally retains its existing disabled-by-default client/server staging configuration. Error or missing authority never enables legacy fallback for a managed subject.

The current integration handoff and staging gaps are in [TASK19B_INTEGRATION1_HANDOFF.md](E:/me/oomnia-all/oomniah-integration-19b/TASK19B_INTEGRATION1_HANDOFF.md). The remaining content is retained as the original Task18A source specification, not a claim that KYC or broad binary admin routes remain enabled.

---

# Agent onboarding v1 — local/staging contract

Status: local candidate, 2026-11-10. No production SQL, Auth, Storage, email or deployment executed. This implementation refuses the production project. External identity verification is deliberately unavailable.

## Transport and authorization

Base: `/functions/v1/agent-onboarding`. JSON requests/responses except document bytes. CORS allows exactly `ONBOARDING_WEB_ORIGIN`. Responses use `no-store` and `no-referrer`. Passwords, capabilities, documents and recovery PII must never be logged by a proxy, APM or mobile client.

The function has `verify_jwt=false` because invitation/recovery routes are public. This **does not** authorize private routes: the gateway verifies bearer tokens through Auth `getUser`; admin routes additionally require AAL2. The SQL dispatcher independently requires a trusted, enabled `oomniah_security.admins` entry and an unblocked profile. Neither `profiles.role`, user-editable metadata nor a client-supplied actor UUID grants admin authority.

Only the server service role can execute `public.oomniah_agent_service_v1(p_action text,p_actor uuid,p_data jsonb)`. All tables in `oomniah_agents` have RLS and no browser grants. Mobile clients must call this HTTP API, not the service RPC. Raw tokens never go to SQL: their SHA-256 hashes do. Expirations/age are computed by PostgreSQL (Baghdad date for age).

## Routes

| Method / route | Authorization | Input / behavior |
|---|---|---|
| POST `/invite/open` | capability + rate limit | `{token}` 64 lower-case hex; returns masked email, agreement policy and both invitation percentages. Marks opened, does not create a user. |
| POST `/register` | capability + CAPTCHA + rate limit | See registration below. Creates unconfirmed Auth user, binds one pending application, attempts signup confirmation resend. Returns `{state,confirmation_sent}`; false never means delivered. |
| GET `/me` | verified bearer | Own application/status, required documents, review metadata, `financial_ready:false`. Verified Auth email updates the confirmation timestamp. |
| POST `/documents` | bearer + confirmed email | Raw canonical PNG, `Content-Type:image/png`, `x-document-kind`. Server validates actual PNG/CRC/decompressed scanlines/dimensions/size, strips ancillary metadata, writes a fresh private object then metadata. Returns `{id}`. |
| POST `/verification/start` | bearer, owned pending application | Calls trusted adapter, never accepts a result from the browser. Shipped adapter returns `verification_unavailable`. |
| POST `/recovery/request` | CAPTCHA + rate limit | `{account_name,phone,social:'instagram'|'tiktok',handle,captcha}`. Encrypts PII using AES-GCM, performs **no account lookup**, returns the same generic Arabic message with HTTP202. |
| POST `/recovery/reset` | opaque capability + rate limit | `{token,password,confirm_password}`. Atomically claims the capability once, decrypts the server-held Auth token hash, verifies Auth recovery OTP and expected user UUID before updating password. No session/token returned. |
| GET `/admin/context` | trusted admin + AAL2 | Active branch IDs/names for review; no accounting changes. |
| GET/POST `/admin/invites` | same | List last100 / create `{email,percent_a,percent_b}`. Creation returns one raw invitation URL; no email is sent by invite creation. |
| POST `/admin/invites/cancel` | same | `{id}`. Reissuing same unused email cancels prior invitations. Existing Auth email is refused. |
| GET `/admin/applications` | same | Last100 registered applications, age, contacts, plan/share, guardian and current document metadata. |
| POST `/admin/review` | same | `{id,decision:'approve'|'reject'|'resubmit',branch_id?,note?}`. Approve requires all checks, approved signed agreement snapshot and active candidate branch. Does not provision POS/accounting. |
| POST `/admin/documents/review` | same | `{id,decision:'accepted'|'rejected'}`. Document acceptance is a review, not automatic identity proof. |
| POST `/admin/documents/view` | same | `{id}`. Audits view **request**, returns signed URL valid30sec. Never accepts an object path from client. Actual viewing of pixels is not proven by issuance. |
| GET `/admin/recoveries` | same | Last100 encrypted requests decrypted only for authorized review. Excludes capability hashes/Auth ciphertext. |
| POST `/admin/recoveries/verify` | same | `{id,target_user,method:'known_verified_channel',evidence_ref}`. Admin attests independent identification, not merely the submitted phone/social handle. Staff/agents only; trusted administrator recovery excluded. |
| POST `/admin/recoveries/link` | same | `{id}`. Atomically reserves issuance, creates Auth recovery link server-side, stores encrypted Auth hash, returns opaque15min URL to manually share after verification. |
| GET `/admin/audit` | same | Last100 event/actor/entity/time records; no names, phones, URLs, documents, tokens or free-text evidence. |

Errors are uppercase safe codes, mapped to Arabic by the frontend. No exception details/credentials are returned. HTTP401/403 cover early authentication checks, 429 rate limit, 503 disabled backend; SQL/domain failures currently return400. Clients must use the code, not infer account existence from status. Lists are intentionally capped100; cursor pagination is required before scaling beyond the initial deployment.

### Registration payload

`token,request_id(UUID),email,full_name(>=3 words),dob(ISO date),phone,second_phone?,plan(A/B),guardian_name?,guardian_phone?,guardian_relationship?,guardian_declared,policy_version,terms_version,privacy_version,consent:true,password,confirm_password,captcha`.

Server ignores client age, shares, role, verification and branch privileges. Shares/policy text and versions are snapshotted from the invitation. Password12..128 characters; phone10..15 digits with optional `+`; DOB1900..server date. Under18 requires guardian's >=3-part name, phone, relationship and declaration. Declaration is **not** independent consent. Current draft policy blocks activation until legal approval and a newly approved signed snapshot; toggling policy approval later does not retroactively approve old draft consent.

Provisioning is a resumable saga, not an Auth+PostgreSQL distributed transaction. Reserve locks invitation; same request UUID can retry while reserved. Auth Admin API sets trusted `app_metadata.oomniah_registration_id`; binding requires that exact Auth marker, email and user UUID. New accounts are restricted even between Auth creation and binding, including profile hooks. Existing profiles are never silently repurposed. After completed invitation, new registration requests are rejected. Lost responses after completion or abandoned sessions can require admin support; no password/account is overwritten as compensation.

Web keeps only random idempotency UUID keyed by invitation hash in **sessionStorage**, deletes it after success, and stores no form/identity/password/raw capability. Reload the original invitation URL to retry a reserved flow. Mobile should keep the request UUID in secure transient state and the capability in secure memory, never analytics/deep-link logs.

## Database contract for Task18B

Private tables: `policy`, `invites`, `applications`, `documents`, `recoveries`, `rate_limits`, `audit`. All new; legacy financial rows/expiry/QR/buckets untouched. Current/retired document metadata uses `is_current`; replaced files remain private pending retention review.

- Stable agent key is **Auth `user_id`**, application primary key is a separate UUID.
- Application states: `provisioning → pending_admin_approval → active`, plus `rejected` / `reupload_requested`. Approval needs email, required accepted documents, trusted identity result, approved agreement snapshot/current policy, and independently verified guardian + legally approved guardian process for a minor.
- A requires identity front/back + additional proof; B front/back; minors add guardian front/back. Upload resets identity/guardian verification. Current shipped adapter cannot generate verified results; SQL test fixtures simulate future trusted results only.
- `plan`, `agent_percent`, `consent_snapshot`, policy/terms/privacy versions and consent time are immutable to browser callers. No ledger, debt, payout, cash receipt or wallet is created by Task18A.
- `branch_id` on application is an administrative candidate **not** a live POS assignment. `profiles` remains employee/no branch/zero commission for a newly bound pending account.
- `public.oomniah_agent_gate_v1('sale'|'manage_links'|'withdrawal')` checks own new application and current readiness. Current financial contract is NULL and withdrawals always fail `TASK18B_NOT_INSTALLED`. `me.financial_ready` is deliberately false. Task18B must integrate its real gate/ledger, verified plan binding, appropriate profile provisioning and derived readiness; setting a policy string alone is insufficient and is not an approved integration.
- Guard triggers cover `gift_links`, `user_pages` and `storage.objects` writes for **new managed identities only**, and prevent pending profile elevation. Existing legacy callers follow unchanged Task16 boundaries. Trusted admin operations use the gateway; admin status does not come from agent invitation.
- Task18B must never treat `state='active'`, UI buttons, plan B or uploaded payment evidence alone as permission to withdraw. It must call server gates and prove platform receipt in its own reviewed financial transaction.

## Storage and provider boundary

Only new bucket `agent_identity_private_v1`, private, max5MiB, PNG allowlist. Browser direct access is denied even in the presence of permissive legacy policies. JPEG/PNG input is normalized on device to <=1600px PNG; server independently validates <=8MP and5MiB. No OCR/identity success is inferred from a decodable image. New orphan on failed metadata commit is the only automatic removal path; old objects/buckets are never deleted.

The `IdentityAdapter` is intentionally an interface plus `UnavailableIdentityAdapter`, not an unconfigured mock provider. A real integration must obtain server-owned current document references, match name/DOB/documents, authenticate provider callbacks, bind result to document versions, reject stale/replayed results, record non-sensitive provider reference and independently verify guardian consent. It must never accept verification booleans from a client. This work is a deployment blocker, not a successful KYC integration.

## Recovery guarantees and limitations

Public rate limits use HMAC keys: per request subject/action (5/hour recovery and registration,30/hour invite), plus500/hour global to bound rotated-input abuse. Global limit can affect legitimate traffic under attack; tune only after staging and add trusted ingress IP/WAF limits. Turnstile server verification binds action and hostname. No untrusted `X-Forwarded-For` is used as authority.

States `submitted → verified → issuing → link_issued → completed`; independent admin review/ref required. Capability claim persists **before** calling Auth, so a failed password operation does not make the link reusable. Reverify/reissue after an issuance/Auth failure. The recovery token hash is encrypted at rest using a server-only32byte AES-GCM key and context-bound to request+target Auth UUID; raw opaque capability only appears in a URL fragment. Concurrent claims permit one winner. Concurrent issuance permits one reservation. Auth and SQL are separate systems: staging must verify Auth TTL, recovery-session behavior, global sign-out and existing JWT expiry/revocation semantics. Do not promise instant invalidation of all access JWTs.

## Staging configuration and retention

Server: `SUPABASE_URL`, server-only service role and anon keys, `ONBOARDING_ENVIRONMENT=approved-staging`, `ONBOARDING_STAGING_PROJECT_REF`, `ONBOARDING_WEB_ORIGIN`, `ONBOARDING_ENCRYPTION_KEY` (base64 of32 random bytes), `ONBOARDING_RATE_KEY` (>=32 random characters), `TURNSTILE_SECRET_KEY`. Obtain via a secret manager/dashboard, never chat or Git.

Frontend: `VITE_AGENT_ONBOARDING_ENABLED=true`, `VITE_SECURITY_RPC_V1=true`, public `VITE_TURNSTILE_SITE_KEY`; `VITE_AGENT_ONBOARDING_API_URL` may select the exact approved staging function URL. Default is same-origin and **requires an explicitly configured gateway/proxy**; existing SPA redirects are not an API proxy. No hosting configuration was changed. Cross-origin credentials are sent only to an HTTPS20-letter Supabase staging hostname; production project is explicitly refused.

The migration requires explicit schema acknowledgement and Task16 security/cutover boundaries. It is a candidate, **not** to be run on production. Bootstrap trusted owner via reviewed Task16 runbook, verify blocked=false, enroll/verify TOTP; a profile role alone is insufficient. Inspect existing Auth profile hooks and managed Storage DDL permissions before staging. No owner is seeded by Task18A.

Retention is **draft and not automatically enabled**: minimize collection; proposed abandoned30d, rejected90d, completed recovery30d, expired/replaced images30d after final resolution; active-agent identity retention only for a legally approved documented period after relationship termination. Legal holds override deletion. Obtain Iraqi legal approval and consent text first. A reviewed worker must lock/recheck application status, purge only this bucket's eligible objects, scrub unnecessary application/recovery PII, retain minimum non-sensitive audit, clean old rate windows, handle backups/encryption-key rotation and record a deletion audit. Never delete an active request, legacy document or old account as a shortcut. No scheduled purge is shipped or claimed tested; approval plus deletion worker/tests is a deployment blocker.

Staging checklist: real sandbox email confirmation, Auth hook rollback/resume, TOTP enrollment/challenge, private uploads/direct cross-user denial, signed URL expiry/revocation behavior, malicious files, provider outages/signature/replay, minor independent consent, legal version binding, concurrent separate PostgreSQL connections, expired/reused recovery links, failed Auth reset/reissue, legacy staff/QR/VIP regression, retention worker, iPhone/Android camera/readability and API proxy. Tests here are local simulations, not these external integrations.

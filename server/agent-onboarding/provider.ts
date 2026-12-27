export interface IdentityResult {
  status:'verification_unavailable'|'pending_verification'|'rejected'|'verified';
  provider_ref?:string;
  guardian_status?:'verification_unavailable'|'pending_verification'|'rejected'|'verified';
  guardian_consent_status?:'unverified'|'independently_verified';
}
/** Implement only after a vetted IQ-capable provider, signed callbacks, matching
 * name/DOB/document checks and an independent guardian-consent channel exist.
 * Client declarations, admin acceptance and uploaded photos are not this proof. */
export interface IdentityAdapter { verify(input:{userId:string;country:'IQ'}):Promise<IdentityResult> }
export class UnavailableIdentityAdapter implements IdentityAdapter {
  async verify():Promise<IdentityResult>{return {status:'verification_unavailable',guardian_status:'verification_unavailable',guardian_consent_status:'unverified'};}
}

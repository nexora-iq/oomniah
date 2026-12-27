import { supabase } from '../../supabase';
import { createIssuanceRepository } from './issuanceRepository';
// Only the trusted issuance page imports this adapter. The existing legacy POS
// stays on its original Task16 transport; never fall back to direct table writes.
export const workspaceData = createIssuanceRepository(supabase);

// This file now uses the FastAPI backend instead of Supabase
// Import the mock that provides Supabase-compatible interface
import { supabaseMock } from '../api/client';

// Export the mock as 'supabase' for backwards compatibility
// This allows existing code to work without changes
export const supabase = supabaseMock as any;
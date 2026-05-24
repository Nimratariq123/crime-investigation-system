// ============================================
// SUPABASE CONNECTION
// Crime Investigation Tracking System
// ============================================

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm'

// Your Supabase credentials
const SUPABASE_URL = 'https://qnztnraddepgkltdtgcv.supabase.co'
const SUPABASE_KEY = 'sb_publishable_9NbZxJDMFWFqGm9FDeXLGA_QZ1L6Tg9'

// Create Supabase client
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

// Test connection
async function testConnection() {
    const { data, error } = await supabase
        .from('department')
        .select('*')
    
    if (error) {
        console.error('Connection failed:', error)
    } else {
        console.log('Connected to Supabase!', data)
    }
}

testConnection()
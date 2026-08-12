// Quick test: check if handle_new_user trigger creates profile with NULL account_id
// by querying the DB directly via the admin client
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Check trigger function
const { data: funcCode, error: funcError } = await supabaseAdmin.rpc('get_function_definition')
// Actually, let's just check the profiles table and trigger info

const { data: triggers, error: triggerError } = await supabaseAdmin
  .from('information_schema.triggers')
  .select('*')
  .eq('event_object_table', 'users')
  
console.log('Triggers on auth.users:', JSON.stringify(triggers, null, 2))
console.log('Trigger error:', triggerError)

// Check if the trigger function creates profile with account_id = NULL
const { data: funcText, error: funcTextError } = await supabaseAdmin
  .from('pg_proc')
  .select('proname, prosrc')
  .eq('proname', 'handle_new_user')
  
console.log('Trigger function:', JSON.stringify(funcText, null, 2))
console.log('Function error:', funcTextError)

// ============================================================
// GET /api/dashboard/setup-status
//
// Returns the setup progress for the current user's account.
// Used by the setup checklist component.
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function GET() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Get the user's account
  const { data: profile } = await supabaseAdmin()
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile?.account_id) {
    return NextResponse.json({ items: [] })
  }

  const accountId = profile.account_id

  // Check WhatsApp config
  const { data: whatsappConfig } = await supabaseAdmin()
    .from('whatsapp_configs')
    .select('id')
    .eq('account_id', accountId)
    .maybeSingle()

  // Check contacts
  const { count: contactCount } = await supabaseAdmin()
    .from('contacts')
    .select('*', { count: 'exact', head: true })
    .eq('account_id', accountId)

  // Check team members (more than just the owner)
  const { count: memberCount } = await supabaseAdmin()
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('account_id', accountId)

  // Check automations
  const { count: automationCount } = await supabaseAdmin()
    .from('automations')
    .select('*', { count: 'exact', head: true })
    .eq('account_id', accountId)

  // Check broadcasts
  const { count: broadcastCount } = await supabaseAdmin()
    .from('broadcasts')
    .select('*', { count: 'exact', head: true })
    .eq('account_id', accountId)

  const items = [
    {
      id: 'whatsapp',
      label: 'Connect WhatsApp',
      description: 'Configure your WhatsApp Business API',
      href: '/settings?tab=whatsapp',
      completed: !!whatsappConfig,
      icon: 'MessageSquare',
    },
    {
      id: 'contacts',
      label: 'Add contacts',
      description: 'Import or add your first contacts',
      href: '/contacts',
      completed: (contactCount ?? 0) > 0,
      icon: 'Users',
    },
    {
      id: 'team',
      label: 'Invite your team',
      description: 'Add team members to collaborate',
      href: '/settings?tab=members',
      completed: (memberCount ?? 0) > 1,
      icon: 'Users',
    },
    {
      id: 'automation',
      label: 'Create automation',
      description: 'Set up your first automation workflow',
      href: '/automations/new',
      completed: (automationCount ?? 0) > 0,
      icon: 'Zap',
    },
    {
      id: 'broadcast',
      label: 'Send broadcast',
      description: 'Send your first message campaign',
      href: '/broadcasts/new',
      completed: (broadcastCount ?? 0) > 0,
      icon: 'Radio',
    },
  ]

  return NextResponse.json({ items })
}

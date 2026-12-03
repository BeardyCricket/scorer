import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const BASE_URL = 'https://scorer.beardycricket.com/accept.html'

function redirect(params: Record<string, string>): Response {
  const qs = new URLSearchParams(params).toString()
  return new Response(null, {
    status: 302,
    headers: { 'Location': `${BASE_URL}?${qs}` },
  })
}

serve(async (req: Request) => {
  const url   = new URL(req.url)
  const token = url.searchParams.get('token')

  if (!token) return redirect({ s: 'invalid' })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const { data: invite, error: fetchErr } = await supabase
    .from('challenge_invites')
    .select('*')
    .eq('token', token)
    .maybeSingle()

  if (fetchErr || !invite) return redirect({ s: 'invalid' })

  if (new Date(invite.expires_at) < new Date()) return redirect({ s: 'expired' })

  // Already used?
  if (invite.used_at) {
    if (invite.challenge_id) {
      const { data: ch } = await supabase
        .from('challenges')
        .select('challenge_type, opponent_name')
        .eq('id', invite.challenge_id)
        .maybeSingle()
      return redirect({ s: 'used', opp: ch?.opponent_name || '', type: ch?.challenge_type || '' })
    }
    return redirect({ s: 'used' })
  }

  // Player already accepted a different challenge for this match?
  const { data: existing } = await supabase
    .from('challenges')
    .select('challenge_type, opponent_name')
    .eq('match_date', invite.match_date)
    .eq('challenger_name', invite.player_name)
    .eq('status', 'accepted')
    .maybeSingle()

  if (existing) return redirect({ s: 'already' })

  // Create the challenge
  const { data: newChallenge, error: insertErr } = await supabase
    .from('challenges')
    .insert({
      match_date:      invite.match_date,
      venue_code:      invite.venue_code,
      challenger_name: invite.player_name,
      opponent_name:   invite.opponent_name,
      challenge_type:  invite.challenge_type,
      status:          'accepted',
    })
    .select()
    .single()

  if (insertErr) {
    console.error('Insert challenge error:', insertErr)
    return redirect({ s: 'err' })
  }

  await supabase
    .from('challenge_invites')
    .update({ used_at: new Date().toISOString(), challenge_id: newChallenge.id })
    .eq('token', token)

  await supabase
    .from('challenge_invites')
    .update({ used_at: new Date().toISOString() })
    .eq('player_name', invite.player_name)
    .eq('match_date', invite.match_date)
    .is('used_at', null)

  return redirect({ s: 'ok', opp: invite.opponent_name, type: invite.challenge_type })
})

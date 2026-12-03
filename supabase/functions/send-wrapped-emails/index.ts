import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
}

const LOGO_URL = 'https://raw.githubusercontent.com/BeardyCricket/scorer/main/icons/apple-touch-icon.png'
const WRAPPED_URL = 'https://scorer.beardycricket.com/wrapped.html'

function buildEmail(firstName: string, wrappedUrl: string = WRAPPED_URL): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4">
  <tr><td style="padding:24px 16px">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">

      <tr><td style="background:#1E5C34;border-radius:16px 16px 0 0;padding:28px 24px 24px;text-align:center">
        <img src="${LOGO_URL}" alt="Beardy Cricket" width="72" height="72" style="display:block;margin:0 auto 12px;border-radius:12px">
        <p style="font-size:13px;color:#A8C9B0;margin:0 0 6px;text-transform:uppercase;letter-spacing:2px;font-weight:700">2026</p>
        <p style="font-size:28px;font-weight:900;color:#F3EBD9;margin:0 0 2px;letter-spacing:-0.5px">Beardy Cricket</p>
        <p style="font-size:28px;font-weight:900;color:#D4A843;margin:0;letter-spacing:-0.5px">Wrapped</p>
      </td></tr>

      <tr><td style="background:#FFFDF8;border-radius:0 0 16px 16px;padding:24px">

        <p style="font-size:16px;font-weight:700;color:#1E3A28;margin:0 0 4px">Hi ${firstName}!</p>
        <p style="font-size:14px;color:#7A6A54;line-height:1.65;margin:0 0 12px">
          Your 2026 Beardy Cricket Wrapped is here &mdash; your year in cricket, by the numbers.
        </p>
        <p style="font-size:14px;color:#7A6A54;line-height:1.65;margin:0 0 24px">
          There&rsquo;s still time to change your 2026 stats! Come along to our final two matches of the year &mdash; <a href="https://www.beardycricket.com" style="color:#1E5C34;font-weight:600;text-decoration:none">www.beardycricket.com</a>
        </p>

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px">
          <tr>
            <td style="text-align:center">
              <a href="${wrappedUrl}" style="display:inline-block;background:#D4A843;color:#1E3A28;font-size:15px;font-weight:800;padding:14px 36px;border-radius:8px;text-decoration:none;letter-spacing:0.3px">See your Wrapped &rarr;</a>
            </td>
          </tr>
        </table>

        <div style="border-top:1px solid #DDD5C4;padding-top:16px;margin-top:4px">
          <p style="font-size:14px;color:#1E3A28;margin:0 0 4px">Thanks for a great year!</p>
          <p style="font-size:14px;color:#1E3A28;margin:0"><strong>Tom</strong></p>
        </div>

      </td></tr>

      <tr><td style="padding:16px;text-align:center">
        <p style="font-size:11px;color:#A89880;margin:0">Beardy Cricket &middot; <a href="${wrappedUrl}" style="color:#A89880">scorer.beardycricket.com/wrapped.html</a></p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const body = await req.json().catch(() => ({}))
  const testMode = body.test === true

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const resendKey = Deno.env.get('RESEND_API_KEY')
  if (!resendKey) return new Response(JSON.stringify({ ok: false, error: 'No RESEND_API_KEY' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  // Find players with ≥4 signups in 2026
  const { data: signups } = await supabase
    .from('match_signups')
    .select('email, canonical_name')
    .like('match_date', '2026-%')

  if (!signups?.length) {
    return new Response(JSON.stringify({ ok: true, sent: 0, skipped: 0 }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }

  // Count sessions per email
  const countByEmail: Record<string, { count: number; name: string }> = {}
  for (const s of signups) {
    if (!s.email) continue
    if (!countByEmail[s.email]) countByEmail[s.email] = { count: 0, name: s.canonical_name }
    countByEmail[s.email].count++
  }

  // Filter to ≥4 sessions
  const qualifying = Object.entries(countByEmail).filter(([, v]) => v.count >= 4)

  // Check they have active player_access accounts
  const emails = qualifying.map(([email]) => email)
  const { data: players } = await supabase
    .from('player_access')
    .select('email, player_name')
    .in('email', emails)
    .eq('is_active', true)

  const playerMap = new Map((players || []).map(p => [p.email, p.player_name]))

  let sent = 0, skipped = 0
  for (const [email, { name }] of qualifying) {
    if (!playerMap.has(email)) { skipped++; continue }
    if (testMode && email !== 'thomasretter@yahoo.co.uk') { skipped++; continue }
    const playerName = playerMap.get(email) || name || ''
    const firstName = playerName.split(' ')[0] || 'there'
    const playerUrl = `${WRAPPED_URL}?player=${encodeURIComponent(playerName)}`

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Beardy Cricket <beardy@beardycricket.com>',
        to: email,
        subject: `Your 2026 Beardy Cricket Wrapped is here 🏏`,
        html: buildEmail(firstName, playerUrl),
      }),
    })

    if (res.ok) { sent++; console.log(`Wrapped sent to ${email}`) }
    else { skipped++; console.error(`Failed for ${email}:`, await res.text()) }
  }

  return new Response(
    JSON.stringify({ ok: true, sent, skipped, total: qualifying.length }),
    { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  )
})

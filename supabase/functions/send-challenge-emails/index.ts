import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ── Challenge definitions (mirror stats.html) ─────────────────────────────
const CHALLENGE_DEFS: Record<string, { label: string; desc: string; higher: boolean }> = {
  sixes:      { label: 'Most sixes',          desc: 'batting', higher: true  },
  boundaries: { label: 'Most boundaries',     desc: 'batting', higher: true  },
  wickets:    { label: 'Most wickets taken',  desc: 'bowling', higher: true  },
  wides:      { label: 'Fewest wides bowled', desc: 'bowling', higher: false },
  economy:    { label: 'Best economy rate',   desc: 'bowling', higher: false },
}

interface Ball {
  facing?: string; bowling?: string; type: string
  run: number; legal: boolean; isRunout?: boolean
}
interface MatchRecord { history: Ball[] }

// ── Average helpers (identical logic to stats.html) ───────────────────────
function chalPlayerAvgRaw(name: string, type: string, matches: MatchRecord[]): number | null {
  const played = matches.filter(m => m.history.some(b => b.facing === name || b.bowling === name))
  if (!played.length) return null
  if (type === 'sixes')
    return played.reduce((s, m) => s + m.history.filter(b => b.facing === name && b.run === 6 && b.type === 'normal').length, 0) / played.length
  if (type === 'boundaries')
    return played.reduce((s, m) => s + m.history.filter(b => b.facing === name && (b.run === 4 || b.run === 6) && b.type === 'normal').length, 0) / played.length
  if (type === 'wickets')
    return played.reduce((s, m) => s + m.history.filter(b => b.bowling === name && b.type === 'wkt' && !b.isRunout).length, 0) / played.length
  if (type === 'wides') {
    const bm = played.filter(m => m.history.some(b => b.bowling === name))
    if (!bm.length) return null
    return bm.reduce((s, m) => s + m.history.filter(b => b.bowling === name && b.type === 'wide').length, 0) / bm.length
  }
  if (type === 'economy') {
    const legal = played.flatMap(m => m.history.filter(b => b.bowling === name && b.legal))
    if (legal.length < 6) return null
    return legal.reduce((s, b) => s + (b.run || 0), 0) / (legal.length / 6)
  }
  return null
}

function chalLeagueAvg(type: string, matches: MatchRecord[]): number | null {
  const names = [...new Set(matches.flatMap(m =>
    m.history.flatMap(b => [b.facing, b.bowling]).filter(Boolean),
  ))] as string[]
  const avgs = names.map(p => chalPlayerAvgRaw(p, type, matches)).filter(v => v !== null) as number[]
  if (!avgs.length) return null
  return avgs.reduce((s, v) => s + v, 0) / avgs.length
}

function chalPlayerAvg(name: string, type: string, matches: MatchRecord[]): number | null {
  const own = chalPlayerAvgRaw(name, type, matches)
  if (own !== null) return own
  return chalLeagueAvg(type, matches)
}

function chalFmtAvg(avg: number | null, type: string): string {
  if (avg === null) return 'First match'
  return type === 'economy' ? avg.toFixed(1) + ' econ' : avg.toFixed(1) + '/match'
}

interface ChalOption {
  type: string; label: string; desc: string; higher: boolean
  myAvg: number; oppName: string; oppAvg: number
  matchQuality: number; myIsNew: boolean
}

function generateOptions(playerName: string, others: string[], matches: MatchRecord[]): ChalOption[] {
  if (!others.length) return []
  const myIsNew = !matches.some(m => m.history.some(b => b.facing === playerName || b.bowling === playerName))
  const options: ChalOption[] = []
  for (const [type, cfg] of Object.entries(CHALLENGE_DEFS)) {
    const myAvg = chalPlayerAvg(playerName, type, matches)
    if (myAvg === null) continue
    let best: { name: string; avg: number } | null = null
    let bestDiff = Infinity
    for (const opp of others) {
      const oa = chalPlayerAvg(opp, type, matches)
      if (oa === null) continue
      const diff = Math.abs(myAvg - oa) / Math.max(myAvg, oa, 0.1)
      if (diff < bestDiff) { bestDiff = diff; best = { name: opp, avg: oa } }
    }
    if (best) options.push({ type, ...cfg, myAvg, oppName: best.name, oppAvg: best.avg, matchQuality: bestDiff, myIsNew })
  }
  const sorted = options.sort((a, b) => a.matchQuality - b.matchQuality)
  const result: ChalOption[] = []
  const usedOpps = new Set<string>()
  for (const opt of sorted) {
    if (result.length >= 3) break
    if (!usedOpps.has(opt.oppName)) { result.push(opt); usedOpps.add(opt.oppName) }
  }
  for (const opt of sorted) {
    if (result.length >= 3) break
    if (!result.includes(opt)) result.push(opt)
  }
  return result
}

// ── Email HTML ────────────────────────────────────────────────────────────
function buildEmail(
  playerName: string,
  matchDate: string,
  options: ChalOption[],
  tokens: string[],
  statsUrl: string,
  logoUrl: string,
): string {
  const dateLabel = new Date(matchDate + 'T12:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
  const fnBase = 'https://gdhqqcqzshvomnyfhsya.supabase.co/functions/v1/accept-challenge'

  // Forest green / cricket-ball red / warm brown — pulled from the logo
  const btnColors = ['#1E5C34', '#C83228', '#7A3A1E']

  const cards = options.map((opt, i) => `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;border-radius:12px;overflow:hidden;border:1px solid #DDD5C4;">
      <tr><td style="background:#FFFDF8;padding:16px 20px;">
        <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">${opt.desc}</p>
        <p style="font-size:16px;font-weight:800;color:#1E3A28;margin:0 0 12px">${opt.label}</p>
        <table width="100%" cellpadding="0" cellspacing="0"><tr>
          <td style="text-align:center;width:45%;background:#F3EBD9;border-radius:8px;padding:8px 4px">
            <p style="font-size:14px;font-weight:700;color:#1E3A28;margin:0 0 2px">${playerName}</p>
            <p style="font-size:11px;color:#7A6A54;margin:0">${opt.myIsNew ? 'First match' : chalFmtAvg(opt.myAvg, opt.type)}</p>
          </td>
          <td style="text-align:center;width:10%;font-size:13px;font-weight:800;color:#C83228">vs</td>
          <td style="text-align:center;width:45%;background:#F3EBD9;border-radius:8px;padding:8px 4px">
            <p style="font-size:14px;font-weight:700;color:#1E3A28;margin:0 0 2px">${opt.oppName}</p>
            <p style="font-size:11px;color:#7A6A54;margin:0">${chalFmtAvg(opt.oppAvg, opt.type)}</p>
          </td>
        </tr></table>
        <div style="text-align:center;margin-top:14px">
          <a href="${fnBase}?token=${tokens[i]}"
             style="display:inline-block;background:${btnColors[i]};color:#fff;font-size:14px;font-weight:700;padding:11px 32px;border-radius:8px;text-decoration:none;letter-spacing:0.2px">
            Accept this challenge
          </a>
        </div>
      </td></tr>
    </table>`).join('')

  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" alt="Beardy Cricket" width="80" height="80" style="display:block;margin:0 auto 12px;border-radius:12px">`
    : `<p style="font-size:32px;margin:0 0 8px">&#127951;</p>`

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Your match day challenges</title>
</head>
<body style="margin:0;padding:0;background:#EDE5D4;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td style="padding:24px 16px">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">

        <!-- Header -->
        <tr><td style="background:#1E5C34;border-radius:16px 16px 0 0;padding:28px 24px 24px;text-align:center">
          ${logoHtml}
          <p style="font-size:22px;font-weight:800;color:#F3EBD9;margin:0 0 2px;letter-spacing:-0.3px">Beardy Cricket</p>
          <p style="font-size:12px;color:#A8C9B0;margin:0 0 10px;text-transform:uppercase;letter-spacing:1px">Match Day Challenges</p>
          <p style="font-size:11px;color:#7EAD8A;margin:0">${dateLabel}</p>
        </td></tr>

        <!-- Body -->
        <tr><td style="background:#FFFDF8;border-radius:0 0 16px 16px;padding:24px">
          <p style="font-size:17px;font-weight:700;color:#1E3A28;margin:0 0 6px">Hey ${playerName}!</p>
          <p style="font-size:14px;color:#7A6A54;line-height:1.65;margin:0 0 20px">
            It&rsquo;s cricket day! At every match you can now select a mini-challenge against one other player.
            Here are your 3 challenge options for today&rsquo;s match. Pick one and lock it in before the first ball &mdash;
            if you succeed you&rsquo;ll get 3 points on our mini-challenge leaderboard, lose and your opponent gets 2 points.
            Just a bit of extra fun for the game, nothing too serious!
          </p>
          ${cards}
          <p style="font-size:12px;color:#A89880;margin:16px 0 0;text-align:center;line-height:1.6">
            You can&rsquo;t change your challenge once it&rsquo;s locked in.<br>
            Prefer to choose on your <a href="${statsUrl}" style="color:#1E5C34;text-decoration:none;font-weight:600">stats page</a>? That works too.
          </p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:20px 16px;text-align:center">
          <p style="font-size:11px;color:#A89880;margin:0">
            You&rsquo;re receiving this because you&rsquo;re signed up for today&rsquo;s match.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`
}

// ── Main handler ──────────────────────────────────────────────────────────
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const statsUrl  = Deno.env.get('STATS_URL')  || 'https://scorer.beardycricket.com/stats.html'
  const logoUrl   = Deno.env.get('LOGO_URL')   || 'https://www.beardycricket.com/wp-content/uploads/go-x/u/c933ac9f-3656-4e33-8b09-af22e1fab398/image-640x640.png'
  const testEmail = Deno.env.get('TEST_EMAIL') || null  // if set, only send to this address

  // UK date today
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
  console.log('Running challenge emails for:', today)

  // 1. Today's signups
  const { data: signups, error: signupsErr } = await supabase
    .from('match_signups')
    .select('canonical_name, email, match_date, venue_code')
    .eq('match_date', today)
    .neq('venue_code', 'CREDIT')

  if (signupsErr) return new Response(JSON.stringify({ error: signupsErr.message }), { status: 500 })
  if (!signups?.length) {
    console.log('No signups today')
    return new Response(JSON.stringify({ ok: true, sent: 0, reason: 'no signups today' }), { status: 200 })
  }

  // 2. All historical match data for computing averages
  const { data: scores, error: scoresErr } = await supabase
    .from('live_scores')
    .select('payload')
    .not('match_id', 'like', 'beardy-test-%')

  if (scoresErr) return new Response(JSON.stringify({ error: scoresErr.message }), { status: 500 })

  const allMatches: MatchRecord[] = (scores || [])
    .filter((r: any) => r.payload?.history?.length > 0 && r.payload?.status === 'finished')
    .map((r: any) => ({ history: r.payload.history as Ball[] }))

  // 3. Players who have already accepted a challenge for today (skip them)
  const { data: existing } = await supabase
    .from('challenges')
    .select('challenger_name, opponent_name')
    .eq('match_date', today)
    .eq('status', 'accepted')

  const alreadyAccepted = new Set<string>()
  for (const c of existing || []) {
    alreadyAccepted.add(c.challenger_name)
  }

  // 4. Players already emailed today (idempotency guard)
  const { data: sentInvites } = await supabase
    .from('challenge_invites')
    .select('player_name')
    .eq('match_date', today)

  const alreadySent = new Set<string>((sentInvites || []).map((r: any) => r.player_name))

  // 5. Batch-load emails from player_access
  const allNames = [...new Set((signups as any[]).map((s: any) => s.canonical_name).filter(Boolean))]
  const { data: accessRows } = await supabase
    .from('player_access')
    .select('player_name, email')
    .in('player_name', allNames)
    .eq('is_active', true)

  const emailByName = new Map<string, string>()
  for (const a of accessRows || []) emailByName.set(a.player_name, a.email)
  // Fill gaps from signup rows
  for (const s of signups as any[]) {
    if (s.email && s.canonical_name && !emailByName.has(s.canonical_name)) {
      emailByName.set(s.canonical_name, s.email)
    }
  }

  // 6. Group by match session
  const sessions = new Map<string, { matchDate: string; venueCode: string; names: string[] }>()
  for (const s of signups as any[]) {
    const key = `${s.match_date}|${s.venue_code}`
    if (!sessions.has(key)) sessions.set(key, { matchDate: s.match_date, venueCode: s.venue_code, names: [] })
    if (s.canonical_name && !sessions.get(key)!.names.includes(s.canonical_name)) {
      sessions.get(key)!.names.push(s.canonical_name)
    }
  }

  let sent = 0, skipped = 0

  for (const session of sessions.values()) {
    const { matchDate, venueCode, names } = session
    const expires = matchDate + 'T23:59:59Z'

    for (const playerName of names) {
      if (alreadyAccepted.has(playerName)) { console.log(`${playerName}: already accepted — skipping`); skipped++; continue }
      if (alreadySent.has(playerName))     { console.log(`${playerName}: already emailed — skipping`);  skipped++; continue }

      const email = emailByName.get(playerName)
      if (!email) { console.log(`${playerName}: no email found — skipping`); skipped++; continue }
      if (testEmail && email.toLowerCase() !== testEmail.toLowerCase()) { skipped++; continue }

      const others  = names.filter(n => n !== playerName)
      const options = generateOptions(playerName, others, allMatches)
      if (!options.length) { console.log(`${playerName}: no challenge options — skipping`); skipped++; continue }

      // Create invite tokens
      const tokens: string[] = []
      let allOk = true
      for (const opt of options) {
        const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '')
        const { error: ie } = await supabase.from('challenge_invites').insert({
          token, player_name: playerName, email,
          match_date: matchDate, venue_code: venueCode,
          challenge_type: opt.type, opponent_name: opt.oppName,
          my_avg: opt.myAvg, opp_avg: opt.oppAvg,
          expires_at: expires,
        })
        if (ie) { console.error(`Token insert failed for ${playerName}:`, ie.message); allOk = false; break }
        tokens.push(token)
      }
      if (!allOk) { skipped++; continue }

      if (!resendKey) {
        console.log(`No RESEND_API_KEY — would have emailed ${email}`)
        sent++ // count as sent for dry-run visibility
        continue
      }

      const subject = `Your match day challenges — ${new Date(matchDate + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Beardy Cricket <beardy@beardycricket.com>',
          to: email,
          subject,
          html: buildEmail(playerName, matchDate, options, tokens, statsUrl, logoUrl),
        }),
      })

      if (!res.ok) {
        console.error(`Email failed for ${email}:`, await res.text())
        skipped++
      } else {
        console.log(`Sent to ${email} (${playerName}): ${options.length} options`)
        sent++
      }
    }
  }

  return new Response(JSON.stringify({ ok: true, sent, skipped }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})

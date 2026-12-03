import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const STATS_FOR_BALLS_URL = 'https://beardy-cricket.sumupstore.com/products?category=9ef93c8f-d34d-44c9-873e-9b25e9865ffc'
const STATS_URL           = 'https://scorer.beardycricket.com/stats.html'
const LOGO_URL            = 'https://www.beardycricket.com/wp-content/uploads/go-x/u/c933ac9f-3656-4e33-8b09-af22e1fab398/image-640x640.png'

function ordinal(n: number): string {
  if (n === 1) return '1st'
  if (n === 2) return '2nd'
  if (n === 3) return '3rd'
  return `${n}th`
}

function positionColor(rank: number): string {
  if (rank === 1) return '#B8860B'  // gold
  if (rank === 2) return '#6B7A99'  // silver
  if (rank === 3) return '#8B4513'  // bronze
  return '#1A2744'                  // navy
}

function positionBg(rank: number): string {
  if (rank === 1) return '#FFF8E7'
  if (rank === 2) return '#F5F6F9'
  if (rank === 3) return '#FBF3EE'
  return '#F0F2F7'
}

function parseOvers(oversStr: string): number {
  if (!oversStr || oversStr === '0') return 0
  const parts = oversStr.split('.')
  return (parseInt(parts[0]) || 0) + (parseInt(parts[1]) || 0) / 6
}

const CHALLENGE_LABELS: Record<string, string> = {
  sixes:      'Most sixes',
  boundaries: 'Most boundaries',
  wickets:    'Most wickets taken',
  wides:      'Fewest wides bowled',
  economy:    'Best economy',
}

type ChalResult = {
  challenge_type: string
  opponent_name: string
  my_result: number | null
  opp_result: number | null
  won: boolean
  tied: boolean
  pts: number
  mine: true
} | {
  challenge_type: string
  challenger_name: string
  opponent_name: string
  challenger_result: number | null
  opponent_result: number | null
  winner_name: string
  mine: false
}

function buildEmail(
  playerName: string,
  partner: string,
  rank: number,
  numPairs: number,
  pairScore: number,
  pairBatScore: number,
  bat: { runs: number; balls: number; sr: string },
  bowl: { overs: string; runs: number; wickets: number } | null,
  matchDate: string,
  venueName: string,
  bookingUrl: string,
  challenges: ChalResult[],
): string {
  const dateLabel = new Date(matchDate + 'T12:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  const deckOvers = parseOvers(bowl?.overs || '0')
  const economy   = bowl && deckOvers > 0 ? (bowl.runs / deckOvers).toFixed(1) : null

  const batSection = `
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px">
      <tr>
        <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
          <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Runs scored</p>
          <p style="font-size:28px;font-weight:800;color:#1E3A28;margin:0">${bat.runs}</p>
        </td>
        <td style="width:12px"></td>
        <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
          <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Strike rate</p>
          <p style="font-size:28px;font-weight:800;color:#1E3A28;margin:0">${bat.sr !== '—' && bat.balls > 0 ? bat.sr : '—'}</p>
        </td>
      </tr>
    </table>`

  const bowlSection = bowl && deckOvers > 0 ? `
    <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:16px 0 8px">Bowling</p>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px">
      <tr>
        <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
          <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Wickets</p>
          <p style="font-size:28px;font-weight:800;color:#1E3A28;margin:0">${bowl.wickets}</p>
        </td>
        <td style="width:12px"></td>
        <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
          <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Runs conceded</p>
          <p style="font-size:28px;font-weight:800;color:#1E3A28;margin:0">${bowl.runs}</p>
        </td>
        <td style="width:12px"></td>
        <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
          <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Economy</p>
          <p style="font-size:28px;font-weight:800;color:#1E3A28;margin:0">${economy || '—'}</p>
        </td>
      </tr>
    </table>` : ''

  const renderMyChal = (c: Extract<ChalResult, { mine: true }>) => {
    const bg  = c.won ? '#F0FDF4' : c.tied ? '#FFFBEB' : '#FFF5F5'
    const bc  = c.won ? '#86EFAC' : c.tied ? '#FDE68A' : '#FCA5A5'
    const tc  = c.won ? '#166534' : c.tied ? '#92400E' : '#991B1B'
    const ico = c.won ? '&#9989;' : c.tied ? '&#129309;' : '&#10060;'
    const label = CHALLENGE_LABELS[c.challenge_type] || c.challenge_type
    return `<div style="background:${bg};border:1px solid ${bc};border-radius:10px;padding:10px 12px;margin-bottom:8px">
      <p style="font-size:12px;font-weight:700;color:${tc};margin:0 0 3px">${ico} ${c.won ? 'Won' : c.tied ? 'Tied' : 'Lost'} &middot; ${c.pts}pt${c.pts !== 1 ? 's' : ''}</p>
      <p style="font-size:13px;color:#1E3A28;margin:0 0 2px">${label} vs <strong>${c.opponent_name}</strong></p>
      <p style="font-size:12px;color:#7A6A54;margin:0">You: ${c.my_result ?? '&mdash;'} &middot; ${c.opponent_name}: ${c.opp_result ?? '&mdash;'}</p>
    </div>`
  }

  const renderOtherChal = (c: Extract<ChalResult, { mine: false }>) => {
    const label  = CHALLENGE_LABELS[c.challenge_type] || c.challenge_type
    const isTie  = c.winner_name === 'tie'
    const bg     = isTie ? '#FFFBEB' : '#F3EBD9'
    const bc     = isTie ? '#FDE68A' : '#DDD5C4'
    const winner = isTie ? '&mdash; Tied' : (c.winner_name || '&mdash;')
    return `<div style="background:${bg};border:1px solid ${bc};border-radius:10px;padding:9px 12px;margin-bottom:8px">
      <p style="font-size:10px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.6px;margin:0 0 4px">${label}</p>
      <table width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="font-size:13px;color:#1E3A28"><strong>${c.challenger_name}</strong> <span style="color:#7A6A54;font-size:12px">${c.challenger_result ?? '&mdash;'}</span> vs <strong>${c.opponent_name}</strong> <span style="color:#7A6A54;font-size:12px">${c.opponent_result ?? '&mdash;'}</span></td>
        <td style="font-size:11px;font-weight:700;color:#1E3A28;text-align:right;white-space:nowrap;padding-left:8px">${isTie ? '🤝 Tie' : winner}</td>
      </tr></table>
    </div>`
  }

  const myChals    = challenges.filter((c): c is Extract<ChalResult, { mine: true }>  => c.mine)
  const otherChals = challenges.filter((c): c is Extract<ChalResult, { mine: false }> => !c.mine)

  const chalSection = challenges.length > 0 ? `
    <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:16px 0 8px">&#127951; Challenges</p>
    ${myChals.length ? `<p style="font-size:10px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.6px;margin:0 0 6px">Your challenges</p>${myChals.map(renderMyChal).join('')}` : ''}
    ${otherChals.length ? `<p style="font-size:10px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.6px;margin:${myChals.length ? '10px' : '0'} 0 6px">Other challenges</p>${otherChals.map(renderOtherChal).join('')}` : ''}` : ''

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Match Summary — Beardy Cricket</title>
</head>
<body style="margin:0;padding:0;background:#EDE5D4;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td style="padding:24px 16px">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">

        <!-- Header -->
        <tr><td style="background:#1E5C34;border-radius:16px 16px 0 0;padding:28px 24px 24px;text-align:center">
          <img src="${LOGO_URL}" alt="Beardy Cricket" width="72" height="72"
               style="display:block;margin:0 auto 12px;border-radius:12px">
          <p style="font-size:22px;font-weight:800;color:#F3EBD9;margin:0 0 2px">Beardy Cricket</p>
          <p style="font-size:12px;color:#A8C9B0;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px">Match Summary</p>
          <p style="font-size:11px;color:#7EAD8A;margin:0">${dateLabel} &middot; ${venueName}</p>
        </td></tr>

        <!-- Body -->
        <tr><td style="background:#FFFDF8;border-radius:0 0 16px 16px;padding:24px">

          <p style="font-size:16px;font-weight:700;color:#1E3A28;margin:0 0 4px">Hey ${playerName}!</p>
          <p style="font-size:14px;color:#7A6A54;line-height:1.65;margin:0 0 20px">
            Thanks for playing Beardy Cricket, hope you enjoyed the match!
            Here&rsquo;s how you got on today.
          </p>

          <!-- Position -->
          <div style="text-align:center;background:${positionBg(rank)};border-radius:12px;padding:20px 16px;margin-bottom:16px;border:1px solid #DDD5C4">
            <p style="font-size:40px;font-weight:800;color:${positionColor(rank)};margin:0 0 2px;line-height:1">${ordinal(rank)}</p>
            <p style="font-size:13px;color:#7A6A54;margin:0 0 8px">of ${numPairs} pairs</p>
            <p style="font-size:14px;color:#1E3A28;margin:0 0 2px">with <strong>${partner}</strong></p>
            <p style="font-size:20px;font-weight:800;color:#1E3A28;margin:0">${pairScore} pts
              <span style="font-size:13px;font-weight:400;color:#7A6A54">(${pairBatScore} batting)</span>
            </p>
          </div>

          <!-- Batting -->
          <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 8px">Your batting</p>
          ${batSection}
          ${bowlSection}
          ${chalSection}

          <!-- CTA buttons -->
          <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px">
            <tr>
              <td style="padding-right:6px">
                <a href="${STATS_URL}"
                   style="display:block;text-align:center;background:#1E5C34;color:#fff;font-size:13px;font-weight:700;padding:11px 8px;border-radius:8px;text-decoration:none">
                  See more stats
                </a>
              </td>
              <td style="padding-left:6px">
                <a href="${bookingUrl}"
                   style="display:block;text-align:center;background:#C83228;color:#fff;font-size:13px;font-weight:700;padding:11px 8px;border-radius:8px;text-decoration:none">
                  Book your next match
                </a>
              </td>
            </tr>
          </table>

          <!-- Small print -->
          <div style="margin-top:24px;padding-top:16px;border-top:1px solid #DDD5C4">
            <p style="font-size:12px;color:#A89880;line-height:1.65;margin:0 0 12px">
              <strong style="color:#7A6A54">Haven&rsquo;t set up your stats login yet?</strong>
              Head to the <a href="${STATS_URL}" style="color:#1E5C34;text-decoration:none;font-weight:600">stats page</a>
              and click <em>Forgot my password</em> — you&rsquo;ll receive an email to set up your own password.
              Once in, you can see match by match scorecards and stats for every game you&rsquo;ve played.
            </p>
            <p style="font-size:12px;color:#A89880;line-height:1.65;margin:0 0 12px">
              Want ball-by-ball video clips and detailed personalised stats? Sign up for <strong style="color:#7A6A54">Stats for Balls</strong>.
            </p>
            <div style="text-align:center">
              <a href="${STATS_FOR_BALLS_URL}"
                 style="display:inline-block;background:#7A3A1E;color:#fff;font-size:13px;font-weight:700;padding:9px 24px;border-radius:8px;text-decoration:none">
                Purchase Stats for Balls
              </a>
            </div>
          </div>

        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:16px;text-align:center">
          <p style="font-size:11px;color:#A89880;margin:0">
            Beardy Cricket &middot; You&rsquo;re receiving this because you played in today&rsquo;s match.
          </p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`
}

// ── Main handler ──────────────────────────────────────────────────────────
serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  let body: any
  try { body = await req.json() } catch { return new Response('Invalid JSON', { status: 400 }) }

  let { match_id, match_date, venue_code, match_stats, exclude_players } = body
  const excludeSet = new Set<string>((exclude_players || []).map((n: string) => n.toLowerCase()))
  if (!match_id || !match_stats?.pairs?.length) {
    return new Response(JSON.stringify({ error: 'match_id and match_stats.pairs required' }), { status: 400 })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const resendKey = Deno.env.get('RESEND_API_KEY')

  // Fall back to updated_at date if match_date not stored in payload
  if (!match_date) {
    const { data: scoreRow } = await supabase
      .from('live_scores').select('updated_at,payload').eq('match_id', match_id).maybeSingle()
    if (scoreRow) {
      match_date = new Date(scoreRow.updated_at).toLocaleDateString('en-CA', { timeZone: 'Europe/London' })
      if (!venue_code) venue_code = scoreRow.payload?.venue_code || scoreRow.payload?.game_state?.venueCode || ''
    }
  }

  // Look up venue booking link
  const { data: venueRow } = await supabase
    .from('venue_links')
    .select('venue_name, booking_url')
    .eq('venue_code', (venue_code || '').toUpperCase())
    .maybeSingle()

  const venueName  = venueRow?.venue_name  || venue_code || 'Beardy Cricket'
  const bookingUrl = venueRow?.booking_url || 'https://beardy-cricket.sumupstore.com'

  // Sort pairs by total score desc, then by (bat_fours+bat_sixes) desc
  const sorted = [...match_stats.pairs].sort((a: any, b: any) => {
    if (b.total !== a.total) return b.total - a.total
    const bBnds = (b.bat_fours || 0) + (b.bat_sixes || 0)
    const aBnds = (a.bat_fours || 0) + (a.bat_sixes || 0)
    return bBnds - aBnds
  })

  const numPairs = sorted.length

  // Batch-load player emails
  const allNames = sorted.flatMap((p: any) => [
    ...(p.players_bat || []).map((x: any) => x.name),
    ...(p.players_bowl || []).map((x: any) => x.name),
  ]).filter(Boolean)
  const uniqueNames = [...new Set(allNames)] as string[]

  const { data: accessRows } = await supabase
    .from('player_access')
    .select('player_name, email')
    .in('player_name', uniqueNames)
    .eq('is_active', true)

  const emailByName = new Map<string, string>()
  for (const a of accessRows || []) emailByName.set(a.player_name, a.email)

  // Load completed challenges for this match date
  const { data: chalRows } = await supabase
    .from('challenges')
    .select('*')
    .eq('match_date', match_date)
    .eq('status', 'completed')

  const matchChallenges: any[] = chalRows || []

  let sent = 0, skipped = 0

  for (let pairIdx = 0; pairIdx < sorted.length; pairIdx++) {
    const pair     = sorted[pairIdx]
    const rank     = pairIdx + 1
    const players  = pair.players_bat || []

    for (const batPlayer of players) {
      const playerName = batPlayer.name
      if (!playerName) continue
      if (excludeSet.has(playerName.toLowerCase())) { console.log(`${playerName}: excluded — skipping`); skipped++; continue }

      const email = emailByName.get(playerName)
      if (!email) { console.log(`${playerName}: no email — skipping`); skipped++; continue }

      // Find partner
      const partner = players.find((p: any) => p.name !== playerName)?.name || ''

      // Batting stats
      const bat = {
        runs:  batPlayer.runs  || 0,
        balls: batPlayer.balls || 0,
        sr:    batPlayer.sr    || '—',
      }

      // Bowling stats
      const bowlData = (pair.players_bowl || []).find((p: any) => p.name === playerName)
      const bowl = bowlData && parseOvers(bowlData.overs || '0') > 0
        ? { overs: bowlData.overs, runs: bowlData.runs || 0, wickets: bowlData.wickets || 0 }
        : null

      // Challenge results — mine first, then all others
      const challenges: ChalResult[] = [
        ...matchChallenges
          .filter((c: any) => c.challenger_name === playerName || c.opponent_name === playerName)
          .map((c: any) => {
            const iAmChallenger = c.challenger_name === playerName
            const myResult      = iAmChallenger ? c.challenger_result : c.opponent_result
            const oppResult     = iAmChallenger ? c.opponent_result   : c.challenger_result
            const oppName       = iAmChallenger ? c.opponent_name     : c.challenger_name
            const iWon          = c.winner_name === playerName
            const isTied        = c.winner_name === 'tie'
            const pts           = isTied ? 1 : (iWon ? (iAmChallenger ? 3 : 2) : 0)
            return { mine: true as const, challenge_type: c.challenge_type, opponent_name: oppName, my_result: myResult, opp_result: oppResult, won: iWon, tied: isTied, pts }
          }),
        ...matchChallenges
          .filter((c: any) => c.challenger_name !== playerName && c.opponent_name !== playerName)
          .map((c: any) => ({
            mine: false as const,
            challenge_type: c.challenge_type,
            challenger_name: c.challenger_name,
            opponent_name: c.opponent_name,
            challenger_result: c.challenger_result,
            opponent_result: c.opponent_result,
            winner_name: c.winner_name,
          })),
      ]

      if (!resendKey) {
        console.log(`No RESEND_API_KEY — would email ${email} (${playerName}) rank ${rank}`)
        sent++
        continue
      }

      const subject = `Your match summary — ${new Date((match_date || '') + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`
      const html = buildEmail(playerName, partner, rank, numPairs, pair.total || 0, pair.bat_net || 0, bat, bowl, match_date || '', venueName, bookingUrl, challenges)

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'Beardy Cricket <beardy@beardycricket.com>',
          to: email,
          subject,
          html,
        }),
      })

      if (!res.ok) {
        console.error(`Email failed for ${email}:`, await res.text())
        skipped++
      } else {
        console.log(`Match summary sent to ${email} (${playerName}), rank ${rank}/${numPairs}`)
        sent++
      }
    }
  }

  return new Response(JSON.stringify({ ok: true, sent, skipped }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
})

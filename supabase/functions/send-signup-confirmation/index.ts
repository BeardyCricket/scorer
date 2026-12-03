import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const LOGO_URL        = 'https://www.beardycricket.com/wp-content/uploads/go-x/u/c933ac9f-3656-4e33-8b09-af22e1fab398/image-640x640.png'
const HOW_IT_WORKS_URL = 'https://www.beardycricket.com/how-it-works/'

type VenueConfig = {
  name: string
  address: string
  arriveTime: string
  startTime: string
  endTime: string
  details: string[]
  mapUrl: string
  mapAlt: string
}

const VENUE_DATA: Record<string, VenueConfig> = {
  WM: {
    name: 'Wimbledon College',
    address: 'Edge Hill, Wimbledon, London SW19 4NS',
    arriveTime: '7:10pm',
    startTime: '7:15pm',
    endTime: '8:15pm',
    details: [
      'See the map below for how to find the sports hall. The building has signage above the door for the <strong>Arrupe Hall</strong>.',
      'Free parking on site.',
      'Walkable from <strong>Wimbledon station</strong> (15 min) and <strong>Raynes Park station</strong> (10 min).',
    ],
    mapUrl: 'https://gdhqqcqzshvomnyfhsya.supabase.co/storage/v1/object/public/assets/Wimbledon%20College%20Map%202.png',
    mapAlt: 'Wimbledon College — Sports Hall is in the lower floor (Arrupe Hall area)',
  },
  TD: {
    name: 'Esher Sixth Form College',
    address: 'Weston Green Road, Thames Ditton KT7 0JB',
    arriveTime: '5:50pm',
    startTime: '6:00pm',
    endTime: '7:00pm',
    details: [
      "Once parked, use the <strong>side gate</strong> to enter — it'll be open.",
      'Free parking on site.',
      'Short walk from <strong>Thames Ditton station</strong>.',
    ],
    mapUrl: 'https://gdhqqcqzshvomnyfhsya.supabase.co/storage/v1/object/public/assets/Esher%20college%20map.png',
    mapAlt: 'Esher Sixth Form College — use the side gate entrance',
  },
}

const UNIVERSAL_EXTRAS = [
  'Photos and videos from the session may be shared on <strong>Beardy Cricket social media</strong>.',
  "If you've signed up for <strong>more than one space</strong>, drop me a message to let me know who else is coming.",
]

function formatHeaderDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })
}

function formatDayBox(dateStr: string): { day: string; date: string } {
  const d = new Date(dateStr + 'T12:00:00Z')
  return {
    day:  d.toLocaleDateString('en-GB', { weekday: 'long' }),
    date: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
  }
}

function buildEmail(firstName: string, venueCode: string, matchDate: string, sessionNote: string | null): string {
  const v         = VENUE_DATA[venueCode] || VENUE_DATA.WM
  const dateLabel = formatHeaderDate(matchDate)
  const { day, date } = formatDayBox(matchDate)

  const detailRows = v.details.map(d =>
    `<tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; ${d}</td></tr>`
  ).join('')

  const universalRows = UNIVERSAL_EXTRAS.map(e =>
    `<tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; ${e}</td></tr>`
  ).join('')

  const sessionNoteBlock = sessionNote ? `
    <div style="background:#F0F7F2;border:1px solid #A8C9B0;border-radius:10px;padding:12px 14px;margin-bottom:20px">
      <p style="font-size:13px;color:#1E3A28;line-height:1.65;margin:0;font-family:sans-serif">${sessionNote}</p>
    </div>` : ''

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4">
  <tr><td style="padding:24px 16px">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto">

      <tr><td style="background:#1E5C34;border-radius:16px 16px 0 0;padding:28px 24px 24px;text-align:center">
        <img src="${LOGO_URL}" alt="Beardy Cricket" width="72" height="72" style="display:block;margin:0 auto 12px;border-radius:12px">
        <p style="font-size:22px;font-weight:800;color:#F3EBD9;margin:0 0 2px">Beardy Cricket</p>
        <p style="font-size:12px;color:#A8C9B0;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px">Session Confirmed</p>
        <p style="font-size:11px;color:#7EAD8A;margin:0">${dateLabel} &middot; ${v.name}</p>
      </td></tr>

      <tr><td style="background:#FFFDF8;border-radius:0 0 16px 16px;padding:24px">

        <p style="font-size:16px;font-weight:700;color:#1E3A28;margin:0 0 4px">Hi ${firstName}!</p>
        <p style="font-size:14px;color:#7A6A54;line-height:1.65;margin:0 0 20px">
          You&rsquo;re all booked in &mdash; we&rsquo;re looking forward to it! Here&rsquo;s everything you need for the session.
        </p>

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:16px">
          <tr>
            <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
              <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 3px">Date</p>
              <p style="font-size:16px;font-weight:800;color:#1E3A28;margin:0 0 1px">${day}</p>
              <p style="font-size:12px;font-weight:600;color:#7A6A54;margin:0">${date}</p>
            </td>
            <td style="width:12px"></td>
            <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
              <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Arrive by</p>
              <p style="font-size:18px;font-weight:800;color:#1E3A28;margin:0">${v.arriveTime}</p>
            </td>
            <td style="width:12px"></td>
            <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
              <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Match</p>
              <p style="font-size:18px;font-weight:800;color:#1E3A28;margin:0">${v.startTime}&ndash;${v.endTime}</p>
            </td>
          </tr>
        </table>

        <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 6px">&#128205; Venue &amp; getting there</p>
        <div style="background:#F3EBD9;border-radius:10px;padding:12px 14px;margin-bottom:16px">
          <p style="font-size:13px;font-weight:700;color:#1E3A28;margin:0 0 2px">${v.name}</p>
          <p style="font-size:12px;color:#7A6A54;margin:0 0 10px">${v.address}</p>
          <table cellpadding="0" cellspacing="0">
            ${detailRows}
          </table>
        </div>

        <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 8px">&#127951; What to know</p>
        <div style="background:#F3EBD9;border-radius:10px;padding:12px 14px;margin-bottom:16px">
          <table cellpadding="0" cellspacing="0">
            <tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; <strong>All kit &amp; equipment provided</strong> &mdash; just wear something you can move in.</td></tr>
            <tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; New to Beardy Cricket? Read the <a href="${HOW_IT_WORKS_URL}" style="color:#1E5C34;font-weight:600;text-decoration:none">how it works guide</a>.</td></tr>
            ${universalRows}
          </table>
        </div>

        ${sessionNoteBlock}

        <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 8px">&#128506; Map</p>
        <div style="border-radius:10px;overflow:hidden;margin-bottom:20px;border:1px solid #DDD5C4">
          <img src="${v.mapUrl}" alt="${v.mapAlt}" width="100%" style="display:block;max-width:100%">
        </div>

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
          <tr>
            <td><a href="${HOW_IT_WORKS_URL}" style="display:block;text-align:center;background:#1E5C34;color:#fff;font-size:13px;font-weight:700;padding:12px 8px;border-radius:8px;text-decoration:none">How Beardy Cricket works &#8594;</a></td>
          </tr>
        </table>

        <div style="border-top:1px solid #DDD5C4;padding-top:16px">
          <p style="font-size:14px;color:#1E3A28;line-height:1.65;margin:0 0 8px">Looking forward to the match!</p>
          <p style="font-size:14px;color:#1E3A28;margin:0 0 16px"><strong>Tom</strong></p>
          <p style="font-size:12px;color:#A89880;line-height:1.65;margin:0">
            Any questions? Call or text <strong style="color:#7A6A54">07939 957017</strong>, or simply reply to this email.
          </p>
        </div>

      </td></tr>

      <tr><td style="padding:16px;text-align:center">
        <p style="font-size:11px;color:#A89880;margin:0">Beardy Cricket &middot; You&rsquo;re receiving this because you signed up for a session.</p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const resendKey   = Deno.env.get('RESEND_API_KEY')
  const supabase    = createClient(supabaseUrl, serviceKey)

  let body: any
  try {
    body = await req.json()
  } catch {
    return new Response('Invalid JSON', { status: 400, headers: corsHeaders })
  }

  const record = body.record
  if (!record) {
    return new Response('No record in payload', { status: 400, headers: corsHeaders })
  }

  const { canonical_name, email, venue_code, match_date } = record

  if (!email) {
    console.log(`No email for ${canonical_name} — skipping`)
    return new Response(JSON.stringify({ ok: true, skipped: 'no email' }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }

  const firstName = (canonical_name || 'there').split(' ')[0]
  const venueCode = (venue_code || '').toUpperCase()

  const { data: sessionRow } = await supabase
    .from('sessions')
    .select('session_note')
    .eq('venue_code', venueCode)
    .eq('match_date', match_date)
    .maybeSingle()

  const sessionNote: string | null = sessionRow?.session_note || null

  const dateFormatted = new Date((match_date || '') + 'T12:00:00Z')
    .toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

  const subject = `You're booked in — Beardy Cricket ${dateFormatted}`
  const html    = buildEmail(firstName, venueCode, match_date || '', sessionNote)

  if (!resendKey) {
    console.log(`No RESEND_API_KEY — would email ${email} (${canonical_name})`)
    return new Response(JSON.stringify({ ok: true, dry_run: true }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }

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
    const err = await res.text()
    console.error(`Signup confirmation failed for ${email}:`, err)
    return new Response(JSON.stringify({ ok: false, error: err }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }

  console.log(`Signup confirmation sent to ${email} (${canonical_name}) for ${match_date}`)
  return new Response(JSON.stringify({ ok: true, sent: email }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
})

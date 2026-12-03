import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import md5 from 'https://esm.sh/md5@2.3.0'

const LOGO_URL = 'https://www.beardycricket.com/wp-content/uploads/go-x/u/c933ac9f-3656-4e33-8b09-af22e1fab398/image-640x640.png'
const STATS_URL = 'https://scorer.beardycricket.com/stats.html'

function buildSfbEmail(firstName: string, months: number, expiryStr: string): string {
  const expiry = new Date(expiryStr + 'T12:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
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
        <p style="font-size:12px;color:#A8C9B0;margin:0;text-transform:uppercase;letter-spacing:1px">Stats for Balls</p>
      </td></tr>

      <tr><td style="background:#FFFDF8;border-radius:0 0 16px 16px;padding:24px">

        <p style="font-size:16px;font-weight:700;color:#1E3A28;margin:0 0 4px">Hi ${firstName}!</p>
        <p style="font-size:14px;color:#7A6A54;line-height:1.65;margin:0 0 20px">Your <strong>Stats for Balls</strong> subscription is now active &mdash; thanks for your support!</p>

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
          <tr>
            <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
              <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Subscription</p>
              <p style="font-size:18px;font-weight:800;color:#1E3A28;margin:0">${months} months</p>
            </td>
            <td style="width:12px"></td>
            <td style="text-align:center;background:#F3EBD9;border-radius:10px;padding:12px 8px">
              <p style="font-size:11px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 4px">Active until</p>
              <p style="font-size:14px;font-weight:800;color:#1E3A28;margin:0">${expiry}</p>
            </td>
          </tr>
        </table>

        <p style="font-size:12px;font-weight:700;color:#7A6A54;text-transform:uppercase;letter-spacing:0.8px;margin:0 0 8px">&#128274; Accessing your stats</p>
        <div style="background:#F3EBD9;border-radius:10px;padding:12px 14px;margin-bottom:20px">
          <table cellpadding="0" cellspacing="0">
            <tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; Go to <a href="${STATS_URL}" style="color:#1E5C34;font-weight:600;text-decoration:none">scorer.beardycricket.com/stats.html</a></td></tr>
            <tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; If you haven&rsquo;t set up your login yet, click <strong>Forgot password</strong> and enter this email address.</td></tr>
            <tr><td style="padding:4px 0 4px 8px;font-size:13px;color:#1E3A28;line-height:1.6">&#8226;&nbsp; You&rsquo;ll receive an email with a link to set your password &mdash; then log straight in.</td></tr>
          </table>
        </div>

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
          <tr>
            <td style="text-align:center">
              <a href="${STATS_URL}" style="display:inline-block;background:#1E5C34;color:#fff;font-size:14px;font-weight:700;padding:13px 32px;border-radius:8px;text-decoration:none">Go to your stats &rarr;</a>
            </td>
          </tr>
        </table>

        <div style="border-top:1px solid #DDD5C4;padding-top:16px">
          <p style="font-size:14px;color:#1E3A28;line-height:1.65;margin:0 0 8px">Thanks again!</p>
          <p style="font-size:14px;color:#1E3A28;margin:0 0 16px"><strong>Tom</strong></p>
          <p style="font-size:12px;color:#A89880;line-height:1.65;margin:0">Any questions? Call or text <strong style="color:#7A6A54">07939 957017</strong>, or simply reply to this email.</p>
        </div>

      </td></tr>

      <tr><td style="padding:16px;text-align:center">
        <p style="font-size:11px;color:#A89880;margin:0">Beardy Cricket &middot; <a href="${STATS_URL}" style="color:#A89880">scorer.beardycricket.com/stats.html</a></p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`
}

// ── Month lookup ──────────────────────────────────────────────────────────────
const MONTHS: Record<string, number> = {
  january:1, february:2, march:3, april:4, may:5, june:6,
  july:7, august:8, september:9, october:10, november:11, december:12,
}

// ── Parse "TD010 - Friday 4th December 5:50-7pm (Esher...)" ──────────────────
function parseProductName(raw: string): { matchDate: string | null; venueCode: string | null } {
  const venueMatch = raw.match(/^([A-Z]+)\d+/i)
  const venueCode = venueMatch ? venueMatch[1].toUpperCase() : null

  const dayMatch = raw.match(/\b(\d{1,2})(?:st|nd|rd|th)\b/i)
  const day = dayMatch ? parseInt(dayMatch[1], 10) : null

  const monthMatch = raw.match(
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/i,
  )
  const month = monthMatch ? MONTHS[monthMatch[1].toLowerCase()] : null

  if (!day || !month) return { matchDate: null, venueCode }

  const now = new Date()
  let year = now.getFullYear()
  const candidate = new Date(year, month - 1, day)
  if (candidate.getTime() < now.getTime() - 14 * 24 * 60 * 60 * 1000) year++

  const matchDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return { matchDate, venueCode }
}

// ── Mailchimp ─────────────────────────────────────────────────────────────────
const MC_LIST_ID = '11bfd4e8ec'
const MC_DC      = 'us1'

async function tagInMailchimp(email: string, name: string, tag: string): Promise<void> {
  const apiKey = Deno.env.get('MAILCHIMP_API_KEY')
  if (!apiKey) { console.log('No MAILCHIMP_API_KEY — skipping'); return }

  const hash   = md5(email.toLowerCase())
  const base   = `https://${MC_DC}.api.mailchimp.com/3.0/lists/${MC_LIST_ID}`
  const auth   = 'Basic ' + btoa(`anystring:${apiKey}`)
  const headers = { 'Authorization': auth, 'Content-Type': 'application/json' }

  const parts  = name.trim().split(/\s+/)
  const fname  = parts[0] ?? ''
  const lname  = parts.slice(1).join(' ')

  const subRes = await fetch(`${base}/members/${hash}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      email_address: email,
      status_if_new: 'subscribed',
      merge_fields: { FNAME: fname, LNAME: lname },
    }),
  })
  if (!subRes.ok) {
    console.error('Mailchimp upsert failed:', await subRes.text())
    return
  }

  const tagRes = await fetch(`${base}/members/${hash}/tags`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ tags: [{ name: tag, status: 'active' }] }),
  })
  if (!tagRes.ok) {
    console.error('Mailchimp tag failed:', await tagRes.text())
  } else {
    console.log(`Mailchimp: ${email} tagged "${tag}"`)
  }
}

// ── Main handler ──────────────────────────────────────────────────────────────
serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  let body: any
  try {
    body = await req.json()
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  console.log('Webhook received:', JSON.stringify(body))

  let email: string
  let rawName: string
  let orderId: string

  // Each entry in this array becomes one match_signups row
  interface ProductEntry { productName: string; quantity: number; orderKey: string }
  const products: ProductEntry[] = []

  if (body._source === 'make_email') {
    const html: string = body.html ?? ''
    const subject: string = body.subject ?? ''

    const emailMatch = html.match(/href="mailto:([^"]+)"/i)
                    || html.match(/\b([a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,})\b/)
    email = emailMatch ? emailMatch[1].toLowerCase().trim() : ''

    const nameMatch = html.match(/\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2}\s+([^<\n\r]+)/)
    rawName = nameMatch ? nameMatch[1].trim() : ''

    const orderMatch = subject.match(/#(\d+)/)
    orderId = orderMatch ? orderMatch[1] : ''

    // Find all product lines — "N × CODE - Day Nth Month..." or plain "CODE - Day Nth Month..."
    const qtyProductRe = /\b(\d+)\s*[×x]\s*([A-Z]{2,}\d+\s*-\s*[A-Za-z]+ \d{1,2}(?:st|nd|rd|th) [A-Za-z]+[^<\n\r]{0,80})/gi
    const plainProductRe = /([A-Z]{2,}\d+\s*-\s*[A-Za-z]+ \d{1,2}(?:st|nd|rd|th) [A-Za-z]+[^<\n\r]{0,80})/gi

    const qtyMatches = [...html.matchAll(qtyProductRe)]
    if (qtyMatches.length) {
      qtyMatches.forEach((m, i) => {
        products.push({
          productName: m[2].trim(),
          quantity:    Math.max(1, parseInt(m[1], 10)),
          orderKey:    i === 0 ? orderId : `${orderId}-${i}`,
        })
      })
    } else {
      const plainMatches = [...html.matchAll(plainProductRe)]
      if (plainMatches.length) {
        plainMatches.forEach((m, i) => {
          products.push({ productName: m[1].trim(), quantity: 1, orderKey: i === 0 ? orderId : `${orderId}-${i}` })
        })
      } else if (/stats\s+for\s+balls/i.test(html)) {
        const monthMatch = html.match(/(\d+)\s*month/i)
        const months = monthMatch ? parseInt(monthMatch[1]) : 0
        products.push({ productName: `Stats for balls - ${months} months`, quantity: 1, orderKey: orderId })
      } else {
        products.push({ productName: '', quantity: 1, orderKey: orderId })
      }
    }
  } else {
    const status = (body.status || '').toUpperCase()
    if (status !== 'PAID' && status !== 'SUCCESSFUL') {
      console.log('Skipping non-successful status:', status)
      return new Response('Ignored', { status: 200 })
    }

    email = (
      body.personal_details?.email ??
      body.customer?.email ??
      body.buyer_email ??
      ''
    ).toLowerCase().trim()

    rawName = (
      body.personal_details
        ? `${body.personal_details.first_name ?? ''} ${body.personal_details.last_name ?? ''}`.trim()
        : (body.customer?.name ?? body.buyer_name ?? '')
    ).trim()

    orderId = String(body.id ?? body.transaction_id ?? body.checkout_id ?? '')

    const items: any[] = body.products ?? body.items ?? body.line_items ?? []
    if (items.length) {
      items.forEach((item, i) => {
        products.push({
          productName: (item.name ?? item.description ?? '').trim(),
          quantity:    Math.max(1, parseInt(String(item.quantity ?? 1), 10)),
          orderKey:    i === 0 ? orderId : `${orderId}-${i}`,
        })
      })
    } else {
      products.push({
        productName: (body.description ?? body.checkout_reference ?? '').trim(),
        quantity:    1,
        orderKey:    orderId,
      })
    }
  }

  if (!email) {
    console.log('No email in payload — cannot process')
    return new Response('OK', { status: 200 })
  }

  // ── Supabase ──────────────────────────────────────────────────────────────
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // Resolve canonical name (once per order, not per product)
  let canonicalName = rawName
  const { data: player } = await supabase
    .from('player_access')
    .select('player_name')
    .eq('email', email)
    .eq('is_active', true)
    .maybeSingle()

  if (player?.player_name) {
    canonicalName = player.player_name
    console.log(`Email match: ${email} → ${canonicalName}`)
  } else {
    const { error: authErr } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      password: crypto.randomUUID(),
    })
    if (authErr && !authErr.message.includes('already registered')) {
      console.log(`Could not create auth account for ${email}:`, authErr.message)
    }
    const { error: insertErr } = await supabase
      .from('player_access')
      .insert({ player_name: rawName, email, is_active: true })
    if (insertErr) {
      console.log(`Could not auto-create player_access for ${email}:`, insertErr.message)
    } else {
      console.log(`Auto-created stats account: ${rawName} (${email})`)
    }
    canonicalName = rawName
  }

  // ── Store each product as a separate signup row ───────────────────────────
  for (const product of products) {

    // ── Stats for Balls subscription ───────────────────────────────────────
    const sfbMonthMatch = product.productName.match(/stats\s+for\s+balls\s*-\s*(\d+)\s*months?/i)
    if (sfbMonthMatch) {
      const months = parseInt(sfbMonthMatch[1])
      if (months > 0) {
        const { data: existing } = await supabase
          .from('player_access')
          .select('premium_until, is_premium')
          .eq('email', email)
          .maybeSingle()

        const now = new Date()
        const currentExpiry = existing?.premium_until ? new Date(existing.premium_until + 'T00:00:00Z') : null
        const baseDate = (currentExpiry && currentExpiry > now) ? currentExpiry : now
        const newExpiry = new Date(baseDate)
        newExpiry.setMonth(newExpiry.getMonth() + months)
        const newExpiryStr = newExpiry.toISOString().slice(0, 10)

        const { error: premErr } = await supabase
          .from('player_access')
          .update({ is_premium: true, premium_until: newExpiryStr })
          .eq('email', email)

        if (premErr) {
          console.error('Failed to update premium for', email, premErr)
        } else {
          console.log(`Premium set for ${email}: ${months} months → expires ${newExpiryStr}`)
          const resendKey = Deno.env.get('RESEND_API_KEY')
          if (resendKey) {
            const firstName = canonicalName.split(' ')[0]
            const sfbRes = await fetch('https://api.resend.com/emails', {
              method: 'POST',
              headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                from: 'Beardy Cricket <beardy@beardycricket.com>',
                to: email,
                subject: `Your Stats for Balls subscription is active`,
                html: buildSfbEmail(firstName, months, newExpiryStr),
              }),
            })
            if (!sfbRes.ok) console.error('SFB email failed:', await sfbRes.text())
            else console.log(`SFB confirmation sent to ${email}`)
          }
        }
      }
      continue
    }

    // ── Match signup ───────────────────────────────────────────────────────
    const { matchDate, venueCode } = parseProductName(product.productName)

    if (!matchDate) {
      console.log('Could not parse match date from:', product.productName)
    }

    const { error } = await supabase
      .from('match_signups')
      .upsert(
        {
          order_id:       product.orderKey || null,
          match_date:     matchDate,
          venue_code:     venueCode,
          canonical_name: canonicalName,
          raw_name:       rawName,
          email,
          product_name:   product.productName,
          quantity:       product.quantity,
        },
        { onConflict: 'order_id', ignoreDuplicates: false },
      )

    if (error) {
      console.error('Supabase insert error:', error)
    } else {
      console.log(`Signup stored: ${canonicalName} → ${matchDate} [${venueCode}]`)
    }

    // ── Mailchimp tag per session ──────────────────────────────────────────
    const productCode = product.productName.match(/^([A-Z]{2,}\d+)/i)?.[1]?.toUpperCase()
    if (productCode) {
      await tagInMailchimp(email, rawName, productCode)
    }
  }

  return new Response('OK', { status: 200 })
})

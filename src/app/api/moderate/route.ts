import { NextRequest, NextResponse } from 'next/server'
import { logModeration } from '../_lib/modlog'
import { sessionUser } from '../_lib/session'
import { issueApproval } from '../_lib/approval'

export async function POST(request: NextRequest) {
  let submitted: any = {}
  try {
    const { title, description, category, price } = await request.json()
    submitted = { title, description, category, price: price == null ? '' : String(price) }

    const prompt = `You are a content moderator for Ethiofy, Ethiopia's #1 marketplace. 
Analyze this listing and determine if it should be approved or rejected.

Listing Details:
- Title: ${title}
- Category: ${category}  
- Price: ${price}
- Description: ${description}

Reject if the listing contains ANY of the following:
1. Weapons, firearms, ammunition
2. Drugs, narcotics, illegal substances
3. Explicit or adult content
4. Scam indicators (unrealistic prices, requests for upfront payment, lottery wins)
5. Stolen goods
6. Human trafficking or exploitation
7. Hate speech or discriminatory content
8. Counterfeit or fake branded goods
9. Protected wildlife or illegal animal trade
10. Political propaganda

Respond in JSON format only:
{
  "approved": true/false,
  "reason": "brief explanation",
  "risk_level": "low/medium/high",
  "flags": ["list of specific concerns if any"]
}`

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 2000,
        messages: [{ role: 'user', content: prompt }]
      })
    })

    const data = await response.json()
    const text: string = Array.isArray(data?.content) ? (data.content.find((b: any) => b?.type === 'text' && b.text)?.text || '') : ''
    if (!response.ok || !text) {
      const shape = Array.isArray(data?.content) ? data.content.map((b: any) => b?.type).join(',') : 'none'
      throw new Error(`AI service ${response.status}: ${data?.error?.type || 'no_text'} - ${data?.error?.message || `stop=${data?.stop_reason} blocks=${shape}`}`)
    }
    const cleaned = text.replace(/```json|```/g, '').trim()
    const result = JSON.parse((cleaned.match(/\{[\s\S]*\}/) || [cleaned])[0])

    const user = await sessionUser()
    await logModeration({ source: 'text', approved: result.approved === true, reason: result.reason, risk_level: result.risk_level, flags: result.flags, user_id: user?.id || null, ...submitted })
    // A signed approval, valid only for this exact text and this user, is required to save the listing.
    const approval = result.approved === true && user ? issueApproval(user.id, { title, description, category, price }) : null
    return NextResponse.json({ ...result, approval })
  } catch (error) {
    console.error('Moderation error:', error)
    await logModeration({ source: 'text', approved: false, reason: 'Automatic check could not run. Listing was not published. Cause: ' + String((error as any)?.message || error).slice(0, 400), risk_level: 'high', flags: ['moderation_error'], ...submitted })
    return NextResponse.json({ approved: false, reason: 'We could not verify this listing right now. Please try posting again in a few minutes.', risk_level: 'high', flags: ['moderation_error'] })
  }
}

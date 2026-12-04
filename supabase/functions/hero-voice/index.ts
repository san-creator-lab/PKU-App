// Supabase Edge Function: hero-voice
//
// Synthesizes Dutch comic-hero speech via ElevenLabs (`eleven_flash_v2_5`) so
// families running on Supabase can keep `ELEVENLABS_API_KEY` purely server-side.
//
// Activate:
//   npx supabase secrets set ELEVENLABS_API_KEY=sk_...
//   npx supabase functions deploy hero-voice
//   # and set VITE_VOICE_PROVIDER=supabase in .env

const DEFAULT_VOICE_ID = 'SFlhmoT9q6x81D3fl3dp' // Daan — energetic native Dutch hero
const MODEL_ID = 'eleven_flash_v2_5'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  if (req.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405)
  }

  const apiKey = Deno.env.get('ELEVENLABS_API_KEY')
  if (!apiKey) {
    return json({ error: 'missing_elevenlabs_api_key' }, 500)
  }

  let text = ''
  let voiceId = DEFAULT_VOICE_ID
  try {
    const body = await req.json()
    text = String(body.text ?? '').trim().slice(0, 280)
    if (typeof body.voice_id === 'string' && /^[A-Za-z0-9]{10,40}$/.test(body.voice_id)) {
      voiceId = body.voice_id
    }
    if (!text) throw new Error('empty_text')
  } catch {
    return json({ error: 'invalid_request' }, 400)
  }

  const upstream = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId,
    )}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text,
        model_id: MODEL_ID,
        language_code: 'nl',
        voice_settings: {
          stability: 0.38,
          similarity_boost: 0.82,
          style: 0.55,
          use_speaker_boost: true,
        },
      }),
    },
  )

  if (!upstream.ok) {
    return json({ error: 'elevenlabs_upstream_error', status: upstream.status }, 502)
  }

  const audioBuffer = await upstream.arrayBuffer()
  return new Response(audioBuffer, {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'public, max-age=86400',
    },
  })
})

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Shared password gate in front of the static demo, adapted from phoenix's gate.
// The password lives only in the SITE_PASSWORD Worker secret. Changing it signs everyone out.

const COOKIE = 'fdic_sr_pass'
const UNLOCK = '/__unlock'
const DAYS = 30
const OPEN = [/^\/robots\.txt$/]

const enc = new TextEncoder()

async function hmac(secret, message) {
	const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
	return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)))
}

function b64url(bytes) {
	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '')
}

// Compares fixed-length digests, so the time taken never depends on how much of the input matched.
function sameBytes(a, b) {
	if (a.length !== b.length) return false
	let diff = 0
	for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
	return diff === 0
}

async function token(secret, expires) {
	return `${expires}.${b64url(await hmac(secret, `fdic-secondary-review|${expires}`))}`
}

async function hasPass(request, secret) {
	const cookie = request.headers.get('Cookie') || ''
	const value = cookie
		.split(/;\s*/)
		.find((c) => c.startsWith(`${COOKIE}=`))
		?.slice(COOKIE.length + 1)
	const expires = Number(value?.split('.')[0])
	if (!value || !(expires > Date.now() / 1000)) return false
	return sameBytes(enc.encode(value), enc.encode(await token(secret, expires)))
}

// Only same-site paths, so the form cannot be used to bounce visitors to another site.
function safeNext(value) {
	const next = String(value ?? '')
	return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/'
}

function escapeHtml(value) {
	return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

const HEADERS = {
	'Content-Type': 'text/html; charset=utf-8',
	'Cache-Control': 'private, no-store',
	'X-Robots-Tag': 'noindex, nofollow',
	'Referrer-Policy': 'no-referrer',
	'X-Content-Type-Options': 'nosniff',
	'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
}

function page(status, { error = '', closed = false, next = '/' } = {}) {
	const body = closed
		? `<h1>This site isn't open yet.</h1><p>Check back soon.</p>`
		: `<h1>Enter password</h1>
      <form method="post" action="${UNLOCK}">
        <input type="hidden" name="next" value="${escapeHtml(next)}">
        <label for="pw">Password</label>
        <input id="pw" name="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required autofocus${error ? ' aria-invalid="true" aria-describedby="err"' : ''}>
        ${error ? `<p id="err" class="error" role="alert">${error}</p>` : ''}
        <button type="submit">Continue</button>
      </form>`
	return new Response(
		`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Kaizen</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; background: #FFFFFF; color: #161616; }
  body { font: 400 18px/1.45 "Suisse Int'l", "Helvetica Neue", Helvetica, Arial, sans-serif; border-top: 2px solid #FC6242; min-height: 100vh; }
  main { max-width: 520px; padding: 64px 24px; margin: 0 auto; }
  h1 { font-weight: 600; font-size: 36px; line-height: 1.1; letter-spacing: -0.03em; margin: 0 0 40px; }
  label, button { font: 400 12px/1 "Suisse Int'l Mono", ui-monospace, Menlo, monospace; letter-spacing: 0.08em; text-transform: uppercase; }
  label { display: block; color: #646464; margin-bottom: 12px; }
  input { width: 100%; font: inherit; font-size: 20px; color: #161616; background: #F4F4F4; border: 0; border-radius: 0; box-shadow: inset 0 -1px 0 #161616; padding: 14px 16px; min-height: 52px; }
  input:focus { outline: 2px solid #161616; outline-offset: 2px; }
  input[aria-invalid="true"] { box-shadow: inset 0 -2px 0 #FB4938; }
  .error { margin: 12px 0 0; font-size: 16px; }
  button { margin-top: 24px; width: 100%; min-height: 52px; color: #FFFFFF; background: #161616; border: 0; border-radius: 0; cursor: pointer; }
  button:hover { background: #333333; }
  button:focus-visible { outline: 2px solid #FC6242; outline-offset: 2px; }
</style>
</head>
<body>
<main>
  ${body}
</main>
</body>
</html>`,
		{ status, headers: HEADERS },
	)
}

// Returns a response when the visitor has not unlocked the site, or null to let the request through.
async function gate(request, env, url) {
	if (OPEN.some((re) => re.test(url.pathname))) return null

	const secret = env.SITE_PASSWORD
	// Fail closed: no secret means nobody gets in, never everybody.
	if (!secret) return page(503, { closed: true })

	if (url.pathname === UNLOCK) {
		if (request.method !== 'POST') return Response.redirect(`${url.origin}/`, 303)
		const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
		const { success } = await env.UNLOCK_LIMIT.limit({ key: ip })
		const form = await request.formData().catch(() => null)
		const next = safeNext(form?.get('next'))
		if (!success) return page(429, { error: 'Too many tries. Wait a minute, then try again.', next })
		const guess = String(form?.get('password') ?? '').trim()
		const ok = guess !== '' && sameBytes(await hmac(secret, `pw|${guess}`), await hmac(secret, `pw|${secret}`))
		if (!ok) return page(401, { error: "That password didn't work.", next })

		const expires = Math.floor(Date.now() / 1000) + DAYS * 86400
		return new Response(null, {
			status: 303,
			headers: {
				'Location': next,
				'Cache-Control': 'no-store',
				'Set-Cookie': `${COOKIE}=${await token(secret, expires)}; Max-Age=${DAYS * 86400}; Path=/; HttpOnly; Secure; SameSite=Lax`,
			},
		})
	}

	if (await hasPass(request, secret)) return null
	return page(401, { next: `${url.pathname}${url.search}` })
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url)
		const blocked = await gate(request, env, url)
		if (blocked) return blocked

		const assets = await env.ASSETS.fetch(request)
		const res = new Response(assets.body, assets)
		// Shared caches must never keep a page that sits behind the password.
		res.headers.set('Cache-Control', 'private, no-cache')
		res.headers.set('X-Robots-Tag', 'noindex, nofollow')
		return res
	},
}

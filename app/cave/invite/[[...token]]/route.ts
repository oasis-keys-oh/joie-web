// Cavé invite landing page: /cave/invite/<token>
// For people who tap an invite link without the app installed.
//
// A route handler rather than a page, on purpose: no React layout, no service
// worker registration, no scripts or assets from anywhere. The token is a
// credential, so it is only echoed back into this response. Never log it.

import { createHash } from 'node:crypto'

export const dynamic = 'force-dynamic'

const APP_STORE_URL = 'https://apps.apple.com/us/app/id6762651533'
// The app's own scheme: Safari keeps a same-domain https link in the browser.
const APP_INVITE = 'cave://invite/'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// The only script on the page. It reveals the copy button, so that without
// JavaScript there is no button that does nothing.
const SCRIPT = `(function () {
  var button = document.getElementById('copy')
  var code = document.getElementById('code')
  var status = document.getElementById('status')
  if (!button || !code) return
  function failed() {
    var range = document.createRange()
    range.selectNodeContents(code)
    var selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    status.textContent = 'Press and hold the code to copy it.'
  }
  button.hidden = false
  button.addEventListener('click', function () {
    if (!navigator.clipboard) return failed()
    navigator.clipboard.writeText(code.textContent).then(function () {
      status.textContent = 'Invite code copied.'
    }, failed)
  })
})()`

const STYLE = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html { background: #2a0008; color-scheme: dark; -webkit-text-size-adjust: 100%; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #e8e0d0; line-height: 1.6;
    min-height: 100vh; min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; padding: max(32px, env(safe-area-inset-top)) 24px max(32px, env(safe-area-inset-bottom));
    background: radial-gradient(ellipse at 50% 45%, rgba(201,168,76,0.10) 0%, transparent 70%); }
  main { width: 100%; max-width: 400px; }
  .logo { font-size: 1rem; font-weight: 700; color: #c9a84c; letter-spacing: 0.25em; margin-bottom: 32px; }
  h1 { font-size: clamp(1.9rem, 8.5vw, 2.6rem); font-weight: 300; letter-spacing: -0.02em; line-height: 1.2; margin-bottom: 32px; text-wrap: balance; }
  p { font-size: 0.95rem; color: #c8bda8; }
  a { color: #c9a84c; }
  a:focus-visible, button:focus-visible { outline: 2px solid #e8e0d0; outline-offset: 3px; }
  .primary { display: flex; align-items: center; justify-content: center; min-height: 52px; border-radius: 50px;
    background: #c9a84c; color: #2a0008; font-size: 1.05rem; font-weight: 600; text-decoration: none; }
  .open { margin-top: 24px; }
  .open a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; }
  .invite { margin-top: 20px; padding-top: 24px; border-top: 1px solid rgba(201,168,76,0.25); }
  code { display: block; margin: 12px 0; padding: 12px; border: 1px solid rgba(201,168,76,0.35); border-radius: 10px;
    font: 0.9rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; color: #e8e0d0; overflow-wrap: anywhere;
    -webkit-user-select: all; user-select: all; }
  button { min-width: 160px; min-height: 44px; padding: 0 28px; border: 1px solid #c9a84c; border-radius: 50px;
    background: transparent; color: #e8e0d0; font: inherit; font-size: 0.95rem; cursor: pointer; }
  button[hidden] { display: none; }
  #status { min-height: 1.6em; margin-top: 8px; }
`

const sha256 = (s: string) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`

// Nothing may be loaded or sent, including anything a proxy might inject.
const CSP = [
  "default-src 'none'",
  `style-src ${sha256(STYLE)}`,
  `script-src ${sha256(SCRIPT)}`,
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

function page(body: string, script: boolean): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#2a0008">
<title>Cavé invitation</title>
<style>${STYLE}</style>
</head>
<body>
<main>
<p class="logo">CAVÉ</p>
${body}
</main>${script ? `\n<script>${SCRIPT}</script>` : ''}
</body>
</html>
`
}

function invite(token: string): string {
  return page(
    `<h1>You’re invited to a cellar on Cavé.</h1>
<a class="primary" href="${APP_STORE_URL}" rel="noreferrer">Get Cavé</a>
<div class="open">
<p>Already have it, or just installed it?</p>
<p><a href="${APP_INVITE}${token}">Open the invite</a></p>
<p>Nothing opened? Copy the code, then choose I have an invite in Cavé.</p>
</div>
<div class="invite">
<p>Or copy your invite code</p>
<code id="code">${token}</code>
<button id="copy" type="button" hidden>Copy code</button>
<p id="status" role="status"></p>
</div>`,
    true,
  )
}

const INVALID = page(
  `<h1>This invite link isn’t valid.</h1>
<p>Part of it may be missing. Ask the person who sent it to share it again.</p>
<div class="open">
<p><a href="${APP_STORE_URL}" rel="noreferrer">Get Cavé on the App Store</a></p>
</div>`,
  false,
)

export function GET(_request: Request, { params }: { params: { token?: string[] } }) {
  const segments = params.token ?? []
  const token = segments.length === 1 && UUID.test(segments[0]) ? segments[0].toLowerCase() : null

  return new Response(token ? invite(token) : INVALID, {
    status: token ? 200 : 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'Netlify-CDN-Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': CSP,
    },
  })
}

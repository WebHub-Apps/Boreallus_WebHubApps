// Builds the pages that the server writes, and sends people from one page to another.

// Turns < > & and quotes into harmless text, so nobody's name or email can act as code
export const safe = text => String(text ?? '').replace(/[&<>"']/g, sign => `&#${sign.charCodeAt(0)};`);

function withCookies(headers, cookies) {
  const all = new Headers({ ...headers, 'Cache-Control': 'private, no-store' }); // never save someone's page
  cookies.forEach(cookie => all.append('Set-Cookie', cookie));
  return all;
}

export function redirect(path, cookies = []) {
  return new Response(null, { status: 303, headers: withCookies({ Location: path }, cookies) });
}

export function showPage(title, body, { status = 200, cookies = [] } = {}) {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safe(title)} · Boreallis</title>
  <link rel="icon" href="/brand/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/brand/brand.css">
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header>
    <img src="/brand/mark.svg" alt="" width="42" height="30">
    <strong>Boreallis</strong>
  </header>
  <main>
    <h1>${safe(title)}</h1>
${body}
  </main>
</body>
</html>
`;
  return new Response(html, { status, headers: withCookies({ 'Content-Type': 'text/html; charset=utf-8' }, cookies) });
}

// For when Supabase doesn't answer
export const tryLater = cookies => showPage('Please try again', '    <p>We couldn’t load this. Wait a moment, then reload the page.</p>', { status: 503, cookies });

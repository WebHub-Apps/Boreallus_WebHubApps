# 0002 · The sign-in link works in any browser

**Date:** December 29, 2026

**Context:** The link only worked in the browser that asked for it. People often ask from one browser, such as the one inside an AI tool, and open their email in another. The link then failed.

**Choice:** The email links to `/auth/confirm` with a one-time code from Supabase. That page shows a **Sign in** button, and pressing it signs in the browser where the link was opened. The button matters because some mail apps open links to check them, which would use up a link that works once.

The link works once and lasts 45 seconds. Supabase enforces both, counting from when the email is sent until the button is pressed.

**Alternatives:** Keep the same-browser rule, which is stricter but confusing. Or email a 6-digit code to type in, which would sign in the browser that asked. That can be added later.

**Consequences:** Anyone who gets hold of an unused link can sign in with it until it expires. Before, they also needed the browser that asked. The short life limits that risk. It also means a slow email can arrive too late, and the person has to ask again. The browser that asked is not signed in by itself. `/auth/callback` stays, so links in Supabase's standard format still work.

## The settings this needs in Supabase

**How long a link lasts:** under **Authentication > Sign In / Providers > Email**, set **Email OTP expiration** to `45` seconds. The pages say 45 seconds too, so change the words in `app/api/login.mjs` and `app/api/auth-confirm.mjs` if this changes.

**The link itself:** after this is live, change the link in two templates under **Authentication > Emails > Templates**: **Magic link or OTP** for people who have signed in before, and **Confirm sign up** for new people. Both use:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Sign in</a>
```

`{{ .SiteURL }}` is the live site, so links asked for on a preview or your own computer also open the live site.

## Update, December 29, 2026

45 seconds was too short. The logs show Nicolas pressing the button 57 and 50 seconds after the emails were requested, so both links had already expired. The pages no longer name a number, so the setting can change without changing code. **Recommended: 600 seconds (10 minutes)** for **Email OTP expiration**. The link still works only once.

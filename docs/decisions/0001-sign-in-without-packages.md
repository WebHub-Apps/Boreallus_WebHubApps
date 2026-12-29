# 0001 · Sign-in without extra packages

**Date:** December 29, 2026

**Context:** The Milestone 2 prompt suggested Supabase's sign-in package. This project uses plain JavaScript with no packages, so Nicolas can follow the code.

**Choice:** The server talks to Supabase directly with `fetch`. The session lives in cookies that browser scripts can't read, so there is no sign-in code in the browser. Only the publishable key is used. The secret key is not needed.

**Alternatives:** `@supabase/ssr` and `supabase-js`. They handle more cases, but add packages to install and update.

**Consequences:** We look after `app/api/_session.mjs` ourselves. The link must be opened in the same browser that asked for it (changed by [0002](0002-sign-in-link-in-any-browser.md)). If sign-in grows, for example with Google, look at the package again.

# M7: One widget, twenty looks, optional speech

- Reuse existing character, chat_box, color, mode, her_name and greeting columns. Add only a boolean voice_enabled, false by default.
- Owner/admin writes use their existing signed-in token and RLS. The public RPC returns only the published display settings. Nothing in the widget is permitted to update facts, messages, roles, or a business's look.
- One original inline-SVG catalog and Shadow DOM renderer serves both preview and the visitor widget. The fifth character is an original, more detailed illustrated person, not a photo or a real-person likeness.
- The install snippet uses only the business ID. Refreshing the widget reads the saved look, so owners do not need to reinstall it for each change. Preview uses unsaved form values and makes no provider calls.
- Voice requires both browser APIs and saved opt-in. A tap starts recognition, then the visitor reviews the ordinary input and submits with Ask. Reading a reply requires a separate tap. No recording, audio upload or automatic microphone activation by Boreallis; the browser speech service may process speech. Disable or cancel on unsupported/failed/closed sessions. Always preserve typing and displayed answers.
- Cross-origin public widget requests use no credentials; only the organization's registered website origin is accepted for normal agent/message POSTs. Same-origin test page still works. Emergencies are routed before any database/AI call, including for a cross-origin visitor. Owner routes retain their same-origin checks. Origin validation is not rate limiting or authentication; do not launch without M8 controls.
- No new package, TypeScript, API key, provider or public launch. All existing M6 safeguards remain.

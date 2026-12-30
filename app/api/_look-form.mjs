import { CHARACTERS, CHAT_BOXES } from './_business.mjs';
import { DEFAULT_LOOK } from './_look.mjs';
import { select } from './_form.mjs';
import { safe } from './_page.mjs';

export function lookForm(business, { address, mayChange, values, errors, origin }) {
  const look = business.look;
  if (!look) return '<p>Not chosen yet.</p>';
  const current = {
    character_id: look.character, box_style: look.chat_box, voice_enabled: look.voice_enabled === true,
  };
  const chosen = values.action === 'look' ? values : current;
  const snippet = `<script src="${origin}/boreallis.js" data-business="${business.id}" defer></script>`;
  return `
    <form id="look-picker" method="post" action="${address}">
      <input type="hidden" name="action" value="look">
      <fieldset${mayChange ? '' : ' disabled'}>
        ${select('character_id', 'Character', CHARACTERS, { value: chosen.character_id, error: errors.character_id })}
        ${select('box_style', 'Chat box', CHAT_BOXES, { value: chosen.box_style, error: errors.box_style })}
        ${select('voice_enabled', 'Voice', { false: 'Typing only', true: 'Voice when supported' }, { value: String(chosen.voice_enabled), error: errors.voice_enabled })}
        <p>Voice is optional: visitors can always type. Speech may be processed by their browser’s speech service.</p>
        ${mayChange ? '<button type="submit">Save look</button>' : ''}
      </fieldset>
    </form>
    <p>Unsaved changes appear here immediately. Visitors see the saved look when they open the widget.</p>
    <div id="look-preview" data-color="${safe(look.color ?? DEFAULT_LOOK.color)}" data-mode="${safe(look.mode)}"
      data-name="${safe(look.her_name)}" data-greeting="${safe(look.greeting)}"></div>
    <p>Install on your website (same snippet for every saved look):</p>
    <textarea id="embed-snippet" data-business="${business.id}" readonly rows="3" aria-label="Embed snippet">${safe(snippet)}</textarea>
    <script src="/boreallis.js" data-preview="look-preview"></script>
    <p><a href="/widget-test.html?business=${business.id}">Open the saved look on the test website</a></p>`;
}

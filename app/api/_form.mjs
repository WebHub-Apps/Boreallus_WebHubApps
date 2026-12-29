// Builds the boxes in our forms. Each one has a label, keeps what was typed, and shows its own mistake.

import { safe } from './_page.mjs';

// Connects the mistake to its box, so screen readers say it too
// "id" is only needed when a page has the same box more than once
const about = (name, error, id) => `id="${id}" name="${name}"${error ? ` aria-invalid="true" aria-describedby="${id}-error"` : ''}`;
const wrap = (id, label, box, error) => `
      <label for="${id}">${safe(label)}</label>
      ${box}${error ? `\n      <p class="error" id="${id}-error">${safe(error)}</p>` : ''}`;

export const input = (name, label, { value, error, more = '', id = name }) =>
  wrap(id, label, `<input ${about(name, error, id)} value="${safe(value)}" ${more}>`, error);

export const textarea = (name, label, { value, error, more = '', id = name }) =>
  wrap(id, label, `<textarea ${about(name, error, id)} rows="4" ${more}>\n${safe(value)}</textarea>`, error);

export const select = (name, label, choices, { value, error, id = name }) => {
  const options = Object.entries(choices).map(([key, words]) => `<option value="${key}"${key === value ? ' selected' : ''}>${safe(words)}</option>`);
  return wrap(id, label, `<select ${about(name, error, id)}>${options.join('')}</select>`, error);
};

// What someone typed, as { name: text }. Files and very big forms are ignored.
export async function readForm(request) {
  if (Number(request.headers.get('content-length')) > 20_000) return {};
  const form = await request.formData().catch(() => new FormData());
  return Object.fromEntries([...form].filter(([, value]) => typeof value === 'string'));
}

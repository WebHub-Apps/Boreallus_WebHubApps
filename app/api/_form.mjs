// Builds the boxes in our forms. Each one has a label, keeps what was typed, and shows its own mistake.

import { safe } from './_page.mjs';

// Connects the mistake to its box, so screen readers say it too
const about = (name, error) => `id="${name}" name="${name}"${error ? ` aria-invalid="true" aria-describedby="${name}-error"` : ''}`;
const wrap = (name, label, box, error) => `
      <label for="${name}">${safe(label)}</label>
      ${box}${error ? `\n      <p class="error" id="${name}-error">${safe(error)}</p>` : ''}`;

export const input = (name, label, { value, error, more = '' }) =>
  wrap(name, label, `<input ${about(name, error)} value="${safe(value)}" ${more}>`, error);

export const textarea = (name, label, { value, error, more = '' }) =>
  wrap(name, label, `<textarea ${about(name, error)} rows="4" ${more}>\n${safe(value)}</textarea>`, error);

export const select = (name, label, choices, { value, error }) => {
  const options = Object.entries(choices).map(([key, words]) => `<option value="${key}"${key === value ? ' selected' : ''}>${safe(words)}</option>`);
  return wrap(name, label, `<select ${about(name, error)}>${options.join('')}</select>`, error);
};

// What someone typed, as { name: text }. Files and very big forms are ignored.
export async function readForm(request) {
  if (Number(request.headers.get('content-length')) > 20_000) return {};
  const form = await request.formData().catch(() => new FormData());
  return Object.fromEntries([...form].filter(([, value]) => typeof value === 'string'));
}

// Finds every file in a folder. The other scripts share this.
import { readdirSync } from 'node:fs';

export function listFiles(folder, ending = '') {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter(item => item.isFile() && item.name.endsWith(ending))
    .map(item => `${item.parentPath}/${item.name}`);
}

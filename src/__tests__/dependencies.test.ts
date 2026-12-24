import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..', '..');
const read = (relative: string) => JSON.parse(readFileSync(join(root, relative), 'utf8'));

describe('xlsx dependency', () => {
  it('is not the unpatched npm release', () => {
    const declared: string = read('package.json').dependencies.xlsx;
    expect(declared).toMatch(/^https:\/\/cdn\.sheetjs\.com\/xlsx-/);
  });

  it('installs a SheetJS build that has the prototype pollution and ReDoS fixes', () => {
    const [major, minor, patch] = read('node_modules/xlsx/package.json')
      .version.split('.')
      .map(Number);
    const fixed = major > 0 || minor > 20 || (minor === 20 && patch >= 2);
    expect(fixed).toBe(true);
  });
});

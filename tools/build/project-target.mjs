import path from 'node:path';
import fs from 'node:fs';

// Some checkouts contain only the current fortress artwork.
export function hasLegacyDeskArt(root){
  return fs.existsSync(path.join(root,'resources/public/assets/env/desk2d')) &&
    ['png','webp'].some(ext=>fs.existsSync(path.join(root,'resources/art/device-boss.'+ext)));
}

export function gameProject(root,development){
  return development?path.join(root,'验收','开发者工程'):root;
}

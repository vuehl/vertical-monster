import fs from 'node:fs';
import path from 'node:path';

// Release and developer builds share these derived files. Keep unchanged art
// in place and only expose a complete image to readers in another build.
export function writeArtIfChanged(file,bytes){
  if(fs.existsSync(file)&&bytes.equals(fs.readFileSync(file)))return;
  const next=file+'.'+process.pid+'.tmp';
  try{fs.writeFileSync(next,bytes);fs.renameSync(next,file);}
  finally{fs.rmSync(next,{force:true});}
}

// Accept newly supplied PNGs as well as the verified lossless WebP originals.
export function artImage(file) {
  const webp = file.replace(/\.png$/i, '.webp');
  return fs.existsSync(webp) ? webp : file;
}

export function artImages(directory) {
  return [...new Set(fs.readdirSync(directory).filter(file => /\.(png|webp)$/i.test(file))
    .map(file => file.replace(/\.(png|webp)$/i, '')))].sort()
    .map(stem => path.basename(artImage(path.join(directory, stem + '.png'))));
}

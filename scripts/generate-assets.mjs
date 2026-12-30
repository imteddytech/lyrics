// Regenerates public/og.png (1200x630) and public/icon.png (512x512).
// The PNGs are not committed through the snapshot push (text-only), so this
// script is the source of truth for them.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

await mkdir(new URL('../public', import.meta.url), { recursive: true });

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="#000000"/>
<text x="80" y="150" font-family="monospace" font-size="44" fill="#8a8a8a">&lt;/&gt; lyricode</text>
<text x="80" y="300" font-family="sans-serif" font-size="92" font-weight="bold" fill="#ffffff">Lyrics, typed</text>
<text x="80" y="405" font-family="sans-serif" font-size="92" font-weight="bold" fill="#ffffff">as code.</text>
<text x="80" y="500" font-family="monospace" font-size="34" fill="#4ade80">const chorus = sing(&quot;my baby&quot;);</text>
<text x="80" y="565" font-family="sans-serif" font-size="30" fill="#8a8a8a">lyricode.wolvarex.com · by wolvarex</text>
</svg>`;

const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
<rect width="512" height="512" rx="96" fill="#000000"/>
<text x="256" y="330" text-anchor="middle" font-family="monospace" font-size="220" font-weight="bold" fill="#ffffff">&lt;/&gt;</text>
</svg>`;

await sharp(Buffer.from(og)).png().toFile(new URL('../public/og.png', import.meta.url).pathname);
await sharp(Buffer.from(icon)).png().toFile(new URL('../public/icon.png', import.meta.url).pathname);
console.log('wrote public/og.png and public/icon.png');

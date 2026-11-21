// node tools/check/visual-diff.cjs <dirA> <dirB> [tolerance=4]
// Compares same-named screenshots pixel by pixel. A channel difference up to `tolerance`
// (out of 255) is treated as rendering noise; anything above is reported.
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib');

// Minimal decoder for the 8-bit RGB/RGBA, non-interlaced PNGs that Chromium writes.
function decodePng(file) {
  const buf = fs.readFileSync(file);
  let pos = 8,
    width = 0,
    height = 0,
    channels = 0;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos),
      type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[12] !== 0) throw Error(`${file}: unsupported PNG`);
      channels = { 2: 3, 6: 4 }[data[9]];
      if (!channels) throw Error(`${file}: unsupported colour type ${data[9]}`);
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)),
    stride = width * channels;
  const px = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)],
      line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = px.subarray(y * stride, (y + 1) * stride),
      prev = y ? px.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[x - channels] : 0,
        b = prev ? prev[x] : 0,
        c = prev && x >= channels ? prev[x - channels] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c,
          pa = Math.abs(p - a),
          pb = Math.abs(p - b),
          pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[x] = v & 255;
    }
  }
  return { width, height, channels, px };
}

const [a, b, tol = '4'] = process.argv.slice(2);
const tolerance = +tol;
const names = [...new Set([...fs.readdirSync(a), ...fs.readdirSync(b)])]
  .filter(n => n.endsWith('.png'))
  .sort();
let bad = 0;
for (const n of names) {
  const pa = path.join(a, n),
    pb = path.join(b, n);
  if (!fs.existsSync(pa) || !fs.existsSync(pb)) {
    console.log('missing', n);
    bad++;
    continue;
  }
  if (fs.readFileSync(pa).equals(fs.readFileSync(pb))) continue;
  const A = decodePng(pa),
    B = decodePng(pb);
  if (A.width !== B.width || A.height !== B.height || A.channels !== B.channels) {
    console.log('size differs', n);
    bad++;
    continue;
  }
  let max = 0,
    over = 0;
  for (let i = 0; i < A.px.length; i++) {
    const d = Math.abs(A.px[i] - B.px[i]);
    if (d > max) max = d;
    if (d > tolerance) over++;
  }
  if (over) {
    console.log(`differs ${n}: ${over} channel values over ${tolerance}, max ${max}`);
    bad++;
  }
}
console.log(`${names.length - bad}/${names.length} match (tolerance ${tolerance})`);
process.exitCode = bad ? 1 : 0;

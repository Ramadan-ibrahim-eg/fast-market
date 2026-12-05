//@ts-nocheck
// Fast Menu in-house QR engine (core/qrcode.js from our own Divct worker + a small shim).
// Written as a normal function so it stays readable here. The worker serves it as /qr.js
// by calling toString() on it, so the browser receives exactly this code.
function qrEngine() {
// core/qrcode.js 

const encoder = new TextEncoder();

function qrcode(content, options = {}) {
  const { output = "array", border = 2, light = "white", dark = "black", ecl = "MEDIUM" } = options;
  const qr = QrCode.from(content, { ecl });
  const size = qr.size + border * 2;
  switch (output) {
    case "svg": {
      const paths = [];
      for (let y = 0; y < qr.size; y++) {
        for (let x = 0; x < qr.size; x++) {
          if (qr.get({ x, y })) {
            paths.push(`M${x + border},${y + border}h1v1h-1z`);
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}"><rect width="100%" height="100%" fill="${light}"/><path d="${paths.join(" ")}" fill="${dark}"/></svg>`;
    }

    default: {
      const data = [];
      for (let y = 0; y < size; y++) {
        data[y] = [];
        for (let x = 0; x < size; x++) {
          data[y][x] = qr.get({ x: x - border, y: y - border });
        }
      }
      return data;
    }
  }
}

class QrCode {
  static from(content, { ecl }) {
    const segments = Segment.from(content instanceof URL ? content.href : content);
    const ECL = QrCode.ERROR_CORRECTION_LEVEL[ecl];
    let version = 1;
    let databits = 0;
    for (;; version++) {
      const capacity = 8 * (Math.floor(QrCode.DATA_BITS[version] / 8) - ECL.ECC_PER_BLOCK[version] * ECL.ECC_BLOCKS[version]);
      let used = 0;
      for (const segment of segments) {
        const width = segment.width(version);
        if (segment.length >= (1 << width)) used = Infinity;
        used += 4 + width + segment.data.length;
      }
      if (used <= capacity) {
        databits = used;
        break;
      }
      if (version >= 40) throw new Error("Data too long");
    }
    // The level that was asked for is the level encoded. There used to be a loop here that
    // silently raised it to Q or H when the data happened to fit, but the data bits below are
    // padded to the requested level's capacity, so a raised level would leave more data
    // codewords than that level allows. The caller decides the level; this keeps it exact.
    const bits = [];
    for (const segment of segments) {
      append(bits, 4, segment.mode.id);
      append(bits, segment.width(version), segment.length);
      bits.push(...segment.data);
    }
    const capacity = 8 * (Math.floor(QrCode.DATA_BITS[version] / 8) - ECL.ECC_PER_BLOCK[version] * ECL.ECC_BLOCKS[version]);
    append(bits, Math.min(4, capacity - bits.length), 0);
    append(bits, (8 - bits.length % 8) % 8, 0);
    for (let padding = 0xEC; bits.length < capacity; padding ^= 0xEC ^ 0x11) {
      append(bits, 8, padding);
    }
    const data = [];
    while (data.length * 8 < bits.length) data.push(0);
    bits.forEach((b, i) => data[i >>> 3] |= b << (7 - (i & 7)));
    const mode = ["", "numeric", "alphanumeric", "", "bytes"][segments[0]?.mode.id] ?? "";
    const length = segments.reduce((sum, s) => sum + s.length, 0);
    return new QrCode({ version, ecl, data, mode, length, databits });
  }

  constructor({ version, ecl, data, mode, length, databits }) {
    this.version = version;
    this.size = version * 4 + 17;
    this.eclName = ecl;
    this.mode = mode;
    this.length = length;
    this.databits = databits;
    this.ecl = QrCode.ERROR_CORRECTION_LEVEL[ecl];
    this.modules = Array(this.size).fill().map(() => Array(this.size).fill(false));
    this.functions = Array(this.size).fill().map(() => Array(this.size).fill(false));
    this.drawPatterns();
    this.drawData(this.interleave(data));
    let mask = 0, min = Infinity;
    for (let i = 0; i < 8; i++) {
      this.mask(i);
      this.drawFormat(i);
      const penalty = this.penalty();
      if (penalty < min) { mask = i; min = penalty; }
      this.mask(i);
    }
this.selectedMask = mask;
    this.mask(mask);
    this.drawFormat(mask);
    this.functions.length = 0;
  }

  get({ x, y }) { return (0 <= x && x < this.size && 0 <= y && y < this.size) && this.modules[y][x]; }

  set(x, y, color) { this.modules[y][x] = color; this.functions[y][x] = true; }

  drawPatterns() {
    for (let i = 0; i < this.size; i++) {
      this.set(6, i, !(i % 2));
      this.set(i, 6, !(i % 2));
    }
    this.drawFinder(3, 3);
    this.drawFinder(this.size - 4, 3);
    this.drawFinder(3, this.size - 4);
    const align = QrCode.ALIGNMENTS[this.version];
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        if (!((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0))) {
          this.drawAlignment(align[i], align[j]);
        }
      }
    }
    this.drawFormat();
    this.drawVersion();
  }

  drawFinder(ox, oy) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const x = ox + dx, y = oy + dy;
        if (x >= 0 && x < this.size && y >= 0 && y < this.size) {
          this.set(x, y, (d !== 2) && (d !== 4));
        }
      }
    }
  }

  drawAlignment(x, y) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }

  drawFormat(mask = 0) {
    const data = this.ecl.format << 3 | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = (data << 10 | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) this.set(8, i, ((bits >>> i) & 1) !== 0);
    this.set(8, 7, ((bits >>> 6) & 1) !== 0);
    this.set(8, 8, ((bits >>> 7) & 1) !== 0);
    this.set(7, 8, ((bits >>> 8) & 1) !== 0);
    for (let i = 9; i < 15; i++) this.set(14 - i, 8, ((bits >>> i) & 1) !== 0);
    for (let i = 0; i < 8; i++) this.set(this.size - 1 - i, 8, ((bits >>> i) & 1) !== 0);
    for (let i = 8; i < 15; i++) this.set(8, this.size - 15 + i, ((bits >>> i) & 1) !== 0);
    this.set(8, this.size - 8, true);
  }

  drawVersion() {
    if (this.version < 7) return;
    let rem = this.version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const bits = this.version << 12 | rem;
    for (let i = 0; i < 18; i++) {
      const color = ((bits >>> i) & 1) !== 0;
      const a = this.size - 11 + i % 3, b = Math.floor(i / 3);
      this.set(a, b, color);
      this.set(b, a, color);
    }
  }

  interleave(data) {
    const ecc = { blocks: this.ecl.ECC_BLOCKS[this.version], length: this.ecl.ECC_PER_BLOCK[this.version] };
    const codewords = Math.floor(QrCode.DATA_BITS[this.version] / 8);
    const short = { blocks: ecc.blocks - codewords % ecc.blocks, length: Math.floor(codewords / ecc.blocks) };
    const blocks = [];
    const divisor = divisorReedSolomon(ecc.length);
    for (let i = 0, k = 0; i < ecc.blocks; i++) {
      const block = data.slice(k, k + short.length - ecc.length + (i < short.blocks ? 0 : 1));
      k += block.length;
      const remainder = remainderReedSolomon(block, divisor);
      if (i < short.blocks) block.push(0);
      blocks.push(block.concat(remainder));
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      blocks.forEach((block, j) => {
        if ((i !== short.length - ecc.length) || (j >= short.blocks)) result.push(block[i]);
      });
    }
    return result;
  }

  drawData(data) {
    for (let i = 0, h = this.size - 1; h >= 1; h -= 2) {
      if (h === 6) h = 5;
      for (let v = 0; v < this.size; v++) {
        for (let j = 0; j < 2; j++) {
          const x = h - j;
          const y = !((h + 1) & 2) ? this.size - 1 - v : v;
          if ((!this.functions[y][x]) && (i < data.length * 8)) {
            this.modules[y][x] = ((data[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0;
            i++;
          }
        }
      }
    }
  }

  mask(mask) {
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        let invert = false;
        switch (mask) {
          case 0: invert = !((x + y) % 2); break;
          case 1: invert = !(y % 2); break;
          case 2: invert = !(x % 3); break;
          case 3: invert = !((x + y) % 3); break;
          case 4: invert = !((Math.floor(x / 3) + Math.floor(y / 2)) % 2); break;
          case 5: invert = !(x * y % 2 + x * y % 3); break;
          case 6: invert = !((x * y % 2 + x * y % 3) % 2); break;
          case 7: invert = !(((x + y) % 2 + x * y % 3) % 2); break;
        }
        if (invert && (!this.functions[y][x])) this.modules[y][x] = !this.modules[y][x];
      }
    }
  }

  penalty() {
    let result = 0;
    for (let y = 0; y < this.size; y++) {
      let color = false, xy = 0, history = [0,0,0,0,0,0,0];
      for (let x = 0; x < this.size; x++) {
        if (this.modules[y][x] === color) {
          xy++;
          if (xy === 5) result += 3;
          else if (xy > 5) result++;
        } else {
          this.penaltyRegister(xy, history);
          if (!color) result += this.penaltyPatterns(history) * 40;
          color = this.modules[y][x];
          xy = 1;
        }
      }
      result += this.penaltyCount(xy, color, history) * 40;
    }
    for (let x = 0; x < this.size; x++) {
      let color = false, xy = 0, history = [0,0,0,0,0,0,0];
      for (let y = 0; y < this.size; y++) {
        if (this.modules[y][x] === color) {
          xy++;
          if (xy === 5) result += 3;
          else if (xy > 5) result++;
        } else {
          this.penaltyRegister(xy, history);
          if (!color) result += this.penaltyPatterns(history) * 40;
          color = this.modules[y][x];
          xy = 1;
        }
      }
      result += this.penaltyCount(xy, color, history) * 40;
    }
    for (let y = 0; y < this.size - 1; y++) {
      for (let x = 0; x < this.size - 1; x++) {
        const c = this.modules[y][x];
        if (c === this.modules[y][x+1] && c === this.modules[y+1][x] && c === this.modules[y+1][x+1]) result += 3;
      }
    }
    let dark = 0;
    for (const row of this.modules) dark += row.reduce((s, v) => s + (v ? 1 : 0), 0);
    const total = this.size * this.size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    result += k * 10;
    return result;
  }

  penaltyPatterns(history) {
    const n = history[1];
    const core = (n > 0) && (history[2] === n) && (history[3] === n * 3) && (history[4] === n) && (history[5] === n);
    return ((core && (history[0] >= n * 4) && (history[6] >= n)) ? 1 : 0) + ((core && (history[6] >= n * 4) && (history[0] >= n)) ? 1 : 0);
  }

  penaltyCount(xy, color, history) {
    if (color) { this.penaltyRegister(xy, history); xy = 0; }
    xy += this.size;
    this.penaltyRegister(xy, history);
    return this.penaltyPatterns(history);
  }

  penaltyRegister(xy, history) {
    if (history[0] === 0) xy += this.size;
    history.pop();
    history.unshift(xy);
  }

  static ERROR_CORRECTION_LEVEL = {
    LOW: { ECC_PER_BLOCK: [NaN,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30], ECC_BLOCKS: [NaN,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25], format: 1 },
    MEDIUM: { ECC_PER_BLOCK: [NaN,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28], ECC_BLOCKS: [NaN,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49], format: 0 },
    QUARTILE: { ECC_PER_BLOCK: [NaN,13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30], ECC_BLOCKS: [NaN,1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68], format: 3 },
    HIGH: { ECC_PER_BLOCK: [NaN,17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30], ECC_BLOCKS: [NaN,1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81], format: 2 }
  };

  static ALIGNMENTS = [ [], [], [6,18], [6,22], [6,26], [6,30], [6,34], [6,22,38], [6,24,42], [6,26,46], [6,28,50], [6,30,54], [6,32,58], [6,34,62], [6,26,46,66], [6,26,48,70], [6,26,50,74], [6,30,54,78], [6,30,56,82], [6,30,58,86], [6,34,62,90], [6,28,50,72,94], [6,26,50,74,98], [6,30,54,78,102], [6,28,54,80,106], [6,32,58,84,110], [6,30,58,86,114], [6,34,62,90,118], [6,26,50,74,98,122], [6,30,54,78,102,126], [6,26,52,78,104,130], [6,30,56,82,108,134], [6,34,60,86,112,138], [6,30,58,86,114,142], [6,34,62,90,118,146], [6,30,54,78,102,126,150], [6,24,50,76,102,128,154], [6,28,54,80,106,132,158], [6,32,58,84,110,136,162], [6,26,54,82,110,138,166], [6,30,58,86,114,142,170] ];

  static DATA_BITS = [NaN, 208, 359, 567, 807, 1079, 1383, 1568, 1936, 2336, 2768, 3232, 3728, 4256, 4651, 5243, 5867, 6523, 7211, 7931, 8683, 9252, 10068, 10916, 11796, 12708, 13652, 14628, 15371, 16411, 17483, 18587, 19723, 20891, 22091, 23008, 24272, 25568, 26896, 28256, 29648];
}

class Segment {
  static from(content) {
    if (content instanceof Uint8Array) return [Segment.bytes(content)];
    if (/^[0-9]*$/.test(content)) return [Segment.numeric(content)];
    if (/^[A-Z0-9 $%*+.\/:-]*$/.test(content)) return [Segment.alphanumeric(content)];
    return [Segment.utfbytes(content)];
  }
  static numeric(content) {
    const bits = [];
    for (let i = 0; i < content.length;) {
      const n = Math.min(content.length - i, 3);
      const val = parseInt(content.substring(i, i + n), 10);
      append(bits, n * 3 + 1, val);
      i += n;
    }
    return new Segment({ mode: { id: 0x1, widths: [10,12,14] }, length: content.length, bits });
  }
  static alphanumeric(content) {
    const charset = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
    const bits = [];
    let i;
    for (i = 0; i + 2 <= content.length; i += 2) {
      const val = charset.indexOf(content.charAt(i)) * 45 + charset.indexOf(content.charAt(i + 1));
      append(bits, 11, val);
    }
    if (i < content.length) append(bits, 6, charset.indexOf(content.charAt(i)));
    return new Segment({ mode: { id: 0x2, widths: [9,11,13] }, length: content.length, bits });
  }
  static utfbytes(content) { return Segment.bytes(encoder.encode(content)); }
  static bytes(content) {
    const bits = [];
    for (const byte of content) append(bits, 8, byte);
    return new Segment({ mode: { id: 0x4, widths: [8,16,16] }, length: content.length, bits });
  }
  constructor({ mode, length, bits }) {
    this.mode = mode;
    this.length = length;
    this.data = bits.slice();
  }
  width(version) { return this.mode.widths[Math.floor((version + 7) / 17)]; }
}

function divisorReedSolomon(degree) {
  const result = new Array(degree - 1).fill(0);
  result.push(1);
  for (let i = 0, root = 1; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = productReedSolomon(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = productReedSolomon(root, 0x02);
  }
  return result;
}

function remainderReedSolomon(data, divisor) {
  const result = divisor.map(() => 0);
  for (const n of data) {
    const factor = n ^ result.shift();
    result.push(0);
    divisor.forEach((coeff, i) => result[i] ^= productReedSolomon(coeff, factor));
  }
  return result;
}

function productReedSolomon(a, b) {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >>> 7) * 0x11D);
    r ^= ((b >>> i) & 1) * a;
  }
  return r;
}

function append(bits, length, value) {
  for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
}


// qrcode(typeNumber, level): the level is honoured, so a page can ask for H when a logo
// covers part of the code and M otherwise. typeNumber is kept for call compatibility; the
// version is picked automatically from the data length and the chosen level.
window.qrcode = function (typeNumber, level) {
  var txt = '', qr = null;
  var NAMES = { L: 'LOW', M: 'MEDIUM', Q: 'QUARTILE', H: 'HIGH' };
  var wanted = String(level == null ? 'M' : level).toUpperCase();
  var ecl = NAMES[wanted] || wanted;
  if (!QrCode.ERROR_CORRECTION_LEVEL[ecl]) ecl = 'MEDIUM';
  return {
    addData: function (t) { txt = t; },
    make: function () { qr = QrCode.from(txt, { ecl: ecl }); },
    getModuleCount: function () { return qr.size; },
    isDark: function (r, c) { return !!qr.get({ x: c, y: r }); },
    createSvgTag: function (o) {
      var m = o.margin == null ? 2 : o.margin;
      var s = qrcode(txt, { output: 'svg', border: m, light: '#ffffff', dark: '#000000', ecl: ecl });
      if (o.scalable) return s;
      var px = (qr.size + m * 2) * (o.cellSize || 4);
      return s.replace('<svg ', '<svg width="' + px + '" height="' + px + '" ');
    }
  };
};
}

export default "// Fast Menu QR: in-house SVG QR engine, no external library. Served at /qr.js\n(" + qrEngine.toString() + ")();\n";
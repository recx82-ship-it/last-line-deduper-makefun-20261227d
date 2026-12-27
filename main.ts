import { readFileSync, readdirSync, writeFileSync } from "node:fs";

// Last-line deduper: keep one copy of each distinct line, the copy at its
// last occurrence, in the order of those last occurrences. Lines are
// compared byte for byte and split only on LF, so blanks, tabs, capitals,
// accents, a byte-order mark and other line-end characters are all just
// bytes of the line and are preserved exactly.
//
// One forward pass over the bytes records where each line starts. The
// lines are then walked backwards, so the first time a line is met from
// the end is its last occurrence: that copy is kept and every earlier
// copy is dropped. Kept lines are compacted together in place from the
// end of the same buffer, so the answer is one slice of the input buffer
// and no output assembly pass is needed.
//
// Distinct lines are remembered in a custom open-addressing hash table
// over one typed array, three words per entry so a probe touches one
// cache line. A line of at most 8 bytes is packed into two of those
// words, which is its whole identity, so it never needs a byte compare.
// A longer line is stored by a 32-bit hash of all its bytes plus the
// position of its kept copy in the compacted region, and a candidate
// match is always confirmed by comparing every byte, so a hash collision
// can only cost time, never correctness.

// Masks that keep only a short line's own bytes out of an 8-byte read
// that may run past its LF into the next line; indexed by line length.
// An A/B run on the practice file favoured these masked reads over an
// unrolled switch on length, so the masked form is the one kept.
const MASK_A = [0, 0xff, 0xffff, 0xffffff, -1, -1, -1, -1, -1];
const MASK_B = [0, 0, 0, 0, 0, 0xff, 0xffff, 0xffffff, -1];

function dedupe(buf: Buffer): Buffer {
  const n = buf.length;
  if (n === 0) return buf;
  // A single line is its own answer.
  if (buf.indexOf(10) === n - 1) return buf;

  // Forward pass: line starts only.
  let lineCap = n >> 2;
  if (lineCap < 1024) lineCap = 1024;
  let starts = new Int32Array(lineCap + 1);
  let lines = 0;
  let start = 0;
  for (let i = 0; i < n; i++) {
    if (buf[i] === 10) {
      if (lines === lineCap) {
        const grown = new Int32Array(lineCap * 2 + 1);
        grown.set(starts);
        starts = grown;
        lineCap *= 2;
      }
      starts[lines] = start;
      lines++;
      start = i + 1;
    }
  }
  starts[lines] = n;

  // Table sized from the exact line count: distinct lines cannot exceed
  // it, so the load stays under three quarters with no resizing.
  let cap = 1024;
  while (cap <= (lines * 4) / 3) cap <<= 1;
  const mask = cap - 1;
  const table = new Int32Array(cap * 3).fill(-1);

  let write = n;
  for (let li = lines - 1; li >= 0; li--) {
    const s = starts[li];
    const e = starts[li + 1];
    const len = e - 1 - s;
    let a = 0;
    let b = 0;
    if (len <= 8) {
      if (s + 8 <= n) {
        a = (buf[s] | (buf[s + 1] << 8) | (buf[s + 2] << 16) | (buf[s + 3] << 24)) & MASK_A[len];
        b = (buf[s + 4] | (buf[s + 5] << 8) | (buf[s + 6] << 16) | (buf[s + 7] << 24)) & MASK_B[len];
      } else {
        const first = len < 4 ? len : 4;
        for (let i = 0; i < first; i++) a |= buf[s + i] << (i * 8);
        for (let i = 4; i < len; i++) b |= buf[s + i] << ((i - 4) * 8);
      }
    } else {
      let h = 0x811c9dc5 ^ len;
      for (let i = s; i < e - 1; i++) h = Math.imul(h ^ buf[i], 0x01000193);
      a = h;
    }
    let x = Math.imul(a ^ b ^ len, 0x9e3779b1);
    let idx = (x ^ (x >>> 16)) & mask;
    let duplicate = false;
    for (;;) {
      const base = idx * 3;
      const seenLen = table[base];
      if (seenLen === -1) break;
      if (seenLen === len && table[base + 1] === a) {
        if (len <= 8) {
          if (table[base + 2] === b) { duplicate = true; break; }
        } else {
          const kept = table[base + 2];
          let same = true;
          for (let i = 0; i < len; i++) {
            if (buf[kept + i] !== buf[s + i]) { same = false; break; }
          }
          if (same) { duplicate = true; break; }
        }
      }
      idx = (idx + 1) & mask;
    }
    if (!duplicate) {
      write -= len + 1;
      if (write !== s) {
        if (len < 32) {
          for (let i = len; i >= 0; i--) buf[write + i] = buf[s + i];
        } else {
          buf.copy(buf, write, s, e);
        }
      }
      const base = idx * 3;
      table[base] = len;
      table[base + 1] = a;
      table[base + 2] = len <= 8 ? b : write;
    }
  }
  return buf.subarray(write, n);
}

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const names = readdirSync(inDir);
const name = names.find((x) => x.endsWith(".in")) || names[0];
let buf = readFileSync(inDir + "/" + name);
// The brief promises one LF at the end; add it if a file ever lacks it so
// the last line is still written with its LF.
if (buf.length > 0 && buf[buf.length - 1] !== 10) {
  buf = Buffer.concat([buf, Buffer.from([10])]);
}
const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
writeFileSync(outDir + "/" + outName, dedupe(buf));

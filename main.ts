import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// /input holds the test's one file, named after the case id
const inputName = readdirSync(inputDir)[0];
const text = readFileSync(join(inputDir, inputName), 'latin1');

// open-addressing table: keys/ends are word offsets in `text` (ends === 0: empty)
let cap = 1 << 10;
let mask = cap - 1;
let keys = new Int32Array(cap);
let ends = new Int32Array(cap);
let cnts = new Int32Array(cap);
let hashes = new Int32Array(cap);
let used = 0;
let start = -1;

for (let i = 0; i <= text.length; i++) {
  const c = i < text.length ? text.charCodeAt(i) : 32;
  if (c >= 97 && c <= 122) {
    if (start < 0) start = i;
    continue;
  }
  if (start < 0) continue;
  const s = start;
  const e = i;
  start = -1;
  let h = 0;
  for (let j = s; j < e; j++) h = (h * 31 + text.charCodeAt(j)) | 0;
  let slot = h & mask;
  for (;;) {
    const ke = ends[slot];
    if (ke === 0) {
      keys[slot] = s;
      ends[slot] = e;
      cnts[slot] = 1;
      hashes[slot] = h;
      used++;
      break;
    }
    if (ke - keys[slot] === e - s && hashes[slot] === h) {
      let j = keys[slot];
      let q = s;
      while (j < ke && text.charCodeAt(j) === text.charCodeAt(q)) {
        j++;
        q++;
      }
      if (j === ke) {
        cnts[slot]++;
        break;
      }
    }
    slot = (slot + 1) & mask;
  }
  if (used * 2 > cap) {
    const ncap = cap << 1;
    const nmask = ncap - 1;
    const nk = new Int32Array(ncap);
    const ne = new Int32Array(ncap);
    const nc = new Int32Array(ncap);
    const nh = new Int32Array(ncap);
    for (let k = 0; k < cap; k++) {
      if (ends[k] === 0) continue;
      let sl = hashes[k] & nmask;
      while (ne[sl] !== 0) sl = (sl + 1) & nmask;
      nk[sl] = keys[k];
      ne[sl] = ends[k];
      nc[sl] = cnts[k];
      nh[sl] = hashes[k];
    }
    keys = nk;
    ends = ne;
    cnts = nc;
    hashes = nh;
    cap = ncap;
    mask = nmask;
  }
}

const slots: number[] = [];
for (let k = 0; k < cap; k++) if (ends[k] !== 0) slots.push(k);

function byCountThenWord(a: number, b: number): number {
  const d = cnts[b] - cnts[a];
  if (d !== 0) return d;
  const wa = text.slice(keys[a], ends[a]);
  const wb = text.slice(keys[b], ends[b]);
  return wa < wb ? -1 : wa > wb ? 1 : 0;
}

let top: number[];
if (slots.length <= 10) {
  top = slots.slice().sort(byCountThenWord);
} else {
  // quickselect the counts: the 10th largest count sits at index len-10
  const vals = slots.map((s) => cnts[s]);
  const target = vals.length - 10;
  let lo = 0;
  let hi = vals.length - 1;
  while (lo < hi) {
    const pivot = vals[(lo + hi) >> 1];
    let i = lo;
    let j = hi;
    while (i <= j) {
      while (vals[i] < pivot) i++;
      while (vals[j] > pivot) j--;
      if (i <= j) {
        const tmp = vals[i];
        vals[i] = vals[j];
        vals[j] = tmp;
        i++;
        j--;
      }
    }
    if (target <= j) hi = j;
    else if (target >= i) lo = i;
    else break;
  }
  const threshold = vals[target];
  top = slots.filter((s) => cnts[s] >= threshold).sort(byCountThenWord).slice(0, 10);
}

const lines = top.map((s) => `${text.slice(keys[s], ends[s])} ${cnts[s]}`);
const outName = inputName.replace(/\.in$/, '.out');
writeFileSync(join(outputDir, outName), lines.length ? lines.join('\n') + '\n' : '');

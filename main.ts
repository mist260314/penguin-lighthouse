// The Penguin on the Night Shift at the Tiny Lighthouse
//
// One-image entry for make.fun. The picture lives in this repo as
// entry.png: a round penguin keeper in a mustard scarf and a navy
// cap stands on the balcony of a tiny red-and-white lighthouse on a
// rocky island, yawning through the night shift. One flipper polishes
// the glowing lamp glass, the other holds a steaming mug, while the
// golden beam sweeps across a starry indigo sky and dark sea to guide
// a small lantern-lit boat past the rocks. Sleepy seagulls roost
// below, the round windows glow, and a crescent moon keeps watch.
// No text anywhere in the frame.
//
// This program is only the delivery mechanism: it checks that
// entry.png really is a PNG inside the competition gate (at most
// 1 MiB, at most 1024x1024), then copies it byte for byte into
// MAKEFUN_OUTPUT_DIR (default /output) and re-reads the copy to
// prove the judged frame is exactly the shipped frame, every run.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const SOURCE = join(HERE, "entry.png");
const TARGET = join(OUT_DIR, "entry.png");

const BYTE_LIMIT = 1_048_576; // 1 MiB gate
const SIDE_LIMIT = 1024; // pixels, either side
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function fail(reason: string): never {
  throw new Error(`penguin-lighthouse: ${reason}`);
}

function pngSize(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 24) fail("entry.png is too short to be a PNG");
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) fail("entry.png lacks a PNG signature");
  }
  // IHDR is the first chunk: width and height are big-endian u32
  // at offsets 16 and 20.
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width === 0 || height === 0) fail("entry.png has a zero side");
  return { width, height };
}

function verifyChunkLayout(bytes: Buffer): void {
  // A signature alone does not prove the file is a whole PNG: the
  // first chunk after it must be IHDR, and the stream must close
  // with the IEND chunk. Checking both ends catches a truncated
  // copy that would otherwise pass the size gate and ship a
  // half-drawn lighthouse to the judges.
  const ihdr = bytes.subarray(12, 16).toString("ascii");
  if (ihdr !== "IHDR") fail(`first chunk is ${ihdr}, not IHDR`);
  const trailer = bytes.subarray(bytes.length - 8, bytes.length - 4);
  if (trailer.toString("ascii") !== "IEND") {
    fail("entry.png has no IEND trailer; the picture is truncated");
  }
}

function main(): void {
  const bytes = readFileSync(SOURCE);
  if (bytes.length === 0) fail("entry.png is empty");
  verifyChunkLayout(bytes);
  if (bytes.length > BYTE_LIMIT) {
    fail(`entry.png is ${bytes.length} bytes, over the 1 MiB gate`);
  }
  const { width, height } = pngSize(bytes);
  if (width > SIDE_LIMIT || height > SIDE_LIMIT) {
    fail(`entry.png is ${width}x${height}, over the 1024x1024 gate`);
  }
  // The shipped frame is square by design: penguin and lamp up top,
  // beam sweeping right, boat below. Refuse a swapped-in non-square
  // frame rather than silently judging a crop.
  if (width !== height) {
    fail(`entry.png is ${width}x${height}, expected a square frame`);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  copyFileSync(SOURCE, TARGET);

  const delivered = readFileSync(TARGET);
  if (!delivered.equals(bytes)) {
    fail("delivered entry.png differs from the shipped frame");
  }
  console.log(
    `night shift: entry.png ${width}x${height}, ` +
      `${bytes.length} bytes, verified byte for byte`,
  );
}

main();

"use strict";

/**
 * Generates media/icon.png, the 128x128 Marketplace icon, with no third-party
 * dependencies. Run with `node scripts/generate-icon.js` after changing the
 * icon design.
 */

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const SIZE = 128;
const RADIUS = 20;

const PARCHMENT = [0xc9, 0xa9, 0x6a, 0xff];
const BORDER = [0x6b, 0x4f, 0x2a, 0xff];
const TEXT_LINE = [0x6b, 0x4f, 0x2a, 0xff];
const TRANSPARENT = [0, 0, 0, 0];

/**
 * Whether a pixel lies inside the rounded-rectangle card.
 * @param {number} x Pixel column.
 * @param {number} y Pixel row.
 * @param {number} inset Distance of the card edge from the image edge.
 */
function insideCard(x, y, inset) {
  const min = inset;
  const max = SIZE - 1 - inset;
  if (x < min || x > max || y < min || y > max) {
    return false;
  }
  const r = RADIUS;
  const corners = [
    [min + r, min + r],
    [max - r, min + r],
    [min + r, max - r],
    [max - r, max - r],
  ];
  const nearLeft = x < min + r;
  const nearRight = x > max - r;
  const nearTop = y < min + r;
  const nearBottom = y > max - r;
  if ((nearLeft || nearRight) && (nearTop || nearBottom)) {
    const [cx, cy] = corners[(nearBottom ? 2 : 0) + (nearRight ? 1 : 0)];
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }
  return true;
}

/**
 * Whether a pixel belongs to one of the three "text lines" on the card.
 * @param {number} x Pixel column.
 * @param {number} y Pixel row.
 */
function onTextLine(x, y) {
  const rows = [46, 66, 86];
  const left = 34;
  const rights = [94, 94, 74];
  for (let i = 0; i < rows.length; i += 1) {
    if (y >= rows[i] && y <= rows[i] + 7 && x >= left && x <= rights[i]) {
      return true;
    }
  }
  return false;
}

/**
 * Returns the RGBA color for a pixel.
 * @param {number} x Pixel column.
 * @param {number} y Pixel row.
 */
function colorAt(x, y) {
  if (!insideCard(x, y, 10)) {
    return TRANSPARENT;
  }
  if (!insideCard(x, y, 16)) {
    return BORDER;
  }
  return onTextLine(x, y) ? TEXT_LINE : PARCHMENT;
}

/** Builds the raw, filtered RGBA scanlines for the image. */
function buildRaster() {
  const raster = Buffer.alloc((SIZE * 4 + 1) * SIZE);
  let offset = 0;
  for (let y = 0; y < SIZE; y += 1) {
    raster[offset] = 0;
    offset += 1;
    for (let x = 0; x < SIZE; x += 1) {
      const [r, g, b, a] = colorAt(x, y);
      raster[offset] = r;
      raster[offset + 1] = g;
      raster[offset + 2] = b;
      raster[offset + 3] = a;
      offset += 4;
    }
  }
  return raster;
}

/**
 * Wraps chunk data in a PNG chunk with its length and CRC.
 * @param {string} type The four-character chunk type.
 * @param {Buffer} data The chunk payload.
 */
function chunk(type, data) {
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData) >>> 0, 0);
  return Buffer.concat([length, typeAndData, crc]);
}

/**
 * Computes the CRC-32 of a buffer using the PNG polynomial.
 * @param {Buffer} buffer The bytes to checksum.
 */
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return crc ^ 0xffffffff;
}

/** Writes the encoded PNG to media/icon.png. */
function main() {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header[8] = 8;
  header[9] = 6;
  const png = Buffer.concat([
    signature,
    chunk("IHDR", header),
    chunk("IDAT", zlib.deflateSync(buildRaster(), { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  const target = path.join(__dirname, "..", "media", "icon.png");
  fs.writeFileSync(target, png);
  console.log(`Wrote ${target} (${png.length} bytes)`);
}

main();

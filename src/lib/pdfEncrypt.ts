// Pure TypeScript PDF 1.4 Standard Security Handler (V=2, R=3, RC4-128)
// Encrypts uncompressed pdf-lib output so standard PDF viewers prompt for a password.

const PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

// Compact RFC 1321 MD5 returning 16 bytes
function md5(input: Uint8Array): Uint8Array {
  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }

  const origLen = input.length;
  const bitLen = origLen * 8;
  const paddedLen = Math.ceil((origLen + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(input);
  buf[origLen] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < paddedLen; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << s[i]) | (F >>> (32 - s[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true);
  ov.setUint32(4, b0, true);
  ov.setUint32(8, c0, true);
  ov.setUint32(12, d0, true);
  return out;
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + key[i % key.length]) & 0xff;
    const tmp = S[i];
    S[i] = S[j];
    S[j] = tmp;
  }
  const out = new Uint8Array(data.length);
  let x = 0;
  let y = 0;
  for (let k = 0; k < data.length; k++) {
    x = (x + 1) & 0xff;
    y = (y + S[x]) & 0xff;
    const tmp = S[x];
    S[x] = S[y];
    S[y] = tmp;
    out[k] = data[k] ^ S[(S[x] + S[y]) & 0xff];
  }
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const a of arrays) {
    out.set(a, pos);
    pos += a.length;
  }
  return out;
}

function padPassword(password: string): Uint8Array {
  const enc = new TextEncoder().encode(password);
  const out = new Uint8Array(32);
  if (enc.length >= 32) {
    out.set(enc.slice(0, 32));
  } else {
    out.set(enc);
    out.set(PADDING.slice(0, 32 - enc.length), enc.length);
  }
  return out;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

function int32LE(val: number): Uint8Array {
  const out = new Uint8Array(4);
  const v = new DataView(out.buffer);
  v.setInt32(0, val, true);
  return out;
}

function computeObjectKey(fileKey: Uint8Array, objNum: number, genNum: number): Uint8Array {
  const extra = new Uint8Array([
    objNum & 0xff,
    (objNum >>> 8) & 0xff,
    (objNum >>> 16) & 0xff,
    genNum & 0xff,
    (genNum >>> 8) & 0xff,
  ]);
  const hash = md5(concatBytes(fileKey, extra));
  return hash.slice(0, Math.min(fileKey.length + 5, 16));
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return out;
}

function escapePdfLiteral(bytes: Uint8Array): Uint8Array {
  const out: number[] = [0x28]; // '('
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0x28 || b === 0x29 || b === 0x5c) {
      out.push(0x5c, b);
    } else if (b === 0x0d) {
      out.push(0x5c, 0x72);
    } else if (b === 0x0a) {
      out.push(0x5c, 0x6e);
    } else {
      out.push(b);
    }
  }
  out.push(0x29); // ')'
  return new Uint8Array(out);
}

function unescapePdfLiteral(bytes: Uint8Array): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0x5c && i + 1 < bytes.length) {
      i++;
      const next = bytes[i];
      if (next === 0x6e) out.push(0x0a);
      else if (next === 0x72) out.push(0x0d);
      else if (next === 0x74) out.push(0x09);
      else if (next === 0x62) out.push(0x08);
      else if (next === 0x66) out.push(0x0c);
      else if (next >= 0x30 && next <= 0x37) {
        let oct = String.fromCharCode(next);
        if (i + 1 < bytes.length && bytes[i + 1] >= 0x30 && bytes[i + 1] <= 0x37) {
          oct += String.fromCharCode(bytes[++i]);
        }
        if (i + 1 < bytes.length && bytes[i + 1] >= 0x30 && bytes[i + 1] <= 0x37) {
          oct += String.fromCharCode(bytes[++i]);
        }
        out.push(parseInt(oct, 8) & 0xff);
      } else if (next === 0x0a || next === 0x0d) {
        if (next === 0x0d && i + 1 < bytes.length && bytes[i + 1] === 0x0a) i++;
      } else {
        out.push(next);
      }
    } else {
      out.push(bytes[i]);
    }
  }
  return new Uint8Array(out);
}

function encryptDictStrings(body: Uint8Array, objKey: Uint8Array): Uint8Array {
  // Encrypts literal (...) and hex <...> strings outside streams, leaving << >> dicts intact
  const parts: Uint8Array[] = [];
  let i = 0;
  let last = 0;
  while (i < body.length) {
    const c = body[i];
    if (c === 0x28) {
      // '(' literal string
      parts.push(body.subarray(last, i));
      let j = i + 1;
      let depth = 1;
      while (j < body.length && depth > 0) {
        if (body[j] === 0x5c) {
          j += 2;
          continue;
        }
        if (body[j] === 0x28) depth++;
        else if (body[j] === 0x29) depth--;
        j++;
      }
      const raw = body.subarray(i + 1, j - 1);
      const plain = unescapePdfLiteral(raw);
      const enc = rc4(objKey, plain);
      parts.push(escapePdfLiteral(enc));
      i = j;
      last = j;
    } else if (c === 0x3c && body[i + 1] !== 0x3c) {
      // '<' hex string (not '<<')
      parts.push(body.subarray(last, i));
      let j = i + 1;
      while (j < body.length && body[j] !== 0x3e) j++;
      const hexStr = bytesToLatin1(body.subarray(i + 1, j)).replace(/\s+/g, '');
      const paddedHex = hexStr.length % 2 === 1 ? `${hexStr}0` : hexStr;
      const plain = new Uint8Array(paddedHex.length / 2);
      for (let k = 0; k < plain.length; k++) {
        plain[k] = parseInt(paddedHex.slice(k * 2, k * 2 + 2), 16) || 0;
      }
      const enc = rc4(objKey, plain);
      parts.push(latin1ToBytes(`<${toHex(enc)}>`));
      i = j + 1;
      last = i;
    } else if (c === 0x3c && body[i + 1] === 0x3c) {
      i += 2;
    } else if (c === 0x3e && body[i + 1] === 0x3e) {
      i += 2;
    } else {
      i++;
    }
  }
  parts.push(body.subarray(last));
  return concatBytes(...parts);
}

/**
 * Encrypts an uncompressed PDF byte array with RC4-128 Standard Security Handler.
 */
export function encryptPdfBytes(
  rawPdfBytes: Uint8Array,
  userPassword: string,
  ownerPassword: string,
  allowPrint = true,
  allowCopy = true,
): Uint8Array {
  // Permission bitfield (PDF 1.7 Table 22)
  let P = -3904; // base reserved bits
  if (allowPrint) P |= 1 << 2; // bit 3
  if (allowCopy) P |= 1 << 4; // bit 5
  P |= 1 << 8; // bit 9 fill forms
  P |= 1 << 9; // bit 10 accessibility
  P |= 1 << 11; // bit 12 high quality print

  const effectiveOwner = ownerPassword || userPassword;
  const userPad = padPassword(userPassword);
  const ownerPad = padPassword(effectiveOwner);

  // Algorithm 3: Owner hash (O)
  let oKey = md5(ownerPad);
  for (let i = 0; i < 50; i++) oKey = md5(oKey);
  let O = rc4(oKey.slice(0, 16), userPad);
  for (let i = 1; i <= 19; i++) {
    const tmp = oKey.slice(0, 16).map((b) => b ^ i);
    O = rc4(tmp, O);
  }

  // Generate 16-byte random file ID
  const fileId = new Uint8Array(16);
  crypto.getRandomValues(fileId);

  // Algorithm 2: File encryption key (16 bytes for R=3, 128-bit)
  let key = md5(concatBytes(userPad, O, int32LE(P), fileId));
  for (let i = 0; i < 50; i++) key = md5(key.slice(0, 16));
  const fileKey = key.slice(0, 16);

  // Algorithm 5: User hash (U)
  let U = rc4(fileKey, md5(concatBytes(PADDING, fileId)));
  for (let i = 1; i <= 19; i++) {
    const tmp = fileKey.map((b) => b ^ i);
    U = rc4(tmp, U);
  }
  U = concatBytes(U, new Uint8Array(16)); // pad to 32 bytes

  // Parse indirect objects from raw pdf-lib bytes (useObjectStreams: false)
  const pdfStr = bytesToLatin1(rawPdfBytes);
  const rootMatch = pdfStr.match(/\/Root\s+(\d+)\s+(\d+)\s+R/);
  const infoMatch = pdfStr.match(/\/Info\s+(\d+)\s+(\d+)\s+R/);
  if (!rootMatch) {
    throw new Error('PDF tuzilmasida /Root obyekti topilmadi.');
  }

  const rootRef = `${rootMatch[1]} ${rootMatch[2]} R`;
  const infoRef = infoMatch ? `${infoMatch[1]} ${infoMatch[2]} R` : null;

  const objRegex = /(\d+)\s+(\d+)\s+obj\r?\n/g;
  interface ParsedObj {
    num: number;
    gen: number;
    bytes: Uint8Array;
  }

  const objects: ParsedObj[] = [];
  let maxObjNum = 0;
  let match: RegExpExecArray | null;

  while ((match = objRegex.exec(pdfStr)) !== null) {
    const objNum = parseInt(match[1], 10);
    const genNum = parseInt(match[2], 10);
    if (objNum > maxObjNum) maxObjNum = objNum;
    const contentStart = match.index + match[0].length;
    const endIdx = pdfStr.indexOf('endobj', contentStart);
    if (endIdx === -1) continue;

    const rawBody = rawPdfBytes.subarray(contentStart, endIdx);
    const bodyStr = pdfStr.slice(contentStart, endIdx);
    const objKey = computeObjectKey(fileKey, objNum, genNum);

    // Check if object has a stream
    const streamMatch = bodyStr.match(/\bstream(\r\n|\n|\r)/);
    let finalBody: Uint8Array;
    if (streamMatch && streamMatch.index !== undefined) {
      const dictBytes = rawBody.subarray(0, streamMatch.index);
      const streamDataStart = streamMatch.index + streamMatch[0].length;
      const endStreamIdx = bodyStr.lastIndexOf('endstream');
      let streamEnd = endStreamIdx;
      // trim single trailing EOL before endstream
      if (streamEnd > streamDataStart && rawBody[streamEnd - 1] === 0x0a) streamEnd--;
      if (streamEnd > streamDataStart && rawBody[streamEnd - 1] === 0x0d) streamEnd--;
      const streamBytes = rawBody.subarray(streamDataStart, streamEnd);
      const encStream = rc4(objKey, streamBytes);
      const encDict = encryptDictStrings(dictBytes, objKey);
      // Adjust /Length if present and literal
      const updatedDictStr = bytesToLatin1(encDict).replace(
        /\/Length\s+\d+/,
        `/Length ${encStream.length}`,
      );
      finalBody = concatBytes(
        latin1ToBytes(`${updatedDictStr}stream\n`),
        encStream,
        latin1ToBytes('\nendstream\n'),
      );
    } else {
      finalBody = encryptDictStrings(rawBody, objKey);
    }

    objects.push({ num: objNum, gen: genNum, bytes: finalBody });
    objRegex.lastIndex = endIdx + 6;
  }

  const encryptObjNum = maxObjNum + 1;
  const encryptDict = `<<\n/Filter /Standard\n/V 2\n/R 3\n/Length 128\n/P ${P}\n/O <${toHex(O)}>\n/U <${toHex(U)}>\n>>\n`;
  objects.push({
    num: encryptObjNum,
    gen: 0,
    bytes: latin1ToBytes(encryptDict),
  });

  objects.sort((a, b) => a.num - b.num);

  // Build final PDF bytes with clean xref table
  const chunks: Uint8Array[] = [
    latin1ToBytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'),
  ];
  let offset = chunks[0].length;
  const xrefEntries: string[] = ['0000000000 65535 f \n'];
  const offsetMap = new Map<number, number>();

  for (const obj of objects) {
    offsetMap.set(obj.num, offset);
    const header = latin1ToBytes(`${obj.num} ${obj.gen} obj\n`);
    const footer = latin1ToBytes(obj.bytes[obj.bytes.length - 1] === 0x0a ? 'endobj\n' : '\nendobj\n');
    chunks.push(header, obj.bytes, footer);
    offset += header.length + obj.bytes.length + footer.length;
  }

  const totalSize = encryptObjNum + 1;
  for (let i = 1; i < totalSize; i++) {
    const pos = offsetMap.get(i);
    if (pos !== undefined) {
      xrefEntries.push(`${String(pos).padStart(10, '0')} 00000 n \n`);
    } else {
      xrefEntries.push('0000000000 65535 f \n');
    }
  }

  const xrefOffset = offset;
  const idHex = toHex(fileId);
  const trailer =
    `xref\n0 ${totalSize}\n${xrefEntries.join('')}` +
    `trailer\n<<\n/Size ${totalSize}\n/Root ${rootRef}\n` +
    (infoRef ? `/Info ${infoRef}\n` : '') +
    `/Encrypt ${encryptObjNum} 0 R\n/ID [<${idHex}> <${idHex}>]\n>>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(latin1ToBytes(trailer));
  return concatBytes(...chunks);
}

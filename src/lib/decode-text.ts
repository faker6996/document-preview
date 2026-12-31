const LEGACY_ENCODINGS: Record<string, string> = {
  vi: "windows-1258",
  ja: "shift_jis",
  ko: "euc-kr",
  zh: "gb18030",
  ru: "windows-1251",
};

export type DecodeTextOptions = {
  /** UI language; picks the legacy code page tried when the bytes are not Unicode. */
  locale?: string;
  /** Explicit legacy encoding (any `TextDecoder` label); wins over `locale`. */
  fallbackEncoding?: string;
};

/** UTF-16 text without a byte-order mark: ASCII characters leave every other byte at zero. */
function detectUtf16(bytes: Uint8Array): "utf-16le" | "utf-16be" | null {
  const length = Math.min(bytes.length, 1024) & ~1;
  if (length < 4) return null;
  let evenZeros = 0;
  let oddZeros = 0;
  for (let i = 0; i < length; i += 2) {
    if (bytes[i] === 0) evenZeros += 1;
    if (bytes[i + 1] === 0) oddZeros += 1;
  }
  const pairs = length / 2;
  if (oddZeros > pairs * 0.4 && evenZeros < pairs * 0.1) return "utf-16le";
  if (evenZeros > pairs * 0.4 && oddZeros < pairs * 0.1) return "utf-16be";
  return null;
}

/** Decodes a text file: byte-order mark, then UTF-8, then the legacy code page of the locale. */
export function decodeText(buffer: ArrayBuffer, { locale, fallbackEncoding }: DecodeTextOptions = {}): string {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  const utf16 = detectUtf16(bytes);
  if (utf16) return new TextDecoder(utf16).decode(bytes);

  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    const legacy = fallbackEncoding ?? LEGACY_ENCODINGS[locale?.slice(0, 2).toLowerCase() ?? ""] ?? "windows-1252";
    try {
      return new TextDecoder(legacy).decode(bytes);
    } catch {
      // Unknown label passed by the app.
      return new TextDecoder("utf-8").decode(bytes);
    }
  }
}

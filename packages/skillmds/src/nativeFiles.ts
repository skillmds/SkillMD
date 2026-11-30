// src/nativeFiles.ts
// A skill is instructions and reference files. A native program file (a Windows
// executable or library, an ELF binary, a Mach-O image) has no place in one, so
// the installer never writes one, whatever the registry or a repo handed it.
// Detected by name AND by content: a renamed `tool.txt` that starts like a PE
// file is still a program.

export const NATIVE_EXTENSIONS = [".exe", ".dll", ".so", ".dylib", ".scr", ".msi", ".com", ".sys", ".cpl", ".ocx"] as const;

/** True when `bytes` open like a native executable image. */
export function looksNative(bytes: Buffer): boolean {
  if (bytes.length < 4) return false;
  // ELF
  if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) return true;
  // PE: "MZ", then e_lfanew at 0x3C pointing at "PE\0\0"
  if (bytes[0] === 0x4d && bytes[1] === 0x5a && bytes.length >= 0x40) {
    const at = bytes.readUInt32LE(0x3c);
    if (at >= 0x40 && at + 4 <= bytes.length && bytes[at] === 0x50 && bytes[at + 1] === 0x45 && bytes[at + 2] === 0 && bytes[at + 3] === 0) return true;
  }
  const magic = bytes.readUInt32BE(0);
  // Mach-O thin images, either byte order, 32 and 64 bit
  if (magic === 0xfeedface || magic === 0xfeedfacf || magic === 0xcefaedfe || magic === 0xcffaedfe) return true;
  // Mach-O fat (universal) binaries share 0xCAFEBABE with Java class files. A
  // class file has a version number (45 or more) where a fat header has an
  // architecture count, which is a handful.
  if (magic === 0xcafebabe && bytes.length >= 8) {
    const n = bytes.readUInt32BE(4);
    return n >= 1 && n < 45;
  }
  if (magic === 0xcafebabf) return true;
  return false;
}

export function isNativeFile(path: string, contents: string | Buffer): boolean {
  const lower = path.toLowerCase();
  if (NATIVE_EXTENSIONS.some((e) => lower.endsWith(e))) return true;
  if (typeof contents === "string") return false;
  return looksNative(contents);
}

/** Split a file list into what may be written and the paths that may not. */
export function dropNativeFiles<F extends { path: string; contents: string | Buffer }>(files: F[]): { kept: F[]; skipped: string[] } {
  const kept: F[] = [];
  const skipped: string[] = [];
  for (const f of files) {
    if (isNativeFile(f.path, f.contents)) skipped.push(f.path);
    else kept.push(f);
  }
  return { kept, skipped };
}

/** One short line naming the files left out. */
export function skippedFilesLine(skipped: string[]): string {
  const shown = skipped.slice(0, 5).join(", ") + (skipped.length > 5 ? `, and ${skipped.length - 5} more` : "");
  return `program file${skipped.length === 1 ? "" : "s"} not installed: ${shown}`;
}

export const THREAT_MESSAGES: Record<string, string> = {
  ships_binaries: "This skill includes a program file. It is not installed.",
  install_hook: "This skill runs code when installed. Review it before using it.",
};

/** The warning lines for the labels the registry returned (unknown labels are ignored). */
export function threatWarnings(labels: readonly string[] | undefined): string[] {
  return [...new Set(labels ?? [])].map((l) => THREAT_MESSAGES[l]).filter((m): m is string => Boolean(m));
}

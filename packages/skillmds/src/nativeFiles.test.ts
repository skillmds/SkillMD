import { describe, it, expect } from "vitest";
import { dropNativeFiles, isNativeFile, looksNative, skippedFilesLine, threatWarnings } from "./nativeFiles.js";

export function fakePe(): Buffer {
  const b = Buffer.alloc(0x100);
  b.write("MZ", 0, "latin1");
  b.writeUInt32LE(0x80, 0x3c);
  b.write("PE\0\0", 0x80, "latin1");
  return b;
}

describe("looksNative", () => {
  it("recognises a PE image", () => expect(looksNative(fakePe())).toBe(true));
  it("does not take bare MZ text for a PE image", () => expect(looksNative(Buffer.from("MZ is a notes file about things"))).toBe(false));
  it("recognises ELF", () => expect(looksNative(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0]))).toBe(true));
  it("recognises thin Mach-O in both byte orders", () => {
    expect(looksNative(Buffer.from([0xcf, 0xfa, 0xed, 0xfe, 7, 0, 0, 1]))).toBe(true);
    expect(looksNative(Buffer.from([0xfe, 0xed, 0xfa, 0xce, 0, 0, 0, 7]))).toBe(true);
  });
  it("recognises a fat Mach-O but not a Java class file", () => {
    expect(looksNative(Buffer.from([0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 2, 0, 0, 0, 0]))).toBe(true);
    expect(looksNative(Buffer.from([0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 0x3d, 0, 0, 0, 0]))).toBe(false);
  });
  it("leaves ordinary text and short buffers alone", () => {
    expect(looksNative(Buffer.from("# hello"))).toBe(false);
    expect(looksNative(Buffer.from("MZ"))).toBe(false);
  });
});

describe("isNativeFile / dropNativeFiles", () => {
  it("catches by extension, case-insensitively, whatever the bytes", () => {
    for (const n of ["a.exe", "b.DLL", "c.so", "d.dylib", "e.scr", "f.msi", "g.com", "h.sys", "i.cpl", "j.ocx"]) expect(isNativeFile(n, "x")).toBe(true);
  });
  it("catches a renamed executable by content", () => {
    expect(isNativeFile("tool.txt", fakePe())).toBe(true);
  });
  it("keeps text, scripts and a Java class file", () => {
    expect(isNativeFile("scripts/run.sh", Buffer.from("#!/bin/sh\n"))).toBe(false);
    expect(isNativeFile("Foo.class", Buffer.from([0xca, 0xfe, 0xba, 0xbe, 0, 0, 0, 0x3d]))).toBe(false);
  });
  it("splits a list", () => {
    const r = dropNativeFiles([{ path: "SKILL.md", contents: "x" }, { path: "tool.txt", contents: fakePe() }, { path: "libcurl.dll", contents: Buffer.from("x") }]);
    expect(r.kept.map((f) => f.path)).toEqual(["SKILL.md"]);
    expect(r.skipped).toEqual(["tool.txt", "libcurl.dll"]);
  });
});

describe("messages", () => {
  it("lists skipped files in one short line", () => {
    expect(skippedFilesLine(["a.exe"])).toBe("program file not installed: a.exe");
    expect(skippedFilesLine(["1", "2", "3", "4", "5", "6", "7"])).toBe("program files not installed: 1, 2, 3, 4, 5, and 2 more");
  });
  it("words the threat labels plainly and ignores unknown ones", () => {
    expect(threatWarnings(["ships_binaries", "install_hook", "other", "install_hook"])).toEqual([
      "This skill includes a program file. It is not installed.",
      "This skill runs code when installed. Review it before using it.",
    ]);
    expect(threatWarnings(undefined)).toEqual([]);
  });
});

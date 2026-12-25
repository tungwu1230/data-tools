import { describe, it, expect } from "vitest";
import { decodeCsvBytes } from "./encoding.js";

const utf8 = (text) => new TextEncoder().encode(text);
// "編號,姓名\n1,王小明\n" as saved by Excel on Traditional Chinese Windows
const BIG5 = Uint8Array.from([
  0xbd, 0x73, 0xb8, 0xb9, 0x2c, 0xa9, 0x6d, 0xa6, 0x57, 0x0a, 0x31, 0x2c, 0xa4, 0xfd, 0xa4, 0x70, 0xa9, 0xfa,
  0x0a,
]);

describe("decodeCsvBytes", () => {
  it("reads UTF-8, dropping a leading BOM", () => {
    expect(decodeCsvBytes(utf8("\uFEFF編號\n1\n"))).toEqual({
      text: "編號\n1\n",
      encoding: "UTF-8",
      garbled: false,
    });
  });

  it("falls back to Big5 when the bytes are not valid UTF-8", () => {
    expect(decodeCsvBytes(BIG5)).toEqual({ text: "編號,姓名\n1,王小明\n", encoding: "Big5", garbled: false });
  });

  it("accepts an ArrayBuffer and an empty file", () => {
    expect(decodeCsvBytes(BIG5.buffer).encoding).toBe("Big5");
    expect(decodeCsvBytes(new ArrayBuffer(0))).toEqual({ text: "", encoding: "UTF-8", garbled: false });
  });

  it("keeps UTF-8 but flags it when only a few bytes are damaged", () => {
    const bytes = utf8("姓名\n王小明\n陳美麗\n臺北市\n高雄市\n").slice();
    bytes[0] = 0xff;
    const result = decodeCsvBytes(bytes);
    expect(result.encoding).toBe("UTF-8");
    expect(result.garbled).toBe(true);
    expect(result.text).toContain("王小明");
  });
});

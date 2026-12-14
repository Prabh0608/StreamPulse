import { describe, expect, it } from "vitest";
import { CHUNK_SIZE, parseRange } from "../src/modules/streaming.utils.js";

describe("parseRange", () => {
  it("parses an explicit range", () => {
    expect(parseRange("bytes=100-200", 1000)).toEqual({
      start: 100,
      end: 200,
    });
  });

  it("limits open-ended ranges to the chunk size", () => {
    expect(parseRange("bytes=0-", CHUNK_SIZE * 2)).toEqual({
      start: 0,
      end: CHUNK_SIZE - 1,
    });
  });

  it("parses suffix ranges", () => {
    expect(parseRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
  });

  it("clamps the end to the file size", () => {
    expect(parseRange("bytes=900-2000", 1000)).toEqual({
      start: 900,
      end: 999,
    });
  });

  it.each([undefined, "", "items=0-10", "bytes=1000-1001", "bytes=abc-def"])(
    "rejects invalid range %s",
    (range) => {
      expect(parseRange(range, 1000)).toBeNull();
    },
  );
});

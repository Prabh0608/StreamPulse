import { describe, expect, it } from "vitest";
import {
  createVtt,
  formatTimestamp,
  getSpriteConfig,
} from "../src/workers/video.worker.utils.js";

describe("formatTimestamp", () => {
  it("formats hours, minutes, seconds, and milliseconds", () => {
    expect(formatTimestamp(3661.234)).toBe("01:01:01.234");
  });

  it("pads sub-minute timestamps", () => {
    expect(formatTimestamp(5)).toBe("00:00:05.000");
  });
});

describe("getSpriteConfig", () => {
  it("uses two-second intervals for short videos", () => {
    expect(getSpriteConfig(90, 1920, 1080)).toMatchObject({
      interval: 2,
      thumbnailCount: 45,
      thumbnailWidth: 320,
      thumbnailHeight: 180,
    });
  });

  it("caps long videos at 100 thumbnails", () => {
    expect(getSpriteConfig(3600, 1920, 1080)).toMatchObject({
      interval: 36,
      thumbnailCount: 100,
      columns: 10,
      rows: 10,
    });
  });

  it("keeps thumbnail height even for portrait videos", () => {
    expect(getSpriteConfig(10, 1080, 1920).thumbnailHeight % 2).toBe(0);
  });
});

describe("createVtt", () => {
  it("creates cues with bounded end times and sprite coordinates", () => {
    const vtt = createVtt("video-sprite.jpg", 5, {
      interval: 2,
      columns: 2,
      thumbnailCount: 3,
      thumbnailWidth: 320,
      thumbnailHeight: 180,
    });

    expect(vtt).toContain("WEBVTT");
    expect(vtt).toContain("00:00:00.000 --> 00:00:02.000");
    expect(vtt).toContain("00:00:04.000 --> 00:00:05.000");
    expect(vtt).toContain("video-sprite.jpg#xywh=0,180,320,180");
  });
});

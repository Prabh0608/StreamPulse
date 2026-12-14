const MAX_SPRITE_COLUMNS = 10;
const MAX_SPRITE_ROWS = 10;
const MAX_SPRITE_THUMBNAILS = MAX_SPRITE_COLUMNS * MAX_SPRITE_ROWS;
const THUMBNAIL_WIDTH = 320;

export const formatTimestamp = (seconds) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = (seconds % 60).toFixed(3).padStart(6, "0");

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${remainingSeconds}`;
};

export const getSpriteConfig = (duration, sourceWidth, sourceHeight) => {
  const baseInterval = duration <= 90 ? 2 : duration <= 600 ? 5 : 10;
  const interval = Math.max(
    baseInterval,
    Math.ceil(duration / MAX_SPRITE_THUMBNAILS),
  );
  const thumbnailCount = Math.min(
    MAX_SPRITE_THUMBNAILS,
    Math.ceil(duration / interval),
  );
  const columns = Math.min(
    MAX_SPRITE_COLUMNS,
    Math.max(1, Math.ceil(Math.sqrt(thumbnailCount))),
  );
  const rows = Math.min(
    MAX_SPRITE_ROWS,
    Math.max(1, Math.ceil(thumbnailCount / columns)),
  );
  const thumbnailHeight = Math.max(
    2,
    Math.ceil(((sourceHeight / sourceWidth) * THUMBNAIL_WIDTH) / 2) * 2,
  );

  return {
    interval,
    columns,
    rows,
    thumbnailCount,
    thumbnailWidth: THUMBNAIL_WIDTH,
    thumbnailHeight,
  };
};

export const createVtt = (spriteFileName, duration, config) => {
  const lines = ["WEBVTT", ""];

  for (let index = 0; index < config.thumbnailCount; index += 1) {
    const start = index * config.interval;
    const end = Math.min(start + config.interval, duration);
    const column = index % config.columns;
    const row = Math.floor(index / config.columns);
    const x = column * config.thumbnailWidth;
    const y = row * config.thumbnailHeight;

    lines.push(
      `${formatTimestamp(start)} --> ${formatTimestamp(end)}`,
      `${spriteFileName}#xywh=${x},${y},${config.thumbnailWidth},${config.thumbnailHeight}`,
      "",
    );
  }

  return lines.join("\n");
};

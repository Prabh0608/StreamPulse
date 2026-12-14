export const CHUNK_SIZE = 1024 * 1024;

export const parseRange = (rangeHeader, fileSize) => {
  if (!rangeHeader?.startsWith("bytes=")) return null;

  const [rangeStart, rangeEnd] = rangeHeader.slice(6).split("-");
  let start;
  let end;

  if (rangeStart === "") {
    const suffixLength = Number.parseInt(rangeEnd, 10);
    start = Math.max(fileSize - suffixLength, 0);
    end = fileSize - 1;
  } else {
    start = Number.parseInt(rangeStart, 10);
    end = rangeEnd
      ? Number.parseInt(rangeEnd, 10)
      : Math.min(start + CHUNK_SIZE - 1, fileSize - 1);
    end = Math.min(end, start + CHUNK_SIZE - 1, fileSize - 1);
  }

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    start >= fileSize ||
    end < start
  ) {
    return null;
  }

  return { start, end };
};

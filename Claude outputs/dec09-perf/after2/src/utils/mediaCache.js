import { createThumbnail } from "react-native-create-thumbnail";

/**
 * Session caches for native media work the feed repeats per card mount:
 * a video thumbnail (one decode per video uri — a post that scrolls out of
 * the list window and back, or shows in the feed AND a profile list, used
 * to decode the file again every time).
 */
const thumbnailCache = new Map(); // uri → local path | Promise<path>

export const getVideoThumbnail = (uri, timeStamp = 1000) => {
  if (!uri) return Promise.resolve(null);
  const cached = thumbnailCache.get(uri);
  if (typeof cached === "string") return Promise.resolve(cached);
  if (cached) return cached;
  const p = createThumbnail({ url: uri, timeStamp })
    .then((res) => {
      thumbnailCache.set(uri, res.path);
      return res.path;
    })
    .catch((e) => {
      thumbnailCache.delete(uri);
      throw e;
    });
  thumbnailCache.set(uri, p);
  return p;
};

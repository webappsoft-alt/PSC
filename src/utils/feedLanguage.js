import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { get } from "../services/ApiRequest";

/**
 * Feed translation language (client, Dec 7 — the feed header globe):
 * posts are translated once, after their 15-minute edit window, and the
 * reader picks which language the feed shows them in. null = as written.
 * Stored on the device; every PostCard follows it live.
 */
const KEY = "psc.feedLanguage";
// the Feed Language modal (client design, Dec 10) — the languages the server
// pre-translates every post and video into (POST_TRANSLATE_LANGS)
export const FEED_LANGUAGES = ["en", "zh", "fr", "de", "it", "es"];
export const EDIT_WINDOW_MS = 15 * 60 * 1000;
let current = null;
let loaded = false;
const listeners = new Set();

AsyncStorage.getItem(KEY)
  .then((v) => {
    loaded = true;
    // a language picked on the old full-page list that the modal no longer
    // offers → back to "as written", so the modal always shows what's on
    if (v && !FEED_LANGUAGES.includes(v)) {
      AsyncStorage.removeItem(KEY).catch(() => {});
      return;
    }
    if (v && v !== current) {
      current = v;
      listeners.forEach((l) => l(current));
    }
  })
  .catch(() => {
    loaded = true;
  });

export const getFeedLanguage = () => current;

export const setFeedLanguage = (code) => {
  current = code || null;
  listeners.forEach((l) => l(current));
  (current ? AsyncStorage.setItem(KEY, current) : AsyncStorage.removeItem(KEY)).catch(() => {});
};

export const useFeedLanguage = () => {
  const [lang, setLang] = useState(current);
  useEffect(() => {
    listeners.add(setLang);
    if (loaded && lang !== current) setLang(current);
    return () => listeners.delete(setLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return lang;
};

/** A post can be edited for 15 minutes after it is published. */
export const isPostEditable = (post) =>
  post?.status === "scheduled" ||
  Date.now() - new Date(post?.createdAt || 0).getTime() < EDIT_WINDOW_MS;

// translations fetched on demand (languages the server didn't pre-make)
const fetched = new Map(); // `${postId}|${lang}` → description[] | null | Promise

/**
 * The post's caption threads in the feed language, or null to show the
 * original. Uses the translations shipped with the post; a missing language
 * of a final post is asked once from the server (then cached there too).
 */
export const usePostTranslation = (post, lang) => {
  const id = post?._id;
  const shipped = lang ? post?.translations?.[lang]?.description : null;
  const key = `${id}|${lang}`;
  const [extra, setExtra] = useState(() => {
    const v = fetched.get(key);
    return Array.isArray(v) ? v : null;
  });
  const final = !!post?.createdAt && Date.now() - new Date(post.createdAt).getTime() >= EDIT_WINDOW_MS;
  const sameLang = !!lang && post?.sourceLang === lang;
  const needFetch = !!lang && !!id && final && !sameLang && !(shipped && shipped.length);

  useEffect(() => {
    if (!needFetch) return undefined;
    let alive = true;
    const have = fetched.get(key);
    if (Array.isArray(have)) {
      setExtra(have);
      return undefined;
    }
    if (have === null) return undefined;
    const p =
      have instanceof Promise
        ? have
        : get(`posts/${id}/translation?lang=${encodeURIComponent(lang)}`)
            .then((r) => {
              const d = r?.data?.data;
              const v = Array.isArray(d?.description) && d.description.length ? d.description : null;
              fetched.set(key, v);
              return v;
            })
            .catch(() => {
              fetched.set(key, null);
              return null;
            });
    if (!(have instanceof Promise)) fetched.set(key, p);
    p.then((v) => alive && setExtra(v));
    return () => {
      alive = false;
    };
  }, [needFetch, key, id, lang]);

  if (!lang || sameLang) return null;
  if (shipped && shipped.length) return shipped;
  return extra;
};

// ─── video subtitles in the feed language ────────────────────────────────

const subFetched = new Map(); // `${postId}|${lang}` → lines[] | null | Promise
const baseLang = (l) => String(l || "").slice(0, 2).toLowerCase();

/**
 * The post's caption phrases in the feed language ([{ startMs, endMs, text }])
 * or null to show the spoken captions. Uses the translations shipped with the
 * post (`subtitleTranslations`), else asks the server once (it translates and
 * caches). `spokenLang` / `ready` come from the post or its live-caption poll.
 */
export const useSubtitleTranslation = (post, lang, { spokenLang, ready } = {}) => {
  const id = post?._id;
  const spoken = spokenLang || post?.subtitlesLanguage || "";
  const sameLang = !!lang && !!spoken && baseLang(spoken) === baseLang(lang);
  const shipped = lang && !sameLang ? post?.subtitleTranslations?.[lang] : null;
  const key = `${id}|${lang}`;
  const [extra, setExtra] = useState(() => {
    const v = subFetched.get(key);
    return Array.isArray(v) ? v : null;
  });
  const needFetch = !!lang && !!id && !!ready && !sameLang && !(shipped && shipped.length);

  useEffect(() => {
    if (!needFetch) return undefined;
    let alive = true;
    const have = subFetched.get(key);
    if (Array.isArray(have)) {
      setExtra(have);
      return undefined;
    }
    if (have === null) return undefined;
    const p =
      have instanceof Promise
        ? have
        : get(`posts/${id}/subtitles/translation?lang=${encodeURIComponent(lang)}`)
            .then((r) => {
              const d = r?.data?.data;
              const v = Array.isArray(d?.lines) && d.lines.length ? d.lines : null;
              // pending (captions not ready on the server yet): ask again later
              if (d?.pending) subFetched.delete(key);
              else subFetched.set(key, v);
              return v;
            })
            .catch(() => {
              // older server without the route / translation failed: show
              // the spoken captions, don't retry on every render
              subFetched.set(key, null);
              return null;
            });
    if (!(have instanceof Promise)) subFetched.set(key, p);
    p.then((v) => alive && setExtra(v));
    return () => {
      alive = false;
    };
  }, [needFetch, key, id, lang]);

  if (!lang || sameLang) return null;
  if (shipped && shipped.length) return shipped;
  return extra;
};

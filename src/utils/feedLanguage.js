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
export const EDIT_WINDOW_MS = 15 * 60 * 1000;
let current = null;
let loaded = false;
const listeners = new Set();

AsyncStorage.getItem(KEY)
  .then((v) => {
    loaded = true;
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

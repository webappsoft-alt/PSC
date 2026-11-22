import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import { post } from "../services/ApiRequest";

/**
 * Feed tags (client, Nov 2026 — Threads "communities"): a tag added from
 * Search ("+" on a #tag row) or switched on as a sub-category in Pick Your
 * Interests becomes a "#tag ×" chip in the Home feed header (Viral's Reels
 * hashtag chips). Saved on device, newest first.
 *
 * Tags are lowercase with no spaces: "Elon MuSk" → "elonmusk".
 */
export const FEED_TAGS_STORAGE_KEY = "psc.feedTags";
export const FEED_TAGS_CHANGED_EVENT = "FEED_TAGS_CHANGED";

const stripAccents = (s) => {
  try {
    return typeof s.normalize === "function"
      ? s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      : s;
  } catch (e) {
    return s;
  }
};

export const normalizeTag = (value) =>
  stripAccents(String(value || "").toLowerCase()).replace(/[^a-z0-9_]/g, "");

let cache = null;

export async function loadFeedTags() {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(FEED_TAGS_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(list) ? list.map(normalizeTag).filter(Boolean) : [];
  } catch (e) {
    cache = [];
  }
  return cache;
}

async function persist(next) {
  cache = [...new Set(next.map(normalizeTag).filter(Boolean))];
  try {
    await AsyncStorage.setItem(FEED_TAGS_STORAGE_KEY, JSON.stringify(cache));
  } catch (e) {
    // best effort — keep the in-memory value
  }
  DeviceEventEmitter.emit(FEED_TAGS_CHANGED_EVENT, cache);
  return cache;
}

// backend "N following" count (POST /hashtag/follow); best effort
const syncFollow = (tag, follow) =>
  post("hashtag/follow", { tag, follow }).catch(() => {});

export async function addFeedTag(tag) {
  const t = normalizeTag(tag);
  if (!t) return loadFeedTags();
  const list = await loadFeedTags();
  syncFollow(t, true);
  return persist([t, ...list.filter((x) => x !== t)]);
}

export async function removeFeedTag(tag) {
  const t = normalizeTag(tag);
  const list = await loadFeedTags();
  syncFollow(t, false);
  return persist(list.filter((x) => x !== t));
}

export async function setFeedTagEnabled(tag, enabled) {
  return enabled ? addFeedTag(tag) : removeFeedTag(tag);
}

/** live list of the user's feed tags */
export function useFeedTags() {
  const [tags, setTags] = useState(() => cache || []);
  useEffect(() => {
    let alive = true;
    loadFeedTags().then((list) => alive && setTags(list));
    const sub = DeviceEventEmitter.addListener(FEED_TAGS_CHANGED_EVENT, (list) =>
      setTags(Array.isArray(list) ? list : []),
    );
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return tags;
}

/**
 * Figma Select-Topic-Feed (7409:3178): sub-categories under a topic. Each
 * one is a tag (rss_feed icon, like the Search #tag rows): switching it on
 * adds its tag to the feed.
 */
export const TOPIC_SUBCATEGORIES = {
  Technology: ["Artificial Intelligence", "Software", "Mobile Development", "UI/UX", "Cybersecurity", "Robotic"],
  Finance: ["Stock Market", "Crypto", "Forex", "Entrepreneurship", "Banking", "Real Estate"],
  Sports: ["Football", "Basketball", "American Football", "Motorsports", "Chess", "Tennis", "Golf"],
};

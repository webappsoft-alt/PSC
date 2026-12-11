import { useEffect, useRef } from "react";

/**
 * Which page of the tab pager is on screen, as a tiny external store.
 *
 * Perf (Dec 9 profile): passing `isFocusedPage` as a prop re-rendered a
 * whole page (its lists, rails, animated views — then a Fabric commit of
 * all of it) every time ANY tab changed, for the page being left and the
 * one being shown. Pages that only need the focus for effects (reload
 * quietly, reset the nav hide…) subscribe here instead and never re-render
 * for it.
 */
let focusedPage = -1;
const listeners = new Set();

export const getFocusedPagerPage = () => focusedPage;

export const setFocusedPagerPage = (page) => {
  if (page === focusedPage) return;
  focusedPage = page;
  listeners.forEach((l) => {
    try {
      l(focusedPage);
    } catch (e) {
      /* a listener must never break the others */
    }
  });
};

/**
 * Run `onChange(isFocused)` whenever this page gains or loses focus (and
 * once on mount with the current state). No re-render is involved; the
 * latest callback is always the one called.
 */
export const usePageFocusEffect = (pageIndex, onChange) => {
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  useEffect(() => {
    let last = focusedPage === pageIndex;
    cbRef.current?.(last);
    const l = (page) => {
      const next = page === pageIndex;
      if (next === last) return;
      last = next;
      cbRef.current?.(next);
    };
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, [pageIndex]);
};

/**
 * Is the tab pager moving right now? (TabStack feeds it from the pager's
 * scroll-state / scroll events.) A post card swipe and a pager swipe start
 * from the same finger: the pager lock a card asks for is a prop and lands a
 * few frames late, so on a fast swipe BOTH moved — the pager went to the
 * camera AND the card's swipe pushed the post detail underneath it (client
 * recording, Dec 11). The card checks this and gives the gesture up.
 */
let pagerScrollState = "idle";
let pagerStateAt = 0;
let pagerLastMoveAt = 0;
export const notePagerScrollState = (state) => {
  pagerScrollState = state;
  pagerStateAt = Date.now();
};
export const notePagerMoved = () => {
  pagerLastMoveAt = Date.now();
};
// Movement only — a scroll state alone can stay stale: a drag the card's pan
// cancelled, or a programmatic page change, may never report "idle", and a
// stuck "dragging" made every later card swipe give up (no post detail).
export const isPagerMoving = (withinMs = 150) => {
  const now = Date.now();
  if (now - pagerLastMoveAt < withinMs) return true;
  return pagerScrollState !== "idle" && now - pagerStateAt < Math.max(withinMs, 300);
};

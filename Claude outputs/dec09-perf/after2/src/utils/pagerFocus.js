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

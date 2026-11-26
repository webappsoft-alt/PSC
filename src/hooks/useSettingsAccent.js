import { useSelector } from "react-redux";

import { accentA, getProfileTier } from "../utils/profileTier";

/**
 * Accent colour of the signed-in account's plan (client, Nov 2026: "the
 * colour in the settings for font and icons is based on the plan — it should
 * be the one colour of the plan"). Premium is silver (#9AAAC0), Premium+ and
 * regular accounts are gold (#A19375) — see utils/profileTier.
 *
 *   const accent = useSettingsAccent();          // "rgba(161, 147, 117, 1)"
 *   const muted  = useSettingsAccent(0.64);      // the Figma 64 % glyph
 */
const useSettingsAccent = (opacity = 1) => {
  const userData = useSelector((state) => state.users?.userData);
  return accentA(getProfileTier(userData), opacity);
};

export default useSettingsAccent;

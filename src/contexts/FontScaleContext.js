import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Display › Font size (Accessibility & Preferences). The Vision screen's
 * "Large texts" switch is the accessibility shortcut to the largest step, so
 * the effective scale is whichever of the two is bigger.
 */
export const FONT_SIZES = {
  small: 0.875,
  medium: 1,
  large: 1.125,
  xlarge: 1.25,
};
const FONT_SIZE_KEY = "psc-font-size";

const FontScaleContext = createContext({
  isLargeTextEnabled: false,
  setLargeTextEnabled: () => {},
  fontSize: "medium",
  setFontSize: () => {},
  fontScale: 1,
});

export const useFontScale = () => useContext(FontScaleContext);

export const FontScaleProvider = ({ children }) => {
  const [isLargeTextEnabled, setIsLargeTextEnabled] = useState(false);
  const [fontSize, setFontSizeState] = useState("medium");
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const loadFontScalePreference = async () => {
      try {
        const savedPreference = await AsyncStorage.getItem("isLargeTextEnabled");
        if (savedPreference !== null) {
          setIsLargeTextEnabled(JSON.parse(savedPreference));
        }
        const savedSize = await AsyncStorage.getItem(FONT_SIZE_KEY);
        if (savedSize && FONT_SIZES[savedSize]) {
          setFontSizeState(savedSize);
        }
      } catch (error) {
        console.error("Error loading font scale preference:", error);
      } finally {
        setIsLoaded(true);
      }
    };

    loadFontScalePreference();
  }, []);

  const setLargeTextEnabled = async (enabled) => {
    try {
      setIsLargeTextEnabled(enabled);
      await AsyncStorage.setItem("isLargeTextEnabled", JSON.stringify(enabled));
    } catch (error) {
      console.error("Error saving font scale preference:", error);
    }
  };

  const setFontSize = async (size) => {
    if (!FONT_SIZES[size]) return;
    try {
      setFontSizeState(size);
      await AsyncStorage.setItem(FONT_SIZE_KEY, size);
    } catch (error) {
      console.error("Error saving font size preference:", error);
    }
  };

  const fontScale = Math.max(
    FONT_SIZES[fontSize] || 1,
    isLargeTextEnabled ? FONT_SIZES.xlarge : 1,
  );

  // Prevent rendering children until preference is loaded to avoid jumpy layout
  if (!isLoaded) {
    return null;
  }

  return (
    <FontScaleContext.Provider
      value={{
        isLargeTextEnabled,
        setLargeTextEnabled,
        fontSize,
        setFontSize,
        fontScale,
      }}
    >
      {children}
    </FontScaleContext.Provider>
  );
};

import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

import { useMemo, Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import { findTopic, PSC_TOPIC_OPTIONS } from "../utils/feedTopics";
import {
  normalizeTag,
  setFeedTagEnabled,
  TOPIC_SUBCATEGORIES,
  useFeedTags,
} from "../utils/feedTags";
import TopicLottie, { useDeferredReady } from "./TopicLottie";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../assets/fonts";
import { Images } from "../assets/images";
import { COLORS } from "../utils/COLORS";
import CustomButton from "./CustomButton";
import CustomModal from "./CustomModal";
import CustomText from "./CustomText";
import Divider from "./Divider";
import CustomSwitch from "./CustomSwitch";
import GlassBackButton from "./GlassBackButton";
import Icons from "./Icons";
import { useTheme } from "../contexts/ThemeContext";

// Fallback default topics (used when no data is passed)
const DEFAULT_FILTERS = PSC_TOPIC_OPTIONS;

const ROW_HEIGHT = 64;
// first-open icon mounting (Viral SelectionModal ICONS_PER_FRAME)
const ICONS_PER_FRAME = 2;
let topicIconsWarmed = false;

const haptic = (type) =>
  ReactNativeHapticFeedback.trigger(type, {
    enableVibrateFallback: false,
    ignoreAndroidSystemSettings: false,
  });

function moveItem(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) {
    return list;
  }
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Viral's "Pick Your Interests" row: drag handle · topic · switch. Dragging
 * the handle lifts the row, the others slide out of the way, and the drop
 * position becomes the topic's order (= header chip order).
 */
function DraggableTopicRow({
  item,
  index,
  count,
  dragIndex,
  dragTranslation,
  onDragStart,
  onDragEnd,
  enabled,
  onToggle,
  lottieReady,
  playing,
  styles,
  colors,
  hasSubs,
  expanded,
  onExpand,
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const active = dragIndex.value;
    if (active === index) {
      return {
        zIndex: 20,
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        transform: [{ translateY: dragTranslation.value }],
      };
    }
    if (active < 0) {
      return {
        zIndex: 0,
        backgroundColor: "transparent",
        transform: [{ translateY: 0 }],
      };
    }
    const offset = Math.round(dragTranslation.value / ROW_HEIGHT);
    const target = Math.max(0, Math.min(count - 1, active + offset));
    let shift = 0;
    if (active < target && index > active && index <= target) {
      shift = -ROW_HEIGHT;
    } else if (active > target && index >= target && index < active) {
      shift = ROW_HEIGHT;
    }
    return {
      zIndex: 0,
      backgroundColor: "transparent",
      transform: [{ translateY: shift }],
    };
  });

  const dragGesture = Gesture.Pan()
    .activeOffsetY([-3, 3])
    .onStart(() => {
      dragIndex.value = index;
      dragTranslation.value = 0;
      runOnJS(onDragStart)(index);
    })
    .onUpdate((event) => {
      dragTranslation.value = event.translationY;
    })
    .onEnd(() => {
      const from = dragIndex.value;
      const offset = Math.round(dragTranslation.value / ROW_HEIGHT);
      const to = Math.max(0, Math.min(count - 1, from + offset));
      dragIndex.value = -1;
      dragTranslation.value = 0;
      runOnJS(onDragEnd)(from, to);
    })
    .onFinalize(() => {
      dragIndex.value = -1;
      dragTranslation.value = 0;
    });

  return (
    <Animated.View style={[styles.filterItem, animatedStyle]}>
      <GestureDetector gesture={dragGesture}>
        <View style={styles.dragHandle} hitSlop={8}>
          <Icons
            family="MaterialSymbolsRounded"
            name="menu"
            size={22}
            color={colors.text}
          />
        </View>
      </GestureDetector>
      <View style={[styles.row, { flex: 1 }]}>
        <TopicLottie name={item.name} ready={lottieReady} playing={playing} loop={false} />
        {/* Figma Select-Topic-Feed row: Poppins Bold Italic 14, -4%, UPPERCASE */}
        <CustomText
          label={item.name}
          color={colors.text}
          fontFamily={fonts.BoldItalic}
          fontSize={14}
          letterSpacing={-0.56}
          textTransform="uppercase"
          marginLeft={12}
          numberOfLines={1}
        />
      </View>
      <CustomSwitch value={enabled} setValue={(on) => onToggle(item.name, on)} />
      {hasSubs ? (
        // Figma Select-Topic-Feed: 32 circle white 4%, `keyboard_arrow_down`
        // 16 white 64% (open); 8 after the switch
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onExpand}
          hitSlop={6}
          style={styles.subToggle}
          accessibilityLabel={expanded ? "Hide sub-categories" : "Show sub-categories"}
        >
          <Icons
            family="MaterialSymbolsRounded"
            name="keyboard_arrow_down"
            size={16}
            color="rgba(255, 255, 255, 0.64)"
            style={{ transform: [{ rotate: expanded ? "0deg" : "-90deg" }] }}
          />
        </TouchableOpacity>
      ) : null}
    </Animated.View>
  );
}

/**
 * Figma Select-Topic-Feed sub-category rows (8560:14048): 1px white 4%
 * separator · 44 row #000000, padding 16, gap 12 — `rss_feed` 20 gold · 8 ·
 * Bold Italic 14 −4% uppercase · switch. On = the sub-category's tag is a
 * feed tag chip ("#artificialintelligence").
 */
function SubcategoryRows({ topic, feedTags, styles }) {
  return (TOPIC_SUBCATEGORIES[topic] || []).map((name) => {
    const tag = normalizeTag(name);
    return (
      <View key={name}>
        <View style={styles.subSeparator} />
        <View style={styles.subRow}>
          <View style={[styles.row, { flex: 1, gap: 8 }]}>
            <Icons family="MaterialSymbolsRounded" name="rss_feed" size={20} color="#A19375" />
            <CustomText
              label={name}
              color="#FFFFFF"
              fontFamily={fonts.BoldItalic}
              fontStyle="italic"
              fontSize={14}
              letterSpacing={-0.56}
              textTransform="uppercase"
              numberOfLines={1}
            />
          </View>
          <CustomSwitch
            value={feedTags.includes(tag)}
            setValue={(on) => setFeedTagEnabled(tag, on)}
          />
        </View>
      </View>
    );
  });
}

const FilterModal = ({
  isVisible,
  onDisable,
  onItemPress,
  title,
  subtitle,
  onConfirm,
  filters,
  data, // alias for filters to keep API flexible
  multiSelect = false, // New prop for multi-select mode
  selectedItems = [], // Array of selected items for multi-select
  singleSelect = false, // New prop for single-select mode with confirm button
  toggleMode = false, // Figma home "+" sheet: a switch per row (on = chip shown)
  enabledItems = [], // names currently on (toggleMode)
  onToggleItem, // (name, enabled) => void (toggleMode)
  onReorder, // (orderedNames) => void (toggleMode drag)
}) => {
  const insests = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [selectedIndex, setSelectedIndex] = useState(null);
  // Topic Lotties load from asset URIs off the main thread (see
  // topicAnimationSource). First open: wait for the slide-in, then mount a
  // couple of icons per frame (Viral SelectionModal); later opens have the
  // compositions cached and mount them all at once.
  const sheetSettled = useDeferredReady(isVisible, 320);
  const [mountedIcons, setMountedIcons] = useState(() =>
    topicIconsWarmed ? Number.POSITIVE_INFINITY : 0,
  );
  const lottieReady = sheetSettled || topicIconsWarmed;
  // the one icon that animates: the row just switched on / the picked row
  const [playingName, setPlayingName] = useState(null);
  const playingTimer = useRef(null);
  const playOnce = useCallback((name) => {
    if (playingTimer.current) clearTimeout(playingTimer.current);
    setPlayingName(name);
    playingTimer.current = setTimeout(() => setPlayingName(null), 1600);
  }, []);
  useEffect(() => () => playingTimer.current && clearTimeout(playingTimer.current), []);
  const feedTags = useFeedTags();
  // one topic's sub-categories open at a time (closed while dragging: the
  // drag maths assumes 64pt rows)
  const [expandedTopic, setExpandedTopic] = useState(null);
  const dragIndex = useSharedValue(-1);
  const dragTranslation = useSharedValue(0);
  const [dragging, setDragging] = useState(false);
  const [localSelectedItems, setLocalSelectedItems] = useState([]);
  const prevIsVisible = useRef(false);

  // Update local selection when modal opens (not closes)
  useEffect(() => {
    if (isVisible && !prevIsVisible.current) {
      setLocalSelectedItems(selectedItems || []);
    }
    prevIsVisible.current = isVisible;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible]);

  // Prefer externally passed data; fall back to defaults
  const items =
    filters && filters.length
      ? filters
      : data && data.length
      ? data
      : DEFAULT_FILTERS;

  useEffect(() => {
    if (!isVisible) {
      if (!topicIconsWarmed) setMountedIcons(0);
      return undefined;
    }
    if (topicIconsWarmed || !sheetSettled) return undefined;
    if (mountedIcons >= items.length) {
      topicIconsWarmed = true;
      return undefined;
    }
    const frame = requestAnimationFrame(() =>
      setMountedIcons((n) => Math.min(n + ICONS_PER_FRAME, items.length)),
    );
    return () => cancelAnimationFrame(frame);
  }, [isVisible, sheetSettled, mountedIcons, items.length]);

  const handleItemToggle = (item) => {
    if (toggleMode) {
      const on = !enabledItems.includes(item.name);
      if (on) playOnce(item.name);
      onToggleItem?.(item.name, on);
      return;
    }
    playOnce(item.name);
    if (multiSelect) {
      const isSelected = localSelectedItems.includes(item.name);
      if (isSelected) {
        if (singleSelect) {
          // In singleSelect mode, clicking the same item doesn't necessarily need to deselect
          // or it can deselect if we want to allow "none"
          setLocalSelectedItems([]);
        } else {
          setLocalSelectedItems(
            localSelectedItems.filter((i) => i !== item.name),
          );
        }
      } else {
        if (singleSelect) {
          setLocalSelectedItems([item.name]);
        } else {
          setLocalSelectedItems([...localSelectedItems, item.name]);
        }
      }
    } else {
      setSelectedIndex(items.indexOf(item));
      onItemPress?.(item, items.indexOf(item));
    }
  };

  const handleDragStart = useCallback(() => {
    setExpandedTopic(null);
    setDragging(true);
    haptic("impactLight");
  }, []);

  const handleDragEnd = useCallback(
    (from, to) => {
      setDragging(false);
      const names = items.map((i) => i.name);
      const next = moveItem(names, from, to);
      if (next === names) return;
      haptic("selection");
      onReorder?.(next);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, onReorder],
  );

  const handleConfirm = () => {
    if (multiSelect && onConfirm) {
      onConfirm(localSelectedItems);
    }
    onDisable();
  };

  return (
    <CustomModal isChange isVisible={isVisible} onDisable={onDisable}>
      {/* RNGH gestures inside a native Modal need their own root view */}
      <GestureHandlerRootView style={styles.mainContainer}>
        <View style={styles.headerContainer}>
          <View
            style={[
              styles.row,
              { paddingTop: insests.top, paddingHorizontal: 12 },
            ]}
          >
            <GlassBackButton
              onPress={onDisable}
              style={styles.backIcon}
            />

            <CustomText
              label={title}
              color={colors.text}
              fontFamily={fonts.semiBold}
              textTransform="capitalize"
              fontSize={20}
            />
          </View>

          <Divider
            marginTop={8}
            marginBottom={0}
            thickness={2}
            color={colors.white04}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            scrollEnabled={!dragging}
            // the last row must clear the home indicator (client: "the
            // bottom is not well put")
            contentContainerStyle={{ paddingBottom: insests.bottom + 16 }}
          >
            {toggleMode
              ? items.map((f, idx) => (
                  <Fragment key={f.name}>
                  <DraggableTopicRow
                    item={f}
                    index={idx}
                    count={items.length}
                    dragIndex={dragIndex}
                    dragTranslation={dragTranslation}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    enabled={enabledItems.includes(f.name)}
                    onToggle={(name, on) => {
                      if (on) playOnce(name);
                      onToggleItem?.(name, on);
                    }}
                    lottieReady={lottieReady && idx < mountedIcons}
                    playing={playingName === f.name}
                    styles={styles}
                    colors={colors}
                    hasSubs={!!TOPIC_SUBCATEGORIES[f.name]}
                    expanded={expandedTopic === f.name}
                    onExpand={() =>
                      setExpandedTopic((cur) => (cur === f.name ? null : f.name))
                    }
                  />
                  {expandedTopic === f.name ? (
                    <SubcategoryRows topic={f.name} feedTags={feedTags} styles={styles} />
                  ) : null}
                  </Fragment>
                ))
              : items.map((f, idx) => {
              const isSelected = multiSelect
                ? localSelectedItems.includes(f.name)
                : selectedIndex === idx;
              return (
                <TouchableOpacity
                   key={`${f.name}-${idx}`}
                  activeOpacity={0.7}
                  style={[styles.filterItem]}
                  onPress={() => handleItemToggle(f)}
                >
                  <View style={styles.row}>
                    {/* every PSC topic gets its icon slot: TopicLottie draws
                        the Lottie, or the topic emoji while a topic has no
                        Lottie yet (Finance) — it was left blank */}
                    {findTopic(f?.name) ? (
                      <TopicLottie
                        name={f.name}
                        ready={lottieReady && idx < mountedIcons}
                        playing={playingName === f.name}
                        loop={false}
                      />
                    ) : f?.image ? (
                      <Image source={f.image} style={styles.filterImage} />
                    ) : null}
                    <View>
                      <CustomText
                        label={f.name}
                        color={colors.text}
                        fontFamily={fonts.medium}
                        fontSize={16}
                        marginLeft={f?.image || findTopic(f?.name) ? 12 : 0}
                      />
                      {f.subtitle && (
                        <CustomText
                          label={f.subtitle}
                          color={colors.textSecondary}
                          fontFamily={fonts.medium}
                          fontSize={14}
                          marginLeft={f?.image ? 12 : 0}
                        />
                      )}
                    </View>
                  </View>
                  {toggleMode ? (
                    <CustomSwitch
                      value={enabledItems.includes(f.name)}
                      setValue={(enabled) => onToggleItem?.(f.name, enabled)}
                    />
                  ) : (
                    <View
                      style={
                        isSelected
                          ? styles.circleIndicatorUnselected
                          : styles.circleIndicator
                      }
                    >
                      <View
                        style={[
                          styles.innerCircle,
                          isSelected && styles.innerCircleSelected,
                        ]}
                      />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          {multiSelect && (
            <View style={styles.buttonContainer}>
              <CustomButton
                title={
                  // single-select: just "Confirm" (the count is always 1)
                  singleSelect || localSelectedItems.length === 0
                    ? "Confirm"
                    : `Confirm (${localSelectedItems.length})`
                }
                onPress={handleConfirm}
              />
            </View>
          )}
        </View>
      </GestureHandlerRootView>
    </CustomModal>
  );
};

export default FilterModal;

const createStyles = (colors, isDark) => StyleSheet.create({
  mainContainer: {
    width: "100%",
    height: "100%",
    backgroundColor: colors.background,
    borderRadius: 22,
  },
  headerContainer: {
    backgroundColor: colors.background,
    flex: 1,
  },

  backIcon: {
    marginRight: 16,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  filterItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: isDark ? "#FFFFFF0A" : colors.border,
    padding: 16,
    height: ROW_HEIGHT,
  },
  subToggle: {
    width: 32,
    height: 32,
    borderRadius: 100,
    marginLeft: 8,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    alignItems: "center",
    justifyContent: "center",
  },
  subSeparator: { height: 1, backgroundColor: "rgba(255, 255, 255, 0.04)" },
  subRow: {
    height: 44,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "#000000",
  },
  dragHandle: {
    width: 32,
    height: 40,
    justifyContent: "center",
    alignItems: "flex-start",
  },

  filterImage: {
    width: 16,
    height: 16,
    borderRadius: 6,
    resizeMode: "cover",
  },
  filterAnimation: {
    width: 24,
    height: 24,
  },
  circleIndicator: {
    width: 20,
    height: 20,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: isDark ? "#FFFFFF7A" : "rgba(18, 18, 18, 0.32)",
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },

  circleIndicatorUnselected: {
    borderColor: COLORS.buttonColor,
    borderWidth: 1,
    borderRadius: 100,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  innerCircle: {
    width: 12,
    height: 12,
    borderRadius: 100,
    backgroundColor: "transparent",
  },
  innerCircleSelected: {
    backgroundColor: COLORS.buttonColor,
  },
  buttonContainer: {
    padding: 16,
    paddingBottom: 24,
  },
});

import { useEffect, useState } from "react";
import { richEditSpans } from "./RichCaption";
import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native";

import CustomText from "./CustomText";
import Icons from "./Icons";
import ImageFast from "./ImageFast";
import InitialsFill from "./InitialsFill";

import fonts from "../assets/fonts";
import { COLORS } from "../utils/COLORS";
import { useTheme } from "../contexts/ThemeContext";
import { FieldAction } from "./FormField";
import FigmaIcon from "./FigmaIcon";
import { GlassSurface } from "./GlassBackButton";
import ErrorComponent from "./ErrorComponent";
import { BlurView } from "@react-native-community/blur";
import Svg, { Path } from "react-native-svg";
import Text from "./ScaledText";

const CustomInput = ({
  placeholder,
  secureTextEntry,
  value,
  onChangeText,
  keyboardType,
  multiline,
  maxLength,
  placeholderTextColor,
  editable,
  textAlignVertical,
  marginBottom,
  height = 56,
  autoCapitalize,
  error,
  isFocus,
  isBlur,
  width,
  onEndEditing,
  autoFocus,
  ref,
  borderRadius,
  marginTop,
  withLabel,
  labelColor,
  borderColor,
  search,
  isSwitch,
  cardInfo,
  isClear,
  paddingVertical,
  Isicon,
  iconSrc,
  paddingBottom = 0,
  returnKeyType,
  onSubmitEditing,
  Blur,
  blurRadius,
  publishPost,
  errorMarginBottom,
  enableMentionHighlight = false,
  // picked people's names: "@First Last" is painted as one mention
  mentionNames = [],
  // Figma Publish-A-Post 8804:3551: a picked person shows inline as their
  // picture (14, r4) · 4 · name in mention blue. { [name]: { uri, color } }:
  // the "@" stays in the text (the post keeps "@Name") but is drawn clear
  // and 4pt wider, and the picture is laid over it.
  mentionAvatars,
  // profile "Mention": the person shows INSIDE the box as a chip with
  // their picture and name (client, Nov 2026)
  mentionChips = [],
  onRemoveMentionChip,
  // publish box: mic button (Figma 36 circle, white 4%, 18pt filled mic)
  onMicPress,
  micActive = false,
  // fixed text before the value (e.g. "@" on username fields)
  prefix,
  // extra text style for the field (and its mention overlay)
  inputTextStyle,
  // the TextInput's content size (publish box grows with its text)
  onContentSizeChange,
  // publish box: Figma open_in_full 36 circle left of the mic (hidden while
  // the box is already full height, as in Publish-A-Post-Multi-line-input)
  onExpandPress,
  // the box is expanded: the same circle shows close_fullscreen and brings
  // it back to its normal height (client, Dec 2)
  expanded = false,
}) => {
  const { colors } = useTheme();
  const resolvedPlaceholderColor = placeholderTextColor || colors.iconMuted;
  const resolvedBorderColor = borderColor || colors.surfaceAlt;
  const [isFocused, setIsFocused] = useState(false);
  // inline mention pictures: where each clear "@" sits in the field
  const [fieldBox, setFieldBox] = useState(null); // TextInput x / y / width
  const [fieldScroll, setFieldScroll] = useState(0);
  const [atSpots, setAtSpots] = useState({}); // occurrence → { x, y, h }
  const avatarMentions = (() => {
    if (!mentionAvatars || !enableMentionHighlight || !value) return [];
    const out = [];
    Object.keys(mentionAvatars).forEach((name) => {
      if (!name) return;
      let from = 0;
      const tag = `@${name}`;
      for (;;) {
        const at = value.indexOf(tag, from);
        if (at < 0) break;
        out.push({ at, name });
        from = at + tag.length;
      }
    });
    return out.sort((a, b) => a.at - b.at);
  })();
  // Inline mention pictures are placed from a hidden copy of the text. The
  // field and that copy only lay lines out identically with an explicit line
  // height — with the font's automatic one the field's lines sat ~3pt lower
  // and the picture floated above the name (client screenshot, Dec 2). 1.4 ×
  // size is Poppins' own line box (ascender 1.05 + descender 0.35), so the
  // line spacing doesn't change; the chat field does the same (lineHeight 20).
  const mentionLineHeight = mentionAvatars
    ? Math.round(((StyleSheet.flatten([styles.input, inputTextStyle]) || {}).fontSize || 16) * 1.4)
    : undefined;
  const [hidePass, setHidePass] = useState(true);
  const [showSuccessColor, setShowSuccessColor] = useState(false);

  const [prevError, setPrevError] = useState(error);

  const handleFocus = () => {
    setIsFocused(true);
    isFocus?.();
  };

  const handleBlur = () => {
    setIsFocused(false);
    isBlur?.();
  };

  useEffect(() => {
    if (prevError && !error) {
      setShowSuccessColor(true);
      const timer = setTimeout(() => {
        setShowSuccessColor(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
    setPrevError(error);
  }, [error]);

  // Function to render text with highlighted mentions
  const renderTextWithMentions = (src = value) => {
    if (!enableMentionHighlight || !src) {
      return null;
    }

    const parts = [];
    let lastIndex = 0;
    const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const names = [...new Set((mentionNames || []).filter(Boolean))].sort(
      (a, b) => b.length - a.length,
    );
    const mentionRegex = names.length
      ? new RegExp(`@(?:${names.map(esc).join("|")})|@\\S+`, "g")
      : /@\S+/g;
    let match;

    while ((match = mentionRegex.exec(src)) !== null) {
      // Add text before mention
      if (match.index > lastIndex) {
        parts.push({
          text: src.substring(lastIndex, match.index),
          isMention: false,
        });
      }

      // Add mention
      parts.push({
        text: match[0],
        isMention: true,
      });

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < src.length) {
      parts.push({
        text: src.substring(lastIndex),
        isMention: false,
      });
    }

    // Rendered as the TextInput's own children (no overlay): an overlay
    // Text wrapped differently from the field, so text ran to the edge and
    // got cut (Nov 20 test). Caption effects are styled live as well.
    const baseColor = error ? "#EE1045" : showSuccessColor ? "#64CD75" : colors.text;
    // every span carries the field's own font (inputTextStyle, else the
    // Regular 16 default): the mention name and the typed text must match
    // (client, Dec 2 — the name read Medium next to Regular text)
    const fieldFont = StyleSheet.flatten([styles.input, inputTextStyle]) || {};
    const spanFont = { fontFamily: fieldFont.fontFamily, fontSize: fieldFont.fontSize };
    const out = [];
    parts.forEach((part, index) => {
      if (part.isMention) {
        const avatar = mentionAvatars?.[part.text.slice(1)];
        if (avatar) {
          out.push(
            <Text key={`m${index}`}>
              <Text style={[spanFont, styles.mentionAt]}>@</Text>
              <Text style={[spanFont, { color: "#007BFF" }]}>{part.text.slice(1)}</Text>
            </Text>,
          );
          return;
        }
        out.push(
          <Text key={`m${index}`} style={[spanFont, { color: "#007BFF" }]}>
            {part.text}
          </Text>,
        );
        return;
      }
      richEditSpans(part.text).forEach((span, j) => {
        out.push(
          <Text key={`t${index}-${j}`} style={[spanFont, { color: baseColor }, span.style]}>
            {span.text}
          </Text>,
        );
      });
    });
    return out;
  };

  return (
    <View style={{ width: width || "100%" }}>
      <View
        style={{
          marginBottom: marginBottom || 8,
          paddingBottom: withLabel ? 6 : paddingBottom,
          marginTop,
          height: height ? height : multiline ? 180 : 70,
          width: "100%",
          borderRadius: borderRadius || 12,
          paddingLeft: 12,
          justifyContent: withLabel ? "flex-start" : "center",
          backgroundColor: error
            ? "#EE10450A"
            : showSuccessColor
            ? "#64CD750A"
            : Blur
            ? colors.surfaceAlt
            : "transparent",
          borderColor: error
            ? "#EE1045"
            : showSuccessColor
            ? "#64CD75"
            : resolvedBorderColor,
          borderWidth: error ? 1 : 0,
          overflow: blurRadius || !Blur ? "hidden" : undefined,
        }}
      >
        {!Blur && !error && !showSuccessColor ? (
          <GlassSurface borderRadius={borderRadius || 12} glass={false} fill={colors.surfaceAlt} />
        ) : null}
        {Blur && (
          <BlurView
            blurType="light"
            blurAmount={32}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: blurRadius || 12,
            }}
          />
        )}
        {withLabel && (
          <CustomText
            label={withLabel}
            color={
              labelColor ||
              (error
                ? "#EE1045"
                : showSuccessColor
                ? "#64CD75"
                : colors.textSecondary)
            }
            fontFamily={fonts.medium}
            fontSize={12}
            textTransform={"uppercase"}
            numberOfLines={1}
            // shared field label (components/FormField): cap box 8 tall,
            // 12 below the top of the box — no lineHeight (CustomText 1.4)
            marginTop={12 + (8 - 12 * 1.4) / 2}
            marginBottom={(8 - 12 * 1.4) / 2}
          />
        )}
        {mentionChips?.length > 0 && (
          <View style={styles.mentionChipRow}>
            {mentionChips.map((u, i) => (
              <View
                key={u?._id || u?.username || i}
                style={[styles.mentionChip, { backgroundColor: colors.surfaceAlt }]}
              >
                <View style={styles.mentionChipAvatar}>
                  {u?.profile?.avatar ? (
                    <ImageFast
                      source={{ uri: u.profile.avatar }}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : (
                    <InitialsFill user={u} size={24} />
                  )}
                </View>
                <CustomText
                  label={
                    `${u?.firstName || ""} ${u?.lastName || ""}`.trim() ||
                    u?.username ||
                    ""
                  }
                  fontSize={14}
                  fontFamily={fonts.medium}
                  color={colors.text}
                />
                {onRemoveMentionChip ? (
                  <TouchableOpacity hitSlop={8} onPress={() => onRemoveMentionChip(u)}>
                    <Icons
                      family="MaterialSymbolsRounded"
                      name="close"
                      size={16}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </View>
        )}
        <View style={[styles.mainContainer]}>
          {avatarMentions.length && fieldBox ? (
            <>
              {/* hidden copies of the text up to each "@" (same font, width
                  and spans as the field) give its line and x */}
              {avatarMentions.map((m, i) => (
                <View
                  key={`mm${i}`}
                  pointerEvents="none"
                  style={[styles.mentionMeasure, { width: fieldBox.width }]}
                >
                  <Text
                    style={[styles.input, { height: undefined, flex: undefined }, inputTextStyle, mentionLineHeight ? { lineHeight: mentionLineHeight } : null, multiline ? { paddingRight: 12 } : null]}
                    onTextLayout={(ev) => {
                      const lines = ev.nativeEvent.lines || [];
                      const last = lines[lines.length - 1];
                      if (!last) return;
                      const spot = { x: last.x + last.width, y: last.y, h: last.height, at: m.at };
                      setAtSpots((p) => {
                        const c = p[i];
                        if (c && c.at === spot.at && Math.abs(c.x - spot.x) < 0.5 && Math.abs(c.y - spot.y) < 0.5) return p;
                        return { ...p, [i]: spot };
                      });
                    }}
                  >
                    {renderTextWithMentions(value.slice(0, m.at))}
                    {m.at === 0 ? "\u200b" : null}
                  </Text>
                </View>
              ))}
              {avatarMentions.map((m, i) => {
                const spot = atSpots[i];
                const a = mentionAvatars[m.name];
                if (!spot || spot.at !== m.at || !a) return null;
                const x = fieldBox.x + (m.at === 0 ? 0 : spot.x);
                const y = fieldBox.y + spot.y + (spot.h - 14) / 2 - fieldScroll;
                if (y < fieldBox.y - 7 || y > fieldBox.y + fieldBox.height - 7) return null;
                return (
                  <View key={`ma${i}`} pointerEvents="none" style={[styles.mentionPic, { left: x, top: y }]}>
                    {a.uri ? (
                      <ImageFast source={{ uri: a.uri }} style={StyleSheet.absoluteFill} removeLoading />
                    ) : (
                      <View style={[StyleSheet.absoluteFill, { backgroundColor: a.color || "#262626" }]} />
                    )}
                  </View>
                );
              })}
            </>
          ) : null}
          {search ? (
            <Icons
              family="MaterialIcons"
              name="search"
              size={26}
              color={colors.textSecondary}
            />
          ) : null}
          {prefix ? (
            <CustomText label={prefix} fontSize={16} fontFamily={fonts.regular} color={error ? "#EE1045" : resolvedPlaceholderColor} />
          ) : null}

          <TextInput
            ref={ref}
            onLayout={
              mentionAvatars
                ? (e) => {
                    const { x, y, width, height } = e.nativeEvent.layout;
                    setFieldBox((b) =>
                      b && b.x === x && b.y === y && b.width === width && b.height === height
                        ? b
                        : { x, y, width, height },
                    );
                  }
                : undefined
            }
            onScroll={mentionAvatars ? (e) => setFieldScroll(e.nativeEvent.contentOffset?.y || 0) : undefined}
            scrollEventThrottle={mentionAvatars ? 16 : undefined}
            cursorColor={COLORS.buttonColor}
            placeholder={placeholder}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            style={[
              styles.input,
              {
                width: secureTextEntry ? "91%" : isSwitch ? "80%" : prefix ? undefined : "99%",
                paddingVertical: paddingVertical,
                paddingLeft: search ? 8 : 0,
                // the box only pads its left side: a wrapping text ran into
                // the right edge (client, Dec 2) — same 12 on the right
                paddingRight: multiline ? 12 : undefined,
                color: error
                  ? "#EE1045"
                  : showSuccessColor
                  ? "#64CD75"
                  : colors.text,
              },
              withLabel ? { fontFamily: fonts.medium } : null,
              inputTextStyle,
              mentionLineHeight ? { lineHeight: mentionLineHeight } : null,
            ]}
            secureTextEntry={
              secureTextEntry ? (hidePass ? true : false) : false
            }
            onFocus={handleFocus}
            onBlur={handleBlur}
            value={enableMentionHighlight && value ? undefined : value ?? ""}
            onChangeText={(t) => onChangeText?.(t)}
            keyboardType={keyboardType}
            multiline={multiline}
            onEndEditing={onEndEditing}
            maxLength={maxLength}
            placeholderTextColor={
              error
                ? "#EE1045"
                : showSuccessColor
                ? "#64CD75"
                : resolvedPlaceholderColor
            }
            editable={editable ?? true}
            textAlignVertical={multiline ? "top" : textAlignVertical}
            onContentSizeChange={onContentSizeChange}
            autoCapitalize={autoCapitalize}
            autoFocus={autoFocus}
          >
            {enableMentionHighlight && value ? renderTextWithMentions() : null}
          </TextInput>

          {isClear && value?.length > 0 && (
            <TouchableOpacity
              hitSlop={8}
              activeOpacity={0.6}
              style={{ marginRight: 12 }}
              onPress={() => {
                onChangeText?.("");
                if (typeof isClear === "function") isClear();
              }}
              accessibilityLabel="Clear"
            >
              <FigmaIcon name="cancel" size={20} color="rgba(255, 255, 255, 0.48)" />
            </TouchableOpacity>
          )}
        </View>
        {secureTextEntry && (
          <Icons
            name={hidePass ? "visibility" : "visibility_off"}
            family={"MaterialSymbolsRounded"}
            color={colors.iconMuted}
            style={{
              position: "absolute",
              right: 17,
              top: 18,
              zIndex: 999,
            }}
            size={22}
            onPress={() => setHidePass(!hidePass)}
          />
        )}
        {Isicon ? (
          // shared field trailing: chevron_right 24 @64%, or the gold field
          // action (32, gold 16%) when the row has an action icon
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              right: 12,
              top: 0,
              bottom: withLabel ? 6 : 0,
              justifyContent: "center",
              zIndex: 999,
            }}
          >
            {iconSrc ? (
              <FieldAction icon="directions" />
            ) : (
              <FigmaIcon name="chevron_right" size={24} color="rgba(255, 255, 255, 0.64)" />
            )}
          </View>
        ) : null}
        {publishPost && (
          // Figma 3472:2627: AI chips (28, pad 0/6/0/8, gap 6, r100 white
          // 4%; icon 12 · Medium 12 · credits pill pad 2/4 gap 1 gold 16% —
          // "3" Medium 12 −0.5% gold + toll 14) · gap 4 · 36 circles
          <View style={[styles.row, styles.publishFooter]}>
            <View style={[styles.row, { gap: 4 }]}>
              {[
                { label: "Correct", d: PUBLISH_CORRECT_D },
                { label: "Rephrase", d: PUBLISH_REPHRASE_D },
              ].map((chip) => (
                <View key={chip.label} style={[styles.publishButtonCard, { backgroundColor: colors.surfaceAlt }]}>
                  <Svg width={12} height={12} viewBox="0 0 12 12">
                    <Path d={chip.d} fill={colors.text} />
                  </Svg>
                  <CustomText label={chip.label} fontSize={12} fontFamily={fonts.medium} />
                  <View style={styles.creditPill}>
                    <CustomText label={"3"} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.06} color={COLORS.buttonColor} />
                    <Svg width={14} height={14} viewBox="0 0 14 14">
                      <Path d={PUBLISH_TOLL_D} fill={COLORS.buttonColor} />
                    </Svg>
                  </View>
                </View>
              ))}
            </View>

            <View style={[styles.row, { gap: 4 }]}>
              {onExpandPress ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={onExpandPress}
                  accessibilityLabel={expanded ? "Minimize the text box" : "Expand the text box"}
                  style={[styles.micButton, { backgroundColor: colors.surfaceAlt }]}
                >
                  <Icons family="MaterialSymbolsRounded" name={expanded ? "close_fullscreen" : "open_in_full"} size={18} color={colors.text} />
                </TouchableOpacity>
              ) : null}
              {onMicPress ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={onMicPress}
                  accessibilityLabel="Dictate"
                  style={[
                    styles.micButton,
                    {
                      backgroundColor: micActive
                        ? "rgba(161, 147, 117, 0.16)"
                        : colors.surfaceAlt,
                    },
                  ]}
                >
                  <Icons
                    family="MaterialSymbolsRoundedFilled"
                    name="mic"
                    size={18}
                    color={micActive ? COLORS.buttonColor : colors.text}
                  />
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        )}
      </View>
      {cardInfo && (
        <ErrorComponent
          errorTitle={cardInfo}
          marginBottom={errorMarginBottom}
        />
      )}
      {error && (
        <ErrorComponent
          errorTitle={error}
          // same red as the other field notes under it (counter, hints) —
          // the 80% one read as a different colour (Dec 1)
          color="#EE1045"
          error={error}
          marginBottom={4}
          font={fonts.regular}
        />
      )}
    </View>
  );
};

export default CustomInput;

const styles = StyleSheet.create({
  mentionChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  mentionChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 100,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 8,
    alignSelf: "flex-start",
  },
  mentionChipAvatar: {
    width: 24,
    height: 24,
    borderRadius: 100,
    overflow: "hidden",
  },
  mentionAt: { color: "transparent", letterSpacing: 4 },
  mentionMeasure: { position: "absolute", left: 0, top: 0, opacity: 0 },
  mentionPic: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 4,
    overflow: "hidden",
  },
  mainContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flex: 1,
  },
  input: {
    height: "100%",
    padding: 0,
    margin: 0,
    fontFamily: fonts.regular,
    fontSize: 16,
    flex: 1,
  },
  publishButtonCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.inputBg,
    height: 28,
    paddingLeft: 8,
    paddingRight: 6,
    gap: 6,
    borderRadius: 100,
  },
  creditPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 100,
    backgroundColor: "rgba(161, 147, 117, 0.16)",
  },
  // chips bottom-aligned with the 36 circles (Figma ca MAX); 12 from the
  // box's right edge (the box only pads its left side)
  publishFooter: {
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingRight: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  dot: {
    height: 14,
    width: 14,
  },
  micButton: {
    width: 36,
    height: 36,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
});

// Figma 3408:8154 / 3408:8171 / 3472:2561 (exact vectors): auto_fix_high,
// auto_awesome (12) and toll (14) — were PNGs
const PUBLISH_CORRECT_D =
  "M10.2257 3.00001L10.4707 2.47001L11.0007 2.22501C11.1957 2.13501 11.1957 1.86001 11.0007 1.77001L10.4707 1.52501L10.2257 1.00001C10.1357 0.80501 9.86074 0.80501 9.77074 1.00001L9.52574 1.53001L9.00074 1.77501C8.80574 1.86501 8.80574 2.14001 9.00074 2.23001L9.53074 2.47501L9.77574 3.00001C9.86074 3.19501 10.1407 3.19501 10.2257 3.00001Z" +
  "M4.47574 3.00001L4.72074 2.47001L5.25074 2.22501C5.44574 2.13501 5.44574 1.86001 5.25074 1.77001L4.72074 1.53001L4.47574 1.00001C4.39074 0.80501 4.11074 0.80501 4.02574 1.00001L3.78074 1.53001L3.25074 1.77501C3.05574 1.86501 3.05574 2.14001 3.25074 2.23001L3.78074 2.47501L4.02574 3.00001C4.11074 3.19501 4.39074 3.19501 4.47574 3.00001Z" +
  "M9.77574 6.75003L9.53074 7.28003L9.00074 7.52503C8.80574 7.61503 8.80574 7.89003 9.00074 7.98003L9.53074 8.22503L9.77574 8.75503C9.86574 8.95003 10.1407 8.95003 10.2307 8.75503L10.4757 8.22503L11.0007 7.97503C11.1957 7.88503 11.1957 7.61003 11.0007 7.52003L10.4707 7.27503L10.2257 6.74503C10.1407 6.55503 9.86074 6.55503 9.77574 6.75003Z" +
  "M8.85527 4.56003L7.44027 3.14503C7.24527 2.95003 6.93027 2.95003 6.73527 3.14503L1.14527 8.73003C0.950273 8.92503 0.950273 9.24003 1.14527 9.43503L2.56027 10.85C2.75527 11.045 3.07027 11.045 3.26527 10.85L8.85027 5.26503C9.05027 5.07503 9.05027 4.75503 8.85527 4.56003ZM7.10527 5.60503L6.40027 4.90003L7.09027 4.21003L7.79527 4.91503L7.10527 5.60503Z";
const PUBLISH_REPHRASE_D =
  "M9.72953 4.00001L10.1245 3.12501L10.9995 2.73001C11.1945 2.64001 11.1945 2.36501 10.9995 2.27501L10.1245 1.88001L9.72953 1.00001C9.63953 0.80501 9.36453 0.80501 9.27453 1.00001L8.87953 1.87501L7.99953 2.27001C7.80453 2.36001 7.80453 2.63501 7.99953 2.72501L8.87453 3.12001L9.26953 4.00001C9.35953 4.19501 9.63953 4.19501 9.72953 4.00001ZM5.74953 4.75001L4.95453 3.00001C4.77953 2.61001 4.21953 2.61001 4.04453 3.00001L3.24953 4.75001L1.49953 5.54501C1.10953 5.72501 1.10953 6.28001 1.49953 6.45501L3.24953 7.25001L4.04453 9.00001C4.22453 9.39001 4.77953 9.39001 4.95453 9.00001L5.74953 7.25001L7.49953 6.45501C7.88953 6.27501 7.88953 5.72001 7.49953 5.54501L5.74953 4.75001ZM9.26953 8.00001L8.87453 8.87501L7.99953 9.27001C7.80453 9.36001 7.80453 9.63501 7.99953 9.72501L8.87453 10.12L9.26953 11C9.35953 11.195 9.63453 11.195 9.72453 11L10.1195 10.125L10.9995 9.73001C11.1945 9.64001 11.1945 9.36501 10.9995 9.27501L10.1245 8.88001L9.72953 8.00001C9.63953 7.80501 9.35953 7.80501 9.26953 8.00001Z";
const PUBLISH_TOLL_D =
  "M8.74967 11.6666C7.4469 11.6666 6.34342 11.2146 5.43926 10.3104C4.53509 9.40623 4.08301 8.30276 4.08301 6.99998C4.08301 5.6972 4.53509 4.59373 5.43926 3.68956C6.34342 2.7854 7.4469 2.33331 8.74967 2.33331C10.0525 2.33331 11.1559 2.7854 12.0601 3.68956C12.9643 4.59373 13.4163 5.6972 13.4163 6.99998C13.4163 8.30276 12.9643 9.40623 12.0601 10.3104C11.1559 11.2146 10.0525 11.6666 8.74967 11.6666ZM3.28092 11.2291C2.46426 10.85 1.81044 10.2812 1.31947 9.5229C0.828494 8.76456 0.583008 7.92359 0.583008 6.99998C0.583008 6.07637 0.828494 5.2354 1.31947 4.47706C1.81044 3.71873 2.46426 3.14998 3.28092 2.77081C3.48509 2.67359 3.66981 2.68088 3.83509 2.79269C4.00037 2.90449 4.08301 3.08679 4.08301 3.33956C4.08301 3.43679 4.05141 3.53158 3.98822 3.62394C3.92502 3.7163 3.84481 3.78679 3.74759 3.8354C3.13509 4.11734 2.64898 4.54269 2.28926 5.11144C1.92954 5.68019 1.74967 6.3097 1.74967 6.99998C1.74967 7.69026 1.92954 8.31977 2.28926 8.88852C2.64898 9.45727 3.13509 9.88262 3.74759 10.1646C3.84481 10.2132 3.92502 10.2812 3.98822 10.3687C4.05141 10.4562 4.08301 10.5535 4.08301 10.6604C4.08301 10.9035 4.00037 11.0833 3.83509 11.2C3.66981 11.3166 3.48509 11.3264 3.28092 11.2291ZM8.74967 10.5C9.7219 10.5 10.5483 10.1597 11.2288 9.47915C11.9094 8.79859 12.2497 7.9722 12.2497 6.99998C12.2497 6.02776 11.9094 5.20137 11.2288 4.52081C10.5483 3.84026 9.7219 3.49998 8.74967 3.49998C7.77745 3.49998 6.95106 3.84026 6.27051 4.52081C5.58995 5.20137 5.24967 6.02776 5.24967 6.99998C5.24967 7.9722 5.58995 8.79859 6.27051 9.47915C6.95106 10.1597 7.77745 10.5 8.74967 10.5Z";

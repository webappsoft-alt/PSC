import { forwardRef } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import CustomSwitch from "./CustomSwitch";
import CustomText from "./CustomText";
import { GlassSurface } from "./GlassBackButton";
import FigmaIcon, { hasFigmaIcon } from "./FigmaIcon";
import Icons from "./Icons";

/**
 * THE form field of PSC — the Figma "Bar-de-recherche" box, as collected by
 * the client on the Design-System page (Dec 10). One component family for
 * every form in the app (jobs, shows, events, meetings, store, chat, posts).
 *
 * Box: 56 tall (multiline: given height), r12, white 4% on a blur (opacity =
 * blur), padding 12, gap 10.
 *   label  Poppins Medium 12, UPPERCASE, white 64%   (8 tall trimmed)
 *   · 10 ·
 *   value  Poppins Medium 16, 0%, white / placeholder white 48% (11 tall)
 *   right  `chevron_right` 24 white 64% · the PSC switch · a custom node
 * Info line under a field: 6 below · `info` 12 · 4 · Regular 12 −3%, white 64%.
 *
 * The visual spec lives here only — callers pass content, never sizes.
 * Texts carry no lineHeight (CustomText draws 1.4 × fontSize line boxes);
 * the margins below trim those boxes to the Figma text boxes.
 */
export const FIELD_HEIGHT = 56;
const LABEL = 12;
const VALUE = 16;
const GOLD = "#A19375";
// trim a 1.4 line box to the Figma cap-height box
const trim = (fs, box) => (box - fs * 1.4) / 2;

const useTint = () => {
  const { isDark } = useTheme();
  return (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
};

/** The bare box (fill + blur + padding). Children laid out in a row. */
const RED = "#EE1045";
const GREEN = "#64CD75";
const stateColor = (error, success) => (error ? RED : success ? GREEN : null);

export const FieldShell = ({ children, height = FIELD_HEIGHT, multiline, error, success, style }) => {
  const tint = useTint();
  const sc = stateColor(error, success);
  return (
    <View
      style={[
        styles.box,
        height ? { height } : null,
        multiline && styles.boxMultiline,
        sc && { borderWidth: 1, borderColor: sc },
        style,
      ]}
    >
      <GlassSurface borderRadius={12} glass={false} fill={sc ? `${sc}0A` : tint(0.04)} />
      {children}
    </View>
  );
};

/** UPPERCASE 12 label, trimmed to its 8pt Figma box. */
export const FieldLabel = ({ label, color }) => {
  const tint = useTint();
  return (
    <CustomText
      label={label}
      fontSize={LABEL}
      fontFamily={fonts.medium}
      textTransform="uppercase"
      color={color || tint(0.64)}
      numberOfLines={1}
      marginTop={trim(LABEL, 8)}
      marginBottom={trim(LABEL, 8)}
    />
  );
};

/** Value text (Medium 16), trimmed to its 11pt Figma box. */
export const FieldValue = ({ value, placeholder, color, numberOfLines = 1 }) => {
  const { colors } = useTheme();
  const tint = useTint();
  return (
    <CustomText
      label={value || placeholder || ""}
      fontSize={VALUE}
      fontFamily={fonts.medium}
      color={value ? color || colors.text : tint(0.48)}
      numberOfLines={numberOfLines}
      marginTop={trim(VALUE, 11)}
      marginBottom={trim(VALUE, 11)}
      containerStyle={styles.shrink}
    />
  );
};

const Chevron = ({ name = "chevron_right" }) => {
  const tint = useTint();
  // Figma field chevron / dropdown arrow (Material Icons Round vectors)
  return hasFigmaIcon(name) ? (
    <FigmaIcon name={name} size={24} color={tint(0.64)} />
  ) : (
    <Icons family="MaterialSymbolsRounded" name={name} size={24} color={tint(0.64)} />
  );
};

/**
 * Tappable (or read-only) field: label · value (+ optional leading node such
 * as a flag / logo / 16 icon, 4 before the value) · chevron / switch / node.
 * `valueNode` replaces the value text (names with badges…).
 */
export const SelectField = ({
  label,
  value,
  placeholder = "Select",
  valueColor,
  valueNode,
  leading,
  onPress,
  disabled,
  // "chevron" (default) | "switch" | "none" | any React node
  trailing = "chevron",
  chevron = "chevron_right",
  // trailing="switch": the PSC switch (gold) beside a custom value text
  switchValue,
  onSwitch,
  switchDisabled,
  // validation state: red / green outline + label
  error,
  success,
  style,
}) => {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper activeOpacity={0.8} onPress={onPress} disabled={disabled}>
      <FieldShell style={style} error={error} success={success}>
        <View style={styles.column}>
          <FieldLabel label={label} color={stateColor(error, success)} />
          {valueNode ? (
            <View style={styles.valueRow}>
              {leading}
              {valueNode}
            </View>
          ) : leading ? (
            <View style={styles.valueRow}>
              {leading}
              <FieldValue value={value} placeholder={placeholder} color={valueColor} />
            </View>
          ) : (
            <FieldValue value={value} placeholder={placeholder} color={valueColor} />
          )}
        </View>
        {trailing === "chevron" ? (
          <Chevron name={chevron} />
        ) : trailing === "switch" ? (
          <CustomSwitch value={!!switchValue} setValue={onSwitch} bgColor={GOLD} disabled={switchDisabled} />
        ) : trailing === "none" || trailing == null ? null : (
          trailing
        )}
      </FieldShell>
    </Wrapper>
  );
};

/** Field with the PSC switch: label · Yes / No · switch (gold). */
export const ToggleField = ({ label, value, onValueChange, disabled, style }) => (
  <SelectField
    label={label}
    value={value ? "Yes" : "No"}
    trailing="switch"
    switchValue={value}
    onSwitch={onValueChange}
    switchDisabled={disabled}
    style={style}
  />
);

/**
 * Typed field: label · TextInput (Medium 16). `prefix` (currency symbol,
 * "@") sits 2 before the value in white 48%. `height` > 56 or `multiline`
 * → top-aligned multi-line box (Synopsis 178).
 */
export const InputField = forwardRef(
  (
    {
      label,
      value,
      onChangeText,
      placeholder,
      keyboardType,
      maxLength,
      autoCapitalize,
      autoFocus,
      editable,
      secureTextEntry,
      returnKeyType,
      onSubmitEditing,
      onFocus,
      onBlur,
      multiline,
      height = FIELD_HEIGHT,
      prefix,
      trailing,
      error,
      success,
      style,
      inputProps,
    },
    ref,
  ) => {
    const { colors } = useTheme();
    const tint = useTint();
    const multi = !!multiline || height > FIELD_HEIGHT;
    const input = (
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={tint(0.48)}
        keyboardType={keyboardType}
        maxLength={maxLength}
        autoCapitalize={autoCapitalize}
        autoFocus={autoFocus}
        editable={editable}
        secureTextEntry={secureTextEntry}
        returnKeyType={returnKeyType}
        onSubmitEditing={onSubmitEditing}
        onFocus={onFocus}
        onBlur={onBlur}
        autoCorrect={false}
        multiline={multi}
        textAlignVertical={multi ? "top" : "center"}
        selectionColor={GOLD}
        cursorColor={GOLD}
        style={[
          styles.input,
          { color: colors.text },
          multi ? styles.inputMulti : styles.inputSingle,
          prefix != null && !multi && styles.inputInRow,
        ]}
        {...inputProps}
      />
    );
    return (
      <FieldShell height={height} multiline={multi} error={error} success={success} style={style}>
        <View style={[styles.column, multi && styles.columnTop]}>
          <FieldLabel label={label} color={stateColor(error, success)} />
          {prefix != null && !multi ? (
            <View style={styles.prefixRow}>
              <Text style={[styles.prefix, { color: tint(0.48) }]}>{String(prefix).trim()}</Text>
              {input}
            </View>
          ) : (
            input
          )}
        </View>
        {trailing || null}
      </FieldShell>
    );
  },
);

/** Info / helper line under a field (6 below it). */
export const InfoLine = ({
  label,
  parts,
  color,
  icon = "info",
  iconColor,
  center,
  multiline,
  // no 6pt top margin (the parent already spaces it, e.g. a gap-6 column)
  flush,
  numberOfLines,
  hideIcon,
  // a custom body instead of the text (links, mixed styles)
  children,
  style,
}) => {
  const { colors } = useTheme();
  const tint = useTint();
  const c = color || tint(0.64);
  return (
    <View style={[styles.info, flush && styles.infoFlush, center && styles.infoCenter, multiline && styles.infoMultiline, style]}>
      {hideIcon ? null : hasFigmaIcon(icon) ? (
        // Figma info / valid / error glyphs (exported vectors)
        <FigmaIcon name={icon} size={12} color={iconColor || c} />
      ) : (
        <Icons family="MaterialSymbolsRounded" name={icon} size={12} color={iconColor || c} />
      )}
      {children != null && typeof children !== "string" ? (
        <View style={styles.infoBody}>{children}</View>
      ) : (
        <CustomText
          fontSize={12}
          letterSpacing={-0.36}
          color={c}
          numberOfLines={numberOfLines}
          // trimmed to the Figma 8pt text box (the 12 icon sets the row height)
          marginTop={trim(12, 8)}
          marginBottom={trim(12, 8)}
          containerStyle={center ? null : styles.shrink}
        >
          {parts
            ? parts.map((part, i) => (
                <Text key={i} style={part.strong ? { fontFamily: fonts.medium, color: part.color || colors.text } : null}>
                  {part.text}
                </Text>
              ))
            : label ?? children}
        </CustomText>
      )}
    </View>
  );
};

/**
 * Figma field action (Location field, Design-System page): 32 circle gold
 * 16%, 16 filled glyph gold — the trailing button of an editable field.
 */
export const FieldAction = ({ icon = "edit", onPress }) => {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper activeOpacity={0.7} onPress={onPress} hitSlop={6} style={styles.action}>
      {icon === "directions" ? (
        // Figma Location field action (exported vector)
        <FigmaIcon name="directions" size={16} color={GOLD} />
      ) : (
        <Icons family="MaterialSymbolsRoundedFilled" name={icon} size={16} color={GOLD} />
      )}
    </Wrapper>
  );
};

/** Two fields side by side (dates · times), 8 apart — Figma Dates rows. */
export const FieldPair = ({ children, style }) => <View style={[styles.pair, style]}>{children}</View>;

const styles = StyleSheet.create({
  box: {
    borderRadius: 12,
    overflow: "hidden",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  boxMultiline: { alignItems: "flex-start", paddingVertical: 12 },
  column: { flex: 1, gap: 10 },
  columnTop: { alignSelf: "stretch" },
  valueRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  shrink: { flexShrink: 1 },
  input: { padding: 0, margin: 0, fontFamily: fonts.medium, fontSize: VALUE, letterSpacing: 0 },
  // 22 tall so iOS doesn't clip descenders; the margins keep the 11 box
  inputSingle: { height: 22, marginTop: -5.5, marginBottom: -5.5 },
  inputMulti: { flex: 1, marginTop: -3 },
  inputInRow: { flex: 1, marginTop: 0, marginBottom: 0 },
  prefixRow: { flexDirection: "row", alignItems: "center", gap: 2, height: 22, marginTop: -5.5, marginBottom: -5.5 },
  prefix: { fontFamily: fonts.medium, fontSize: VALUE, letterSpacing: 0, includeFontPadding: false },
  info: { marginTop: 6, minHeight: 12, flexDirection: "row", alignItems: "center", gap: 4 },
  infoFlush: { marginTop: 0 },
  infoBody: { flex: 1, minWidth: 0 },
  infoCenter: { justifyContent: "center" },
  infoMultiline: { alignItems: "flex-start" },
  pair: { flexDirection: "row", gap: 8 },
  action: {
    width: 32,
    height: 32,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(161, 147, 117, 0.16)",
  },
});

import { InfoLine } from "./FormField";

/**
 * Legacy helper / error line under a field — now drawn by the one shared
 * InfoLine (components/FormField, Figma info line: 12 icon · 4 · Regular 12
 * −3%). Props kept for the existing callers; spacing stays theirs.
 */
const ErrorComponent = ({
  errorTitle,
  color,
  marginBottom,
  alignSelf,
  marginTop,
  secondTitle,
  error,
  color1,
  isValid,
  hideInfo,
  numberOfLines,
  highlight,
}) => {
  if (!errorTitle && !highlight && !secondTitle) return null;
  const parts = [{ text: errorTitle || "" }];
  if (highlight) parts.push({ text: highlight, strong: true });
  if (secondTitle) parts.push({ text: secondTitle, strong: true, color: color1 });
  return (
    <InfoLine
      flush
      parts={parts}
      color={color}
      icon={isValid ? "check_circle" : error ? "cancel" : "info"}
      numberOfLines={numberOfLines}
      multiline={!numberOfLines}
      style={[{ marginTop, marginBottom, alignSelf }, hideInfo && { gap: 0 }]}
      hideIcon={hideInfo}
    />
  );
};

export default ErrorComponent;

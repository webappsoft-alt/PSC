import React from "react";

import { InfoLine } from "./FormField";

interface InfoComponentProps {
  text?: string;
  children?: React.ReactNode;
  marginBottom?: number;
  marginTop?: number;
  isError?: boolean;
  isSuccess?: boolean;
  color?: string;
  paddingRight?: number;
}

/**
 * Legacy info line — drawn by the one shared InfoLine (components/FormField).
 * Props kept for the existing callers.
 */
const InfoComponent = ({
  text,
  children,
  marginBottom,
  marginTop,
  isError,
  color,
  isSuccess,
  paddingRight = 12,
}: InfoComponentProps) => (
  <InfoLine
    flush
    multiline
    label={children == null ? text : undefined}
    color={color || (isError ? "#EE1045" : isSuccess ? "#64CD75" : undefined)}
    icon={isError ? "cancel" : isSuccess ? "check_circle" : "info"}
    style={{ marginTop, marginBottom, paddingRight }}
  >
    {children}
  </InfoLine>
);

export default InfoComponent;

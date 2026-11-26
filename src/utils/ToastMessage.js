import { createRef } from "react";

export const toastRef = createRef();

// Toast hosts, innermost last. A native Modal (FloatingSheet) draws in its
// own window ABOVE the app's root toast host, so a toast fired while a
// sheet is open was unreadable behind the sheet's blur (client screenshot,
// Nov 22). The sheet mounts its own GlobalToast inside the modal, and
// ToastMessage always fires on the innermost host.
const hosts = [];

export const registerToastHost = (host) => {
  hosts.push(host);
  return () => {
    const i = hosts.lastIndexOf(host);
    if (i >= 0) hosts.splice(i, 1);
  };
};

export const ToastMessage = (message, type = "success") => {
  if (typeof message !== "string") return;
  const host = hosts[hosts.length - 1] || toastRef.current;
  // client: every sentence starts with a capital letter — backend error
  // strings and ad-hoc messages included
  const text = message.length ? message.charAt(0).toUpperCase() + message.slice(1) : message;
  host?.show(text, type);
};

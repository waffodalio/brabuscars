"use client";

import { useEffect } from "react";
import { useToast, type ToastVariant } from "@/context/ToastContext";

/**
 * Shows `message` as a toast as soon as it is set (renders nothing itself):
 * the drop-in replacement of the inline `<ErrorAlert message={error} />` /
 * `<Alert variant="success">` blocks of the public pages. Setting the state
 * back to "" and then to the same text shows it again.
 */
export function ToastMessage({
  message,
  variant = "danger",
}: {
  message: string | undefined;
  variant?: ToastVariant;
}) {
  const toast = useToast();
  useEffect(() => {
    if (!message) return;
    if (variant === "danger") toast.error(message);
    else toast[variant](message);
  }, [message, variant, toast]);
  return null;
}

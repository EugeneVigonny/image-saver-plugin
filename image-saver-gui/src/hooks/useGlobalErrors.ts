import { useEffect } from "react";
import { useAppStore } from "@/store/appStore";

export function useGlobalErrors() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      useAppStore
        .getState()
        .pushLog("error", "ui", `uncaught: ${event.message || "unknown error"}`);
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        reason instanceof Error
          ? reason.message
          : typeof reason === "string"
            ? reason
            : "unhandled rejection";
      useAppStore.getState().pushLog("error", "ui", `unhandledrejection: ${message}`);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
}

"use client";

import { useEffect } from "react";
import { greet, playUiSound, subscribeToSound } from "./ui-sound";

export function ButtonSounds() {
  useEffect(() => {
    function activate(event: MouseEvent) {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const control = event.target.closest(
        'button, a[href], summary, input[type="button"], input[type="submit"], input[type="reset"], [role="button"]',
      );
      if (!control || control.closest('[inert], :disabled, [aria-disabled="true"], [data-sound="manual"]')) return;

      if (control.closest("#home") && greet()) return;
      if (control.matches('.play, .host-button, button[type="submit"]')) playUiSound("confirm");
      else if (control.matches('[aria-pressed], .save-game, .open-game, [role="tab"]')) playUiSound("select");
      else playUiSound();
    }
    // Capture also covers controls inside dialogs and links that navigate immediately.
    document.addEventListener("click", activate, true);
    // Keep the delegated listener's preference in sync even on pages without toggles.
    const unsubscribe = subscribeToSound(() => {});
    return () => {
      document.removeEventListener("click", activate, true);
      unsubscribe();
    };
  }, []);
  return null;
}

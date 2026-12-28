import { useEffect } from "react";

// Browsers disagree on names for Select and Back. Tizen and webOS can
// deliver only a keyCode, especially when using a physical remote.
export function remoteKey(key:string, code:number) {
  if (code===10009 || code===461 || key==="GoBack" || key==="BrowserBack" || key==="Backspace" || key==="Escape") return "back";
  if (code===13 || key==="Enter" || key==="Select" || key==="OK") return "ok";
  if (key==="ArrowLeft" || key==="ArrowUp" || code===37 || code===38) return "prev";
  if (key==="ArrowRight" || key==="ArrowDown" || code===39 || code===40) return "next";
}

export function useRemote() {
  useEffect(()=>{
    const controls = () => Array.from(document.querySelectorAll<HTMLElement>(
      'dialog[open] button:enabled, :is(.tv-page,.couch-race,.db-play,.bout) button:enabled, .tv-page a[href]'
    )).filter(node=>node.getClientRects().length && getComputedStyle(node).visibility==="visible" && (!document.querySelector("dialog[open]") || node.closest("dialog[open]")));
    function navigate(e:KeyboardEvent) {
      const key=remoteKey(e.key,e.keyCode);
      if (!key || e.altKey || e.ctrlKey || e.metaKey) return;
      const choices=controls();
      if (!choices.length) return;
      const index=choices.indexOf(document.activeElement as HTMLElement);
      if (key==="ok" && index<0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        choices[0].focus();
        return;
      }
      const target=key==="back" ? choices.find(n=>n.hasAttribute("data-back")) ?? choices.find(n=>/^(Pause|Resume)/.test(n.getAttribute("aria-label") ?? "")) ??
          choices.find(n=>/^(Exit|Back to lobby)/.test(n.textContent?.trim() ?? "")) :
        key==="ok" ? choices[Math.max(index,0)] :
        choices[index<0 ? 0 : (index+(key==="prev"?-1:1)+choices.length)%choices.length];
      if (!target) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (key==="back" && !target.hasAttribute("data-back") && target.textContent?.trim().startsWith("Exit")) {
        target.focus();
        return;
      }
      target.focus();
      if ((key==="ok" || key==="back") && !e.repeat) target.click();
    }
    window.addEventListener("keydown",navigate,true);
    return ()=>window.removeEventListener("keydown",navigate,true);
  },[]);
}

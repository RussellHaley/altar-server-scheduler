"use client";

type MotionOptions = { id: string; durationToken?: "--motion-standard" | "--motion-fast" | "--motion-feedback" | "--motion-tooltip" | "--motion-ripple" | "--motion-checkbox"; easing?: string };

// CSS owns timing; imperative effects share cancellation and live reduced-motion handling.
export function animateUi(element: Element | null, frames: Keyframe[], { id, durationToken = "--motion-standard", easing }: MotionOptions) {
  if (!element?.isConnected || !element.animate) return;
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (preference.matches) return;
  const style = getComputedStyle(element);
  const duration = Number.parseFloat(style.getPropertyValue(durationToken));
  if (!Number.isFinite(duration)) return;
  for (const animation of element.getAnimations()) if (animation.id === id) animation.cancel();
  const animation = element.animate(frames, { id, duration, easing: easing ?? style.getPropertyValue("--motion-easing").trim() });
  const cancel = () => { if (preference.matches) animation.cancel(); };
  const cleanup = () => preference.removeEventListener("change", cancel);
  preference.addEventListener("change", cancel);
  void animation.finished.then(cleanup, cleanup);
  return animation;
}

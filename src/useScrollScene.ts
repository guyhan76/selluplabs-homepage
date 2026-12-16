import { useEffect, useRef, useState } from "react";

/* A scroll scene: the element is tall, its inner stage stays pinned, and
   the scroll position inside it becomes --reveal (0 to 1) on the element
   plus a step from 0 to 2. With reduced motion nothing pins and the scene
   simply shows its finished state (reveal 1, last step). */
export function useScrollScene(start = 0.12, length = 0.68) {
  const track = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  const [step, setStep] = useState(2);
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setPinned(true);
  }, []);
  // Measured only once the pinned (tall) layout is on screen.
  useEffect(() => {
    const element = track.current;
    if (!pinned || !element) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const room = box.height - window.innerHeight;
      const progress = room > 0 ? Math.min(1, Math.max(0, -box.top / room)) : 1;
      const reveal = Math.min(1, Math.max(0, (progress - start) / length));
      element.style.setProperty("--reveal", reveal.toFixed(4));
      setStep(reveal <= 0 ? 0 : reveal < 1 ? 1 : 2);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pinned, start, length]);
  return { track, pinned, step };
}

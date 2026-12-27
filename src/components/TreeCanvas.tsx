"use dom";

import { progressStyle, reviewPercent } from "@/lib/testProgress";
import { Palette } from "@/constants/palette";
import type { DOMProps } from "expo/dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { createTreeRenderer } from "./treeRenderer";
import { firstVisible, growTier, planTree, TREE, type Limb, type TreeWord } from "./wordTreeModel";

type Props = { counts: [string, number][] | null; onWord: (id: string) => Promise<void>; words: TreeWord[]; onSwipe: (step: number) => Promise<void>; dom?: DOMProps };

export default function TreeCanvas({ words, counts, onWord, onSwipe }: Props) {
  const byId = useMemo(() => new Map(counts), [counts]);
  const percent = useMemo(() => reviewPercent(words, byId), [words, byId]);
  const progress = useRef(byId);
  const redraw = useRef<(() => void) | null>(null);
  const dragged = useRef(false);
  useEffect(() => {
    progress.current = byId;
    redraw.current?.();
  }, [byId]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const savedDepth = useRef<number | null>(null);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = canvas.current;
    const area = scroller.current;
    const track = spacer.current;
    const overlay = labels.current;
    if (!element || !area || !track || !overlay || !words.length) return;
    const renderer = createTreeRenderer(element);
    const context = (renderer ? document.createElement("canvas") : element).getContext("2d");
    if (!context) {
      renderer?.dispose();
      const frame = requestAnimationFrame(() => setFailed(true));
      return () => cancelAnimationFrame(frame);
    }
    const ctx = context;
    const tiers = planTree(words);
    const last = growTier(tiers, tiers.length - 1);
    const treeHeight = Math.max(...last.tips.map(tip => tip.point.y));
    function makeLabel() {
      const span = document.createElement("button");
      span.type = "button";
      span.style.cssText = "pointer-events:auto;cursor:pointer;border:0;padding:0;background:none;position:absolute;top:0;left:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:90%";
      span.style.color = Palette.treeWord;
      span.style.textShadow = "0 0 4px " + Palette.background + ", 0 0 3px " + Palette.background;
      overlay?.appendChild(span);
      return span;
    }
    const pool: HTMLButtonElement[] = [];
    let width = 0, height = 0, unit = 1, line = 18, frame = 0, bottom = 0;
    let font = 13;
    function draw() {
      frame = 0;
      if (!width || !height || !area) return;
      const depth = area.scrollHeight - height - area.scrollTop;
      savedDepth.current = depth;
      const base = depth * unit + bottom;
      const first = firstVisible(tiers, base - TREE.maxReach - 3 * line * unit);
      const limit = base + height * unit + TREE.dayGap;
      const visible: Limb[] = [];
      let used = 0;
      const placed: { x: number; y: number; w: number }[] = [];
      for (let level = first; level < tiers.length && tiers[level].y <= limit; level++) {
        const { limbs, tips } = growTier(tiers, level);
        visible.push(...limbs);
        for (const { point, index } of tips) {
          const y = height - (point.y - base) / unit - line;
          if (y < -line * 3 || y > height + line * 2) continue;
          const word = words[index].text;
          const count = progress.current.get(words[index].id) ?? 0;
          const { weight, color } = progressStyle(count);
          const face = weight + " " + font + "px system-ui";
          ctx.font = face;
          const w = Math.min(width * 0.9, Math.ceil(ctx.measureText(word).width));
          const center = width / 2 + point.x / unit;
          let x = Math.max(3, Math.min(width - w - 3, center - w / 2));
          let top = y;
          search: for (const offset of [0, -1, 1, -2, 2, -3, 3]) {
            for (const shift of [0, -w / 2, w / 2, -w, w]) {
              const candidate = Math.max(3, Math.min(width - w - 3, x + shift));
              if (placed.some(p => Math.abs(y + line * offset - p.y) < line - 0.1 &&
                candidate < p.x + p.w + 3 && candidate + w + 3 > p.x)) continue;
              x = candidate;
              top = y + line * offset;
              break search;
            }
          }
          placed.push({ x, y: top, w });
          if (used === pool.length) pool.push(makeLabel());
          const label = pool[used++];
          if (label.textContent !== word) label.textContent = word;
          label.dataset.wordId = words[index].id;
          label.setAttribute("aria-label", word + ", 테스트 " + count + "회");
          label.style.color = color;
          label.style.font = face;
          label.style.lineHeight = line + "px";
          label.style.transform = "translate3d(" + x + "px," + top + "px,0)";
          label.hidden = false;
        }
      }
      if (renderer) {
        renderer.draw(visible, base, unit);
      } else {
        // Keep the word tree usable on devices without WebGL2.
        ctx.clearRect(0, 0, width, height);
        ctx.lineCap = "round";
        ctx.strokeStyle = Palette.treeBranch;
        for (const { from, to, width: thickness } of visible) {
          ctx.lineWidth = Math.max(1, thickness / unit);
          ctx.beginPath();
          ctx.moveTo(width / 2 + from.x / unit, height - (from.y - base) / unit);
          ctx.lineTo(width / 2 + to.x / unit, height - (to.y - base) / unit);
          ctx.stroke();
        }
      }
      for (; used < pool.length; used++) pool[used].hidden = true;
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    const observer = new ResizeObserver(() => {
      const distance = savedDepth.current ?? 0;
      width = area.clientWidth;
      height = area.clientHeight;
      overlay.style.height = height + "px";
      if (!width || !height) return;
      unit = Math.max(TREE.width / width, TREE.viewport / height);

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (renderer) {
        renderer.resize(width, height, unit, ratio);
      } else {
        element.width = Math.round(width * ratio);
        element.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      font = Math.max(11, Math.min(24, 22 / unit));
      line = Math.ceil(font * 1.2);
      const extent = treeHeight + 3 * line * unit;
      bottom = -Math.max(24, (height * unit - extent) / 2);
      track.style.height = Math.ceil((extent - bottom) / unit) + "px";
      area.scrollTop = area.scrollHeight - height - distance;
      schedule();
    });
    redraw.current = schedule;
    observer.observe(area);
    area.addEventListener("scroll", schedule);
    return () => {
      redraw.current = null;
      observer.disconnect();
      area.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
      overlay.replaceChildren();
      renderer?.dispose();
    };
  }, [words]);

  return (
    <div style={{ position: "absolute", inset: 0, background: Palette.background, fontFamily: "system-ui", color: Palette.main }}>
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div ref={scroller} aria-label="단어 나무" tabIndex={0}
        style={{ position: "absolute", inset: 0, overflowY: "auto", touchAction: "pan-y", overscrollBehavior: "contain" }}
        onPointerDown={e => {
          if (!e.isPrimary) return;
          dragged.current = false;
          if (e.target instanceof Element) e.target.setPointerCapture(e.pointerId);
          gesture.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerCancel={() => { gesture.current = null; }}
        onPointerUp={e => {
          const start = gesture.current;
          gesture.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          dragged.current = Math.hypot(dx, e.clientY - start.y) > 10;
          if (Math.abs(dx) > Math.max(45, Math.abs(e.clientY - start.y) * 1.5)) void onSwipe(dx < 0 ? 1 : -1);
        }}>
        <div style={{ position: "sticky", top: 0, height: 0, zIndex: 1 }}>
          <div ref={labels} style={{ position: "absolute", width: "100%", overflow: "hidden", pointerEvents: "none" }}
            onClick={event => {
              if (event.detail && dragged.current) return;
              const id = event.target instanceof HTMLElement ? event.target.dataset.wordId : undefined;
              if (id) void onWord(id);
            }} />
        </div>
        <div ref={spacer} />
      </div>
      {!words.length || failed ? <div style={{ position: "absolute", top: "48%", width: "100%", textAlign: "center", pointerEvents: "none" }}>
        {failed ? "나무 화면을 열 수 없습니다." : "단어를 저장하면 나무가 자라요."}
      </div> : null}
      {!failed && <div style={{
        position: "absolute", right: 10, bottom: 10, zIndex: 2, pointerEvents: "none",
        display: "flex", alignItems: "center", gap: 10, padding: "9px 14px",
        borderRadius: 24, background: Palette.background + "F5",
        boxShadow: "0 2px 10px rgba(17,72,23,0.12)", fontSize: 13, fontVariantNumeric: "tabular-nums",
      }}>
        <span style={{ color: Palette.gray60 }}>{words.length.toLocaleString("ko-KR")}개</span>
        <strong>복습 {counts === null ? "—" : percent.toLocaleString("ko-KR", { maximumFractionDigits: 2 }) + "%"}</strong>
      </div>}
    </div>
  );
}

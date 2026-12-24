"use dom";

import type { DOMProps } from "expo/dom";
import { useEffect, useRef, useState } from "react";
import { DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3, WebGLRenderer } from "three";
import { createWordTree, previewWords } from "./wordTreeModel";

export default function TreeCanvas(_props: { dom?: DOMProps }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !labels.current) return;
    const words = Array.from(labels.current.querySelectorAll("span"));
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: element, alpha: true, antialias: true });
    } catch {
      const frame = requestAnimationFrame(() => setReady(false));
      return () => cancelAnimationFrame(frame);
    }

    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 2000);
    camera.position.set(0, 20, 900);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const model = createWordTree();
    const key = new DirectionalLight(0xfff5de, 2.1);
    key.position.set(-4, 6, 5);
    scene.add(model.tree, key, new HemisphereLight(0xffffff, 0xffead7, 1.9));
    model.tree.rotation.y = 0.1;
    const projected = new Vector3();
    let width = 0, height = 0, frame = 0;
    let sizes: number[] = [];

    function draw() {
      frame = 0;
      if (!width || !height) return;
      renderer.render(scene, camera);
      // Project the tips into screen space so text stays upright during rotation.
      const placed: { x: number; y: number; w: number }[] = [];
      model.tips.forEach((tip, i) => {
        projected.copy(tip).applyMatrix4(model.tree.matrixWorld).project(camera);
        const w = sizes[i];
        const x = Math.max(2, Math.min(width - w - 2, (projected.x + 1) * width / 2 - w / 2));
        const top = (1 - projected.y) * height / 2 - 21;
        let y = top;
        for (const offset of [0, -19, 23, -38, 42, 61]) {
          const candidate = top + offset;
          if (candidate < 0 || candidate > height - 18) continue;
          if (placed.some(p => Math.abs(candidate - p.y) < 18 && x < p.x + p.w + 3 && x + w + 3 > p.x)) continue;
          y = candidate;
          break;
        }
        placed.push({ x, y, w });
        words[i].style.transform = `translate3d(${x}px,${y}px,0)`;
      });
    }

    const observer = new ResizeObserver(([entry]) => {
      ({ width, height } = entry.contentRect);
      if (!width || !height) return;
      const unit = Math.max(465 / width, 735 / height);
      camera.right = width * unit / 2;
      camera.left = -camera.right;
      camera.top = height * unit / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      sizes = words.map(word => word.offsetWidth);
      if (!frame) frame = requestAnimationFrame(draw);
      setReady(true);
    });
    observer.observe(element);
    let lastX = 0;
    function start(event: PointerEvent) {
      if (!event.isPrimary) return;
      element?.setPointerCapture(event.pointerId);
      lastX = event.clientX;
    }
    function rotate(event: PointerEvent) {
      if (!event.isPrimary || !element?.hasPointerCapture(event.pointerId) || !width) return;
      model.tree.rotation.y += (event.clientX - lastX) * Math.PI / width;
      lastX = event.clientX;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    element.addEventListener("pointerdown", start);
    element.addEventListener("pointermove", rotate);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      element.removeEventListener("pointerdown", start);
      element.removeEventListener("pointermove", rotate);
      model.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", display: "grid", placeItems: "center", background: "#ffffef" }}>
      <canvas ref={canvas} aria-label="좌우로 드래그해 회전하는 단어 나무"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none", cursor: "grab" }} />
      <div ref={labels} style={{ position: "absolute", inset: 0, pointerEvents: "none", visibility: ready ? "visible" : "hidden" }}>
        {previewWords.map(word => (
          <span key={word} style={{ position: "absolute", left: 0, top: 0, color: "#276449", font: "600 13px/18px system-ui", textShadow: "0 0 3px #ffffef, 0 0 5px #ffffef" }}>{word}</span>
        ))}
      </div>
      {ready === null && <progress aria-label="나무 불러오는 중" />}
      {ready === false && <span role="alert">3D 화면을 열 수 없습니다.</span>}
    </div>
  );
}

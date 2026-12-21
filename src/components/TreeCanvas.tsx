"use dom";

import type { DOMProps } from "expo/dom";
import { useEffect, useRef, useState } from "react";
import { BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, WebGLRenderer } from "three";

export default function TreeCanvas(_props: { dom?: DOMProps }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: element, alpha: true, antialias: true });
    } catch {
      const frame = requestAnimationFrame(() => setReady(false));
      return () => cancelAnimationFrame(frame);
    }

    const scene = new Scene();
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // 나무 모델은 추후 scene에 추가합니다.
const geometry = new BoxGeometry(1, 1, 1);
const material = new MeshBasicMaterial({ color: 0x22c55e });
const cube = new Mesh(geometry, material);

scene.add(cube);

    const observer = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
      setReady(true);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      renderer.dispose();
    };
  }, []);

  return (
    <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}>
      <canvas ref={canvas} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      {ready === null && <progress aria-label="나무 불러오는 중" />}
      {ready === false && <span role="alert">3D 화면을 열 수 없습니다.</span>}
    </div>
  );
}

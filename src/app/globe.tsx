"use client";

import { useEffect, useRef, useState } from "react";
import {
  Moon,
  Sun,
  Navigation,
  Search,
  LocateFixed,
  ChevronLeft,
  ChevronRight,
  Plus,
  Minus,
  MapPin,
  Check,
  Globe2,
  Layers,
} from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { feature } from "topojson-client";
import type {
  Topology,
  GeometryCollection,
  MultiPolygon,
} from "topojson-specification";
import land from "world-atlas/land-50m.json";

function atlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#126679";
  ctx.fillRect(0, 0, 2048, 1024);
  const topology = land as unknown as Topology;
  const shape = feature(
    topology,
    (topology.objects.land as GeometryCollection).geometries[0] as MultiPolygon,
  );
  const tint = ctx.createLinearGradient(0, 0, 0, 1024);
  tint.addColorStop(0, "#e1f7da");
  tint.addColorStop(0.5, "#73e4af");
  tint.addColorStop(1, "#effff0");
  ctx.fillStyle = tint;
  for (const polygon of shape.geometry.coordinates) {
    const path = new Path2D();
    let wraps = false;
    for (const ring of polygon) {
      let previous = ring[0][0];
      ring.forEach(([x, y], i) => {
        // Keep coastlines continuous across the antimeridian.
        if (Math.abs(x - previous) > 180) {
          x += x < previous ? 360 : -360;
          wraps = true;
        }
        previous = x;
        const u = ((x + 180) * 2048) / 360;
        const v = ((90 - y) * 1024) / 180;
        if (i) path.lineTo(u, v);
        else path.moveTo(u, v);
      });
      path.closePath();
    }
    ctx.fill(path, "evenodd");
    if (wraps) {
      for (const offset of [-2048, 2048]) {
        ctx.save();
        ctx.translate(offset, 0);
        ctx.fill(path, "evenodd");
        ctx.restore();
      }
    }
  }
  ctx.fillStyle = "#ffffff24";
  for (let i = 0; i < 24; i++) {
    ctx.fillRect((i * 2048) / 24, 0, 1, 1024);
    ctx.fillRect(0, (i * 2048) / 24, 2048, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const cities = [
  { name: "Pune", country: "India", lat: 18.52, lon: 73.86 },
  { name: "Tokyo", country: "Japan", lat: 35.68, lon: 139.69 },
  { name: "Reykjavík", country: "Iceland", lat: 64.15, lon: -21.94 },
  { name: "Cape Town", country: "South Africa", lat: -33.92, lon: 18.42 },
  { name: "Vancouver", country: "Canada", lat: 49.28, lon: -123.12 },
  { name: "Sydney", country: "Australia", lat: -33.87, lon: 151.21 },
];
function position(city: (typeof cities)[number]) {
  return new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - city.lat),
    THREE.MathUtils.degToRad(90 + city.lon),
  );
}

export default function Globe() {
  const [city, select] = useState(cities[0]);
  const [query, search] = useState("");
  const [dark, theme] = useState(false);
  const [map, setMap] = useState(false);
  const marker = useRef<THREE.Mesh | null>(null);
  const flight = useRef(0);
  const visible = cities.filter((c) =>
    (c.name + " " + c.country)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const surface = useRef<HTMLCanvasElement>(null);
  const orbit = useRef<OrbitControls | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = surface.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
      });
    } catch {
      const frame = requestAnimationFrame(() => setFailed(true));
      return () => cancelAnimationFrame(frame);
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 20);
    const pune = position(cities[0]);
    camera.position.copy(pune).multiplyScalar(3.15);
    const controls = new OrbitControls(camera, canvas);
    orbit.current = controls;
    controls.enablePan = false;
    controls.minDistance = 1.15;
    controls.maxDistance = 4;
    let disposed = false;
    const render = () => {
      if (!disposed) renderer.render(scene, camera);
    };
    const texture = map
      ? atlas()
      : new THREE.TextureLoader().load("/earth.jpg", render, undefined, () => {
          if (!disposed) setMap(true);
        });
    texture.colorSpace = THREE.SRGBColorSpace;
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.MeshPhongMaterial({ map: texture, shininess: 12 }),
    );
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.018),
      new THREE.MeshBasicMaterial({ color: "#ff692e" }),
    );
    marker.current = dot;
    dot.position.copy(pune);
    const sun = new THREE.DirectionalLight(0xffffff, 2.6);
    sun.position.set(-3, 4, 3);
    camera.add(sun);
    scene.add(camera, earth, dot, new THREE.AmbientLight(0xcbefff, 0.75));
    controls.addEventListener("start", () =>
      cancelAnimationFrame(flight.current),
    );
    controls.addEventListener("change", render);
    const resize = new ResizeObserver(() => {
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
      render();
    });
    resize.observe(canvas);
    return () => {
      disposed = true;
      cancelAnimationFrame(flight.current);
      resize.disconnect();
      controls.dispose();
      orbit.current = null;
      for (const mesh of [earth, dot]) {
        mesh.material.dispose();
        mesh.geometry.dispose();
      }
      texture.dispose();
      renderer.dispose();
    };
  }, [map]);

  function focus(destination: typeof city) {
    select(destination);
    const controls = orbit.current;
    if (!controls || !marker.current) return;
    cancelAnimationFrame(flight.current);
    const start = controls.object.position.clone();
    const target = position(destination);
    marker.current.position.copy(target);
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      start.clone().normalize(),
      target,
    );
    let began: number | undefined;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function tick(now: number) {
      began ??= now;
      if (!controls) return;
      const t = instant ? 1 : Math.min(1, (now - began) / 850);
      const ease = t * t * (3 - 2 * t);
      const q = new THREE.Quaternion().slerp(rotation, ease);
      controls.object.position
        .copy(start)
        .applyQuaternion(q)
        .setLength(THREE.MathUtils.lerp(start.length(), 3.15, ease));
      if (t === 1) controls.object.position.copy(target).multiplyScalar(3.15);
      controls.update();
      if (t < 1) flight.current = requestAnimationFrame(tick);
    }
    flight.current = requestAnimationFrame(tick);
  }

  function move(angle: number, zoom = 1) {
    const controls = orbit.current;
    if (!controls) return;
    cancelAnimationFrame(flight.current);
    controls.object.position
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), angle)
      .multiplyScalar(zoom);
    controls.update();
  }

  return (
    <div className={dark ? "shell dark" : "shell"}>
      <header>
        <strong>
          <i>
            <Navigation size={22} fill="white" />
          </i>
          Voyara
        </strong>
        <div className="switch">
          <button
            aria-pressed={!map}
            onClick={() => {
              setMap(false);
              select(cities[0]);
            }}
          >
            <Globe2 />
            Earth
          </button>
          <button
            aria-pressed={map}
            onClick={() => {
              setMap(true);
              select(cities[0]);
            }}
          >
            <Layers />
            Atlas
          </button>
        </div>
        <button
          className="theme"
          aria-label={dark ? "Light mode" : "Dark mode"}
          onClick={() => theme(!dark)}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      <main>
        <aside>
          <h1>Explore</h1>
          <label>
            <Search />
            <input
              type="search"
              placeholder="Search six destinations"
              aria-label="Search destinations"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <h2>Destinations</h2>
          <div className="list">
            {visible.map((c) => (
              <button
                key={c.name}
                aria-pressed={city === c}
                onClick={() => focus(c)}
              >
                <MapPin />
                <span>
                  {c.name}
                  <small>{c.country}</small>
                </span>
                {city === c ? <Check /> : <ChevronRight />}
              </button>
            ))}
            {!visible.length && <p>No matching destinations.</p>}
          </div>
        </aside>
        <section>
          {failed ? (
            <p>Enable WebGL 2 to explore Earth.</p>
          ) : (
            <canvas
              ref={surface}
              aria-label={"Interactive Earth with " + city.name + " marked"}
            />
          )}
          <div className="readout" aria-live="polite">
            <b>
              {city.name}, {city.country}
            </b>
            <small>
              {Math.abs(city.lat).toFixed(2)}° {city.lat > 0 ? "N" : "S"}　
              {Math.abs(city.lon).toFixed(2)}° {city.lon > 0 ? "E" : "W"}
            </small>
          </div>
          <div className="tools">
            <button aria-label="Rotate left" onClick={() => move(-0.45)}>
              <ChevronLeft />
            </button>
            <button aria-label="Rotate right" onClick={() => move(0.45)}>
              <ChevronRight />
            </button>
            <button aria-label="Recenter" onClick={() => focus(city)}>
              <LocateFixed />
            </button>
            <button aria-label="Zoom out" onClick={() => move(0, 1.25)}>
              <Minus />
            </button>
            <button aria-label="Zoom in" onClick={() => move(0, 0.8)}>
              <Plus />
            </button>
          </div>
        </section>
      </main>
      <footer>
        Drag to rotate · Pinch or scroll to zoom
        {map ? (
          <a href="https://www.naturalearthdata.com/">Natural Earth</a>
        ) : (
          <span>
            <a href="https://www.solarsystemscope.com/textures/">
              Solar System Scope
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          </span>
        )}
      </footer>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ArrowLeft, Bath, BedDouble, DoorOpen, Eye, RotateCcw } from "lucide-react";
import { pickFloorPlan, unitPositionKeys } from "@/lib/unitPlan";
import { flatLevelRooms, roomsInside, ROOM_TYPE_LABEL, type PlanRoom } from "@/lib/planRooms";
import { FACING_BEARING, facingLabel, statusGroup, type B3dData, type B3dPlan, type B3dUnit, type StatusGroup } from "@/lib/buildingModel/types";
import { W, extrude, footprintBox, makeShape, mergeGeos, ringCentroid, shapePt, slabOuterRings, slabShapes, type Pt } from "@/lib/buildingModel/geometry";
import { cn } from "@/lib/utils";

interface FlatEntry {
  key: string;
  floor: number;
  label: string;
  area: B3dPlan["areas"][number];
  unit?: B3dUnit;
  plan: B3dPlan;
}

const STATUS_COLOR: Record<StatusGroup, string> = { available: "#7fb89a", held: "#e0b866", sold: "#d29a96", other: "#b9b6ae" };
const STATUS_TEXT: Record<StatusGroup, string> = { available: "Available", held: "Reserved / booked", sold: "Sold", other: "Not for sale" };
const OWNER_PALETTE = ["#6fa8a0", "#c9a55c", "#9b8fc4", "#d08a7a", "#7fa6d4", "#a8b86a", "#c48ab0", "#7ab59a"];
const ROOM_COLOR: Record<string, string> = { bedroom: "#e7d9c4", living: "#ead7b5", dining: "#e6dcc6", kitchen: "#d9e4dc", bathroom: "#cfe0e6", balcony: "#d3e6c9", servant: "#e3dcd0", store: "#e0dbd2", lobby: "#e5e0d6", other: "#e5e0d6" };
const GREEN = "#1f4a3b";

function hashIndex(text: string, mod: number) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % mod;
}

interface FloorObj {
  floor: number;
  group: THREE.Group;
  flats: { entry: FlatEntry; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[];
  roomGroup: THREE.Group;
  shell: THREE.Object3D;
  edges: THREE.Object3D;
  overlay: THREE.Mesh;
  walls: THREE.Group;
  selEdge: THREE.LineSegments;
  shellMat: THREE.MeshBasicMaterial;
  slabMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
}

export function Building3D({ data, unitHref }: { data: B3dData; unitHref?: (unitId: string) => string }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const needleRef = useRef<HTMLDivElement>(null);

  // One floor's height in world units: the real floor height against a typical ~70 ft building width, so the stack has believable proportions.
  // The plan that best describes the whole building: the one with a saved outline, else the typical floor.
  const mainPlan = useMemo(() => data.plans.find((p) => p.slab) ?? data.plans.find((p) => p.floors.length === 0) ?? data.plans[0], [data.plans]);
  const fp = useMemo(() => (mainPlan ? footprintBox(mainPlan) : { cx: 0, cz: 0, w: W * 0.7, d: W * 0.5 }), [mainPlan]);
  const H = Math.max(Math.max(fp.w, fp.d) * 0.075, (Math.max(fp.w, fp.d) * data.settings.floorHeightFt) / 70);
  const floorsAsc = useMemo(() => [...data.floors].sort((a, b) => a - b), [data.floors]);

  // Which flats exist on which floor, and who owns them.
  const flatsByFloor = useMemo(() => {
    const map = new Map<number, FlatEntry[]>();
    for (const floor of floorsAsc) {
      const plan = pickFloorPlan(data.plans, floor) ?? data.plans.find((p) => p.floors.length === 0) ?? data.plans[0];
      if (!plan) continue;
      const units = data.units.filter((u) => u.floorNumber === floor);
      const entries: FlatEntry[] = [];
      for (const area of plan.areas) {
        if (area.kind === "parking" || area.points.length < 3) continue;
        const code = area.key.trim().toUpperCase();
        const unit = units.find((u) => unitPositionKeys(u.number, floor).includes(code));
        entries.push({ key: `${floor}:${area.key}`, floor, label: unit?.number ?? `${floor}${area.key}`, area, unit, plan });
      }
      map.set(floor, entries);
    }
    return map;
  }, [data.plans, data.units, floorsAsc]);

  const [selectedFloor, setSelectedFloor] = useState<number | null>(() => floorsAsc.find((f) => f >= 1 && (flatsByFloor.get(f)?.length ?? 0) > 0) ?? floorsAsc[0] ?? null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [mode, setMode] = useState<"building" | "flat">("building");
  const [colorBy, setColorBy] = useState<"status" | "owner">("status");
  // "plan": the architect's drawing laid on each floor. "walls": the flats' and rooms' outlines stood up as see-through walls.
  const [look, setLook] = useState<"plan" | "walls">("plan");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [labelIds, setLabelIds] = useState<string[]>([]);

  // The scene reads the live choices from here every frame, so picking never rebuilds it.
  const live = useRef({ selectedFloor, selectedKey, mode, colorBy, roomId, hoverKey: null as string | null, rooms: [] as PlanRoom[], look: "plan" as "plan" | "walls" });
  const selectedFlat = useMemo(() => (selectedKey ? [...flatsByFloor.values()].flat().find((f) => f.key === selectedKey) : undefined), [selectedKey, flatsByFloor]);
  const rooms: PlanRoom[] = useMemo(() => (selectedFlat?.plan.rooms ? flatLevelRooms(roomsInside(selectedFlat.plan.rooms, selectedFlat.area.points as [number, number][])) : []), [selectedFlat]);
  live.current = { ...live.current, selectedFloor, selectedKey, mode, colorBy, roomId, rooms, look };

  const coreRooms = useMemo(() => (mainPlan?.rooms ?? []).filter((r) => (r.type === "lift" || r.type === "stair") && r.points.length >= 3), [mainPlan]);

  const kpi = useMemo(() => {
    const counts = { total: data.units.length, sold: 0, available: 0, held: 0 };
    for (const u of data.units) {
      const g = statusGroup(u.status);
      if (g === "sold") counts.sold++;
      else if (g === "available") counts.available++;
      else if (g === "held") counts.held++;
    }
    return counts;
  }, [data.units]);

  const api = useRef<{ resetView: () => void; focusFlat: () => void } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || floorsAsc.length === 0 || data.plans.length === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setWebglFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c6, 1.15));
    const sun = new THREE.DirectionalLight(0xfff6e6, 1.5);
    sun.position.set(-70, 150, 90);
    scene.add(sun);

    const totalH = floorsAsc.length * H;
    // Every floor is the same building: a floor whose own drawing has no saved outline (the ground floor, say) uses the main outline.
    const shapePlanOf = (plan: B3dPlan): B3dPlan =>
      plan.slab || !mainPlan.slab || Math.abs(mainPlan.aspect - plan.aspect) / mainPlan.aspect > 0.08 ? plan : { ...plan, slab: mainPlan.slab, aspect: mainPlan.aspect };
    const root = new THREE.Group();
    root.rotation.y = -(data.settings.northDeg * Math.PI) / 180;
    scene.add(root);

    // No ground and no shadows: just the building.

    // A low plinth under the building, with trees round it and in any courtyard — it grounds the model without drawing a floor.
    {
      const plan0 = mainPlan;
      const rings = plan0.slab?.outer.length ? slabOuterRings(plan0) : [];
      const bases = rings.length ? rings.map((r) => makeShape(r as Pt[], plan0.aspect)) : slabShapes(plan0);
      const plinthGeo = mergeGeos(bases.map((b2) => extrude(b2, 1.4)));
      plinthGeo.translate(-fp.cx, 0, -fp.cz);
      const plinth = new THREE.Mesh(plinthGeo, new THREE.MeshStandardMaterial({ color: 0xe3dccb, roughness: 0.95 }));
      plinth.position.set(fp.cx, -1.4, fp.cz);
      plinth.scale.set(1.13, 1, 1.13);
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      root.add(plinth);

      const leaf = new THREE.MeshStandardMaterial({ color: 0x79a272, roughness: 0.9, flatShading: true });
      const leaf2 = new THREE.MeshStandardMaterial({ color: 0x5f8c5d, roughness: 0.9, flatShading: true });
      const bark = new THREE.MeshStandardMaterial({ color: 0x8a6f55, roughness: 1 });
      const addTree = (x: number, z: number, size: number) => {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * size, 0.55 * size, 3 * size, 6), bark);
        trunk.position.y = 1.5 * size;
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6 * size, 0), leaf);
        crown.position.y = 4.4 * size;
        const top = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8 * size, 0), leaf2);
        top.position.set(0.8 * size, 6.2 * size, 0.3 * size);
        for (const m of [trunk, crown, top]) m.castShadow = true;
        tree.add(trunk, crown, top);
        tree.position.set(x, 0, z);
        root.add(tree);
      };
      const world = (pt: Pt) => {
        const q = shapePt(pt, plan0.aspect);
        return { x: q.x, z: -q.y };
      };
      // Round the edge: every few corners of the outline, pushed a little outward.
      const outline = rings[0];
      if (outline) {
        const step = Math.max(1, Math.floor(outline.length / 9));
        outline.forEach((pt, i) => {
          if (i % step !== 0) return;
          const q = world(pt);
          addTree(fp.cx + (q.x - fp.cx) * 1.08, fp.cz + (q.z - fp.cz) * 1.08, 0.9 + ((i * 7) % 5) / 10);
        });
      }
      // In every courtyard: a tree rising from the ground through the open floors.
      for (const hole of plan0.slab?.voids ?? []) {
        const q = world(ringCentroid(hole as Pt[]));
        addTree(q.x, q.z, 1.5);
      }
    }

    // The architect's drawing, laid over every floor so the real walls and rooms show through the coloured flats.
    const planImg = new Map<string, HTMLImageElement>();
    const overlayMeshes = new Map<string, THREE.Mesh[]>();
    const PLAN_PX = 2048;
    const loadPlan = (plan: B3dPlan) => {
      const img = new Image();
      img.onload = () => {
        planImg.set(plan.id, img);
        const c = document.createElement("canvas");
        c.width = PLAN_PX;
        c.height = Math.round(PLAN_PX / plan.aspect);
        const cx = c.getContext("2d")!;
        // Only the building itself: the road / boundary drawn beside it is cut away.
        const rings = slabOuterRings(shapePlanOf(plan));
        if (rings.length) {
          cx.beginPath();
          for (const ring of rings) {
            ring.forEach(([u, v], i) => (i ? cx.lineTo(u * c.width, v * c.height) : cx.moveTo(u * c.width, v * c.height)));
            cx.closePath();
          }
          cx.clip();
        }
        cx.drawImage(img, 0, 0, c.width, c.height);
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 8;
        tex.colorSpace = THREE.SRGBColorSpace;
        for (const m of overlayMeshes.get(plan.id) ?? []) {
          (m.material as THREE.MeshBasicMaterial).map = tex;
          (m.material as THREE.MeshBasicMaterial).needsUpdate = true;
          m.userData.ready = true;
        }
      };
      img.src = plan.image;
    };
    for (const plan of data.plans) loadPlan(plan);

    const geoCache = new Map<string, { slab: THREE.BufferGeometry; shell: THREE.BufferGeometry; edges: THREE.BufferGeometry }>();
    const geometryFor = (plan: B3dPlan) => {
      let hit = geoCache.get(plan.id);
      if (!hit) {
        const shapes = slabShapes(shapePlanOf(plan));
        const shell = mergeGeos(shapes.map((s) => extrude(s, H)));
        hit = { slab: mergeGeos(shapes.map((s) => extrude(s, 0.5))), shell, edges: new THREE.EdgesGeometry(shell, 25) };
        geoCache.set(plan.id, hit);
      }
      return hit;
    };

    const floorObjs: FloorObj[] = [];
    for (const floor of floorsAsc) {
      const entries = flatsByFloor.get(floor) ?? [];
      const plan = entries[0]?.plan ?? pickFloorPlan(data.plans, floor) ?? data.plans[0];
      const g = geometryFor(plan);
      const group = new THREE.Group();
      const slabMat = new THREE.MeshStandardMaterial({ color: 0xe8e3d6, roughness: 0.9, transparent: true, opacity: 0.96 });
      const shellMat = new THREE.MeshBasicMaterial({ color: 0xa9bdb5, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x7e948c, transparent: true, opacity: 0.55 });
      const slabMesh = new THREE.Mesh(g.slab, slabMat);
      const shell = new THREE.Mesh(g.shell, shellMat);
      const edges = new THREE.LineSegments(g.edges, edgeMat);
      slabMesh.castShadow = true;
      slabMesh.receiveShadow = true;
      // The open floor's outline, in the brand green.
      const selEdge = new THREE.LineSegments(new THREE.EdgesGeometry(g.slab, 25), new THREE.LineBasicMaterial({ color: 0x1f8a5f }));
      selEdge.position.y = 0.55;
      selEdge.visible = false;
      group.add(slabMesh, shell, edges, selEdge);

      // Lift and stair cores rise through the building as dark towers.
      for (const room of plan.rooms ?? []) {
        if ((room.type !== "lift" && room.type !== "stair") || room.points.length < 3) continue;
        const core = new THREE.Mesh(extrude(makeShape(room.points as Pt[], plan.aspect), H * 0.98), new THREE.MeshStandardMaterial({ color: 0x6f6d66, roughness: 0.7 }));
        core.position.y = 0.5;
        core.castShadow = true;
        group.add(core);
      }

      const flats: FloorObj["flats"] = [];
      for (const entry of entries) {
        const mat = new THREE.MeshStandardMaterial({ color: 0xdcd6c8, roughness: 0.75, transparent: true, opacity: 0.4 });
        const mesh = new THREE.Mesh(extrude(makeShape(entry.area.points as Pt[], plan.aspect), H * 0.3), mat);
        mesh.position.y = 0.5;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.key = entry.key;
        const outline = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 40), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
        mesh.add(outline);
        group.add(mesh);
        flats.push({ entry, mesh, mat });
      }
      const overlayGeo = new THREE.PlaneGeometry(W, W / plan.aspect);
      overlayGeo.rotateX(-Math.PI / 2);
      const overlay = new THREE.Mesh(overlayGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
      overlay.position.y = 0.5 + H * 0.3 + 0.08;
      overlay.visible = false;
      overlay.renderOrder = 2;
      overlayMeshes.set(plan.id, [...(overlayMeshes.get(plan.id) ?? []), overlay]);
      group.add(overlay);
      // Walls view: every flat's and room's outline stood up as a see-through wall.
      const walls = new THREE.Group();
      const wallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      const wallLine = new THREE.LineBasicMaterial({ color: 0x3b4a44, transparent: true, opacity: 0.85 });
      const addWall = (ring: Pt[], height: number) => {
        const geo = extrude(makeShape(ring, plan.aspect), height);
        const body = new THREE.Mesh(geo, wallMat);
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), wallLine);
        body.position.y = 0.5;
        lines.position.y = 0.5;
        walls.add(body, lines);
      };
      for (const entry of entries) {
        addWall(entry.area.points as Pt[], H * 0.85);
        const inside = plan.rooms ? flatLevelRooms(roomsInside(plan.rooms, entry.area.points as [number, number][])) : [];
        for (const room of inside) if (room.points.length >= 3) addWall(room.points as Pt[], H * 0.85);
      }
      walls.visible = false;
      group.add(walls);
      const roomGroup = new THREE.Group();
      group.add(roomGroup);
      group.position.y = floorsAsc.indexOf(floor) * H;
      root.add(group);
      floorObjs.push({ floor, group, flats, roomGroup, shell, edges, overlay, walls, selEdge, shellMat, slabMat, edgeMat });
    }

    // The direction a flat faces: an arrow out of the building.
    const arrow = new THREE.Group();
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x1f4a3b, transparent: true, opacity: 0.9 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 14, 12), arrowMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 7;
    const head = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 16), arrowMat);
    head.rotation.z = -Math.PI / 2;
    head.position.x = 16;
    arrow.add(shaft, head);
    arrow.visible = false;
    scene.add(arrow);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 20;
    controls.maxDistance = 420;

    // Frame the whole stack (with one floor lifted out) so it fills the view, seen from a high corner like an architect's model.
    const viewDir = new THREE.Vector3(0.62, 0.62, 0.8).normalize();
    const overview = (closer = 1, aimY?: number) => {
      const stackH = totalH;
      const centre = root.localToWorld(new THREE.Vector3(fp.cx, 0, fp.cz));
      const radius = Math.sqrt((fp.w / 2) ** 2 + (fp.d / 2) ** 2 + (stackH / 2) ** 2) * 1.08;
      const vfov = (camera.fov * Math.PI) / 180;
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
      const dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * closer * 1.18;
      const look = new THREE.Vector3(centre.x, aimY ?? stackH * 0.5, centre.z);
      return { pos: look.clone().add(viewDir.clone().multiplyScalar(dist)), look };
    };
    let tween: { fromPos: THREE.Vector3; toPos: THREE.Vector3; fromLook: THREE.Vector3; toLook: THREE.Vector3; t0: number } | null = null;
    const flyTo = (pos: THREE.Vector3, look: THREE.Vector3) => {
      tween = { fromPos: camera.position.clone(), toPos: pos, fromLook: controls.target.clone(), toLook: look, t0: performance.now() };
    };
    controls.addEventListener("start", () => (tween = null));
    // The pane may not be measured yet; the first fit happens after the first resize.
    let fitted = false;

    const worldOfFlat = (obj: FloorObj, entry: FlatEntry, up = 0.5) => {
      const c = ringCentroid(entry.area.points as Pt[]);
      const p = shapePt(c, entry.plan.aspect);
      return obj.group.localToWorld(new THREE.Vector3(p.x, up, -p.y));
    };

    api.current = {
      resetView: () => {
        const o = overview();
        flyTo(o.pos, o.look);
      },
      focusFlat: () => {
        const st = live.current;
        const obj = floorObjs.find((f) => f.floor === st.selectedFloor);
        const flat = obj?.flats.find((f) => f.entry.key === st.selectedKey);
        if (!obj || !flat) return;
        const flatMode = st.mode === "flat";
        const i = floorsAsc.indexOf(obj.floor);
        const c = worldOfFlat(obj, flat.entry);
        if (flatMode) {
          c.y = 0.5;
          const dist = Math.max(fp.w, fp.d) * 0.5;
          flyTo(c.clone().add(new THREE.Vector3(0.45, 0.95, 0.6).normalize().multiplyScalar(dist)), c);
        } else {
          // Stay far enough back to see the whole building, but turn towards the picked floor.
          const o = overview(0.9, (i * H + H / 2 + totalH * 0.5) / 2);
          flyTo(o.pos, o.look);
        }
      },
    };

    // ----- pointer: hover + click on the open floor's flats -----
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let down: { x: number; y: number } | null = null;
    const pick = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const st = live.current;
      const obj = floorObjs.find((f) => f.floor === st.selectedFloor);
      if (!obj || st.mode === "flat") return null;
      const hit = ray.intersectObjects(obj.flats.map((f) => f.mesh), false)[0];
      return (hit?.object.userData.key as string | undefined) ?? null;
    };
    const onMove = (e: PointerEvent) => {
      live.current.hoverKey = pick(e);
      renderer.domElement.style.cursor = live.current.hoverKey ? "pointer" : "grab";
    };
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      setSelectedKey(pick(e));
    };
    renderer.domElement.addEventListener("pointermove", onMove);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = mount;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (!fitted) {
        fitted = true;
        const o = overview();
        camera.position.copy(o.pos);
        controls.target.copy(o.look);
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    // ----- the frame loop -----
    const tmp = new THREE.Color();
    const gap = 0; // floors stay stacked as a real building: the open floor is shown by its outline, not by pulling it apart
    let raf = 0;
    let lastRoomKey = "";
    let lastLabelKey = "";
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const st = live.current;
      const selIndex = st.selectedFloor === null ? -1 : floorsAsc.indexOf(st.selectedFloor);
      const flatMode = st.mode === "flat" && selIndex >= 0 && !!st.selectedKey;

      for (const obj of floorObjs) {
        const i = floorsAsc.indexOf(obj.floor);
        let targetY = i * H;
        if (flatMode) targetY = i === selIndex ? 0 : i * H;
        else if (selIndex >= 0) targetY += i > selIndex ? gap * 1.6 : i === selIndex ? gap * 0.7 : 0;
        obj.group.position.y += (targetY - obj.group.position.y) * 0.14;
        obj.group.visible = !flatMode || i === selIndex;

        const isSel = i === selIndex;
        const ghost = !isSel && selIndex >= 0;
        obj.shellMat.opacity += ((flatMode ? 0 : ghost ? 0.06 : 0.12) - obj.shellMat.opacity) * 0.15;
        obj.edgeMat.opacity += ((ghost ? 0.3 : 0.6) - obj.edgeMat.opacity) * 0.15;
        obj.slabMat.opacity += ((ghost ? 0.55 : 0.96) - obj.slabMat.opacity) * 0.15;
        obj.shell.visible = !flatMode;
        obj.edges.visible = !flatMode;
        obj.selEdge.visible = isSel && !flatMode;
        tmp.set(isSel && !flatMode ? "#d7e9df" : "#e8e3d6");
        obj.slabMat.color.lerp(tmp, 0.15);
        const overlayMat = obj.overlay.material as THREE.MeshBasicMaterial;
        obj.overlay.visible = !!obj.overlay.userData.ready && !flatMode && st.look === "plan";
        obj.walls.visible = !flatMode && st.look === "walls";
        overlayMat.opacity += ((ghost ? 0.3 : 0.85) - overlayMat.opacity) * 0.15;

        for (const f of obj.flats) {
          const u = f.entry.unit;
          const grp = u ? statusGroup(u.status) : "other";
          let colour = STATUS_COLOR[grp];
          if (st.colorBy === "owner") colour = u?.ownerKey ? OWNER_PALETTE[hashIndex(u.ownerKey, OWNER_PALETTE.length)] : "#cfcabd";
          const picked = f.entry.key === st.selectedKey;
          const hover = f.entry.key === st.hoverKey && isSel;
          if (picked) colour = GREEN;
          tmp.set(colour);
          if (hover && !picked) tmp.offsetHSL(0, 0, 0.07);
          f.mat.color.lerp(tmp, 0.2);
          const opacityTarget = flatMode ? 0 : isSel ? (picked ? 1 : 0.94) : 0.4;
          f.mat.opacity += (opacityTarget - f.mat.opacity) * 0.18;
          f.mesh.visible = f.mat.opacity > 0.02;
          f.mesh.position.y = 0.5;
        }
      }

      // The inside of the picked flat, built when it is entered.
      const objSel = selIndex >= 0 ? floorObjs[selIndex] : undefined;
      const roomKey = flatMode ? `${st.selectedKey}` : "";
      if (roomKey !== lastRoomKey) {
        lastRoomKey = roomKey;
        for (const obj of floorObjs) {
          for (const c of obj.roomGroup.children.slice()) {
            obj.roomGroup.remove(c);
            c.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
          }
        }
        const flat = objSel?.flats.find((f) => f.entry.key === st.selectedKey);
        if (flatMode && objSel && flat) {
          const plan = flat.entry.plan;
          const ring = flat.entry.area.points as Pt[];
          const floorSlab = new THREE.Mesh(extrude(makeShape(ring, plan.aspect), 0.4), new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.9 }));
          floorSlab.position.y = 0.5;
          objSel.roomGroup.add(floorSlab);
          const wallGeo = extrude(makeShape(ring, plan.aspect), H * 0.55);
          const wallBody = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ color: 0xf6f2e9, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
          wallBody.position.y = 0.5;
          const walls = new THREE.LineSegments(new THREE.EdgesGeometry(wallGeo, 40), new THREE.LineBasicMaterial({ color: 0x4d5d56 }));
          walls.position.y = 0.5;
          objSel.roomGroup.add(wallBody, walls);
          const img = planImg.get(plan.id);
          if (img) {
            const us = ring.map((p) => p[0]);
            const vs = ring.map((p) => p[1]);
            const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
            const cw = Math.max(8, Math.round((u1 - u0) * PLAN_PX));
            const ch = Math.max(8, Math.round(((v1 - v0) * PLAN_PX) / plan.aspect));
            const c = document.createElement("canvas");
            c.width = cw;
            c.height = ch;
            const ctx = c.getContext("2d")!;
            ctx.beginPath();
            ring.forEach(([u, v], i) => {
              const x = (u - u0) * PLAN_PX;
              const y = ((v - v0) * PLAN_PX) / plan.aspect;
              if (i) ctx.lineTo(x, y);
              else ctx.moveTo(x, y);
            });
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(img, -u0 * PLAN_PX, (-v0 * PLAN_PX) / plan.aspect, PLAN_PX, PLAN_PX / plan.aspect);
            const tex = new THREE.CanvasTexture(c);
            tex.anisotropy = 8;
            tex.colorSpace = THREE.SRGBColorSpace;
            const geo = new THREE.PlaneGeometry((u1 - u0) * W, ((v1 - v0) * W) / plan.aspect);
            geo.rotateX(-Math.PI / 2);
            const drawing = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
            drawing.position.set(((u0 + u1) / 2 - 0.5) * W, 0.5 + 0.42, (((v0 + v1) / 2 - 0.5) * W) / plan.aspect);
            drawing.renderOrder = 2;
            objSel.roomGroup.add(drawing);
          }
          for (const room of st.rooms) {
            if (room.points.length < 3) continue;
            const m = new THREE.Mesh(extrude(makeShape(room.points as Pt[], plan.aspect), H * 0.14), new THREE.MeshStandardMaterial({ color: ROOM_COLOR[room.type] ?? ROOM_COLOR.other, roughness: 0.85 }));
            m.position.y = 0.9;
            m.userData.roomId = room.id;
            m.userData.roomType = room.type;
            m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 40), new THREE.LineBasicMaterial({ color: 0xffffff })));
            objSel.roomGroup.add(m);
          }
        }
      }
      if (objSel) {
        for (const c of objSel.roomGroup.children) {
          const id = c.userData.roomId as string | undefined;
          if (!id) continue;
          c.position.y += (0.9 + (id === st.roomId ? H * 0.22 : 0) - c.position.y) * 0.2;
          tmp.set(id === st.roomId ? "#4f9b7d" : ROOM_COLOR[c.userData.roomType as string] ?? ROOM_COLOR.other);
          ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).color.lerp(tmp, 0.25);
        }
      }

      // Which way the picked flat looks.
      const entry = objSel?.flats.find((f) => f.entry.key === st.selectedKey)?.entry;
      const bearing = entry?.unit?.facing ? FACING_BEARING[entry.unit.facing] : undefined;
      if (objSel && entry && bearing !== undefined && !flatMode) {
        const c = worldOfFlat(objSel, entry, H * 0.5);
        arrow.visible = true;
        arrow.position.copy(c);
        arrow.rotation.y = Math.PI / 2 - (bearing * Math.PI) / 180; // +x is east; north is −z
      } else arrow.visible = false;

      if (tween) {
        const t = Math.min(1, (performance.now() - tween.t0) / 900);
        const e = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
        controls.target.lerpVectors(tween.fromLook, tween.toLook, e);
        if (t >= 1) tween = null;
      }
      controls.update();
      renderer.render(scene, camera);

      // Labels follow their spot in 3D.
      const wanted: { id: string; pos: THREE.Vector3 }[] = [];
      if (!flatMode) {
        const top = floorObjs[floorObjs.length - 1];
        for (const room of coreRooms) {
          const q = shapePt(ringCentroid(room.points as Pt[]), mainPlan.aspect);
          wanted.push({ id: `core:${room.id}`, pos: top.group.localToWorld(new THREE.Vector3(q.x, H * 1.02, -q.y)) });
        }
      }
      if (objSel && entry && bearing !== undefined && !flatMode) {
        const tip = new THREE.Vector3(18, 0, 0).applyEuler(arrow.rotation).add(arrow.position);
        wanted.push({ id: `view:${entry.key}`, pos: tip });
      }
      if (objSel && !flatMode) for (const f of objSel.flats) wanted.push({ id: f.entry.key, pos: worldOfFlat(objSel, f.entry, H * 0.55).add(new THREE.Vector3(0, f.entry.key === st.selectedKey ? H * 0.12 : 0, 0)) });
      if (objSel && flatMode && entry) {
        for (const room of st.rooms) {
          const p = shapePt(ringCentroid(room.points as Pt[]), entry.plan.aspect);
          wanted.push({ id: `room:${room.id}`, pos: objSel.group.localToWorld(new THREE.Vector3(p.x, H * 0.4 + (room.id === st.roomId ? H * 0.22 : 0), -p.y)) });
        }
      }
      const labelKey = wanted.map((w) => w.id).join("|");
      if (labelKey !== lastLabelKey) {
        lastLabelKey = labelKey;
        setLabelIds(wanted.map((w) => w.id));
      }
      const rect = renderer.domElement.getBoundingClientRect();
      for (const w of wanted) {
        const el = labelRefs.current.get(w.id);
        if (!el) continue;
        const v = w.pos.clone().project(camera);
        el.style.display = v.z > 1 ? "none" : "";
        el.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * rect.width}px, ${((1 - v.y) / 2) * rect.height}px)`;
      }
      if (needleRef.current) needleRef.current.style.transform = `rotate(${(controls.getAzimuthalAngle() * 180) / Math.PI}deg)`;
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose?.();
      });
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [data, floorsAsc, flatsByFloor, H, mainPlan, fp]);

  // Fly the camera when a flat is picked, entered or let go.
  useEffect(() => {
    if (mode === "flat" || selectedKey) api.current?.focusFlat();
    else api.current?.resetView();
  }, [mode, selectedKey, selectedFloor]);

  const selectFloor = useCallback((floor: number) => {
    setSelectedFloor(floor);
    setSelectedKey(null);
    setMode("building");
    setRoomId(null);
  }, []);

  const flatsHere = selectedFloor !== null ? flatsByFloor.get(selectedFloor) ?? [] : [];
  const picked = selectedFlat;
  const unit = picked?.unit;
  const grp = unit ? statusGroup(unit.status) : "other";

  const legend = useMemo(() => {
    if (colorBy === "status") return (Object.keys(STATUS_COLOR) as StatusGroup[]).map((g) => ({ color: STATUS_COLOR[g], text: STATUS_TEXT[g] }));
    const owners = new Map<string, string>();
    for (const u of data.units) if (u.ownerKey && u.ownerName) owners.set(u.ownerKey, u.ownerName);
    return [...owners.entries()].slice(0, 8).map(([key, name]) => ({ color: OWNER_PALETTE[hashIndex(key, OWNER_PALETTE.length)], text: name }));
  }, [colorBy, data.units]);

  if (webglFailed) return <p role="alert" className="bg-error-soft text-error rounded-xl p-4 text-sm">This browser can&rsquo;t show 3D. Try Chrome or Edge on a computer.</p>;
  if (data.plans.length === 0) return <p className="text-fg-muted border-border rounded-xl border border-dashed p-6 text-sm">Upload a floor plan first (Floor plans tab) — the 3D building is built from it.</p>;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Total units", kpi.total], ["Sold / occupied", kpi.sold], ["Available", kpi.available], ["Reserved", kpi.held]].map(([label, value]) => (
          <div key={label as string} className="rounded-2xl border border-[#e4dfd2] bg-white/80 px-4 py-3 shadow-sm">
            <p className="text-xs text-[#6b675e]">{label}</p>
            <p className="font-serif-display text-2xl text-[#2a2a26] tabular-nums">{value}</p>
          </div>
        ))}
      </div>
    <div className="relative h-[calc(100vh-21rem)] min-h-[32rem] overflow-hidden rounded-3xl border border-[#e4dfd2] bg-[radial-gradient(ellipse_at_50%_30%,#faf7f0,#efe9dc)]">
      <div ref={mountRef} className="absolute inset-0" />

      {labelIds.map((id) => {
        if (id.startsWith("core:") || id.startsWith("view:")) {
          const isCore = id.startsWith("core:");
          const core = isCore ? coreRooms.find((r) => `core:${r.id}` === id) : undefined;
          return (
            <div key={id} ref={(el) => { if (el) labelRefs.current.set(id, el); else labelRefs.current.delete(id); }} className="pointer-events-none absolute top-0 left-0 will-change-transform">
              {isCore ? (
                <div className="rounded-lg bg-[#6f6d66]/90 px-2 py-1 text-[10px] font-bold tracking-wider text-white uppercase">{core?.type === "lift" ? "Lift" : "Stair"}</div>
              ) : (
                <div className="flex items-center gap-1.5 rounded-full border border-[#d8d2c3] bg-white px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap text-[#2a2a26] shadow-md"><Eye className="size-3.5 text-[#1f4a3b]" aria-hidden />Faces {facingLabel(selectedFlat?.unit?.facing)}</div>
              )}
            </div>
          );
        }
        const isRoom = id.startsWith("room:");
        const flat = isRoom ? undefined : flatsHere.find((f) => f.key === id);
        const room = isRoom ? rooms.find((r) => `room:${r.id}` === id) : undefined;
        const on = isRoom ? room?.id === roomId : id === selectedKey;
        return (
          <div key={id} ref={(el) => { if (el) labelRefs.current.set(id, el); else labelRefs.current.delete(id); }} className="pointer-events-none absolute top-0 left-0 will-change-transform">
            <div className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shadow-sm", on ? "bg-[#1f4a3b] text-white" : "bg-white/90 text-[#2a2a26]")}>
              {isRoom ? room?.label : flat?.label}
              {!isRoom && flat?.unit?.ownerName && <span className={cn("ml-1.5 font-normal", on ? "text-white/80" : "text-[#6b675e]")}>{flat.unit.ownerName}</span>}
            </div>
          </div>
        );
      })}

      <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-[#e1dccf] bg-white/90 p-1 text-xs font-semibold shadow-sm">
          {(["status", "owner"] as const).map((c) => (
            <button key={c} type="button" onClick={() => setColorBy(c)} className={cn("rounded-full px-3 py-1.5", colorBy === c ? "bg-[#1f4a3b] text-white" : "text-[#6b675e]")}>
              Colour by {c}
            </button>
          ))}
        </div>
        <div className="flex rounded-full border border-[#e1dccf] bg-white/90 p-1 text-xs font-semibold shadow-sm" role="group" aria-label="How the floors look">
          {([["plan", "Plan drawing"], ["walls", "Walls"]] as const).map(([id, text]) => (
            <button key={id} type="button" aria-pressed={look === id} onClick={() => setLook(id)} className={cn("rounded-full px-3 py-1.5", look === id ? "bg-[#1f4a3b] text-white" : "text-[#6b675e]")}>{text}</button>
          ))}
        </div>
        <button type="button" onClick={() => { setSelectedKey(null); setMode("building"); api.current?.resetView(); }} className="flex items-center gap-1.5 rounded-full border border-[#e1dccf] bg-white/90 px-3 py-2 text-xs font-semibold text-[#2a2a26] shadow-sm">
          <RotateCcw className="size-3.5" aria-hidden /> Reset view
        </button>
      </div>

      <ul className="absolute top-16 left-4 flex max-w-[15rem] flex-col gap-1 rounded-2xl border border-[#e1dccf] bg-white/90 p-3 text-xs shadow-sm">
        {legend.map((l) => (
          <li key={l.text} className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-sm" style={{ background: l.color }} /><span className="truncate">{l.text}</span></li>
        ))}
        <li className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-sm" style={{ background: GREEN }} /><span>Picked flat</span></li>
      </ul>

      <ol aria-label="Floors" className="absolute top-4 right-4 flex max-h-[calc(100%-9rem)] flex-col gap-1 overflow-y-auto rounded-full border border-[#e1dccf] bg-white/90 p-1.5 shadow-sm">
        {[...floorsAsc].reverse().map((f) => (
          <li key={f}>
            <button type="button" onClick={() => selectFloor(f)} aria-pressed={selectedFloor === f} aria-label={`Floor ${f === 0 ? "ground" : f}`} className={cn("grid size-9 place-items-center rounded-full text-sm font-semibold", selectedFloor === f ? "bg-[#1f4a3b] text-white" : "text-[#4a4740] hover:bg-[#f1ece0]")}>
              {f === 0 ? "G" : f}
            </button>
          </li>
        ))}
      </ol>

      <div className="absolute bottom-40 left-4 grid size-14 place-items-center rounded-full border border-[#e1dccf] bg-white/90 shadow-sm" title="North">
        <div ref={needleRef} className="relative size-10">
          <span className="absolute top-0 left-1/2 -translate-x-1/2 text-[10px] font-bold text-[#1f4a3b]">N</span>
          <span className="absolute top-3.5 left-1/2 h-5 w-px -translate-x-1/2 bg-[#1f4a3b]" />
        </div>
      </div>

      <div className="absolute inset-x-4 bottom-4 flex flex-col gap-3 rounded-3xl border border-[#e4dfd2] bg-white/95 p-4 shadow-lg backdrop-blur">
        {mode === "flat" && picked ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-serif-display text-xl text-[#2a2a26]">Flat {picked.label}{roomId ? ` · ${rooms.find((r) => r.id === roomId)?.label ?? ""}` : ""}</p>
                <p className="text-xs text-[#6b675e]">{rooms.length ? "Pick a room to lift it out of the flat." : "No rooms are marked inside this flat yet — mark them in the Floor plans tab."}</p>
              </div>
              <button type="button" onClick={() => { setMode("building"); setRoomId(null); }} className="flex items-center gap-1.5 rounded-full border border-[#d8d2c3] px-4 py-2 text-sm font-semibold text-[#2a2a26]"><ArrowLeft className="size-4" aria-hidden />Back to building</button>
            </div>
            {rooms.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {rooms.map((r) => (
                  <button key={r.id} type="button" onClick={() => setRoomId(roomId === r.id ? null : r.id)} className={cn("rounded-2xl border px-4 py-2 text-sm font-medium", roomId === r.id ? "border-[#1f4a3b] bg-[#1f4a3b] text-white" : "border-[#e1dccf] bg-white text-[#2a2a26]")}>
                    {r.label} <span className={cn("text-xs", roomId === r.id ? "text-white/70" : "text-[#8a867b]")}>{ROOM_TYPE_LABEL[r.type]?.one}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : picked ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-serif-display text-xl text-[#2a2a26]">Floor {picked.floor === 0 ? "G" : picked.floor} · Flat {picked.label}{unit ? ` · ${unit.sizeSqft.toLocaleString("en-BD")} sq ft` : ""}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#4a4740]">
                {unit && <span className="flex items-center gap-1 rounded-full bg-[#f3efe4] px-2.5 py-1"><BedDouble className="size-3.5" aria-hidden />{unit.bedrooms} bed</span>}
                {unit && <span className="flex items-center gap-1 rounded-full bg-[#f3efe4] px-2.5 py-1"><Bath className="size-3.5" aria-hidden />{unit.bathrooms} bath</span>}
                {unit?.facing && <span className="flex items-center gap-1 rounded-full bg-[#f3efe4] px-2.5 py-1"><Eye className="size-3.5" aria-hidden />Faces {facingLabel(unit.facing)}</span>}
                <span className="rounded-full px-2.5 py-1 font-semibold text-white" style={{ background: grp === "other" ? "#8a867b" : STATUS_COLOR[grp] }}>{unit ? STATUS_TEXT[grp] : "No flat saved for this spot"}</span>
              </div>
              <p className="mt-1.5 text-sm text-[#2a2a26]">{unit?.ownerName ? <>Owner: <b>{unit.ownerName}</b> <span className="text-[#8a867b]">({unit.ownerKind})</span></> : <span className="text-[#8a867b]">No owner yet</span>}</p>
            </div>
            <div className="flex gap-2">
              {unit && unitHref && <Link href={unitHref(unit.id)} className="rounded-full border border-[#d8d2c3] px-4 py-2.5 text-sm font-semibold text-[#2a2a26]">Manage flat</Link>}
              <button type="button" onClick={() => { setMode("flat"); setRoomId(null); }} className="flex items-center gap-2 rounded-full bg-[#1f4a3b] px-5 py-2.5 text-sm font-semibold text-white"><DoorOpen className="size-4" aria-hidden />Enter flat</button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#4a4740]">
            <b>Floor {selectedFloor === 0 ? "G" : selectedFloor}</b> · {flatsHere.length} flat{flatsHere.length === 1 ? "" : "s"}. Drag to turn the building, scroll to zoom, pick a floor on the right, then click a flat.
          </p>
        )}
      </div>
    </div>
    </div>
  );
}

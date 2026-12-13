// The one MapLibre custom layer of the 3D Metro View (ARCHITECTURE §5a): instanced Station Models in the map's own GL context.
// Scene units are metres from ORIGIN: x east, y north, z up.
import { AmbientLight, Camera, DirectionalLight, InstancedMesh, Matrix4, MeshLambertMaterial, Raycaster, Scene, Vector3, WebGLRenderer } from "three";
import type { CustomLayerInterface, Map as MapLibreMap } from "maplibre-gl";
import { VIEW_3D_MIN_ZOOM } from "../../lib/routing/config";
import { mercator, mercatorPerMetre } from "../../lib/three-d/mercator";
import { interchangeModel, stationModel, type Scheme } from "./station-models";

export const THREE_D_LAYER = "three-d";
export type ModelStation = { id: string; lon: number; lat: number; interchange: boolean };

const ORIGIN = mercator(88.36, 22.57); // central Kolkata: keeps the numbers small for the GPU
const UNIT = mercatorPerMetre(22.57); // under 0.2 % off anywhere in the service area
// Mercator y grows south while the meshes are built with north = +y, hence the negative y scale.
const SCENE_TO_MERCATOR = new Matrix4().makeTranslation(ORIGIN.x, ORIGIN.y, 0).scale(new Vector3(UNIT, -UNIT, UNIT));

/** Detail level, chosen by zoom: MapLibre hands us only a projection, so THREE.LOD's camera distance means nothing. */
export const levelForZoom = (zoom: number) => (zoom < VIEW_3D_MIN_ZOOM ? null : zoom >= 17 ? 0 : zoom >= 16 ? 1 : 2);

export function createThreeDLayer(map: MapLibreMap, scheme: Scheme, stations: ModelStation[]) {
  const scene = new Scene();
  const sun = new DirectionalLight("#ffffff", 1.6);
  sun.position.set(0.4, -0.7, 1);
  scene.add(new AmbientLight("#ffffff", 1.6), sun);
  const camera = new Camera();
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const geometries = [stationModel(scheme), interchangeModel(scheme)];
  // One InstancedMesh per model type and detail level.
  const meshes = geometries.flatMap((levels, type) => {
    const here = stations.filter((s) => s.interchange === (type === 1));
    if (!here.length) return [];
    return levels.map((geometry, level) => {
      const mesh = new InstancedMesh(geometry, material, here.length);
      here.forEach((s, i) => {
        const p = mercator(s.lon, s.lat);
        mesh.setMatrixAt(i, new Matrix4().makeTranslation((p.x - ORIGIN.x) / UNIT, (ORIGIN.y - p.y) / UNIT, 0));
      });
      mesh.computeBoundingSphere(); // picking misses without it
      mesh.frustumCulled = false; // three cannot derive a frustum from MapLibre's matrix reliably
      scene.add(mesh);
      return { mesh, level, ids: here.map((s) => s.id) };
    });
  });
  const show = () => {
    const level = levelForZoom(map.getZoom());
    for (const m of meshes) m.mesh.visible = m.level === level;
    return level !== null;
  };
  let renderer: WebGLRenderer | null = null;

  const layer: CustomLayerInterface = {
    id: THREE_D_LAYER,
    type: "custom",
    renderingMode: "3d",
    onAdd(_map, gl) {
      renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false; // the map is already in the buffer
    },
    render(_gl, args) {
      camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]).multiply(SCENE_TO_MERCATOR);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      if (!show() || !renderer) return;
      renderer.resetState();
      renderer.render(scene, camera);
    },
    onRemove() {
      for (const m of meshes) m.mesh.dispose();
      geometries.flat().forEach((g) => g.dispose());
      material.dispose();
      renderer?.dispose();
      renderer = null;
    },
  };

  /** The Station whose model is under a screen point (CSS pixels), or null. */
  function pick({ x, y }: { x: number; y: number }): string | null {
    if (!show()) return null;
    const { clientWidth, clientHeight } = map.getCanvas();
    const at = (depth: number) => new Vector3((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2, depth).applyMatrix4(camera.projectionMatrixInverse);
    const near = at(-1);
    const raycaster = new Raycaster(near, at(1).sub(near).normalize());
    const hit = raycaster.intersectObjects(meshes.filter((m) => m.mesh.visible).map((m) => m.mesh), false)[0];
    if (!hit) return null;
    return meshes.find((m) => m.mesh === hit.object)!.ids[hit.instanceId!];
  }

  return { layer, pick };
}

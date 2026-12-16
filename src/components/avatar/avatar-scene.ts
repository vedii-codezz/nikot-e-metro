// The Avatar Builder's preview scene, plain three.js (Q44). Nothing moves by itself, so it renders only when asked.
import { AmbientLight, DirectionalLight, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { AvatarConfig } from "@/lib/avatar/config";
import { avatarMesh } from "./avatar-meshes";

const SIZE_PX = 256;

export function createAvatarScene(host: HTMLElement) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true }); // throws without WebGL
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(SIZE_PX, SIZE_PX);
  renderer.domElement.setAttribute("aria-hidden", "true"); // the text under it says what is shown
  host.appendChild(renderer.domElement);

  // in front of the avatar (it faces +y), z up like the map
  const camera = new PerspectiveCamera(32, 1, 0.1, 20);
  camera.up.set(0, 0, 1);
  camera.position.set(0, 4.6, 1.6);
  camera.lookAt(0, 0, 1.15);
  const sun = new DirectionalLight("#ffffff", 1.6);
  sun.position.set(1, 2, 3);
  const material = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new Mesh(undefined, material);
  const scene = new Scene().add(new AmbientLight("#ffffff", 1.6), sun, mesh);
  let shown = "";

  return {
    draw(config: AvatarConfig, angle: number) {
      const key = JSON.stringify(config);
      if (key !== shown) {
        mesh.geometry.dispose();
        mesh.geometry = avatarMesh(config);
        shown = key;
      }
      mesh.rotation.z = angle;
      renderer.render(scene, camera);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // browsers cap live WebGL contexts
      renderer.domElement.remove();
    },
  };
}

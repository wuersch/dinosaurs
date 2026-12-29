import { packed } from './loading';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** A model from public/assets. */
export async function loadModel(name: string): Promise<GLTF> {
  return new GLTFLoader().parseAsync(await packed(`${name}.glb`), '/assets/');
}

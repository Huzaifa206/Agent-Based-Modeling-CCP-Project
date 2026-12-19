import * as THREE from 'three';

export interface SpriteEntry {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
  size: number;
}

export interface SpriteManifest {
  version: string;
  atlasWidth: number;
  atlasHeight: number;
  sprites: SpriteEntry[];
}

export interface LoadedSpriteAtlas {
  texture: THREE.Texture;
  manifest: SpriteManifest;
  byId: Map<string, SpriteEntry>;
  getUVRect: (id: string) => { u0: number; v0: number; u1: number; v1: number } | null;
}

let cachedAtlasPromise: Promise<LoadedSpriteAtlas> | null = null;

/**
 * Loads public/atlas.json and public/atlas.png into a crisp nearest/linear Three.js texture.
 * Caches the resulting promise across remounts.
 */
export function loadSpriteAtlas(): Promise<LoadedSpriteAtlas> {
  if (cachedAtlasPromise) return cachedAtlasPromise;

  cachedAtlasPromise = (async () => {
    const res = await fetch('/atlas.json');
    if (!res.ok) {
      throw new Error(`Failed to fetch /atlas.json: ${res.status}`);
    }
    const manifest = (await res.json()) as SpriteManifest;
    const byId = new Map<string, SpriteEntry>();
    for (const sp of manifest.sprites) {
      byId.set(sp.id, sp);
    }

    const texture = await new Promise<THREE.Texture>((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        '/atlas.png',
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.magFilter = THREE.LinearFilter;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.flipY = false; // PNG top-left matches manifest (x, y) coordinates directly when mapped carefully
          tex.needsUpdate = true;
          resolve(tex);
        },
        undefined,
        (err) => reject(err),
      );
    });

    const getUVRect = (id: string) => {
      const sp = byId.get(id);
      if (!sp) return null;
      const W = manifest.atlasWidth;
      const H = manifest.atlasHeight;
      return {
        u0: sp.x / W,
        v0: sp.y / H,
        u1: (sp.x + sp.w) / W,
        v1: (sp.y + sp.h) / H,
      };
    };

    return { texture, manifest, byId, getUVRect };
  })();

  return cachedAtlasPromise;
}

(() => {
  "use strict";

  const CHUNK_SIZE = 16;
  const CHUNK_HEIGHT = 16;
  const GROUND_TOP_Y = 4.0; // Blocks sit at y=0 (bedrock), y=1..2 (dirt), y=3 (grass [3..4])

  const TILES = window.BW_TEXTURES.TILES;

  const BLOCKS = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    BEDROCK: 3,
  };

  const BLOCK_FACES = {
    [BLOCKS.GRASS]: { top: TILES.GRASS_TOP, side: TILES.GRASS_SIDE, bottom: TILES.DIRT },
    [BLOCKS.DIRT]: { top: TILES.DIRT, side: TILES.DIRT, bottom: TILES.DIRT },
    [BLOCKS.BEDROCK]: { top: TILES.BEDROCK, side: TILES.BEDROCK, bottom: TILES.BEDROCK },
  };

  // Face definitions in CCW order when viewed from outside (+Y, -Y, +Z, -Z, +X, -X)
  const FACES = [
    {
      dir: [0, 1, 0],
      key: "top",
      shade: 1.0,
      corners: [
        [0, 1, 1],
        [1, 1, 1],
        [1, 1, 0],
        [0, 1, 0],
      ],
      uvIdx: [0, 1, 2, 3], // top/bottom planar
    },
    {
      dir: [0, -1, 0],
      key: "bottom",
      shade: 0.56,
      corners: [
        [0, 0, 0],
        [1, 0, 0],
        [1, 0, 1],
        [0, 0, 1],
      ],
      uvIdx: [0, 1, 2, 3],
    },
    {
      dir: [0, 0, 1],
      key: "side",
      shade: 0.86,
      corners: [
        [0, 1, 1],
        [0, 0, 1],
        [1, 0, 1],
        [1, 1, 1],
      ],
      uvIdx: [0, 3, 2, 1], // (u0,v0), (u0,v1), (u1,v1), (u1,v0) -> grass rim stays on top!
    },
    {
      dir: [0, 0, -1],
      key: "side",
      shade: 0.86,
      corners: [
        [1, 1, 0],
        [1, 0, 0],
        [0, 0, 0],
        [0, 1, 0],
      ],
      uvIdx: [0, 3, 2, 1],
    },
    {
      dir: [1, 0, 0],
      key: "side",
      shade: 0.75,
      corners: [
        [1, 1, 1],
        [1, 0, 1],
        [1, 0, 0],
        [1, 1, 0],
      ],
      uvIdx: [0, 3, 2, 1],
    },
    {
      dir: [-1, 0, 0],
      key: "side",
      shade: 0.75,
      corners: [
        [0, 1, 0],
        [0, 0, 0],
        [0, 0, 1],
        [0, 1, 1],
      ],
      uvIdx: [0, 3, 2, 1],
    },
  ];

  function chunkKey(cx, cz) {
    return `${cx},${cz}`;
  }

  function floorDiv(a, b) {
    return Math.floor(a / b);
  }

  function mod(a, b) {
    return ((a % b) + b) % b;
  }

  function blockHash(x, z) {
    let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  class Chunk {
    constructor(cx, cz) {
      this.cx = cx;
      this.cz = cz;
      this.key = chunkKey(cx, cz);
      this.blocks = new Uint8Array(CHUNK_SIZE * CHUNK_HEIGHT * CHUNK_SIZE);
      this.dirty = true;
      this.vbo = null;
      this.ibo = null;
      this.indexCount = 0;
    }

    idx(lx, y, lz) {
      return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
    }

    get(lx, y, lz) {
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT) {
        return BLOCKS.AIR;
      }
      return this.blocks[this.idx(lx, y, lz)];
    }

    set(lx, y, lz, id) {
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE || y < 0 || y >= CHUNK_HEIGHT) return;
      this.blocks[this.idx(lx, y, lz)] = id;
      this.dirty = true;
    }
  }

  class World {
    constructor() {
      this.chunks = new Map();
      this.lastCenterCx = null;
      this.lastCenterCz = null;
    }

    // Superflat grass generator: strictly flat grass/dirt/bedrock layers, NO trees/plants/extras
    generateChunk(cx, cz) {
      const ch = new Chunk(cx, cz);
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let x = 0; x < CHUNK_SIZE; x++) {
          ch.set(x, 0, z, BLOCKS.BEDROCK);
          ch.set(x, 1, z, BLOCKS.DIRT);
          ch.set(x, 2, z, BLOCKS.DIRT);
          ch.set(x, 3, z, BLOCKS.GRASS);
        }
      }
      ch.dirty = true;
      return ch;
    }

    getChunk(cx, cz) {
      return this.chunks.get(chunkKey(cx, cz)) || null;
    }

    getBlock(wx, wy, wz) {
      const ix = Math.floor(wx);
      const iy = Math.floor(wy);
      const iz = Math.floor(wz);
      if (iy < 0 || iy >= CHUNK_HEIGHT) return BLOCKS.AIR;
      const cx = floorDiv(ix, CHUNK_SIZE);
      const cz = floorDiv(iz, CHUNK_SIZE);
      const ch = this.getChunk(cx, cz);
      if (!ch) return BLOCKS.AIR;
      return ch.get(mod(ix, CHUNK_SIZE), iy, mod(iz, CHUNK_SIZE));
    }

    isOpaqueForMesh(wx, wy, wz) {
      if (wy < 0) return true;
      if (wy >= CHUNK_HEIGHT) return false;
      const cx = floorDiv(wx, CHUNK_SIZE);
      const cz = floorDiv(wz, CHUNK_SIZE);
      const ch = this.getChunk(cx, cz);
      // Treat unloaded border chunks below flat terrain height as solid so horizon edge never shows fake vertical walls
      if (!ch) return wy <= 3;
      return ch.get(mod(wx, CHUNK_SIZE), wy, mod(wz, CHUNK_SIZE)) !== BLOCKS.AIR;
    }

    setBlock(wx, wy, wz, id) {
      const ix = Math.floor(wx);
      const iy = Math.floor(wy);
      const iz = Math.floor(wz);
      if (iy < 0 || iy >= CHUNK_HEIGHT) return false;
      const cx = floorDiv(ix, CHUNK_SIZE);
      const cz = floorDiv(iz, CHUNK_SIZE);
      const ch = this.getChunk(cx, cz);
      if (!ch) return false;
      const lx = mod(ix, CHUNK_SIZE);
      const lz = mod(iz, CHUNK_SIZE);
      ch.set(lx, iy, lz, id);
      if (lx === 0) { const n = this.getChunk(cx - 1, cz); if (n) n.dirty = true; }
      if (lx === CHUNK_SIZE - 1) { const n = this.getChunk(cx + 1, cz); if (n) n.dirty = true; }
      if (lz === 0) { const n = this.getChunk(cx, cz - 1); if (n) n.dirty = true; }
      if (lz === CHUNK_SIZE - 1) { const n = this.getChunk(cx, cz + 1); if (n) n.dirty = true; }
      return true;
    }

    updateAround(playerX, playerZ, radiusChunks = 6, gl = null) {
      const ccx = floorDiv(Math.floor(playerX), CHUNK_SIZE);
      const ccz = floorDiv(Math.floor(playerZ), CHUNK_SIZE);
      if (this.lastCenterCx === ccx && this.lastCenterCz === ccz && this.chunks.size > 0) {
        return;
      }
      this.lastCenterCx = ccx;
      this.lastCenterCz = ccz;

      for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
        for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
          const cx = ccx + dx;
          const cz = ccz + dz;
          const k = chunkKey(cx, cz);
          if (!this.chunks.has(k)) {
            this.chunks.set(k, this.generateChunk(cx, cz));
          }
        }
      }

      const unloadDist = radiusChunks + 2;
      for (const [k, ch] of this.chunks.entries()) {
        if (Math.abs(ch.cx - ccx) > unloadDist || Math.abs(ch.cz - ccz) > unloadDist) {
          if (gl) {
            if (ch.vbo) gl.deleteBuffer(ch.vbo);
            if (ch.ibo) gl.deleteBuffer(ch.ibo);
          }
          this.chunks.delete(k);
        }
      }
    }

    buildChunkMesh(chunk) {
      const verts = [];
      const indices = [];
      let vCount = 0;
      const baseX = chunk.cx * CHUNK_SIZE;
      const baseZ = chunk.cz * CHUNK_SIZE;

      for (let y = 0; y < CHUNK_HEIGHT; y++) {
        for (let lz = 0; lz < CHUNK_SIZE; lz++) {
          const wz = baseZ + lz;
          for (let lx = 0; lx < CHUNK_SIZE; lx++) {
            const b = chunk.get(lx, y, lz);
            if (b === BLOCKS.AIR) continue;
            const wx = baseX + lx;
            const faceTiles = BLOCK_FACES[b];

            // Subtle deterministic block-to-block tonal variation for crisp grid readability
            const h = blockHash(wx, wz);
            const tint = 0.965 + h * 0.07;

            for (let f = 0; f < 6; f++) {
              const face = FACES[f];
              const nx = wx + face.dir[0];
              const ny = y + face.dir[1];
              const nz = wz + face.dir[2];
              if (this.isOpaqueForMesh(nx, ny, nz)) continue;

              const tileIdx = faceTiles[face.key];
              const uv = window.BW_TEXTURES.getTileUV(tileIdx);
              const uvCorners = [
                [uv.u0, uv.v0],
                [uv.u1, uv.v0],
                [uv.u1, uv.v1],
                [uv.u0, uv.v1],
              ];

              const cr = tint;
              const cg = tint * (0.99 + h * 0.02);
              const cb = tint;

              for (let c = 0; c < 4; c++) {
                const pt = face.corners[c];
                const uc = uvCorners[face.uvIdx[c]];
                verts.push(
                  wx + pt[0],
                  y + pt[1],
                  wz + pt[2],
                  uc[0],
                  uc[1],
                  cr,
                  cg,
                  cb,
                  face.shade
                );
              }

              indices.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
              vCount += 4;
            }
          }
        }
      }

      return {
        vertices: new Float32Array(verts),
        indices: new Uint16Array(indices),
      };
    }

    raycast(ox, oy, oz, dx, dy, dz, maxDist = 9.0) {
      let x = Math.floor(ox);
      let y = Math.floor(oy);
      let z = Math.floor(oz);

      const stepX = dx > 0 ? 1 : -1;
      const stepY = dy > 0 ? 1 : -1;
      const stepZ = dz > 0 ? 1 : -1;

      const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e9;
      const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e9;
      const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e9;

      let tMaxX = dx !== 0 ? ((stepX > 0 ? x + 1 - ox : ox - x) * tDeltaX) : 1e9;
      let tMaxY = dy !== 0 ? ((stepY > 0 ? y + 1 - oy : oy - y) * tDeltaY) : 1e9;
      let tMaxZ = dz !== 0 ? ((stepZ > 0 ? z + 1 - oz : oz - z) * tDeltaZ) : 1e9;

      let nx = 0, ny = 0, nz = 0;
      let t = 0;

      for (let i = 0; i < 64; i++) {
        const blk = this.getBlock(x, y, z);
        if (blk !== BLOCKS.AIR && i > 0) {
          return { x, y, z, nx, ny, nz, blockId: blk, dist: t };
        }
        if (tMaxX < tMaxY) {
          if (tMaxX < tMaxZ) {
            t = tMaxX;
            if (t > maxDist) break;
            x += stepX;
            tMaxX += tDeltaX;
            nx = -stepX; ny = 0; nz = 0;
          } else {
            t = tMaxZ;
            if (t > maxDist) break;
            z += stepZ;
            tMaxZ += tDeltaZ;
            nx = 0; ny = 0; nz = -stepZ;
          }
        } else {
          if (tMaxY < tMaxZ) {
            t = tMaxY;
            if (t > maxDist) break;
            y += stepY;
            tMaxY += tDeltaY;
            nx = 0; ny = -stepY; nz = 0;
          } else {
            t = tMaxZ;
            if (t > maxDist) break;
            z += stepZ;
            tMaxZ += tDeltaZ;
            nx = 0; ny = 0; nz = -stepZ;
          }
        }
      }
      return null;
    }
  }

  window.BW_WORLD = {
    CHUNK_SIZE,
    CHUNK_HEIGHT,
    GROUND_TOP_Y,
    BLOCKS,
    World,
  };
})();

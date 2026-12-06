(() => {
  "use strict";

  const ATLAS_TILES = 16;
  const TILE_PX = 16;
  const ATLAS_PX = ATLAS_TILES * TILE_PX;

  const TILES = {
    GRASS_TOP: 0,
    GRASS_SIDE: 1,
    DIRT: 2,
    BEDROCK: 3,
  };

  function hash2D(x, y, seed = 1337) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function hexRgb(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  function setPx(buf, x, y, rgb) {
    const idx = (y * TILE_PX + x) * 4;
    buf[idx] = rgb[0];
    buf[idx + 1] = rgb[1];
    buf[idx + 2] = rgb[2];
    buf[idx + 3] = 255;
  }

  function buildTileData(tileId) {
    const out = new Uint8ClampedArray(TILE_PX * TILE_PX * 4);
    const grassPalette = [
      hexRgb("#59a632"),
      hexRgb("#65b83b"),
      hexRgb("#4d942b"),
      hexRgb("#73c645"),
      hexRgb("#478826"),
      hexRgb("#5eb036"),
    ];
    const dirtPalette = [
      hexRgb("#866043"),
      hexRgb("#755238"),
      hexRgb("#966d4e"),
      hexRgb("#694830"),
      hexRgb("#5c3f29"),
    ];
    const bedrockPalette = [
      hexRgb("#474747"),
      hexRgb("#616161"),
      hexRgb("#2c2c2c"),
      hexRgb("#777777"),
      hexRgb("#1f1f1f"),
    ];

    if (tileId === TILES.GRASS_TOP) {
      for (let y = 0; y < TILE_PX; y++) {
        for (let x = 0; x < TILE_PX; x++) {
          const r = hash2D(x, y, 101);
          let c;
          if (r < 0.24) c = grassPalette[0];
          else if (r < 0.48) c = grassPalette[1];
          else if (r < 0.68) c = grassPalette[2];
          else if (r < 0.82) c = grassPalette[3];
          else if (r < 0.92) c = grassPalette[4];
          else c = grassPalette[5];

          // Subtle organic micro-edge contrast so 1x1 block borders read cleanly
          const isEdge = x === 0 || y === 0 || x === 15 || y === 15;
          if (isEdge && hash2D(x, y, 311) < 0.42) {
            c = [Math.max(0, c[0] - 12), Math.max(0, c[1] - 14), Math.max(0, c[2] - 8)];
          }
          setPx(out, x, y, c);
        }
      }
    } else if (tileId === TILES.DIRT) {
      for (let y = 0; y < TILE_PX; y++) {
        for (let x = 0; x < TILE_PX; x++) {
          const r = hash2D(x, y, 202);
          let c;
          if (r < 0.35) c = dirtPalette[0];
          else if (r < 0.62) c = dirtPalette[1];
          else if (r < 0.80) c = dirtPalette[2];
          else if (r < 0.93) c = dirtPalette[3];
          else c = dirtPalette[4];
          setPx(out, x, y, c);
        }
      }
    } else if (tileId === TILES.GRASS_SIDE) {
      const grassRim = [hexRgb("#59a632"), hexRgb("#65b83b"), hexRgb("#4d942b"), hexRgb("#478826")];
      for (let y = 0; y < TILE_PX; y++) {
        for (let x = 0; x < TILE_PX; x++) {
          // Jagged 2..4 pixel grass overhang
          const overhang = 2 + Math.floor(hash2D(x, 0, 409) * 3);
          if (y < overhang) {
            const rg = hash2D(x, y, 505);
            const gCol = rg < 0.32 ? grassRim[0] : rg < 0.65 ? grassRim[1] : rg < 0.88 ? grassRim[2] : grassRim[3];
            setPx(out, x, y, gCol);
          } else {
            const rd = hash2D(x, y, 202);
            const dCol =
              y === overhang && hash2D(x, y, 719) < 0.6
                ? dirtPalette[4]
                : rd < 0.35
                  ? dirtPalette[0]
                  : rd < 0.62
                    ? dirtPalette[1]
                    : rd < 0.80
                      ? dirtPalette[2]
                      : dirtPalette[3];
            setPx(out, x, y, dCol);
          }
        }
      }
    } else {
      for (let y = 0; y < TILE_PX; y++) {
        for (let x = 0; x < TILE_PX; x++) {
          const r = hash2D(x, y, 909);
          const c =
            r < 0.28
              ? bedrockPalette[0]
              : r < 0.55
                ? bedrockPalette[1]
                : r < 0.78
                  ? bedrockPalette[2]
                  : r < 0.90
                    ? bedrockPalette[3]
                    : bedrockPalette[4];
          setPx(out, x, y, c);
        }
      }
    }
    return out;
  }

  function downsampleTile(src, srcSize) {
    const dstSize = Math.max(1, srcSize >> 1);
    const dst = new Uint8ClampedArray(dstSize * dstSize * 4);
    for (let y = 0; y < dstSize; y++) {
      for (let x = 0; x < dstSize; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        const sx0 = x * 2;
        const sy0 = y * 2;
        for (let dy = 0; dy < 2; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const sx = Math.min(srcSize - 1, sx0 + dx);
            const sy = Math.min(srcSize - 1, sy0 + dy);
            const si = (sy * srcSize + sx) * 4;
            r += src[si];
            g += src[si + 1];
            b += src[si + 2];
            a += src[si + 3];
          }
        }
        const di = (y * dstSize + x) * 4;
        dst[di] = r >> 2;
        dst[di + 1] = g >> 2;
        dst[di + 2] = b >> 2;
        dst[di + 3] = a >> 2;
      }
    }
    return dst;
  }

  function createAtlasTexture(gl) {
    const tileMips = {};
    for (const id of Object.values(TILES)) {
      const levels = [buildTileData(id)]; // 16x16
      let cur = levels[0];
      let curSize = TILE_PX;
      for (let mip = 1; mip <= 4; mip++) {
        cur = downsampleTile(cur, curSize);
        curSize = Math.max(1, curSize >> 1);
        levels.push(cur);
      }
      tileMips[id] = levels;
    }

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);

    // Mip levels 0..4 correspond to tile resolutions 16, 8, 4, 2, 1 (atlas 256 -> 128 -> 64 -> 32 -> 16)
    for (let level = 0; level <= 4; level++) {
      const atlasSize = ATLAS_PX >> level;
      const tileSize = TILE_PX >> level;
      const atlas = new Uint8Array(atlasSize * atlasSize * 4);

      for (const id of Object.values(TILES)) {
        const tx = id % ATLAS_TILES;
        const ty = Math.floor(id / ATLAS_TILES);
        const tileBuf = tileMips[id][level];
        for (let py = 0; py < tileSize; py++) {
          for (let px = 0; px < tileSize; px++) {
            const si = (py * tileSize + px) * 4;
            const ax = tx * tileSize + px;
            const ay = ty * tileSize + py;
            const di = (ay * atlasSize + ax) * 4;
            atlas[di] = tileBuf[si];
            atlas[di + 1] = tileBuf[si + 1];
            atlas[di + 2] = tileBuf[si + 2];
            atlas[di + 3] = tileBuf[si + 3];
          }
        }
      }

      gl.texImage2D(gl.TEXTURE_2D, level, gl.RGBA, atlasSize, atlasSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    }

    // Complete remaining mip chain down to 1x1 (8x8, 4x4, 2x2, 1x1) cleanly with average grass color
    const avgGrass = new Uint8Array([92, 166, 52, 255]);
    for (let level = 5, sz = 8; sz >= 1; level++, sz >>= 1) {
      const pad = new Uint8Array(sz * sz * 4);
      for (let i = 0; i < sz * sz; i++) {
        pad[i * 4] = avgGrass[0];
        pad[i * 4 + 1] = avgGrass[1];
        pad[i * 4 + 2] = avgGrass[2];
        pad[i * 4 + 3] = 255;
      }
      gl.texImage2D(gl.TEXTURE_2D, level, gl.RGBA, sz, sz, 0, gl.RGBA, gl.UNSIGNED_BYTE, pad);
    }

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null);

    return tex;
  }

  function getTileUV(tileIndex) {
    const tx = tileIndex % ATLAS_TILES;
    const ty = Math.floor(tileIndex / ATLAS_TILES);
    const step = 1 / ATLAS_TILES;
    const eps = 0.0004;
    return {
      u0: tx * step + eps,
      v0: ty * step + eps,
      u1: (tx + 1) * step - eps,
      v1: (ty + 1) * step - eps,
    };
  }

  window.BW_TEXTURES = {
    ATLAS_TILES,
    TILE_PX,
    TILES,
    createAtlasTexture,
    getTileUV,
  };
})();

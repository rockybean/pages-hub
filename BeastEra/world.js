/* Beast Era deterministic terrain, generation versions 1, 2 and 3.
 * Tile coordinates, not pixels. Valid coordinates: -1e9 through +1e9.
 * Browser: window.BeastWorld. Node: require('./world.js').
 *
 * world.update(x, y, budgetMs=3) incrementally fills a circular 800-tile
 * radius. Call once per animation frame; it never owns a timer or worker.
 * world.tile(x,y) -> terrain number; world.sample(x,y) -> terrain/details.
 * Both read synchronously and deterministically, including unloaded tiles.
 * world.stats() -> streaming counts, progress and byte storage.
 * world.destroy() -> releases all resident chunks.
 *
 * new BeastWorld(seed, {version: 1}) preserves the original saved landscape.
 * New worlds default to version 3. Always persist world.version with saves.
 * Terrain: 0 water, 1 sand, 2 grass, 3 forest, 4 stone, 5 snow,
 *          6 swamp, 7 volcanic, 8 bamboo, 9 mangrove, 10 alpine.
 * Every land biome is full-sized, not a transition strip.
 * V2/V3 sample.transition is null in a biome interior, or {type,name,blend}:
 * blend (0..0.5) mixes the neighboring biome into this tile's base color.
 * Transition bands are approximately three tiles on each side of a border.
 * Decoration: 0 none, 1 tree, 2 shrub, 3 rock, 4 flower, 5 reeds.
 * Water, trees and rocks block movement. Origin is always a clear meadow.
 * Edge chunks allocate whole Uint8Arrays but only generate tiles inside the
 * circle. An out-of-radius query generates a value without allocating a chunk.
 */
(function (root) {
  'use strict';

  const TILE_SIZE = 16;
  const CHUNK_SIZE = 32;
  const CHUNK_AREA = CHUNK_SIZE * CHUNK_SIZE;
  const RADIUS = 800;
  const RADIUS_SQ = RADIUS * RADIUS;
  const LIMIT = 1000000000;
  const EMPTY = 255;
  const UINT_SCALE = 1 / 4294967296;
  const REGION_SIZE = 128;
  const TRANSITION_WIDTH = 3;
  const REGION_CACHE_LIMIT = 32;
  const NAMES = Object.freeze(['water', 'sand', 'grass', 'forest', 'stone', 'snow', 'swamp', 'volcanic', 'bamboo', 'mangrove', 'alpine']);
  const DECOR_NAMES = Object.freeze(['none', 'tree', 'shrub', 'rock', 'flower', 'reeds']);
  const now = typeof performance !== 'undefined' && performance.now
    ? () => performance.now()
    : () => Date.now();

  function coordinate(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < -LIMIT || value > LIMIT) {
      throw new RangeError('World tile coordinates must be finite numbers between -1e9 and +1e9.');
    }
    return Math.floor(value);
  }

  function avalanche(value) {
    value ^= value >>> 16;
    value = Math.imul(value, 0x7feb352d);
    value ^= value >>> 15;
    value = Math.imul(value, 0x846ca68b);
    return (value ^ (value >>> 16)) >>> 0;
  }

  function seedHash(seed) {
    let value = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      value = Math.imul(value ^ seed.charCodeAt(i), 16777619);
    }
    return avalanche(value);
  }

  function hash2(x, y, salt) {
    return avalanche(Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ salt);
  }

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  function noise(x, y, scale, salt) {
    const px = x / scale;
    const py = y / scale;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const tx = smooth(px - ix);
    const ty = smooth(py - iy);
    const a = hash2(ix, iy, salt) * UINT_SCALE;
    const b = hash2(ix + 1, iy, salt) * UINT_SCALE;
    const c = hash2(ix, iy + 1, salt) * UINT_SCALE;
    const d = hash2(ix + 1, iy + 1, salt) * UINT_SCALE;
    return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
  }

  function noiseGradient(x, y, scale, salt, out, offset) {
    const px = x / scale;
    const py = y / scale;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const fx = px - ix;
    const fy = py - iy;
    const tx = smooth(fx);
    const ty = smooth(fy);
    const a = hash2(ix, iy, salt) * UINT_SCALE;
    const b = hash2(ix + 1, iy, salt) * UINT_SCALE;
    const c = hash2(ix, iy + 1, salt) * UINT_SCALE;
    const d = hash2(ix + 1, iy + 1, salt) * UINT_SCALE;
    out[offset] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    out[offset + 1] = ((b - a) * (1 - ty) + (d - c) * ty) * 6 * fx * (1 - fx) / scale;
    out[offset + 2] = ((c - a) * (1 - tx) + (d - b) * tx) * 6 * fy * (1 - fy) / scale;
  }

  function chunkKey(x, y) {
    return x + ',' + y;
  }

  function bounds(x, y, centerX, centerY) {
    const x0 = x * CHUNK_SIZE;
    const y0 = y * CHUNK_SIZE;
    const x1 = x0 + CHUNK_SIZE - 1;
    const y1 = y0 + CHUNK_SIZE - 1;
    const nearX = Math.max(x0 - centerX, 0, centerX - x1);
    const nearY = Math.max(y0 - centerY, 0, centerY - y1);
    const farX = Math.max(Math.abs(x0 - centerX), Math.abs(x1 - centerX));
    const farY = Math.max(Math.abs(y0 - centerY), Math.abs(y1 - centerY));
    return { near: nearX * nearX + nearY * nearY, far: farX * farX + farY * farY };
  }

  class BeastWorld {
    constructor(seed, options = {}) {
      const version = options.version == null ? 3 : options.version;
      if (version !== 1 && version !== 2 && version !== 3) throw new RangeError('Unsupported world generation version.');
      Object.defineProperty(this, 'version', { value: version, enumerable: true });
      this.seed = String(seed == null ? 'beast-era' : seed);
      this.seedHash = seedHash(this.seed);
      this._heightSalt = this.seedHash ^ 0x126f32d9;
      this._detailSalt = this.seedHash ^ 0x789abcdf;
      this._moistureSalt = this.seedHash ^ 0x24ae81c3;
      this._ridgeSalt = this.seedHash ^ 0x3e91bc75;
      this._decorationSalt = this.seedHash ^ 0x6ad4e592;
      this._temperatureSalt = this.seedHash ^ 0x729f3a41;
      this._regionSalt = this.seedHash ^ 0x4b671ecd;
      this._warpSalt = this.seedHash ^ 0x5132da97;
      // A tiny hot-cell cache, not a second map-sized terrain/transition cache.
      // Each record is nine [siteX, siteY, biome] triples (216 bytes).
      this._regionCache = new Map();
      this._lastRegionKey = null;
      this._lastSites = null;
      this._resolvedX = NaN;
      this._resolvedY = NaN;
      this._resolvedSites = null;
      this._resolvedDistances = new Float64Array(9);
      this._warp = new Float64Array(6);
      this._resolvedNearest = 0;
      this.chunks = new Map();
      this._queue = [];
      this._queueIndex = 0;
      this._centerX = null;
      this._centerY = null;
      this._loadedTiles = 0;
      this._targetTiles = 0;
      this._readyChunks = 0;
      this._memoryBytes = 0;
      this._totalGenerated = 0;
      this._lastUpdateMs = 0;
      if (version >= 2) {
        // Protect only the region actually containing the spawn. Protecting
        // all four central cells would hide the first biome for too long.
        this._resolveV2(0, 0);
        this._spawnCellX = Math.floor(this._resolvedSites[this._resolvedNearest * 3] / REGION_SIZE);
        this._spawnCellY = Math.floor(this._resolvedSites[this._resolvedNearest * 3 + 1] / REGION_SIZE);
        this._regionCache.clear();
        this._lastRegionKey = null;
        this._resolvedX = NaN;
      }
    }

    _generate(x, y) {
      if (this.version >= 2) return this._generateV2(x, y);
      return this._generateV1(x, y);
    }

    _generateV1(x, y) {
      // A small safe starting clearing blends out into the seeded landscape.
      const distanceSq = x * x + y * y;
      if (distanceSq <= 64) return 2;
      let elevation = noise(x, y, 192, this._heightSalt) * 0.64
        + noise(x, y, 64, this._detailSalt) * 0.27
        + noise(x, y, 16, this._ridgeSalt) * 0.09;
      if (distanceSq < 1296) {
        const blend = smooth((Math.sqrt(distanceSq) - 8) / 28);
        elevation = 0.57 * (1 - blend) + elevation * blend;
      }
      if (elevation < 0.335) return 0;
      if (elevation < 0.395) return 1;
      const moisture = noise(x, y, 112, this._moistureSalt) * 0.78
        + noise(x, y, 32, this._moistureSalt ^ 0x3157cfa9) * 0.22;
      if (elevation > 0.71 || (elevation > 0.60 && moisture < 0.29)) return 4;
      if (moisture < 0.245 && elevation < 0.56) return 1;
      if (moisture > 0.53 && elevation > 0.425) return 3;
      return 2;
    }

    _regionBiome(x, y, cellX, cellY) {
      if (cellX === this._spawnCellX && cellY === this._spawnCellY) return 2;
      if (this.version === 3) return this._regionBiomeV3(x, y);
      // Climate is evaluated per region, never per streamed tile. Large fields
      // group related biomes; independent local variation avoids huge repeats.
      const altitude = noise(x, y, 640, this._heightSalt) * 0.64
        + hash2(cellX, cellY, this._detailSalt) * UINT_SCALE * 0.36;
      const temperature = noise(x, y, 512, this._temperatureSalt) * 0.60
        + hash2(cellX, cellY, this._temperatureSalt ^ 0x6138bc29) * UINT_SCALE * 0.40;
      const moisture = noise(x, y, 448, this._moistureSalt) * 0.60
        + hash2(cellX, cellY, this._ridgeSalt) * UINT_SCALE * 0.40;
      if (altitude < 0.28) return 0;
      if (altitude < 0.36) return 1;
      if (temperature < 0.31) return 5;
      if (temperature > 0.65 && altitude > 0.54 && moisture < 0.55) return 7;
      if (moisture > 0.64 && altitude < 0.60) return 6;
      if (altitude > 0.70) return 4;
      if (temperature > 0.64 && moisture < 0.35) return 1;
      return moisture > 0.51 ? 3 : 2;
    }

    _climateV3(x, y) {
      // Continuous regional climate, rather than independent per-cell rolls:
      // neighboring regions share watersheds, warm forests and mountain belts.
      const altitude = noise(x, y, 448, this._heightSalt) * 0.78
        + noise(x, y, 192, this._ridgeSalt) * 0.22;
      const temperature = noise(x, y, 768, this._temperatureSalt) * 0.84
        + noise(x, y, 320, this._temperatureSalt ^ 0x6138bc29) * 0.16;
      const moisture = noise(x, y, 576, this._moistureSalt) * 0.82
        + noise(x, y, 256, this._moistureSalt ^ 0x3157cfa9) * 0.18;
      return {altitude, temperature, moisture};
    }

    _regionBiomeV3(x, y) {
      const {altitude, temperature, moisture} = this._climateV3(x, y);
      if (altitude < 0.31) return 0;
      // Warm, wet lowlands occupy entire regions, not decorative coast strips.
      if (altitude < 0.44 && temperature > 0.48 && moisture > 0.51) return 9;
      if (altitude < 0.37) return 1;
      // Cold uplands give way to alpine meadow before bare mountain summits.
      if (temperature < 0.29 || (altitude > 0.69 && temperature < 0.43)) return 5;
      if ((altitude > 0.59 && temperature < 0.54)
          || (temperature < 0.36 && altitude > 0.46)) return 10;
      if (altitude > 0.73) return 4;
      if (temperature > 0.66 && altitude > 0.58 && moisture < 0.43) return 7;
      if (altitude < 0.49 && moisture > 0.64) return 6;
      if (temperature > 0.42 && temperature < 0.68 && moisture > 0.59) return 8;
      if (temperature > 0.65 && moisture < 0.36) return 1;
      return moisture > 0.49 ? 3 : 2;
    }

    _sitesFor(cellX, cellY) {
      const key = chunkKey(cellX, cellY);
      if (key === this._lastRegionKey) return this._lastSites;
      let sites = this._regionCache.get(key);
      if (!sites) {
        sites = new Float64Array(27);
        let index = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const cx = cellX + dx;
          const cy = cellY + dy;
          // Bounded jitter guarantees the nearest site is among these nine.
          const x = (cx + 0.25 + hash2(cx, cy, this._regionSalt) * UINT_SCALE * 0.5) * REGION_SIZE;
          const y = (cy + 0.25 + hash2(cx, cy, this._regionSalt ^ 0x1385fca7) * UINT_SCALE * 0.5) * REGION_SIZE;
          sites[index++] = x;
          sites[index++] = y;
          sites[index++] = this._regionBiome(x, y, cx, cy);
        }
        if (this._regionCache.size === REGION_CACHE_LIMIT) {
          this._regionCache.delete(this._regionCache.keys().next().value);
        }
        this._regionCache.set(key, sites);
      }
      this._lastRegionKey = key;
      this._lastSites = sites;
      return sites;
    }

    _resolveV2(x, y) {
      if (x === this._resolvedX && y === this._resolvedY) return;
      // Broad domain warping makes coastlines/biome borders curve rather than
      // exposing Voronoi polygons or the underlying cell/chunk grid.
      noiseGradient(x, y, 72, this._warpSalt, this._warp, 0);
      noiseGradient(x, y, 72, this._warpSalt ^ 0x741db3a9, this._warp, 3);
      const wx = x + (this._warp[0] - 0.5) * 58;
      const wy = y + (this._warp[3] - 0.5) * 58;
      const sites = this._sitesFor(Math.floor(wx / REGION_SIZE), Math.floor(wy / REGION_SIZE));
      let nearest = 0;
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        const dx = wx - sites[i * 3];
        const dy = wy - sites[i * 3 + 1];
        const distance = dx * dx + dy * dy;
        this._resolvedDistances[i] = distance;
        if (distance < best) { best = distance; nearest = i; }
      }
      this._resolvedX = x;
      this._resolvedY = y;
      this._resolvedSites = sites;
      this._resolvedNearest = nearest;
    }

    _generateV2(x, y) {
      if (x * x + y * y <= 64) return 2;
      this._resolveV2(x, y);
      return this._resolvedSites[this._resolvedNearest * 3 + 2];
    }

    _transitionV2(x, y, type) {
      if (x * x + y * y <= 64) return null;
      this._resolveV2(x, y);
      const sites = this._resolvedSites;
      const nearest = this._resolvedNearest;
      const nearestDistance = this._resolvedDistances[nearest];
      const nx = sites[nearest * 3];
      const ny = sites[nearest * 3 + 1];
      let distanceSq = TRANSITION_WIDTH * TRANSITION_WIDTH;
      let other = -1;
      for (let i = 0; i < 9; i++) {
        if (sites[i * 3 + 2] === type) continue;
        const sx = sites[i * 3] - nx;
        const sy = sites[i * 3 + 1] - ny;
        const difference = this._resolvedDistances[i] - nearestDistance;
        // Transform the bisector normal back into world space. This keeps
        // the narrow band narrow even where the domain warp stretches it.
        // Derivatives reuse the same eight noise hashes, never neighbor tiles.
        const gx = sx * (1 + this._warp[1] * 58) + sy * this._warp[4] * 58;
        const gy = sx * this._warp[2] * 58 + sy * (1 + this._warp[5] * 58);
        const edgeSq = difference * difference / (4 * (gx * gx + gy * gy));
        if (!(edgeSq < distanceSq)) continue;
        // Ignore bisectors hidden behind a third site's cell. Without this,
        // joined regions of the same biome could acquire phantom edge strips.
        const step = difference / (2 * (sx * sx + sy * sy));
        let exposed = true;
        for (let j = 0; j < 9; j++) {
          if (j === nearest || j === i) continue;
          const projection = (sites[j * 3] - nx) * sx + (sites[j * 3 + 1] - ny) * sy;
          if (this._resolvedDistances[j] - nearestDistance - 2 * step * projection < -0.000001) {
            exposed = false;
            break;
          }
        }
        if (exposed) { distanceSq = edgeSq; other = sites[i * 3 + 2]; }
      }
      if (other < 0) return null;
      return { type: other, name: NAMES[other],
        blend: (1 - smooth(Math.sqrt(distanceSq) / TRANSITION_WIDTH)) * 0.5 };
    }

    _decoration(x, y, type, hash) {
      if (x * x + y * y <= 36) return 0;
      const roll = hash * UINT_SCALE;
      if (type === 3) {
        if (roll < 0.185) return 1;
        if (roll < 0.225) return 2;
        if (roll > 0.981) return 4;
      } else if (type === 2) {
        if (roll < 0.018) return 1;
        if (roll < 0.041) return 2;
        if (roll > 0.957) return 4;
      } else if (type === 4) {
        if (roll < 0.085) return 3;
        if (roll > 0.986) return 2;
      } else if (type === 1) {
        if (roll < 0.018) return 5;
        if (roll > 0.992) return 3;
      } else if (type === 5) {
        if (roll < 0.035) return 1;
        if (roll < 0.055) return 3;
        if (roll > 0.976) return 2;
      } else if (type === 6) {
        if (roll < 0.065) return 1;
        if (roll < 0.23) return 5;
        if (roll > 0.955) return 2;
      } else if (type === 8) {
        // Bamboo dominates this forest; occasional broadleaf trees remain
        // harvestable while jointed culms use the two vegetation sprites.
        if (roll < 0.03) return 1;
        if (roll < 0.15) return 2;
        if (roll < 0.27) return 5;
        if (roll > 0.98) return 4;
      } else if (type === 9) {
        if (roll < 0.08) return 1;
        if (roll < 0.23) return 5;
        if (roll > 0.97) return 2;
      } else if (type === 10) {
        if (roll < 0.025) return 3;
        if (roll < 0.045) return 2;
        if (roll > 0.90) return 4;
      } else if (type === 7) {
        if (roll < 0.095) return 3;
        if (roll > 0.992) return 2;
      }
      return 0;
    }

    _tileAt(x, y) {
      const cx = Math.floor(x / CHUNK_SIZE);
      const cy = Math.floor(y / CHUNK_SIZE);
      const chunk = this.chunks.get(chunkKey(cx, cy));
      const index = (y - cy * CHUNK_SIZE) * CHUNK_SIZE + (x - cx * CHUNK_SIZE);
      if (chunk && chunk.data[index] !== EMPTY) return chunk.data[index];
      const type = this._generate(x, y);
      this._totalGenerated++;
      // Visible reads warm the existing resident chunk, never grow the cache.
      if (chunk && this._inside(x, y)) {
        chunk.data[index] = type;
        chunk.loaded++;
        this._loadedTiles++;
      }
      return type;
    }

    tile(x, y) {
      return this._tileAt(coordinate(x), coordinate(y));
    }

    sample(x, y) {
      x = coordinate(x);
      y = coordinate(y);
      const type = this._tileAt(x, y);
      const hash = hash2(x, y, this._decorationSalt);
      const decoration = this._decoration(x, y, type, hash);
      const sample = {
        type,
        name: NAMES[type],
        variant: (hash >>> 8) & 3,
        decoration,
        passable: type !== 0 && decoration !== 1 && decoration !== 3
      };
      // Do not even add a property to v1: historical sample fixtures stay exact.
      if (this.version >= 2) sample.transition = this._transitionV2(x, y, type);
      return sample;
    }

    isPassable(x, y) {
      x = coordinate(x);
      y = coordinate(y);
      const type = this._tileAt(x, y);
      if (type === 0) return false;
      const decoration = this._decoration(x, y, type, hash2(x, y, this._decorationSalt));
      return decoration !== 1 && decoration !== 3;
    }

    _inside(x, y) {
      const dx = x - this._centerX;
      const dy = y - this._centerY;
      return dx * dx + dy * dy <= RADIUS_SQ;
    }

    _clearRange(chunk, start, end) {
      for (let i = start; i < end; i++) {
        if (chunk.data[i] !== EMPTY) {
          chunk.data[i] = EMPTY;
          chunk.loaded--;
          this._loadedTiles--;
        }
      }
    }

    _maskChunk(chunk, whollyInside) {
      if (whollyInside) {
        if (chunk.ranges) {
          chunk.ranges = null;
          chunk.cursor = 0;
          chunk.complete = false;
        }
        chunk.target = CHUNK_AREA;
        return;
      }
      const oldRanges = chunk.ranges;
      const ranges = new Uint8Array(CHUNK_SIZE * 2);
      const x0 = chunk.x * CHUNK_SIZE;
      const y0 = chunk.y * CHUNK_SIZE;
      let target = 0;
      let expanded = false;
      for (let row = 0; row < CHUNK_SIZE; row++) {
        const dy = y0 + row - this._centerY;
        const ty = y0 + row;
        const reach = Math.abs(dy) <= RADIUS && ty >= -LIMIT && ty <= LIMIT
          ? Math.floor(Math.sqrt(RADIUS_SQ - dy * dy)) : -1;
        const start = reach < 0 ? 0 : Math.max(0, Math.min(CHUNK_SIZE, Math.max(-LIMIT, this._centerX - reach) - x0));
        const end = reach < 0 ? 0 : Math.max(0, Math.min(CHUNK_SIZE, Math.min(LIMIT, this._centerX + reach) - x0 + 1));
        ranges[row * 2] = start;
        ranges[row * 2 + 1] = end;
        target += end - start;
        if (oldRanges && (start < oldRanges[row * 2] || end > oldRanges[row * 2 + 1])) expanded = true;
        this._clearRange(chunk, row * CHUNK_SIZE, row * CHUNK_SIZE + start);
        this._clearRange(chunk, row * CHUNK_SIZE + end, (row + 1) * CHUNK_SIZE);
      }
      chunk.ranges = ranges;
      chunk.target = target;
      if (expanded) {
        chunk.cursor = 0;
        chunk.complete = false;
      }
      // Contraction can finish a partially generated chunk without more work.
      if (chunk.loaded === target) chunk.complete = true;
    }

    _recenter(x, y) {
      this._centerX = x;
      this._centerY = y;
      const next = new Map();
      const queue = [];
      const minX = Math.floor(Math.max(-LIMIT, x - RADIUS) / CHUNK_SIZE);
      const maxX = Math.floor(Math.min(LIMIT, x + RADIUS) / CHUNK_SIZE);
      const minY = Math.floor(Math.max(-LIMIT, y - RADIUS) / CHUNK_SIZE);
      const maxY = Math.floor(Math.min(LIMIT, y + RADIUS) / CHUNK_SIZE);
      let targetTiles = 0;
      let readyChunks = 0;
      let memoryBytes = 0;
      for (let cy = minY; cy <= maxY; cy++) {
        for (let cx = minX; cx <= maxX; cx++) {
          const distance = bounds(cx, cy, x, y);
          if (distance.near > RADIUS_SQ) continue;
          const key = chunkKey(cx, cy);
          let chunk = this.chunks.get(key);
          if (!chunk) {
            chunk = { x: cx, y: cy, data: new Uint8Array(CHUNK_AREA), ranges: null,
              loaded: 0, target: CHUNK_AREA, cursor: 0, complete: false };
            chunk.data.fill(EMPTY);
          }
          const inWorld = cx * CHUNK_SIZE >= -LIMIT && cy * CHUNK_SIZE >= -LIMIT
            && cx * CHUNK_SIZE + CHUNK_SIZE - 1 <= LIMIT && cy * CHUNK_SIZE + CHUNK_SIZE - 1 <= LIMIT;
          this._maskChunk(chunk, distance.far <= RADIUS_SQ && inWorld);
          next.set(key, chunk);
          targetTiles += chunk.target;
          memoryBytes += chunk.data.byteLength + (chunk.ranges ? chunk.ranges.byteLength : 0);
          if (chunk.complete) readyChunks++;
          else {
            chunk.priority = distance.near;
            queue.push(chunk);
          }
        }
      }
      for (const [key, chunk] of this.chunks) {
        if (!next.has(key)) this._loadedTiles -= chunk.loaded;
      }
      queue.sort((a, b) => a.priority - b.priority || a.y - b.y || a.x - b.x);
      this.chunks = next;
      this._queue = queue;
      this._queueIndex = 0;
      this._targetTiles = targetTiles;
      this._readyChunks = readyChunks;
      this._memoryBytes = memoryBytes;
    }

    update(x, y, budgetMilliseconds = 3) {
      x = coordinate(x);
      y = coordinate(y);
      if (typeof budgetMilliseconds !== 'number' || !Number.isFinite(budgetMilliseconds) || budgetMilliseconds < 0) {
        throw new RangeError('Generation budget must be a finite, nonnegative number of milliseconds.');
      }
      const started = now();
      // Cap a requested slice to keep accidental huge budgets from freezing UI.
      const deadline = started + Math.min(budgetMilliseconds, 16);
      if (x !== this._centerX || y !== this._centerY) this._recenter(x, y);
      while (this._queueIndex < this._queue.length && now() < deadline) {
        const chunk = this._queue[this._queueIndex];
        const stop = Math.min(chunk.cursor + CHUNK_SIZE, CHUNK_AREA);
        for (let index = chunk.cursor; index < stop; index++) {
          if (chunk.data[index] !== EMPTY) continue;
          const row = Math.floor(index / CHUNK_SIZE);
          const column = index % CHUNK_SIZE;
          if (chunk.ranges && (column < chunk.ranges[row * 2] || column >= chunk.ranges[row * 2 + 1])) continue;
          const tx = chunk.x * CHUNK_SIZE + column;
          const ty = chunk.y * CHUNK_SIZE + row;
          // Coordinate limits can intersect the last valid chunk.
          if (tx < -LIMIT || tx > LIMIT || ty < -LIMIT || ty > LIMIT) continue;
          chunk.data[index] = this._generate(tx, ty);
          chunk.loaded++;
          this._loadedTiles++;
          this._totalGenerated++;
        }
        chunk.cursor = stop;
        if (stop === CHUNK_AREA) {
          chunk.complete = true;
          this._readyChunks++;
          this._queueIndex++;
        }
      }
      this._lastUpdateMs = now() - started;
      return this.stats();
    }

    _nearbyReady() {
      if (this._centerX === null) return false;
      const cx0 = Math.floor(Math.max(-LIMIT, this._centerX - 48) / CHUNK_SIZE);
      const cx1 = Math.floor(Math.min(LIMIT, this._centerX + 48) / CHUNK_SIZE);
      const cy0 = Math.floor(Math.max(-LIMIT, this._centerY - 48) / CHUNK_SIZE);
      const cy1 = Math.floor(Math.min(LIMIT, this._centerY + 48) / CHUNK_SIZE);
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const chunk = this.chunks.get(chunkKey(cx, cy));
          if (!chunk || !chunk.complete) return false;
        }
      }
      return true;
    }

    stats() {
      return {
        seed: this.seed,
        version: this.version,
        radius: RADIUS,
        tileSize: TILE_SIZE,
        chunkSize: CHUNK_SIZE,
        coordinateLimit: LIMIT,
        center: this._centerX === null ? null : { x: this._centerX, y: this._centerY },
        loadedChunks: this.chunks.size,
        readyChunks: this._readyChunks,
        queuedChunks: this._queue.length - this._queueIndex,
        loadedTiles: this._loadedTiles,
        targetTiles: this._targetTiles,
        progress: this._targetTiles ? this._loadedTiles / this._targetTiles : 0,
        memoryBytes: this._memoryBytes,
        metadataBytes: this._regionCache.size * 27 * 8 + this._resolvedDistances.byteLength + this._warp.byteLength,
        nearbyReady: this._nearbyReady(),
        totalGeneratedTiles: this._totalGenerated,
        lastUpdateMs: this._lastUpdateMs
      };
    }

    destroy() {
      this.chunks.clear();
      this._queue = [];
      this._queueIndex = 0;
      this._centerX = null;
      this._centerY = null;
      this._loadedTiles = 0;
      this._targetTiles = 0;
      this._readyChunks = 0;
      this._memoryBytes = 0;
      this._regionCache.clear();
      this._lastRegionKey = null;
      this._lastSites = null;
      this._resolvedX = NaN;
      this._resolvedY = NaN;
      this._resolvedSites = null;
    }
  }

  BeastWorld.TILE_SIZE = TILE_SIZE;
  BeastWorld.CHUNK_SIZE = CHUNK_SIZE;
  BeastWorld.RADIUS = RADIUS;
  BeastWorld.COORDINATE_LIMIT = LIMIT;
  BeastWorld.VERSION = 3;
  BeastWorld.TRANSITION_WIDTH = TRANSITION_WIDTH;
  BeastWorld.TYPES = Object.freeze({ WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, STONE: 4, SNOW: 5, SWAMP: 6, VOLCANIC: 7, BAMBOO: 8, MANGROVE: 9, ALPINE: 10 });
  BeastWorld.DECORATIONS = Object.freeze({ NONE: 0, TREE: 1, SHRUB: 2, ROCK: 3, FLOWER: 4, REEDS: 5 });
  BeastWorld.TYPE_NAMES = NAMES;
  BeastWorld.DECORATION_NAMES = DECOR_NAMES;
  root.BeastWorld = BeastWorld;
  if (typeof module !== 'undefined' && module.exports) module.exports = BeastWorld;
})(typeof window !== 'undefined' ? window : globalThis);

// Local convenience accounts, not server authentication or tamper-resistant saves.
// Keep all changes in one localStorage write, including the active login.
export const ACCOUNTS_KEY = 'rift-assault-accounts-v1';
export const MIGRATION_BACKUP_KEY = 'rift-assault-accounts-before-propulsion';
export const LEGACY_KEY = 'rift-assault-save-v1';
export const RENAME_COOLDOWN = 7 * 24 * 60 * 60 * 1000;
const ITERATIONS = 210000;
export class AccountError extends Error {
  constructor(code, details = {}) { super(code); this.name = 'AccountError'; this.code = code; Object.assign(this, details); }
}
const fail = (code, details) => { throw new AccountError(code, details); };
const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = v => JSON.parse(JSON.stringify(v));
const integer = (n, max) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0;
export function normalizeProgress(p = {}) {
  return {gold: integer(p?.gold, 1e150), upgrades: {attack: integer(p?.upgrades?.attack, Number.MAX_SAFE_INTEGER), hp: integer(p?.upgrades?.hp, Number.MAX_SAFE_INTEGER), rate: integer(p?.upgrades?.rate, Number.MAX_SAFE_INTEGER), propulsion: integer(p?.upgrades?.propulsion, Number.MAX_SAFE_INTEGER), railPower: integer(p?.upgrades?.railPower, Number.MAX_SAFE_INTEGER), dronePower: integer(p?.upgrades?.dronePower, Number.MAX_SAFE_INTEGER)}, highestWave: integer(p?.highestWave, 100), clears: integer(p?.clears, 1e9), unlockedLevels: [1]};
}
// Accept the original account schema without propulsion; key order is irrelevant.
function validProgress(p) {
  if(!plain(p)||!plain(p.upgrades))return false;
  const numeric=n=>Number.isFinite(n)&&Number.isInteger(n)&&n>=0;
  if(!['gold','highestWave','clears'].every(k=>numeric(p[k])))return false;
  if(!['attack','hp','rate'].every(k=>numeric(p.upgrades[k])))return false;
  for(const key of ['propulsion','railPower','dronePower'])if(Object.hasOwn(p.upgrades,key)&&!numeric(p.upgrades[key]))return false;
  const known=['attack','hp','rate','propulsion','railPower','dronePower'];
  if(Object.keys(p.upgrades).some(k=>!known.includes(k)))return false;
  if(!Array.isArray(p.unlockedLevels)||p.unlockedLevels.length!==1||p.unlockedLevels[0]!==1)return false;
  const normalized=normalizeProgress(p);
  return ['gold','highestWave','clears'].every(k=>normalized[k]===p[k]) && known.every(k=>['propulsion','railPower','dronePower'].includes(k)&&!Object.hasOwn(p.upgrades,k)||normalized.upgrades[k]===p.upgrades[k]);
}
function nameOf(value) {
  if (typeof value !== 'string') fail('INVALID_NAME');
  const name = value.normalize('NFKC').trim();
  if ([...name].length < 2 || [...name].length > 24 || /[\p{Cc}\p{Cf}]/u.test(name)) fail('INVALID_NAME');
  return name;
}
const nameKey = name => name.normalize('NFKC').toLowerCase();
function passwordOf(value) {
  if (typeof value !== 'string' || value.length < 6 || value.length > 128) fail('INVALID_PASSWORD');
  return value;
}
function avatarValid(value) {
  if (Number.isInteger(value)) return value >= 0 && value <= 9;
  if (typeof value !== 'string' || value.length > 400000) return false;
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match || match[2].length % 4 !== 0) return false;
  try {
    const bytes = atob(match[2]);
    if (match[1] === 'png') return bytes.startsWith('\x89PNG\r\n\x1a\n');
    if (match[1] === 'jpeg') return bytes.startsWith('\xff\xd8\xff');
    return bytes.startsWith('RIFF') && bytes.slice(8,12) === 'WEBP';
  } catch { return false; }
}
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const unhex = str => new Uint8Array(str.match(/../g).map(v => parseInt(v, 16)));
export class LocalAccounts {
  constructor(storage, {crypto = globalThis.crypto, now = () => Date.now()} = {}) {
    try { this.storage = storage === undefined ? globalThis.localStorage : storage; } catch { this.storage = null; }
    this.crypto = crypto; this.now = now; this.operation = 0;
  }
  _readKey(key) {
    try { if (!this.storage) fail('STORAGE_UNAVAILABLE'); return this.storage.getItem(key); }
    catch { fail('STORAGE_UNAVAILABLE'); }
  }
  _read() {
    const raw = this._readKey(ACCOUNTS_KEY);
    if (raw === null) return {version: 1, activeId: null, accounts: []};
    try {
      const db = JSON.parse(raw);
      if (!plain(db) || db.version !== 1 || !Array.isArray(db.accounts) || !(db.activeId === null || typeof db.activeId === 'string')) throw 0;
      const ids = new Set(), names = new Set();
      for (const a of db.accounts) {
        if (!plain(a) || typeof a.id !== 'string' || !/^[a-f0-9]{32}$/.test(a.id) || ids.has(a.id) || a.name !== nameOf(a.name) || a.nameKey !== nameKey(a.name) || names.has(a.nameKey) || !avatarValid(a.avatar) || !(a.lastRename === null || (Number.isSafeInteger(a.lastRename) && a.lastRename >= 0)) || typeof a.importedLegacy !== 'boolean' || !plain(a.progress) || !validProgress(a.progress) || !plain(a.password) || a.password.iterations !== ITERATIONS || a.password.algorithm !== 'PBKDF2-SHA256' || !/^[a-f0-9]{32}$/.test(a.password.salt) || !/^[a-f0-9]{64}$/.test(a.password.hash)) throw 0;
        a.progress = normalizeProgress(a.progress);
        ids.add(a.id); names.add(a.nameKey);
      }
      if (db.activeId !== null && !ids.has(db.activeId)) throw 0;
      return db;
    } catch { fail('CORRUPT_STORAGE'); }
  }
  _write(db) {
    try {
      const original=this.storage.getItem(ACCOUNTS_KEY);
      if(original && !this.storage.getItem(MIGRATION_BACKUP_KEY)) {
        const previous=JSON.parse(original);
        if(previous.accounts?.some(a=>a.progress?.upgrades && ['propulsion','railPower','dronePower'].some(k=>!Object.hasOwn(a.progress.upgrades,k)))) this.storage.setItem(MIGRATION_BACKUP_KEY,original);
      }
      this.storage.setItem(ACCOUNTS_KEY, JSON.stringify(db));
    }
    catch { fail('STORAGE_UNAVAILABLE'); }
  }
  _account(db) { const a = db.accounts.find(a => a.id === db.activeId); if (!a) fail('NOT_LOGGED_IN'); return a; }
  _public(a) {
    if (!a) return null;
    const {id, name, avatar, lastRename, progress, importedLegacy} = a;
    return clone({id, name, avatar, lastRename, progress, importedLegacy});
  }
  _random(length) {
    if (!this.crypto?.subtle || !this.crypto?.getRandomValues) fail('CRYPTO_UNAVAILABLE');
    return hex(this.crypto.getRandomValues(new Uint8Array(length)));
  }
  async _hash(password, salt) {
    if (!this.crypto?.subtle) fail('CRYPTO_UNAVAILABLE');
    try {
      const key = await this.crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
      return hex(new Uint8Array(await this.crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: unhex(salt), iterations: ITERATIONS}, key, 256)));
    } catch { fail('CRYPTO_UNAVAILABLE'); }
  }
  current() { const db = this._read(); return this._public(db.accounts.find(a => a.id === db.activeId)); }
  async register(value, password) {
    const name = nameOf(value); passwordOf(password);
    if (this._read().accounts.some(a => a.nameKey === nameKey(name))) fail('NAME_TAKEN');
    const operation = ++this.operation, salt = this._random(16), hash = await this._hash(password, salt);
    if (operation !== this.operation) fail('OPERATION_CANCELLED');
    const db = this._read();
    if (db.accounts.some(a => a.nameKey === nameKey(name))) fail('NAME_TAKEN');
    const account = {id: this._random(16), name, nameKey: nameKey(name), avatar: 0, lastRename: null, progress: normalizeProgress(), importedLegacy: false, password: {algorithm: 'PBKDF2-SHA256', iterations: ITERATIONS, salt, hash}};
    db.accounts.push(account); db.activeId = account.id; this._write(db); return this._public(account);
  }
  async login(value, password) {
    const name = nameOf(value); passwordOf(password);
    const account = this._read().accounts.find(a => a.nameKey === nameKey(name));
    if (!account) fail('INVALID_CREDENTIALS');
    const operation = ++this.operation, hash = await this._hash(password, account.password.salt);
    if (operation !== this.operation) fail('OPERATION_CANCELLED');
    let different = 0; for (let i = 0; i < hash.length; i++) different |= hash.charCodeAt(i) ^ account.password.hash.charCodeAt(i);
    if (different) fail('INVALID_CREDENTIALS');
    const db = this._read(), latest = db.accounts.find(a => a.id === account.id);
    if (!latest || latest.password.hash !== account.password.hash) fail('INVALID_CREDENTIALS');
    db.activeId = account.id; this._write(db); return this._public(latest);
  }
  logout() { ++this.operation; const db = this._read(); db.activeId = null; this._write(db); }
  updateProgress(progress) {
    if (!plain(progress)) fail('INVALID_PROGRESS');
    const db = this._read(), a = this._account(db); a.progress = normalizeProgress(progress); this._write(db); return this._public(a);
  }
  rename(value) {
    const name = nameOf(value), db = this._read(), a = this._account(db);
    if (name === a.name) return this._public(a);
    const now = this.now();
    if (a.lastRename !== null && now < a.lastRename + RENAME_COOLDOWN) fail('RENAME_COOLDOWN', {retryAt: a.lastRename + RENAME_COOLDOWN});
    if (db.accounts.some(other => other.id !== a.id && other.nameKey === nameKey(name))) fail('NAME_TAKEN');
    a.name = name; a.nameKey = nameKey(name); a.lastRename = now; this._write(db); return this._public(a);
  }
  setAvatar(value) {
    if (!avatarValid(value)) fail('INVALID_AVATAR');
    const db = this._read(), a = this._account(db); a.avatar = value; this._write(db); return this._public(a);
  }
  legacy() {
    const raw = this._readKey(LEGACY_KEY);
    if (raw === null) return null;
    try { const p = JSON.parse(raw); return plain(p) ? clone(p) : null; } catch { return null; }
  }
  // Caller must show an explicit confirmation before invoking this method.
  importLegacy() {
    const db = this._read(), a = this._account(db);
    if (a.importedLegacy) fail('LEGACY_ALREADY_IMPORTED');
    const raw = this.legacy(); if (!raw) fail('NO_LEGACY_SAVE');
    const legacy = normalizeProgress(raw);
    for (const key of ['gold', 'highestWave', 'clears']) a.progress[key] = Math.max(a.progress[key], legacy[key]);
    for (const key of ['attack', 'hp', 'rate', 'propulsion', 'railPower', 'dronePower']) a.progress.upgrades[key] = Math.max(a.progress.upgrades[key], legacy.upgrades[key]);
    a.importedLegacy = true; this._write(db); return this._public(a);
  }
}

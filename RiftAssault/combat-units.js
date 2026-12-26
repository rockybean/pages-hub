// Battle quantities use a common unit; economy, levels and geometry do not.
export const COMBAT_UNIT=1;
export const COMBAT_LIMIT=1e150/COMBAT_UNIT;
export const clampCombat=value=>Math.min(COMBAT_LIMIT,Math.max(0,Number.isNaN(value)?0:value));
// Saturate in the original unit before division, retaining the prior extreme ceiling.
export const toCombat=value=>Math.min(1e150,Math.max(0,Number.isNaN(value)?0:value))/COMBAT_UNIT;

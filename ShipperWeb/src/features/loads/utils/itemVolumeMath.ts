export interface ItemDimensionInput {
  quantity: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  unitVolumeCbm: number | null;
}

export interface ItemVolumeSummary {
  unitVolumeCbm: number | null;
  totalVolumeCbm: number | null;
  hasPartialDimensions: boolean;
  hasInvalidDimensions: boolean;
}

function roundTo4(value: number): number {
  return Math.round((value + Number.EPSILON) * 10_000) / 10_000;
}

function roundTo3(value: number): number {
  return Math.round((value + Number.EPSILON) * 1_000) / 1_000;
}

export function hasAnyDimensionInput(item: Pick<ItemDimensionInput, 'lengthCm' | 'widthCm' | 'heightCm'>): boolean {
  return (
    item.lengthCm !== null ||
    item.widthCm !== null ||
    item.heightCm !== null
  );
}

export function hasInvalidItemDimensions(
  item: Pick<ItemDimensionInput, 'lengthCm' | 'widthCm' | 'heightCm'>,
): boolean {
  const dims = [item.lengthCm, item.widthCm, item.heightCm];
  const providedCount = dims.filter((v) => v !== null && v !== undefined).length;
  if (providedCount === 0) return false;
  if (providedCount < 3) return true;
  return dims.some((v) => v === null || v === undefined || v <= 0);
}

export function computeUnitVolumeCbm(
  lengthCm: number | null,
  widthCm: number | null,
  heightCm: number | null,
): number | null {
  if (
    lengthCm === null ||
    widthCm === null ||
    heightCm === null ||
    lengthCm <= 0 ||
    widthCm <= 0 ||
    heightCm <= 0
  ) {
    return null;
  }
  return roundTo4((lengthCm * widthCm * heightCm) / 1_000_000);
}

export function getItemVolumeSummary(item: ItemDimensionInput): ItemVolumeSummary {
  const dims = [item.lengthCm, item.widthCm, item.heightCm];
  const providedCount = dims.filter((v) => v !== null && v !== undefined).length;
  const hasPartialDimensions = providedCount > 0 && providedCount < 3;
  const hasInvalidDimensions = hasInvalidItemDimensions(item);

  const computedUnit = computeUnitVolumeCbm(item.lengthCm, item.widthCm, item.heightCm);
  const unitVolumeCbm =
    computedUnit ?? (item.unitVolumeCbm !== null && item.unitVolumeCbm > 0 ? roundTo4(item.unitVolumeCbm) : null);

  const totalVolumeCbm =
    unitVolumeCbm !== null && item.quantity !== null && item.quantity > 0
      ? roundTo3(unitVolumeCbm * item.quantity)
      : null;

  return {
    unitVolumeCbm,
    totalVolumeCbm,
    hasPartialDimensions,
    hasInvalidDimensions,
  };
}

export function computeTotalItemsVolumeCbm(items: readonly ItemDimensionInput[]): number | null {
  let sum = 0;
  let foundAny = false;
  for (const item of items) {
    const summary = getItemVolumeSummary(item);
    const contribution = summary.totalVolumeCbm ?? summary.unitVolumeCbm;
    if (contribution !== null && contribution > 0) {
      sum += contribution;
      foundAny = true;
    }
  }
  return foundAny ? roundTo3(sum) : null;
}

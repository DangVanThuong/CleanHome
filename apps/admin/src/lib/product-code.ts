export function normalizeCodeSegment(input: string, maxLen = 10): string {
  const ascii = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (ascii || 'SP').slice(0, maxLen).replace(/-+$/g, '') || 'SP';
}

export function generateUniqueProductCode(
  productName: string,
  existingCodes: Iterable<string> = [],
  variantSuffix?: string,
): string {
  const used = new Set(Array.from(existingCodes, (c) => c.trim().toUpperCase()));
  const base = normalizeCodeSegment(productName, 12);
  const suffixPart = variantSuffix ? `-${normalizeCodeSegment(variantSuffix, 8)}` : '';

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const candidate = `CH-${base}${suffixPart}-${rand}`.slice(0, 48);
    if (!used.has(candidate)) {
      return candidate;
    }
  }
  return `CH-${base}-${Date.now().toString(36).toUpperCase()}`.slice(0, 48);
}

export interface AttributeDraft {
  name: string;
  valuesText: string;
}

export interface VariantCombination {
  key: string;
  variantName: string;
  code: string;
  price: string;
  initialStock: string;
  attributes: Array<{
    attributeKey: string;
    attributeLabel: string;
    attributeValue: string;
    sortOrder: number;
  }>;
}

export function buildVariantCombinations(
  productName: string,
  basePrice: string,
  defaultStock: string,
  attrDrafts: AttributeDraft[],
  existingCodes: Iterable<string> = [],
): VariantCombination[] {
  const activeAttrs = attrDrafts
    .map((a) => ({
      name: a.name.trim(),
      values: a.valuesText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    }))
    .filter((a) => a.name.length > 0 && a.values.length > 0);

  if (activeAttrs.length === 0) return [];

  let combos: Array<
    Array<{
      attributeKey: string;
      attributeLabel: string;
      attributeValue: string;
      sortOrder: number;
    }>
  > = [[]];
  for (let attrIdx = 0; attrIdx < activeAttrs.length; attrIdx += 1) {
    const attr = activeAttrs[attrIdx];
    const attrKey = normalizeCodeSegment(attr.name, 20).toLowerCase().replace(/-/g, '_');
    const next: Array<
      Array<{
        attributeKey: string;
        attributeLabel: string;
        attributeValue: string;
        sortOrder: number;
      }>
    > = [];
    for (const prefix of combos) {
      for (const val of attr.values) {
        next.push([
          ...prefix,
          {
            attributeKey: attrKey || `attr_${attrIdx + 1}`,
            attributeLabel: attr.name,
            attributeValue: val,
            sortOrder: attrIdx,
          },
        ]);
      }
    }
    combos = next;
  }

  const used = new Set(Array.from(existingCodes, (c) => c.trim().toUpperCase()));
  return combos.map((attrs) => {
    const label = attrs.map((a) => a.attributeValue).join(' - ');
    const code = generateUniqueProductCode(productName, used, label);
    used.add(code);
    return {
      key: attrs.map((a) => `${a.attributeKey}:${a.attributeValue}`).join('|'),
      variantName: label,
      code,
      price: basePrice,
      initialStock: defaultStock,
      attributes: attrs,
    };
  });
}

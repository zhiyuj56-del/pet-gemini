export function formatNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function formatNowDateTime(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

export function generateApplicationCode(prefix: 'AD' | 'MT' = 'AD'): string {
  const now = new Date();
  const dateCode = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const randomSuffix = String(Math.floor(10 + Math.random() * 89));
  return `${prefix}-${dateCode}-${randomSuffix}`;
}

export function parseSelectedDistrict(selectedDistrict: string): { city: string; district: string } {
  const parts = selectedDistrict.split('·').map((s) => s.trim());
  if (parts.length >= 2) {
    return { city: parts[0], district: parts[1] };
  }
  return { city: '北京', district: selectedDistrict.trim() || '朝阳区' };
}

export const GHS_PICTOGRAMS = [
  'GHS01', // Explosive
  'GHS02', // Flammable
  'GHS03', // Oxidizing
  'GHS04', // Compressed Gas
  'GHS05', // Corrosive
  'GHS06', // Acute Toxicity
  'GHS07', // Irritant / Harmful
  'GHS08', // Health Hazard
  'GHS09', // Environmental Hazard
];

export function computeRiskScore(likelihood, severity) {
  const l = Math.min(5, Math.max(1, Number(likelihood) || 1));
  const s = Math.min(5, Math.max(1, Number(severity) || 1));
  return l * s;
}

export function getRiskLevelFromScore(score) {
  if (score >= 16) return 'Critical';
  if (score >= 10) return 'High';
  if (score >= 5) return 'Medium';
  return 'Low';
}

export function isHighRiskLevel(level) {
  return level === 'High' || level === 'Critical';
}

export function escapeRegex(input = '') {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

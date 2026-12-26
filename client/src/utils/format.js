export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ROLE_LABELS = {
  admin: 'Admin',
  ehs_manager: 'EHS Manager',
  lab_officer: 'Lab Officer',
  viewer: 'Viewer',
};

export const GHS_LIST = [
  { code: 'GHS01', label: 'Explosive' },
  { code: 'GHS02', label: 'Flammable' },
  { code: 'GHS03', label: 'Oxidizer' },
  { code: 'GHS04', label: 'Compressed Gas' },
  { code: 'GHS05', label: 'Corrosive' },
  { code: 'GHS06', label: 'Acute Toxic' },
  { code: 'GHS07', label: 'Irritant / Harmful' },
  { code: 'GHS08', label: 'Health Hazard' },
  { code: 'GHS09', label: 'Environmental' },
];

export function extractErrorMessage(err) {
  return (
    err?.response?.data?.details?.join(' • ') ||
    err?.response?.data?.message ||
    err?.message ||
    'Something went wrong. Please try again.'
  );
}

export function parseCsvList(value) {
  if (Array.isArray(value)) return value;
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

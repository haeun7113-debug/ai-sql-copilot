const base = import.meta.env.VITE_API_URL || 'http://localhost:8000';
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base}/api${path}`, init);
  if (!res.ok) throw new Error(`API 오류 (${res.status})`);
  return res.json() as Promise<T>;
}

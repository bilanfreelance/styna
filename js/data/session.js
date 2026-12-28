// Поточний вхід: хто користувач і в якій ролі
import { useEffect, useState } from '../lib/html.js';
let current = null;
const subs = new Set();
export function setSession(s) { current = s; subs.forEach((f) => f(s)); }
export const getSession = () => current;
export function useSession() {
  const [s, set] = useState(current);
  useEffect(() => { subs.add(set); set(current); return () => subs.delete(set); }, []);
  return s;
}
export const role = () => current?.member?.role;
export const canMoney = () => ['owner', 'foreman'].includes(current?.member?.role);

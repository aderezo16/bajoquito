import { nuevo, type Estado } from './modelo';

/** A front page as it was printed: the headline, the text and a small photo of that day. */
export interface Portada { mes: number; h: string; p: string; foto: string; id: string }
export interface Partida { v: 3; s: Estado; fase: 'mes' | 'caso' | 'mesa'; caso: string; portadas: Portada[]; guia: string[]; log: number[]; motivos: Record<'cash' | 'people' | 'trains', { by: number; why: string }>; lugar: string; mesPortada: Portada | null; canto?: { n: string; u: string; t: string }; empezo: boolean; premio?: number }

const K = 'metro-partida', H = 'metro-hemeroteca';
const lee = <T>(k: string): T | null => { try { const t = localStorage.getItem(k); return t ? (JSON.parse(t) as T) : null; } catch { return null; } };
const escribe = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export function nuevaPartida(semilla?: number, guia: string[] = []): Partida {
  return { v: 3, s: nuevo(semilla), fase: 'mes', caso: '', portadas: [], guia, log: [], motivos: { cash: { by: 0, why: 'Así la recibes' }, people: { by: 0, why: 'Así la recibes' }, trains: { by: 0, why: 'Así los recibes' } }, lugar: 'st7', mesPortada: null, empezo: false };
}
export function cargada(): Partida | null { const p = lee<Partida>(K); return p && p.v === 3 && p.s?.v === 3 && !p.s.fin && p.empezo ? p : null; }
export const guarda = (p: Partida) => escribe(K, p);
export const olvida = () => { try { localStorage.removeItem(K); } catch { /* nothing to forget */ } };

/** Every headline you have printed in any game. */
export type Archivo = Record<string, { h: string; n: number }>;
export const archivo = (): Archivo => lee<Archivo>(H) ?? {};
export function archiva(id: string, h: string) { const a = archivo(), nuevoT = !a[id]; a[id] = { h, n: (a[id]?.n ?? 0) + 1 }; escribe(H, a); return nuevoT; }

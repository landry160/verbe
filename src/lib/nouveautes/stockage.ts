// Module « nouveautes » : la mémoire de l'appareil (localStorage), clés « <app>.nv.* ».
// La déconnexion de l'app ne doit PAS effacer ces clés : voir clesGardees().

const NOMS = ['vu', 'avant', 'visites', 'tickets', 'file', 'annonces', 'textes'] as const;
// Effacées avec la session de l'app : les textes de « Mes signalements » (un ordinateur peut être partagé).
const SESSION: readonly NomCle[] = ['textes'];
export type NomCle = (typeof NOMS)[number];

export interface Stockage {
  lire<T>(nom: NomCle, defaut: T): T;
  ecrire(nom: NomCle, valeur: unknown): void;
  retirer(nom: NomCle): void;
}

/** Les clés à garder quand l'app vide sa mémoire à la déconnexion. */
export function clesGardees(app: string): string[] {
  return NOMS.filter((n) => !SESSION.includes(n)).map((n) => `${app}.nv.${n}`);
}

function zoneSure(): Storage | null {
  try {
    const z = globalThis.localStorage;
    const essai = '__nv__';
    z.setItem(essai, '1');
    z.removeItem(essai);
    return z;
  } catch {
    return null;
  }
}

/** Sans localStorage (navigation privée stricte, quota plein), la mémoire tient le temps de la page. */
export function creerStockage(app: string, zone: Storage | null = zoneSure()): Stockage {
  const memoire = new Map<string, string>();
  const cle = (nom: NomCle) => `${app}.nv.${nom}`;
  const lireBrut = (k: string) => {
    try {
      return zone ? zone.getItem(k) : memoire.get(k) ?? null;
    } catch {
      return memoire.get(k) ?? null;
    }
  };
  return {
    lire<T>(nom: NomCle, defaut: T): T {
      const brut = lireBrut(cle(nom));
      if (brut === null) return defaut;
      try {
        return JSON.parse(brut) as T;
      } catch {
        return defaut;
      }
    },
    ecrire(nom, valeur) {
      const texte = JSON.stringify(valeur);
      memoire.set(cle(nom), texte);
      try {
        zone?.setItem(cle(nom), texte);
      } catch {
        /* quota plein : la mémoire de la page suffit */
      }
    },
    retirer(nom) {
      memoire.delete(cle(nom));
      try {
        zone?.removeItem(cle(nom));
      } catch {
        /* rien */
      }
    },
  };
}

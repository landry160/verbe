// Le coin d'aide de Verbe (skill « nouveautes ») : le « ? » en haut à droite, les nouveautés une fois par version,
// le tour de Verbe et « Signaler un problème » (dans l'app Windows, l'app envoie le ticket à la place de la page).
// Le fichier est importé (pas lu par fetch) : l'app Windows ouvre sa page en file://, où fetch ne lit pas un fichier.
import { demarrerNouveautes, type Nouveautes } from './nouveautes/index.ts';
import fichier from '../nouveautes/nouveautes.json';

/** La porte d'entrée des tickets du portail (la même adresse est écrite dans bureau/main.js). */
export const TICKETS = 'https://mprlnedrtwhiikedyzjm.supabase.co/functions/v1/tickets';

/** L'app Windows envoie le corps (JSON) à la boîte des tickets ; statut 0 : pas de réseau. `id` sert à l'arrêter. */
export type EnvoiBureau = (corps: string, id: string) => Promise<{ statut: number; texte: string }>;
/** Arrête dans l'app l'envoi `id` (tiroir fermé, minuterie du module) : rien ne part après coup. */
export type AnnulerBureau = (id: string) => void;

let compteur = 0;
const nouvelId = () => `t${Date.now().toString(36)}-${(compteur += 1)}`;

const coupe = () => new DOMException('Envoi coupé', 'AbortError');

/**
 * App Windows : la page s'ouvre en file://, une origine (« null ») que la boîte des tickets refuse. Le module envoie
 * avec fetch : seuls ses POST vers TICKETS passent par l'app (origine « app://verbe »), en rendant une vraie
 * Response ; tout autre appel garde le fetch du navigateur. Arrêter l'envoi rend une AbortError, comme fetch.
 */
export function relayerTickets(envoyer: EnvoiBureau, cible: { fetch: typeof fetch } = globalThis, annuler?: AnnulerBureau): void {
  const natif = cible.fetch.bind(cible);
  cible.fetch = (entree, init) => {
    const url = typeof entree === 'string' ? entree : entree instanceof URL ? entree.href : entree.url;
    if (url !== TICKETS) return natif(entree, init);
    if (init?.method !== 'POST' || typeof init.body !== 'string') return Promise.reject(new TypeError('Envoi non pris en charge'));
    const corps = init.body;
    const arret = init.signal;
    if (arret?.aborted) return Promise.reject(coupe());
    const id = nouvelId();
    return new Promise<Response>((ok, non) => {
      const couper = () => {
        annuler?.(id);
        non(coupe());
      };
      arret?.addEventListener('abort', couper, { once: true });
      envoyer(corps, id)
        .then((r) => {
          const s = Number(r?.statut);
          if (!Number.isInteger(s) || s < 200 || s > 599) throw new TypeError('Pas de réseau');
          const sansCorps = s === 204 || s === 205 || s === 304;
          ok(new Response(sansCorps ? null : String(r.texte ?? ''), { status: s, headers: { 'Content-Type': 'application/json' } }));
        })
        .catch(() => non(new TypeError('Pas de réseau')))
        .finally(() => arret?.removeEventListener('abort', couper));
    });
  };
}

/** Avant ce module, Verbe notait la dernière version vue sous « verbe.nouveautes » : on la reprend une fois. */
export function reprendreAncienneMemoire(zone: Storage): void {
  try {
    const ancienne = zone.getItem('verbe.nouveautes');
    if (ancienne && !zone.getItem('verbe.nv.vu')) zone.setItem('verbe.nv.vu', JSON.stringify(ancienne));
  } catch {
    /* stockage indisponible : le module garde sa mémoire le temps de la page */
  }
}

/** « #reglages/general » → « /reglages » : la route que la visite connaît. */
export function routeDeVerbe(hash: string): string {
  const vue = hash.replace(/^#/, '').split('/')[0] || 'dicter';
  return `/${vue}`;
}

export function demarrerAideVerbe(o: {
  version: string;
  /** L'app Windows : pas d'accueil à l'installation. */
  bureau: boolean;
  /** L'app Windows envoie les tickets à la place de la page ; sans lui, l'app Windows n'a pas « Signaler ». */
  envoyerTicket?: EnvoiBureau;
  /** L'app Windows arrête un envoi coupé par la page. */
  annulerTicket?: AnnulerBureau;
  /** Verbe a déjà servi sur cet appareil (réglages enregistrés) : pas d'accueil, les nouveautés de la version. */
  dejaUtilise: boolean;
  /** Une dictée en cours : rien ne s'ouvre par-dessus. */
  occupe: () => boolean;
}): Nouveautes {
  reprendreAncienneMemoire(localStorage);
  const relais = o.bureau ? o.envoyerTicket : undefined;
  if (relais) relayerTickets(relais, globalThis, o.annulerTicket);
  const signaler = !o.bureau || relais;
  return demarrerNouveautes({
    app: 'verbe',
    nom: 'Verbe',
    version: o.version,
    donnees: './nouveautes/nouveautes.json', // seulement pour les images, à côté de la page
    contenu: fichier,
    route: () => routeDeVerbe(location.hash),
    naviguer: (r) => {
      location.hash = r.replace(/^\//, '');
    },
    // Une nouvelle installation de l'app Windows n'ouvre rien (elle démarre avec Windows et vit surtout dans la bulle) :
    // le « ? » propose le tour. La page web accueille la nouvelle personne.
    premiereVisite: o.dejaUtilise ? 'nouveautes' : o.bureau ? 'rien' : 'accueil',
    occupe: o.occupe,
    ...(!signaler
      ? {}
      : {
          signaler: {
            url: TICKETS,
            noteFlou: 'Le texte de tes dictées et tes mots sont floutés.',
          },
        }),
  });
}

// Module « nouveautes » : la logique pure (aucun accès à la page), testée avec node:test.

import type {
  AussiMontre, Contenu, Cote, Decision, EnAttente, EtapeVisite, EtatTicket, FichierNouveautes, LigneSignalement, Message, MonTicket,
  Place, Rect, TextesTickets, TypeMessage, VersionNouveautes, Visite,
} from './types.ts';

// ---------------------------------------------------------------------------
// Versions
// ---------------------------------------------------------------------------

export function lireVersion(v: unknown): [number, number, number] | null {
  const m = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(v ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)] : null;
}

/** -1, 0 ou 1. Une version illisible passe avant toutes les autres. */
export function comparerVersions(a: string, b: string): number {
  const x = lireVersion(a);
  const y = lireVersion(b);
  if (!x || !y) return x ? 1 : y ? -1 : 0;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (x[i] ?? 0) < (y[i] ?? 0) ? -1 : 1;
  return 0;
}

/** « 1.2.0 » → « 1.2 » ; « 1.2.3 » reste « 1.2.3 ». */
export function versionCourte(v: string): string {
  const x = lireVersion(v);
  if (!x) return v;
  return x[2] === 0 ? `${x[0]}.${x[1]}` : `${x[0]}.${x[1]}.${x[2]}`;
}

/** Garde ce qui est lisible, du plus récent au plus ancien. Un fichier abîmé ne casse jamais l'app. */
export function normaliser(brut: unknown): FichierNouveautes | null {
  if (!brut || typeof brut !== 'object') return null;
  const f = brut as Partial<FichierNouveautes>;
  if (!Array.isArray(f.versions)) return null;
  const versions = f.versions
    .filter((v): v is VersionNouveautes => !!v && typeof v === 'object' && !!lireVersion(v.version) && typeof v.resume === 'string')
    .map((v) => ({
      ...v,
      pages: Array.isArray(v.pages) ? v.pages.filter((p) => p && typeof p.titre === 'string' && typeof p.texte === 'string') : [],
      aussi: Array.isArray(v.aussi) ? v.aussi.filter((a) => a && typeof a.texte === 'string') : [],
    }))
    .sort((a, b) => comparerVersions(b.version, a.version));
  const visites = Array.isArray(f.visites)
    ? f.visites
        .filter((v): v is Visite => !!v && typeof v.id === 'string' && Array.isArray(v.etapes))
        .map((v) => ({ ...v, etapes: v.etapes.filter((e) => e && typeof e.id === 'string' && typeof e.titre === 'string') }))
    : [];
  return { app: String(f.app ?? ''), versions, visites };
}

// ---------------------------------------------------------------------------
// Que montrer ?
// ---------------------------------------------------------------------------

const norme = (t: string) => String(t).trim().toUpperCase();

function aussiDe(v: VersionNouveautes, mien: Set<string>): AussiMontre[] {
  return (v.aussi ?? []).map((a) => ({
    ...a,
    version: v.version,
    aMoi: (a.tickets ?? []).find((t) => mien.has(norme(t))) ?? null,
  }));
}

/** Les versions publiées jusqu'à celle de l'app (une entrée plus récente que l'app attend sa mise en ligne). */
export function versionsJusqua(f: FichierNouveautes, versionApp: string): VersionNouveautes[] {
  return f.versions.filter((v) => comparerVersions(v.version, versionApp) <= 0);
}

/**
 * Ce qui a changé depuis `vu` : les pages de la plus récente version qui en a, ses petites choses,
 * mes tickets réglés dans les autres, et une ligne par autre version manquée.
 * Sans page : seulement si un correctif règle un de MES tickets ; sinon null (rien ne s'ouvre).
 */
export function contenuDepuis(f: FichierNouveautes, versionApp: string, vu: string, mesTickets: string[]): Contenu | null {
  const plage = versionsJusqua(f, versionApp).filter((v) => comparerVersions(v.version, vu) > 0);
  if (!plage.length) return null;
  const mien = new Set(mesTickets.map(norme));
  const avecPages = plage.find((v) => (v.pages ?? []).length > 0);
  if (avecPages) {
    const aussi = plage.flatMap((v) => aussiDe(v, mien).filter((a) => v === avecPages || a.aMoi));
    return { version: avecPages, pages: avecPages.pages ?? [], aussi, manquees: plage.filter((v) => v !== avecPages) };
  }
  const tout = plage.flatMap((v) => aussiDe(v, mien));
  const derniere = plage[0];
  if (!derniere || !tout.some((a) => a.aMoi)) return null;
  return { version: derniere, pages: [], aussi: tout, manquees: [] };
}

/** Les nouveautés d'une version précise (première visite d'une app déjà utilisée). */
export function contenuDeVersion(f: FichierNouveautes, version: string, mesTickets: string[]): Contenu | null {
  const v = f.versions.find((x) => comparerVersions(x.version, version) === 0);
  if (!v || !(v.pages ?? []).length) return null;
  return { version: v, pages: v.pages ?? [], aussi: aussiDe(v, new Set(mesTickets.map(norme))), manquees: [] };
}

/** Ouverture à la main (menu d'aide) : comme à l'ouverture automatique, sinon la dernière version qui a des pages. */
export function contenuManuel(f: FichierNouveautes, versionApp: string, avant: string | null, mesTickets: string[]): Contenu | null {
  const depuis = avant ? contenuDepuis(f, versionApp, avant, mesTickets) : null;
  if (depuis) return depuis;
  const derniere = versionsJusqua(f, versionApp).find((v) => (v.pages ?? []).length > 0);
  return derniere ? contenuDeVersion(f, derniere.version, mesTickets) : null;
}

export function visitePrincipale(f: FichierNouveautes | null): Visite | null {
  return f?.visites?.find((v) => v.etapes.length > 0) ?? null;
}

/**
 * La décision à l'ouverture de l'app.
 * - Première fois (rien en mémoire) : l'accueil s'il y a une visite, sinon rien (et la version est marquée vue).
 * - Même version, ou retour en arrière : rien.
 * - Versions manquées : la fenêtre, si une a des pages ou règle un de mes tickets ; sinon rien, et rien n'est marqué vu
 *   (les correctifs seuls s'afficheront dans « Depuis ta dernière visite » de la prochaine vraie nouveauté).
 */
export function decider(
  f: FichierNouveautes,
  versionApp: string,
  etat: { vu: string | null; mesTickets: string[] },
  premiere: 'accueil' | 'nouveautes' | 'rien' = 'accueil',
): Decision {
  if (!lireVersion(versionApp)) return { genre: 'rien', marquerVu: false };
  if (etat.vu === null || !lireVersion(etat.vu)) {
    const visite = visitePrincipale(f);
    if (etat.vu === null && premiere === 'accueil' && visite) return { genre: 'accueil', visite };
    if (etat.vu === null && premiere === 'nouveautes') {
      const contenu = contenuDeVersion(f, versionApp, etat.mesTickets);
      if (contenu) return { genre: 'nouveautes', contenu };
    }
    return { genre: 'rien', marquerVu: true };
  }
  if (comparerVersions(etat.vu, versionApp) >= 0) return { genre: 'rien', marquerVu: false };
  const contenu = contenuDepuis(f, versionApp, etat.vu, etat.mesTickets);
  return contenu ? { genre: 'nouveautes', contenu } : { genre: 'rien', marquerVu: false };
}

/** « id » ou « id#etape ». Avec « id » seul, un ancien utilisateur ne voit que les étapes neuves depuis `avant`. */
export function trouverVisite(f: FichierNouveautes | null, ref: string | undefined, avant: string | null = null): { visite: Visite; etapes: EtapeVisite[] } | null {
  if (!f) return null;
  const [id, etapeId] = String(ref ?? '').split('#');
  const visite = id ? f.visites?.find((v) => v.id === id) : visitePrincipale(f);
  if (!visite || !visite.etapes.length) return null;
  if (etapeId) {
    const etape = visite.etapes.find((e) => e.id === etapeId);
    return etape ? { visite, etapes: [etape] } : null;
  }
  const neuves = etapesNeuves(visite, avant);
  return { visite, etapes: neuves.length ? neuves : visite.etapes };
}

/** Les étapes apparues après la version `avant` (toutes si `avant` est inconnu). */
export function etapesNeuves(visite: Visite, avant: string | null): EtapeVisite[] {
  if (!avant || !lireVersion(avant)) return visite.etapes;
  return visite.etapes.filter((e) => !!e.depuis && comparerVersions(e.depuis, avant) > 0);
}

// ---------------------------------------------------------------------------
// Pages exclues, saisie en cours
// ---------------------------------------------------------------------------

/** « /connexion » (exact), « /public/* » (et tout ce qu'il contient) ou une RegExp. */
export function routeExclue(route: string, exclues: Array<string | RegExp> = []): boolean {
  return exclues.some((r) => {
    if (r instanceof RegExp) return r.test(route);
    if (r.endsWith('/*')) {
      const base = r.slice(0, -2);
      return route === base || route.startsWith(base + '/');
    }
    return route === r;
  });
}

// ---------------------------------------------------------------------------
// Visite : où poser la bulle, le voile troué
// ---------------------------------------------------------------------------

const borne = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Agrandit un rectangle de `m` pixels de chaque côté. */
export function gonfler(r: Rect, m: number): Rect {
  return { left: r.left - m, top: r.top - m, width: r.width + 2 * m, height: r.height + 2 * m };
}

/**
 * Pose la bulle à côté de la cible, du côté demandé s'il y a la place, sinon du côté qui en a le plus.
 * Reste toujours dans l'écran ; la flèche vise le milieu de la cible.
 */
export function placerBulle(
  cible: Rect | null,
  bulle: { width: number; height: number },
  vue: { width: number; height: number },
  cote: Cote = 'auto',
  ecart = 16,
  marge = 12,
): Place {
  const bw = bulle.width;
  const bh = bulle.height;
  const maxLeft = Math.max(marge, vue.width - bw - marge);
  const maxTop = Math.max(marge, vue.height - bh - marge);
  if (!cible) return { left: borne((vue.width - bw) / 2, marge, maxLeft), top: borne((vue.height - bh) / 2, marge, maxTop), cote: 'centre', fleche: null };

  const droiteCible = cible.left + cible.width;
  const basCible = cible.top + cible.height;
  const place = {
    bas: vue.height - basCible - ecart - marge - bh,
    haut: cible.top - ecart - marge - bh,
    droite: vue.width - droiteCible - ecart - marge - bw,
    gauche: cible.left - ecart - marge - bw,
  };
  const ordre: Array<keyof typeof place> = ['bas', 'haut', 'droite', 'gauche'];
  let choix: keyof typeof place;
  if (cote !== 'auto' && place[cote] >= 0) choix = cote;
  else choix = ordre.find((c) => place[c] >= 0) ?? (place.bas >= place.haut ? 'bas' : 'haut');

  const milieuX = cible.left + cible.width / 2;
  const milieuY = cible.top + cible.height / 2;
  let left: number;
  let top: number;
  if (choix === 'bas' || choix === 'haut') {
    left = borne(milieuX - bw / 2, marge, maxLeft);
    top = choix === 'bas' ? basCible + ecart : cible.top - ecart - bh;
    top = borne(top, marge, maxTop);
    return { left, top, cote: choix, fleche: borne(milieuX - left, 18, bw - 18) };
  }
  top = borne(milieuY - bh / 2, marge, maxTop);
  left = choix === 'droite' ? droiteCible + ecart : cible.left - ecart - bw;
  left = borne(left, marge, maxLeft);
  return { left, top, cote: choix, fleche: borne(milieuY - top, 18, bh - 18) };
}

/** Le voile de la visite : tout l'écran, troué (règle evenodd) autour de la cible, coins arrondis. */
export function cheminVoile(largeur: number, hauteur: number, trou: Rect | null, rayon = 12): string {
  const fond = `M0 0H${largeur}V${hauteur}H0Z`;
  if (!trou) return fond;
  const { left: x, top: y, width: w, height: h } = trou;
  const k = Math.max(0, Math.min(rayon, w / 2, h / 2));
  const n = (v: number) => Math.round(v * 10) / 10;
  return `${fond}M${n(x + k)} ${n(y)}H${n(x + w - k)}A${n(k)} ${n(k)} 0 0 1 ${n(x + w)} ${n(y + k)}V${n(y + h - k)}A${n(k)} ${n(k)} 0 0 1 ${n(x + w - k)} ${n(y + h)}H${n(x + k)}A${n(k)} ${n(k)} 0 0 1 ${n(x)} ${n(y + h - k)}V${n(y + k)}A${n(k)} ${n(k)} 0 0 1 ${n(x + k)} ${n(y)}Z`;
}

// ---------------------------------------------------------------------------
// File d'attente hors ligne : 5 messages au plus, gardés 7 jours
// ---------------------------------------------------------------------------

export const FILE_MAX = 5;
export const FILE_JOURS = 7;

export function purgerFile(file: EnAttente[], maintenant = Date.now()): EnAttente[] {
  const limite = maintenant - FILE_JOURS * 24 * 3600 * 1000;
  return (Array.isArray(file) ? file : []).filter((e) => e && e.corps && Date.parse(e.depuis) >= limite);
}

/** Ajoute un message (sans sa capture : trop lourde pour l'appareil) ; le plus ancien part si la file est pleine. */
export function ajouterALaFile(file: EnAttente[], corps: EnAttente['corps'], maintenant = Date.now()): EnAttente[] {
  const propre = purgerFile(file, maintenant);
  propre.push({ corps: { ...corps, capture: null }, depuis: new Date(maintenant).toISOString() });
  return propre.slice(-FILE_MAX);
}

// ---------------------------------------------------------------------------
// Mes signalements : les tickets gardés sur l'appareil, et leur état lu chez le serveur.
// Deux clés : « tickets » (numéro, date, clé, type, état : gardée à la déconnexion, pour « Tu l'avais signalé ») et
// « textes » (début du message, réponse de la console : effacée avec la session, un ordinateur peut être partagé).
// ---------------------------------------------------------------------------

export const TICKETS_MAX = 50;
export const EXTRAIT_MAX = 90;
export const REPONSE_MAX = 2000;
const NUMERO = /^[A-Z]{2,4}-\d+$/;
const ETATS: EtatTicket[] = ['recu', 'en_cours', 'regle', 'pas_retenu', 'doublon', 'ferme'];
const TYPES: TypeMessage[] = ['probleme', 'idee', 'question'];
const VERSION = /^\d+\.\d+\.\d+$/;

/** Le jour, à l'heure de l'appareil (« 2026-12-19 ») : un envoi à 20 h à Montréal n'est pas daté du lendemain. */
export function jourLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Le début du message, sur une ligne : de quoi le reconnaître, pas plus. */
export function extrait(message: string, max = EXTRAIT_MAX): string {
  const t = String(message ?? '').replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

/** Les tickets gardés, nettoyés : un format ancien ({ numero, date }) reste lisible, le reste est jeté. */
export function lireMesTickets(brut: unknown): MonTicket[] {
  if (!Array.isArray(brut)) return [];
  const sortie: MonTicket[] = [];
  for (const x of brut) {
    if (!x || typeof x !== 'object') continue;
    const t = x as Record<string, unknown>;
    if (typeof t.numero !== 'string' || !NUMERO.test(t.numero) || sortie.some((y) => y.numero === t.numero)) continue;
    const propre: MonTicket = { numero: t.numero, date: typeof t.date === 'string' ? t.date.slice(0, 10) : '' };
    if (typeof t.cle === 'string' && t.cle.length <= 80) propre.cle = t.cle;
    if (TYPES.includes(t.type as TypeMessage)) propre.type = t.type as TypeMessage;
    if (ETATS.includes(t.etat as EtatTicket)) propre.etat = t.etat as EtatTicket;
    if (typeof t.version === 'string' && VERSION.test(t.version)) propre.version = t.version;
    if (typeof t.doublon === 'string' && NUMERO.test(t.doublon)) propre.doublon = t.doublon;
    if (t.change === true) propre.change = true;
    sortie.push(propre);
  }
  return sortie.slice(-TICKETS_MAX);
}

/** Les textes gardés (par numéro), nettoyés. */
export function lireTextes(brut: unknown): TextesTickets {
  const sortie: TextesTickets = {};
  if (!brut || typeof brut !== 'object' || Array.isArray(brut)) return sortie;
  for (const [numero, v] of Object.entries(brut as Record<string, unknown>).slice(-TICKETS_MAX)) {
    if (!NUMERO.test(numero) || !v || typeof v !== 'object') continue;
    const x = v as Record<string, unknown>;
    const t: { extrait?: string; reponse?: string } = {};
    if (typeof x.extrait === 'string' && x.extrait.trim()) t.extrait = extrait(x.extrait);
    if (typeof x.reponse === 'string' && x.reponse.trim()) t.reponse = x.reponse.trim().slice(0, REPONSE_MAX);
    if (t.extrait || t.reponse) sortie[numero] = t;
  }
  return sortie;
}

/** Ajoute le ticket qui vient d'être reçu (une seule fois par numéro), avec sa clé : c'est elle qui ouvre son état. */
export function noterTicket(liste: MonTicket[], numero: string, corps: Pick<Message, 'cle' | 'type'> | null, maintenant = Date.now()): MonTicket[] {
  const propre = lireMesTickets(liste);
  if (!NUMERO.test(numero) || propre.some((x) => x.numero === numero)) return propre;
  const t: MonTicket = { numero, date: jourLocal(maintenant), etat: 'recu' };
  if (corps) {
    t.cle = corps.cle;
    t.type = corps.type;
  }
  propre.push(t);
  return propre.slice(-TICKETS_MAX);
}

/** Garde le début du message d'un ticket, à part (effacé avec la session). */
export function noterTexte(textes: TextesTickets, numero: string, message: string): TextesTickets {
  const propre = lireTextes(textes);
  if (NUMERO.test(numero) && message.trim()) propre[numero] = { ...propre[numero], extrait: extrait(message) };
  return lireTextes(propre);
}

/** Ce que l'on demande au serveur : le numéro et la clé de chaque ticket qui en a une. Jamais un texte. */
export function demandeEtats(app: string, liste: MonTicket[]): { app: string; etat: Array<{ numero: string; cle: string }> } | null {
  const etat = lireMesTickets(liste).filter((t) => t.cle).map((t) => ({ numero: t.numero, cle: t.cle as string }));
  return etat.length ? { app, etat } : null;
}

/**
 * Applique la réponse du serveur ({ tickets: [{ numero, statut, version?, doublon?, reponse? }] }) aux tickets DEMANDÉS
 * (`demandes`) : chacun prend son état ; un ticket demandé que le serveur ne rend pas n'existe plus chez lui (« ferme »,
 * et ses textes s'effacent). Un ticket noté pendant la demande n'est pas touché. Rend null si la réponse est illisible
 * (on garde les derniers états connus). Un état ou une réponse qui change est marqué « change » jusqu'à l'ouverture.
 */
export function appliquerEtats(liste: MonTicket[], textes: TextesTickets, reponse: unknown, demandes: readonly string[]): { tickets: MonTicket[]; textes: TextesTickets } | null {
  const lignes = (reponse as { tickets?: unknown } | null)?.tickets;
  if (!Array.isArray(lignes)) return null;
  const demande = new Set(demandes);
  const lus = new Map<string, { etat: EtatTicket; version?: string; doublon?: string; reponse?: string }>();
  for (const x of lignes) {
    const r = (x ?? {}) as Record<string, unknown>;
    if (typeof r.numero !== 'string' || !demande.has(r.numero) || !ETATS.includes(r.statut as EtatTicket) || r.statut === 'ferme') continue;
    lus.set(r.numero, {
      etat: r.statut as EtatTicket,
      ...(typeof r.version === 'string' && VERSION.test(r.version) ? { version: r.version } : {}),
      ...(typeof r.doublon === 'string' && NUMERO.test(r.doublon) ? { doublon: r.doublon } : {}),
      ...(typeof r.reponse === 'string' && r.reponse.trim() ? { reponse: r.reponse.trim().slice(0, REPONSE_MAX) } : {}),
    });
  }
  const sortieTextes = lireTextes(textes);
  const tickets = lireMesTickets(liste).map((t) => {
    if (!t.cle || !demande.has(t.numero)) return t;
    const lu = lus.get(t.numero) ?? { etat: 'ferme' as EtatTicket };
    const suivant: MonTicket = { ...t, etat: lu.etat };
    delete suivant.version;
    delete suivant.doublon;
    if (lu.version) suivant.version = lu.version;
    if (lu.doublon) suivant.doublon = lu.doublon;
    const avantReponse = sortieTextes[t.numero]?.reponse;
    if ((t.etat ?? 'recu') !== lu.etat || (lu.etat === 'regle' && t.version !== lu.version) || (!!lu.reponse && lu.reponse !== avantReponse)) suivant.change = true;
    if (lu.etat === 'ferme') delete sortieTextes[t.numero];
    else {
      const tx = { ...sortieTextes[t.numero] };
      if (lu.reponse) tx.reponse = lu.reponse;
      else delete tx.reponse;
      if (tx.extrait || tx.reponse) sortieTextes[t.numero] = tx;
      else delete sortieTextes[t.numero];
    }
    return suivant;
  });
  return { tickets, textes: sortieTextes };
}

/** Les lignes de la liste, de la plus récente à la plus ancienne : d'abord ce qui attend le réseau, puis les tickets. */
export function lignesSignalements(liste: MonTicket[], textes: TextesTickets, file: EnAttente[], versionApp: string, maintenant = Date.now()): LigneSignalement[] {
  const tx = lireTextes(textes);
  const attente: LigneSignalement[] = purgerFile(file, maintenant).reverse().map((e) => ({
    numero: null,
    date: jourLocal(Date.parse(e.depuis)),
    type: TYPES.includes(e.corps.type) ? e.corps.type : null,
    extrait: extrait(e.corps.message),
    etat: 'attente',
  }));
  const tickets: LigneSignalement[] = lireMesTickets(liste).reverse().map((t) => {
    const x = tx[t.numero];
    return {
      numero: t.numero,
      date: t.date,
      type: t.type ?? null,
      extrait: x?.extrait ?? '',
      // Gardé avant « Mes signalements » (sans clé) : on sait seulement qu'il est parti.
      etat: t.etat ?? (t.cle ? 'recu' : 'envoye'),
      ...(t.version ? { version: t.version, dansTaVersion: comparerVersions(t.version, versionApp) <= 0 } : {}),
      ...(t.doublon ? { doublon: t.doublon } : {}),
      ...(x?.reponse ? { reponse: x.reponse } : {}),
      ...(t.change ? { change: true } : {}),
    };
  });
  return [...attente, ...tickets];
}

/** Combien de tickets ont changé d'état depuis la dernière ouverture de la liste (la pastille du menu). */
export function etatsChanges(liste: MonTicket[]): number {
  return lireMesTickets(liste).filter((t) => t.change).length;
}

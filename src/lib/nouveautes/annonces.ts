// Module « nouveautes » : la bannière d'annonce en haut de l'app (mise à jour prévue, panne, message), écrite dans la
// console du portail. L'app glisse vers le bas, le message vit derrière elle ; réduite, elle devient une pastille.
// Indépendant du reste du module : une page publique peut n'avoir que lui (voir references/annonces.md).
// Les annonces viennent du serveur ; les phrases, elles, se calculent ici, à partir du début et de la fin.
// Une source muette ne casse rien : l'app continue, et la dernière annonce reçue reste jusqu'à sa fin.

import { el, mouvementReduit } from './dom.ts';

export type GenreAnnonce = 'maj' | 'panne' | 'mot';
export type EtapePanne = 'cherche' | 'repare' | 'regle';
export type MomentAnnonce = 'avant' | 'bientot' | 'pendant' | 'apres' | 'cherche' | 'repare' | 'regle' | 'mot';
export type LangueAnnonce = 'fr' | 'en';
export type IconeAnnonce = 'cle' | 'minuteur' | 'coche' | 'loupe' | 'marteau' | 'bulle' | 'haut' | 'croix';

export interface Annonce {
  id: string;
  genre: GenreAnnonce;
  message: string;
  debut: string;
  /** Une panne n'a pas de fin connue. */
  fin: string | null;
  etape: EtapePanne | null;
  regle_le: string | null;
}

/** Ce que la bannière dit à un instant donné. */
export interface DitAnnonce {
  moment: MomentAnnonce;
  icone: IconeAnnonce;
  titre: string;
  /** Le titre sur un téléphone (une seule ligne). */
  titreCourt: string;
  message: string;
  /** « dans 2 jours », « encore 12 min » ; vide s'il n'y a rien à compter. */
  temps: string;
  /** Le même temps, sans « dans » ni « encore » : pour la pastille. */
  pastille: string;
  /** L'anneau, de 0 à 1. */
  part: number;
  /** « Voir ce qui a changé » a du sens maintenant. */
  nouveautes: boolean;
  /** « pastille » : se réduit ; « fermer » : s'en va ; null : reste (ça compte maintenant). */
  rangement: 'pastille' | 'fermer' | null;
}

const MIN = 60_000, HEURE = 60 * MIN, JOUR = 24 * HEURE;
/** « C'est de retour » et « C'est réglé » restent une heure. */
const APRES = HEURE;
const NB = ' ';

// ---------------------------------------------------------------- Les mots
/** La fin tombe : le jour même (minuit compris), la nuit qui vient (avant 5 h), ou demain. */
type QuandRetour = 'soir' | 'nuit' | 'demain';
const MOTS = {
  fr: {
    etiquette: 'Annonce', reduire: 'Réduire l’annonce', fermer: 'Fermer l’annonce', rouvrir: (t: string) => `Rouvrir l’annonce : ${t}`,
    voir: 'Voir ce qui a changé', voirCourt: 'Voir',
    avant: (quand: string, de: string, a: string) => `Mise à jour ${quand}, de ${de} à ${a}.`,
    avantCourt: (quand: string, de: string) => `Mise à jour ${quand} à ${de}.`,
    bientot: (de: string) => `Mise à jour à ${de}.`, bientotMot: 'Dernières minutes pour enregistrer.',
    pendant: 'Mise à jour en cours.', retour: (a: string, quand: QuandRetour) => `Retour prévu ${{ soir: '', nuit: 'cette nuit ', demain: 'demain ' }[quand]}à ${a}.`,
    apres: 'C’est de retour.', apresMot: 'La mise à jour est finie.',
    cherche: 'Un problème en ce moment.', repare: 'On sait ce que c’est.', repareMot: 'La réparation est en cours.',
    regle: 'C’est réglé.', regleMot: 'Tout marche de nouveau.',
    dans: (t: string) => `dans ${t}`, encore: (t: string) => `encore ${t}`, depuis: (t: string) => `depuis ${t}`,
    message: 'Message', deRetour: 'De retour', demain: 'demain', jours: 'jours', minuit: 'minuit',
    partie: ['cette nuit', 'ce matin', 'cet après-midi', 'ce soir'],
  },
  en: {
    etiquette: 'Announcement', reduire: 'Minimize the announcement', fermer: 'Close the announcement', rouvrir: (t: string) => `Reopen the announcement: ${t}`,
    voir: 'See what changed', voirCourt: 'See',
    avant: (quand: string, de: string, a: string) => `Update ${quand}, ${de} to ${a}.`,
    avantCourt: (quand: string, de: string) => `Update ${quand} at ${de}.`,
    bientot: (de: string) => `Update at ${de}.`, bientotMot: 'Last minutes to save your work.',
    pendant: 'Update in progress.', retour: (a: string, quand: QuandRetour) => `Back ${quand === 'demain' ? 'tomorrow ' : ''}at ${a}.`,
    apres: 'We’re back.', apresMot: 'The update is done.',
    cherche: 'There’s a problem right now.', repare: 'We found the cause.', repareMot: 'The fix is under way.',
    regle: 'It’s fixed.', regleMot: 'Everything works again.',
    dans: (t: string) => `in ${t}`, encore: (t: string) => `${t} left`, depuis: (t: string) => `for ${t}`,
    message: 'Message', deRetour: 'Back', demain: 'tomorrow', jours: 'days', minuit: 'midnight',
    partie: ['tonight', 'this morning', 'this afternoon', 'this evening'],
  },
};
export type MotsAnnonce = (typeof MOTS)['fr'];
const motsDe = (langue: LangueAnnonce, plus?: Partial<MotsAnnonce>): MotsAnnonce => ({ ...MOTS[langue], ...plus });

/** « 20 h », « 20 h 30 », « minuit » ; « 8 pm », « 8:30 pm », « midnight ». */
export function heureDite(d: Date, langue: LangueAnnonce = 'fr'): string {
  const h = d.getHours(), m = d.getMinutes();
  if (!h && !m) return MOTS[langue].minuit;
  if (langue === 'en') return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${NB}${h < 12 ? 'am' : 'pm'}`;
  return `${h}${NB}h${m ? `${NB}${String(m).padStart(2, '0')}` : ''}`;
}

/** Une durée courte : « 2 jours », « 1 j 5 h », « 3 h 05 », « 12 min ». Jamais « 0 min ». */
export function dureeDite(ms: number, langue: LangueAnnonce = 'fr'): string {
  const m = Math.max(1, Math.round(ms / MIN));
  if (m >= 2880) return `${Math.round(m / 1440)}${NB}${MOTS[langue].jours}`;
  if (m >= 1440) {
    const h = Math.floor((m - 1440) / 60);
    return `1${NB}${langue === 'en' ? 'd' : 'j'}${h ? `${NB}${h}${NB}h` : ''}`;
  }
  if (m >= 60) return `${Math.floor(m / 60)}${NB}h${m % 60 ? `${NB}${String(m % 60).padStart(2, '0')}` : ''}`;
  return `${m}${NB}min`;
}

/** Combien de minuits entre deux instants, à l'heure de l'appareil (le changement d'heure ne décale rien). */
const joursEntre = (a: Date, b: Date) =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / JOUR);

/** « ce soir », « demain », « jeudi », « jeudi 25 décembre ». */
export function jourDit(d: Date, maintenant: Date, langue: LangueAnnonce = 'fr'): string {
  const n = joursEntre(maintenant, d), m = MOTS[langue];
  if (n <= 0) {
    const h = d.getHours();
    return m.partie[h < 5 ? 0 : h < 12 ? 1 : h < 17 ? 2 : 3]!;
  }
  if (n === 1) return m.demain;
  const f = new Intl.DateTimeFormat(langue === 'en' ? 'en-CA' : 'fr-CA', n < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  return langue === 'en' ? `on ${f}` : f;
}

// ---------------------------------------------------------------- Le moment
/** Où en est une annonce ; null : elle ne s'affiche pas (pas encore, ou plus). */
export function momentDe(a: Annonce, t: number): MomentAnnonce | null {
  const debut = Date.parse(a.debut), fin = a.fin ? Date.parse(a.fin) : NaN;
  if (a.genre === 'panne') {
    if (a.etape !== 'regle') return a.etape ?? 'cherche';
    return t < Date.parse(a.regle_le ?? a.debut) + APRES ? 'regle' : null;
  }
  if (a.genre === 'mot') return t >= debut && t < fin ? 'mot' : null;
  if (t < debut - HEURE) return 'avant';
  if (t < debut) return 'bientot';
  if (t < fin) return 'pendant';
  return t < fin + APRES ? 'apres' : null;
}

/** Tout ce que la bannière dit à l'instant t ; null : rien à dire. */
export function direAnnonce(a: Annonce, t: number, langue: LangueAnnonce = 'fr', plus?: Partial<MotsAnnonce>): DitAnnonce | null {
  const moment = momentDe(a, t), m = motsDe(langue, plus);
  if (!moment) return null;
  const debut = new Date(a.debut), fin = new Date(a.fin ?? a.debut), ici = new Date(t);
  const duree = (ms: number) => dureeDite(ms, langue), h = (d: Date) => heureDite(d, langue);
  const base = { moment, message: a.message, temps: '', pastille: m.message, part: 1, nouveautes: false, rangement: null };
  const avec = (icone: IconeAnnonce, titre: string, reste: Partial<DitAnnonce> = {}): DitAnnonce => ({ ...base, icone, titre, titreCourt: titre, ...reste });
  switch (moment) {
    case 'mot':
      return avec('bulle', '', { rangement: 'pastille' });
    case 'cherche':
    case 'repare': {
      const d = duree(t - debut.getTime()), x = { temps: m.depuis(d), pastille: d };
      return moment === 'cherche' ? avec('loupe', m.cherche, { ...x, part: 0.25 }) : avec('marteau', m.repare, { ...x, message: m.repareMot, part: 0.7 });
    }
    case 'regle':
      return avec('coche', m.regle, { message: m.regleMot, pastille: m.deRetour, rangement: 'fermer' });
    case 'avant': {
      // Deux jours et plus : en jours du calendrier, comme on compte (mercredi à 4 h, « vendredi » est « dans 2 jours »).
      const reste = debut.getTime() - t, d = reste >= 2 * JOUR ? `${joursEntre(ici, debut)}${NB}${m.jours}` : duree(reste), quand = jourDit(debut, ici, langue);
      return avec('cle', m.avant(quand, h(debut), h(fin)), { titreCourt: m.avantCourt(quand, h(debut)), temps: m.dans(d), pastille: d, part: Math.max(0.06, 1 - reste / (60 * HEURE)), rangement: 'pastille' });
    }
    case 'bientot': {
      const reste = debut.getTime() - t, d = duree(reste);
      return avec('minuteur', m.bientot(h(debut)), { message: m.bientotMot, temps: m.dans(d), pastille: d, part: reste / HEURE });
    }
    case 'pendant': {
      const d = duree(fin.getTime() - t);
      // Minuit finit la soirée même : « demain à minuit » ferait attendre un jour de trop.
      const quand = joursEntre(ici, new Date(fin.getTime() - 1)) < 1 ? 'soir' : fin.getHours() < 5 ? 'nuit' : 'demain';
      return avec('cle', m.pendant, { message: m.retour(h(fin), quand), temps: m.encore(d), pastille: d, part: (t - debut.getTime()) / (fin.getTime() - debut.getTime()) });
    }
    case 'apres':
      return avec('coche', m.apres, { message: m.apresMot, pastille: m.deRetour, nouveautes: true, rangement: 'fermer' });
  }
}

// Une seule bannière à la fois : ce qui presse le plus. Une mise à jour à plus d'un jour laisse passer un message (sinon
// il resterait caché des jours) ; une annonce déjà réduite laisse passer celle que la personne n'a pas encore rangée.
const ORDRE: MomentAnnonce[] = ['cherche', 'repare', 'pendant', 'bientot', 'regle', 'apres', 'avant', 'mot'];
/** L'annonce à montrer maintenant, parmi celles reçues (fermees, reduites : le choix de la personne, « id|moment »). */
export function choisirAnnonce(l: readonly Annonce[], t: number, fermees: readonly string[] = [], reduites: readonly string[] = []): Annonce | null {
  const rang = (a: Annonce) => {
    const m = momentDe(a, t), k = `${a.id}|${m}`;
    if (!m || fermees.includes(k)) return 99;
    return ORDRE.indexOf(m) + (m === 'avant' && Date.parse(a.debut) - t > JOUR ? 10 : 0) + (reduites.includes(k) ? 20 : 0);
  };
  return l.filter((a) => rang(a) < 99).sort((a, b) => rang(a) - rang(b) || Date.parse(a.debut) - Date.parse(b.debut) || (a.id < b.id ? -1 : 1))[0] ?? null;
}

/** Ce que le serveur a rendu : une annonce mal formée est laissée de côté, jamais affichée de travers. */
export function annoncesValides(v: unknown): Annonce[] | null {
  const l = (v as { annonces?: unknown } | null)?.annonces;
  if (!Array.isArray(l)) return null;
  const date = (x: unknown) => typeof x === 'string' && Number.isFinite(Date.parse(x));
  return l
    .slice(0, 20)
    .filter((a): a is Annonce => {
      if (!a || typeof a !== 'object' || typeof a.id !== 'string' || typeof a.message !== 'string' || !date(a.debut)) return false;
      if (a.genre === 'panne') return ['cherche', 'repare', 'regle'].includes(a.etape) && (a.etape !== 'regle' || date(a.regle_le));
      return (a.genre === 'maj' || a.genre === 'mot') && date(a.fin) && Date.parse(a.fin) > Date.parse(a.debut);
    })
    .map((a) => ({ ...a, message: a.message.slice(0, 120) }));
}

// ---------------------------------------------------------------- Les icônes (famille Lucide, MIT)
export const FORMES_ANNONCE: Record<IconeAnnonce, string[]> = {
  cle: ['M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z'],
  minuteur: ['M10 2h4', 'M12 14l3-3', 'M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0z'],
  coche: ['M20 6 9 17l-5-5'],
  loupe: ['M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z', 'm21 21-4.3-4.3'],
  marteau: ['m15 12-8.4 8.4a2.1 2.1 0 1 1-3-3L12 9', 'm18 15 4-4', 'm21.5 11.5-1.9-1.9a2 2 0 0 1-.6-1.4V7l-2.3-2.3a6 6 0 0 0-4.2-1.7H9l.9.8A6.2 6.2 0 0 1 12 8.4V10l2 2h1.2a2 2 0 0 1 1.4.6l1.9 1.9'],
  bulle: ['M7.9 20A9 9 0 1 0 4 16.1L2 22Z'],
  haut: ['m18 15-6-6-6 6'],
  croix: ['M18 6 6 18', 'm6 6 12 12'],
};
const SVG = 'http://www.w3.org/2000/svg';

function dessin(nom: IconeAnnonce): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', 'nv-ban-i');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  for (const d of FORMES_ANNONCE[nom]) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    s.append(p);
  }
  return s;
}

function anneau(): SVGSVGElement {
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('class', 'nv-ban-cercle');
  s.setAttribute('viewBox', '0 0 36 36');
  s.setAttribute('aria-hidden', 'true');
  for (const arc of [false, true]) {
    const c = document.createElementNS(SVG, 'circle');
    for (const [k, v] of Object.entries({ cx: 18, cy: 18, r: 16, pathLength: 100 })) c.setAttribute(k, String(v));
    if (arc) c.setAttribute('class', 'nv-ban-arc');
    s.append(c);
  }
  return s;
}

// ---------------------------------------------------------------- La bannière dans l'app
export interface OptionsAnnonces {
  /** Le préfixe de la mémoire de l'appareil, le même que pour les nouveautés (« cap »). */
  app: string;
  /** L'adresse de la fonction « annonces », sans paramètre. */
  url: string;
  /** L'endroit visé dans la console, s'il n'a pas le nom de l'app (« clientes » pour la page publique du salon). */
  cible?: string;
  langue?: () => LangueAnnonce;
  textes?: Partial<MotsAnnonce>;
  /** Ouvre les nouveautés de l'app, après une mise à jour. Sans lui, le bouton n'apparaît pas. */
  voir?: () => void;
  /** Où poser la pastille : un élément vide de l'en-tête ; « ligne » : sa propre petite ligne au-dessus de l'app (au téléphone,
   *  quand l'en-tête est plein) ; sinon, en haut au milieu, par-dessus l'app. */
  pastille?: () => Element | 'ligne' | null;
  /** L'heure, pour les essais. */
  heure?: () => number;
}
export interface Annonces {
  relire(): Promise<void>;
  /** Redire les mots tout de suite (la langue a changé). */
  repeindre(): void;
  arreter(): void;
}

interface Memoire {
  liste: Annonce[];
  /** Quand la source a répondu pour la dernière fois, à l'heure de l'appareil. */
  lu: number;
  ecart: number;
  reduites: string[];
  fermees: string[];
}

/** La hauteur de la ligne d'une annonce réduite (voir « pastille »), en px. */
const LIGNE = 30;

export function demarrerAnnonces(o: OptionsAnnonces): Annonces {
  const racine = document.documentElement, heure = o.heure ?? Date.now, cible = o.cible ?? o.app;
  // Une clé par endroit : la page des clientes et l'espace du salon partagent la même adresse, pas la même annonce.
  const cle = `${o.app}.nv.annonces${o.cible && o.cible !== o.app ? `.${o.cible}` : ''}`;
  const memoire: Memoire = { liste: [], lu: 0, ecart: 0, reduites: [], fermees: [] };
  const chaines = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-20) : []);
  try {
    const m = JSON.parse(localStorage.getItem(cle) ?? 'null') as Partial<Memoire> | null;
    if (m) {
      memoire.liste = annoncesValides({ annonces: m.liste }) ?? [];
      if (typeof m.lu === 'number' && Number.isFinite(m.lu)) memoire.lu = m.lu;
      if (typeof m.ecart === 'number' && Number.isFinite(m.ecart)) memoire.ecart = m.ecart;
      memoire.reduites = chaines(m.reduites);
      memoire.fermees = chaines(m.fermees);
    }
  } catch {
    /* mémoire illisible ou refusée : on repart de rien */
  }
  const garder = () => {
    try {
      localStorage.setItem(cle, JSON.stringify(memoire));
    } catch {
      /* la page suffit */
    }
  };

  // Les pièces, faites une fois ; seuls les mots changent ensuite.
  const icone = el('span', { classe: 'nv-ban-rond' }), titre = el('b'), mot = el('span', { classe: 'nv-ban-mot' });
  const temps = el('span', { classe: 'nv-ban-temps' });
  const acte = el('button', { classe: 'nv-ban-acte', attrs: { type: 'button' } });
  const ranger = el('button', { classe: 'nv-ban-ranger', attrs: { type: 'button' } });
  const bande = el('div', { classe: 'nv-ban' }, icone, el('p', {}, titre, ' ', mot), temps, acte, ranger);
  const zone = el('section', { classe: 'nv-annonce' }, bande, el('i', { classe: 'nv-ban-bord', attrs: { 'aria-hidden': 'true' } }));
  const pastilleMot = el('em'), pastille = el('button', { classe: 'nv-ban-pastille', attrs: { type: 'button' } }, anneau(), pastilleMot);
  const dite = el('div', { classe: 'nv-ban-dite', attrs: { role: 'status' } });

  let montree: { cle: string; ouverte: boolean; rangement: DitAnnonce['rangement'] } | null = null;
  let arrete = false, prete = false, muette = false, derniere = 0;
  let lecture: Promise<void> | null = null;
  let parole: ReturnType<typeof setTimeout> | undefined;

  const t = () => heure() + memoire.ecart;
  // Une panne n'a pas de fin : celle de la mémoire ne se redit que si on vient de la lire (elle est peut-être réglée depuis
  // des jours). Déjà à l'écran, ou source muette : elle reste, six heures au plus.
  const croire = (a: Annonce) => {
    if (a.genre !== 'panne' || a.etape === 'regle') return true;
    const age = Math.abs(heure() - memoire.lu);
    return age < 10 * MIN || (age < 6 * HEURE && (muette || !!montree?.cle.startsWith(`${a.id}|`)));
  };
  const poser = (px: number) => racine.style.setProperty('--nv-ban', `${px}px`);
  const taille = new ResizeObserver(() => {
    if (montree?.ouverte) poser(bande.offsetHeight);
  });
  taille.observe(bande);

  function peindre() {
    if (arrete) return;
    const langue = o.langue?.() ?? 'fr', m = motsDe(langue, o.textes), ici = t();
    const a = choisirAnnonce(memoire.liste.filter(croire), ici, memoire.fermees, memoire.reduites), d = a && direAnnonce(a, ici, langue, o.textes);
    if (!a || !d) {
      if (!montree) return;
      montree = null;
      zone.inert = true;
      racine.classList.remove('nv-ban-la');
      poser(0);
      pastille.remove();
      clearTimeout(parole);
      dite.textContent = '';
      return;
    }
    const k = `${a.id}|${d.moment}`, ouverte = d.rangement !== 'pastille' || !memoire.reduites.includes(k), neuve = montree?.cle !== k;
    const arrive = !zone.isConnected;
    if (arrive) document.body.prepend(zone, dite);
    for (const x of [zone, pastille]) {
      x.dataset.moment = d.moment;
      x.style.setProperty('--nv-ban-part', d.part.toFixed(4));
    }
    zone.setAttribute('aria-label', m.etiquette);
    if (neuve) {
      icone.replaceChildren(anneau(), dessin(d.icone));
      ranger.replaceChildren(dessin(d.rangement === 'fermer' ? 'croix' : 'haut'));
    }
    // Le titre long et le court (téléphone) vivent ensemble : la feuille de style montre le bon.
    titre.replaceChildren(
      ...(d.titre === d.titreCourt
        ? [d.titre]
        : [el('span', { classe: 'nv-ban-long', texte: d.titre }), el('span', { classe: 'nv-ban-court', texte: d.titreCourt })]),
    );
    titre.hidden = !d.titre;
    mot.textContent = d.message;
    temps.textContent = d.temps;
    temps.hidden = !d.temps;
    acte.hidden = !(d.nouveautes && o.voir);
    acte.replaceChildren(el('span', { classe: 'nv-ban-long', texte: m.voir }), el('span', { classe: 'nv-ban-court', texte: m.voirCourt }));
    ranger.hidden = !d.rangement;
    ranger.setAttribute('aria-label', d.rangement === 'fermer' ? m.fermer : m.reduire);
    pastilleMot.textContent = d.pastille;
    pastille.setAttribute('aria-label', m.rouvrir(`${d.titre || d.message} ${d.temps}`.trim()));

    // Une annonce déjà en mémoire est là dès l'ouverture, sans bouger l'app ; une nouvelle arrive en glissant.
    racine.classList.toggle('nv-ban-vite', !prete || mouvementReduit());
    if (arrive) void zone.offsetHeight; // le point de départ du glissement
    racine.classList.toggle('nv-ban-la', ouverte);
    zone.inert = !ouverte;
    const ou = ouverte ? null : (o.pastille?.() ?? null);
    poser(ouverte ? bande.offsetHeight : ou === 'ligne' ? LIGNE : 0);
    if (ouverte) pastille.remove();
    else {
      const parent = ou instanceof Element ? ou : document.body;
      pastille.classList.toggle('nv-ban-libre', !ou);
      pastille.classList.toggle('nv-ban-ligne', ou === 'ligne');
      if (pastille.parentElement !== parent) parent.append(pastille);
    }
    // Lu à voix haute une fois par étape, pas à chaque minute. Un instant après la zone : un lecteur d'écran ne lit que ce
    // qui change dans une zone qu'il connaît déjà.
    if (neuve) {
      clearTimeout(parole);
      parole = setTimeout(() => {
        dite.textContent = `${d.titre} ${d.message}`.trim();
      }, 250);
    }
    montree = { cle: k, ouverte, rangement: d.rangement };
  }

  const changer = (liste: 'reduites' | 'fermees', k: string, oui: boolean) => {
    memoire[liste] = [...memoire[liste].filter((x) => x !== k), ...(oui ? [k] : [])].slice(-20);
    garder();
    peindre();
  };
  ranger.addEventListener('click', () => {
    if (!montree?.rangement) return;
    const reduit = montree.rangement === 'pastille';
    changer(reduit ? 'reduites' : 'fermees', montree.cle, true);
    if (reduit) pastille.focus({ preventScroll: true });
  });
  pastille.addEventListener('click', () => {
    if (!montree) return;
    changer('reduites', montree.cle, false);
    ranger.focus({ preventScroll: true });
  });
  acte.addEventListener('click', () => {
    if (montree) changer('fermees', montree.cle, true);
    o.voir?.();
  });

  async function lire() {
    let ok = false;
    try {
      const u = new URL(o.url, location.href);
      u.searchParams.set('app', cible);
      const avant = heure();
      const r = await fetch(u, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const j = r.ok ? ((await r.json()) as { maintenant?: string }) : null;
      const liste = annoncesValides(j);
      if (!liste || arrete) return;
      // L'horloge de l'appareil : corrigée seulement si elle se trompe de plus d'une minute.
      const ecart = Date.parse(j?.maintenant ?? '') - (avant + heure()) / 2;
      memoire.ecart = Math.abs(ecart) > MIN ? Math.round(ecart) : 0;
      memoire.liste = liste;
      memoire.lu = heure();
      ok = true;
      garder();
    } catch {
      /* source muette : rien ne change */
    } finally {
      muette = !ok;
    }
  }
  function relire(): Promise<void> {
    if (arrete) return Promise.resolve();
    derniere = Date.now();
    lecture ??= lire().then(() => {
      lecture = null;
      prete = true;
      peindre();
    });
    return lecture;
  }

  // Le temps passe (15 s), et la source se relit aux 5 min, ou à la minute quand ça compte ; jamais onglet caché.
  const battre = () => {
    if (document.visibilityState !== 'visible') return;
    peindre();
    const presse = !!montree && montree.rangement === null;
    if (Date.now() - derniere > (presse ? MIN : 5 * MIN)) void relire();
  };
  const revenir = () => {
    if (document.visibilityState !== 'visible') return;
    peindre();
    if (Date.now() - derniere > 30_000) void relire();
  };
  // Réduite ou fermée dans un autre onglet : ici aussi.
  const ailleurs = (e: StorageEvent) => {
    if (e.key !== cle || !e.newValue) return;
    try {
      const m = JSON.parse(e.newValue) as Partial<Memoire>;
      memoire.reduites = chaines(m.reduites);
      memoire.fermees = chaines(m.fermees);
      peindre();
    } catch {
      /* rien */
    }
  };
  // Le téléphone tourne, la fenêtre change : la pastille change de place avec l'en-tête.
  const tourner = () => {
    if (montree && !montree.ouverte) peindre();
  };
  peindre();
  void relire();
  const minuterie = setInterval(battre, 15_000);
  document.addEventListener('visibilitychange', revenir);
  addEventListener('online', revenir);
  addEventListener('storage', ailleurs);
  addEventListener('resize', tourner);

  return {
    relire,
    repeindre: peindre,
    arreter() {
      arrete = true;
      clearInterval(minuterie);
      clearTimeout(parole);
      taille.disconnect();
      document.removeEventListener('visibilitychange', revenir);
      removeEventListener('online', revenir);
      removeEventListener('storage', ailleurs);
      removeEventListener('resize', tourner);
      zone.remove();
      dite.remove();
      pastille.remove();
      racine.classList.remove('nv-ban-la', 'nv-ban-vite');
      racine.style.removeProperty('--nv-ban');
    },
  };
}

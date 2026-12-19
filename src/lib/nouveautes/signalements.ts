// Module « nouveautes » : « Mes signalements ». Les tickets envoyés depuis cet appareil, et où ils en sont.
// L'état se lit chez le serveur des tickets avec la clé de chaque envoi (la preuve que c'est bien le sien) : personne ne
// lit l'état d'un ticket qu'il n'a pas envoyé. Le début du message ne quitte jamais l'appareil.

import type { ContexteUI, EnAttente, LigneSignalement, OptionsSignaler, TypeMessage } from './types.ts';
import type { Stockage } from './stockage.ts';
import { appliquerEtats, demandeEtats, lignesSignalements, lireMesTickets, lireTextes } from './logique.ts';
import { EVENEMENT_TICKETS } from './signaler.ts';
import { dateLisible } from './textes.ts';
import { dialogue, el, icone } from './dom.ts';

export interface OptionsMes {
  app: string;
  version: string;
  signaler: OptionsSignaler;
  stockage: Stockage;
  surSignaler: () => void;
  surFermer?: () => void;
}

/** ok ; rien (aucun ticket à demander) ; reseau (pas de réponse) ; serveur (réponse en erreur ou illisible). */
export type ResultatEtats = 'ok' | 'rien' | 'reseau' | 'serveur';

const lireTickets = (s: Stockage) => lireMesTickets(s.lire<unknown>('tickets', []));
const lireTx = (s: Stockage) => lireTextes(s.lire<unknown>('textes', {}));

// Par app : deux modules dans une même page ne partagent ni leur demande ni leur horloge.
const enCours = new Map<string, Promise<ResultatEtats>>();
const prochaine = new Map<string, number>();
const APRES_SUCCES = 15 * 60 * 1000;
const APRES_ECHEC = 2 * 60 * 1000;

/**
 * Demande au serveur l'état des tickets gardés (8 s au plus) et le garde sur l'appareil. Deux appels rapprochés
 * partagent la même demande. Après un succès, l'approche du bouton n'en refait pas avant 15 minutes ; après un échec,
 * pas avant 2 minutes (un serveur en panne n'est pas relancé à chaque survol).
 */
export function rafraichirEtats(url: string, app: string, s: Stockage): Promise<ResultatEtats> {
  const deja = enCours.get(app);
  if (deja) return deja;
  const p = (async (): Promise<ResultatEtats> => {
    const demande = demandeEtats(app, lireTickets(s));
    if (!demande) return 'rien';
    let r: Response;
    try {
      r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(demande),
        credentials: 'omit',
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return 'reseau';
    }
    try {
      if (!r.ok) return 'serveur';
      // Relu après la réponse : un ticket noté pendant la demande n'était pas demandé, il n'est pas touché.
      const suite = appliquerEtats(lireTickets(s), lireTx(s), await r.json(), demande.etat.map((x) => x.numero));
      if (!suite) return 'serveur';
      s.ecrire('tickets', suite.tickets);
      s.ecrire('textes', suite.textes);
      return 'ok';
    } catch {
      return 'serveur';
    }
  })()
    .then((resultat) => {
      prochaine.set(app, Date.now() + (resultat === 'ok' || resultat === 'rien' ? APRES_SUCCES : APRES_ECHEC));
      return resultat;
    })
    .finally(() => {
      enCours.delete(app);
    });
  enCours.set(app, p);
  return p;
}

/** À l'approche du bouton d'aide : seulement si le délai est passé. */
export function rafraichirSiVieux(url: string, app: string, s: Stockage): Promise<ResultatEtats> | null {
  if (Date.now() < (prochaine.get(app) ?? 0)) return null;
  return rafraichirEtats(url, app, s);
}

const ICONES: Record<TypeMessage, 'bogue' | 'idee' | 'question'> = { probleme: 'bogue', idee: 'idee', question: 'question' };

export function ouvrirMesSignalements(ctx: ContexteUI, o: OptionsMes): { fermer(): void } {
  const t = ctx.t;
  const d = dialogue('nv-tiroir nv-mes', 'nv-m-titre');
  const liste = el('ul', { classe: 'nv-mes-liste', attrs: { 'aria-labelledby': 'nv-m-titre' } });
  const vide = el('p', { classe: 'nv-mes-vide', texte: t.mesVide, attrs: { hidden: true } });
  const etat = el('p', { classe: 'nv-mes-etat', attrs: { role: 'status' } });
  let confirmer = false;
  let efface = false;
  let minuterie = 0;
  const effacer = el('button', { classe: 'nv-lien', attrs: { type: 'button' }, texte: t.mesEffacer, on: { click: () => effacerListe() } });
  // Les états qui viennent de changer gardent leur repère « Nouveau » le temps de cette ouverture.
  const vusChanges = new Set(lireTickets(o.stockage).filter((x) => x.change).map((x) => x.numero));

  let aSignaler = false;
  const signaler = el('button', { classe: 'nv-btn nv-btn-1', attrs: { type: 'button' }, on: { click: () => { aSignaler = true; d.close(); } } }, icone('bogue'), el('span', { texte: t.signaler }));
  const croix = el('button', { classe: 'nv-icone', attrs: { type: 'button', 'aria-label': t.fermer }, on: { click: () => d.close() } }, icone('x'));

  d.append(
    el('div', { classe: 'nv-poignee', attrs: { 'aria-hidden': 'true' } }),
    el('header', { classe: 'nv-tete' },
      el('h2', { attrs: { id: 'nv-m-titre' }, texte: t.mesSignalements }),
      el('div', { classe: 'nv-droite' }, croix)),
    el('div', { classe: 'nv-tiroir-corps' },
      el('p', { classe: 'nv-mes-intro', texte: t.mesIntro }),
      liste,
      vide,
      etat,
      effacer),
    el('footer', { classe: 'nv-tiroir-pied' },
      el('span', { classe: 'nv-note', texte: t.mesNote }),
      el('button', { classe: 'nv-btn nv-btn-2', attrs: { type: 'button' }, texte: t.fermer, on: { click: () => d.close() } }),
      signaler));

  function etiquette(l: LigneSignalement): string {
    if (l.etat === 'regle' && l.version) return t.regleDans(l.version);
    return t.etats[l.etat];
  }

  function detail(l: LigneSignalement): string {
    if (l.etat === 'attente') return t.attenteDetail;
    if (l.etat === 'regle' && l.version) return l.dansTaVersion ? t.regleTaVersion : t.regleBientot;
    if (l.etat === 'doublon' && l.doublon) return t.doublonDe(l.doublon);
    return '';
  }

  function ligne(l: LigneSignalement): HTMLLIElement {
    const sous = detail(l);
    const neuf = !!l.numero && vusChanges.has(l.numero);
    return el('li', { classe: `nv-mes-ligne${neuf ? ' nv-neuf' : ''}`, attrs: { 'data-etat': l.etat, ...(l.numero ? { 'data-numero': l.numero } : {}) } },
      el('span', { classe: 'nv-tuile' }, icone(l.etat === 'attente' ? 'horsLigne' : l.type ? ICONES[l.type] : 'boite')),
      el('div', { classe: 'nv-mes-texte' },
        el('div', { classe: 'nv-mes-haut' },
          // « Nouveau » : un point cuivré (le mot est lu par les lecteurs d'écran) ; le type est déjà dit par l'icône.
          neuf ? el('span', { classe: 'nv-mes-point', attrs: { title: t.changeEtiquette } }, el('span', { classe: 'nv-sr', texte: t.changeEtiquette })) : null,
          l.numero ? el('b', { classe: 'nv-mes-num', texte: l.numero }) : null,
          l.type ? el('span', { classe: 'nv-sr', texte: t.types[l.type] }) : null,
          el('span', { classe: 'nv-mes-date', texte: l.date ? dateLisible(l.date, true) : '' }),
          el('span', { classe: `nv-etat nv-etat-${l.etat}`, texte: etiquette(l) })),
        el('p', { classe: 'nv-mes-extrait', texte: l.extrait || t.sansTexte }),
        l.reponse ? el('p', { classe: 'nv-mes-reponse' }, el('b', { texte: t.reponse }), el('span', { texte: l.reponse })) : null,
        sous ? el('small', { texte: sous }) : null));
  }

  function dessiner() {
    const lignes = lignesSignalements(lireTickets(o.stockage), lireTx(o.stockage), o.stockage.lire<EnAttente[]>('file', []), o.version);
    liste.replaceChildren(...lignes.map(ligne));
    liste.hidden = !lignes.length;
    vide.hidden = !!lignes.length;
    effacer.hidden = !lireTickets(o.stockage).length;
  }

  /** Deux temps : le premier clic demande « Oui, effacer », qui revient tout seul après 5 s. La file d'attente n'est pas touchée. */
  function effacerListe() {
    window.clearTimeout(minuterie);
    if (!confirmer) {
      confirmer = true;
      effacer.textContent = t.mesEffacerSur;
      effacer.classList.add('nv-lien-alerte');
      minuterie = window.setTimeout(() => {
        confirmer = false;
        effacer.textContent = t.mesEffacer;
        effacer.classList.remove('nv-lien-alerte');
      }, 5000);
      return;
    }
    efface = true;
    o.stockage.ecrire('tickets', []);
    o.stockage.retirer('textes');
    dessiner();
    etat.textContent = t.mesEfface;
    signaler.focus({ preventScroll: true });
  }

  /** La pastille du menu s'éteint : la personne a vu ce qui a changé. */
  function marquerVus() {
    const tickets = lireTickets(o.stockage);
    if (tickets.some((x) => x.change)) o.stockage.ecrire('tickets', tickets.map((x) => { const y = { ...x }; delete y.change; return y; }));
  }

  function rafraichirVue() {
    for (const x of lireTickets(o.stockage)) if (x.change) vusChanges.add(x.numero);
    marquerVus();
    dessiner();
  }

  // Un message en attente qui part (retour du réseau), ou un autre onglet qui change la liste : on redessine.
  const surChangement = (e: Event) => {
    if (e instanceof StorageEvent && e.key !== null && !e.key.startsWith(`${o.app}.nv.`)) return;
    rafraichirVue();
  };
  window.addEventListener(EVENEMENT_TICKETS, surChangement);
  window.addEventListener('storage', surChangement);

  dessiner();
  marquerVus();
  if (lireTickets(o.stockage).some((x) => x.cle)) {
    etat.textContent = t.mesMaj;
    void rafraichirEtats(o.signaler.url, o.app, o.stockage).then((r) => {
      if (!d.open) return;
      rafraichirVue();
      if (efface) return; // « Liste effacée… » reste lisible
      etat.textContent = r === 'ok' ? t.mesAJour : r === 'reseau' ? t.mesHorsLigne : r === 'serveur' ? t.mesServeur : '';
    });
  }

  d.addEventListener('close', () => {
    window.clearTimeout(minuterie);
    window.removeEventListener(EVENEMENT_TICKETS, surChangement);
    window.removeEventListener('storage', surChangement);
    o.surFermer?.();
    if (aSignaler) o.surSignaler();
  });
  d.showModal();
  (liste.hidden ? signaler : croix).focus({ preventScroll: true });
  return { fermer: () => d.open && d.close() };
}

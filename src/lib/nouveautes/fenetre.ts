// Module « nouveautes » : la fenêtre des nouveautés (une page par nouveauté, « Et aussi », toutes les versions) et l'accueil.

import type { AussiMontre, Contenu, ContexteUI, FichierNouveautes, GenreAussi, ImageNouveaute, PageNouveaute, Visite } from './types.ts';
import { comparerVersions, versionCourte, versionsJusqua } from './logique.ts';
import { dateLisible } from './textes.ts';
import { dialogue, el, icone, mouvementReduit } from './dom.ts';

export interface OptionsFenetre {
  /** null : seulement l'historique. */
  contenu: Contenu | null;
  fichier: FichierNouveautes;
  versionApp: string;
  mesTickets: string[];
  vue?: 'pages' | 'historique';
  surMontreMoi?: (ref: string) => void;
  surEssayer?: (route: string) => void;
  surFermer?: () => void;
}

const norme = (s: string) => s.trim().toUpperCase();

export function ouvrirFenetre(ctx: ContexteUI, o: OptionsFenetre): { fermer(): void } {
  const t = ctx.t;
  const c = o.contenu;
  const d = dialogue('nv-fenetre', 'nv-f-titre');
  const annonce = el('p', { classe: 'nv-sr', attrs: { 'aria-live': 'polite' } });
  const aAussi = !!c && (c.aussi.length > 0 || c.manquees.length > 0);
  const nbPages = c ? c.pages.length + (aAussi ? 1 : 0) : 0;
  let vue: 'pages' | 'historique' = c && nbPages ? (o.vue ?? 'pages') : 'historique';
  let index = 0;
  let apres: (() => void) | null = null;

  const fermer = (ensuite?: () => void) => {
    apres = ensuite ?? null;
    if (d.open) d.close();
  };
  d.addEventListener('close', () => {
    o.surFermer?.();
    const f = apres;
    apres = null;
    f?.();
  });

  const signale = (num: string) =>
    el('span', { classe: 'nv-signale' }, icone('coche'), `${t.tuLavaisSignale} · `, el('span', { classe: 'nv-num', texte: num }));

  const urlImage = (img: ImageNouveaute) => ctx.image(ctx.theme() === 'sombre' && img.sombre ? img.sombre : img.clair);

  function tete(titre: string): HTMLElement {
    const retour = vue === 'historique' && nbPages > 0;
    return el('header', { classe: 'nv-tete' },
      retour ? el('button', { classe: 'nv-icone', attrs: { type: 'button', 'aria-label': t.retourNouveautes, 'data-nv-role': 'retour' }, on: { click: () => montrer('pages', 0) } }, icone('retour')) : null,
      c ? el('span', { classe: 'nv-puce' }, icone('etincelles'), t.puceVersion(versionCourte(c.version.version))) : null,
      el('h2', { attrs: { id: 'nv-f-titre' }, texte: titre }),
      el('div', { classe: 'nv-droite' },
        vue === 'pages'
          ? el('button', { classe: 'nv-lien nv-large', attrs: { type: 'button', 'data-nv-role': 'versions' }, on: { click: () => montrer('historique') } }, icone('historique'), t.toutesVersions)
          : null,
        el('button', { classe: 'nv-icone', attrs: { type: 'button', 'aria-label': t.fermer }, on: { click: () => fermer() } }, icone('x'))));
  }

  function corpsPage(p: PageNouveaute): HTMLElement {
    let figure: HTMLElement | null = null;
    if (p.image) {
      const src = urlImage(p.image);
      const alt = p.image.alt;
      const img = el('img', { attrs: { src, alt, decoding: 'async' } });
      figure = el('figure', { classe: 'nv-capture' }, img,
        el('button', { classe: 'nv-agrandir', attrs: { type: 'button', 'aria-label': t.agrandirEtiquette(p.titre) }, on: { click: () => loupe(src, alt) } }, icone('agrandir'), t.agrandir));
      img.addEventListener('error', () => figure?.replaceChildren(el('div', { classe: 'nv-image-absente' }, icone('image'), t.imageAbsente)), { once: true });
    }
    const actions = [
      p.montreMoi && o.surMontreMoi
        ? el('button', { classe: 'nv-btn nv-btn-2', attrs: { type: 'button', 'data-nv-role': 'montre' }, on: { click: () => fermer(() => o.surMontreMoi?.(p.montreMoi ?? '')) } }, icone('jouer'), t.montreMoi)
        : null,
      p.essayer && o.surEssayer
        ? el('button', { classe: 'nv-lien', attrs: { type: 'button', 'data-nv-role': 'essayer' }, on: { click: () => fermer(() => o.surEssayer?.(p.essayer ?? '')) } }, t.essayer, icone('droite'))
        : null,
    ].filter(Boolean) as HTMLElement[];
    const texte = el('div', { classe: 'nv-texte' },
      el('p', { classe: 'nv-etape' },
        el('span', { classe: 'nv-type', texte: t.genres[p.genre] ?? t.genres.nouveau }),
        el('span', { attrs: { 'aria-hidden': 'true' }, texte: '·' }),
        el('span', { texte: dateLisible(c?.version.date ?? '') })),
      el('h3', { texte: p.titre }),
      el('p', { classe: 'nv-desc', texte: p.texte }),
      p.points?.length ? el('ul', { classe: 'nv-points' }, ...p.points.slice(0, 3).map((x) => el('li', {}, icone('coche'), el('span', { texte: x })))) : null,
      p.pourToi ? el('p', { classe: 'nv-pourtoi' }, el('b', { texte: t.pourToi }), ` ${p.pourToi}`) : null,
      actions.length ? el('div', { classe: 'nv-actions' }, ...actions) : null);
    return el('div', { classe: `nv-corps${figure ? '' : ' nv-sans-image'}` }, figure, texte);
  }

  function ligneAussi(a: AussiMontre): HTMLLIElement {
    const genre: GenreAussi = a.genre ?? 'corrige';
    const autreVersion = !!c && a.version !== c.version.version;
    return el('li', { classe: a.aMoi ? 'nv-toi' : '' },
      el('span', { classe: 'nv-ic' }, icone(a.aMoi ? 'coche' : genre === 'corrige' ? 'cle' : 'etincelles')),
      el('div', {},
        el('p', { texte: a.texte }),
        a.aMoi || autreVersion
          ? el('div', { classe: 'nv-meta' },
              a.aMoi ? signale(a.aMoi) : null,
              a.aMoi ? el('span', { classe: 'nv-date', texte: t.merci }) : null,
              autreVersion ? el('span', { classe: 'nv-version', texte: versionCourte(a.version) }) : null)
          : null));
  }

  function corpsAussi(): HTMLElement {
    if (!c) return el('div');
    const v = versionCourte(c.version.version);
    const toutCorrige = c.aussi.every((a) => (a.genre ?? 'corrige') === 'corrige');
    const gauche = c.aussi.length
      ? el('section', {},
          el('h3', { texte: t.etAussi }),
          el('p', { classe: 'nv-sous', texte: toutCorrige ? t.corrigeDans(v) : t.aussiDans(v) }),
          el('ul', { classe: 'nv-liste' }, ...c.aussi.map(ligneAussi)))
      : null;
    const droite = c.manquees.length
      ? el('section', {},
          el('h3', { texte: t.depuisVisite }),
          el('p', { classe: 'nv-sous', texte: t.versionsSautees(c.manquees.length) }),
          el('ul', { classe: 'nv-liste' }, ...c.manquees.map((m) =>
            el('li', {}, el('span', { classe: 'nv-ic' }, icone('historique')),
              el('div', {}, el('p', { texte: m.resume }),
                el('div', { classe: 'nv-meta' }, el('span', { classe: 'nv-version', texte: versionCourte(m.version) }), el('span', { classe: 'nv-date', texte: dateLisible(m.date, true) })))))),
          el('button', { classe: 'nv-lien', attrs: { type: 'button' }, on: { click: () => montrer('historique') } }, t.voirToutes, icone('droite')))
      : null;
    return el('div', { classe: `nv-aussi${gauche && droite ? '' : ' nv-aussi-un'}` }, gauche, droite);
  }

  function corpsHistorique(): HTMLElement {
    const mien = new Set(o.mesTickets.map(norme));
    const ligne = (genre: GenreAussi, texte: string, num: string | null) =>
      el('li', {}, el('span', { classe: `nv-tag nv-tag-${genre}`, texte: t.genres[genre] }), el('span', { texte }), num ? signale(num) : null);
    return el('div', { classe: 'nv-histo' }, ...versionsJusqua(o.fichier, o.versionApp).map((v) => {
      const items = [
        ...(v.pages ?? []).map((p) => ligne(p.genre, p.titre, null)),
        ...(v.aussi ?? []).map((a) => ligne(a.genre ?? 'corrige', a.texte, (a.tickets ?? []).find((x) => mien.has(norme(x))) ?? null)),
      ];
      const montree = !!c && v.version === c.version.version && nbPages > 0;
      return el('article', { classe: 'nv-histo-v' },
        el('div', { classe: 'nv-g' },
          el('b', { texte: versionCourte(v.version) }),
          el('div', { texte: dateLisible(v.date) }),
          comparerVersions(v.version, o.versionApp) === 0 ? el('span', { classe: 'nv-puce', texte: t.taVersion }) : null),
        el('div', {},
          el('h4', { texte: v.resume }),
          items.length ? el('ul', {}, ...items) : null,
          montree ? el('button', { classe: 'nv-lien', attrs: { type: 'button' }, on: { click: () => montrer('pages', 0) } }, icone('jouer'), t.revoir) : null));
    }));
  }

  function pied(): HTMLElement {
    const dernier = index >= nbPages - 1;
    const plusieurs = nbPages > 1;
    return el('footer', { classe: 'nv-pied' },
      plusieurs ? el('div', { classe: 'nv-progres', attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: nbPages }, (_, i) => el('i', { classe: i === index ? 'nv-on' : i < index ? 'nv-fait' : '' }))) : null,
      plusieurs ? el('span', { classe: 'nv-compteur', texte: t.compteur(index + 1, nbPages) }) : null,
      plusieurs ? el('span', { classe: 'nv-clavier nv-large' }, el('kbd', { texte: '←' }), el('kbd', { texte: '→' }), ` ${t.clavierTourner} · `, el('kbd', { texte: 'Échap' }), ` ${t.clavierFermer}`) : null,
      el('div', { classe: 'nv-droite' },
        index > 0 ? el('button', { classe: 'nv-btn nv-btn-2 nv-large', attrs: { type: 'button', 'data-nv-role': 'precedent' }, on: { click: () => tourner(-1) } }, icone('gauche'), t.precedent) : null,
        el('button', { classe: 'nv-btn nv-btn-1', attrs: { type: 'button', 'data-nv-role': 'suivant' }, on: { click: () => (dernier ? fermer() : tourner(1)) } }, dernier ? t.termine : t.suivant, dernier ? null : icone('droite'))));
  }

  function rendre(role?: string) {
    const histo = vue === 'historique';
    d.classList.toggle('nv-vue-histo', histo);
    const page = c && !histo && index < c.pages.length ? c.pages[index] : null;
    const corps = histo ? corpsHistorique() : page ? corpsPage(page) : corpsAussi();
    d.replaceChildren(tete(histo ? t.toutesVersions : t.nouveautes), corps, histo ? '' : pied(), annonce);
    annonce.textContent = histo ? t.toutesVersions : `${t.compteur(index + 1, nbPages)} : ${page ? page.titre : t.etAussi}`;
    if (!mouvementReduit()) corps.classList.add('nv-entre');
    focaliser(role);
  }

  function focaliser(role?: string) {
    const voulu = (role && d.querySelector<HTMLElement>(`[data-nv-role="${role}"]`)) || d.querySelector<HTMLElement>('[data-nv-role="suivant"], [data-nv-role="retour"]') || d.querySelector<HTMLElement>('.nv-icone');
    voulu?.focus({ preventScroll: true });
  }

  function montrer(v: 'pages' | 'historique', i = index) {
    vue = v;
    index = Math.max(0, Math.min(i, nbPages - 1));
    rendre();
  }

  function tourner(sens: 1 | -1) {
    const role = (document.activeElement as HTMLElement | null)?.dataset?.nvRole;
    index = Math.max(0, Math.min(index + sens, nbPages - 1));
    rendre(role);
  }

  d.addEventListener('keydown', (e) => {
    if (vue !== 'pages' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' && index < nbPages - 1) {
      e.preventDefault();
      tourner(1);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      tourner(-1);
    }
  });

  // Au doigt : glisser vers la gauche ou la droite tourne la page.
  let x0 = 0;
  let y0 = 0;
  d.addEventListener('pointerdown', (e) => {
    x0 = e.clientX;
    y0 = e.clientY;
  });
  d.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || vue !== 'pages') return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 60 && Math.abs(e.clientY - y0) < 45) {
      if (dx < 0 && index < nbPages - 1) tourner(1);
      else if (dx > 0 && index > 0) tourner(-1);
    }
  });

  function loupe(src: string, alt: string) {
    const l = dialogue('nv-loupe', 'nv-l-titre');
    l.append(
      el('h2', { classe: 'nv-sr', attrs: { id: 'nv-l-titre' }, texte: alt }),
      el('img', { attrs: { src, alt } }),
      el('button', { classe: 'nv-icone nv-loupe-fermer', attrs: { type: 'button', 'aria-label': t.fermer, autofocus: true }, on: { click: () => l.close() } }, icone('x')));
    l.addEventListener('click', (e) => {
      if (e.target === l || (e.target as HTMLElement).tagName === 'IMG') l.close();
    });
    l.showModal();
  }

  rendre();
  d.showModal();
  focaliser();
  return { fermer: () => fermer() };
}

export interface OptionsAccueil {
  visite: Visite;
  surTour: () => void;
  surPlusTard: () => void;
}

/** Première visite : « Faire le tour » ou « Plus tard », rien d'autre. */
export function ouvrirAccueil(ctx: ContexteUI, o: OptionsAccueil): { fermer(): void } {
  const t = ctx.t;
  const d = dialogue('nv-accueil', 'nv-a-titre');
  let tour = false;
  d.append(
    el('span', { classe: 'nv-accueil-tuile' }, icone('boussole')),
    el('h2', { attrs: { id: 'nv-a-titre' }, texte: t.bienvenue(ctx.nom) }),
    el('p', { texte: t.bienvenueSous(o.visite.duree) }),
    el('div', { classe: 'nv-accueil-actions' },
      el('button', { classe: 'nv-btn nv-btn-2', attrs: { type: 'button' }, on: { click: () => d.close() } }, t.plusTard),
      el('button', { classe: 'nv-btn nv-btn-1', attrs: { type: 'button', autofocus: true }, on: { click: () => { tour = true; d.close(); } } }, icone('boussole'), t.faireLeTour)));
  d.addEventListener('close', () => (tour ? o.surTour() : o.surPlusTard()));
  d.showModal();
  return { fermer: () => d.open && d.close() };
}

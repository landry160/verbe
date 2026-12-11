// Le coin d'aide de Verbe (skill « nouveautes ») : le « ? » en haut à droite, les nouveautés une fois par version,
// le tour de Verbe et, dans la version web, « Signaler un problème ».
// Le fichier est importé (pas lu par fetch) : l'app Windows ouvre sa page en file://, où fetch ne lit pas un fichier.
import { demarrerNouveautes, type Nouveautes } from './nouveautes/index.ts';
import fichier from '../nouveautes/nouveautes.json';

/** La porte d'entrée des tickets du portail. Elle n'accepte que la page web de Verbe (pas encore l'app Windows). */
export const TICKETS = 'https://mprlnedrtwhiikedyzjm.supabase.co/functions/v1/tickets';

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
  /** L'app Windows : pas de « Signaler » (la porte d'entrée n'accepte que la page web), pas d'accueil. */
  bureau: boolean;
  /** Verbe a déjà servi sur cet appareil (réglages enregistrés) : pas d'accueil, les nouveautés de la version. */
  dejaUtilise: boolean;
  /** Une dictée en cours : rien ne s'ouvre par-dessus. */
  occupe: () => boolean;
}): Nouveautes {
  reprendreAncienneMemoire(localStorage);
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
    ...(o.bureau
      ? {}
      : {
          signaler: {
            url: TICKETS,
            noteFlou: 'Le texte de tes dictées et tes mots sont floutés.',
          },
        }),
  });
}

// Module « nouveautes » : tous les mots de l'interface, au même endroit (français du Québec, tutoiement).
// Une app qui vouvoie ou qui nomme autrement une chose passe ses mots par l'option `textes`.

const pluriel = (n: number, un: string, plusieurs: string) => (n === 1 ? un : plusieurs);

export const TEXTES = {
  // Bouton et menu d'aide
  aide: 'Aide',
  aideEtiquette: 'Aide : nouveautés, visite guidée, signaler un problème',
  /** Le même nom quand l'app n'a pas (encore) « Signaler » : on n'annonce pas ce que le menu n'a pas. */
  aideEtiquetteSansSignaler: 'Aide : nouveautés et visite guidée',
  aideNeuf: 'Aide : des nouveautés à voir',
  nouveautes: 'Nouveautés',
  nouveautesSous: (version: string) => `Ce qui change dans la ${version}`,
  visite: 'Visite guidée',
  visiteSous: (titre: string, duree?: string) => (duree ? `${titre}, ${duree}` : titre),
  signaler: 'Signaler un problème',
  signalerSous: 'Un bogue, une idée, une question',
  mesSignalements: 'Mes signalements',
  mesSignalementsSous: (n: number, regles: number, attente: number) =>
    attente ? `${attente} en attente du réseau` : `${n} ${pluriel(n, 'envoyé', 'envoyés')}${regles ? `, ${regles} ${pluriel(regles, 'réglé', 'réglés')}` : ''}`,
  versionPied: (version: string) => `Version ${version}`,
  toutesVersions: 'Toutes les versions',

  // Fenêtre des nouveautés
  puceVersion: (version: string) => `Version ${version}`,
  // Page « En bref » (deux nouveautés ou plus) : le titre en deux morceaux, le second en couleur.
  enBrefTitre: (nom: string, version: string): [string, string] => ['Ce qui change dans ', `${nom} ${version}`],
  enBrefSous: (n: number) => `${['', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six'][n] ?? n} nouveautés. Une minute pour les voir.`,
  enBref: 'En bref',
  commencer: 'Commencer',
  voir: 'Voir',
  voirEtiquette: (titre: string) => `Voir la nouveauté : ${titre}`,
  fermer: 'Fermer',
  retourNouveautes: 'Retour aux nouveautés',
  agrandir: 'Agrandir',
  agrandirEtiquette: (titre: string) => `Agrandir l’image : ${titre}`,
  imageAbsente: 'Image indisponible',
  genres: { nouveau: 'Nouveau', ameliore: 'Amélioré', corrige: 'Corrigé' },
  pourToi: 'Pour toi :',
  montreMoi: 'Montre-moi',
  essayer: 'Essayer',
  precedent: 'Précédent',
  suivant: 'Suivant',
  termine: 'Terminé',
  compteur: (n: number, total: number) => `${n} sur ${total}`,
  clavierTourner: 'pour tourner',
  clavierFermer: 'pour fermer',
  etAussi: 'Et aussi',
  corrigeDans: (version: string) => `Corrigé dans la ${version}`,
  aussiDans: (version: string) => `Aussi dans la ${version}`,
  depuisVisite: 'Depuis ta dernière visite',
  versionsSautees: (n: number) => `Tu as sauté ${n} ${pluriel(n, 'version', 'versions')}`,
  voirToutes: 'Voir toutes les versions',
  tuLavaisSignale: 'Tu l’avais signalé',
  merci: 'merci !',
  taVersion: 'Ta version',
  revoir: 'Revoir les nouveautés',

  // Accueil d'une nouvelle personne
  bienvenue: (nom: string) => `Bienvenue dans ${nom}`,
  bienvenueSous: (duree?: string) => `Un tour rapide${duree ? ` (${duree})` : ''} pour trouver l’essentiel.`,
  faireLeTour: 'Faire le tour',
  plusTard: 'Plus tard',

  // Visite guidée
  visiteEtape: (n: number, total: number) => `étape ${n} sur ${total}`,
  visiteAttente: 'Un instant…',
  fermerVisite: 'Fermer la visite',
  passer: 'Passer',

  // Signaler un problème
  types: { probleme: 'Problème', idee: 'Idée', question: 'Question' },
  typeEtiquette: 'Type de message',
  questions: { probleme: 'Qu’est-ce qui se passe ?', idee: 'Quelle est ton idée ?', question: 'Quelle est ta question ?' },
  bloquant: 'Ça m’empêche de travailler',
  capture: 'Joindre une capture de l’écran',
  captureImage: 'Joindre une image',
  captureChoisir: 'Choisir',
  imageIllisible: 'Cette image ne s’ouvre pas. Essaie une capture en PNG ou en JPEG.',
  captureRefaire: 'Refaire',
  captureRetirer: 'Retirer',
  captureRefusee: 'Pas de capture : le partage a été annulé.',
  captureEcran: 'L’écran entier peut montrer autre chose : partage plutôt cet onglet ou cette fenêtre.',
  noteFlou: 'Les zones privées sont floutées.',
  contexteTitre: 'Ce qui part avec ton message',
  elements: (n: number) => `${n} ${pluriel(n, 'élément', 'éléments')}`,
  ctx: { app: 'App', ecran: 'Écran', navigateur: 'Navigateur', taille: 'Taille d’écran', theme: 'Thème', erreurs: 'Erreurs de la page', compte: 'Compte' },
  erreursValeur: (n: number) => (n === 0 ? 'Aucune' : `${n} (messages seulement)`),
  themes: { clair: 'Clair', sombre: 'Sombre' },
  compteLie: 'Lié, pour te prévenir',
  noteSansNom: 'Ton nom n’est jamais joint.',
  noteCompte: 'Lié à ton compte, pour te prévenir quand c’est réglé.',
  annuler: 'Annuler',
  envoyer: 'Envoyer',
  envoi: 'Envoi…',
  dicter: 'Dicter',
  courriel: 'Ton courriel (facultatif)',
  courrielAide: 'Seulement pour te répondre.',
  messageVide: 'Écris quelques mots avant d’envoyer.',
  erreurEnvoi: 'L’envoi n’a pas marché. Réessaie dans un instant.',

  // Reçu
  recu: 'C’est reçu, merci',
  recuTexte: 'Tu le retrouves dans l’aide (?), sous « Mes signalements », avec où il en est.',
  suivi: ['Reçu · à l’instant', 'En cours', 'Réglé dans une prochaine version'],
  copier: 'Copier le numéro',
  copie: 'Copié',
  retourA: (nom: string) => `Retour à ${nom}`,

  // Hors ligne
  enAttente: 'Pas de réseau pour l’instant',
  enAttenteTexte: 'Ton message est gardé sur cet appareil, sans la capture. Il partira tout seul au retour du réseau.',

  // Mes signalements
  mesIntro: 'Ce que tu as envoyé depuis cet appareil, et où ça en est.',
  mesVide: 'Rien d’envoyé depuis cet appareil pour l’instant.',
  etats: {
    attente: 'En attente du réseau',
    envoye: 'Envoyé',
    recu: 'Reçu',
    en_cours: 'En cours',
    regle: 'Réglé',
    pas_retenu: 'Pas retenu',
    doublon: 'Déjà signalé',
    ferme: 'Fermé',
  },
  regleDans: (version: string) => `Réglé dans la ${version}`,
  regleTaVersion: 'C’est dans ta version.',
  regleBientot: 'Arrive avec la prochaine mise à jour.',
  doublonDe: (numero: string) => `Suivi sous ${numero}`,
  attenteDetail: 'Il partira tout seul au retour du réseau.',
  changeEtiquette: 'Nouveau',
  reponse: 'Réponse',
  sansTexte: 'Message envoyé',
  mesMaj: 'Mise à jour…',
  mesAJour: 'À jour.',
  mesHorsLigne: 'Pas de réseau : voici les derniers états connus.',
  mesServeur: 'Le suivi ne répond pas pour l’instant : voici les derniers états connus.',
  mesNote: 'Cette liste reste sur cet appareil.',
  mesEffacer: 'Effacer cette liste de l’appareil',
  mesEffacerSur: 'Oui, effacer la liste',
  mesEfface: 'Liste effacée de cet appareil. Tes tickets, eux, suivent leur cours.',
};

export type Textes = typeof TEXTES;

/** Les mêmes mots au vouvoiement (le salon, une app pour des clientes) : `textes: VOUVOIEMENT`. */
export const VOUVOIEMENT: Partial<Textes> = {
  pourToi: 'Pour vous :',
  montreMoi: 'Montrez-moi',
  essayer: 'Essayer',
  depuisVisite: 'Depuis votre dernière visite',
  versionsSautees: (n: number) => `Vous avez sauté ${n} ${pluriel(n, 'version', 'versions')}`,
  tuLavaisSignale: 'Vous l’aviez signalé',
  taVersion: 'Votre version',
  questions: { probleme: 'Qu’est-ce qui se passe ?', idee: 'Quelle est votre idée ?', question: 'Quelle est votre question ?' },
  imageIllisible: 'Cette image ne s’ouvre pas. Essayez une capture en PNG ou en JPEG.',
  captureEcran: 'L’écran entier peut montrer autre chose : partagez plutôt cet onglet ou cette fenêtre.',
  contexteTitre: 'Ce qui part avec votre message',
  compteLie: 'Lié, pour vous prévenir',
  noteSansNom: 'Votre nom n’est jamais joint.',
  noteCompte: 'Lié à votre compte, pour vous prévenir quand c’est réglé.',
  courriel: 'Votre courriel (facultatif)',
  courrielAide: 'Seulement pour vous répondre.',
  messageVide: 'Écrivez quelques mots avant d’envoyer.',
  erreurEnvoi: 'L’envoi n’a pas marché. Réessayez dans un instant.',
  recuTexte: 'Vous le retrouvez dans l’aide (?), sous « Mes signalements », avec où il en est.',
  mesIntro: 'Ce que vous avez envoyé depuis cet appareil, et où ça en est.',
  regleTaVersion: 'C’est dans votre version.',
  mesEfface: 'Liste effacée de cet appareil. Vos tickets, eux, suivent leur cours.',
  enAttenteTexte: 'Votre message est gardé sur cet appareil, sans la capture. Il partira tout seul au retour du réseau.',
};

/** Les mots de l'app : TEXTES, avec ses remplacements (les groupes comme `genres` se fusionnent clé par clé). */
export function fusionnerTextes(remplacements: Partial<Textes> = {}): Textes {
  const sortie: Record<string, unknown> = { ...TEXTES };
  for (const [cle, valeur] of Object.entries(remplacements)) {
    const base = (TEXTES as Record<string, unknown>)[cle];
    const groupe = base && typeof base === 'object' && !Array.isArray(base);
    sortie[cle] = groupe && valeur && typeof valeur === 'object' ? { ...(base as object), ...(valeur as object) } : valeur;
  }
  return sortie as Textes;
}

/** « 2026-12-10 » → « 10 décembre 2026 » (ou « 10 déc. » en court), sans décalage de fuseau. */
export function dateLisible(iso: string, court = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return iso ?? '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const texte = new Intl.DateTimeFormat('fr-CA', court ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  return texte.replace(/^1 /, '1er ');
}

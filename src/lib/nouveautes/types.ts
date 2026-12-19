// Module « nouveautes » de l'atelier : les types.
// Copié tel quel dans chaque app (skill nouveautes). Ne pas le modifier dans l'app : le corriger dans l'atelier.

import type { Textes } from './textes.ts';

export type GenrePage = 'nouveau' | 'ameliore';
export type GenreAussi = 'corrige' | 'ameliore' | 'nouveau';
export type Cote = 'haut' | 'bas' | 'gauche' | 'droite' | 'auto';
export type Theme = 'clair' | 'sombre';
export type TypeMessage = 'probleme' | 'idee' | 'question';

/** Une image de page : la capture WebP de l'app, en clair et en sombre (chemins relatifs au fichier des nouveautés). */
export interface ImageNouveaute {
  clair: string;
  sombre?: string;
  alt: string;
  /** Où se trouve la nouveauté sur l'image, en % de sa largeur (x) et de sa hauteur (y) : un cercle cuivre la montre. */
  repere?: { x: number; y: number; etiquette?: string };
}

/** Une page de la fenêtre : une seule nouveauté, montrée en grand. */
export interface PageNouveaute {
  genre: GenrePage;
  titre: string;
  texte: string;
  /** Une ligne pour sa carte sur la page « En bref » (sinon la première phrase du texte). */
  resume?: string;
  points?: string[];
  pourToi?: string;
  image?: ImageNouveaute;
  /** Visite à jouer : « id » (ses étapes neuves, sinon toutes) ou « id#etape » (cette étape seulement). */
  montreMoi?: string;
  /** Route où l'essayer (« /agenda »). */
  essayer?: string;
}

/** Une petite chose de la version : un correctif ou une amélioration sans page. */
export interface ElementAussi {
  genre?: GenreAussi;
  texte: string;
  /** Numéros des tickets réglés (« SAL-3 ») : leur auteur voit « Tu l'avais signalé ». */
  tickets?: string[];
}

export interface VersionNouveautes {
  version: string;
  /** AAAA-MM-JJ */
  date: string;
  /** Une ligne pour l'historique et « Depuis ta dernière visite ». */
  resume: string;
  pages?: PageNouveaute[];
  aussi?: ElementAussi[];
}

export interface EtapeVisite {
  id: string;
  titre: string;
  texte: string;
  route?: string;
  /** Valeur de l'attribut data-visite de l'élément à montrer ; sans cible, la bulle se pose au centre. */
  cible?: string;
  cote?: Cote;
  /** Version où l'étape est apparue : un ancien utilisateur ne revoit que les étapes neuves. */
  depuis?: string;
}

export interface Visite {
  id: string;
  titre: string;
  duree?: string;
  etapes: EtapeVisite[];
}

export interface FichierNouveautes {
  app: string;
  versions: VersionNouveautes[];
  visites?: Visite[];
}

/** Un élément « Et aussi » prêt à montrer. */
export interface AussiMontre extends ElementAussi {
  version: string;
  /** Le numéro de MON ticket que ce correctif règle, ou null. */
  aMoi: string | null;
}

/** Ce que la fenêtre montre. */
export interface Contenu {
  version: VersionNouveautes;
  pages: PageNouveaute[];
  aussi: AussiMontre[];
  /** Les autres versions manquées, plus récentes d'abord. */
  manquees: VersionNouveautes[];
}

export type Decision =
  | { genre: 'rien'; marquerVu: boolean }
  | { genre: 'accueil'; visite: Visite }
  | { genre: 'nouveautes'; contenu: Contenu };

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Place {
  left: number;
  top: number;
  cote: 'haut' | 'bas' | 'gauche' | 'droite' | 'centre';
  /** Position de la flèche le long du bord (px depuis le coin de la bulle), ou null. */
  fleche: number | null;
}

export interface EntreeJournal {
  quand: string;
  genre: 'erreur' | 'promesse' | 'ressource';
  message: string;
}

export interface ContexteEnvoi {
  version: string;
  ecran: string;
  navigateur: string;
  systeme: string;
  taille: string;
  theme: Theme;
  langue: string;
  erreurs: string[];
}

/** Ce qui part au serveur des tickets (contrat du lot 3). */
export interface Message {
  app: string;
  cle: string;
  type: TypeMessage;
  message: string;
  bloquant: boolean;
  capture: string | null;
  contexte: ContexteEnvoi;
  courriel?: string;
  piege: string;
}

export interface EnAttente {
  corps: Message;
  depuis: string;
}

/** Où en est un ticket, tel que le serveur le dit ; « ferme » : le serveur ne le connaît plus (effacé après 12 mois). */
export type EtatTicket = 'recu' | 'en_cours' | 'regle' | 'pas_retenu' | 'doublon' | 'ferme';

/** Un ticket envoyé depuis cet appareil (« Mes signalements »). Rien ne quitte l'appareil, sauf numero et cle.
 *  Gardé à la déconnexion (« Tu l'avais signalé ») : aucun texte ici, ils vont dans TextesTickets. */
export interface MonTicket {
  numero: string;
  date: string;
  /** La clé de l'envoi : la preuve qui permet de lire son état. Absente des tickets gardés avant « Mes signalements ». */
  cle?: string;
  type?: TypeMessage;
  /** Le dernier état connu, avec sa version (réglé) ou le ticket d'origine (doublon). */
  etat?: EtatTicket;
  version?: string;
  doublon?: string;
  /** L'état (ou la réponse) a changé depuis la dernière fois que la personne a ouvert la liste. */
  change?: boolean;
}

/** Par numéro : le début du message et la réponse écrite dans la console (« Répondre »). Clé « textes », effacée
 *  avec la session (pas dans clesGardees) : sur un ordinateur partagé, la personne suivante ne les voit pas. */
export type TextesTickets = Record<string, { extrait?: string; reponse?: string }>;

/** Une ligne de « Mes signalements » : un ticket, ou un message qui attend le réseau. */
export interface LigneSignalement {
  numero: string | null;
  date: string;
  type: TypeMessage | null;
  extrait: string;
  /** envoye : un ticket gardé avant « Mes signalements », sans clé : on ne peut pas lire son état. */
  etat: EtatTicket | 'attente' | 'envoye';
  version?: string;
  doublon?: string;
  /** Réglé : la version réglée est déjà celle de l'app (ou plus vieille). */
  dansTaVersion?: boolean;
  reponse?: string;
  change?: boolean;
}

export interface OptionsSignaler {
  /** Adresse du serveur des tickets (POST). */
  url: string;
  /** Jeton du portail si la personne est connectée (envoyé en Authorization: Bearer). */
  jeton?: () => string | null | undefined | Promise<string | null | undefined>;
  /** App publique : un champ courriel facultatif, pour répondre. */
  courriel?: boolean;
  /** Ce qui est flouté sur la capture, en mots de l'app (« Les noms des clientes sont floutés. »). */
  noteFlou?: string;
  /** L'app sait dicter (son assistant vocal) : bouton micro dans le message. */
  dicter?: (zone: HTMLTextAreaElement) => void;
}

/** Ce que chaque écran du module reçoit. */
export interface ContexteUI {
  t: Textes;
  nom: string;
  theme(): Theme;
  /** Adresse complète d'une image (chemin relatif au fichier des nouveautés). */
  image(chemin: string): string;
}

export interface OptionsNouveautes {
  /** Clé courte de l'app (stockage) : « salon », « cap ». */
  app: string;
  /** Nom affiché : « Salon Afrika ». */
  nom: string;
  /** Version de l'app (celle de package.json). */
  version: string;
  /** Adresse du fichier des nouveautés. Défaut : /nouveautes/nouveautes.json */
  donnees?: string;
  /** Le fichier déjà chargé (import JSON) : pour une page ouverte en file:// (app de bureau) ou une extension,
   *  où fetch ne lit pas un fichier local. Les images restent relatives à `donnees`. */
  contenu?: unknown;
  /** Route actuelle. Défaut : location.pathname */
  route?: () => string;
  /** Changer de page sans recharger (router.push). Sans lui, la visite saute les étapes d'une autre page. */
  naviguer?: (route: string) => void | Promise<void>;
  /** Pages où rien ne s'ouvre tout seul (connexion, page publique) : chemin exact, « /dossier/* » ou RegExp. */
  routesExclues?: Array<string | RegExp>;
  /** Démo ou capture en cours : rien ne s'ouvre tout seul. Défaut : <html data-donnees="demo">. */
  enDemo?: () => boolean;
  /** L'app dit qu'une saisie est en cours (en plus des champs actifs et de ses fenêtres ouvertes). */
  occupe?: () => boolean;
  /** Thème actuel. Défaut : color-scheme de <html>, puis data-theme, puis le système. */
  theme?: () => Theme;
  /** Premier passage d'une personne (rien en mémoire) : accueil (défaut), nouveautes (app déjà utilisée), rien. */
  premiereVisite?: 'accueil' | 'nouveautes' | 'rien';
  /** Le bouton « Signaler un problème » ; sans lui, le menu ne le propose pas. */
  signaler?: OptionsSignaler;
  /** Changer des mots (vouvoiement, nom d'une page) : mêmes clés que TEXTES. */
  textes?: Partial<Textes>;
}

export interface Nouveautes {
  /** Crée le bouton d'aide (et l'ajoute au conteneur s'il est donné). */
  bouton(conteneur?: HTMLElement | null): HTMLButtonElement;
  /** Branche le module sur un bouton déjà rendu par l'app (React). */
  attacher(bouton: HTMLElement): () => void;
  /** À rappeler après un changement de page sans rechargement. */
  verifier(): Promise<void>;
  ouvrirNouveautes(): Promise<void>;
  ouvrirHistorique(): Promise<void>;
  lancerVisite(ref?: string): Promise<void>;
  ouvrirSignaler(): void;
  /** « Mes signalements » : les tickets envoyés depuis cet appareil et où ils en sont. */
  ouvrirMesSignalements(): void;
  mesTickets(): string[];
  /** À appeler à la déconnexion : efface de l'appareil le début des messages et les réponses de « Mes signalements »
   *  (un ordinateur peut être partagé). Les numéros restent, pour « Tu l'avais signalé ». */
  oublierSession(): void;
  arreter(): void;
}

/* Le modèle de langue (texte propre, traduction, Réécrire) : lequel essayer, et passer au suivant quand il refuse.
   Groq retire des modèles (llama-3.3-70b-versatile coupé le 16 août 2026) et chacun a sa propre limite par jour :
   quand le premier refuse, le suivant prend le relais au lieu de laisser la dictée brute.
   Logique pure, testée sans navigateur (tests/unit/modeles.test.ts) ; l'app s'en sert dans src/app/05-signal.js. */

/** Ce qui n'est pas un modèle de texte (voix, image, filtres, recherche…), quel que soit le fournisseur. */
const PAS_DU_TEXTE = /whisper|tts|guard|audio|transcribe|embed|moderation|image|vision|realtime|search|orpheus|playai|compound|ocr/i;

export const estDuTexte = (id: string): boolean => !PAS_DU_TEXTE.test(id);

/** Les modèles à essayer, dans l'ordre : celui retenu (s'il est encore proposé), les préférés que le fournisseur
 *  propose, puis ses autres modèles de texte. Sans liste (injoignable) : le retenu, puis les préférés tels quels. */
export function modelesAEssayer(prefer: readonly string[], ids: readonly string[] | null, retenu?: string | null): string[] {
  const suite = ids
    ? [retenu && ids.includes(retenu) ? retenu : '', ...prefer.filter((m) => ids.includes(m)), ...ids.filter(estDuTexte)]
    : [retenu ?? '', ...prefer];
  return [...new Set(suite.filter(Boolean))];
}

/** Paramètres propres au modèle. GPT-OSS (chez Groq) réfléchit avant d'écrire : pour une dictée, une réflexion
 *  courte suffit, et elle reste hors de la réponse (plus rapide, même texte). Un autre modèle refuserait ces champs. */
export function extrasDuModele(pid: string, modele: string): Record<string, string | boolean> {
  return pid === 'groq' && /gpt-oss/.test(modele) ? { reasoning_effort: 'low', include_reasoning: false } : {};
}

/** Un refus qui vaut un essai avec un autre modèle : retiré (400, 404), demande trop grosse ou limite atteinte
 *  (413, 429), service surchargé (5xx). Une clé refusée (401, 403) ne change pas d'un modèle à l'autre. */
export const essayerUnAutre = (statut: number): boolean => [400, 404, 413, 429].includes(statut) || statut >= 500;

const MINUTE = 60_000;

/** Combien de temps laisser reposer un modèle à sa limite : ce que dit Retry-After (en secondes ou une date),
 *  entre 1 minute et 6 heures ; 10 minutes s'il ne dit rien. */
export function dureePause(retryAfter: string | null, maintenant = Date.now()): number {
  let ms = NaN;
  if (retryAfter) ms = /^\d+(\.\d+)?$/.test(retryAfter.trim()) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - maintenant;
  return Number.isFinite(ms) ? Math.min(Math.max(ms, MINUTE), 360 * MINUTE) : 10 * MINUTE;
}

export interface Politique {
  max: number;
  relancer: (statut: number) => boolean;
}

/** Chez Groq, chaque modèle a sa propre limite : un modèle retiré, à sa limite ou en panne cède sa place (3 essais).
 *  Ailleurs (OpenAI, Mistral…), la limite et le crédit valent pour tout le compte : on ne change de modèle que s'il
 *  est retiré (400, 404), une seule fois. */
export function politique(pid: string): Politique {
  return pid === 'groq' ? { max: 3, relancer: essayerUnAutre } : { max: 2, relancer: (s) => s === 400 || s === 404 };
}

export interface Essais {
  reponse: Response | null;
  modele: string | null;
  refus: string[];
}

/** Essaie les modèles l'un après l'autre, selon la politique du fournisseur : s'arrête au premier succès, ou au
 *  premier refus qui ne vaut pas un autre essai. `prochain` donne le modèle suivant (null : plus rien à essayer),
 *  `envoyer` fait l'appel, `refuse` est prévenu de chaque refus (oublier un modèle retiré, en laisser reposer un
 *  autre). Une erreur de réseau au premier essai remonte telle quelle ; après un refus, c'est ce refus qui est rendu
 *  (« limite atteinte » dit mieux ce qui se passe qu'une coupure). */
export async function avecSecours(
  prochain: (essayes: ReadonlySet<string>) => Promise<string | null>,
  envoyer: (modele: string) => Promise<Response>,
  refuse: (modele: string, reponse: Response) => void = () => {},
  { max, relancer }: Politique = politique('groq'),
): Promise<Essais> {
  const essayes = new Set<string>();
  const refus: string[] = [];
  let reponse: Response | null = null;
  let modele: string | null = null;
  for (let i = 0; i < max; i++) {
    const m = await prochain(essayes);
    if (!m) break;
    essayes.add(m);
    let r: Response;
    try {
      r = await envoyer(m);
    } catch (e) {
      if (reponse) break;
      throw e;
    }
    reponse = r;
    modele = m;
    if (r.ok) break;
    refus.push(`${m} ${r.status}`);
    refuse(m, r);
    if (!relancer(r.status)) break;
  }
  return { reponse, modele, refus };
}

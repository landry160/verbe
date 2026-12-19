/* Le texte après la transcription : logique pure (ni page, ni réglage), testée avec Vitest (tests/unit). */

/** Ce que Whisper ajoute parfois et qu'on retire : guillemets autour du texte, « sous-titres » inventés. */
export function cleanTranscript(t: unknown, lang = 'auto'): string {
  let s = String(t || '').replace(/\r/g, '').trim();
  s = s.replace(/^["“«`]+\s*|\s*["”»`]+$/g, '');
  s = s.replace(/(^|[.!?…]\s+)[^.!?…]*sous-titr[^.!?…]*(amara(?:\.org)?|radio-canada|st'?\s?501)[^.!?…]*[.!?…]?/gi, '$1'); /* « …Amara.org » : le point du nom de domaine ne coupe pas la phrase */
  s = sansCharabia(s, lang).replace(/(^|\s)amara\.org(?=\s|$)/gi, '$1'); /* reste d'un « 字幕由Amara.org社区提供 » */
  /* ce que Whisper écrit sur un silence ou un bruit, quand c'est tout le texte */
  if (/^(merci d[’']avoir regardé( cette vidéo)?|thanks? (you )?for watching|abonnez-vous( à la chaîne)?)[\s.!]*$/i.test(s.trim())) s = '';
  return s.replace(/[ \t]+/g, ' ').replace(/ +([,.;:!?…])/g, '$1').replace(/^[\s,.;:!?…]+/, '').replace(/\n{3,}/g, '\n\n').trim();
}

/* Sur un son faible ou un bruit, Whisper invente parfois des mots dans une autre écriture (chinois,
   japonais, coréen…), même quand on lui dit « français ». Verbe se dicte en français ou en anglais :
   ces écritures-là n'y ont pas leur place. En « Automatique », on les garde seulement quand elles font
   la plus grande partie du texte (une vraie dictée dans cette langue). */
const ETRANGER = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}\\p{Script=Cyrillic}\\p{Script=Arabic}\\p{Script=Hebrew}\\p{Script=Thai}\\p{Script=Devanagari}';
const ETRANGER_RE = new RegExp(`[${ETRANGER}][${ETRANGER}\\u3000-\\u303f\\uff00-\\uffef\\s]*`, 'gu');
export function sansCharabia(t: string, lang = 'auto'): string {
  const s = String(t || '');
  const etrangers = (s.match(new RegExp(`[${ETRANGER}]`, 'gu')) || []).length;
  if (!etrangers) return s;
  if (lang === 'auto' && etrangers > (s.match(/\p{L}/gu) || []).length / 2) return s;
  return s.replace(ETRANGER_RE, ' ').replace(/[ \t]+/g, ' ').trim();
}

/** Un morceau de la réponse détaillée de Whisper (verbose_json). */
export interface SegmentWhisper { text?: string; no_speech_prob?: number; avg_logprob?: number; compression_ratio?: number }
/** Le texte des morceaux que Whisper a vraiment entendus. On jette ceux qu'il a inventés : sans voix et
    peu sûrs (seuils d'origine de Whisper : 0,6 et -1), ou qui tournent en boucle (compression > 2,4). */
export function texteDesSegments(segs: ReadonlyArray<SegmentWhisper>): string {
  return segs.filter(g => {
    const ns = Number(g.no_speech_prob) || 0, lp = Number.isFinite(g.avg_logprob) ? Number(g.avg_logprob) : 0;
    if (ns > 0.6 && lp < -1) return false;
    return !((Number(g.compression_ratio) || 0) > 2.4);
  }).map(g => String(g.text || '').trim()).filter(Boolean).join(' ');
}

/* Commandes à la voix (v0.3) : « virgule », « point à la ligne », « nouveau paragraphe », « efface ça »…
   Whisper met souvent sa propre ponctuation autour du mot dit : on l'absorbe avant de remplacer. */
export const VOICE_CMDS: ReadonlyArray<readonly [string, string]> = [
  ['point à la ligne', '.\n'],
  ['nouveau paragraphe', '\n\n'],
  ['retour à la ligne', '\n'],
  ['nouvelle ligne', '\n'],
  ['point d[’\']interrogation', '?'],
  ['point d[’\']exclamation', '!'],
  ['point[- ]virgule', ';'],
  ['point final', '.'],
  ['virgule', ','],
  ['ouvrez les guillemets', '« '],
  ['fermez les guillemets', ' »'],
];
export const ERASE_RE = /[\s,.;:!?…]*(?<!\p{L})(?:efface|supprime|efface-moi) (?:ça|cela|la dernière phrase)(?!\p{L})[\s,.;:!?…]*/giu;

export function applyVoiceCommands(text: unknown): string {
  let s = String(text || '');
  if (!/virgule|ligne|paragraphe|point|guillemets|efface|supprime/i.test(s)) return s;
  const before = s;
  /* « efface ça » : retire la phrase qui précède la commande */
  let m: RegExpExecArray | null;
  while ((m = ERASE_RE.exec(s))) {
    const head = s.slice(0, m.index).replace(/[\s,;:]+$/, '');
    const cut = Math.max(head.lastIndexOf('. ', head.length - 2), head.lastIndexOf('! ', head.length - 2), head.lastIndexOf('? ', head.length - 2), head.lastIndexOf('\n'));
    const kept = cut >= 0 ? head.slice(0, cut + 1) : '';
    s = kept + (kept && !/\n$/.test(kept) ? ' ' : '') + s.slice(m.index + m[0].length);
    ERASE_RE.lastIndex = kept.length;
  }
  for (const [phrase, out] of VOICE_CMDS) {
    /* on absorbe espaces et ponctuation autour, mais jamais un retour à la ligne déjà posé */
    const re = new RegExp(`([ \\t\\u00A0,.;:!?…]*)(?<!\\p{L})${phrase}(?!\\p{L})[ \\t\\u00A0,.;:!?…]*`, 'giu');
    s = s.replace(re, (_: string, lead: string) => {
      if (out.startsWith('«')) return ' ' + out;
      /* « Bonjour. Nouvelle ligne. » garde le point que Whisper avait mis */
      if (out.startsWith('\n')) { const end = (lead.match(/[.!?…]/) || [''])[0]; return end + out; }
      if (out.includes('\n')) return out;
      return out + ' ';
    });
  }
  if (s === before) return s;
  /* majuscule après une fin de phrase ou un retour à la ligne */
  s = s.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/[ \t]{2,}/g, ' ');
  s = s.replace(/(^|[.!?]\s+|\n)(\p{Ll})/gu, (_: string, a: string, b: string) => a + b.toUpperCase());
  return s.trim();
}

export const countWords = (t: unknown): number => (String(t).trim().match(/\S+/g) || []).length;

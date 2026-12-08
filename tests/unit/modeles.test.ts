import { describe, expect, test } from 'vitest';
import { avecSecours, dureePause, essayerUnAutre, estDuTexte, extrasDuModele, modelesAEssayer, politique } from '@lib/modeles';

// La liste que Groq donne en décembre 2026 (voix, filtres et modèles de texte mêlés)
const GROQ = ['whisper-large-v3', 'whisper-large-v3-turbo', 'openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'openai/gpt-oss-safeguard-20b', 'qwen/qwen3.8-27b', 'canopylabs/orpheus-v1-english', 'meta-llama/llama-prompt-guard-2-86m', 'groq/compound'];
const PREFER = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

describe('quel modèle essayer', () => {
  test('les préférés que Groq propose, puis ses autres modèles de texte, jamais la voix ni les filtres', () => {
    expect(modelesAEssayer(PREFER, GROQ)).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b']);
  });

  test('le modèle retenu passe en premier tant que le fournisseur le propose ; retiré, il cède sa place', () => {
    expect(modelesAEssayer(PREFER, GROQ, 'openai/gpt-oss-20b')[0]).toBe('openai/gpt-oss-20b');
    expect(modelesAEssayer(PREFER, GROQ, 'llama-3.3-70b-versatile')[0]).toBe('openai/gpt-oss-120b'); // coupé le 16 août 2026
  });

  test('sans liste (injoignable) : le retenu, puis les préférés tels quels', () => {
    expect(modelesAEssayer(PREFER, null, 'x')).toEqual(['x', ...PREFER]);
    expect(modelesAEssayer(PREFER, null)).toEqual(PREFER);
  });

  test('si le fournisseur ne propose aucun préféré, son premier modèle de texte', () => {
    expect(modelesAEssayer(PREFER, ['whisper-large-v3-turbo', 'llama-3.3-70b-versatile'])).toEqual(['llama-3.3-70b-versatile']);
    expect(modelesAEssayer(PREFER, ['whisper-large-v3'])).toEqual([]);
  });

  test('voix, images, filtres et recherche ne sont pas du texte', () => {
    for (const id of ['whisper-large-v3', 'gpt-4o-mini-tts', 'openai/gpt-oss-safeguard-20b', 'gpt-image-1', 'omni-moderation-latest', 'text-embedding-3-small', 'groq/compound', 'gpt-4o-search-preview']) {
      expect(estDuTexte(id), id).toBe(false);
    }
    expect(estDuTexte('openai/gpt-oss-120b')).toBe(true);
  });
});

describe('paramètres et refus', () => {
  test('GPT-OSS chez Groq : réflexion courte et gardée hors du texte ; rien pour les autres modèles', () => {
    expect(extrasDuModele('groq', 'openai/gpt-oss-120b')).toEqual({ reasoning_effort: 'low', include_reasoning: false });
    expect(extrasDuModele('groq', 'qwen/qwen3.8-27b')).toEqual({});
    expect(extrasDuModele('openai', 'gpt-4.1-mini')).toEqual({});
  });

  test('retiré, trop gros, limite ou panne : un autre modèle ; clé refusée : non', () => {
    for (const s of [400, 404, 413, 429, 500, 503]) expect(essayerUnAutre(s), String(s)).toBe(true);
    for (const s of [401, 403]) expect(essayerUnAutre(s), String(s)).toBe(false);
  });

  test('le repos suit Retry-After, entre 1 minute et 6 heures, 10 minutes sans indication', () => {
    expect(dureePause('120')).toBe(120_000);
    expect(dureePause('5')).toBe(60_000);
    expect(dureePause('86400')).toBe(6 * 3_600_000);
    expect(dureePause(null)).toBe(600_000);
    expect(dureePause('pas une date')).toBe(600_000);
    expect(dureePause('Tue, 08 Dec 2026 03:30:00 GMT', Date.parse('2026-12-08T03:00:00Z'))).toBe(30 * 60_000);
  });
});

describe('avec secours', () => {
  const rep = (statut: number) => new Response(statut === 200 ? '{}' : '{"error":{}}', { status: statut });
  // `prochain` comme dans l'app : la liste dans l'ordre, sans ce qui a déjà été essayé
  const dans = (liste: string[]) => async (essayes: ReadonlySet<string>) => liste.find((m) => !essayes.has(m)) ?? null;

  test('le premier à sa limite (429) : le second répond, et le refus est signalé', async () => {
    const envoyes: string[] = [];
    const refuses: string[] = [];
    const r = await avecSecours(dans(PREFER), async (m) => { envoyes.push(m); return rep(m === PREFER[0] ? 429 : 200); }, (m) => refuses.push(m));
    expect(r.reponse?.ok).toBe(true);
    expect(r.modele).toBe('openai/gpt-oss-20b');
    expect(envoyes).toEqual(PREFER);
    expect(refuses).toEqual(['openai/gpt-oss-120b']);
  });

  test('un modèle retiré (404) : le suivant répond', async () => {
    const r = await avecSecours(dans(['llama-3.3-70b-versatile', ...PREFER]), async (m) => rep(m.startsWith('llama') ? 404 : 200));
    expect(r.modele).toBe('openai/gpt-oss-120b');
    expect(r.refus).toEqual(['llama-3.3-70b-versatile 404']);
  });

  test('une clé refusée (401) : un seul essai', async () => {
    const envoyes: string[] = [];
    const r = await avecSecours(dans(PREFER), async (m) => { envoyes.push(m); return rep(401); });
    expect(r.reponse?.status).toBe(401);
    expect(envoyes).toHaveLength(1);
  });

  test('trois essais au plus, puis le dernier refus remonte', async () => {
    const envoyes: string[] = [];
    const r = await avecSecours(dans(['a', 'b', 'c', 'd']), async (m) => { envoyes.push(m); return rep(503); });
    expect(envoyes).toEqual(['a', 'b', 'c']);
    expect(r.reponse?.status).toBe(503);
    expect(r.refus).toEqual(['a 503', 'b 503', 'c 503']);
  });

  test('plus rien à essayer (tous au repos) : aucune réponse', async () => {
    const r = await avecSecours(async () => null, async () => rep(200));
    expect(r.reponse).toBeNull();
    expect(r.modele).toBeNull();
  });

  test('une erreur de réseau au premier essai remonte telle quelle', async () => {
    await expect(avecSecours(dans(PREFER), async () => { throw new TypeError('Failed to fetch'); })).rejects.toThrow('Failed to fetch');
  });

  test('une coupure après une limite : la limite est rendue, pas la coupure', async () => {
    const r = await avecSecours(dans(PREFER), async (m) => { if (m === PREFER[0]) return rep(429); throw new DOMException('coupé', 'AbortError'); });
    expect(r.reponse?.status).toBe(429);
    expect(r.modele).toBe(PREFER[0]);
  });
});

describe('ailleurs que chez Groq, la limite vaut pour tout le compte', () => {
  const rep = (statut: number) => new Response('{}', { status: statut });
  const dans = (liste: string[]) => async (essayes: ReadonlySet<string>) => liste.find((m) => !essayes.has(m)) ?? null;
  const OPENAI = ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-5-mini'];

  test('Groq : 3 essais, relance sur limite et panne ; ailleurs : 2 essais, seulement pour un modèle retiré', () => {
    expect(politique('groq').max).toBe(3);
    expect(politique('groq').relancer(429)).toBe(true);
    for (const pid of ['openai', 'mistral']) {
      const p = politique(pid);
      expect(p.max).toBe(2);
      expect([400, 404].map(p.relancer)).toEqual([true, true]);
      expect([401, 413, 429, 500, 503].map(p.relancer)).toEqual([false, false, false, false, false]);
    }
  });

  test('OpenAI sans crédit (429) : un seul essai, aucun modèle de plus', async () => {
    const envoyes: string[] = [];
    const r = await avecSecours(dans(OPENAI), async (m) => { envoyes.push(m); return rep(429); }, undefined, politique('openai'));
    expect(envoyes).toEqual(['gpt-4.1-mini']);
    expect(r.reponse?.status).toBe(429);
  });

  test('OpenAI, modèle retiré (404) : le suivant, puis on s’arrête', async () => {
    const envoyes: string[] = [];
    const r = await avecSecours(dans(OPENAI), async (m) => { envoyes.push(m); return rep(404); }, undefined, politique('openai'));
    expect(envoyes).toEqual(['gpt-4.1-mini', 'gpt-4o-mini']);
    expect(r.reponse?.status).toBe(404);
  });
});

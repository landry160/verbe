import { describe, expect, test } from 'vitest';
import { applyVoiceCommands, cleanTranscript, countWords, sansCharabia, texteDesSegments } from '@lib/texte';

describe('commandes à la voix', () => {
  // [ce que Whisper renvoie, ce que Verbe doit écrire]
  const cas: [string, string][] = [
    ['Bonjour, virgule, comment ça va, point d\'interrogation.', 'Bonjour, comment ça va?'],
    ['Premier point. Nouvelle ligne. Deuxième point.', 'Premier point.\nDeuxième point.'],
    ['Liste point à la ligne suite', 'Liste.\nSuite'],
    ['Ligne un retour à la ligne ligne deux', 'Ligne un\nLigne deux'],
    ['Intro. Nouveau paragraphe. Corps du texte.', 'Intro.\n\nCorps du texte.'],
    ['Il a fini point-virgule ensuite on part', 'Il a fini; ensuite on part'],
    ['Quelle surprise point d\'exclamation', 'Quelle surprise!'],
    ['Fin du texte point final', 'Fin du texte.'],
    ['Il a dit ouvrez les guillemets oui fermez les guillemets ensuite', 'Il a dit « oui » ensuite'],
    ['Je pars demain. Je reste ici. Efface ça. Je rentre lundi.', 'Je pars demain. Je rentre lundi.'],
    ['Mettre au point le projet, c\'est à la ligne de départ que tout commence.', 'Mettre au point le projet, c\'est à la ligne de départ que tout commence.'],
    ['Un texte sans aucune commande.', 'Un texte sans aucune commande.'],
  ];
  test.each(cas)('« %s »', (dit, attendu) => {
    expect(applyVoiceCommands(dit)).toBe(attendu);
  });
  test('rien à faire : le texte est rendu tel quel, même vide', () => {
    expect(applyVoiceCommands('')).toBe('');
    expect(applyVoiceCommands(null)).toBe('');
  });
});

describe('nettoyage de la transcription', () => {
  test('retire les guillemets autour et les « sous-titres » inventés par Whisper', () => {
    expect(cleanTranscript('« Bonjour à tous. »')).toBe('Bonjour à tous.');
    expect(cleanTranscript('Merci. Sous-titrage Société Radio-Canada.')).toBe('Merci.');
    expect(cleanTranscript('Bonjour.   Sous-titres réalisés par la communauté d\'Amara.org')).toBe('Bonjour.');
  });
  test('resserre les espaces et les lignes vides, garde le reste', () => {
    expect(cleanTranscript('Un  deux\r\n\n\n\ntrois')).toBe('Un deux\n\ntrois');
    expect(cleanTranscript('Le sous-titre du film est beau.')).toBe('Le sous-titre du film est beau.');
  });
});

test('compte des mots', () => {
  expect(countWords('  Bonjour, ceci est  un test. ')).toBe(5);
  expect(countWords('')).toBe(0);
});

describe('charabia de Whisper', () => {
  test('retire le chinois, le japonais et le coréen inventés dans une dictée en français', () => {
    expect(cleanTranscript('Bonjour à tous 謝謝收看 on se voit demain.', 'fr')).toBe('Bonjour à tous on se voit demain.');
    expect(cleanTranscript('C’est prêt. ご視聴ありがとうございました。', 'fr')).toBe('C’est prêt.');
    expect(cleanTranscript('구독 좋아요', 'en')).toBe('');
    expect(cleanTranscript('字幕由Amara.org社区提供', 'fr')).toBe('');
  });
  test('en automatique, garde une vraie dictée dans une autre écriture', () => {
    expect(cleanTranscript('你好，我们明天见。', 'auto')).toBe('你好，我们明天见。');
    expect(cleanTranscript('On part demain matin 谢谢', 'auto')).toBe('On part demain matin');
  });
  test('un texte sans autre écriture ne change pas', () => {
    expect(sansCharabia('Le café coûte 3,50 $ à Montréal.', 'fr')).toBe('Le café coûte 3,50 $ à Montréal.');
  });
  test('« Merci d’avoir regardé » seul est jeté, pas au milieu d’une phrase', () => {
    expect(cleanTranscript('Merci d\'avoir regardé cette vidéo !', 'fr')).toBe('');
    expect(cleanTranscript('Thanks for watching.', 'en')).toBe('');
    expect(cleanTranscript('Merci d\'avoir regardé le document hier.', 'fr')).toBe('Merci d\'avoir regardé le document hier.');
  });
  test('garde les morceaux entendus, jette ceux que Whisper a inventés', () => {
    expect(texteDesSegments([
      { text: ' Bonjour Marie,', no_speech_prob: 0.01, avg_logprob: -0.2, compression_ratio: 1.3 },
      { text: ' Sous-titres', no_speech_prob: 0.9, avg_logprob: -1.4, compression_ratio: 1.1 },
      { text: ' oui oui oui oui oui oui oui oui oui oui', no_speech_prob: 0.1, avg_logprob: -0.3, compression_ratio: 3.1 },
      { text: ' à demain.', no_speech_prob: 0.7, avg_logprob: -0.4, compression_ratio: 1.2 },
    ])).toBe('Bonjour Marie, à demain.');
    expect(texteDesSegments([])).toBe('');
  });
});

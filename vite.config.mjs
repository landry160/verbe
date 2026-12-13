// Verbe se développe en fichiers (src/), et Vite les rassemble en une seule page : app/verbe.html.
// Cette page unique est ce que chargent l'app bureau (depuis le disque), GitHub Pages et les tests ;
// elle est enregistrée dans le dépôt, et la CI vérifie qu'elle correspond bien aux sources.
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const ici = chemin => fileURLToPath(new URL(chemin, import.meta.url));

/* Les fichiers de src/app/ forment UN SEUL module, rassemblés dans l'ordre de leur numéro :
   le code garde exactement l'ordre et la portée de l'ancien script unique (pas de module qui
   s'exécuterait avant un autre dont il dépend). La logique autonome vit, elle, dans de vrais
   modules (src/lib/), importés normalement. */
const VIRTUEL = 'virtual:verbe-app';
const RESOLU = '\0verbe-app';
function assembler() {
  const dossier = ici('./src/app/');
  return {
    name: 'verbe-assembler',
    resolveId(id) {
      return id === VIRTUEL ? RESOLU : null;
    },
    load(id) {
      if (id !== RESOLU) return null;
      const fichiers = fs.readdirSync(dossier).filter(f => /^\d\d-.+\.js$/.test(f)).sort();
      for (const f of fichiers) this.addWatchFile(path.join(dossier, f));
      return fichiers.map(f => fs.readFileSync(path.join(dossier, f), 'utf8')).join('\n');
    },
  };
}

/* Politique de sécurité du contenu (CSP), posée dans la page : GitHub Pages ne permet pas d'en-têtes.
   Seuls les scripts écrits ici sont acceptés, chacun par son empreinte SHA-256 : un script injecté (par une dictée,
   un mot du dictionnaire…) n'a pas d'empreinte connue et le navigateur refuse de l'exécuter. Les échanges se limitent
   aux services de transcription choisis par la personne. blob: sert au module audio (AudioWorklet) ; file: à l'app de
   bureau, qui charge la page depuis le disque. Constat du bouclier, 1er déc. 2026. */
export const SERVICES = ['https://api.groq.com', 'https://api.openai.com', 'https://api.mistral.ai', 'https://generativelanguage.googleapis.com'];
/* « Signaler un problème » (version web) : la boîte des tickets du portail, seulement quand la personne envoie. */
export const TICKETS = 'https://mprlnedrtwhiikedyzjm.supabase.co';
export function politique(html) {
  const empreintes = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
    .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  return [
    "default-src 'self' file:",
    `script-src 'self' file: blob: ${empreintes.join(' ')}`,
    "style-src 'self' file: 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' file: data: https://fonts.gstatic.com",
    "img-src 'self' file: data: blob:",
    "media-src 'self' file: data: blob:",
    `connect-src 'self' file: data: blob: ${SERVICES.join(' ')} ${TICKETS}`,
    "worker-src 'self' file: blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
}
function securite() {
  return {
    name: 'verbe-csp',
    apply: 'build',
    closeBundle() {
      const page = ici('./app/verbe.html');
      // Fins de ligne en LF : le navigateur change CRLF en LF avant de calculer l'empreinte d'un script, et git
      // enregistre la page en LF. Sur Windows (core.autocrlf), src/verbe.html arrive en CRLF : sans cela, le petit
      // script intégré serait refusé par la CSP et la page enregistrée ne correspondrait pas à celle de la CI. Tous les CR
      // partent (pas seulement CRLF) : le paquet peut contenir des CR doubles, sinon une ligne vide de trop.
      const html = fs.readFileSync(page, 'utf8').replace(/\r/g, '').replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
      const meta = `<meta http-equiv="Content-Security-Policy" content="${politique(html)}">\n    <meta name="referrer" content="strict-origin-when-cross-origin">`;
      if (!/<meta charset="[^"]*">/i.test(html)) throw new Error('verbe-csp : <meta charset> introuvable dans app/verbe.html');
      fs.writeFileSync(page, html.replace(/(<meta charset="[^"]*">)/i, `$1\n    ${meta}`));
    },
  };
}

export default defineConfig({
  root: ici('./src'),
  base: './',
  publicDir: ici('./public'), // polices et licences, copiées telles quelles à côté de la page
  plugins: [assembler(), viteSingleFile({ removeViteModuleLoader: true }), securite()],
  build: {
    outDir: ici('./app'),
    emptyOutDir: true,
    minify: false, // une page lisible : les erreurs restent faciles à suivre
    cssMinify: false,
    reportCompressedSize: false,
    rollupOptions: { input: ici('./src/verbe.html') },
  },
  resolve: { alias: { '@lib': ici('./src/lib') } },
  server: { port: 5173, strictPort: true },
});

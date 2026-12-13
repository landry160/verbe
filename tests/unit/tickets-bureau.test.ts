// Le relais des tickets de l'app Windows (relayerTickets) : seuls les POST vers la boîte des tickets passent par
// l'app ; la réponse et les échecs ressemblent à ceux de fetch, pour que le module « nouveautes » n'y voie rien.
import { describe, expect, it, vi } from 'vitest';
import { relayerTickets, TICKETS, type EnvoiBureau } from '@lib/aide-verbe.ts';

function monter(envoyer: EnvoiBureau) {
  const natif = vi.fn(async () => new Response('natif'));
  const cible = { fetch: natif as unknown as typeof fetch };
  relayerTickets(envoyer, cible);
  return { cible, natif };
}

const poster = (corps = '{"app":"verbe"}', signal?: AbortSignal): RequestInit => ({ method: 'POST', body: corps, signal });

describe('relayerTickets', () => {
  it('un POST vers la boîte des tickets passe par l’app, avec le corps tel quel', async () => {
    const envoyer = vi.fn<EnvoiBureau>(async () => ({ statut: 201, texte: '{"numero":"VRB-7"}' }));
    const { cible, natif } = monter(envoyer);
    const r = await cible.fetch(TICKETS, poster('{"message":"bonjour"}'));
    expect(envoyer).toHaveBeenCalledWith('{"message":"bonjour"}', expect.any(String));
    expect(natif).not.toHaveBeenCalled();
    expect(r.status).toBe(201);
    expect(r.ok).toBe(true);
    expect(await r.json()).toEqual({ numero: 'VRB-7' });
  });

  it('les autres adresses gardent le fetch du navigateur', async () => {
    const envoyer = vi.fn<EnvoiBureau>();
    const { cible, natif } = monter(envoyer);
    await cible.fetch('https://api.groq.com/openai/v1/models', { method: 'GET' });
    await cible.fetch(new URL(TICKETS + '/autre'), poster());
    expect(natif).toHaveBeenCalledTimes(2);
    expect(envoyer).not.toHaveBeenCalled();
  });

  it('un refus du portail reste un refus lisible (statut et phrase)', async () => {
    const { cible } = monter(async () => ({ statut: 403, texte: '{"erreur":"Cette page ne peut pas envoyer de message ici."}' }));
    const r = await cible.fetch(TICKETS, poster());
    expect(r.status).toBe(403);
    expect((await r.json()).erreur).toMatch(/ne peut pas envoyer/);
  });

  it('pas de réseau (statut 0) ou une erreur de l’app : TypeError, comme fetch', async () => {
    await expect(monter(async () => ({ statut: 0, texte: '' })).cible.fetch(TICKETS, poster())).rejects.toBeInstanceOf(TypeError);
    await expect(monter(async () => { throw new Error('ipc'); }).cible.fetch(TICKETS, poster())).rejects.toBeInstanceOf(TypeError);
  });

  it('une réponse sans corps (204) ne casse pas', async () => {
    const r = await monter(async () => ({ statut: 204, texte: 'ignoré' })).cible.fetch(TICKETS, poster());
    expect(r.status).toBe(204);
  });

  it('l’envoi coupé (tiroir fermé, minuterie) rend une AbortError, avant comme pendant', async () => {
    const deja = new AbortController();
    deja.abort();
    const envoyer = vi.fn<EnvoiBureau>(() => new Promise(() => {}));
    const { cible } = monter(envoyer);
    await expect(cible.fetch(TICKETS, poster(undefined, deja.signal))).rejects.toMatchObject({ name: 'AbortError' });
    expect(envoyer).not.toHaveBeenCalled();
    const pendant = new AbortController();
    const promesse = cible.fetch(TICKETS, poster(undefined, pendant.signal));
    pendant.abort();
    await expect(promesse).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('l’envoi coupé est arrêté aussi dans l’app, avec le même identifiant', async () => {
    const envoyer = vi.fn<EnvoiBureau>(() => new Promise(() => {}));
    const annuler = vi.fn();
    const cible = { fetch: vi.fn() as unknown as typeof fetch };
    relayerTickets(envoyer, cible, annuler);
    const arret = new AbortController();
    const promesse = cible.fetch(TICKETS, poster(undefined, arret.signal));
    arret.abort();
    await expect(promesse).rejects.toMatchObject({ name: 'AbortError' });
    const id = envoyer.mock.calls[0][1];
    expect(id).toMatch(/^t/);
    expect(annuler).toHaveBeenCalledWith(id);
  });

  it('autre chose qu’un POST avec un texte n’est pas envoyé', async () => {
    const envoyer = vi.fn<EnvoiBureau>();
    const { cible } = monter(envoyer);
    await expect(cible.fetch(TICKETS, { method: 'GET' })).rejects.toBeInstanceOf(TypeError);
    await expect(cible.fetch(TICKETS, { method: 'POST', body: new Blob(['x']) })).rejects.toBeInstanceOf(TypeError);
    expect(envoyer).not.toHaveBeenCalled();
  });
});

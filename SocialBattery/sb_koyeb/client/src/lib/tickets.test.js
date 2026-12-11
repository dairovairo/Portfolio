// Correr con: node --test client/src/lib/tickets.test.js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ticketModeOf, normalizeTicketUrl, ticketHost } from './tickets.js';

describe('ticketModeOf', () => {
  it('detecta el tipo de entrada del evento', () => {
    assert.equal(ticketModeOf({ tickets_enabled: true }), 'qr');
    assert.equal(ticketModeOf({ ticket_url: 'https://example.com' }), 'link');
    assert.equal(ticketModeOf({}), 'none');
    assert.equal(ticketModeOf(null), 'none');
  });
});

describe('normalizeTicketUrl', () => {
  it('acepta webs y añade https si falta', () => {
    assert.equal(normalizeTicketUrl('www.ticketmaster.es/event/123'), 'https://www.ticketmaster.es/event/123');
    assert.equal(normalizeTicketUrl(' http://entradas.com '), 'http://entradas.com/');
  });

  it('rechaza lo que no es una web', () => {
    assert.equal(normalizeTicketUrl(''), null);
    assert.equal(normalizeTicketUrl('javascript:alert(1)'), null);
    assert.equal(normalizeTicketUrl('localhost'), null);
    assert.equal(normalizeTicketUrl('ftp://files.example.com'), null);
    assert.equal(normalizeTicketUrl(`https://example.com/${'a'.repeat(500)}`), null);
  });
});

describe('ticketHost', () => {
  it('saca el dominio sin www', () => {
    assert.equal(ticketHost('https://www.ticketmaster.es/event/123'), 'ticketmaster.es');
    assert.equal(ticketHost('nada'), '');
  });
});

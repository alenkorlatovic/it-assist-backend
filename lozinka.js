const { scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const izracunajHash = promisify(scrypt);

async function provjeriLozinku(lozinka, korisnik) {
  const salt = Buffer.from(korisnik.salt, 'hex');
  const spremljeniHash = Buffer.from(korisnik.lozinkaHash, 'hex');

  const uneseniHash = await izracunajHash(lozinka, salt, 64, {
    N: 2 ** 17,
    r: 8,
    p: 1,
    maxmem: 256 * 1024 * 1024
  });

  return uneseniHash.length === spremljeniHash.length &&
    timingSafeEqual(uneseniHash, spremljeniHash);
}

module.exports = { provjeriLozinku };
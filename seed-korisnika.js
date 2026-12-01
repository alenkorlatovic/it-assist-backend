const { MongoClient } = require('mongodb');
const { randomBytes, scryptSync } = require('node:crypto');

async function dodajKorisnika() {
  const lozinka = process.env.TEST_KORISNIK_LOZINKA;
  if (!lozinka || lozinka.length < 15) {
    console.error('Za probni račun unesi lozinku od barem 15 znakova.');
    process.exitCode = 1;
    return;
  }

  const salt = randomBytes(16);
  const lozinkaHash = scryptSync(lozinka, salt, 64, {
    N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024
  }).toString('hex');

  const client = new MongoClient(process.env.MONGODB_URI);

  try {
    const korisnici = client.db('it-assist').collection('korisnici');
    await korisnici.createIndex({ email: 1 }, { unique: true });

   const uloga = process.argv.includes('--tehnicar') ? 'tehnicar' : 'zaposlenik';
const email = uloga === 'tehnicar' && process.argv.includes('--drugi')
  ? 'tehnicar2@example.com'
  : `${uloga}@example.com`;
    const rezultat = await korisnici.updateOne(
      { email },
      { $setOnInsert: { email, uloga, lozinkaHash, salt: salt.toString('hex') } },
      { upsert: true }
    );

    console.log(rezultat.upsertedCount ? 'Probni račun je dodan.' : 'Probni račun već postoji.');
  } finally {
    await client.close();
  }
}

dodajKorisnika().catch((greska) => {
  console.error('Račun nije dodan:', greska.codeName || greska.name);
  process.exitCode = 1;
});
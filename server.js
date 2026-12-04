const express = require('express')
const { MongoClient, ObjectId } = require('mongodb');
const { provjeriLozinku } = require('./lozinka');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const mongoClient = new MongoClient(process.env.MONGODB_URI);
const kolekcijaPrijava = mongoClient.db('it-assist').collection('prijave');
const kolekcijaKorisnika = mongoClient.db('it-assist').collection('korisnici');
const app = express()
if (process.env.RENDER === 'true') {
  app.set('trust proxy', 1)
}
app.use(express.json())

if (!process.env.SESSION_SECRET) {
  throw new Error('Nedostaje SESSION_SECRET u .env datoteci.');
}

app.use(session({
  name: 'it-assist.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    client: mongoClient,
    dbName: 'it-assist',
    collectionName: 'sesije'
  }),
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 8 * 60 * 60 * 1000
  }
}));
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((greska) => {
    if (greska) {
      return res.status(500).json({ poruka: 'Odjava nije uspjela.' });
    }

    res.clearCookie('it-assist.sid', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    });

    return res.json({ poruka: 'Odjava je uspješna.' });
  });
});
app.use('/api/prijave', (req, res, next) => {
  if (!req.session?.korisnikId) {
    return res.status(401).json({ poruka: 'Nisi prijavljen.' })
  }

  next()
})
app.get('/api/prijave', async (req, res) => {
  try {const korisnikId = req.session.korisnikId;
const korisnik = await kolekcijaKorisnika.findOne(
  { _id: new ObjectId(korisnikId) },
  { projection: { uloga: 1 } }
);

if (!korisnik) {
  return res.status(401).json({ poruka: 'Nisi prijavljen.' });
}

let filter;
if (korisnik.uloga === 'tehnicar') {
  filter = {
  $or: [
    { status: 'Otvorena' },
    { status: 'U radu', tehnicarId: korisnikId }
  ]
};
} else if (korisnik.uloga === 'zaposlenik') {
  filter = { prijavioKorisnikId: korisnikId };
} else {
  return res.status(403).json({ poruka: 'Nemaš ovlasti za pregled kvarova.' });
}

const zapisi = await kolekcijaPrijava.find(filter).sort({ _id: 1 }).toArray();

    const prijave = zapisi.map(({ _id, ...podaci }) => ({
      ...podaci,
      id: _id.toString()
    }));

    res.json(prijave);
  } catch {
    res.status(500).json({ poruka: 'Učitavanje prijava nije uspjelo.' });
  }
});
app.patch('/api/prijave/:id/preuzmi', async (req, res) => {
  const korisnikId = req.session?.korisnikId;
  const { id } = req.params;

  if (typeof korisnikId !== 'string' || !/^[a-f0-9]{24}$/i.test(korisnikId)) {
    return res.status(401).json({ poruka: 'Nisi prijavljen.' });
  }

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ poruka: 'ID prijave nije ispravan.' });
  }

  try {
    const korisnik = await kolekcijaKorisnika.findOne(
      { _id: new ObjectId(korisnikId) },
      { projection: { uloga: 1 } }
    );

    if (!korisnik) {
      return res.status(401).json({ poruka: 'Nisi prijavljen.' });
    }

    if (korisnik.uloga !== 'tehnicar') {
      return res.status(403).json({ poruka: 'Samo tehničar može preuzeti kvar.' });
    }

    const rezultat = await kolekcijaPrijava.updateOne(
      { _id: new ObjectId(id), status: 'Otvorena' },
      {
        $set: { status: 'U radu', tehnicarId: korisnikId },
        $push: {
          povijestStatusa: {
            izStatusa: 'Otvorena',
            uStatus: 'U radu',
            korisnikId,
            vrijeme: new Date()
          }
        }
      }
    );

    if (rezultat.matchedCount === 0) {
      return res.status(409).json({ poruka: 'Prijava nije dostupna za preuzimanje.' });
    }

    return res.json({ poruka: 'Kvar je preuzet.' });
  } catch {
    return res.status(500).json({ poruka: 'Preuzimanje kvara nije uspjelo.' });
  }
});
app.patch('/api/prijave/:id/rijesi', async (req, res) => {
  const korisnikId = req.session?.korisnikId;
  const { id } = req.params;

  if (typeof korisnikId !== 'string' || !/^[a-f0-9]{24}$/i.test(korisnikId)) {
    return res.status(401).json({ poruka: 'Nisi prijavljen.' });
  }

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ poruka: 'ID prijave nije ispravan.' });
  }

  try {
    const korisnik = await kolekcijaKorisnika.findOne(
      { _id: new ObjectId(korisnikId) },
      { projection: { uloga: 1 } }
    );

    if (korisnik?.uloga !== 'tehnicar') {
      return res.status(403).json({ poruka: 'Samo tehničar može riješiti prijavu.' });
    }

    const rezultat = await kolekcijaPrijava.updateOne(
      { _id: new ObjectId(id), status: 'U radu', tehnicarId: korisnikId },
      {
        $set: { status: 'Riješena' },
        $push: {
          povijestStatusa: {
            izStatusa: 'U radu',
            uStatus: 'Riješena',
            korisnikId,
            vrijeme: new Date()
          }
        }
      }
    );

    if (rezultat.matchedCount === 0) {
      return res.status(409).json({ poruka: 'Prijavu nije moguće označiti kao riješenu.' });
    }

    return res.json({ poruka: 'Prijava je označena kao riješena.' });
  } catch {
    return res.status(500).json({ poruka: 'Rješavanje prijave nije uspjelo.' });
  }
});
app.patch('/api/prijave/:id/zatvori', async (req, res) => {
  const korisnikId = req.session?.korisnikId;
  const { id } = req.params;

  if (typeof korisnikId !== 'string' || !/^[a-f0-9]{24}$/i.test(korisnikId)) {
    return res.status(401).json({ poruka: 'Nisi prijavljen.' });
  }

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ poruka: 'ID prijave nije ispravan.' });
  }

  try {
    const korisnik = await kolekcijaKorisnika.findOne(
      { _id: new ObjectId(korisnikId) },
      { projection: { uloga: 1 } }
    );

    if (korisnik?.uloga !== 'zaposlenik') {
      return res.status(403).json({ poruka: 'Samo zaposlenik može zatvoriti prijavu.' });
    }

    const rezultat = await kolekcijaPrijava.updateOne(
      {
        _id: new ObjectId(id),
        status: 'Riješena',
        prijavioKorisnikId: korisnikId
      },
      {
        $set: { status: 'Zatvorena' },
        $push: {
          povijestStatusa: {
            izStatusa: 'Riješena',
            uStatus: 'Zatvorena',
            korisnikId,
            vrijeme: new Date()
          }
        }
      }
    );

    if (rezultat.matchedCount === 0) {
      return res.status(409).json({ poruka: 'Prijavu nije moguće zatvoriti.' });
    }

    return res.json({ poruka: 'Prijava je zatvorena.' });
  } catch {
    return res.status(500).json({ poruka: 'Zatvaranje prijave nije uspjelo.' });
  }
});
app.patch('/api/prijave/:id/vrati-u-rad', async (req, res) => {
  const korisnikId = req.session?.korisnikId;
  const { id } = req.params;

  if (typeof korisnikId !== 'string' || !/^[a-f0-9]{24}$/i.test(korisnikId)) {
    return res.status(401).json({ poruka: 'Nisi prijavljen.' });
  }

  if (!/^[a-f0-9]{24}$/i.test(id)) {
    return res.status(400).json({ poruka: 'ID prijave nije ispravan.' });
  }

  try {
    const korisnik = await kolekcijaKorisnika.findOne(
      { _id: new ObjectId(korisnikId) },
      { projection: { uloga: 1 } }
    );

    if (korisnik?.uloga !== 'zaposlenik') {
      return res.status(403).json({ poruka: 'Samo zaposlenik može vratiti prijavu u rad.' });
    }

    const rezultat = await kolekcijaPrijava.updateOne(
      {
        _id: new ObjectId(id),
        status: 'Riješena',
        prijavioKorisnikId: korisnikId
      },
      {
        $set: { status: 'U radu' },
        $push: {
          povijestStatusa: {
            izStatusa: 'Riješena',
            uStatus: 'U radu',
            korisnikId,
            vrijeme: new Date()
          }
        }
      }
    );

    if (rezultat.matchedCount === 0) {
      return res.status(409).json({ poruka: 'Prijavu nije moguće vratiti u rad.' });
    }

    return res.json({ poruka: 'Prijava je vraćena u rad.' });
  } catch {
    return res.status(500).json({ poruka: 'Vraćanje prijave u rad nije uspjelo.' });
  }
});
app.post('/api/prijave', async (req, res) => {
  const { naslov, opis, kategorija, hitnost } = req.body ?? {};

  if (typeof naslov !== 'string' || !naslov.trim() ||
      typeof opis !== 'string' || !opis.trim()) {
    return res.status(400).json({ poruka: 'Upiši naslov i opis kvara.' });
  }

  const novaPrijava = {
    prijavioKorisnikId: req.session.korisnikId,
    naslov: naslov.trim(),
    opis: opis.trim(),
    kategorija: kategorija ?? 'Ostalo',
    hitnost: hitnost ?? 'Srednja',
    status: 'Otvorena'
  };

  try {
    const rezultat = await kolekcijaPrijava.insertOne({ ...novaPrijava });
    res.status(201).json({
      ...novaPrijava,
      id: rezultat.insertedId.toString()
    });
  } catch {
    res.status(500).json({ poruka: 'Spremanje prijave nije uspjelo.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, lozinka } = req.body ?? {};

  if (typeof email !== 'string' || !email.trim() || email.length > 254 ||
      typeof lozinka !== 'string' || !lozinka || lozinka.length > 1024) {
    return res.status(400).json({ poruka: 'Unesi e-mail i lozinku.' });
  }

  try {
    const korisnik = await kolekcijaKorisnika.findOne({
      email: email.trim().toLowerCase()
    });

    const ispravnaLozinka = await provjeriLozinku(lozinka, korisnik ?? {
      salt: '00'.repeat(16),
      lozinkaHash: '00'.repeat(64)
    });

    if (!korisnik || !ispravnaLozinka) {
      return res.status(401).json({ poruka: 'Pogrešan e-mail ili lozinka.' });
    }

        await new Promise((resolve, reject) => {
      req.session.regenerate((greska) => {
        if (greska) return reject(greska);
        resolve();
      });
    });

    req.session.korisnikId = korisnik._id.toString();

    await new Promise((resolve, reject) => {
      req.session.save((greska) => {
        if (greska) {
          delete req.session.korisnikId;
          return reject(greska);
        }
        resolve();
      });
    });

    return res.json({ poruka: 'Prijava je uspješna.' });
  } catch {
    return res.status(500).json({ poruka: 'Provjera prijave nije uspjela.' });
  }
});
async function pokreniServer() {
  await mongoClient.connect();
  app.get('/api/auth/me', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const korisnikId = req.session?.korisnikId;

  if (typeof korisnikId !== 'string' || !/^[a-f0-9]{24}$/i.test(korisnikId)) {
    return res.status(401).json({ poruka: 'Nisi prijavljen.' });
  }

  try {
    const korisnik = await kolekcijaKorisnika.findOne(
      { _id: new ObjectId(korisnikId) },
      { projection: { email: 1, uloga: 1 } }
    );

    if (!korisnik) {
      return res.status(401).json({ poruka: 'Nisi prijavljen.' });
    }

    return res.json({
      id: korisnik._id.toString(),
      email: korisnik.email,
      uloga: korisnik.uloga
    });
  } catch {
    return res.status(500).json({ poruka: 'Dohvat korisnika nije uspio.' });
  }
});

    const port = Number(process.env.PORT || 3000);
   const frontendDir = process.env.FRONTEND_DIR || '../it-assist-frontend/dist';
app.use(express.static(require('node:path').resolve(__dirname, frontendDir)));
  const host = process.env.HOST || '127.0.0.1';
  app.listen(port, host, () => {
    console.log('IT-Assist API radi. MongoDB je spojen.');
  });
}

pokreniServer().catch(() => {
  console.error('Povezivanje s MongoDB-om nije uspjelo.');
  process.exitCode = 1;
});
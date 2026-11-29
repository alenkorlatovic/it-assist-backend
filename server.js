const express = require('express')
const { MongoClient } = require('mongodb');
const mongoClient = new MongoClient(process.env.MONGODB_URI);
const kolekcijaPrijava = mongoClient.db('it-assist').collection('prijave');
const app = express()
app.use(express.json())

app.get('/api/prijave', async (req, res) => {
  try {
    const zapisi = await kolekcijaPrijava.find().sort({ _id: 1 }).toArray();
    const prijave = zapisi.map(({ _id, ...podaci }) => ({
      ...podaci,
      id: _id.toString()
    }));

    res.json(prijave);
  } catch {
    res.status(500).json({ poruka: 'Učitavanje prijava nije uspjelo.' });
  }
});

app.post('/api/prijave', async (req, res) => {
  const { naslov, opis, kategorija, hitnost } = req.body ?? {};

  if (typeof naslov !== 'string' || !naslov.trim() ||
      typeof opis !== 'string' || !opis.trim()) {
    return res.status(400).json({ poruka: 'Upiši naslov i opis kvara.' });
  }

  const novaPrijava = {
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

async function pokreniServer() {
  await mongoClient.connect();

  app.listen(3000, '127.0.0.1', () => {
    console.log('IT-Assist API radi. MongoDB je spojen.');
  });
}

pokreniServer().catch(() => {
  console.error('Povezivanje s MongoDB-om nije uspjelo.');
  process.exitCode = 1;
});
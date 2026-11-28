const express = require('express')
const app = express()
app.use(express.json())
const prijave = [
  { id: 1, naslov: 'Pisač ne ispisuje', status: 'Otvorena' }
]

app.get('/api/prijave', (req, res) => {
  res.json(prijave)
})
let sljedeciId = 2

app.post('/api/prijave', (req, res) => {
  const { naslov, opis, kategorija, hitnost } = req.body ?? {}

  if (typeof naslov !== 'string' || !naslov.trim() ||
      typeof opis !== 'string' || !opis.trim()) {
    return res.status(400).json({ poruka: 'Upiši naslov i opis kvara.' })
  }

  const novaPrijava = {
    id: sljedeciId++,
    naslov: naslov.trim(),
    opis: opis.trim(),
    kategorija: kategorija ?? 'Ostalo',
    hitnost: hitnost ?? 'Srednja',
    status: 'Otvorena'
  }

  prijave.push(novaPrijava)
  res.status(201).json(novaPrijava)
})

app.listen(3000, '127.0.0.1', () => {
  console.log('IT-Assist API radi: http://127.0.0.1:3000/api/prijave')
})
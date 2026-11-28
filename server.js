const express = require('express')
const app = express()
const prijave = [
  { id: 1, naslov: 'Pisač ne ispisuje', status: 'Otvorena' }
]

app.get('/api/prijave', (req, res) => {
  res.json(prijave)
})

app.listen(3000, '127.0.0.1', () => {
  console.log('IT-Assist API radi: http://127.0.0.1:3000/api/prijave')
})
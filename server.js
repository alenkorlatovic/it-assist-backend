const express = require('express')
const app = express()

app.get('/api/prijave', (req, res) => {
  res.json([])
})

app.listen(3000, '127.0.0.1', () => {
  console.log('IT-Assist API radi: http://127.0.0.1:3000/api/prijave')
})
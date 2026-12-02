const express = require('express');
const path = require('path');

const app = express();
const PORT = 3300;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.json({ message: 'API Regram está funcionando.' });
});

app.listen(PORT, () => {
  console.log(`Servidor Regram disponível em http://localhost:${PORT}`);
});

const express = require('express');
const path = require('path');
require('dotenv').config();
const { testConnection } = require('./config/database');
const usuariosRoutes = require('./routes/usuariosRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3300;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'), { index: false }));
app.use('/api/usuarios', usuariosRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  app.listen(PORT, () => {
    console.log(`Servidor Regram disponível em http://localhost:${PORT}`);
  });

  try {
    await testConnection();
    console.log('Conexão com o banco de dados estabelecida.');
  } catch (error) {
    console.warn('Banco de dados indisponível; a página inicial permanece acessível:', error.message);
  }
}

startServer();

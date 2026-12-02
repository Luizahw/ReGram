const express = require('express');
const path = require('path');
require('dotenv').config();
const { testConnection } = require('./config/database');
const usuariosRoutes = require('./routes/usuariosRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3300;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/usuarios', usuariosRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'API Regram está funcionando.' });
});

async function startServer() {
  try {
    await testConnection();
    console.log('Conexão com o banco de dados estabelecida.');
  } catch (error) {
    console.error('Não foi possível conectar ao banco de dados:', error.message);
    process.exitCode = 1;
    return;
  }

  app.listen(PORT, () => {
    console.log(`Servidor Regram disponível em http://localhost:${PORT}`);
  });
}

startServer();

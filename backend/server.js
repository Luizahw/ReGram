const express = require('express');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), override: true });
const { testConnection } = require('./config/database');
const usuariosRoutes = require('./routes/usuariosRoutes');
const postsRoutes = require('./routes/postsRoutes');
const socialRoutes = require('./routes/socialRoutes');
const storiesRoutes = require('./routes/storiesRoutes');
const messagesRoutes = require('./routes/messagesRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 3300;
const frontendPublicPath = path.join(__dirname, '..', 'frontend', 'public');
const profileUploadsPath = path.join(__dirname, 'uploads', 'perfis');

app.use(express.json());
app.use('/uploads/perfis', express.static(profileUploadsPath, { dotfiles: 'deny', index: false }));
app.use(express.static(frontendPublicPath, { index: false }));
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/stories', storiesRoutes);
app.use('/api/mensagens', messagesRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(frontendPublicPath, 'index.html'));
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

const express = require('express');
const { cadastrarUsuario, loginUsuario } = require('../controllers/usuariosController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/cadastro', cadastrarUsuario);
router.post('/login', loginUsuario);
router.get('/teste-protegido', authMiddleware, (req, res) => {
  res.status(200).json({
    mensagem: 'Token válido. Rota protegida acessada com sucesso.',
    id_usuario: req.usuario.id_usuario,
  });
});

module.exports = router;

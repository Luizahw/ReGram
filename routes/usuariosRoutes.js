const express = require('express');
const {
  cadastrarUsuario,
  loginUsuario,
  obterPerfil,
  atualizarPerfil,
  buscarUsuarios,
} = require('../controllers/usuariosController');
const authMiddleware = require('../middlewares/authMiddleware');

const router = express.Router();

router.post('/cadastro', cadastrarUsuario);
router.post('/login', loginUsuario);
router.get('/', buscarUsuarios);
router.get('/teste-protegido', authMiddleware, (req, res) => {
  res.status(200).json({
    mensagem: 'Token válido. Rota protegida acessada com sucesso.',
    id_usuario: req.usuario.id_usuario,
  });
});
router.get('/:id', obterPerfil);
router.put('/:id', authMiddleware, atualizarPerfil);

module.exports = router;

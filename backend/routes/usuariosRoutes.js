const express = require('express');
const {
  cadastrarUsuario,
  loginUsuario,
  obterPerfil,
  atualizarPerfil,
  atualizarFotoPerfil,
  buscarUsuarios,
} = require('../controllers/usuariosController');
const authMiddleware = require('../middlewares/authMiddleware');
const { handleProfilePhotoUpload } = require('../middlewares/profilePhotoUploadMiddleware');
const { pool } = require('../config/database');

const router = express.Router();

function requireProfileOwner(req, res, next) {
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ mensagem: 'ID de usuário inválido.' });
  }
  if (Number(req.usuario.id_usuario) !== Number(req.params.id)) {
    return res.status(403).json({ mensagem: 'Você só pode alterar a foto do próprio perfil.' });
  }
  return next();
}

router.post('/cadastro', cadastrarUsuario);
router.post('/login', loginUsuario);
router.get('/', buscarUsuarios);
router.get('/teste-protegido', authMiddleware, (req, res) => {
  res.status(200).json({
    mensagem: 'Token válido. Rota protegida acessada com sucesso.',
    id_usuario: req.usuario.id_usuario,
  });
});
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id_usuario,u.nome,u.username,u.email,u.bio,u.foto_perfil,
        (SELECT COUNT(*) FROM posts p WHERE p.id_usuario=u.id_usuario) quantidade_posts,
        (SELECT COUNT(*) FROM seguidores s WHERE s.id_seguindo=u.id_usuario) quantidade_seguidores,
        (SELECT COUNT(*) FROM seguidores s WHERE s.id_seguidor=u.id_usuario) quantidade_seguindo
       FROM usuarios u WHERE u.id_usuario=?`, [req.usuario.id_usuario]);
    return rows.length ? res.json(rows[0]) : res.status(404).json({ mensagem: 'Usuário não encontrado.' });
  } catch (error) { return res.status(500).json({ mensagem: 'Não foi possível carregar o perfil.' }); }
});
router.put('/:id/foto-perfil', authMiddleware, requireProfileOwner, handleProfilePhotoUpload, atualizarFotoPerfil);
router.get('/:id', obterPerfil);
router.put('/:id', authMiddleware, atualizarPerfil);

module.exports = router;

const express = require('express');
const { cadastrarUsuario } = require('../controllers/usuariosController');

const router = express.Router();

router.post('/cadastro', cadastrarUsuario);

module.exports = router;

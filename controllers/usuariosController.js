const bcrypt = require('bcrypt');
const { pool } = require('../config/database');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SENHA_MINIMA = 6;
const BCRYPT_ROUNDS = 12;

async function cadastrarUsuario(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const senha = typeof body.senha === 'string' ? body.senha : '';

  if (!nome || !username || !email || !senha) {
    return res.status(400).json({ mensagem: 'Todos os campos são obrigatórios.' });
  }

  if (nome.length > 120 || username.length > 30 || email.length > 255) {
    return res.status(400).json({ mensagem: 'Um ou mais campos excedem o tamanho permitido.' });
  }

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ mensagem: 'Informe um e-mail válido.' });
  }

  if (senha.length < SENHA_MINIMA) {
    return res.status(400).json({ mensagem: `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.` });
  }

  try {
    const [existentes] = await pool.execute(
      'SELECT username, email FROM usuarios WHERE username = ? OR email = ? LIMIT 2',
      [username, email],
    );

    if (existentes.some((usuario) => usuario.username === username)) {
      return res.status(409).json({ mensagem: 'Este username já está em uso.' });
    }

    if (existentes.some((usuario) => usuario.email === email)) {
      return res.status(409).json({ mensagem: 'Este e-mail já está cadastrado.' });
    }

    const senhaHash = await bcrypt.hash(senha, BCRYPT_ROUNDS);

    await pool.execute(
      'INSERT INTO usuarios (nome, username, email, senha) VALUES (?, ?, ?, ?)',
      [nome, username, email, senhaHash],
    );

    return res.status(201).json({ mensagem: 'Usuário cadastrado com sucesso.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ mensagem: 'Username ou e-mail já cadastrado.' });
    }

    console.error('Erro ao cadastrar usuário:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível cadastrar o usuário.' });
  }
}

module.exports = { cadastrarUsuario };

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const fs = require('fs/promises');
const path = require('path');
const { pool } = require('../config/database');
const { uploadDir } = require('../middlewares/profilePhotoUploadMiddleware');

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

async function loginUsuario(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const senha = typeof body.senha === 'string' ? body.senha : '';

  if (!email || !senha) {
    return res.status(400).json({ mensagem: 'E-mail e senha são obrigatórios.' });
  }

  if (!EMAIL_REGEX.test(email)) {
    return res.status(400).json({ mensagem: 'Informe um e-mail válido.' });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ mensagem: 'A autenticação não está configurada no servidor.' });
  }

  try {
    const [usuarios] = await pool.execute(
      'SELECT id_usuario, senha FROM usuarios WHERE email = ? LIMIT 1',
      [email],
    );
    const usuario = usuarios[0];

    if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
      return res.status(401).json({ mensagem: 'E-mail ou senha incorretos.' });
    }

    const token = jwt.sign(
      { id_usuario: usuario.id_usuario },
      process.env.JWT_SECRET,
      { expiresIn: '1d' },
    );

    return res.status(200).json({
      mensagem: 'Login realizado com sucesso.',
      token,
    });
  } catch (error) {
    console.error('Erro ao realizar login:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível realizar o login.' });
  }
}

function parseUsuarioId(id) {
  if (!/^\d+$/.test(id)) {
    return null;
  }

  const usuarioId = Number(id);
  return Number.isSafeInteger(usuarioId) && usuarioId > 0 ? usuarioId : null;
}

async function obterPerfil(req, res) {
  const usuarioId = parseUsuarioId(req.params.id);

  if (!usuarioId) {
    return res.status(400).json({ mensagem: 'ID de usuário inválido.' });
  }

  try {
    const [usuarios] = await pool.execute(
      `SELECT
         u.id_usuario,
         u.nome,
         u.username,
         u.bio,
         u.foto_perfil,
         (SELECT COUNT(*) FROM posts p WHERE p.id_usuario = u.id_usuario) AS quantidade_posts,
         (SELECT COUNT(*) FROM seguidores s WHERE s.id_seguindo = u.id_usuario) AS quantidade_seguidores,
         (SELECT COUNT(*) FROM seguidores s WHERE s.id_seguidor = u.id_usuario) AS quantidade_seguindo
       FROM usuarios u
       WHERE u.id_usuario = ?`,
      [usuarioId],
    );

    if (usuarios.length === 0) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
    }

    return res.status(200).json(usuarios[0]);
  } catch (error) {
    console.error('Erro ao buscar perfil:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível buscar o perfil.' });
  }
}

async function atualizarPerfil(req, res) {
  const usuarioId = parseUsuarioId(req.params.id);

  if (!usuarioId) {
    return res.status(400).json({ mensagem: 'ID de usuário inválido.' });
  }

  if (Number(req.usuario.id_usuario) !== usuarioId) {
    return res.status(403).json({ mensagem: 'Você só pode editar o próprio perfil.' });
  }

  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
    ? req.body
    : {};
  const camposPermitidos = ['nome', 'username', 'bio', 'foto_perfil'];
  const camposRecebidos = Object.keys(body);

  if (camposRecebidos.some((campo) => !camposPermitidos.includes(campo))) {
    return res.status(400).json({ mensagem: 'A requisição contém campos não permitidos.' });
  }

  if (camposRecebidos.length === 0) {
    return res.status(400).json({ mensagem: 'Informe ao menos um campo para atualizar.' });
  }

  const atualizacoes = {};

  if (Object.hasOwn(body, 'nome')) {
    if (typeof body.nome !== 'string' || !body.nome.trim() || body.nome.trim().length > 120) {
      return res.status(400).json({ mensagem: 'Nome inválido.' });
    }
    atualizacoes.nome = body.nome.trim();
  }

  if (Object.hasOwn(body, 'username')) {
    if (typeof body.username !== 'string' || !body.username.trim() || body.username.trim().length > 30) {
      return res.status(400).json({ mensagem: 'Username inválido.' });
    }
    atualizacoes.username = body.username.trim().toLowerCase();
  }

  if (Object.hasOwn(body, 'bio')) {
    if (body.bio !== null && (typeof body.bio !== 'string' || body.bio.length > 65535)) {
      return res.status(400).json({ mensagem: 'Bio inválida.' });
    }
    atualizacoes.bio = body.bio;
  }

  if (Object.hasOwn(body, 'foto_perfil')) {
    if (body.foto_perfil !== null
      && (typeof body.foto_perfil !== 'string' || body.foto_perfil.length > 2048)) {
      return res.status(400).json({ mensagem: 'Foto de perfil inválida.' });
    }
    atualizacoes.foto_perfil = body.foto_perfil;
  }

  try {
    const [existentes] = await pool.execute(
      'SELECT id_usuario FROM usuarios WHERE id_usuario = ? LIMIT 1',
      [usuarioId],
    );

    if (existentes.length === 0) {
      return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
    }

    const colunas = Object.keys(atualizacoes);
    const setClause = colunas.map((coluna) => `${coluna} = ?`).join(', ');
    const valores = colunas.map((coluna) => atualizacoes[coluna]);

    await pool.execute(
      `UPDATE usuarios SET ${setClause} WHERE id_usuario = ?`,
      [...valores, usuarioId],
    );

    return res.status(200).json({ mensagem: 'Perfil atualizado com sucesso.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ mensagem: 'Este username já está em uso.' });
    }

    console.error('Erro ao atualizar perfil:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível atualizar o perfil.' });
  }
}

async function atualizarFotoPerfil(req, res) {
  const usuarioId = parseUsuarioId(req.params.id);
  if (!usuarioId) {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    return res.status(400).json({ mensagem: 'ID de usuário inválido.' });
  }

  if (Number(req.usuario.id_usuario) !== usuarioId) {
    if (req.file) await fs.unlink(req.file.path).catch(() => {});
    return res.status(403).json({ mensagem: 'Você só pode alterar a foto do próprio perfil.' });
  }

  if (!req.file) {
    return res.status(400).json({ mensagem: 'Selecione uma imagem de perfil.' });
  }

  const fotoPerfil = `/uploads/perfis/${req.file.filename}`;

  try {
    const [usuarios] = await pool.execute(
      'SELECT foto_perfil FROM usuarios WHERE id_usuario = ? LIMIT 1',
      [usuarioId],
    );

    if (usuarios.length === 0) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
    }

    const fotoAnterior = usuarios[0].foto_perfil;
    await pool.execute(
      'UPDATE usuarios SET foto_perfil = ? WHERE id_usuario = ?',
      [fotoPerfil, usuarioId],
    );

    if (typeof fotoAnterior === 'string' && fotoAnterior.startsWith('/uploads/perfis/')) {
      const nomeAnterior = path.basename(fotoAnterior);
      const caminhoAnterior = path.join(uploadDir, nomeAnterior);
      await fs.unlink(caminhoAnterior).catch(() => {});
    }

    return res.status(200).json({ foto_perfil: fotoPerfil });
  } catch (error) {
    await fs.unlink(req.file.path).catch(() => {});
    console.error('Erro ao salvar foto de perfil:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível atualizar a foto de perfil.' });
  }
}

async function buscarUsuarios(req, res) {
  const busca = typeof req.query.busca === 'string' ? req.query.busca.trim() : '';

  if (busca.length > 100) {
    return res.status(400).json({ mensagem: 'O termo de busca deve ter até 100 caracteres.' });
  }

  try {
    const termo = `%${busca}%`;
    const [usuarios] = await pool.execute(
      `SELECT id_usuario, nome, username, bio, foto_perfil
       FROM usuarios
       WHERE nome LIKE ? OR username LIKE ?
       ORDER BY username
       LIMIT 50`,
      [termo, termo],
    );

    return res.status(200).json(usuarios);
  } catch (error) {
    console.error('Erro ao pesquisar usuários:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível pesquisar usuários.' });
  }
}

module.exports = {
  cadastrarUsuario,
  loginUsuario,
  obterPerfil,
  atualizarPerfil,
  atualizarFotoPerfil,
  buscarUsuarios,
};

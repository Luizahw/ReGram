const fs = require('fs/promises');
const path = require('path');
const { pool } = require('../config/database');
const { uploadDir } = require('../middlewares/uploadMiddleware');

function idFrom(value) {
  if (!/^\d+$/.test(String(value || ''))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function removeImage(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const file = path.basename(url);
  await fs.unlink(path.join(uploadDir, file)).catch(() => {});
}

async function criarPost(req, res) {
  if (!req.file) return res.status(400).json({ mensagem: 'Selecione uma imagem para publicar.' });
  const legenda = typeof req.body.legenda === 'string' ? req.body.legenda.trim() : '';
  if (legenda.length > 2200) {
    await removeImage(`/uploads/${req.file.filename}`);
    return res.status(400).json({ mensagem: 'A legenda deve ter no máximo 2.200 caracteres.' });
  }
  try {
    const [result] = await pool.execute(
      'INSERT INTO posts (id_usuario, legenda, imagem) VALUES (?, ?, ?)',
      [req.usuario.id_usuario, legenda || null, `/uploads/${req.file.filename}`],
    );
    const [rows] = await pool.execute(
      `SELECT p.id_post, p.id_usuario, p.legenda, p.imagem, p.data_publicacao,
              u.username, u.nome, u.foto_perfil, 0 AS quantidade_curtidas,
              0 AS quantidade_comentarios, 0 AS curtido
       FROM posts p JOIN usuarios u ON u.id_usuario=p.id_usuario WHERE p.id_post=?`,
      [result.insertId],
    );
    return res.status(201).json(rows[0]);
  } catch (error) {
    await removeImage(`/uploads/${req.file.filename}`);
    console.error('Erro ao criar publicação:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível criar a publicação.' });
  }
}

async function listarFeed(req, res) {
  const viewer = req.usuario.id_usuario;
  const explore = req.query.explorar === 'true';
  try {
    const [posts] = await pool.execute(
      `SELECT p.id_post, p.id_usuario, p.legenda, p.imagem, p.data_publicacao,
              u.username, u.nome, u.foto_perfil,
              (SELECT COUNT(*) FROM curtidas c WHERE c.id_post=p.id_post) AS quantidade_curtidas,
              (SELECT COUNT(*) FROM comentarios cm WHERE cm.id_post=p.id_post) AS quantidade_comentarios,
              EXISTS(SELECT 1 FROM curtidas cv WHERE cv.id_post=p.id_post AND cv.id_usuario=?) AS curtido,
              EXISTS(SELECT 1 FROM posts_salvos sv WHERE sv.id_post=p.id_post AND sv.id_usuario=?) AS salvo
       FROM posts p JOIN usuarios u ON u.id_usuario=p.id_usuario
       ${explore ? '' : 'WHERE p.id_usuario=? OR EXISTS(SELECT 1 FROM seguidores s WHERE s.id_seguidor=? AND s.id_seguindo=p.id_usuario)'}
       ORDER BY p.data_publicacao DESC LIMIT 60`,
      explore ? [viewer, viewer] : [viewer, viewer, viewer, viewer],
    );
    return res.json(posts);
  } catch (error) {
    console.error('Erro ao carregar publicações:', error.message);
    return res.status(500).json({ mensagem: 'Não foi possível carregar as publicações.' });
  }
}

async function listarPerfilPosts(req, res) {
  const target = idFrom(req.params.id);
  if (!target) return res.status(400).json({ mensagem: 'Perfil inválido.' });
  try {
    const [posts] = await pool.execute(
      `SELECT p.id_post,p.id_usuario,p.legenda,p.imagem,p.data_publicacao,
              u.username,u.nome,u.foto_perfil,
              (SELECT COUNT(*) FROM curtidas c WHERE c.id_post=p.id_post) quantidade_curtidas,
              (SELECT COUNT(*) FROM comentarios cm WHERE cm.id_post=p.id_post) quantidade_comentarios,
              EXISTS(SELECT 1 FROM curtidas c WHERE c.id_post=p.id_post AND c.id_usuario=?) curtido
       FROM posts p JOIN usuarios u ON u.id_usuario=p.id_usuario WHERE p.id_usuario=?
       ORDER BY p.data_publicacao DESC`, [req.usuario.id_usuario, target]);
    return res.json(posts);
  } catch (error) { return res.status(500).json({ mensagem: 'Não foi possível carregar as publicações.' }); }
}

async function obterPost(req, res) {
  const postId = idFrom(req.params.id);
  if (!postId) return res.status(400).json({ mensagem: 'Publicação inválida.' });
  const user = req.usuario.id_usuario;
  const [rows] = await pool.execute(
    `SELECT p.id_post,p.id_usuario,p.legenda,p.imagem,p.data_publicacao,u.username,u.nome,u.foto_perfil,
      (SELECT COUNT(*) FROM curtidas c WHERE c.id_post=p.id_post) quantidade_curtidas,
      (SELECT COUNT(*) FROM comentarios cm WHERE cm.id_post=p.id_post) quantidade_comentarios,
      EXISTS(SELECT 1 FROM curtidas c WHERE c.id_post=p.id_post AND c.id_usuario=?) curtido,
      EXISTS(SELECT 1 FROM posts_salvos s WHERE s.id_post=p.id_post AND s.id_usuario=?) salvo
     FROM posts p JOIN usuarios u ON u.id_usuario=p.id_usuario WHERE p.id_post=?`, [user,user,postId]);
  return rows.length ? res.json(rows[0]) : res.status(404).json({ mensagem: 'Publicação não encontrada.' });
}

async function editarPost(req, res) {
  const postId = idFrom(req.params.id);
  const legenda = typeof req.body.legenda === 'string' ? req.body.legenda.trim() : null;
  if (!postId || legenda === null || legenda.length > 2200) return res.status(400).json({ mensagem: 'Dados inválidos.' });
  const [result] = await pool.execute('UPDATE posts SET legenda=? WHERE id_post=? AND id_usuario=?', [legenda || null, postId, req.usuario.id_usuario]);
  return result.affectedRows ? res.json({ mensagem: 'Legenda atualizada.' }) : res.status(404).json({ mensagem: 'Publicação não encontrada.' });
}

async function excluirPost(req, res) {
  const postId = idFrom(req.params.id);
  if (!postId) return res.status(400).json({ mensagem: 'Publicação inválida.' });
  const [rows] = await pool.execute('SELECT imagem FROM posts WHERE id_post=? AND id_usuario=?', [postId, req.usuario.id_usuario]);
  if (!rows.length) return res.status(404).json({ mensagem: 'Publicação não encontrada.' });
  await pool.execute('DELETE FROM posts WHERE id_post=? AND id_usuario=?', [postId, req.usuario.id_usuario]);
  await removeImage(rows[0].imagem);
  return res.json({ mensagem: 'Publicação removida.' });
}

async function listarSalvos(req, res) {
  const [rows] = await pool.execute(
    `SELECT p.id_post,p.id_usuario,p.legenda,p.imagem,p.data_publicacao,u.username,u.nome,u.foto_perfil,
      (SELECT COUNT(*) FROM curtidas c WHERE c.id_post=p.id_post) quantidade_curtidas,
      (SELECT COUNT(*) FROM comentarios cm WHERE cm.id_post=p.id_post) quantidade_comentarios,
      EXISTS(SELECT 1 FROM curtidas c WHERE c.id_post=p.id_post AND c.id_usuario=?) curtido,1 salvo
     FROM posts_salvos s JOIN posts p ON p.id_post=s.id_post JOIN usuarios u ON u.id_usuario=p.id_usuario
     WHERE s.id_usuario=? ORDER BY s.data_salvo DESC`, [req.usuario.id_usuario, req.usuario.id_usuario]);
  return res.json(rows);
}

async function alternarSalvo(req, res) {
  const postId = idFrom(req.params.id);
  if (!postId) return res.status(400).json({ mensagem: 'Publicação inválida.' });
  const userId = req.usuario.id_usuario;
  const [post] = await pool.execute('SELECT id_post FROM posts WHERE id_post=?', [postId]);
  if (!post.length) return res.status(404).json({ mensagem: 'Publicação não encontrada.' });
  const [saved] = await pool.execute('SELECT 1 FROM posts_salvos WHERE id_usuario=? AND id_post=?', [userId, postId]);
  if (saved.length) {
    await pool.execute('DELETE FROM posts_salvos WHERE id_usuario=? AND id_post=?', [userId, postId]);
    return res.json({ salvo: false });
  }
  await pool.execute('INSERT IGNORE INTO posts_salvos (id_usuario,id_post) VALUES (?,?)', [userId, postId]);
  return res.json({ salvo: true });
}

module.exports = { criarPost, listarFeed, listarPerfilPosts, obterPost, editarPost, excluirPost, listarSalvos, alternarSalvo };

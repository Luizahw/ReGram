const { pool } = require('../config/database');

function parseId(value) {
  if (!/^\d+$/.test(String(value || ''))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function alternarCurtida(req, res) {
  const postId = parseId(req.params.id);
  if (!postId) return res.status(400).json({ mensagem: 'Publicação inválida.' });
  const userId = req.usuario.id_usuario;
  try {
    const [posts] = await pool.execute('SELECT id_usuario FROM posts WHERE id_post=?', [postId]);
    if (!posts.length) return res.status(404).json({ mensagem: 'Publicação não encontrada.' });
    const [existing] = await pool.execute('SELECT 1 FROM curtidas WHERE id_usuario=? AND id_post=?', [userId, postId]);
    let curtido;
    if (existing.length) {
      await pool.execute('DELETE FROM curtidas WHERE id_usuario=? AND id_post=?', [userId, postId]);
      curtido = false;
    } else {
      const [insert] = await pool.execute('INSERT IGNORE INTO curtidas (id_usuario,id_post) VALUES (?,?)', [userId, postId]);
      if (insert.affectedRows && Number(posts[0].id_usuario) !== Number(userId)) {
        await pool.execute("INSERT INTO notificacoes (id_usuario,id_ator,tipo,id_post) VALUES (?,?,'curtida',?)", [posts[0].id_usuario, userId, postId]);
      }
      curtido = true;
    }
    const [[{ total }]] = await pool.execute('SELECT COUNT(*) AS total FROM curtidas WHERE id_post=?', [postId]);
    return res.json({ curtido, quantidade_curtidas: total });
  } catch (error) { return res.status(500).json({ mensagem: 'Não foi possível atualizar a curtida.' }); }
}

async function listarComentarios(req, res) {
  const postId = parseId(req.params.id);
  if (!postId) return res.status(400).json({ mensagem: 'Publicação inválida.' });
  const [rows] = await pool.execute(
    `SELECT c.id_comentario,c.id_usuario,c.comentario,c.data_comentario,u.username,u.foto_perfil
     FROM comentarios c JOIN usuarios u ON u.id_usuario=c.id_usuario
     WHERE c.id_post=? ORDER BY c.data_comentario ASC`, [postId]);
  return res.json(rows);
}

async function criarComentario(req, res) {
  const postId = parseId(req.params.id);
  const comentario = typeof req.body.comentario === 'string' ? req.body.comentario.trim() : '';
  if (!postId || !comentario || comentario.length > 1000) return res.status(400).json({ mensagem: 'O comentário deve ter entre 1 e 1.000 caracteres.' });
  const [posts] = await pool.execute('SELECT id_usuario FROM posts WHERE id_post=?', [postId]);
  if (!posts.length) return res.status(404).json({ mensagem: 'Publicação não encontrada.' });
  const [result] = await pool.execute('INSERT INTO comentarios (id_usuario,id_post,comentario) VALUES (?,?,?)', [req.usuario.id_usuario, postId, comentario]);
  if (Number(posts[0].id_usuario) !== Number(req.usuario.id_usuario)) {
    await pool.execute("INSERT INTO notificacoes (id_usuario,id_ator,tipo,id_post,id_comentario) VALUES (?,?,'comentario',?,?)", [posts[0].id_usuario, req.usuario.id_usuario, postId, result.insertId]);
  }
  const [rows] = await pool.execute(
    `SELECT c.id_comentario,c.id_usuario,c.comentario,c.data_comentario,u.username,u.foto_perfil
     FROM comentarios c JOIN usuarios u ON u.id_usuario=c.id_usuario WHERE c.id_comentario=?`, [result.insertId]);
  return res.status(201).json(rows[0]);
}

async function editarComentario(req, res) {
  const commentId = parseId(req.params.commentId);
  const text = typeof req.body.comentario === 'string' ? req.body.comentario.trim() : '';
  if (!commentId || !text || text.length > 1000) return res.status(400).json({ mensagem: 'Comentário inválido.' });
  const [result] = await pool.execute('UPDATE comentarios SET comentario=? WHERE id_comentario=? AND id_usuario=?', [text, commentId, req.usuario.id_usuario]);
  return result.affectedRows ? res.json({ mensagem: 'Comentário atualizado.' }) : res.status(404).json({ mensagem: 'Comentário não encontrado.' });
}

async function excluirComentario(req, res) {
  const commentId = parseId(req.params.commentId);
  if (!commentId) return res.status(400).json({ mensagem: 'Comentário inválido.' });
  const [result] = await pool.execute('DELETE FROM comentarios WHERE id_comentario=? AND id_usuario=?', [commentId, req.usuario.id_usuario]);
  return result.affectedRows ? res.json({ mensagem: 'Comentário removido.' }) : res.status(404).json({ mensagem: 'Comentário não encontrado.' });
}

async function alternarSeguimento(req, res) {
  const target = parseId(req.params.id);
  const actor = req.usuario.id_usuario;
  if (!target || target === Number(actor)) return res.status(400).json({ mensagem: 'Não é possível seguir este perfil.' });
  const [users] = await pool.execute('SELECT id_usuario FROM usuarios WHERE id_usuario=?', [target]);
  if (!users.length) return res.status(404).json({ mensagem: 'Perfil não encontrado.' });
  const [rows] = await pool.execute('SELECT 1 FROM seguidores WHERE id_seguidor=? AND id_seguindo=?', [actor, target]);
  if (rows.length) {
    await pool.execute('DELETE FROM seguidores WHERE id_seguidor=? AND id_seguindo=?', [actor, target]);
    return res.json({ seguindo: false });
  }
  const [insert] = await pool.execute('INSERT IGNORE INTO seguidores (id_seguidor,id_seguindo) VALUES (?,?)', [actor, target]);
  if (insert.affectedRows) await pool.execute("INSERT INTO notificacoes (id_usuario,id_ator,tipo) VALUES (?,?,'seguidor')", [target, actor]);
  return res.json({ seguindo: true });
}

async function estadoSeguimento(req, res) {
  const target = parseId(req.params.id);
  if (!target) return res.status(400).json({ mensagem: 'Perfil inválido.' });
  const [rows] = await pool.execute('SELECT 1 FROM seguidores WHERE id_seguidor=? AND id_seguindo=?', [req.usuario.id_usuario, target]);
  return res.json({ seguindo: rows.length > 0 });
}

async function listarRelacoes(req, res) {
  const target = parseId(req.params.id);
  const tipo = req.params.tipo;
  if (!target || !['seguidores','seguindo'].includes(tipo)) return res.status(400).json({ mensagem: 'Consulta inválida.' });
  const sql = tipo === 'seguidores'
    ? `SELECT u.id_usuario,u.nome,u.username,u.foto_perfil FROM seguidores s JOIN usuarios u ON u.id_usuario=s.id_seguidor WHERE s.id_seguindo=? ORDER BY s.data_seguimento DESC`
    : `SELECT u.id_usuario,u.nome,u.username,u.foto_perfil FROM seguidores s JOIN usuarios u ON u.id_usuario=s.id_seguindo WHERE s.id_seguidor=? ORDER BY s.data_seguimento DESC`;
  const [rows] = await pool.execute(sql, [target]);
  return res.json(rows);
}

async function listarNotificacoes(req, res) {
  const [rows] = await pool.execute(
    `SELECT n.id_notificacao,n.tipo,n.id_post,n.lida,n.data_criacao,u.id_usuario AS id_ator,u.username,u.foto_perfil
     FROM notificacoes n JOIN usuarios u ON u.id_usuario=n.id_ator
     WHERE n.id_usuario=? ORDER BY n.data_criacao DESC LIMIT 100`, [req.usuario.id_usuario]);
  return res.json(rows);
}

async function marcarNotificacoes(req, res) {
  const id = req.params.id === 'todas' ? null : parseId(req.params.id);
  if (req.params.id !== 'todas' && !id) return res.status(400).json({ mensagem: 'Notificação inválida.' });
  const [result] = id
    ? await pool.execute('UPDATE notificacoes SET lida=1 WHERE id_notificacao=? AND id_usuario=?', [id, req.usuario.id_usuario])
    : await pool.execute('UPDATE notificacoes SET lida=1 WHERE id_usuario=?', [req.usuario.id_usuario]);
  return res.json({ atualizadas: result.affectedRows });
}

module.exports = { alternarCurtida, listarComentarios, criarComentario, editarComentario, excluirComentario, alternarSeguimento, estadoSeguimento, listarRelacoes, listarNotificacoes, marcarNotificacoes };

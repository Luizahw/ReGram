const fs = require('fs/promises');
const path = require('path');
const { pool } = require('../config/database');
const { uploadDir } = require('../middlewares/uploadMiddleware');

function idFrom(value) {
  if (!/^\d+$/.test(String(value || ''))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
async function removeFile(url) {
  if (url && url.startsWith('/uploads/')) await fs.unlink(path.join(uploadDir, path.basename(url))).catch(() => {});
}
async function listar(req, res) {
  const user = req.usuario.id_usuario;
  const [expired] = await pool.execute('SELECT imagem FROM stories WHERE expira_em<=NOW()');
  await pool.execute('DELETE FROM stories WHERE expira_em<=NOW()');
  await Promise.all(expired.map(story => removeFile(story.imagem)));
  const [rows] = await pool.execute(
    `SELECT s.id_story,s.id_usuario,s.imagem,s.data_criacao,s.expira_em,u.username,u.foto_perfil,
      EXISTS(SELECT 1 FROM visualizacoes_stories v WHERE v.id_story=s.id_story AND v.id_usuario=?) visto
     FROM stories s JOIN usuarios u ON u.id_usuario=s.id_usuario
     WHERE s.expira_em>NOW() AND (s.id_usuario=? OR EXISTS(SELECT 1 FROM seguidores f WHERE f.id_seguidor=? AND f.id_seguindo=s.id_usuario))
     ORDER BY s.data_criacao ASC`, [user,user,user]);
  return res.json(rows);
}
async function criar(req, res) {
  if (!req.file) return res.status(400).json({ mensagem: 'Selecione uma imagem.' });
  const url = `/uploads/${req.file.filename}`;
  try {
    const [result] = await pool.execute('INSERT INTO stories (id_usuario,imagem,expira_em) VALUES (?,?,DATE_ADD(NOW(),INTERVAL 24 HOUR))', [req.usuario.id_usuario,url]);
    return res.status(201).json({ id_story: result.insertId, imagem: url, expira_em: new Date(Date.now()+24*60*60*1000) });
  } catch (error) { await removeFile(url); return res.status(500).json({ mensagem: 'Não foi possível publicar o story.' }); }
}
async function visualizar(req, res) {
  const id = idFrom(req.params.id);
  if (!id) return res.status(400).json({ mensagem: 'Story inválido.' });
  const [result] = await pool.execute(
    `INSERT INTO visualizacoes_stories(id_story,id_usuario)
     SELECT id_story,? FROM stories WHERE id_story=? AND expira_em>NOW()
     ON DUPLICATE KEY UPDATE data_visualizacao=CURRENT_TIMESTAMP`, [req.usuario.id_usuario,id]);
  return result.affectedRows ? res.json({ visto: true }) : res.status(404).json({ mensagem: 'Story não encontrado ou expirado.' });
}
async function excluir(req, res) {
  const id = idFrom(req.params.id);
  if (!id) return res.status(400).json({ mensagem: 'Story inválido.' });
  const [rows] = await pool.execute('SELECT imagem FROM stories WHERE id_story=? AND id_usuario=?', [id,req.usuario.id_usuario]);
  if (!rows.length) return res.status(404).json({ mensagem: 'Story não encontrado.' });
  await pool.execute('DELETE FROM stories WHERE id_story=? AND id_usuario=?', [id,req.usuario.id_usuario]);
  await removeFile(rows[0].imagem);
  return res.json({ mensagem: 'Story removido.' });
}
module.exports = { listar, criar, visualizar, excluir };

const { pool } = require('../config/database');

function parseId(value) {
  if (!/^\d+$/.test(String(value || ''))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
async function iniciar(req, res) {
  const other = parseId(req.body.id_usuario);
  const current = Number(req.usuario.id_usuario);
  if (!other || other === current) return res.status(400).json({ mensagem: 'Selecione outro usuário.' });
  const [users] = await pool.execute('SELECT id_usuario FROM usuarios WHERE id_usuario=?', [other]);
  if (!users.length) return res.status(404).json({ mensagem: 'Usuário não encontrado.' });
  const [a,b] = current < other ? [current,other] : [other,current];
  await pool.execute('INSERT IGNORE INTO conversas (id_usuario_1,id_usuario_2) VALUES (?,?)', [a,b]);
  const [rows] = await pool.execute('SELECT id_conversa FROM conversas WHERE id_usuario_1=? AND id_usuario_2=?', [a,b]);
  return res.status(200).json(rows[0]);
}
async function listar(req, res) {
  const user = req.usuario.id_usuario;
  const [rows] = await pool.execute(
    `SELECT c.id_conversa,u.id_usuario,u.nome,u.username,u.foto_perfil,
      m.texto AS ultima_mensagem,m.data_envio,
      (SELECT COUNT(*) FROM mensagens nao_lidas WHERE nao_lidas.id_conversa=c.id_conversa AND nao_lidas.id_remetente<>? AND nao_lidas.lida_em IS NULL) nao_lidas
     FROM conversas c JOIN usuarios u ON u.id_usuario=IF(c.id_usuario_1=?,c.id_usuario_2,c.id_usuario_1)
     LEFT JOIN mensagens m ON m.id_mensagem=(SELECT MAX(mx.id_mensagem) FROM mensagens mx WHERE mx.id_conversa=c.id_conversa)
     WHERE c.id_usuario_1=? OR c.id_usuario_2=? ORDER BY m.data_envio DESC,c.data_criacao DESC`, [user,user,user,user]);
  return res.json(rows);
}
async function listarMensagens(req, res) {
  const conversation = parseId(req.params.id);
  const user = req.usuario.id_usuario;
  if (!conversation) return res.status(400).json({ mensagem: 'Conversa inválida.' });
  const [access] = await pool.execute('SELECT id_conversa FROM conversas WHERE id_conversa=? AND (id_usuario_1=? OR id_usuario_2=?)', [conversation,user,user]);
  if (!access.length) return res.status(404).json({ mensagem: 'Conversa não encontrada.' });
  await pool.execute('UPDATE mensagens SET lida_em=NOW() WHERE id_conversa=? AND id_remetente<>? AND lida_em IS NULL', [conversation,user]);
  const [rows] = await pool.execute(
    `SELECT m.id_mensagem,m.id_remetente,m.texto,m.data_envio,m.lida_em,u.username
     FROM mensagens m JOIN usuarios u ON u.id_usuario=m.id_remetente
     WHERE m.id_conversa=? ORDER BY m.data_envio ASC LIMIT 300`, [conversation]);
  return res.json(rows);
}
async function enviar(req, res) {
  const conversation = parseId(req.params.id);
  const user = req.usuario.id_usuario;
  const text = typeof req.body.texto === 'string' ? req.body.texto.trim() : '';
  if (!conversation || !text || text.length > 4000) return res.status(400).json({ mensagem: 'A mensagem deve ter entre 1 e 4.000 caracteres.' });
  const [access] = await pool.execute('SELECT id_conversa FROM conversas WHERE id_conversa=? AND (id_usuario_1=? OR id_usuario_2=?)', [conversation,user,user]);
  if (!access.length) return res.status(404).json({ mensagem: 'Conversa não encontrada.' });
  const [result] = await pool.execute('INSERT INTO mensagens (id_conversa,id_remetente,texto) VALUES (?,?,?)', [conversation,user,text]);
  const [rows] = await pool.execute('SELECT id_mensagem,id_remetente,texto,data_envio,lida_em FROM mensagens WHERE id_mensagem=?', [result.insertId]);
  return res.status(201).json(rows[0]);
}
module.exports = { iniciar, listar, listarMensagens, enviar };

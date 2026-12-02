const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
  const authorization = req.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(\S+)$/i);

  if (!match) {
    return res.status(401).json({ mensagem: 'Token ausente ou inválido.' });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(401).json({ mensagem: 'Token ausente ou inválido.' });
  }

  try {
    const payload = jwt.verify(match[1], process.env.JWT_SECRET);

    if (!payload || !payload.id_usuario) {
      return res.status(401).json({ mensagem: 'Token ausente ou inválido.' });
    }

    req.usuario = { id_usuario: payload.id_usuario };
    return next();
  } catch (error) {
    return res.status(401).json({ mensagem: 'Token ausente ou inválido.' });
  }
}

module.exports = authMiddleware;

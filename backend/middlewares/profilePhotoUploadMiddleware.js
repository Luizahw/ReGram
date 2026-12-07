const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fsp = require('fs/promises');
const crypto = require('crypto');

const uploadDir = path.join(__dirname, '..', 'uploads', 'perfis');
const maxFileSize = 5 * 1024 * 1024;
const extensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, file, callback) => callback(null, `${crypto.randomUUID()}${extensions[file.mimetype]}`),
  }),
  limits: { fileSize: maxFileSize, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!extensions[file.mimetype]) {
      const error = new Error('Escolha uma imagem JPG, JPEG, PNG ou WEBP.');
      error.code = 'UNSUPPORTED_IMAGE_TYPE';
      return callback(error);
    }
    return callback(null, true);
  },
}).single('foto_perfil');

function matchesImageSignature(file) {
  const buffer = file.buffer;
  if (file.mimetype === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (file.mimetype === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  return buffer.length >= 12
    && buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
}

function handleProfilePhotoUpload(req, res, next) {
  upload(req, res, async (error) => {
    if (error) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      const message = error.code === 'LIMIT_FILE_SIZE'
        ? 'A imagem deve ter no máximo 5 MB.'
        : error.code === 'UNSUPPORTED_IMAGE_TYPE'
          ? error.message
          : 'Não foi possível receber a imagem enviada.';
      return res.status(status).json({ mensagem: message });
    }

    if (!req.file) {
      return res.status(400).json({ mensagem: 'Selecione uma imagem de perfil.' });
    }

    try {
      const buffer = await fsp.readFile(req.file.path);
      if (!matchesImageSignature({ ...req.file, buffer })) {
        await fsp.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ mensagem: 'O arquivo enviado não é uma imagem JPG, PNG ou WEBP válida.' });
      }
      return next();
    } catch (_readError) {
      await fsp.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ mensagem: 'Não foi possível validar a imagem enviada.' });
    }
  });
}

module.exports = { handleProfilePhotoUpload, uploadDir };

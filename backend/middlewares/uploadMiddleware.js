const multer = require('multer');
const path = require('path');
const fs = require('fs');
const fsp = require('fs/promises');
const crypto = require('crypto');

const uploadDir = path.join(__dirname, '..', '..', 'frontend', 'public', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDir),
  filename: (_req, file, callback) => {
    const extension = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[file.mimetype];
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const uploadImage = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype)) {
      return callback(new Error('Envie uma imagem JPG, PNG, WebP ou GIF.'));
    }
    return callback(null, true);
  },
}).single('imagem');

function handleUpload(req, res, next) {
  uploadImage(req, res, (error) => {
    if (error) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ mensagem: error.message });
    if (!req.file) return next();
    fsp.readFile(req.file.path).then(async (buffer) => {
      const signatures = {
        'image/jpeg': buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
        'image/png': buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
        'image/gif': buffer.subarray(0, 3).toString('ascii') === 'GIF',
        'image/webp': buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP',
      };
      if (!signatures[req.file.mimetype]) {
        await fsp.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ mensagem: 'O arquivo enviado não corresponde a uma imagem válida.' });
      }
      return next();
    }).catch((readError) => next(readError));
  });
}

module.exports = { handleUpload, uploadDir };

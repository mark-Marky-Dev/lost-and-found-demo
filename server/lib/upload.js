const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const multer = require('multer');
const config = require('../config');
const { AppError } = require('./errors');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter(_req, file, cb) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new AppError(400, 'That file does not look like an image.'));
      return;
    }
    cb(null, true);
  }
});

function detectExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return '.jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return '.png';
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return '.webp';
  }
  return null;
}

async function savePhoto(file) {
  if (!file) return null;
  const extension = detectExtension(file.buffer);
  if (!extension) throw new AppError(400, 'That file does not look like an image.');
  await fs.promises.mkdir(config.uploadsDir, { recursive: true });
  const filename = crypto.randomBytes(16).toString('hex') + extension;
  await fs.promises.writeFile(path.join(config.uploadsDir, filename), file.buffer, { flag: 'wx' });
  return '/uploads/' + filename;
}

async function removePhoto(photo) {
  if (!photo || typeof photo !== 'string' || !photo.startsWith('/uploads/')) return;
  const base = path.basename(photo);
  const target = path.join(config.uploadsDir, base);
  if (!target.startsWith(config.uploadsDir + path.sep)) return;
  await fs.promises.unlink(target).catch(() => {});
}

module.exports = { upload, savePhoto, removePhoto };

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuid } = require('uuid');

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `${Date.now()}-${uuid().slice(0, 8)}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const okMime = /^image\//.test(file.mimetype || '');
  const okExt = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.originalname || '');
  if (okMime || okExt || file.mimetype === 'application/octet-stream') return cb(null, true);
  return cb(new Error('Solo se permiten imágenes'));
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 6 * 1024 * 1024 } });

module.exports = upload;

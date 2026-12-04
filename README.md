# Conecta

Aplicación móvil para conocer personas, hacer match y conversar en tiempo real.

## Qué incluye

- Registro e inicio de sesión con foto de perfil
- Perfil editable (nombre, correo, bio, foto, contraseña) y eliminación de cuenta
- Descubrir personas con gesto de swipe (derecha = me gusta, izquierda = pasar)
- Match automático cuando hay interés mutuo
- Chat en tiempo real con Socket.IO
- Mensajes persistidos en base de datos
- Envío de imágenes en el chat

## Stack

- **Mobile:** React Native (Expo) + TypeScript
- **Backend:** Node.js, Express, Socket.IO
- **DB:** SQLite (better-sqlite3)

## Estructura

```text
backend/   API REST + WebSocket + uploads
mobile/    App Expo (Android/iOS)
```

## Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

La API corre en `http://localhost:3000`.

Variables:

- `PORT` (default 3000)
- `JWT_SECRET`
- `BASE_URL`

## Mobile

```bash
cd mobile
npm install
npx expo start
```

Configura la URL del backend en `mobile/src/api/config.ts` o con la variable:

```bash
EXPO_PUBLIC_API_URL=http://TU_IP:3000
```

Para emulador Android local usa `http://10.0.2.2:3000`.

## Deploy backend (Render)

El repo incluye `backend/render.yaml`. En Render:

1. New + Blueprint y conecta este repo.
2. Render detecta `backend/render.yaml`.
3. Se genera `JWT_SECRET` automáticamente.

La URL quedará tipo `https://conecta-api.onrender.com` (ajusta `EXPO_PUBLIC_API_URL`/`mobile/eas.json` si el nombre cambia).

## APK

### Opción A: GitHub Actions (incluida)
Al hacer push a `main`, el workflow `.github/workflows/build-apk.yml` compila un APK release y lo deja como artifact en la ejecución de Actions.

Pasos:
1. Ir a la pestaña **Actions** del repo.
2. Abrir la corrida de "Build APK".
3. Descargar el artifact `conecta-apk`.

> Nota: el APK generado por CI usa firma de debug de Gradle (válida para pruebas). Para distribución en Play Store usa EAS/keystore de producción.

### Opción B: EAS (local)
```bash
cd mobile
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

## Endpoints principales

- `POST /api/auth/register` (multipart, avatar opcional)
- `POST /api/auth/login`
- `GET/PUT/DELETE /api/auth/me`
- `GET /api/discover`
- `POST /api/swipe`
- `GET /api/matches`
- `GET /api/chat/:matchId/messages`
- `POST /api/chat/:matchId/messages` (texto o imagen)

## Notas

- Las imágenes se guardan en `backend/uploads`.
- En producción se recomienda usar almacenamiento externo (S3/Cloudinary) y una DB administrada.

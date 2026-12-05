export const LIMITS = {
  name: 40,
  bio: 160,
  email: 120,
  password: 72,
} as const;

export function validateName(name: string) {
  const value = name.trim();
  if (value.length < 2) return 'El nombre debe tener al menos 2 caracteres';
  if (value.length > LIMITS.name) return `El nombre no puede superar ${LIMITS.name} caracteres`;
  return null;
}

export function validateEmail(email: string) {
  const value = email.trim();
  if (value.length > LIMITS.email) return `El correo no puede superar ${LIMITS.email} caracteres`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Ingresa un correo válido';
  return null;
}

export function validateBio(bio: string) {
  if (bio.length > LIMITS.bio) return `La descripción no puede superar ${LIMITS.bio} caracteres`;
  return null;
}

export function validatePassword(password: string) {
  if (password.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (password.length > LIMITS.password) return `La contraseña no puede superar ${LIMITS.password} caracteres`;
  if (!/[A-Za-z]/.test(password)) return 'La contraseña debe incluir al menos una letra';
  if (!/[0-9]/.test(password)) return 'La contraseña debe incluir al menos un número';
  return null;
}

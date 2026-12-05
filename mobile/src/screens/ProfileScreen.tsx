import React, { useState } from 'react';
import { View, Text, ScrollView, Alert, Image, TouchableOpacity } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import api, { fileUrl } from '../api/client';
import { colors } from '../theme/colors';
import { Label, Input, PrimaryButton, Avatar } from '../components/UI';
import { LIMITS, validateBio, validateEmail, validateName, validatePassword } from '../utils/validation';

export default function ProfileScreen() {
  const { user, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [email, setEmail] = useState(user?.email || '');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería.');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled && result.assets[0]) setAvatar(result.assets[0].uri);
  };

  const save = async () => {
    if (!name.trim() || !email.trim()) return Alert.alert('Faltan datos', 'Nombre y correo son obligatorios.');
    const error = validateName(name) || validateEmail(email) || validateBio(bio);
    if (error) return Alert.alert('Revisa tus datos', error);
    if (password) {
      const passwordError = validatePassword(password);
      if (passwordError) return Alert.alert('Contraseña insegura', passwordError);
    }
    setSaving(true);
    try {
      const form = new FormData();
      form.append('name', name.trim());
      form.append('email', email.trim().toLowerCase());
      form.append('bio', bio.trim());
      if (password) form.append('password', password);
      if (avatar) {
        const filename = avatar.split('/').pop() || 'avatar.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';
        form.append('avatar', { uri: avatar, name: filename, type } as any);
      }
      const res = await api.put('/auth/me', form, { headers: { Accept: 'application/json' } });
      setUser(res.data.user);
      setAvatar(null);
      setPassword('');
      Alert.alert('Listo', 'Tu perfil fue actualizado.');
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.error || 'No se pudo actualizar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Cerrar sesión', '¿Quieres salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: logout },
    ]);
  };

  const confirmDelete = () => {
    Alert.alert('Eliminar cuenta', 'Esto borrará tu perfil, conexiones y mensajes. No se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete('/auth/me');
            await logout();
          } catch {
            Alert.alert('Error', 'No se pudo eliminar la cuenta.');
          }
        },
      },
    ]);
  };

  const avatarSrc = avatar || (user?.avatar ? fileUrl(user.avatar) : null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 64, paddingBottom: 16 }}>
        <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600', letterSpacing: 1.1 }}>CONECTA</Text>
        <Text style={{ fontSize: 28, fontWeight: '700', color: colors.ink, marginTop: 4, letterSpacing: -0.5 }}>Mi perfil</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={pickImage} style={{ alignSelf: 'center', marginTop: 8, marginBottom: 6 }}>
          {avatarSrc ? (
            <Image source={{ uri: avatarSrc }} style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: colors.line }} />
          ) : (
            <Avatar uri={user?.avatar} name={user?.name} size={100} />
          )}
          <View style={{ position: 'absolute', right: -2, bottom: 22, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="camera" size={16} color="#fff" />
          </View>
          <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '500', marginTop: 8, textAlign: 'center' }}>Cambiar foto</Text>
        </TouchableOpacity>

        <Label>Nombre</Label>
        <Input value={name} onChangeText={setName} placeholder="Tu nombre" maxLength={LIMITS.name} />
        <Label>Correo</Label>
        <Input value={email} onChangeText={setEmail} placeholder="tu@correo.com" autoCapitalize="none" keyboardType="email-address" maxLength={LIMITS.email} />
        <Label>Bio</Label>
        <Input value={bio} onChangeText={setBio} placeholder="Cuéntanos algo breve" multiline maxLength={LIMITS.bio} style={{ minHeight: 80, textAlignVertical: 'top' }} />
        <Label>Nueva contraseña (opcional)</Label>
        <Input value={password} onChangeText={setPassword} placeholder="Mínimo 8 caracteres, con letras y números" secureTextEntry maxLength={LIMITS.password} />

        <View style={{ marginTop: 18 }}>
          <PrimaryButton title="Guardar cambios" onPress={save} loading={saving} />
          <PrimaryButton title="Cerrar sesión" onPress={confirmLogout} variant="ghost" />
          <PrimaryButton title="Eliminar cuenta" onPress={confirmDelete} variant="danger" />
        </View>
      </ScrollView>
    </View>
  );
}

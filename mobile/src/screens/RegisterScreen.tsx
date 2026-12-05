import React, { useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Screen, Title, Label, Input, PrimaryButton } from '../components/UI';
import { colors } from '../theme/colors';
import { LIMITS, validateBio, validateEmail, validateName, validatePassword } from '../utils/validation';

export default function RegisterScreen({ navigation }: any) {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para la foto de perfil.');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!result.canceled && result.assets[0]) setAvatar(result.assets[0].uri);
  };

  const onSubmit = async () => {
    if (!name.trim() || !email.trim() || !password) return Alert.alert('Faltan datos', 'Nombre, correo y contraseña son obligatorios.');
    const error = validateName(name) || validateEmail(email) || validateBio(bio) || validatePassword(password);
    if (error) return Alert.alert('Revisa tus datos', error);
    setLoading(true);
    try {
      const form = new FormData();
      form.append('name', name.trim());
      form.append('email', email.trim().toLowerCase());
      form.append('password', password);
      form.append('bio', bio.trim());
      if (avatar) {
        const filename = avatar.split('/').pop() || 'avatar.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';
        form.append('avatar', { uri: avatar, name: filename, type } as any);
      }
      await register(form);
    } catch (e: any) {
      Alert.alert('No se pudo crear la cuenta', e?.response?.data?.error || 'Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingVertical: 40 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 18, alignSelf: 'flex-start' }}>
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </TouchableOpacity>
          <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600', letterSpacing: 1.2, marginBottom: 12 }}>CONECTA</Text>
          <Title>Crea tu perfil</Title>
          <Text style={{ color: colors.inkMuted, fontSize: 15, marginTop: 8, lineHeight: 22 }}>
            Un espacio simple para conocer personas afines.
          </Text>

          <TouchableOpacity onPress={pickImage} style={{ alignSelf: 'center', marginTop: 28, marginBottom: 6 }}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.line }} />
            ) : (
              <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line }}>
                <Ionicons name="camera-outline" size={28} color={colors.accent} />
              </View>
            )}
            <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '500', marginTop: 8, textAlign: 'center' }}>Foto de perfil</Text>
          </TouchableOpacity>

          <Label>Nombre</Label>
          <Input value={name} onChangeText={setName} placeholder="Tu nombre" maxLength={LIMITS.name} />
          <Label>Correo electrónico</Label>
          <Input value={email} onChangeText={setEmail} placeholder="tu@correo.com" autoCapitalize="none" keyboardType="email-address" maxLength={LIMITS.email} />
          <Label>Sobre ti</Label>
          <Input value={bio} onChangeText={setBio} placeholder="Una frase corta sobre ti" multiline maxLength={LIMITS.bio} style={{ minHeight: 80, textAlignVertical: 'top' }} />
          <Label>Contraseña</Label>
          <Input value={password} onChangeText={setPassword} placeholder="Mínimo 8 caracteres, con letras y números" secureTextEntry maxLength={LIMITS.password} />

          <View style={{ marginTop: 18 }}>
            <PrimaryButton title="Crear cuenta" onPress={onSubmit} loading={loading} />
          </View>

          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 20, alignItems: 'center', paddingBottom: 30 }}>
            <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
              ¿Ya tienes cuenta? <Text style={{ color: colors.accent, fontWeight: '600' }}>Inicia sesión</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

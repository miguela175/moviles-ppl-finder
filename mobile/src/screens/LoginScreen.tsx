import React, { useState } from 'react';
import { View, Text, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { Screen, Title, Label, Input, PrimaryButton } from '../components/UI';
import { colors } from '../theme/colors';

export default function LoginScreen({ navigation }: any) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    if (!email.trim() || !password) return Alert.alert('Faltan datos', 'Ingresa tu correo y contraseña.');
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (e: any) {
      Alert.alert('No se pudo iniciar sesión', e?.response?.data?.error || 'Revisa tus datos e intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 40 }} keyboardShouldPersistTaps="handled">
          <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600', letterSpacing: 1.2, marginBottom: 12 }}>CONECTA</Text>
          <Title>Bienvenido de vuelta</Title>
          <Text style={{ color: colors.inkMuted, fontSize: 15, marginTop: 8, lineHeight: 22 }}>
            Inicia sesión para seguir conociendo personas.
          </Text>

          <View style={{ marginTop: 28 }}>
            <Label>Correo electrónico</Label>
            <Input value={email} onChangeText={setEmail} placeholder="tu@correo.com" autoCapitalize="none" keyboardType="email-address" maxLength={120} />
            <Label>Contraseña</Label>
            <Input value={password} onChangeText={setPassword} placeholder="Tu contraseña" secureTextEntry maxLength={72} />
            <View style={{ marginTop: 18 }}>
              <PrimaryButton title="Iniciar sesión" onPress={onSubmit} loading={loading} />
            </View>
          </View>

          <TouchableOpacity onPress={() => navigation.navigate('Register')} style={{ marginTop: 24, alignItems: 'center' }}>
            <Text style={{ color: colors.inkMuted, fontSize: 14 }}>
              ¿No tienes cuenta? <Text style={{ color: colors.accent, fontWeight: '600' }}>Crear una</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

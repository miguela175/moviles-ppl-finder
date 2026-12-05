import React, { useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import api, { fileUrl } from '../api/client';
import { User } from '../types';
import { colors } from '../theme/colors';
import { Avatar, PrimaryButton, Empty } from '../components/UI';

export default function UserProfileScreen({ route, navigation }: any) {
  const { userId } = route.params;
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<User | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [isSelf, setIsSelf] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(`/users/${userId}`);
        setUser(res.data.user);
        setMatchId(res.data.matchId || null);
        setIsSelf(!!res.data.isSelf);
      } catch {
        Alert.alert('Error', 'No se pudo cargar el perfil.');
      } finally {
        setLoading(false);
      }
    })();
  }, [userId]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </TouchableOpacity>
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink, marginLeft: 4 }}>Perfil</Text>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : !user ? (
        <Empty text="No pudimos encontrar este perfil." />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 40 }}>
          <View style={{ alignItems: 'center', marginTop: 8 }}>
            {user.avatar ? (
              <Image source={{ uri: fileUrl(user.avatar) }} style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: colors.line }} />
            ) : (
              <Avatar name={user.name} size={132} />
            )}
            <Text style={{ fontSize: 26, fontWeight: '700', color: colors.ink, marginTop: 16, letterSpacing: -0.4 }}>{user.name}</Text>
            {user.createdAt ? (
              <Text style={{ fontSize: 13, color: colors.inkSoft, marginTop: 6 }}>
                Se unió en {new Date(user.createdAt.replace(' ', 'T')).toLocaleDateString('es', { month: 'long', year: 'numeric' })}
              </Text>
            ) : null}
          </View>

          <View style={{ marginTop: 28, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 20 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.inkMuted, letterSpacing: 0.6, marginBottom: 8 }}>SOBRE MÍ</Text>
            <Text style={{ fontSize: 15, color: colors.ink, lineHeight: 23 }}>
              {user.bio || 'Esta persona aún no ha escrito una descripción.'}
            </Text>
          </View>

          {!isSelf && (
            <View style={{ marginTop: 20 }}>
              {matchId ? (
                <PrimaryButton
                  title="Ir al chat"
                  onPress={() => navigation.navigate('Chat', { matchId, name: user.name, avatar: user.avatar, otherUserId: user.id })}
                />
              ) : (
                <Text style={{ textAlign: 'center', color: colors.inkMuted, fontSize: 14, lineHeight: 21 }}>
                  Aún no tienen una conexión. Cuando ambos se den "me gusta" podrán conversar.
                </Text>
              )}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

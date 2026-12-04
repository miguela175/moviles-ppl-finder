import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../api/client';
import { Match } from '../types';
import { colors } from '../theme/colors';
import { Avatar, Empty } from '../components/UI';

export default function MatchesScreen({ navigation }: any) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get('/matches');
      setMatches(res.data.matches || []);
    } catch {
      // keep silent, pull to refresh
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const preview = (m: Match) => {
    if (!m.lastMessage) return 'Empieza la conversación';
    if (m.lastMessage.type === 'image') return m.lastMessage.fromMe ? 'Enviaste una foto' : 'Te envió una foto';
    const prefix = m.lastMessage.fromMe ? 'Tú: ' : '';
    return prefix + m.lastMessage.content;
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 64, paddingBottom: 16 }}>
        <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600', letterSpacing: 1.1 }}>CONECTA</Text>
        <Text style={{ fontSize: 28, fontWeight: '700', color: colors.ink, marginTop: 4, letterSpacing: -0.5 }}>Conversaciones</Text>
      </View>

      <FlatList
        data={matches}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.accent} />}
        ListEmptyComponent={!loading ? <Empty text="Cuando hagas match con alguien, tu chat aparecerá aquí." /> : undefined}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => navigation.navigate('Chat', { matchId: item.id, name: item.user.name, avatar: item.user.avatar, otherUserId: item.user.id })}
            style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 14, gap: 14, borderBottomWidth: 1, borderBottomColor: colors.line }}
          >
            <Avatar uri={item.user.avatar} name={item.user.name} size={54} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{item.user.name}</Text>
                {item.lastMessage?.createdAt ? (
                  <Text style={{ fontSize: 12, color: colors.inkSoft }}>
                    {new Date(item.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                ) : null}
              </View>
              <Text style={{ fontSize: 14, color: colors.inkMuted, marginTop: 4 }} numberOfLines={1}>{preview(item)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

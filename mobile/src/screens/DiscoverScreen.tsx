import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Dimensions, Animated, PanResponder, Alert, TouchableOpacity, RefreshControl, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import api, { fileUrl } from '../api/client';
import { User } from '../types';
import { colors } from '../theme/colors';
import { Avatar, Empty } from '../components/UI';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = 120;

export default function DiscoverScreen({ navigation }: any) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [matchNotice, setMatchNotice] = useState<User | null>(null);
  const position = useRef(new Animated.ValueXY()).current;
  const usersRef = useRef<User[]>([]);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get('/discover');
      setUsers(res.data.users || []);
      usersRef.current = res.data.users || [];
    } catch (e: any) {
      Alert.alert('Error', 'No se pudieron cargar perfiles.');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  useEffect(() => { usersRef.current = users; }, [users]);

  const swipe = async (dir: 'left' | 'right') => {
    const current = usersRef.current[0];
    if (!current) return;
    const toValue = { x: dir === 'right' ? width + 100 : -width - 100, y: 0 };
    Animated.timing(position, { toValue, duration: 220, useNativeDriver: false }).start(() => {
      position.setValue({ x: 0, y: 0 });
      setUsers((prev) => prev.slice(1));
    });
    try {
      const action = dir === 'right' ? 'like' : 'pass';
      const res = await api.post('/swipe', { toUserId: current.id, action });
      if (res.data.match && res.data.match.user) {
        setMatchNotice(res.data.match.user);
        setTimeout(() => setMatchNotice(null), 2600);
      }
    } catch {
      // silent: swipe already animated; next refresh will reconcile
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8,
      onPanResponderMove: Animated.event([null, { dx: position.x, dy: position.y }], { useNativeDriver: false }),
      onPanResponderRelease: (_, g) => {
        if (g.dx > SWIPE_THRESHOLD) swipe('right');
        else if (g.dx < -SWIPE_THRESHOLD) swipe('left');
        else Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 5 }).start();
      },
    })
  ).current;

  const rotate = position.x.interpolate({ inputRange: [-width / 2, 0, width / 2], outputRange: ['-8deg', '0deg', '8deg'] });
  const likeOpacity = position.x.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = position.x.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const top = users[0];
  const next = users[1];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingHorizontal: 24, paddingTop: 64, paddingBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Text style={{ color: colors.accent, fontSize: 13, fontWeight: '600', letterSpacing: 1.1 }}>CONECTA</Text>
          <Text style={{ fontSize: 28, fontWeight: '700', color: colors.ink, marginTop: 4, letterSpacing: -0.5 }}>Descubrir</Text>
        </View>
        <TouchableOpacity onPress={load} style={{ padding: 8 }}>
          <Ionicons name="refresh" size={22} color={colors.inkMuted} />
        </TouchableOpacity>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
        {!loading && !top ? (
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}>
            <Empty text="No hay más perfiles por ahora. Vuelve más tarde o desliza hacia abajo para actualizar." />
          </ScrollView>
        ) : null}

        {next && (
          <View style={{ position: 'absolute', width: width - 40, height: '72%', borderRadius: 28, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, transform: [{ scale: 0.96 }], top: '12%' }} />
        )}

        {top && (
          <Animated.View
            {...panResponder.panHandlers}
            style={{
              width: width - 40,
              height: '72%',
              borderRadius: 28,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.line,
              overflow: 'hidden',
              transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }],
            }}
          >
            {top.avatar ? (
              <Animated.Image source={{ uri: fileUrl(top.avatar) }} style={{ width: '100%', height: '72%', backgroundColor: colors.line }} resizeMode="cover" />
            ) : (
              <View style={{ width: '100%', height: '72%', backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 72, color: colors.accent, fontWeight: '600' }}>{(top.name || '?').charAt(0).toUpperCase()}</Text>
              </View>
            )}

            <Animated.View style={{ position: 'absolute', top: 28, left: 24, borderWidth: 2, borderColor: colors.accent, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, opacity: likeOpacity, transform: [{ rotate: '-12deg' }] }}>
              <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 20, letterSpacing: 1 }}>ME GUSTA</Text>
            </Animated.View>
            <Animated.View style={{ position: 'absolute', top: 28, right: 24, borderWidth: 2, borderColor: colors.danger, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, opacity: nopeOpacity, transform: [{ rotate: '12deg' }] }}>
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 20, letterSpacing: 1 }}>PASAR</Text>
            </Animated.View>

            <View style={{ flex: 1, padding: 22, justifyContent: 'center' }}>
              <Text style={{ fontSize: 28, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 }}>{top.name}</Text>
              <Text style={{ fontSize: 15, color: colors.inkMuted, marginTop: 6, lineHeight: 22 }} numberOfLines={3}>
                {top.bio || 'Sin descripción por ahora.'}
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('UserProfile', { userId: top.id })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12, alignSelf: 'flex-start' }}
              >
                <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>Ver perfil completo</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.accent} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28, paddingBottom: 34, paddingTop: 8 }}>
        <TouchableOpacity onPress={() => swipe('left')} disabled={!top} style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={30} color={colors.danger} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => swipe('right')} disabled={!top} style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="heart" size={28} color="#fff" />
        </TouchableOpacity>
      </View>

      {matchNotice && (
        <View style={{ position: 'absolute', top: 60, left: 24, right: 24, backgroundColor: colors.ink, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 }}>
          <Avatar uri={matchNotice.avatar} name={matchNotice.name} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Nueva conexión</Text>
            <Text style={{ color: '#D8D8D2', fontSize: 13, marginTop: 2 }}>Tú y {matchNotice.name} hicieron match.</Text>
          </View>
        </View>
      )}
    </View>
  );
}

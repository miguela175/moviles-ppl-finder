import React, { useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Image, Alert, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { io, Socket } from 'socket.io-client';
import api, { fileUrl } from '../api/client';
import { API_URL } from '../api/config';
import { useAuth } from '../context/AuthContext';
import { Message } from '../types';
import { colors } from '../theme/colors';
import { Avatar } from '../components/UI';

export default function ChatScreen({ route, navigation }: any) {
  const { matchId, name, avatar } = route.params;
  const { user, token } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await api.get(`/chat/${matchId}/messages`);
        if (mounted) setMessages(res.data.messages || []);
      } catch {
        Alert.alert('Error', 'No se pudo cargar la conversación.');
      }
    })();
    return () => { mounted = false; };
  }, [matchId]);

  useEffect(() => {
    if (!token) return;
    const socket = io(API_URL, { transports: ['websocket'], auth: { token } });
    socketRef.current = socket;
    socket.on('connect', () => {
      socket.emit('match:join', matchId);
    });
    socket.on('message:new', (msg: Message) => {
      if (msg.matchId !== matchId) return;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });
    return () => {
      socket.emit('match:leave', matchId);
      socket.disconnect();
    };
  }, [matchId, token]);

  useEffect(() => {
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages.length]);

  const sendText = async () => {
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setText('');
    try {
      const socket = socketRef.current;
      if (socket && socket.connected) {
        socket.emit('message:send', { matchId, content }, (ack: any) => {
          if (ack?.error) Alert.alert('Error', ack.error);
        });
      } else {
        const res = await api.post(`/chat/${matchId}/messages`, { content });
        setMessages((prev) => (prev.some((m) => m.id === res.data.message.id) ? prev : [...prev, res.data.message]));
      }
    } catch {
      Alert.alert('Error', 'No se pudo enviar el mensaje.');
      setText(content);
    } finally {
      setSending(false);
    }
  };

  const sendImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería.');
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    const filename = asset.uri.split('/').pop() || 'photo.jpg';
    const match = /\.(\w+)$/.exec(filename);
    const type = match ? `image/${match[1]}` : 'image/jpeg';
    const form = new FormData();
    form.append('image', { uri: asset.uri, name: filename, type } as any);
    setSending(true);
    try {
      const res = await api.post(`/chat/${matchId}/messages`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMessages((prev) => (prev.some((m) => m.id === res.data.message.id) ? prev : [...prev, res.data.message]));
    } catch {
      Alert.alert('Error', 'No se pudo enviar la imagen.');
    } finally {
      setSending(false);
    }
  };

  const renderItem = ({ item }: { item: Message }) => {
    const mine = item.senderId === user?.id;
    return (
      <View style={{ paddingHorizontal: 16, marginVertical: 4, alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <View style={{ maxWidth: '78%', backgroundColor: mine ? colors.accent : colors.surface, borderWidth: mine ? 0 : 1, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderBottomRightRadius: mine ? 4 : 18, borderBottomLeftRadius: mine ? 18 : 4 }}>
          {item.type === 'image' ? (
            <Image source={{ uri: fileUrl(item.content) }} style={{ width: 220, height: 220, borderRadius: 10, backgroundColor: colors.line }} resizeMode="cover" />
          ) : (
            <Text style={{ color: mine ? '#fff' : colors.ink, fontSize: 15, lineHeight: 21 }}>{item.content}</Text>
          )}
          <Text style={{ color: mine ? 'rgba(255,255,255,0.7)' : colors.inkSoft, fontSize: 11, marginTop: 4, alignSelf: 'flex-end' }}>
            {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line, backgroundColor: colors.bg, gap: 12 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={24} color={colors.ink} />
        </TouchableOpacity>
        <Avatar uri={avatar} name={name} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 17, fontWeight: '600', color: colors.ink }}>{name}</Text>
          <Text style={{ fontSize: 12, color: colors.inkMuted, marginTop: 1 }}>Conexión</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingVertical: 16 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<Text style={{ textAlign: 'center', color: colors.inkMuted, marginTop: 40, paddingHorizontal: 40, lineHeight: 22 }}>Digan hola. Aquí empieza su conversación.</Text>}
        />

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, gap: 8 }}>
          <TouchableOpacity onPress={sendImage} style={{ padding: 10 }}>
            <Ionicons name="image-outline" size={24} color={colors.inkMuted} />
          </TouchableOpacity>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Escribe un mensaje"
            placeholderTextColor={colors.inkSoft}
            style={{ flex: 1, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: colors.ink, maxHeight: 110 }}
            multiline
          />
          <TouchableOpacity onPress={sendText} disabled={sending || !text.trim()} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: text.trim() ? colors.accent : colors.line, alignItems: 'center', justifyContent: 'center', marginBottom: 2 }}>
            <Ionicons name="arrow-up" size={20} color={text.trim() ? '#fff' : colors.inkSoft} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

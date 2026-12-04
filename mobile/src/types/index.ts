export type User = {
  id: string;
  name: string;
  email?: string;
  bio: string;
  avatar: string;
  createdAt?: string;
};

export type Match = {
  id: string;
  createdAt: string;
  user: User;
  lastMessage?: {
    content: string;
    type: 'text' | 'image';
    createdAt: string;
    fromMe: boolean;
  } | null;
};

export type Message = {
  id: string;
  matchId: string;
  senderId: string;
  type: 'text' | 'image';
  content: string;
  createdAt: string;
};

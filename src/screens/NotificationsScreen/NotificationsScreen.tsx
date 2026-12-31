import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { crmService, DynamicNotification } from '../../services/crmService';
import { Colors } from '../../theme/colors';

interface NotificationsScreenProps {
  onBack: () => void;
  onOpenConversation?: (conversationId: string) => void;
}

export const NotificationsScreen: React.FC<NotificationsScreenProps> = ({
  onBack,
  onOpenConversation,
}) => {
  const [notifications, setNotifications] = useState<DynamicNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await crmService.fetchNotifications();
      setNotifications(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handlePress = async (n: DynamicNotification) => {
    if (!n.is_read) {
      await crmService.markNotificationRead(n.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item))
      );
    }
    if (n.conversation_id && onOpenConversation) {
      onOpenConversation(n.conversation_id);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <TouchableOpacity onPress={load}>
          <Text style={styles.refreshText}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primaryGreen} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.pad16}>
          {notifications.length === 0 ? (
            <Text style={styles.emptyText}>You are all caught up! No notifications yet.</Text>
          ) : (
            notifications.map((n) => (
              <TouchableOpacity
                key={n.id}
                style={[styles.card, !n.is_read && styles.unreadCard]}
                onPress={() => handlePress(n)}>
                <Text style={styles.title}>{n.title || 'Notification'}</Text>
                <Text style={styles.body}>{n.body}</Text>
                <Text style={styles.time}>
                  {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  pad16: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backText: { color: Colors.primaryGreen, fontSize: 15, fontWeight: '600' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  refreshText: { color: Colors.primaryGreen, fontSize: 14, fontWeight: '600' },
  emptyText: { color: '#64748B', textAlign: 'center', marginTop: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  unreadCard: { borderColor: Colors.primaryGreen, backgroundColor: '#F0FDF4' },
  title: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  body: { fontSize: 13, color: '#475569' },
  time: { fontSize: 11, color: '#94A3B8', marginTop: 6 },
});

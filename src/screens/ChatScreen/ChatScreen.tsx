import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  Alert,
  Linking,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from './styles';
import { Colors } from '../../theme/colors';
import { WhatsAppMiniBadge } from '../../components/DashboardIcons';
import {
  ChevronBackIcon,
  MoreDotsIcon,
  ClockTickIcon,
  SingleCheckTickIcon,
  DoubleCheckTickIcon,
  SparklesIcon,
  ClipboardIcon,
  ShoppingBagIcon,
  ZapIcon,
} from '../../components/ChatIcons';
import { PaperPlaneIcon } from '../../components/PaperPlaneIcon';
import {
  crmService,
  DynamicMessage,
  DynamicReaction,
  DynamicTag,
} from '../../services/crmService';
import { backendApi, QuickReplyItem, CatalogProduct } from '../../services/api';
import { authService } from '../../services/firebase';

export interface ChatParticipant {
  id?: string;
  conversationId?: string;
  contactId?: string;
  phone?: string;
  name: string;
  avatarUrl?: string;
  tag: { label: string; bg: string; color: string };
}

interface ChatScreenProps {
  participant?: ChatParticipant;
  onBack: () => void;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏'];

export const ChatScreen: React.FC<ChatScreenProps> = ({
  participant = {
    name: 'Customer',
    tag: { label: 'Customer', bg: '#DCFCE7', color: '#166534' },
  },
  onBack,
}) => {
  const [messages, setMessages] = useState<DynamicMessage[]>([]);
  const [reactions, setReactions] = useState<DynamicReaction[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isDraftingAI, setIsDraftingAI] = useState(false);

  // Modals & sheets
  const [attachmentModalVisible, setAttachmentModalVisible] = useState(false);
  const [templatesModalVisible, setTemplatesModalVisible] = useState(false);
  const [quickRepliesModalVisible, setQuickRepliesModalVisible] = useState(false);
  const [catalogModalVisible, setCatalogModalVisible] = useState(false);
  const [contactSidebarVisible, setContactSidebarVisible] = useState(false);
  const [actionMsg, setActionMsg] = useState<DynamicMessage | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<{
    url: string;
    type: string;
    filename?: string;
  } | null>(null);

  // Data for pickers & sidebar
  const [templates, setTemplates] = useState<any[]>([]);
  const [quickReplies, setQuickReplies] = useState<QuickReplyItem[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const [replyTo, setReplyTo] = useState<DynamicMessage | null>(null);
  const [convStatus, setConvStatus] = useState<'open' | 'pending' | 'closed'>('open');
  const [aiPaused, setAiPaused] = useState(false);
  const [notes, setNotes] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<DynamicTag[]>([]);
  const [contactTags, setContactTags] = useState<DynamicTag[]>([]);
  const [newNoteText, setNewNoteText] = useState('');

  const scrollViewRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const conversationId = participant.conversationId || participant.id || '';
  const contactId = participant.contactId;

  const loadMessages = useCallback(
    async (force = false) => {
      if (!conversationId) return;
      if (!force && messages.length === 0) setIsLoading(true);
      try {
        const [msgRes, reactList] = await Promise.all([
          crmService.fetchMessages(conversationId, force),
          crmService.fetchMessageReactions(conversationId),
        ]);
        setMessages(msgRes.messages);
        setHasMoreOlder(msgRes.hasMoreOlder);
        setReactions(reactList);
        setLoadError(crmService.lastMessagesError);
      } catch (err: any) {
        setLoadError(err?.message || 'Failed to load messages');
      } finally {
        setIsLoading(false);
      }
    },
    [conversationId, messages.length]
  );

  // Hydrate conversation status + AI pause state + pickers
  useEffect(() => {
    if (!conversationId) return;
    loadMessages(true);
    crmService.markConversationAsRead(conversationId);
    crmService.hydrateSingleConversation(conversationId).then((conv) => {
      if (conv) {
        setConvStatus(conv.status || 'open');
        setAiPaused(Boolean(conv.ai_autoreply_disabled));
        if (conv.contact?.tags) setContactTags(conv.contact.tags);
      }
    });

    const unsubscribe = crmService.subscribeToLiveChat(
      conversationId,
      (newMsg) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          const optIdx = prev.findIndex(
            (m) =>
              m.id.startsWith('opt-') &&
              (m.content_text || '').trim() === (newMsg.content_text || '').trim()
          );
          if (optIdx >= 0) {
            const updated = [...prev];
            updated[optIdx] = newMsg;
            return updated;
          }
          return [...prev, newMsg];
        });
      },
      (updatedMsg) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === updatedMsg.id ? { ...m, status: updatedMsg.status } : m))
        );
      }
    );

    // Safety resync every 8s while thread is open
    const timer = setInterval(() => {
      crmService.fetchMessages(conversationId, true).then((res) => {
        if (res.messages.length > 0) {
          setMessages(res.messages);
          setHasMoreOlder(res.hasMoreOlder);
        }
      });
    }, 8000);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [conversationId, loadMessages]);

  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages.length]);

  const handleLoadOlder = async () => {
    if (!conversationId || loadingOlder || !hasMoreOlder || messages.length === 0) return;
    const oldest = messages[0];
    if (!oldest?.created_at) return;
    setLoadingOlder(true);
    try {
      const res = await crmService.fetchOlderMessages(conversationId, oldest.created_at);
      setHasMoreOlder(res.hasMoreOlder);
      if (res.older.length > 0) {
        setMessages((prev) => [...res.older, ...prev]);
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  // Real 24-hour customer service window (mirrors wacrm-main MessageThread)
  const sessionInfo = useMemo(() => {
    if (!messages.length) {
      return { expired: false, label: '24h Session Ready • Direct replies enabled' };
    }
    const lastCustomer = [...messages].reverse().find((m) => m.sender_type === 'customer');
    if (!lastCustomer) {
      return {
        expired: true,
        label: 'No customer reply yet • Send a Meta Template to initiate',
      };
    }
    const diffMs = Date.now() - new Date(lastCustomer.created_at).getTime();
    const hoursSince = diffMs / (1000 * 60 * 60);
    if (hoursSince >= 24) {
      return {
        expired: true,
        label: '24h window expired • Use an approved Meta Template',
      };
    }
    const hoursLeft = Math.max(0, 24 - hoursSince);
    const remainingText =
      hoursLeft >= 1
        ? `${Math.floor(hoursLeft)}h remaining`
        : `${Math.max(1, Math.floor(hoursLeft * 60))}m remaining`;
    return {
      expired: false,
      label: `24h WhatsApp Session (${remainingText}) • Direct replies enabled`,
    };
  }, [messages]);

  const displayMessages = useMemo(() => {
    const confirmedTextSet = new Set(
      messages.filter((m) => !m.id.startsWith('opt-')).map((m) => (m.content_text || '').trim())
    );
    const seenIds = new Set<string>();
    return messages.filter((m) => {
      if (seenIds.has(m.id)) return false;
      seenIds.add(m.id);
      if (m.id.startsWith('opt-') && confirmedTextSet.has((m.content_text || '').trim())) {
        return false;
      }
      return true;
    });
  }, [messages]);

  const reactionsByMessage = useMemo(() => {
    const map: Record<string, DynamicReaction[]> = {};
    for (const r of reactions) {
      if (!map[r.message_id]) map[r.message_id] = [];
      map[r.message_id].push(r);
    }
    return map;
  }, [reactions]);

  const handleSend = async (customText?: string) => {
    const textToSend = (customText || inputText).trim();
    if (!textToSend || !conversationId) return;

    setInputText('');
    const currentReplyId = replyTo?.id;
    setReplyTo(null);
    setIsSending(true);

    const optimisticId = 'opt-' + Date.now();
    const optimisticMsg: DynamicMessage = {
      id: optimisticId,
      conversation_id: conversationId,
      sender_type: 'agent',
      content_type: 'text',
      content_text: textToSend,
      status: 'sending',
      created_at: new Date().toISOString(),
      reply_to_message_id: currentReplyId,
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const confirmedMsg = await crmService.sendMessage({
        conversationId,
        contactId: participant.contactId,
        text: textToSend,
        messageType: 'text',
        replyToMessageId: currentReplyId,
      });

      setMessages((prev) => {
        const alreadyPresent = prev.some((m) => m.id === confirmedMsg.id);
        if (alreadyPresent) return prev.filter((m) => m.id !== optimisticId);
        return prev.map((m) => (m.id === optimisticId ? confirmedMsg : m));
      });
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? { ...m, status: 'failed' } : m))
      );
      Alert.alert('Send Failed', err?.message || 'Could not deliver WhatsApp message.');
    } finally {
      setIsSending(false);
    }
  };

  const handleAIDraft = async () => {
    if (!conversationId) return;
    setIsDraftingAI(true);
    setAttachmentModalVisible(false);
    try {
      const res = await backendApi.getAIDraft(conversationId);
      if (res.data?.draft) {
        setInputText(res.data.draft);
      } else if (res.error) {
        Alert.alert('AI Draft', res.error.message);
      }
    } catch (err: any) {
      Alert.alert('AI Draft', err?.message || 'Could not generate draft');
    } finally {
      setIsDraftingAI(false);
    }
  };

  const openTemplatesModal = async () => {
    setAttachmentModalVisible(false);
    setTemplatesModalVisible(true);
    const list = await crmService.fetchMessageTemplates();
    setTemplates(list);
  };

  const handleSendTemplate = async (tpl: any) => {
    setTemplatesModalVisible(false);
    if (!conversationId) return;
    const bodyText =
      tpl.body_text ||
      tpl.components?.find((c: any) => c.type === 'BODY')?.text ||
      `Template: ${tpl.name}`;
    try {
      const newMsg = await crmService.sendMessage({
        conversationId,
        contactId: participant.contactId,
        text: bodyText,
        messageType: 'template',
        templateName: tpl.name,
        templateLanguage: tpl.language || 'en_US',
      });
      setMessages((prev) => [...prev, newMsg]);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send template');
    }
  };

  const openQuickRepliesModal = async () => {
    setAttachmentModalVisible(false);
    setQuickRepliesModalVisible(true);
    const res = await backendApi.getQuickReplies();
    setQuickReplies(res.data?.quick_replies || []);
  };

  const openCatalogModal = async () => {
    setAttachmentModalVisible(false);
    setCatalogModalVisible(true);
    const res = await backendApi.getCatalogProducts(30);
    setCatalogProducts(res.data?.products || []);
  };

  const openContactSidebar = async () => {
    setContactSidebarVisible(true);
    if (contactId) {
      const [notesList, dealsList, tagsList] = await Promise.all([
        crmService.fetchContactNotes(contactId),
        crmService.fetchContactDeals(contactId),
        crmService.fetchTags(),
      ]);
      setNotes(notesList);
      setDeals(dealsList);
      setAllTags(tagsList);
    }
  };

  const handleReact = async (msg: DynamicMessage, emoji: string) => {
    setActionMsg(null);
    const { error } = await backendApi.reactToMessage(msg.id, emoji);
    if (error) {
      Alert.alert('Reaction Error', error.message);
    } else {
      const reactList = await crmService.fetchMessageReactions(conversationId);
      setReactions(reactList);
    }
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const mediaHeaders = authService.getMediaHeaders();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />

      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity style={styles.headerLeft} onPress={openContactSidebar} activeOpacity={0.75}>
          <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.7}>
            <ChevronBackIcon size={24} />
          </TouchableOpacity>

          <View style={styles.avatarWrapper}>
            {participant.avatarUrl ? (
              <Image source={{ uri: participant.avatarUrl }} style={styles.avatar} />
            ) : (
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: '#059669', justifyContent: 'center', alignItems: 'center' },
                ]}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 16 }}>
                  {participant.name ? participant.name[0].toUpperCase() : 'C'}
                </Text>
              </View>
            )}
            <View style={styles.waBadge}>
              <WhatsAppMiniBadge size={13} />
            </View>
          </View>

          <View style={styles.headerUserInfo}>
            <Text style={styles.headerName} numberOfLines={1}>
              {participant.name}
            </Text>
            <View style={[styles.tagPill, { backgroundColor: participant.tag.bg }]}>
              <Text style={[styles.tagText, { color: participant.tag.color }]}>
                {convStatus.toUpperCase()} • {participant.tag.label}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerActionBtn}
            activeOpacity={0.7}
            onPress={() => loadMessages(true)}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.primaryGreen }}>Sync</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerActionBtn}
            activeOpacity={0.7}
            onPress={openContactSidebar}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#334155' }}>Info</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerActionBtn}
            activeOpacity={0.7}
            onPress={() => setAttachmentModalVisible(true)}>
            <MoreDotsIcon size={20} />
          </TouchableOpacity>
        </View>
      </View>

      {/* 24-Hour Session & AI Auto-Reply Status Banner */}
      <View
        style={{
          backgroundColor: sessionInfo.expired ? '#FEF2F2' : '#FEF3C7',
          paddingVertical: 6,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottomWidth: 1,
          borderBottomColor: sessionInfo.expired ? '#FECACA' : '#FDE68A',
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <ZapIcon size={12} color={sessionInfo.expired ? '#DC2626' : '#D97706'} />
          <Text
            style={{
              fontSize: 11,
              color: sessionInfo.expired ? '#991B1B' : '#92400E',
              fontWeight: '600',
              marginLeft: 4,
              flex: 1,
            }}
            numberOfLines={1}>
            {sessionInfo.label}
          </Text>
        </View>
        <TouchableOpacity
          onPress={async () => {
            const next = !aiPaused;
            setAiPaused(next);
            await backendApi.setAIAutoReply(conversationId, next, false);
          }}
          style={{
            backgroundColor: aiPaused ? '#64748B' : '#059669',
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 6,
            marginLeft: 6,
          }}>
          <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '700' }}>
            {aiPaused ? 'AI Paused' : 'AI Active'}
          </Text>
        </TouchableOpacity>
      </View>

      {!!loadError && (
        <View style={{ backgroundColor: '#FEF2F2', paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ color: '#DC2626', fontSize: 12 }}>{loadError}</Text>
        </View>
      )}

      {/* Chat Messages and Input Container */}
      <KeyboardAvoidingView
        style={styles.keyboardAvoidWrap}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.container}>
          {isLoading && messages.length === 0 ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color={Colors.primaryGreen} />
              <Text style={{ marginTop: 10, color: '#64748B', fontSize: 12 }}>
                Loading conversation...
              </Text>
            </View>
          ) : (
            <ScrollView
              ref={scrollViewRef}
              style={styles.scrollArea}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: false })}>
              {hasMoreOlder && (
                <TouchableOpacity
                  onPress={handleLoadOlder}
                  disabled={loadingOlder}
                  style={{
                    alignSelf: 'center',
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    borderRadius: 14,
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    marginBottom: 12,
                  }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: Colors.primaryGreen }}>
                    {loadingOlder ? 'Loading...' : 'Load older messages'}
                  </Text>
                </TouchableOpacity>
              )}

              {displayMessages.length === 0 ? (
                <View style={styles.emptyMessagesWrap}>
                  <View style={styles.emptyIconCircle}>
                    <PaperPlaneIcon size={28} color="#059669" />
                  </View>
                  <Text style={styles.emptyChatTitle}>No messages yet</Text>
                  <Text style={styles.emptyChatSubtitle}>
                    Send a WhatsApp message or template below to start chatting with {participant.name}.
                  </Text>
                </View>
              ) : null}

              {displayMessages.map((item) => {
                const isOutgoing = item.sender_type === 'agent' || item.sender_type === 'bot';
                const hasMedia = Boolean(item.media_url) && item.content_type !== 'text';
                const msgReactions = reactionsByMessage[item.id] || [];
                const quotedMsg = item.reply_to_message_id
                  ? displayMessages.find((m) => m.id === item.reply_to_message_id)
                  : undefined;

                const renderMediaAttachment = () => {
                  if (!hasMedia || !item.media_url) return null;
                  const openMedia = () =>
                    setSelectedMedia({
                      url: item.media_url!,
                      type: item.content_type,
                      filename: item.filename,
                    });
                  if (item.content_type === 'image') {
                    return (
                      <TouchableOpacity onPress={openMedia} activeOpacity={0.85} style={{ marginBottom: 6 }}>
                        <Image
                          source={{ uri: item.media_url, headers: mediaHeaders }}
                          style={{ width: 200, height: 150, borderRadius: 10, backgroundColor: '#E2E8F0' }}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      onPress={openMedia}
                      activeOpacity={0.8}
                      style={{
                        backgroundColor: isOutgoing ? 'rgba(255,255,255,0.16)' : '#F1F5F9',
                        borderRadius: 8,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                        marginBottom: 6,
                      }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: isOutgoing ? '#FFFFFF' : '#0F172A' }}>
                        {item.content_type === 'video'
                          ? 'Video Attachment'
                          : item.content_type === 'audio'
                            ? 'Audio / Voice Note'
                            : item.filename || 'Document Attachment'}
                      </Text>
                      <Text style={{ fontSize: 11, color: isOutgoing ? '#CBD5E1' : '#64748B', marginTop: 2 }}>
                        Tap to Open or Save As
                      </Text>
                    </TouchableOpacity>
                  );
                };

                const renderQuote = () =>
                  quotedMsg ? (
                    <View
                      style={{
                        borderLeftWidth: 3,
                        borderLeftColor: isOutgoing ? '#FFFFFF' : Colors.primaryGreen,
                        paddingLeft: 8,
                        marginBottom: 6,
                        opacity: 0.85,
                      }}>
                      <Text
                        style={{ fontSize: 11, color: isOutgoing ? '#E2E8F0' : '#475569' }}
                        numberOfLines={2}>
                        {quotedMsg.content_text || quotedMsg.content_type}
                      </Text>
                    </View>
                  ) : null;

                const renderReactions = () =>
                  msgReactions.length > 0 ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                      {msgReactions.map((r) => (
                        <View
                          key={r.id}
                          style={{
                            backgroundColor: '#FFFFFF',
                            borderRadius: 10,
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                          }}>
                          <Text style={{ fontSize: 12 }}>{r.emoji}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null;

                if (isOutgoing) {
                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.9}
                      onLongPress={() => setActionMsg(item)}
                      style={styles.outgoingBubble}>
                      {renderQuote()}
                      {renderMediaAttachment()}
                      {item.content_type === 'template' && (
                        <Text style={{ fontSize: 10, fontWeight: '700', color: '#D1FAE5', marginBottom: 2 }}>
                          TEMPLATE
                        </Text>
                      )}
                      {!!item.content_text && <Text style={styles.outgoingText}>{item.content_text}</Text>}
                      {renderReactions()}
                      <View style={styles.outgoingTimeRow}>
                        <Text style={styles.outgoingTime}>{formatTime(item.created_at)}</Text>
                        <View style={{ marginLeft: 4, alignItems: 'center', justifyContent: 'center' }}>
                          {item.status === 'sending' ? (
                            <ClockTickIcon size={11} color="#94A3B8" />
                          ) : item.status === 'sent' ? (
                            <SingleCheckTickIcon size={12} color="#94A3B8" />
                          ) : item.status === 'failed' ? (
                            <Text style={{ color: '#EF4444', fontSize: 10, fontWeight: '700' }}>!</Text>
                          ) : (
                            <DoubleCheckTickIcon
                              size={13}
                              color={item.status === 'read' ? '#38BDF8' : '#94A3B8'}
                            />
                          )}
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                }

                return (
                  <TouchableOpacity
                    key={item.id}
                    activeOpacity={0.9}
                    onLongPress={() => setActionMsg(item)}
                    style={styles.incomingBubble}>
                    {renderQuote()}
                    {renderMediaAttachment()}
                    {!!item.content_text && <Text style={styles.bubbleText}>{item.content_text}</Text>}
                    {renderReactions()}
                    <Text style={styles.timeLabel}>{formatTime(item.created_at)}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {/* Reply Quote Bar */}
          {replyTo && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#F1F5F9',
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderTopWidth: 1,
                borderTopColor: '#E2E8F0',
              }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '700', color: Colors.primaryGreen }}>
                  Replying to message
                </Text>
                <Text style={{ fontSize: 12, color: '#475569' }} numberOfLines={1}>
                  {replyTo.content_text || replyTo.content_type}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setReplyTo(null)}>
                <Text style={{ color: '#64748B', fontWeight: '700', paddingHorizontal: 8 }}>✕</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Bottom Chat Bar */}
          {sessionInfo.expired ? (
            <View
              style={{
                padding: 12,
                backgroundColor: '#FFFFFF',
                borderTopWidth: 1,
                borderTopColor: '#E2E8F0',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
              <Text style={{ fontSize: 12, color: '#64748B', flex: 1, marginRight: 10 }}>
                24h window closed. Send a Meta Template to re-open.
              </Text>
              <TouchableOpacity
                onPress={openTemplatesModal}
                style={{
                  backgroundColor: Colors.primaryGreen,
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: 10,
                }}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
                  Send Template
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.bottomInputBar}>
              <TouchableOpacity
                style={styles.addCircleBtn}
                activeOpacity={0.7}
                onPress={() => setAttachmentModalVisible(true)}>
                <Text style={styles.addCircleText}>+</Text>
              </TouchableOpacity>

              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Type a WhatsApp message..."
                  placeholderTextColor="#94A3B8"
                  value={inputText}
                  onChangeText={setInputText}
                  multiline={false}
                  returnKeyType="send"
                  onSubmitEditing={() => handleSend()}
                />
                <TouchableOpacity
                  style={styles.attachActionBtn}
                  activeOpacity={0.7}
                  onPress={handleAIDraft}
                  disabled={isDraftingAI}>
                  {isDraftingAI ? (
                    <ActivityIndicator size="small" color="#059669" />
                  ) : (
                    <SparklesIcon size={16} color="#059669" />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.micBtn, { backgroundColor: Colors.primaryGreen }]}
                activeOpacity={0.85}
                disabled={isSending || !inputText.trim()}
                onPress={() => handleSend()}>
                {isSending ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <PaperPlaneIcon size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Quick Actions & Attachment Modal */}
      <Modal
        visible={attachmentModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAttachmentModalVisible(false)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}
          activeOpacity={1}
          onPress={() => setAttachmentModalVisible(false)}>
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
            }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 14 }}>
              Chat Actions & Pickers
            </Text>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
              onPress={handleAIDraft}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#FEF3C7', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                <SparklesIcon size={18} color="#D97706" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1E293B' }}>Generate AI Draft</Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>Smart reply from thread context</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
              onPress={openQuickRepliesModal}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E0F2FE', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                <ZapIcon size={18} color="#0284C7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1E293B' }}>Quick Replies</Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>Insert saved shortcut replies</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
              onPress={openTemplatesModal}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                <ClipboardIcon size={18} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1E293B' }}>Send Meta Template</Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>Choose an approved WhatsApp template</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}
              onPress={openCatalogModal}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#EDE9FE', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                <ShoppingBagIcon size={18} color="#7C3AED" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#1E293B' }}>Send Catalog Product</Text>
                <Text style={{ fontSize: 12, color: '#64748B' }}>Share items from your Meta Catalog</Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Message Long-Press Actions (Reply & React) */}
      <Modal
        visible={Boolean(actionMsg)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMsg(null)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 }}
          activeOpacity={1}
          onPress={() => setActionMsg(null)}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 18 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 12 }}>
              React or Reply
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginBottom: 14 }}>
              {QUICK_EMOJIS.map((emoji) => (
                <TouchableOpacity
                  key={emoji}
                  onPress={() => actionMsg && handleReact(actionMsg, emoji)}
                  style={{ padding: 8, backgroundColor: '#F1F5F9', borderRadius: 12 }}>
                  <Text style={{ fontSize: 22 }}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={{
                height: 42,
                borderRadius: 10,
                backgroundColor: Colors.primaryGreen,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onPress={() => {
                if (actionMsg) setReplyTo(actionMsg);
                setActionMsg(null);
              }}>
              <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Reply to Message</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Templates Picker Modal */}
      <Modal
        visible={templatesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTemplatesModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '75%' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 }}>
              Select Meta Template
            </Text>
            <ScrollView>
              {templates.length === 0 ? (
                <Text style={{ color: '#64748B', paddingVertical: 20, textAlign: 'center' }}>
                  No templates found. Sync templates in Workspace Settings.
                </Text>
              ) : (
                templates.map((tpl) => (
                  <TouchableOpacity
                    key={tpl.id || tpl.name}
                    style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                    onPress={() => handleSendTemplate(tpl)}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{tpl.name}</Text>
                    <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      {tpl.language || 'en_US'} • {tpl.status || 'APPROVED'}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setTemplatesModalVisible(false)}>
              <Text style={{ color: '#64748B', fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Quick Replies Picker Modal */}
      <Modal
        visible={quickRepliesModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setQuickRepliesModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '70%' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 }}>
              Quick Replies
            </Text>
            <ScrollView>
              {quickReplies.length === 0 ? (
                <Text style={{ color: '#64748B', paddingVertical: 20, textAlign: 'center' }}>
                  No quick replies saved yet.
                </Text>
              ) : (
                quickReplies.map((qr) => (
                  <TouchableOpacity
                    key={qr.id}
                    style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                    onPress={() => {
                      setInputText(qr.content_text);
                      setQuickRepliesModalVisible(false);
                    }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{qr.title}</Text>
                    <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }} numberOfLines={2}>
                      {qr.content_text}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setQuickRepliesModalVisible(false)}>
              <Text style={{ color: '#64748B', fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Catalog Product Picker Modal */}
      <Modal
        visible={catalogModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCatalogModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '75%' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 }}>
              Meta Catalog Products
            </Text>
            <ScrollView>
              {catalogProducts.length === 0 ? (
                <Text style={{ color: '#64748B', paddingVertical: 20, textAlign: 'center' }}>
                  No catalog products synced yet.
                </Text>
              ) : (
                catalogProducts.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                    onPress={async () => {
                      setCatalogModalVisible(false);
                      const { error } = await backendApi.sendCatalogProduct({
                        conversation_id: conversationId,
                        catalog_kind: 'product',
                        product_retailer_id: p.retailer_id,
                        product_name: p.name,
                        product_price: p.price,
                        product_currency: p.currency,
                      });
                      if (error) Alert.alert('Error', error.message);
                      else loadMessages(true);
                    }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{p.name}</Text>
                    <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      {p.currency} {p.price}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setCatalogModalVisible(false)}>
              <Text style={{ color: '#64748B', fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Contact Info / Status / Tags / Notes Sidebar Modal */}
      <Modal
        visible={contactSidebarVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setContactSidebarVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '85%' }}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A' }}>{participant.name}</Text>
              <Text style={{ fontSize: 13, color: '#64748B', marginBottom: 14 }}>
                {participant.phone || 'No phone number'}
              </Text>

              <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 }}>
                CONVERSATION STATUS
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                {(['open', 'pending', 'closed'] as const).map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={async () => {
                      setConvStatus(st);
                      await crmService.updateConversationStatus(conversationId, st);
                    }}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 8,
                      alignItems: 'center',
                      backgroundColor: convStatus === st ? Colors.primaryGreen : '#F1F5F9',
                    }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: convStatus === st ? '#FFFFFF' : '#334155' }}>
                      {st.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 }}>
                TAGS ({contactTags.length})
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
                {allTags.map((t) => {
                  const active = contactTags.some((ct) => ct.id === t.id);
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={async () => {
                        if (!contactId) return;
                        if (active) {
                          await backendApi.removeContactTag(contactId, t.id);
                          setContactTags((prev) => prev.filter((x) => x.id !== t.id));
                        } else {
                          await backendApi.addContactTag(contactId, t.id);
                          setContactTags((prev) => [...prev, t]);
                        }
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 12,
                        backgroundColor: active ? '#DCFCE7' : '#F1F5F9',
                        borderWidth: 1,
                        borderColor: active ? Colors.primaryGreen : '#E2E8F0',
                      }}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: active ? '#166534' : '#475569' }}>
                        {active ? '✓ ' : '+ '}
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 }}>
                DEALS ({deals.length})
              </Text>
              {deals.map((d) => (
                <View key={d.id} style={{ padding: 10, backgroundColor: '#F8FAFC', borderRadius: 8, marginBottom: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>{d.title}</Text>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>
                    Value: {d.value || 0} • {d.stage?.name || d.status}
                  </Text>
                </View>
              ))}

              <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginTop: 8, marginBottom: 6 }}>
                INTERNAL NOTES ({notes.length})
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <TextInput
                  style={{
                    flex: 1,
                    height: 40,
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
                    borderRadius: 8,
                    paddingHorizontal: 10,
                    color: '#0F172A',
                  }}
                  value={newNoteText}
                  onChangeText={setNewNoteText}
                  placeholder="Add an internal note..."
                  placeholderTextColor="#94A3B8"
                />
                <TouchableOpacity
                  style={{
                    paddingHorizontal: 14,
                    height: 40,
                    borderRadius: 8,
                    backgroundColor: Colors.primaryGreen,
                    justifyContent: 'center',
                  }}
                  onPress={async () => {
                    if (!contactId || !newNoteText.trim()) return;
                    const created = await crmService.addContactNote(contactId, newNoteText);
                    if (created) setNotes((prev) => [created, ...prev]);
                    setNewNoteText('');
                  }}>
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Add</Text>
                </TouchableOpacity>
              </View>
              {notes.map((n) => (
                <View key={n.id} style={{ padding: 10, backgroundColor: '#FEFCE8', borderRadius: 8, marginBottom: 6 }}>
                  <Text style={{ fontSize: 13, color: '#1E293B' }}>{n.note_text}</Text>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity style={{ alignItems: 'center', paddingVertical: 12 }} onPress={() => setContactSidebarVisible(false)}>
              <Text style={{ color: '#64748B', fontWeight: '700' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Media Viewer Modal (Open + Save As) */}
      <Modal
        visible={Boolean(selectedMedia)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMedia(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.88)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18 }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 4 }}>
              {selectedMedia?.filename || `${(selectedMedia?.type || 'Media').toUpperCase()} Preview`}
            </Text>
            <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 14 }} numberOfLines={2}>
              {selectedMedia?.url}
            </Text>

            {selectedMedia?.type === 'image' && (
              <Image
                source={{ uri: selectedMedia.url, headers: mediaHeaders }}
                style={{ width: '100%', height: 260, borderRadius: 12, backgroundColor: '#F1F5F9', marginBottom: 14 }}
                resizeMode="contain"
              />
            )}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: Colors.primaryGreen,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() => selectedMedia?.url && Linking.openURL(selectedMedia.url)}>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>Open</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: '#0F172A',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onPress={() =>
                  selectedMedia?.url &&
                  Share.share({
                    url: selectedMedia.url,
                    message: selectedMedia.url,
                    title: selectedMedia.filename || 'Save Media',
                  })
                }>
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 14 }}>Save As</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={{ alignItems: 'center', paddingVertical: 10, marginTop: 6 }}
              onPress={() => setSelectedMedia(null)}>
              <Text style={{ color: '#64748B', fontWeight: '600' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

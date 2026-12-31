import { authService } from './firebase';
import { backendApi, SendMessagePayload } from './api';

export interface DynamicTag {
  id: string;
  name: string;
  color?: string;
}

export interface DynamicContact {
  id: string;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  avatar_url?: string;
  bsuid?: string;
  username?: string;
  tag?: { label: string; bg: string; color: string };
  tags?: DynamicTag[];
  category?: 'Leads' | 'Customers' | 'Interested' | 'Groups' | 'Others';
}

export interface DynamicConversation {
  id: string;
  contact_id: string;
  contact: DynamicContact;
  last_message_text: string;
  last_message_at: string;
  last_customer_message_at?: string;
  unread_count: number;
  status: 'open' | 'pending' | 'closed';
  assigned_agent_id?: string;
  ai_autoreply_disabled?: boolean;
}

export interface DynamicMessage {
  id: string;
  conversation_id: string;
  sender_type: 'customer' | 'agent' | 'bot';
  content_type:
    | 'text'
    | 'image'
    | 'video'
    | 'audio'
    | 'document'
    | 'template'
    | 'interactive'
    | 'location'
    | 'order';
  content_text?: string;
  media_url?: string;
  media_id?: string;
  media_mime_type?: string;
  filename?: string;
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  error_title?: string;
  error_details?: string;
  created_at: string;
  reply_to_message_id?: string;
  interactive_payload?: any;
  metadata?: any;
}

export interface DynamicReaction {
  id: string;
  message_id: string;
  conversation_id: string;
  emoji: string;
  actor_type?: string;
  actor_id?: string;
}

export interface DynamicAutomation {
  id: string;
  title: string;
  description: string;
  category: 'Welcome' | 'Auto Reply' | 'Follow Up' | 'Others';
  isActive: boolean;
  trigger_type: string;
  metrics: {
    sent: number;
    delivered: number;
    replied: number;
  };
}

export interface DynamicBroadcast {
  id: string;
  title: string;
  template_name: string;
  status: 'Sent' | 'Scheduled' | 'Draft' | 'Failed';
  date: string;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  replied_count: number;
  failed_count: number;
}

export interface DashboardMetrics {
  totalContacts: number;
  activeConversations: number;
  totalMessagesSent: number;
  deliveredRate: number;
  activeCampaigns: number;
  openDealsValue: number;
}

export interface DynamicNotification {
  id: string;
  title: string;
  body: string;
  type?: string;
  is_read: boolean;
  conversation_id?: string;
  created_at: string;
}

let conversationsCache: DynamicConversation[] = [];
let contactsCache: DynamicContact[] = [];
let automationsCache: DynamicAutomation[] = [];
let broadcastsCache: DynamicBroadcast[] = [];
let messagesCache: Record<string, DynamicMessage[]> = {};

const TAG_STYLES = [
  { label: 'Customer', bg: '#DCFCE7', color: '#166534' },
  { label: 'Interested', bg: '#E0E7FF', color: '#3730A3' },
  { label: 'Pending', bg: '#FEF3C7', color: '#92400E' },
  { label: 'Lead', bg: '#EDE9FE', color: '#5B21B6' },
  { label: 'Business', bg: '#F1F5F9', color: '#475569' },
  { label: 'Demo Booked', bg: '#DCFCE7', color: '#166534' },
  { label: 'Follow Up', bg: '#FEE2E2', color: '#991B1B' },
];

function getTagForContact(contact: any, index: number) {
  const firstTag = contact?.contact_tags?.[0]?.tags;
  if (firstTag?.name) {
    return {
      label: firstTag.name,
      bg: '#DCFCE7',
      color: firstTag.color || '#166534',
    };
  }
  if (
    contact?.company?.toLowerCase().includes('fitness') ||
    contact?.company?.toLowerCase().includes('gym')
  ) {
    return { label: 'Business', bg: '#EDE9FE', color: '#5B21B6' };
  }
  return TAG_STYLES[index % TAG_STYLES.length];
}

function mapRawMessage(m: any): DynamicMessage {
  return {
    id: m.id,
    conversation_id: m.conversation_id,
    sender_type: m.sender_type || 'customer',
    content_type: m.content_type || 'text',
    content_text: m.content_text ?? undefined,
    media_url: authService.resolveMediaUrl(m.media_url),
    media_id: m.media_id ?? undefined,
    media_mime_type: m.media_mime_type ?? undefined,
    filename: m.filename ?? m.metadata?.filename ?? undefined,
    status: m.status || 'delivered',
    error_title: m.error_title ?? undefined,
    error_details: m.error_details ?? undefined,
    created_at: m.created_at || new Date().toISOString(),
    reply_to_message_id: m.reply_to_message_id ?? undefined,
    interactive_payload: m.interactive_payload ?? undefined,
    metadata: m.metadata ?? undefined,
  };
}

function mapRawConversation(item: any, idx: number): DynamicConversation {
  const contactObj = item.contact || {
    id: item.contact_id,
    name: 'Customer',
    phone: '',
  };
  const tags: DynamicTag[] = (contactObj.contact_tags || [])
    .map((ct: any) => ct?.tags)
    .filter(Boolean);

  return {
    id: item.id,
    contact_id: item.contact_id,
    last_message_text: item.last_message_text || 'No messages yet',
    last_message_at: item.last_message_at || new Date().toISOString(),
    last_customer_message_at: item.last_customer_message_at ?? undefined,
    unread_count: item.unread_count || 0,
    status: item.status || 'open',
    assigned_agent_id: item.assigned_agent_id ?? undefined,
    ai_autoreply_disabled: Boolean(item.ai_autoreply_disabled),
    contact: {
      id: contactObj.id || item.contact_id,
      name:
        contactObj.name ||
        contactObj.username ||
        contactObj.phone ||
        contactObj.bsuid ||
        'Unknown',
      phone: contactObj.phone || '',
      company: contactObj.company || '',
      email: contactObj.email || '',
      avatar_url: authService.resolveMediaUrl(contactObj.avatar_url),
      bsuid: contactObj.bsuid ?? undefined,
      username: contactObj.username ?? undefined,
      tags,
      tag: getTagForContact(contactObj, idx),
    },
  };
}

export const MESSAGE_PAGE_SIZE = 24;

class CRMService {
  lastInboxError: string | null = null;
  lastMessagesError: string | null = null;

  clearCache() {
    conversationsCache = [];
    contactsCache = [];
    automationsCache = [];
    broadcastsCache = [];
    messagesCache = {};
    this.lastInboxError = null;
    this.lastMessagesError = null;
  }

  // -------------------------------------------------------------
  // CONVERSATIONS (SHARED INBOX via POST /api/db)
  // -------------------------------------------------------------
  async fetchConversations(forceRefresh = false): Promise<DynamicConversation[]> {
    if (!forceRefresh && conversationsCache.length > 0) {
      this.refreshConversationsInBackground();
      return conversationsCache;
    }

    try {
      this.lastInboxError = null;
      const { data, error } = await authService.dbQuery<any[]>({
        kind: 'query',
        table: 'conversations',
        action: 'select',
        select: '*, contact:contacts(*, contact_tags(tags(*)))',
        orders: [{ column: 'last_message_at', ascending: false }],
        limit: 100,
      });

      if (error) {
        this.lastInboxError = error.message;
        console.warn('Error fetching conversations:', error.message);
        return conversationsCache;
      }

      if (Array.isArray(data)) {
        conversationsCache = data.map((item: any, idx: number) =>
          mapRawConversation(item, idx)
        );
      }

      return conversationsCache;
    } catch (err: any) {
      this.lastInboxError = err?.message || 'Failed to load conversations';
      console.warn('Fetch conversations exception:', err?.message);
      return conversationsCache;
    }
  }

  async hydrateSingleConversation(conversationId: string): Promise<DynamicConversation | null> {
    const { data } = await authService.dbQuery<any>({
      kind: 'query',
      table: 'conversations',
      action: 'select',
      select: '*, contact:contacts(*, contact_tags(tags(*)))',
      filters: [{ column: 'id', type: 'eq', value: conversationId }],
      singleMode: 'maybeSingle',
    });
    if (!data) return null;
    return mapRawConversation(data, 0);
  }

  private async refreshConversationsInBackground() {
    try {
      await this.fetchConversations(true);
    } catch {
      // ignore
    }
  }

  async updateConversationStatus(
    conversationId: string,
    status: 'open' | 'pending' | 'closed'
  ): Promise<boolean> {
    const { error } = await authService.dbQuery({
      kind: 'query',
      table: 'conversations',
      action: 'update',
      filters: [{ column: 'id', type: 'eq', value: conversationId }],
      values: { status },
    });
    if (!error) {
      conversationsCache = conversationsCache.map((c) =>
        c.id === conversationId ? { ...c, status } : c
      );
    }
    return !error;
  }

  // -------------------------------------------------------------
  // MESSAGES (ACTIVE CHAT THREAD via POST /api/db)
  // -------------------------------------------------------------
  async fetchMessages(
    conversationId: string,
    forceRefresh = false,
    limitCount = MESSAGE_PAGE_SIZE
  ): Promise<{ messages: DynamicMessage[]; hasMoreOlder: boolean }> {
    if (!forceRefresh && messagesCache[conversationId]?.length) {
      this.refreshMessagesInBackground(conversationId);
      return {
        messages: messagesCache[conversationId],
        hasMoreOlder: messagesCache[conversationId].length >= limitCount,
      };
    }

    try {
      this.lastMessagesError = null;
      const { data, error } = await authService.dbQuery<any[]>({
        kind: 'query',
        table: 'messages',
        action: 'select',
        select: '*',
        filters: [{ column: 'conversation_id', type: 'eq', value: conversationId }],
        orders: [{ column: 'created_at', ascending: false }],
        limit: limitCount,
      });

      if (error) {
        this.lastMessagesError = error.message;
        console.warn('Error fetching messages:', error.message);
        const cached = messagesCache[conversationId] || [];
        return { messages: cached, hasMoreOlder: false };
      }

      if (Array.isArray(data)) {
        const chronological = data.map(mapRawMessage).reverse();
        messagesCache[conversationId] = chronological;
        return {
          messages: chronological,
          hasMoreOlder: data.length === limitCount,
        };
      }

      return { messages: messagesCache[conversationId] || [], hasMoreOlder: false };
    } catch (err: any) {
      this.lastMessagesError = err?.message || 'Failed to load messages';
      console.warn('Fetch messages exception:', err?.message);
      return { messages: messagesCache[conversationId] || [], hasMoreOlder: false };
    }
  }

  async fetchOlderMessages(
    conversationId: string,
    beforeCreatedAt: string,
    limitCount = MESSAGE_PAGE_SIZE
  ): Promise<{ older: DynamicMessage[]; hasMoreOlder: boolean }> {
    const { data, error } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'messages',
      action: 'select',
      select: '*',
      filters: [
        { column: 'conversation_id', type: 'eq', value: conversationId },
        { column: 'created_at', type: 'lt', value: beforeCreatedAt },
      ],
      orders: [{ column: 'created_at', ascending: false }],
      limit: limitCount,
    });
    if (error || !Array.isArray(data)) {
      return { older: [], hasMoreOlder: false };
    }
    return {
      older: data.map(mapRawMessage).reverse(),
      hasMoreOlder: data.length === limitCount,
    };
  }

  async fetchMessageReactions(conversationId: string): Promise<DynamicReaction[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'message_reactions',
      action: 'select',
      select: '*',
      filters: [{ column: 'conversation_id', type: 'eq', value: conversationId }],
    });
    return Array.isArray(data) ? data : [];
  }

  private async refreshMessagesInBackground(conversationId: string) {
    try {
      await this.fetchMessages(conversationId, true);
    } catch {
      // ignore
    }
  }

  async sendMessage(params: {
    conversationId?: string;
    contactId?: string;
    text: string;
    messageType?: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template' | 'interactive';
    mediaUrl?: string;
    filename?: string;
    replyToMessageId?: string;
    templateName?: string;
    templateLanguage?: string;
    templateParams?: string[];
  }): Promise<DynamicMessage> {
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: DynamicMessage = {
      id: tempId,
      conversation_id: params.conversationId || '',
      sender_type: 'agent',
      content_type: params.messageType || 'text',
      content_text: params.text,
      media_url: params.mediaUrl,
      filename: params.filename,
      status: 'sending',
      created_at: new Date().toISOString(),
      reply_to_message_id: params.replyToMessageId,
    };

    const payload: SendMessagePayload = {
      conversation_id: params.conversationId,
      contact_id: params.contactId,
      message_type: params.messageType || 'text',
      content_text: params.text,
      media_url: params.mediaUrl,
      filename: params.filename,
      reply_to_message_id: params.replyToMessageId,
      template_name: params.templateName,
      template_language: params.templateLanguage || 'en_US',
      template_params: params.templateParams,
    };

    const { data, error } = await backendApi.sendWhatsAppMessage(payload);

    if (error) {
      throw new Error(error.message || 'Failed to send WhatsApp message');
    }

    if (data?.message) {
      return mapRawMessage(data.message);
    }

    return {
      ...optimisticMsg,
      id: data?.message_id || tempId,
      status: 'sent',
    };
  }

  async markConversationAsRead(conversationId: string) {
    try {
      await authService.dbQuery({
        kind: 'query',
        table: 'conversations',
        action: 'update',
        filters: [{ column: 'id', type: 'eq', value: conversationId }],
        values: { unread_count: 0 },
      });
      conversationsCache = conversationsCache.map((c) =>
        c.id === conversationId ? { ...c, unread_count: 0 } : c
      );
    } catch {
      // ignore
    }
  }

  // -------------------------------------------------------------
  // TAGS, NOTES, DEALS & TEMPLATES (SIDEBAR / MODALS)
  // -------------------------------------------------------------
  async fetchTags(): Promise<DynamicTag[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'tags',
      action: 'select',
      select: '*',
      orders: [{ column: 'name', ascending: true }],
    });
    return Array.isArray(data) ? data : [];
  }

  async fetchContactNotes(contactId: string): Promise<any[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'contact_notes',
      action: 'select',
      select: '*',
      filters: [{ column: 'contact_id', type: 'eq', value: contactId }],
      orders: [{ column: 'created_at', ascending: false }],
    });
    return Array.isArray(data) ? data : [];
  }

  async addContactNote(contactId: string, noteText: string): Promise<any | null> {
    const profile = await authService.getProfile();
    const user = authService.getCurrentUser();
    const { data } = await authService.dbQuery<any>({
      kind: 'query',
      table: 'contact_notes',
      action: 'insert',
      values: {
        contact_id: contactId,
        account_id: profile?.account_id,
        user_id: user?.uid,
        note_text: noteText.trim(),
      },
      singleMode: 'single',
    });
    return data || null;
  }

  async fetchContactDeals(contactId: string): Promise<any[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'deals',
      action: 'select',
      select: '*, stage:pipeline_stages(*)',
      filters: [{ column: 'contact_id', type: 'eq', value: contactId }],
      orders: [{ column: 'created_at', ascending: false }],
    });
    return Array.isArray(data) ? data : [];
  }

  async fetchMessageTemplates(): Promise<any[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'message_templates',
      action: 'select',
      select: '*',
      orders: [{ column: 'name', ascending: true }],
    });
    return Array.isArray(data) ? data : [];
  }

  // -------------------------------------------------------------
  // CONTACTS DIRECTORY via POST /api/db
  // -------------------------------------------------------------
  async fetchContacts(forceRefresh = false): Promise<DynamicContact[]> {
    if (!forceRefresh && contactsCache.length > 0) {
      this.refreshContactsInBackground();
      return contactsCache;
    }

    try {
      const { data, error } = await authService.dbQuery<any[]>({
        kind: 'query',
        table: 'contacts',
        action: 'select',
        select: '*, contact_tags(tags(id, name, color))',
        orders: [{ column: 'created_at', ascending: false }],
        limit: 200,
      });

      if (error) {
        console.warn('Error fetching contacts:', error.message);
        return contactsCache;
      }

      if (Array.isArray(data)) {
        contactsCache = data.map((c: any, idx: number) => ({
          id: c.id,
          name: c.name || c.username || c.phone || c.bsuid || 'Unknown Contact',
          phone: c.phone || '',
          email: c.email || '',
          company: c.company || '',
          avatar_url: authService.resolveMediaUrl(c.avatar_url),
          bsuid: c.bsuid,
          username: c.username,
          tags: (c.contact_tags || []).map((ct: any) => ct?.tags).filter(Boolean),
          tag: getTagForContact(c, idx),
          category: c.category || 'Customers',
        }));
      }

      return contactsCache;
    } catch (err: any) {
      console.warn('Fetch contacts exception:', err?.message);
      return contactsCache;
    }
  }

  private async refreshContactsInBackground() {
    try {
      await this.fetchContacts(true);
    } catch {
      // ignore
    }
  }

  async createContact(params: {
    name: string;
    phone: string;
    email?: string;
    company?: string;
  }): Promise<DynamicContact> {
    const profile = await authService.getProfile();
    const accountId = profile?.account_id;
    const cleanPhone = params.phone.replace(/[^0-9+]/g, '');

    const { data, error } = await authService.dbQuery<any>({
      kind: 'query',
      table: 'contacts',
      action: 'insert',
      values: {
        account_id: accountId,
        name: params.name.trim(),
        phone: cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`,
        email: params.email?.trim() || null,
        company: params.company?.trim() || null,
      },
      singleMode: 'single',
    });

    if (error || !data) {
      throw new Error(error?.message || 'Failed to create contact');
    }

    const newContact: DynamicContact = {
      id: data.id,
      name: data.name,
      phone: data.phone,
      email: data.email || '',
      company: data.company || '',
      tag: { label: 'Lead', bg: '#EDE9FE', color: '#5B21B6' },
      category: 'Leads',
    };

    contactsCache = [newContact, ...contactsCache];
    return newContact;
  }

  async updateContact(
    contactId: string,
    patch: { name?: string; phone?: string; email?: string; company?: string }
  ): Promise<boolean> {
    const { error } = await authService.dbQuery({
      kind: 'query',
      table: 'contacts',
      action: 'update',
      filters: [{ column: 'id', type: 'eq', value: contactId }],
      values: patch,
    });
    if (!error) {
      contactsCache = contactsCache.map((c) => (c.id === contactId ? { ...c, ...patch } : c));
    }
    return !error;
  }

  async deleteContact(contactId: string): Promise<boolean> {
    const { error } = await authService.dbQuery({
      kind: 'query',
      table: 'contacts',
      action: 'delete',
      filters: [{ column: 'id', type: 'eq', value: contactId }],
    });
    if (!error) {
      contactsCache = contactsCache.filter((c) => c.id !== contactId);
    }
    return !error;
  }

  async getOrCreateConversationForContact(
    contact: DynamicContact
  ): Promise<DynamicConversation> {
    const { data: existing } = await authService.dbQuery<any>({
      kind: 'query',
      table: 'conversations',
      action: 'select',
      select: '*',
      filters: [{ column: 'contact_id', type: 'eq', value: contact.id }],
      singleMode: 'maybeSingle',
    });

    if (existing) {
      return {
        id: existing.id,
        contact_id: contact.id,
        contact,
        last_message_text: existing.last_message_text || 'Start a conversation',
        last_message_at: existing.last_message_at || new Date().toISOString(),
        unread_count: existing.unread_count || 0,
        status: existing.status || 'open',
      };
    }

    const profile = await authService.getProfile();
    const { data: created, error } = await authService.dbQuery<any>({
      kind: 'query',
      table: 'conversations',
      action: 'insert',
      values: {
        account_id: profile?.account_id,
        contact_id: contact.id,
        status: 'open',
        last_message_text: 'New conversation',
        last_message_at: new Date().toISOString(),
      },
      singleMode: 'single',
    });

    if (error || !created) {
      throw new Error(error?.message || 'Could not start conversation');
    }

    return {
      id: created.id,
      contact_id: contact.id,
      contact,
      last_message_text: 'New conversation',
      last_message_at: created.last_message_at,
      unread_count: 0,
      status: 'open',
    };
  }

  // -------------------------------------------------------------
  // AUTOMATIONS & LOGS
  // -------------------------------------------------------------
  async fetchAutomations(forceRefresh = false): Promise<DynamicAutomation[]> {
    if (!forceRefresh && automationsCache.length > 0) {
      return automationsCache;
    }

    try {
      const { data } = await authService.dbQuery<any[]>({
        kind: 'query',
        table: 'automations',
        action: 'select',
        select: '*',
        orders: [{ column: 'created_at', ascending: false }],
      });

      const rows = Array.isArray(data)
        ? data
        : ((await backendApi.getAutomations()).data?.automations ?? []);

      if (Array.isArray(rows)) {
        automationsCache = rows.map((a: any) => ({
          id: a.id,
          title: a.name || 'Untitled Automation',
          description: a.description || `Triggered on ${a.trigger_type}`,
          category: a.trigger_type?.includes('keyword')
            ? 'Auto Reply'
            : a.trigger_type?.includes('new_contact')
              ? 'Welcome'
              : 'Follow Up',
          isActive: Boolean(a.is_active),
          trigger_type: a.trigger_type || 'keyword_match',
          metrics: {
            sent: a.execution_count || 0,
            delivered: a.execution_count || 0,
            replied: Math.floor((a.execution_count || 0) * 0.4),
          },
        }));
      }

      return automationsCache;
    } catch {
      return automationsCache;
    }
  }

  async fetchAutomationLogs(automationId: string): Promise<any[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'automation_logs',
      action: 'select',
      select: '*',
      filters: [{ column: 'automation_id', type: 'eq', value: automationId }],
      orders: [{ column: 'created_at', ascending: false }],
      limit: 50,
    });
    return Array.isArray(data) ? data : [];
  }

  async toggleAutomation(id: string, currentActive: boolean): Promise<boolean> {
    const newState = !currentActive;
    automationsCache = automationsCache.map((a) =>
      a.id === id ? { ...a, isActive: newState } : a
    );
    const { error } = await backendApi.updateAutomation(id, { is_active: newState });
    return !error;
  }

  // -------------------------------------------------------------
  // BROADCASTS
  // -------------------------------------------------------------
  async fetchBroadcasts(forceRefresh = false): Promise<DynamicBroadcast[]> {
    if (!forceRefresh && broadcastsCache.length > 0) {
      return broadcastsCache;
    }

    try {
      const { data, error } = await authService.dbQuery<any[]>({
        kind: 'query',
        table: 'broadcasts',
        action: 'select',
        select: '*',
        orders: [{ column: 'created_at', ascending: false }],
      });

      if (error) {
        console.warn('Error fetching broadcasts:', error.message);
        return broadcastsCache;
      }

      if (Array.isArray(data)) {
        broadcastsCache = data.map((b: any) => ({
          id: b.id,
          title: b.name || 'Campaign',
          template_name: b.template_name || 'hello_world',
          status:
            b.status === 'completed' || b.status === 'sent'
              ? 'Sent'
              : b.status === 'scheduled'
                ? 'Scheduled'
                : b.status === 'failed'
                  ? 'Failed'
                  : 'Draft',
          date: b.created_at
            ? new Date(b.created_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : 'Today',
          total_recipients: b.total_recipients || 0,
          sent_count: b.sent_count || 0,
          delivered_count: b.delivered_count || 0,
          read_count: b.read_count || 0,
          replied_count: b.replied_count || 0,
          failed_count: b.failed_count || 0,
        }));
      }

      return broadcastsCache;
    } catch {
      return broadcastsCache;
    }
  }

  async fetchBroadcastRecipients(broadcastId: string): Promise<any[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'broadcast_recipients',
      action: 'select',
      select: '*, contact:contacts(id, name, phone)',
      filters: [{ column: 'broadcast_id', type: 'eq', value: broadcastId }],
      limit: 100,
    });
    return Array.isArray(data) ? data : [];
  }

  async createBroadcastCampaign(params: {
    name: string;
    templateName: string;
    recipients?: Array<{ to: string; params?: string[] }>;
    recipientsCount?: number;
  }): Promise<DynamicBroadcast> {
    let createdId = `bc-${Date.now()}`;
    if (params.recipients && params.recipients.length > 0) {
      const { data, error } = await backendApi.createBroadcast({
        name: params.name,
        template_name: params.templateName,
        recipients: params.recipients,
      });
      if (error) {
        throw new Error(error.message);
      }
      if (data?.broadcast_id) createdId = data.broadcast_id;
    } else {
      const profile = await authService.getProfile();
      const { data, error } = await authService.dbQuery<any>({
        kind: 'query',
        table: 'broadcasts',
        action: 'insert',
        values: {
          account_id: profile?.account_id,
          name: params.name,
          template_name: params.templateName,
          total_recipients: params.recipientsCount || 0,
          status: 'draft',
        },
        singleMode: 'single',
      });
      if (error) {
        throw new Error(error.message);
      }
      if (data?.id) createdId = data.id;
    }

    const created: DynamicBroadcast = {
      id: createdId,
      title: params.name,
      template_name: params.templateName,
      status: params.recipients?.length ? 'Sent' : 'Draft',
      date: 'Today',
      total_recipients: params.recipients?.length || params.recipientsCount || 0,
      sent_count: 0,
      delivered_count: 0,
      read_count: 0,
      replied_count: 0,
      failed_count: 0,
    };

    broadcastsCache = [created, ...broadcastsCache];
    return created;
  }

  // -------------------------------------------------------------
  // PIPELINES & DEALS
  // -------------------------------------------------------------
  async fetchPipelinesAndDeals(): Promise<{
    pipelines: any[];
    stages: any[];
    deals: any[];
  }> {
    const [pRes, sRes, dRes] = await Promise.all([
      authService.dbQuery<any[]>({
        kind: 'query',
        table: 'pipelines',
        action: 'select',
        select: '*',
      }),
      authService.dbQuery<any[]>({
        kind: 'query',
        table: 'pipeline_stages',
        action: 'select',
        select: '*',
        orders: [{ column: 'position', ascending: true }],
      }),
      authService.dbQuery<any[]>({
        kind: 'query',
        table: 'deals',
        action: 'select',
        select: '*, contact:contacts(id, name, phone)',
        orders: [{ column: 'created_at', ascending: false }],
      }),
    ]);
    return {
      pipelines: Array.isArray(pRes.data) ? pRes.data : [],
      stages: Array.isArray(sRes.data) ? sRes.data : [],
      deals: Array.isArray(dRes.data) ? dRes.data : [],
    };
  }

  async createDeal(values: {
    title: string;
    value: number;
    pipeline_id: string;
    stage_id: string;
    contact_id?: string;
  }): Promise<any> {
    const profile = await authService.getProfile();
    const { data, error } = await authService.dbQuery<any>({
      kind: 'query',
      table: 'deals',
      action: 'insert',
      values: {
        ...values,
        account_id: profile?.account_id,
        status: 'open',
      },
      singleMode: 'single',
    });
    if (error) throw error;
    return data;
  }

  async moveDealStage(dealId: string, stageId: string): Promise<boolean> {
    const { error } = await authService.dbQuery({
      kind: 'query',
      table: 'deals',
      action: 'update',
      filters: [{ column: 'id', type: 'eq', value: dealId }],
      values: { stage_id: stageId },
    });
    return !error;
  }

  // -------------------------------------------------------------
  // DASHBOARD METRICS
  // -------------------------------------------------------------
  async fetchDashboardMetrics(): Promise<DashboardMetrics> {
    try {
      const [contactsRes, convsRes, msgsRes, bcastsRes, dealsRes] = await Promise.all([
        authService.dbQuery<any[]>({
          kind: 'query',
          table: 'contacts',
          action: 'select',
          select: 'id',
        }),
        authService.dbQuery<any[]>({
          kind: 'query',
          table: 'conversations',
          action: 'select',
          select: 'id, status',
        }),
        authService.dbQuery<any[]>({
          kind: 'query',
          table: 'messages',
          action: 'select',
          select: 'id, status',
          filters: [{ column: 'sender_type', type: 'eq', value: 'agent' }],
        }),
        authService.dbQuery<any[]>({
          kind: 'query',
          table: 'broadcasts',
          action: 'select',
          select: 'id',
        }),
        authService.dbQuery<any[]>({
          kind: 'query',
          table: 'deals',
          action: 'select',
          select: 'value, status',
        }),
      ]);

      const totalContacts = contactsRes.data?.length || 0;
      const activeConversations =
        convsRes.data?.filter((c: any) => c.status === 'open').length || 0;
      const totalMessagesSent = msgsRes.data?.length || 0;
      const deliveredMsgs =
        msgsRes.data?.filter(
          (m: any) => m.status === 'delivered' || m.status === 'read'
        ).length || 0;
      const deliveredRate =
        totalMessagesSent > 0
          ? Math.round((deliveredMsgs / totalMessagesSent) * 100)
          : 100;
      const activeCampaigns = bcastsRes.data?.length || 0;
      const openDealsValue =
        dealsRes.data?.reduce(
          (sum: number, d: any) => sum + (Number(d.value) || 0),
          0
        ) || 0;

      return {
        totalContacts,
        activeConversations,
        totalMessagesSent,
        deliveredRate,
        activeCampaigns,
        openDealsValue,
      };
    } catch {
      return {
        totalContacts: contactsCache.length,
        activeConversations: conversationsCache.filter((c) => c.status === 'open').length,
        totalMessagesSent: 0,
        deliveredRate: 95,
        activeCampaigns: broadcastsCache.length,
        openDealsValue: 0,
      };
    }
  }

  // -------------------------------------------------------------
  // NOTIFICATIONS
  // -------------------------------------------------------------
  async fetchNotifications(): Promise<DynamicNotification[]> {
    const { data } = await authService.dbQuery<any[]>({
      kind: 'query',
      table: 'notifications',
      action: 'select',
      select: '*',
      orders: [{ column: 'created_at', ascending: false }],
      limit: 50,
    });
    return Array.isArray(data) ? data : [];
  }

  async markNotificationRead(id: string) {
    await authService.dbQuery({
      kind: 'query',
      table: 'notifications',
      action: 'update',
      filters: [{ column: 'id', type: 'eq', value: id }],
      values: { is_read: true },
    });
  }

  // -------------------------------------------------------------
  // FIRESTORE REALTIME SUBSCRIPTIONS (mirrors wacrm-main useRealtime)
  // -------------------------------------------------------------
  subscribeToLiveInbox(onNewMessageOrConversation: () => void) {
    let unsubConvs: (() => void) | null = null;
    let unsubMsgs: (() => void) | null = null;
    let cancelled = false;

    authService.getProfile().then((profile) => {
      if (cancelled || !profile?.account_id) return;
      const accountId = profile.account_id;

      unsubConvs = authService.subscribeCollectionChanges('conversations', accountId, () => {
        this.fetchConversations(true).then(() => onNewMessageOrConversation());
      });

      unsubMsgs = authService.subscribeCollectionChanges('messages', accountId, () => {
        this.fetchConversations(true).then(() => onNewMessageOrConversation());
      });
    });

    return () => {
      cancelled = true;
      if (unsubConvs) unsubConvs();
      if (unsubMsgs) unsubMsgs();
    };
  }

  subscribeToLiveChat(
    conversationId: string,
    onNewMessage: (msg: DynamicMessage) => void,
    onUpdateMessage?: (msg: DynamicMessage) => void
  ) {
    let unsub: (() => void) | null = null;
    let cancelled = false;

    authService.getProfile().then((profile) => {
      if (cancelled || !profile?.account_id) return;
      unsub = authService.subscribeCollectionChanges('messages', profile.account_id, (ev) => {
        if (ev.doc?.conversation_id !== conversationId) return;
        const msg = mapRawMessage(ev.doc);
        if (ev.eventType === 'INSERT') {
          onNewMessage(msg);
        } else if (ev.eventType === 'UPDATE' && onUpdateMessage) {
          onUpdateMessage(msg);
        }
      });
    });

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }
}

export const crmService = new CRMService();

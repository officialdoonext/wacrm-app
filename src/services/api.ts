import { API_CONFIG } from '../config/api';
import { authService } from './firebase';

export interface SendMessagePayload {
  conversation_id?: string;
  contact_id?: string;
  message_type: 'text' | 'image' | 'video' | 'audio' | 'document' | 'template' | 'interactive';
  content_text?: string;
  media_url?: string;
  filename?: string;
  reply_to_message_id?: string;
  template_name?: string;
  template_language?: string;
  template_params?: string[];
  template_message_params?: Record<string, any>;
  interactive_payload?: Record<string, any>;
}

export interface QuickReplyItem {
  id: string;
  title: string;
  content_text: string;
  category?: string;
  message_type?: string;
  interactive_payload?: any;
}

export interface CatalogProduct {
  id: string;
  retailer_id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  image_url: string;
  availability: string;
  category?: string;
}

export interface CommerceOrder {
  id: string;
  conversation_id: string;
  order_reference: string;
  status: 'pending' | 'processing' | 'paid' | 'completed' | 'cancelled';
  currency: string;
  total_amount: number;
  items: Array<{
    retailer_id: string;
    name: string;
    quantity: number;
    item_price: number;
    currency: string;
  }>;
  customer_note?: string;
  contact?: {
    id: string;
    name: string;
    phone: string;
  };
  created_at: string;
}

export interface StorefrontOrder {
  id: string;
  order_number?: string;
  customer_name: string;
  customer_mobile: string;
  delivery_address?: string;
  items: any[];
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  delivery_fee: number;
  total_amount: number;
  payment_method: string;
  payment_status?: string;
  order_status: string;
  created_at: string;
}

export interface StorefrontConfig {
  id?: string;
  store_id?: string;
  name: string;
  mobile_number?: string;
  address?: string;
  logo_url?: string;
  opening_time?: string;
  closing_time?: string;
  working_days?: string[];
  is_open?: boolean;
  manual_override?: boolean;
  payment_methods?: Record<string, any>;
  order_templates?: Record<string, string>;
}

export interface StoreProduct {
  id: string;
  name: string;
  short_code?: string;
  description?: string;
  category_id?: string;
  category_name?: string;
  product_type?: string;
  list_price: number;
  sale_price: number;
  tax_inclusive?: boolean;
  tax_percent?: number;
  cgst_percent?: number;
  sgst_percent?: number;
  images?: string[];
  variants?: any[];
  is_active?: boolean;
}

export interface StoreCoupon {
  id: string;
  code: string;
  coupon_type: 'order' | 'product';
  discount_type: 'flat' | 'percentage';
  discount_value: number;
  min_order_value?: number;
  max_discount?: number;
  valid_from?: string;
  valid_until?: string;
  usage_limit?: number;
  used_count?: number;
  is_active: boolean;
}

class BackendApiService {
  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    retried = false
  ): Promise<{ data: T | null; error: Error | null; status: number }> {
    try {
      const authHeaders = await authService.getAuthHeaders();
      const url = `${API_CONFIG.API_BASE_URL}${endpoint}`;
      const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
      const mergedHeaders: Record<string, string> = {
        ...authHeaders,
        ...((options.headers as Record<string, string>) || {}),
      };
      if (isFormData) {
        delete mergedHeaders['Content-Type'];
      }

      const response = await fetch(url, {
        ...options,
        headers: mergedHeaders,
        credentials: 'include',
      });
      authService.captureCookies(response);

      if (response.status === 401 && !retried) {
        const synced = await authService.ensureServerSession();
        if (synced) {
          return this.request<T>(endpoint, options, true);
        }
      }

      const text = await response.text();
      let parsed: any = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }

      if (!response.ok) {
        return {
          data: null,
          error: new Error(parsed?.error || parsed?.message || `HTTP ${response.status}`),
          status: response.status,
        };
      }

      return { data: parsed as T, error: null, status: response.status };
    } catch (err: any) {
      return {
        data: null,
        error: new Error(err?.message || 'Network request failed'),
        status: 0,
      };
    }
  }

  // =============================================================
  // ACCOUNT, PROFILE & SECURITY
  // =============================================================
  async getAccount() {
    return this.request<any>('/account', { method: 'GET' });
  }

  async updateAccount(payload: Record<string, any>) {
    return this.request<any>('/account', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async sendDeleteAccountCode() {
    return this.request<{ ok: boolean; message?: string }>('/account/delete/send-code', {
      method: 'POST',
    });
  }

  async confirmDeleteAccount(code: string) {
    return this.request<{ ok: boolean }>('/account/delete/confirm', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  }

  // =============================================================
  // TEAM MEMBERS, INVITATIONS & API KEYS
  // =============================================================
  async getTeamMembers() {
    return this.request<
      Array<{
        user_id: string;
        full_name: string;
        email: string;
        role: string;
        joined_at: string;
      }>
    >('/account/members', { method: 'GET' });
  }

  async updateMemberRole(userId: string, role: string) {
    return this.request<any>(`/account/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  async removeMember(userId: string) {
    return this.request<any>(`/account/members/${userId}`, { method: 'DELETE' });
  }

  async getTeamInvitations() {
    return this.request<any[]>('/account/invitations', { method: 'GET' });
  }

  async createTeamInvitation(role: string, label?: string) {
    return this.request<{
      invitation: any;
      token: string;
      url: string;
    }>('/account/invitations', {
      method: 'POST',
      body: JSON.stringify({ role, label }),
    });
  }

  async revokeInvitation(id: string) {
    return this.request<any>(`/account/invitations/${id}`, { method: 'DELETE' });
  }

  async peekInvitation(token: string) {
    return this.request<any>(`/invitations/${token}/peek`, { method: 'GET' });
  }

  async redeemInvitation(token: string) {
    return this.request<any>(`/invitations/${token}/redeem`, { method: 'POST' });
  }

  async transferOwnership(targetUserId: string) {
    return this.request<any>('/account/transfer-ownership', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  }

  async getApiKeys() {
    return this.request<any>('/account/api-keys', { method: 'GET' });
  }

  async createApiKey(name: string, scopes: string[]) {
    return this.request<any>('/account/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name, scopes }),
    });
  }

  async revokeApiKey(id: string) {
    return this.request<any>(`/account/api-keys/${id}`, { method: 'DELETE' });
  }

  // =============================================================
  // INBOX, MESSAGES, REACTIONS & CONTACTS
  // =============================================================
  async sendWhatsAppMessage(payload: SendMessagePayload) {
    return this.request<{ success: boolean; message_id?: string; message?: any }>(
      '/whatsapp/send',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  async reactToMessage(messageId: string, emoji: string) {
    return this.request<{ success: boolean }>('/whatsapp/react', {
      method: 'POST',
      body: JSON.stringify({ message_id: messageId, emoji }),
    });
  }

  async getQuickReplies() {
    return this.request<{ quick_replies: QuickReplyItem[] }>('/quick-replies', {
      method: 'GET',
    });
  }

  async createQuickReply(payload: { title: string; content_text: string; category?: string }) {
    return this.request<any>('/quick-replies', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateQuickReply(id: string, payload: Partial<QuickReplyItem>) {
    return this.request<any>(`/quick-replies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async deleteQuickReply(id: string) {
    return this.request<any>(`/quick-replies/${id}`, { method: 'DELETE' });
  }

  async getAIDraft(conversationId: string) {
    return this.request<{ draft: string }>('/ai/draft', {
      method: 'POST',
      body: JSON.stringify({ conversation_id: conversationId }),
    });
  }

  async setAIAutoReply(conversationId: string, paused: boolean, assignToMe = false) {
    return this.request<{ success: boolean }>(`/ai/autoreply/${conversationId}`, {
      method: 'POST',
      body: JSON.stringify({ paused, assign_to_me: assignToMe }),
    });
  }

  async addContactTag(contactId: string, tagId: string) {
    return this.request<{ success: boolean }>(`/contacts/${contactId}/tags`, {
      method: 'POST',
      body: JSON.stringify({ tag_id: tagId }),
    });
  }

  async removeContactTag(contactId: string, tagId: string) {
    return this.request<{ success: boolean }>(`/contacts/${contactId}/tags`, {
      method: 'DELETE',
      body: JSON.stringify({ tag_id: tagId }),
    });
  }

  // =============================================================
  // WHATSAPP CONFIG & TEMPLATES
  // =============================================================
  async getWhatsAppConfig() {
    return this.request<any>('/whatsapp/config', { method: 'GET' });
  }

  async saveWhatsAppConfig(payload: {
    phone_number_id: string;
    waba_id: string;
    access_token?: string;
    verify_token?: string;
    app_secret?: string;
    pin?: string;
  }) {
    return this.request<any>('/whatsapp/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteWhatsAppConfig() {
    return this.request<any>('/whatsapp/config', { method: 'DELETE' });
  }

  async verifyWhatsAppRegistration() {
    return this.request<any>('/whatsapp/config/verify-registration', { method: 'GET' });
  }

  async syncTemplates() {
    return this.request<any>('/whatsapp/templates/sync', { method: 'POST' });
  }

  async submitTemplate(payload: Record<string, any>) {
    return this.request<any>('/whatsapp/templates/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteTemplate(id: string) {
    return this.request<any>(`/whatsapp/templates/${id}`, { method: 'DELETE' });
  }

  // =============================================================
  // BROADCASTS
  // =============================================================
  async createBroadcast(data: {
    name: string;
    template_name: string;
    template_language?: string;
    recipients: Array<{ to: string; params?: string[] }>;
  }) {
    return this.request<{ success: boolean; broadcast_id: string }>('/v1/broadcasts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async sendBroadcast(broadcastId: string) {
    return this.request<any>('/whatsapp/broadcast', {
      method: 'POST',
      body: JSON.stringify({ broadcast_id: broadcastId }),
    });
  }

  async getBroadcastStatus(broadcastId: string) {
    return this.request<any>(`/v1/broadcasts/${broadcastId}`, { method: 'GET' });
  }

  async updateBroadcastStatus(broadcastId: string, status: string) {
    return this.request<any>(`/whatsapp/broadcast/${broadcastId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
  }

  async resumeBroadcast(broadcastId: string, scope: 'failed' | 'pending' | 'all' = 'failed') {
    return this.request<any>(`/whatsapp/broadcast/${broadcastId}/resume`, {
      method: 'POST',
      body: JSON.stringify({ scope }),
    });
  }

  // =============================================================
  // AUTOMATIONS & VISUAL FLOWS
  // =============================================================
  async getAutomations() {
    return this.request<any>('/automations', { method: 'GET' });
  }

  async createAutomation(payload: Record<string, any>) {
    return this.request<any>('/automations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async updateAutomation(id: string, payload: Record<string, any>) {
    return this.request<any>(`/automations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async deleteAutomation(id: string) {
    return this.request<any>(`/automations/${id}`, { method: 'DELETE' });
  }

  async duplicateAutomation(id: string) {
    return this.request<any>(`/automations/${id}/duplicate`, { method: 'POST' });
  }

  async getFlows() {
    return this.request<any>('/flows', { method: 'GET' });
  }

  async getFlowTemplates() {
    return this.request<any>('/flows/templates', { method: 'GET' });
  }

  async createFlow(payload: Record<string, any>) {
    return this.request<any>('/flows', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getFlow(id: string) {
    return this.request<any>(`/flows/${id}`, { method: 'GET' });
  }

  async updateFlow(id: string, payload: Record<string, any>) {
    return this.request<any>(`/flows/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  async deleteFlow(id: string) {
    return this.request<any>(`/flows/${id}`, { method: 'DELETE' });
  }

  async activateFlow(id: string, isActive: boolean) {
    return this.request<any>(`/flows/${id}/activate`, {
      method: 'POST',
      body: JSON.stringify({ is_active: isActive }),
    });
  }

  async getFlowRuns(flowId: string, runId?: string) {
    const q = runId ? `?runId=${encodeURIComponent(runId)}` : '';
    return this.request<any>(`/flows/${flowId}/runs${q}`, { method: 'GET' });
  }

  async updateFlowRun(flowId: string, payload: Record<string, any>) {
    return this.request<any>(`/flows/${flowId}/runs`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  // =============================================================
  // AI AGENTS, KNOWLEDGE BASE & USAGE
  // =============================================================
  async getAIConfig() {
    return this.request<any>('/ai/config', { method: 'GET' });
  }

  async saveAIConfig(payload: Record<string, any>) {
    return this.request<any>('/ai/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteAIConfig() {
    return this.request<any>('/ai/config', { method: 'DELETE' });
  }

  async testAIConfig(payload?: Record<string, any>) {
    return this.request<any>('/ai/test', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  }

  async testAIPlayground(messages: Array<{ role: 'user' | 'assistant'; content: string }> | string) {
    const body =
      typeof messages === 'string'
        ? { messages: [{ role: 'user', content: messages }] }
        : { messages };
    return this.request<{ reply: string }>('/ai/playground', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async getAIUsage(days = 30) {
    return this.request<any>(`/ai/usage?days=${days}`, { method: 'GET' });
  }

  async getAIKnowledge() {
    return this.request<any>('/ai/knowledge', { method: 'GET' });
  }

  async addAIKnowledge(payload: { title: string; content: string }) {
    return this.request<any>('/ai/knowledge', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteAIKnowledge(id: string) {
    return this.request<any>(`/ai/knowledge/${id}`, { method: 'DELETE' });
  }

  async reindexAIKnowledge() {
    return this.request<any>('/ai/knowledge/reindex', { method: 'POST' });
  }

  // =============================================================
  // WHATSAPP COMMERCE & META CATALOG
  // =============================================================
  async getWhatsAppCommerceConfig() {
    return this.request<any>('/whatsapp/commerce/config', { method: 'GET' });
  }

  async saveWhatsAppCommerceConfig(payload: Record<string, any>) {
    return this.request<any>('/whatsapp/commerce/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getCatalogProducts(limit = 50, search = '') {
    const q = search ? `&q=${encodeURIComponent(search)}` : '';
    return this.request<{ products: CatalogProduct[]; count: number }>(
      `/whatsapp/catalog/products?limit=${limit}${q}`,
      { method: 'GET' }
    );
  }

  async sendCatalogProduct(payload: {
    conversation_id: string;
    catalog_kind: 'product' | 'product_list' | 'catalog_message';
    product_retailer_id?: string;
    product_name?: string;
    product_price?: number;
    product_currency?: string;
    body_text?: string;
    footer_text?: string;
    sections?: any[];
  }) {
    return this.request<{ success: boolean }>('/whatsapp/catalog/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async syncMetaCatalog() {
    return this.request<{ success: boolean; synced: number; message: string }>(
      '/whatsapp/catalog/sync',
      { method: 'POST' }
    );
  }

  async getCommerceOrders(status = 'all') {
    return this.request<{
      orders: CommerceOrder[];
      metrics: {
        totalRevenue: number;
        pendingCount: number;
        paidCount: number;
        totalOrders: number;
      };
    }>(`/whatsapp/commerce/orders?status=${status}`, { method: 'GET' });
  }

  async sendPaymentLink(orderId: string) {
    return this.request<{
      success: boolean;
      payment_url: string;
      provider: string;
      sent_to_whatsapp: boolean;
    }>(`/whatsapp/commerce/orders/${orderId}/pay-link`, { method: 'POST' });
  }

  async updateOrderStatus(orderId: string, status: string) {
    return this.request<{ success: boolean }>(
      `/whatsapp/commerce/orders/${orderId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }
    );
  }

  // =============================================================
  // STOREFRONT & E-COMMERCE SUITE (/api/commerce/*)
  // =============================================================
  async getStore() {
    return this.request<{ store: StorefrontConfig | null }>('/commerce/store', {
      method: 'GET',
    });
  }

  async saveStore(payload: StorefrontConfig, isUpdate = false) {
    return this.request<any>('/commerce/store', {
      method: isUpdate ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getStoreTemplates() {
    return this.request<any>('/commerce/templates', { method: 'GET' });
  }

  async getStoreOrders(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<{ orders: StorefrontOrder[]; total?: number }>(
      `/commerce/orders${query}`,
      { method: 'GET' }
    );
  }

  async updateStoreOrderStatus(id: string, order_status: string, note?: string) {
    return this.request<any>('/commerce/orders', {
      method: 'PUT',
      body: JSON.stringify({ id, order_status, note }),
    });
  }

  async getStoreProducts(params?: {
    page?: number;
    limit?: number;
    search?: string;
    product_type?: string;
  }) {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.search) qs.set('search', params.search);
    if (params?.product_type) qs.set('product_type', params.product_type);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<{ products: StoreProduct[]; total?: number }>(
      `/commerce/products${query}`,
      { method: 'GET' }
    );
  }

  async saveStoreProduct(payload: Partial<StoreProduct>, isUpdate = false) {
    return this.request<any>('/commerce/products', {
      method: isUpdate ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteStoreProduct(id: string) {
    return this.request<any>(`/commerce/products?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async getStoreCategories(page = 1, limit = 50, search = '') {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) qs.set('search', search);
    return this.request<any>(`/commerce/categories?${qs.toString()}`, { method: 'GET' });
  }

  async createStoreCategory(name: string, description?: string) {
    return this.request<any>('/commerce/categories', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  }

  async deleteStoreCategory(id: string) {
    return this.request<any>(`/commerce/categories?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async getStoreProductTypes(page = 1, limit = 50, search = '') {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) qs.set('search', search);
    return this.request<any>(`/commerce/product-types?${qs.toString()}`, { method: 'GET' });
  }

  async saveStoreProductType(
    payload: { id?: string; name: string; description?: string },
    isUpdate = false
  ) {
    return this.request<any>('/commerce/product-types', {
      method: isUpdate ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteStoreProductType(id: string) {
    return this.request<any>(`/commerce/product-types?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async getStoreVariants(page = 1, limit = 50, search = '') {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) qs.set('search', search);
    return this.request<any>(`/commerce/variants?${qs.toString()}`, { method: 'GET' });
  }

  async createStoreVariant(label: string, options: string[], description?: string) {
    return this.request<any>('/commerce/variants', {
      method: 'POST',
      body: JSON.stringify({ label, options, description }),
    });
  }

  async deleteStoreVariant(id: string) {
    return this.request<any>(`/commerce/variants?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  async getStoreCoupons(type = '', search = '') {
    const qs = new URLSearchParams();
    if (type) qs.set('type', type);
    if (search) qs.set('search', search);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<{ coupons: StoreCoupon[] }>(`/commerce/coupons${query}`, {
      method: 'GET',
    });
  }

  async saveStoreCoupon(payload: Partial<StoreCoupon>, isUpdate = false) {
    return this.request<any>('/commerce/coupons', {
      method: isUpdate ? 'PUT' : 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteStoreCoupon(id: string) {
    return this.request<any>(`/commerce/coupons?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // =============================================================
  // CLOUD STORAGE INTEGRATIONS (ImageKit / Cloudinary / Firebase)
  // =============================================================
  async getStorageIntegrations() {
    return this.request<any>('/integrations/storage', { method: 'GET' });
  }

  async saveStorageIntegrations(payload: {
    imagekit_config?: Record<string, any>;
    cloudinary_config?: Record<string, any>;
    media_preferences?: Record<string, string>;
  }) {
    return this.request<any>('/integrations/storage', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
}

export const backendApi = new BackendApiService();

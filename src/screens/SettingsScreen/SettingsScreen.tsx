import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { backendApi } from '../../services/api';
import { authService } from '../../services/firebase';
import { Colors } from '../../theme/colors';

export type SettingsTab =
  | 'whatsapp'
  | 'templates'
  | 'quick-replies'
  | 'members'
  | 'api-keys'
  | 'security'
  | 'deals';

interface SettingsScreenProps {
  initialTab?: SettingsTab;
  onBack: () => void;
  onSignedOut?: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  initialTab = 'whatsapp',
  onBack,
  onSignedOut,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [loading, setLoading] = useState(false);

  // WhatsApp Config (including per-tenant app_secret)
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [appSecret, setAppSecret] = useState('');

  // Templates
  const [templates, setTemplates] = useState<any[]>([]);

  // Quick Replies
  const [quickReplies, setQuickReplies] = useState<any[]>([]);
  const [qrTitle, setQrTitle] = useState('');
  const [qrBody, setQrBody] = useState('');

  // Members & Invites
  const [members, setMembers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);

  // API Keys
  const [apiKeys, setApiKeys] = useState<any[]>([]);
  const [keyName, setKeyName] = useState('');

  // Security
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [deleteCode, setDeleteCode] = useState('');
  const [deleteCodeSent, setDeleteCodeSent] = useState(false);

  // Deals / Currency
  const [currency, setCurrency] = useState('INR');

  const loadTab = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'whatsapp') {
        const res = await backendApi.getWhatsAppConfig();
        const cfg = res.data?.config || res.data;
        if (cfg) {
          setPhoneNumberId(cfg.phone_number_id || '');
          setWabaId(cfg.waba_id || '');
          setVerifyToken(cfg.verify_token || '');
        }
      } else if (tab === 'templates') {
        const res = await authService.dbQuery<any[]>({
          kind: 'query',
          table: 'message_templates',
          action: 'select',
          select: '*',
        });
        setTemplates(Array.isArray(res.data) ? res.data : []);
      } else if (tab === 'quick-replies') {
        const res = await backendApi.getQuickReplies();
        setQuickReplies(res.data?.quick_replies || []);
      } else if (tab === 'members') {
        const [mRes, iRes] = await Promise.all([
          backendApi.getTeamMembers(),
          backendApi.getTeamInvitations(),
        ]);
        setMembers(Array.isArray(mRes.data) ? mRes.data : []);
        setInvitations(Array.isArray(iRes.data) ? iRes.data : []);
      } else if (tab === 'api-keys') {
        const res = await backendApi.getApiKeys();
        const list = res.data?.keys || res.data || [];
        setApiKeys(Array.isArray(list) ? list : []);
      } else if (tab === 'deals') {
        const res = await backendApi.getAccount();
        const acc = res.data?.account || res.data;
        if (acc?.default_currency) setCurrency(acc.default_currency);
      }
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const tabs: Array<{ key: SettingsTab; label: string }> = [
    { key: 'whatsapp', label: 'WhatsApp' },
    { key: 'templates', label: 'Templates' },
    { key: 'quick-replies', label: 'Quick Replies' },
    { key: 'members', label: 'Members' },
    { key: 'api-keys', label: 'API Keys' },
    { key: 'deals', label: 'Currency' },
    { key: 'security', label: 'Security' },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Workspace Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsBar}>
        {tabs.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabPill, tab === t.key && styles.tabPillActive]}
            onPress={() => setTab(t.key)}>
            <Text style={[styles.tabPillText, tab === t.key && styles.tabPillTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.pad16}>
        {loading && <ActivityIndicator color={Colors.primaryGreen} style={styles.loader} />}

        {tab === 'whatsapp' && (
          <View style={styles.card}>
            <Text style={styles.title}>WhatsApp Cloud API & Per-Tenant Secret</Text>
            <TextInput
              style={styles.input}
              value={phoneNumberId}
              onChangeText={setPhoneNumberId}
              placeholder="Phone Number ID"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={wabaId}
              onChangeText={setWabaId}
              placeholder="WABA ID"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={accessToken}
              onChangeText={setAccessToken}
              placeholder="Access Token (leave blank to keep)"
              placeholderTextColor="#94A3B8"
              secureTextEntry
            />
            <TextInput
              style={styles.input}
              value={verifyToken}
              onChangeText={setVerifyToken}
              placeholder="Webhook Verify Token"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={appSecret}
              onChangeText={setAppSecret}
              placeholder="Meta App Secret (per-tenant)"
              placeholderTextColor="#94A3B8"
              secureTextEntry
            />
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.primaryBtn, styles.flex1]}
                onPress={async () => {
                  const payload: any = {
                    phone_number_id: phoneNumberId.trim(),
                    waba_id: wabaId.trim(),
                    verify_token: verifyToken.trim(),
                  };
                  if (accessToken.trim()) payload.access_token = accessToken.trim();
                  if (appSecret.trim()) payload.app_secret = appSecret.trim();
                  const { error } = await backendApi.saveWhatsAppConfig(payload);
                  Alert.alert(error ? 'Error' : 'Saved', error ? error.message : 'WhatsApp config saved.');
                }}>
                <Text style={styles.primaryBtnText}>Save Config</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={async () => {
                  const { data, error } = await backendApi.verifyWhatsAppRegistration();
                  Alert.alert(
                    error ? 'Verification Failed' : 'Verified',
                    error ? error.message : JSON.stringify(data)
                  );
                }}>
                <Text style={styles.outlineBtnText}>Verify</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === 'templates' && (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>Meta Templates ({templates.length})</Text>
              <TouchableOpacity
                onPress={async () => {
                  const { error } = await backendApi.syncTemplates();
                  Alert.alert(error ? 'Error' : 'Synced', error ? error.message : 'Templates synced.');
                  loadTab();
                }}>
                <Text style={styles.linkText}>Sync Meta</Text>
              </TouchableOpacity>
            </View>
            {templates.map((t: any) => (
              <View key={t.id} style={styles.listItem}>
                <View style={styles.flex1}>
                  <Text style={styles.listLabel}>{t.name}</Text>
                  <Text style={styles.sub}>
                    {t.language} • {t.status}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {tab === 'quick-replies' && (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Add Quick Reply</Text>
              <TextInput
                style={styles.input}
                value={qrTitle}
                onChangeText={setQrTitle}
                placeholder="Shortcut title"
                placeholderTextColor="#94A3B8"
              />
              <TextInput
                style={styles.input}
                value={qrBody}
                onChangeText={setQrBody}
                placeholder="Message text"
                placeholderTextColor="#94A3B8"
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  if (!qrTitle.trim() || !qrBody.trim()) return;
                  await backendApi.createQuickReply({
                    title: qrTitle.trim(),
                    content_text: qrBody.trim(),
                  });
                  setQrTitle('');
                  setQrBody('');
                  loadTab();
                }}>
                <Text style={styles.primaryBtnText}>Create Quick Reply</Text>
              </TouchableOpacity>
            </View>
            {quickReplies.map((q) => (
              <View key={q.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.flex1}>
                    <Text style={styles.listLabel}>{q.title}</Text>
                    <Text style={styles.sub}>{q.content_text}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.deleteQuickReply(q.id);
                      loadTab();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}

        {tab === 'members' && (
          <>
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>Team Members ({members.length})</Text>
                <TouchableOpacity
                  onPress={async () => {
                    const { data, error } = await backendApi.createTeamInvitation('agent');
                    Alert.alert(
                      error ? 'Error' : 'Invite Created',
                      error ? error.message : data?.url || 'Invitation generated'
                    );
                    loadTab();
                  }}>
                  <Text style={styles.linkText}>+ Invite Agent</Text>
                </TouchableOpacity>
              </View>
              {members.map((m) => (
                <View key={m.user_id} style={styles.listItem}>
                  <View style={styles.flex1}>
                    <Text style={styles.listLabel}>{m.full_name || m.email}</Text>
                    <Text style={styles.sub}>
                      {m.email} • {m.role}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            {invitations.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.title}>Pending Invitations ({invitations.length})</Text>
                {invitations.map((inv: any) => (
                  <View key={inv.id} style={styles.listItem}>
                    <Text style={styles.sub}>
                      Role: {inv.role} • Token: {inv.token?.slice(0, 8)}...
                    </Text>
                    <TouchableOpacity
                      onPress={async () => {
                        await backendApi.revokeInvitation(inv.id);
                        loadTab();
                      }}>
                      <Text style={styles.deleteText}>Revoke</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {tab === 'api-keys' && (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Create REST API Key (/api/v1/*)</Text>
              <TextInput
                style={styles.input}
                value={keyName}
                onChangeText={setKeyName}
                placeholder="Key label (e.g. Mobile Sync)"
                placeholderTextColor="#94A3B8"
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  if (!keyName.trim()) return;
                  const { data, error } = await backendApi.createApiKey(keyName.trim(), [
                    'contacts:read',
                    'contacts:write',
                    'messages:send',
                  ]);
                  if (error) Alert.alert('Error', error.message);
                  else {
                    Alert.alert('API Key Created', data?.key || 'Created successfully');
                    setKeyName('');
                    loadTab();
                  }
                }}>
                <Text style={styles.primaryBtnText}>Generate Key</Text>
              </TouchableOpacity>
            </View>
            {apiKeys.map((k: any) => (
              <View key={k.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.listLabel}>{k.name}</Text>
                  <TouchableOpacity
                    onPress={async () => {
                      await backendApi.revokeApiKey(k.id);
                      loadTab();
                    }}>
                    <Text style={styles.deleteText}>Revoke</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        )}

        {tab === 'deals' && (
          <View style={styles.card}>
            <Text style={styles.title}>Workspace Default Currency</Text>
            <TextInput
              style={styles.input}
              value={currency}
              onChangeText={setCurrency}
              placeholder="INR / USD / EUR"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                const { error } = await backendApi.updateAccount({
                  default_currency: currency.trim().toUpperCase(),
                });
                Alert.alert(error ? 'Error' : 'Saved', error ? error.message : 'Currency updated.');
              }}>
              <Text style={styles.primaryBtnText}>Save Currency</Text>
            </TouchableOpacity>
          </View>
        )}

        {tab === 'security' && (
          <>
            <View style={styles.card}>
              <Text style={styles.title}>Change Password</Text>
              <TextInput
                style={styles.input}
                value={currPass}
                onChangeText={setCurrPass}
                placeholder="Current password"
                placeholderTextColor="#94A3B8"
                secureTextEntry
              />
              <TextInput
                style={styles.input}
                value={newPass}
                onChangeText={setNewPass}
                placeholder="New password (min 6 chars)"
                placeholderTextColor="#94A3B8"
                secureTextEntry
              />
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={async () => {
                  try {
                    await authService.changePassword(currPass, newPass);
                    setCurrPass('');
                    setNewPass('');
                    Alert.alert('Success', 'Password updated.');
                  } catch (err: any) {
                    Alert.alert('Error', err?.message || 'Password update failed.');
                  }
                }}>
                <Text style={styles.primaryBtnText}>Update Password</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.title}>Session & Account Deletion</Text>
              <TouchableOpacity
                style={styles.outlineBtnFull}
                onPress={async () => {
                  await authService.revokeAllSessions();
                  if (onSignedOut) onSignedOut();
                }}>
                <Text style={styles.outlineBtnText}>Sign Out Everywhere</Text>
              </TouchableOpacity>

              {!deleteCodeSent ? (
                <TouchableOpacity
                  style={styles.dangerBtn}
                  onPress={async () => {
                    const { error } = await backendApi.sendDeleteAccountCode();
                    if (error) Alert.alert('Error', error.message);
                    else {
                      setDeleteCodeSent(true);
                      Alert.alert('Code Sent', 'Check your email for the deletion OTP.');
                    }
                  }}>
                  <Text style={styles.dangerText}>Send Account Deletion OTP</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TextInput
                    style={[styles.input, styles.top12]}
                    value={deleteCode}
                    onChangeText={setDeleteCode}
                    placeholder="Enter deletion OTP code"
                    placeholderTextColor="#94A3B8"
                  />
                  <TouchableOpacity
                    style={styles.dangerBtn}
                    onPress={async () => {
                      const { error } = await backendApi.confirmDeleteAccount(deleteCode);
                      if (error) Alert.alert('Error', error.message);
                      else {
                        await authService.signOut();
                        if (onSignedOut) onSignedOut();
                      }
                    }}>
                    <Text style={styles.dangerText}>Confirm Permanent Deletion</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  flex1: { flex: 1 },
  pad16: { padding: 16 },
  loader: { marginBottom: 12 },
  top12: { marginTop: 12 },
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
  headerSpacer: { width: 50 },
  tabsBar: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10, maxHeight: 56 },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  tabPillActive: { backgroundColor: Colors.primaryGreen },
  tabPillText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  tabPillTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  title: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 10 },
  sub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  input: {
    height: 42,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 10,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  rowGap: { flexDirection: 'row', gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700' },
  outlineBtn: {
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnFull: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  outlineBtnText: { color: '#334155', fontWeight: '600' },
  dangerBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerText: { color: '#DC2626', fontWeight: '700' },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 6,
  },
  listLabel: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  linkText: { color: Colors.primaryGreen, fontWeight: '700', fontSize: 13 },
  deleteText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
});

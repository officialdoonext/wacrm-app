import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Switch,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { backendApi } from '../../services/api';
import { Colors } from '../../theme/colors';

interface AgentsScreenProps {
  onBack: () => void;
}

export const AgentsScreen: React.FC<AgentsScreenProps> = ({ onBack }) => {
  const [tab, setTab] = useState<'playground' | 'setup' | 'usage'>('playground');
  const [loading, setLoading] = useState(false);

  // Playground
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [sendingPlayground, setSendingPlayground] = useState(false);

  // Setup & Knowledge
  const [provider, setProvider] = useState('openai');
  const [model, setModel] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(false);
  const [knowledgeDocs, setKnowledgeDocs] = useState<any[]>([]);
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');

  // Usage
  const [usageData, setUsageData] = useState<any>(null);

  const loadSetup = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, knowRes] = await Promise.all([
        backendApi.getAIConfig(),
        backendApi.getAIKnowledge(),
      ]);
      if (cfgRes.data) {
        setProvider(cfgRes.data.provider || 'openai');
        setModel(cfgRes.data.model || 'gpt-4o-mini');
        setSystemPrompt(cfgRes.data.system_prompt || '');
        setIsActive(Boolean(cfgRes.data.is_active));
        setAutoReplyEnabled(Boolean(cfgRes.data.auto_reply_enabled));
      }
      const docs = knowRes.data?.documents || knowRes.data || [];
      if (Array.isArray(docs)) setKnowledgeDocs(docs);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadUsage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await backendApi.getAIUsage(30);
      if (res.data) setUsageData(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'setup') loadSetup();
    if (tab === 'usage') loadUsage();
  }, [tab, loadSetup, loadUsage]);

  const handleSendPlayground = async () => {
    const text = chatInput.trim();
    if (!text) return;
    const nextMessages = [...messages, { role: 'user' as const, content: text }];
    setMessages(nextMessages);
    setChatInput('');
    setSendingPlayground(true);
    try {
      const { data, error } = await backendApi.testAIPlayground(nextMessages);
      if (error) {
        Alert.alert('AI Error', error.message);
      } else if (data?.reply) {
        setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
      }
    } finally {
      setSendingPlayground(false);
    }
  };

  const handleSaveConfig = async () => {
    setLoading(true);
    try {
      const payload: Record<string, any> = {
        provider,
        model,
        system_prompt: systemPrompt,
        is_active: isActive,
        auto_reply_enabled: autoReplyEnabled,
      };
      if (apiKey.trim()) payload.api_key = apiKey.trim();
      const { error } = await backendApi.saveAIConfig(payload);
      if (error) Alert.alert('Error', error.message);
      else Alert.alert('Saved', 'AI Agent configuration updated.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddKnowledge = async () => {
    if (!docTitle.trim() || !docContent.trim()) {
      Alert.alert('Required', 'Enter both title and content.');
      return;
    }
    const { error } = await backendApi.addAIKnowledge({
      title: docTitle.trim(),
      content: docContent.trim(),
    });
    if (error) Alert.alert('Error', error.message);
    else {
      setDocTitle('');
      setDocContent('');
      loadSetup();
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>AI Agents</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.tabRow}>
        {(['playground', 'setup', 'usage'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
            onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'playground' ? 'Playground' : t === 'setup' ? 'Setup & RAG' : 'Usage'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'playground' && (
        <View style={styles.flex1}>
          <ScrollView style={styles.flex1} contentContainerStyle={styles.pad16}>
            {messages.length === 0 ? (
              <Text style={styles.emptyText}>
                Test your AI Agent system prompt & RAG knowledge base before enabling auto-reply.
              </Text>
            ) : (
              messages.map((m, idx) => (
                <View
                  key={idx}
                  style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.aiBubble]}>
                  <Text style={m.role === 'user' ? styles.userText : styles.aiText}>{m.content}</Text>
                </View>
              ))
            )}
          </ScrollView>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.chatInput}
              value={chatInput}
              onChangeText={setChatInput}
              placeholder="Ask your AI agent..."
              placeholderTextColor="#94A3B8"
            />
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={handleSendPlayground}
              disabled={sendingPlayground}>
              {sendingPlayground ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.sendText}>Send</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {tab === 'setup' && (
        <ScrollView style={styles.flex1} contentContainerStyle={styles.pad16}>
          {loading && <ActivityIndicator color={Colors.primaryGreen} style={styles.loader} />}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Model & Auto-Reply</Text>
            <Text style={styles.label}>Provider (openai / gemini / anthropic)</Text>
            <TextInput style={styles.input} value={provider} onChangeText={setProvider} />
            <Text style={styles.label}>Model</Text>
            <TextInput style={styles.input} value={model} onChangeText={setModel} />
            <Text style={styles.label}>API Key (leave blank to keep existing)</Text>
            <TextInput
              style={styles.input}
              value={apiKey}
              onChangeText={setApiKey}
              secureTextEntry
              placeholder="sk-..."
              placeholderTextColor="#94A3B8"
            />
            <Text style={styles.label}>System Prompt</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={systemPrompt}
              onChangeText={setSystemPrompt}
              multiline
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>AI Agent Active</Text>
              <Switch value={isActive} onValueChange={setIsActive} />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Auto-Reply Enabled</Text>
              <Switch value={autoReplyEnabled} onValueChange={setAutoReplyEnabled} />
            </View>
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveConfig}>
                <Text style={styles.primaryBtnText}>Save Config</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={async () => {
                  const { error } = await backendApi.testAIConfig();
                  Alert.alert(error ? 'Test Failed' : 'Success', error ? error.message : 'Credentials verified!');
                }}>
                <Text style={styles.outlineBtnText}>Test</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Knowledge Base ({knowledgeDocs.length})</Text>
              <TouchableOpacity
                onPress={async () => {
                  const { error } = await backendApi.reindexAIKnowledge();
                  Alert.alert(error ? 'Error' : 'Reindexed', error ? error.message : 'Knowledge reindexed.');
                }}>
                <Text style={styles.linkText}>Reindex</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={docTitle}
              onChangeText={setDocTitle}
              placeholder="Document title"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={[styles.input, styles.textArea]}
              value={docContent}
              onChangeText={setDocContent}
              placeholder="Paste FAQ / product info..."
              placeholderTextColor="#94A3B8"
              multiline
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleAddKnowledge}>
              <Text style={styles.primaryBtnText}>Add Knowledge Document</Text>
            </TouchableOpacity>
            {knowledgeDocs.map((d) => (
              <View key={d.id} style={styles.docRow}>
                <Text style={styles.docTitle}>{d.title}</Text>
                <TouchableOpacity
                  onPress={async () => {
                    await backendApi.deleteAIKnowledge(d.id);
                    loadSetup();
                  }}>
                  <Text style={styles.deleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      {tab === 'usage' && (
        <ScrollView style={styles.flex1} contentContainerStyle={styles.pad16}>
          {loading ? (
            <ActivityIndicator color={Colors.primaryGreen} />
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>30-Day AI Usage</Text>
              <Text style={styles.usageText}>
                {usageData ? JSON.stringify(usageData, null, 2) : 'No usage data available yet.'}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  flex1: { flex: 1 },
  pad16: { padding: 16 },
  loader: { marginBottom: 12 },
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
  tabRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', padding: 8, gap: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  tabBtnActive: { backgroundColor: Colors.primaryGreen },
  tabText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  tabTextActive: { color: '#FFFFFF' },
  emptyText: { color: '#64748B', textAlign: 'center', marginTop: 40, fontSize: 14 },
  bubble: { padding: 12, borderRadius: 12, marginBottom: 10, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: Colors.primaryGreen },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  userText: { color: '#FFFFFF', fontSize: 14 },
  aiText: { color: '#0F172A', fontSize: 14 },
  inputRow: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: '#0F172A',
  },
  sendBtn: {
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendText: { color: '#FFFFFF', fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: {
    height: 42,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    color: '#0F172A',
  },
  textArea: { height: 84, textAlignVertical: 'top', paddingTop: 10 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  switchLabel: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  rowGap: { flexDirection: 'row', gap: 10, marginTop: 4 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  primaryBtn: {
    flex: 1,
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
  outlineBtnText: { color: '#334155', fontWeight: '600' },
  linkText: { color: Colors.primaryGreen, fontWeight: '700', fontSize: 13 },
  docRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 8,
  },
  docTitle: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  deleteText: { color: '#EF4444', fontWeight: '600', fontSize: 13 },
  usageText: { fontSize: 12, color: '#334155', fontFamily: 'monospace' },
});

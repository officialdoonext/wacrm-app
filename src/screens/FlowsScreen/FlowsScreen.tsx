import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Switch,
  Modal,
  TextInput,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { backendApi } from '../../services/api';
import { Colors } from '../../theme/colors';

interface FlowsScreenProps {
  onBack: () => void;
}

export const FlowsScreen: React.FC<FlowsScreenProps> = ({ onBack }) => {
  const [flows, setFlows] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [createVisible, setCreateVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [selectedSlug, setSelectedSlug] = useState('');
  const [runsModalFlow, setRunsModalFlow] = useState<any | null>(null);
  const [runs, setRuns] = useState<any[]>([]);
  const [runsLoading, setRunsLoading] = useState(false);

  const loadFlows = useCallback(async () => {
    setLoading(true);
    try {
      const [flowsRes, tplRes] = await Promise.all([
        backendApi.getFlows(),
        backendApi.getFlowTemplates(),
      ]);
      const list = flowsRes.data?.flows || flowsRes.data || [];
      if (Array.isArray(list)) setFlows(list);
      const tpls = tplRes.data?.templates || tplRes.data || [];
      if (Array.isArray(tpls)) setTemplates(tpls);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlows();
  }, [loadFlows]);

  const handleToggleFlow = async (flow: any) => {
    const next = !flow.is_active;
    setFlows((prev) => prev.map((f) => (f.id === flow.id ? { ...f, is_active: next } : f)));
    const { error } = await backendApi.activateFlow(flow.id, next);
    if (error) {
      Alert.alert('Error', error.message);
      loadFlows();
    }
  };

  const handleCreateFlow = async () => {
    if (!newName.trim()) {
      Alert.alert('Required', 'Please enter a flow name.');
      return;
    }
    const { error } = await backendApi.createFlow({
      name: newName.trim(),
      template_slug: selectedSlug || undefined,
      trigger_type: 'keyword_match',
    });
    if (error) Alert.alert('Error', error.message);
    else {
      setCreateVisible(false);
      setNewName('');
      setSelectedSlug('');
      loadFlows();
    }
  };

  const openRuns = async (flow: any) => {
    setRunsModalFlow(flow);
    setRunsLoading(true);
    try {
      const { data } = await backendApi.getFlowRuns(flow.id);
      const list = data?.runs || data || [];
      setRuns(Array.isArray(list) ? list : []);
    } finally {
      setRunsLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Visual Flows</Text>
        <TouchableOpacity onPress={() => setCreateVisible(true)}>
          <Text style={styles.addText}>+ New</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primaryGreen} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.pad16}>
          {flows.length === 0 ? (
            <Text style={styles.emptyText}>No flows yet. Tap + New to create from a template.</Text>
          ) : (
            flows.map((flow) => (
              <View key={flow.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.flex1}>
                    <Text style={styles.title}>{flow.name || 'Untitled Flow'}</Text>
                    <Text style={styles.sub}>
                      Trigger: {flow.trigger_type || 'manual'} • Runs: {flow.run_count || 0}
                    </Text>
                  </View>
                  <Switch value={Boolean(flow.is_active)} onValueChange={() => handleToggleFlow(flow)} />
                </View>
                <View style={styles.actionsRow}>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => openRuns(flow)}>
                    <Text style={styles.actionText}>Runs & Analytics</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.deleteBtn]}
                    onPress={async () => {
                      await backendApi.deleteFlow(flow.id);
                      loadFlows();
                    }}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal visible={createVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Flow</Text>
            <TextInput
              style={styles.input}
              value={newName}
              onChangeText={setNewName}
              placeholder="Flow name"
              placeholderTextColor="#94A3B8"
            />
            {templates.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tplScroll}>
                {templates.map((t: any) => (
                  <TouchableOpacity
                    key={t.slug}
                    style={[styles.tplChip, selectedSlug === t.slug && styles.tplChipActive]}
                    onPress={() => setSelectedSlug(t.slug === selectedSlug ? '' : t.slug)}>
                    <Text style={[styles.tplText, selectedSlug === t.slug && styles.tplTextActive]}>
                      {t.name || t.slug}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCreateVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreateFlow}>
                <Text style={styles.saveText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(runsModalFlow)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.runsModal]}>
            <Text style={styles.modalTitle}>{runsModalFlow?.name} — Runs</Text>
            {runsLoading ? (
              <ActivityIndicator color={Colors.primaryGreen} />
            ) : (
              <ScrollView>
                {runs.length === 0 ? (
                  <Text style={styles.emptyText}>No runs recorded yet.</Text>
                ) : (
                  runs.map((r: any) => (
                    <View key={r.id} style={styles.runRow}>
                      <Text style={styles.runTitle}>Status: {r.status}</Text>
                      <Text style={styles.sub}>{r.created_at}</Text>
                    </View>
                  ))
                )}
              </ScrollView>
            )}
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setRunsModalFlow(null)}>
              <Text style={styles.cancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  flex1: { flex: 1 },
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
  addText: { color: Colors.primaryGreen, fontSize: 15, fontWeight: '700' },
  emptyText: { color: '#64748B', textAlign: 'center', marginTop: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  sub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  actionText: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  deleteBtn: { backgroundColor: '#FEF2F2' },
  deleteText: { fontSize: 13, fontWeight: '600', color: '#DC2626' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
  runsModal: { maxHeight: '75%' },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    color: '#0F172A',
  },
  tplScroll: { marginBottom: 14 },
  tplChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  tplChipActive: { backgroundColor: Colors.primaryGreen },
  tplText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  tplTextActive: { color: '#FFFFFF' },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  cancelText: { color: '#475569', fontWeight: '600' },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  saveText: { color: '#FFFFFF', fontWeight: '700' },
  runRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  runTitle: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
});

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Alert,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { crmService } from '../../services/crmService';
import { Colors } from '../../theme/colors';

interface PipelinesScreenProps {
  onBack: () => void;
}

export const PipelinesScreen: React.FC<PipelinesScreenProps> = ({ onBack }) => {
  const [pipelines, setPipelines] = useState<any[]>([]);
  const [stages, setStages] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [createVisible, setCreateVisible] = useState(false);
  const [dealTitle, setDealTitle] = useState('');
  const [dealValue, setDealValue] = useState('');
  const [dealStageId, setDealStageId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await crmService.fetchPipelinesAndDeals();
      setPipelines(res.pipelines);
      setStages(res.stages);
      setDeals(res.deals);
      if (res.pipelines.length > 0 && !selectedPipelineId) {
        setSelectedPipelineId(res.pipelines[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedPipelineId]);

  useEffect(() => {
    load();
  }, [load]);

  const activeStages = stages.filter(
    (s) => !selectedPipelineId || s.pipeline_id === selectedPipelineId
  );

  const handleCreateDeal = async () => {
    if (!dealTitle.trim()) {
      Alert.alert('Required', 'Please enter a deal title');
      return;
    }
    const stageId = dealStageId || activeStages[0]?.id;
    const pipelineId = selectedPipelineId || pipelines[0]?.id;
    if (!stageId || !pipelineId) {
      Alert.alert('Error', 'No pipeline stage found');
      return;
    }
    try {
      await crmService.createDeal({
        title: dealTitle.trim(),
        value: Number(dealValue) || 0,
        pipeline_id: pipelineId,
        stage_id: stageId,
      });
      setCreateVisible(false);
      setDealTitle('');
      setDealValue('');
      load();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to create deal');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pipelines & Deals</Text>
        <TouchableOpacity onPress={() => setCreateVisible(true)}>
          <Text style={styles.addText}>+ Deal</Text>
        </TouchableOpacity>
      </View>

      {pipelines.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pipeBar}>
          {pipelines.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.pipeChip, selectedPipelineId === p.id && styles.pipeChipActive]}
              onPress={() => setSelectedPipelineId(p.id)}>
              <Text
                style={[
                  styles.pipeChipText,
                  selectedPipelineId === p.id && styles.pipeChipTextActive,
                ]}>
                {p.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primaryGreen} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.pad16}>
          {activeStages.length === 0 ? (
            <Text style={styles.emptyText}>No pipeline stages configured yet.</Text>
          ) : (
            activeStages.map((stage) => {
              const stageDeals = deals.filter((d) => d.stage_id === stage.id);
              const stageTotal = stageDeals.reduce((s, d) => s + (Number(d.value) || 0), 0);
              return (
                <View key={stage.id} style={styles.stageCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.stageTitle}>
                      {stage.name} ({stageDeals.length})
                    </Text>
                    <Text style={styles.stageValue}>{stageTotal.toLocaleString()}</Text>
                  </View>

                  {stageDeals.length === 0 ? (
                    <Text style={styles.emptyStage}>No deals in this stage</Text>
                  ) : (
                    stageDeals.map((d) => (
                      <View key={d.id} style={styles.dealRow}>
                        <View style={styles.flex1}>
                          <Text style={styles.dealTitle}>{d.title}</Text>
                          <Text style={styles.dealSub}>
                            {d.contact?.name || 'No contact'} • Value: {Number(d.value || 0).toLocaleString()}
                          </Text>
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          {activeStages
                            .filter((s) => s.id !== stage.id)
                            .map((target) => (
                              <TouchableOpacity
                                key={target.id}
                                style={styles.moveBtn}
                                onPress={async () => {
                                  await crmService.moveDealStage(d.id, target.id);
                                  load();
                                }}>
                                <Text style={styles.moveBtnText}>→ {target.name}</Text>
                              </TouchableOpacity>
                            ))}
                        </ScrollView>
                      </View>
                    ))
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <Modal visible={createVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Deal</Text>
            <TextInput
              style={styles.input}
              value={dealTitle}
              onChangeText={setDealTitle}
              placeholder="Deal title"
              placeholderTextColor="#94A3B8"
            />
            <TextInput
              style={styles.input}
              value={dealValue}
              onChangeText={setDealValue}
              placeholder="Value"
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stagePickRow}>
              {activeStages.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={[styles.pipeChip, (dealStageId || activeStages[0]?.id) === s.id && styles.pipeChipActive]}
                  onPress={() => setDealStageId(s.id)}>
                  <Text
                    style={[
                      styles.pipeChipText,
                      (dealStageId || activeStages[0]?.id) === s.id && styles.pipeChipTextActive,
                    ]}>
                    {s.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <View style={styles.rowGap}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setCreateVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleCreateDeal}>
                <Text style={styles.saveText}>Create</Text>
              </TouchableOpacity>
            </View>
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
  pipeBar: { backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 8, maxHeight: 50 },
  pipeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    marginRight: 8,
  },
  pipeChipActive: { backgroundColor: Colors.primaryGreen },
  pipeChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  pipeChipTextActive: { color: '#FFFFFF' },
  emptyText: { color: '#64748B', textAlign: 'center', marginTop: 40 },
  stageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  stageTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  stageValue: { fontSize: 13, fontWeight: '700', color: Colors.primaryGreen },
  emptyStage: { fontSize: 12, color: '#94A3B8', fontStyle: 'italic' },
  dealRow: {
    paddingTop: 10,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  dealTitle: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  dealSub: { fontSize: 12, color: '#64748B', marginTop: 2, marginBottom: 6 },
  moveBtn: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 6,
  },
  moveBtnText: { fontSize: 11, fontWeight: '600', color: Colors.primaryGreen },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20 },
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
  stagePickRow: { marginBottom: 14 },
  rowGap: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { color: '#475569', fontWeight: '600' },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { color: '#FFFFFF', fontWeight: '700' },
});

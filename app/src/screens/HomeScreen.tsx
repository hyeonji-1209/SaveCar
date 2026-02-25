import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  FlatList,
  TextInput,
  Modal,
  Platform,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import ViewShot from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { getMyQRs, createQR, updateQRLabel, deleteQR } from '../services/api';
import { useSubscription } from '../contexts/SubscriptionContext';

interface QR {
  id: number;
  twilio_number: string;
  qr_data: string;
  label: string;
  created_at: string;
}

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { isSubscribed } = useSubscription();
  const [qrs, setQrs] = useState<QR[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [selectedQR, setSelectedQR] = useState<QR | null>(null);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameText, setRenameText] = useState('');
  const qrShotRef = useRef<ViewShot>(null);

  useFocusEffect(
    useCallback(() => {
      fetchQRs();
    }, [])
  );

  const fetchQRs = async () => {
    try {
      const data = await getMyQRs();
      setQrs(data.qrs);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!newLabel.trim()) {
      Alert.alert('알림', '이름을 입력해주세요.');
      return;
    }
    setCreating(true);
    try {
      await createQR(newLabel.trim());
      setShowAddModal(false);
      setNewLabel('');
      await fetchQRs();
      Alert.alert('완료', 'QR 코드가 생성되었습니다!');
    } catch (err: any) {
      Alert.alert('오류', err.message || 'QR 코드 생성에 실패했습니다.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = (qr: QR) => {
    Alert.alert('QR 삭제', `"${qr.label}" QR을 삭제하시겠습니까?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteQR(qr.id);
            setSelectedQR(null);
            await fetchQRs();
          } catch (err) {
            Alert.alert('오류', 'QR 삭제에 실패했습니다.');
          }
        },
      },
    ]);
  };

  const handleSaveQR = async () => {
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '사진 저장 권한을 허용해주세요.');
        return;
      }
      const uri = await qrShotRef.current?.capture?.();
      if (uri) {
        await MediaLibrary.saveToLibraryAsync(uri);
        Alert.alert('저장 완료', 'QR 코드가 갤러리에 저장되었습니다.');
      }
    } catch (err) {
      Alert.alert('오류', 'QR 코드 저장에 실패했습니다.');
    }
  };

  const handleRename = async () => {
    if (!renameText.trim() || !selectedQR) return;
    try {
      await updateQRLabel(selectedQR.id, renameText.trim());
      setShowRenameModal(false);
      setSelectedQR(null);
      await fetchQRs();
    } catch (err) {
      Alert.alert('오류', '이름 변경에 실패했습니다.');
    }
  };

  const renderQRCard = ({ item }: { item: QR }) => (
    <TouchableOpacity style={styles.qrCard} onPress={() => setSelectedQR(item)} activeOpacity={0.6}>
      <View style={styles.qrCardInner}>
        <View style={styles.qrCardQrWrap}>
          <QRCode value={item.qr_data} size={72} ecl="H" />
        </View>
        <View style={styles.qrCardInfo}>
          <Text style={styles.qrLabel}>{item.label}</Text>
          <Text style={styles.qrNumber}>{item.twilio_number}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a73e8" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {qrs.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>아직 QR이 없어요</Text>
          <Text style={styles.emptyDesc}>
            QR 코드를 생성하면 가상번호가 부여됩니다.{'\n'}
            차량, 매장 등 어디에든 부착하세요.
          </Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => isSubscribed ? setShowAddModal(true) : navigation.navigate('Paywall')}
            activeOpacity={0.8}
          >
            <Text style={styles.createButtonText}>첫 QR 코드 만들기</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <FlatList
            data={qrs}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderQRCard}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          />
          <TouchableOpacity
            style={styles.fab}
            onPress={() => isSubscribed ? setShowAddModal(true) : navigation.navigate('Paywall')}
            activeOpacity={0.8}
          >
            <Text style={styles.fabText}>+ QR 추가</Text>
          </TouchableOpacity>
        </>
      )}

      {/* Add Modal */}
      <Modal visible={showAddModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>새 QR 코드</Text>
            <TextInput
              style={styles.sheetInput}
              placeholder="이름 (예: 내 차, 아빠 차, 매장)"
              placeholderTextColor="#bbb"
              value={newLabel}
              onChangeText={setNewLabel}
              autoFocus
            />
            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={styles.sheetCancel}
                onPress={() => { setShowAddModal(false); setNewLabel(''); }}
              >
                <Text style={styles.sheetCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetConfirm, creating && { opacity: 0.5 }]}
                onPress={handleCreate}
                disabled={creating}
              >
                <Text style={styles.sheetConfirmText}>
                  {creating ? '생성 중...' : '생성'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Rename Modal */}
      <Modal visible={showRenameModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>이름 변경</Text>
            <TextInput
              style={styles.sheetInput}
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
            />
            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.sheetCancel} onPress={() => setShowRenameModal(false)}>
                <Text style={styles.sheetCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetConfirm} onPress={handleRename}>
                <Text style={styles.sheetConfirmText}>저장</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={!!selectedQR} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.detailSheet}>
            {selectedQR && (
              <>
                <Text style={styles.detailLabel}>{selectedQR.label}</Text>

                <ViewShot ref={qrShotRef} options={{ format: 'png', quality: 1 }}>
                  <View style={styles.detailQR}>
                    <QRCode value={selectedQR.qr_data} size={220} ecl="H" />
                    <Text style={styles.shotLabel}>{selectedQR.label}</Text>
                  </View>
                </ViewShot>

                <Text style={styles.detailNumber}>{selectedQR.twilio_number}</Text>
                <Text style={styles.detailHint}>이 QR을 인쇄해서 부착하세요</Text>

                <View style={styles.detailActions}>
                  <TouchableOpacity style={styles.actionBtn} onPress={handleSaveQR}>
                    <Text style={styles.actionBtnText}>이미지 저장</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => {
                      setRenameText(selectedQR.label);
                      setShowRenameModal(true);
                    }}
                  >
                    <Text style={styles.actionBtnText}>이름 변경</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, styles.actionBtnDanger]}
                    onPress={() => handleDelete(selectedQR)}
                  >
                    <Text style={styles.actionBtnDangerText}>삭제</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedQR(null)}>
                  <Text style={styles.closeBtnText}>닫기</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
  android: { elevation: 2 },
}) as object;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingBottom: 120 },

  // Card
  qrCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10, ...SHADOW,
  },
  qrCardInner: { flexDirection: 'row', alignItems: 'center' },
  qrCardQrWrap: { backgroundColor: '#fafafa', borderRadius: 8, padding: 8 },
  qrCardInfo: { marginLeft: 16, flex: 1 },
  qrLabel: { fontSize: 17, fontWeight: '700', color: '#1a1a1a' },
  qrNumber: {
    fontSize: 13, color: '#999', marginTop: 3,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },

  // Empty
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', marginBottom: 10 },
  emptyDesc: { fontSize: 14, color: '#888', textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  createButton: { backgroundColor: '#1a73e8', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 10 },
  createButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  // FAB
  fab: {
    position: 'absolute', bottom: 40, alignSelf: 'center',
    backgroundColor: '#1a73e8', paddingHorizontal: 24, paddingVertical: 13, borderRadius: 10,
    ...SHADOW,
  },
  fabText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // Modal common
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  sheet: { backgroundColor: '#fff', borderRadius: 14, padding: 24, width: '86%' },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a', marginBottom: 16 },
  sheetInput: {
    backgroundColor: '#f7f7f8', borderRadius: 10, padding: 14, fontSize: 16, color: '#1a1a1a',
    borderWidth: 1, borderColor: '#eee',
  },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 18, gap: 10 },
  sheetCancel: { paddingHorizontal: 18, paddingVertical: 11 },
  sheetCancelText: { color: '#999', fontSize: 15, fontWeight: '500' },
  sheetConfirm: { backgroundColor: '#1a73e8', paddingHorizontal: 22, paddingVertical: 11, borderRadius: 8 },
  sheetConfirmText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  // Detail
  detailSheet: {
    backgroundColor: '#fff', borderRadius: 14, padding: 28, width: '90%', alignItems: 'center',
  },
  detailLabel: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', marginBottom: 18 },
  detailQR: { padding: 20, backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#f0f0f0' },
  shotLabel: { fontSize: 14, fontWeight: '600', color: '#666', marginTop: 10, textAlign: 'center' },
  detailNumber: {
    fontSize: 14, color: '#1a73e8', marginTop: 14, fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  detailHint: { fontSize: 13, color: '#bbb', marginTop: 4 },

  // Actions
  detailActions: { flexDirection: 'row', gap: 8, marginTop: 20 },
  actionBtn: { backgroundColor: '#f5f5f5', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  actionBtnText: { color: '#444', fontWeight: '600', fontSize: 13 },
  actionBtnDanger: { backgroundColor: '#fef2f2' },
  actionBtnDangerText: { color: '#dc2626', fontWeight: '600', fontSize: 13 },

  closeBtn: { marginTop: 16, paddingVertical: 14, paddingHorizontal: 40 },
  closeBtnText: { color: '#bbb', fontSize: 15, fontWeight: '600' },
});

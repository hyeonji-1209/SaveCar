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
  Linking,
  ScrollView,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import ViewShot from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { getMyQRs, updateQRLabel, deleteQR, createQR, updateQRStyle, getStickerFreeStatus, getStickerOrders } from '../services/api';
import { useSubscription } from '../contexts/SubscriptionContext';
import type { QR } from '../utils/types';

const COLOR_PRESETS = [
  '#000000', '#444444', '#1a73e8', '#0d47a1',
  '#dc2626', '#e91e63', '#7c3aed', '#16a34a',
  '#ea580c', '#f59e0b', '#00796b', '#795548',
];

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { isSubscribed } = useSubscription();
  const [qrs, setQrs] = useState<QR[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedQR, setSelectedQR] = useState<QR | null>(null);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [renameQRId, setRenameQRId] = useState<number | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addLabelText, setAddLabelText] = useState('');
  const [adding, setAdding] = useState(false);
  const [editColor, setEditColor] = useState('#000000');
  const [editCenterText, setEditCenterText] = useState('');
  const [showCustomColor, setShowCustomColor] = useState(false);
  const [customHex, setCustomHex] = useState('');
  const [showCustomize, setShowCustomize] = useState(false);
  const [hasFreeSticker, setHasFreeSticker] = useState(false);
  const [orderedQrIds, setOrderedQrIds] = useState<Set<number>>(new Set());
  const qrShotRef = useRef<ViewShot>(null);

  useFocusEffect(
    useCallback(() => {
      fetchQRs();
      checkFreeSticker();
      loadOrderedQrs();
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

  const checkFreeSticker = async () => {
    try {
      const data = await getStickerFreeStatus();
      setHasFreeSticker(data.has_free_available);
    } catch {}
  };

  const loadOrderedQrs = async () => {
    try {
      const data = await getStickerOrders();
      const ids = new Set<number>();
      data.orders?.forEach((order: any) => {
        order.items?.forEach((item: any) => ids.add(item.qr_id));
      });
      setOrderedQrIds(ids);
    } catch {}
  };

  const handleDelete = (qr: QR) => {
    const hasSticker = orderedQrIds.has(qr.id);
    const message = hasSticker
      ? `"${qr.label}" 위치를 삭제하시겠습니까?\n\n이 QR로 주문한 태그가 있습니다. 삭제해도 기존 태그는 작동하지 않게 됩니다.`
      : `"${qr.label}" 위치를 삭제하시겠습니까?`;

    Alert.alert('부착 위치 삭제', message, [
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
    if (!renameText.trim() || !renameQRId) return;
    try {
      await updateQRLabel(renameQRId, renameText.trim());
      setShowRenameModal(false);
      setRenameQRId(null);
      await fetchQRs();
    } catch (err) {
      Alert.alert('오류', '위치 변경에 실패했습니다.');
    }
  };

  const handleAddLocation = async () => {
    if (!addLabelText.trim()) return;
    setAdding(true);
    try {
      const Purchases = (await import('react-native-purchases')).default;
      const appUserId = await Purchases.getAppUserID();
      await createQR(addLabelText.trim(), appUserId);
      setShowAddModal(false);
      setAddLabelText('');
      await fetchQRs();
    } catch (err: any) {
      Alert.alert('오류', err.message || 'QR 생성에 실패했습니다.');
    } finally {
      setAdding(false);
    }
  };

  const MAX_QR = 3;

  const handleFabPress = () => {
    if (!isSubscribed) {
      navigation.navigate('Paywall');
      return;
    }
    if (qrs.length >= MAX_QR) {
      Alert.alert(
        'QR 개수 제한',
        `기본 플랜에서는 QR을 최대 ${MAX_QR}개까지 생성할 수 있습니다.\n\n추가 QR이 필요하시면 문의해 주세요.`,
        [
          { text: '닫기', style: 'cancel' },
          { text: '문의하기', onPress: () => Linking.openURL('mailto:cubby9739@gmail.com?subject=QRing 추가 QR 문의') },
        ]
      );
      return;
    }
    setAddLabelText('');
    setShowAddModal(true);
  };

  const handleSelectQR = (qr: QR) => {
    const color = qr.qr_color || '#000000';
    setSelectedQR(qr);
    setEditColor(color);
    setEditCenterText(qr.center_text || '');
    setShowCustomize(false);
    setShowCustomColor(false);
    setCustomHex('');
  };

  const handleStyleSave = async (color: string, text: string) => {
    if (!selectedQR) return;
    try {
      await updateQRStyle(selectedQR.id, color, text || null);
      setSelectedQR({ ...selectedQR, qr_color: color, center_text: text || null });
      setShowCustomize(false);
      await fetchQRs();
      Alert.alert('저장 완료', 'QR 스타일이 저장되었습니다.');
    } catch (err) {
      Alert.alert('오류', '스타일 저장에 실패했습니다.');
    }
  };

  const renderQRCard = ({ item }: { item: QR }) => {
    const hasSticker = orderedQrIds.has(item.id);
    return (
      <TouchableOpacity style={styles.qrCard} onPress={() => handleSelectQR(item)} activeOpacity={0.6}>
        <View style={styles.qrCardInner}>
          <View style={styles.qrCardQrWrap}>
            <View>
              <QRCode value={item.qr_data} size={72} ecl="H" backgroundColor="#ffffff" color={item.qr_color || '#000000'} />
              {item.center_text ? (
                <View style={styles.centerTextWrapSmall}>
                  <Text style={[styles.centerTextSmall, { color: item.qr_color || '#000000' }]}>{item.center_text}</Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.qrCardInfo}>
            <Text style={styles.qrLabel}>{item.label}</Text>
            <Text style={styles.qrNumber} numberOfLines={1}>{item.qr_data.replace('https://', '')}</Text>
            {hasSticker && (
              <View style={styles.stickerBadge}>
                <Text style={styles.stickerBadgeText}>태그 발급</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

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
            QR 코드를 생성하면 전용 연결 링크가 부여됩니다.{'\n'}
            차량, 매장 등 어디에든 부착하세요.
          </Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => navigation.navigate('Paywall')}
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
            ListHeaderComponent={hasFreeSticker ? (
              <TouchableOpacity
                style={styles.stickerBanner}
                onPress={() => navigation.navigate('StickerOrder')}
                activeOpacity={0.7}
              >
                <View>
                  <Text style={styles.stickerBannerTitle}>안심번호 전용 태그 증정</Text>
                  <Text style={styles.stickerBannerDesc}>전용 태그를 주문하고 부착하세요</Text>
                </View>
                <Text style={styles.stickerBannerArrow}>›</Text>
              </TouchableOpacity>
            ) : null}
          />
          {qrs.length < MAX_QR && (
            <TouchableOpacity
              style={styles.fab}
              onPress={handleFabPress}
              activeOpacity={0.8}
            >
              <Text style={styles.fabText}>+ 부착 위치 추가</Text>
            </TouchableOpacity>
          )}
        </>
      )}

      {/* Rename Modal */}
      <Modal visible={showRenameModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>위치 변경</Text>
            <TextInput
              style={styles.sheetInput}
              value={renameText}
              onChangeText={setRenameText}
              placeholder="예: 앞유리, 뒷유리, 주차장"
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

      {/* Add Location Modal */}
      <Modal visible={showAddModal} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>어디에 부착할 건가요?</Text>
            <TextInput
              style={styles.sheetInput}
              value={addLabelText}
              onChangeText={setAddLabelText}
              placeholder="예: 앞유리, 뒷유리, 주차장"
              autoFocus
            />
            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.sheetCancel} onPress={() => setShowAddModal(false)}>
                <Text style={styles.sheetCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetConfirm, adding && { opacity: 0.6 }]}
                onPress={handleAddLocation}
                disabled={adding}
              >
                <Text style={styles.sheetConfirmText}>{adding ? '생성 중...' : '추가'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      <Modal visible={!!selectedQR} transparent animationType="fade">
        <View style={styles.overlay}>
          <ScrollView
            contentContainerStyle={styles.detailScrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
          <View style={styles.detailSheet}>
            {selectedQR && (
              <>
                <Text style={styles.detailLabel}>{selectedQR.label}</Text>

                <ViewShot ref={qrShotRef} options={{ format: 'png', quality: 1, result: 'tmpfile' }}>
                  <View style={styles.detailQR}>
                    <QRCode value={selectedQR.qr_data} size={220} ecl="H" backgroundColor="#ffffff" color={editColor} />
                    {editCenterText ? (
                      <View style={styles.centerTextWrap}>
                        <Text style={[styles.centerText, { color: editColor }]}>{editCenterText}</Text>
                      </View>
                    ) : null}
                  </View>
                </ViewShot>

                <Text style={styles.detailNumber} numberOfLines={1}>{selectedQR.qr_data.replace('https://', '')}</Text>
                <Text style={styles.detailHint}>이 QR을 인쇄해서 부착하세요</Text>

                <View style={styles.detailActions}>
                  <TouchableOpacity style={styles.actionBtn} onPress={handleSaveQR}>
                    <Text style={styles.actionBtnText}>이미지 저장</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, showCustomize && styles.actionBtnActive]}
                    onPress={() => {
                      if (!showCustomize) {
                        const color = selectedQR.qr_color || '#000000';
                        setEditColor(color);
                        setEditCenterText(selectedQR.center_text || '');
                        const isPreset = COLOR_PRESETS.includes(color);
                        setShowCustomColor(!isPreset);
                        setCustomHex(isPreset ? '' : color.replace('#', ''));
                      }
                      setShowCustomize(!showCustomize);
                    }}
                  >
                    <Text style={[styles.actionBtnText, showCustomize && styles.actionBtnActiveText]}>커스텀</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtn}
                    onPress={() => {
                      const qrId = selectedQR.id;
                      setSelectedQR(null);
                      navigation.navigate('StickerOrder', { preselectedQrId: qrId });
                    }}
                  >
                    <Text style={styles.actionBtnText}>태그 주문</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.detailActionsSecondary}>
                  <TouchableOpacity
                    style={styles.actionBtnSub}
                    onPress={() => {
                      setRenameText(selectedQR.label);
                      setRenameQRId(selectedQR.id);
                      setSelectedQR(null);
                      setShowCustomize(false);
                      setTimeout(() => setShowRenameModal(true), 300);
                    }}
                  >
                    <Text style={styles.actionBtnSubText}>위치 변경</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionBtnSub}
                    onPress={() => handleDelete(selectedQR)}
                  >
                    <Text style={styles.actionBtnDangerText}>삭제</Text>
                  </TouchableOpacity>
                </View>

                {showCustomize && (
                  <View style={styles.customizeSection}>
                    <View style={styles.colorGrid}>
                      {COLOR_PRESETS.map((c) => (
                        <TouchableOpacity
                          key={c}
                          style={[styles.colorDot, { backgroundColor: c }, editColor === c && styles.colorDotActive]}
                          onPress={() => { setEditColor(c); setShowCustomColor(false); }}
                        />
                      ))}
                      <TouchableOpacity
                        style={[styles.colorDot, styles.colorDotCustom, showCustomColor && styles.colorDotActive]}
                        onPress={() => setShowCustomColor(!showCustomColor)}
                      >
                        <Text style={styles.colorDotCustomText}>+</Text>
                      </TouchableOpacity>
                    </View>
                    {showCustomColor && (
                      <View style={styles.hexRow}>
                        <Text style={styles.hexLabel}>#</Text>
                        <TextInput
                          style={styles.hexInput}
                          value={customHex}
                          onChangeText={(t) => setCustomHex(t.replace(/[^0-9a-fA-F]/g, '').slice(0, 6))}
                          placeholder="FF5733"
                          placeholderTextColor="#ccc"
                          maxLength={6}
                          autoCapitalize="characters"
                          returnKeyType="done"
                          onSubmitEditing={() => {
                            if (customHex.length === 6) setEditColor(`#${customHex}`);
                          }}
                        />
                        <TouchableOpacity
                          style={[styles.hexApply, customHex.length < 6 && { opacity: 0.4 }]}
                          disabled={customHex.length < 6}
                          onPress={() => {
                            if (customHex.length === 6) setEditColor(`#${customHex}`);
                          }}
                        >
                          <Text style={styles.hexApplyText}>적용</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    <TextInput
                      style={styles.centerInput}
                      value={editCenterText}
                      onChangeText={(t) => setEditCenterText(t.slice(0, 4))}
                      placeholder="중앙 텍스트 (최대 4자)"
                      placeholderTextColor="#ccc"
                      maxLength={4}
                      returnKeyType="done"
                    />
                    <TouchableOpacity
                      style={styles.styleSaveBtn}
                      onPress={() => handleStyleSave(editColor, editCenterText)}
                    >
                      <Text style={styles.styleSaveBtnText}>저장</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedQR(null)}>
                  <Text style={styles.closeBtnText}>닫기</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingBottom: 120 },

  // Card
  qrCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10,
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
  detailScrollContent: {
    flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  detailSheet: {
    backgroundColor: '#fff', borderRadius: 14, padding: 28, width: '100%', alignItems: 'center',
  },
  detailLabel: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', marginBottom: 18 },
  detailQR: { padding: 20, backgroundColor: 'transparent', borderRadius: 12, alignItems: 'center' },
  detailNumber: {
    fontSize: 14, color: '#1a73e8', marginTop: 14, fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  detailHint: { fontSize: 13, color: '#bbb', marginTop: 4 },

  // Actions
  detailActions: { flexDirection: 'row', gap: 8, marginTop: 20 },
  detailActionsSecondary: { flexDirection: 'row', gap: 16, marginTop: 12 },
  actionBtn: { backgroundColor: '#f5f5f5', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  actionBtnText: { color: '#444', fontWeight: '600', fontSize: 13 },
  actionBtnSub: { backgroundColor: '#f5f5f5', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  actionBtnSubText: { color: '#666', fontWeight: '600', fontSize: 13 },
  actionBtnDangerText: { color: '#dc2626', fontWeight: '600', fontSize: 13 },

  // Center text overlay (card)
  centerTextWrapSmall: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center', alignItems: 'center',
  },
  centerTextSmall: {
    fontSize: 12, fontWeight: '900',
    paddingHorizontal: 4, paddingVertical: 2,
    backgroundColor: '#fff', borderRadius: 3, overflow: 'hidden',
  },

  // Center text overlay (detail)
  centerTextWrap: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center', alignItems: 'center',
  },
  centerText: {
    fontSize: 24, fontWeight: '700', letterSpacing: 1,
    paddingHorizontal: 5, paddingVertical: 2,
    backgroundColor: '#fff', borderRadius: 4, overflow: 'hidden',
  },

  // Customize section
  customizeSection: { width: '100%', marginTop: 16, gap: 12 },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  colorDot: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: 'transparent',
  },
  colorDotActive: { borderColor: '#1a73e8', borderWidth: 2.5 },
  colorDotCustom: {
    backgroundColor: '#f0f0f0', justifyContent: 'center', alignItems: 'center',
  },
  colorDotCustomText: { fontSize: 16, color: '#999', fontWeight: '700' },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center' },
  hexLabel: { fontSize: 16, fontWeight: '700', color: '#999' },
  hexInput: {
    backgroundColor: '#f7f7f8', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
    fontSize: 15, color: '#1a1a1a', width: 100, textAlign: 'center',
    borderWidth: 1, borderColor: '#eee', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  hexApply: {
    backgroundColor: '#1a73e8', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8,
  },
  hexApplyText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  centerInput: {
    backgroundColor: '#f7f7f8', borderRadius: 8, padding: 10, fontSize: 14,
    color: '#1a1a1a', textAlign: 'center', borderWidth: 1, borderColor: '#eee',
  },

  actionBtnActive: { backgroundColor: '#1a73e8' },
  actionBtnActiveText: { color: '#fff' },
  styleSaveBtn: {
    backgroundColor: '#1a73e8', paddingVertical: 12, borderRadius: 8, alignItems: 'center' as const,
  },
  styleSaveBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },

  closeBtn: { marginTop: 16, paddingVertical: 14, paddingHorizontal: 40 },
  closeBtnText: { color: '#bbb', fontSize: 15, fontWeight: '600' },

  stickerBanner: {
    backgroundColor: '#e8f0fe', borderRadius: 10, padding: 16, marginBottom: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  stickerBannerTitle: { fontSize: 15, fontWeight: '700', color: '#1a73e8' },
  stickerBannerDesc: { fontSize: 13, color: '#666', marginTop: 2 },
  stickerBannerArrow: { fontSize: 22, color: '#1a73e8', fontWeight: '300' },

  stickerBadge: {
    backgroundColor: '#e8f0fe', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2,
    alignSelf: 'flex-start', marginTop: 6,
  },
  stickerBadgeText: { fontSize: 11, fontWeight: '600', color: '#1a73e8' },
});

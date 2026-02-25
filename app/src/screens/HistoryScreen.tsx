import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Image,
  ScrollView,
  Modal,
  Dimensions,
  Pressable,
  Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import {
  getCalls,
  getMyQRs,
  updateMemo,
  deleteMemo,
  uploadImages,
  deleteImage,
  getImageUrl,
  blockNumber,
} from '../services/api';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface CallImage { id: number; url: string; }
interface QRItem { id: number; label: string; }
interface CallLog {
  id: number;
  caller_number: string;
  location: string | null;
  called_at: string;
  memo: string | null;
  images: CallImage[];
  qr_id: number;
  qr_label: string;
}

export default function HistoryScreen() {
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [memoText, setMemoText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [qrs, setQrs] = useState<QRItem[]>([]);
  const [selectedQrId, setSelectedQrId] = useState<number | null>(null);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerImages, setViewerImages] = useState<CallImage[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);

  useFocusEffect(
    useCallback(() => {
      fetchQRs();
      fetchCalls();
    }, [])
  );

  const fetchQRs = async () => {
    try { const data = await getMyQRs(); setQrs(data.qrs); } catch (err) { console.error(err); }
  };

  const fetchCalls = async (qrId?: number | null) => {
    try { const data = await getCalls(qrId ?? undefined); setCalls(data.calls); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleSaveMemo = async (callId: number) => {
    try {
      await updateMemo(callId, memoText);
      setCalls((prev) => prev.map((c) => (c.id === callId ? { ...c, memo: memoText } : c)));
      setEditingId(null);
      setMemoText('');
    } catch { Alert.alert('오류', '메모 저장에 실패했습니다.'); }
  };

  const handleDeleteMemo = (callId: number) => {
    Alert.alert('메모 삭제', '메모를 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제', style: 'destructive',
        onPress: async () => {
          try {
            await deleteMemo(callId);
            setCalls((prev) => prev.map((c) => (c.id === callId ? { ...c, memo: null } : c)));
            setEditingId(null);
          } catch { Alert.alert('오류', '메모 삭제에 실패했습니다.'); }
        },
      },
    ]);
  };

  const handlePickImages = async (callId: number) => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('권한 필요', '사진 접근 권한을 허용해주세요.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.7,
    });
    if (result.canceled) return;
    setUploading(true);
    try {
      const data = await uploadImages(callId, result.assets.map((a) => a.uri));
      setCalls((prev) => prev.map((c) => c.id === callId ? { ...c, images: [...c.images, ...data.images] } : c));
    } catch { Alert.alert('오류', '이미지 업로드에 실패했습니다.'); }
    finally { setUploading(false); }
  };

  const handleTakePhoto = async (callId: number) => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') { Alert.alert('권한 필요', '카메라 접근 권한을 허용해주세요.'); return; }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (result.canceled) return;
    setUploading(true);
    try {
      const data = await uploadImages(callId, [result.assets[0].uri]);
      setCalls((prev) => prev.map((c) => c.id === callId ? { ...c, images: [...c.images, ...data.images] } : c));
    } catch { Alert.alert('오류', '이미지 업로드에 실패했습니다.'); }
    finally { setUploading(false); }
  };

  const handleBlock = (call: CallLog) => {
    Alert.alert(
      '발신자 차단',
      `${call.caller_number}을(를) 차단하시겠습니까?\n이 번호로 걸려오는 전화가 자동으로 거부됩니다.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '차단',
          style: 'destructive',
          onPress: async () => {
            try {
              await blockNumber(call.qr_id, call.caller_number);
              Alert.alert('완료', `${call.caller_number} 차단되었습니다.`);
            } catch {
              Alert.alert('오류', '차단에 실패했습니다.');
            }
          },
        },
      ]
    );
  };

  const showImageOptions = (callId: number) => {
    Alert.alert('사진 추가', '방법을 선택하세요', [
      { text: '카메라', onPress: () => handleTakePhoto(callId) },
      { text: '앨범에서 선택', onPress: () => handlePickImages(callId) },
      { text: '취소', style: 'cancel' },
    ]);
  };

  const openViewer = (images: CallImage[], index: number) => {
    setViewerImages(images); setViewerIndex(index); setViewerVisible(true);
  };

  const handleDeleteImage = (callId: number, imageId: number) => {
    Alert.alert('사진 삭제', '이 사진을 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제', style: 'destructive',
        onPress: async () => {
          try {
            await deleteImage(imageId);
            setCalls((prev) => prev.map((c) =>
              c.id === callId ? { ...c, images: c.images.filter((img) => img.id !== imageId) } : c
            ));
          } catch { Alert.alert('오류', '사진 삭제에 실패했습니다.'); }
        },
      },
    ]);
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const handleFilterChange = (qrId: number | null) => {
    setSelectedQrId(qrId); setLoading(true); fetchCalls(qrId);
  };

  const renderItem = ({ item }: { item: CallLog }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View>
          <Text style={styles.callerNumber}>{item.caller_number}</Text>
          {item.qr_label && <Text style={styles.qrTag}>{item.qr_label}</Text>}
        </View>
        <Text style={styles.date}>{formatDate(item.called_at)}</Text>
      </View>

      {item.location && <Text style={styles.location}>{item.location}</Text>}

      {item.images && item.images.length > 0 && (
        <ScrollView horizontal style={styles.imageScroll} showsHorizontalScrollIndicator={false}>
          {item.images.map((img, idx) => (
            <Pressable
              key={img.id}
              onPress={() => openViewer(item.images, idx)}
              onLongPress={() => handleDeleteImage(item.id, img.id)}
            >
              <Image source={{ uri: getImageUrl(img.url) }} style={styles.thumbnail} />
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={styles.inlineActions}>
        <TouchableOpacity
          style={styles.inlineBtn}
          onPress={() => showImageOptions(item.id)}
          disabled={uploading}
        >
          <Text style={styles.inlineBtnText}>{uploading ? '업로드 중...' : '사진 추가'}</Text>
        </TouchableOpacity>
        {editingId !== item.id && (
          <TouchableOpacity
            style={styles.inlineBtn}
            onPress={() => { setEditingId(item.id); setMemoText(item.memo || ''); }}
          >
            <Text style={styles.inlineBtnText}>{item.memo ? '메모 수정' : '메모 추가'}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.inlineBtnDanger}
          onPress={() => handleBlock(item)}
        >
          <Text style={styles.inlineBtnDangerText}>차단</Text>
        </TouchableOpacity>
      </View>

      {item.memo && editingId !== item.id && (
        <View style={styles.memoBox}>
          <Text style={styles.memoText}>{item.memo}</Text>
        </View>
      )}

      {editingId === item.id && (
        <View style={styles.memoEdit}>
          <TextInput
            style={styles.memoInput}
            placeholder="특이사항을 입력하세요"
            placeholderTextColor="#bbb"
            value={memoText}
            onChangeText={setMemoText}
            multiline
            autoFocus
          />
          <View style={styles.memoActions}>
            <TouchableOpacity style={styles.saveBtn} onPress={() => handleSaveMemo(item.id)}>
              <Text style={styles.saveBtnText}>저장</Text>
            </TouchableOpacity>
            {item.memo && (
              <TouchableOpacity onPress={() => handleDeleteMemo(item.id)}>
                <Text style={styles.deleteText}>삭제</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setEditingId(null)}>
              <Text style={styles.cancelText}>취소</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#1a73e8" /></View>;
  }

  return (
    <View style={styles.container}>
      {qrs.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterBar}>
          <TouchableOpacity
            style={[styles.filterTab, selectedQrId === null && styles.filterTabActive]}
            onPress={() => handleFilterChange(null)}
          >
            <Text style={[styles.filterTabText, selectedQrId === null && styles.filterTabTextActive]}>전체</Text>
          </TouchableOpacity>
          {qrs.map((qr) => (
            <TouchableOpacity
              key={qr.id}
              style={[styles.filterTab, selectedQrId === qr.id && styles.filterTabActive]}
              onPress={() => handleFilterChange(qr.id)}
            >
              <Text style={[styles.filterTabText, selectedQrId === qr.id && styles.filterTabTextActive]}>{qr.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {calls.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>아직 통화 기록이 없어요</Text>
        </View>
      ) : (
        <FlatList
          data={calls}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      <Modal visible={viewerVisible} transparent animationType="fade">
        <View style={styles.viewerContainer}>
          <ScrollView
            horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            contentOffset={{ x: viewerIndex * SCREEN_WIDTH, y: 0 }}
          >
            {viewerImages.map((img) => (
              <Image key={img.id} source={{ uri: getImageUrl(img.url) }} style={styles.viewerImage} resizeMode="contain" />
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.viewerClose} onPress={() => setViewerVisible(false)}>
            <Text style={styles.viewerCloseText}>X</Text>
          </TouchableOpacity>
          <View style={styles.viewerCounter}>
            <Text style={styles.viewerCounterText}>{viewerImages.length}장</Text>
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
  list: { padding: 16 },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 10, ...SHADOW },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  callerNumber: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  qrTag: {
    fontSize: 11, color: '#1a73e8', fontWeight: '600', marginTop: 3,
    backgroundColor: '#e8f0fe', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  date: { fontSize: 12, color: '#bbb' },
  location: { fontSize: 13, color: '#888', marginBottom: 6 },

  imageScroll: { marginVertical: 8 },
  thumbnail: { width: 68, height: 68, borderRadius: 8, marginRight: 6 },

  inlineActions: { flexDirection: 'row', gap: 6, marginTop: 6 },
  inlineBtn: { backgroundColor: '#f5f5f5', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  inlineBtnText: { fontSize: 13, color: '#1a73e8', fontWeight: '600' },
  inlineBtnDanger: { backgroundColor: '#fef2f2', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6 },
  inlineBtnDangerText: { fontSize: 13, color: '#dc2626', fontWeight: '600' },

  memoBox: {
    backgroundColor: '#f7f7f8', padding: 12, borderRadius: 8, marginTop: 8,
  },
  memoText: { fontSize: 14, color: '#444', lineHeight: 20 },
  memoEdit: { marginTop: 8 },
  memoInput: {
    backgroundColor: '#f7f7f8', borderRadius: 8, padding: 12, fontSize: 14, color: '#333',
    minHeight: 56, borderWidth: 1, borderColor: '#eee', textAlignVertical: 'top',
  },
  memoActions: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 12 },
  saveBtn: { backgroundColor: '#1a73e8', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 6 },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  deleteText: { color: '#dc2626', fontWeight: '600', fontSize: 14 },
  cancelText: { color: '#999', fontSize: 14 },

  emptyText: { fontSize: 15, color: '#bbb' },

  filterBar: { flexGrow: 0, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#eee' },
  filterTab: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 6, backgroundColor: '#f0f0f0', marginRight: 8 },
  filterTabActive: { backgroundColor: '#1a73e8' },
  filterTabText: { fontSize: 13, color: '#888', fontWeight: '500' },
  filterTabTextActive: { color: '#fff', fontWeight: '700' },

  viewerContainer: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  viewerImage: { width: SCREEN_WIDTH, height: SCREEN_HEIGHT },
  viewerClose: {
    position: 'absolute', top: 60, right: 20, width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center',
  },
  viewerCloseText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  viewerCounter: {
    position: 'absolute', bottom: 60, alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12,
  },
  viewerCounterText: { color: '#fff', fontSize: 13 },
});

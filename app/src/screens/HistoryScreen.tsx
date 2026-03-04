import React, { useState, useCallback, useRef } from 'react';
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
  Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import {
  getCalls,
  getMyQRs,
  updateMemo,
  deleteMemo,
  uploadImages,
  deleteImage,
  getImageUrl,
  getRecordingUrl,
  blockNumber,
  blockByIp,
  getBlockedNumbers,
} from '../services/api';
import type { QR } from '../utils/types';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface CallImage { id: number; url: string; }
interface CallLog {
  id: number;
  caller_number: string;
  caller_type: 'phone' | 'web';
  caller_ip: string | null;
  location: string | null;
  called_at: string;
  memo: string | null;
  images: CallImage[];
  qr_id: number;
  qr_label: string;
  recording_url: string | null;
  recording_duration: number | null;
}

export default function HistoryScreen() {
  const [calls, setCalls] = useState<CallLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [memoText, setMemoText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [qrs, setQrs] = useState<QR[]>([]);
  const [selectedQrId, setSelectedQrId] = useState<number | null>(null);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerImages, setViewerImages] = useState<CallImage[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const [reportTarget, setReportTarget] = useState<CallLog | null>(null);
  const [reportReason, setReportReason] = useState<string | null>(null);
  const [reportCustom, setReportCustom] = useState('');
  const [blockedSet, setBlockedSet] = useState<Set<string>>(new Set());
  const [reportedIds, setReportedIds] = useState<Set<number>>(new Set());

  const stopPlayback = async () => {
    if (soundRef.current) {
      await soundRef.current.stopAsync();
      await soundRef.current.unloadAsync();
      soundRef.current = null;
    }
    setPlayingId(null);
  };

  const handlePlayRecording = async (callId: number) => {
    if (playingId === callId) {
      await stopPlayback();
      return;
    }
    await stopPlayback();
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
      const uri = await getRecordingUrl(callId);
      const { sound } = await Audio.Sound.createAsync({ uri });
      soundRef.current = sound;
      setPlayingId(callId);
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          stopPlayback();
        }
      });
      await sound.playAsync();
    } catch {
      Alert.alert('오류', '녹음을 재생할 수 없습니다.');
      setPlayingId(null);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  useFocusEffect(
    useCallback(() => {
      fetchQRs();
      fetchCalls();
      fetchBlocked();
    }, [])
  );

  const fetchQRs = async () => {
    try { const data = await getMyQRs(); setQrs(data.qrs); } catch (err) { console.error(err); }
  };

  const fetchBlocked = async () => {
    try {
      const data = await getBlockedNumbers();
      const set = new Set<string>();
      data.blocked.forEach((b: any) => {
        if (b.phone_number) set.add(b.phone_number);
        if (b.ip_address) set.add(b.ip_address);
      });
      setBlockedSet(set);
    } catch {}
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
    const isWeb = call.caller_type === 'web';
    const target = isWeb ? call.caller_ip : call.caller_number;
    if (!target) return;

    Alert.alert(
      '발신자 차단',
      isWeb
        ? `이 웹 발신자를 차단하시겠습니까?\n해당 IP에서의 연결이 거부됩니다.`
        : `${call.caller_number}을(를) 차단하시겠습니까?\n이 번호로 걸려오는 전화가 자동으로 거부됩니다.`,
      [
        { text: '취소', style: 'cancel' },
        {
          text: '차단',
          style: 'destructive',
          onPress: async () => {
            try {
              if (isWeb) {
                await blockByIp(call.qr_id, target);
              } else {
                await blockNumber(call.qr_id, target);
              }
              setBlockedSet(prev => new Set(prev).add(target));
              Alert.alert('완료', '차단되었습니다.');
            } catch {
              Alert.alert('오류', '차단에 실패했습니다.');
            }
          },
        },
      ]
    );
  };

  const REPORT_REASONS = ['스팸/광고 전화', '욕설/폭언', '성희롱/성적 발언', '협박/위협', '기타'];

  const handleReport = (call: CallLog) => {
    setReportTarget(call);
    setReportReason(null);
    setReportCustom('');
  };

  const submitReport = async () => {
    if (!reportTarget || !reportReason) return;
    const reason = reportReason === '기타' ? (reportCustom.trim() || '기타') : reportReason;
    const caller = reportTarget.caller_type === 'web' ? `웹 발신 (IP: ${reportTarget.caller_ip})` : reportTarget.caller_number;
    const date = new Date(reportTarget.called_at).toLocaleString('ko-KR');
    const subject = encodeURIComponent(`[QRing 신고] ${reason}`);
    const body = encodeURIComponent(
      `신고 사유: ${reason}\n발신자: ${caller}\n통화 일시: ${date}\nQR: ${reportTarget.qr_label}\n통화 ID: ${reportTarget.id}\n\n추가 설명:\n`
    );

    // 자동 차단
    try {
      const isWeb = reportTarget.caller_type === 'web';
      const target = isWeb ? reportTarget.caller_ip : reportTarget.caller_number;
      if (target) {
        if (isWeb) {
          await blockByIp(reportTarget.qr_id, target);
        } else {
          await blockNumber(reportTarget.qr_id, target);
        }
        setBlockedSet(prev => new Set(prev).add(target));
      }
    } catch {}

    setReportedIds(prev => new Set(prev).add(reportTarget.id));
    Linking.openURL(`mailto:cubby9739@gmail.com?subject=${subject}&body=${body}`);
    setReportTarget(null);
    Alert.alert('신고 및 차단 완료', '해당 발신자가 차단되었으며, 이메일로 신고 내용을 전송해주세요.');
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
    setSelectedQrId(qrId); fetchCalls(qrId);
  };

  const isBlocked = (item: CallLog) => {
    if (item.caller_type === 'web') return blockedSet.has(item.caller_ip || '');
    return blockedSet.has(item.caller_number);
  };

  const renderItem = ({ item }: { item: CallLog }) => {
    const blocked = isBlocked(item);
    const reported = reportedIds.has(item.id);

    return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.callerRow}>
          <Text style={styles.callerNumber}>
            {item.caller_type === 'web'
              ? (item.caller_number.startsWith('웹 발신') ? item.caller_number : '웹 발신')
              : item.caller_number}
          </Text>
          {item.qr_label && <Text style={styles.qrTag}>{item.qr_label}</Text>}
          {blocked && <Text style={styles.blockedTag}>차단됨</Text>}
          {reported && <Text style={styles.reportedTag}>신고됨</Text>}
        </View>
        <Text style={styles.date}>{formatDate(item.called_at)}</Text>
      </View>

      {item.location && <Text style={styles.location}>{item.location}</Text>}

      {item.recording_url && (
        <TouchableOpacity
          style={[styles.recordingBtn, playingId === item.id && styles.recordingBtnActive]}
          onPress={() => handlePlayRecording(item.id)}
          activeOpacity={0.7}
        >
          <Text style={[styles.recordingBtnText, playingId === item.id && styles.recordingBtnTextActive]}>
            {playingId === item.id ? '정지' : '녹음 듣기'}
          </Text>
          {item.recording_duration != null && (
            <Text style={[styles.recordingDuration, playingId === item.id && styles.recordingDurationActive]}>
              {formatDuration(item.recording_duration)}
            </Text>
          )}
        </TouchableOpacity>
      )}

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
        <TouchableOpacity
          style={styles.inlineBtn}
          onPress={() => handleReport(item)}
        >
          <Text style={styles.inlineBtnDangerText}>신고</Text>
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
  };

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

      {/* Report Modal */}
      <Modal visible={reportTarget !== null} transparent animationType="fade">
        <Pressable style={styles.reportOverlay} onPress={() => setReportTarget(null)}>
          <Pressable style={styles.reportSheet} onPress={() => {}}>
            <Text style={styles.reportTitle}>신고하기</Text>
            <Text style={styles.reportSubtitle}>신고 사유를 선택해주세요</Text>
            {REPORT_REASONS.map((reason) => (
              <TouchableOpacity
                key={reason}
                style={[styles.reportOption, reportReason === reason && styles.reportOptionActive]}
                onPress={() => setReportReason(reason)}
                activeOpacity={0.7}
              >
                <View style={[styles.reportRadio, reportReason === reason && styles.reportRadioActive]}>
                  {reportReason === reason && <View style={styles.reportRadioDot} />}
                </View>
                <Text style={[styles.reportOptionText, reportReason === reason && styles.reportOptionTextActive]}>{reason}</Text>
              </TouchableOpacity>
            ))}
            {reportReason === '기타' && (
              <TextInput
                style={styles.reportInput}
                placeholder="신고 사유를 입력해주세요"
                placeholderTextColor="#bbb"
                value={reportCustom}
                onChangeText={setReportCustom}
                multiline
                autoFocus
              />
            )}
            <View style={styles.reportActions}>
              <TouchableOpacity style={styles.reportCancel} onPress={() => setReportTarget(null)}>
                <Text style={styles.reportCancelText}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.reportSubmit, !reportReason && { opacity: 0.4 }]}
                onPress={submitReport}
                disabled={!reportReason}
              >
                <Text style={styles.reportSubmitText}>신고하기</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingTop: 12 },

  card: { backgroundColor: '#fff', borderRadius: 10, padding: 16, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  callerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  callerNumber: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
  qrTag: {
    fontSize: 11, color: '#1a73e8', fontWeight: '600',
    backgroundColor: '#e8f0fe', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: 'hidden',
  },
  blockedTag: {
    fontSize: 11, color: '#dc2626', fontWeight: '600',
    backgroundColor: '#fef2f2', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: 'hidden',
  },
  reportedTag: {
    fontSize: 11, color: '#b45309', fontWeight: '600',
    backgroundColor: '#fffbeb', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: 'hidden',
  },
  date: { fontSize: 12, color: '#c0c0c0', marginTop: 2 },
  location: { fontSize: 13, color: '#888', marginBottom: 6 },

  recordingBtn: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f7ff',
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, marginTop: 10, gap: 8,
  },
  recordingBtnActive: { backgroundColor: '#1a73e8' },
  recordingBtnText: { fontSize: 13, fontWeight: '600', color: '#1a73e8' },
  recordingBtnTextActive: { color: '#fff' },
  recordingDuration: { fontSize: 12, color: '#999' },
  recordingDurationActive: { color: 'rgba(255,255,255,0.7)' },

  imageScroll: { marginTop: 10, marginBottom: 4 },
  thumbnail: { width: 64, height: 64, borderRadius: 8, marginRight: 6 },

  inlineActions: { flexDirection: 'row', gap: 6, marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#f0f0f0' },
  inlineBtn: { backgroundColor: '#f7f7f8', paddingVertical: 7, paddingHorizontal: 14, borderRadius: 8 },
  inlineBtnText: { fontSize: 13, color: '#1a73e8', fontWeight: '600' },
  inlineBtnDanger: { backgroundColor: '#fef2f2', paddingVertical: 7, paddingHorizontal: 14, borderRadius: 8 },
  inlineBtnDangerText: { fontSize: 13, color: '#dc2626', fontWeight: '600' },

  memoBox: {
    backgroundColor: '#f7f7f8', padding: 12, borderRadius: 8, marginTop: 10,
  },
  memoText: { fontSize: 14, color: '#444', lineHeight: 20 },
  memoEdit: { marginTop: 10 },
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

  filterBar: { flexGrow: 0, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e8e8e8' },
  filterTab: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 8, backgroundColor: '#f2f2f7', marginRight: 8 },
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

  // Report modal
  reportOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  reportSheet: {
    backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16,
    padding: 24, paddingBottom: 40,
  },
  reportTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  reportSubtitle: { fontSize: 13, color: '#999', marginBottom: 16 },
  reportOption: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#f0f0f0',
  },
  reportOptionActive: { backgroundColor: '#f7f9ff' },
  reportRadio: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 1.5,
    borderColor: '#ddd', alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  reportRadioActive: { borderColor: '#1a73e8' },
  reportRadioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#1a73e8' },
  reportOptionText: { fontSize: 15, color: '#444' },
  reportOptionTextActive: { color: '#1a1a1a', fontWeight: '600' },
  reportInput: {
    backgroundColor: '#f7f7f8', borderRadius: 8, padding: 12, fontSize: 14,
    color: '#333', minHeight: 56, borderWidth: 1, borderColor: '#eee',
    textAlignVertical: 'top', marginTop: 10,
  },
  reportActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  reportCancel: {
    flex: 1, paddingVertical: 14, borderRadius: 10,
    backgroundColor: '#f5f5f5', alignItems: 'center',
  },
  reportCancelText: { fontSize: 15, fontWeight: '600', color: '#666' },
  reportSubmit: {
    flex: 1, paddingVertical: 14, borderRadius: 10,
    backgroundColor: '#dc2626', alignItems: 'center',
  },
  reportSubmitText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { getSubscriptionStatus, getProfile, updateRetention, deleteAccount } from '../services/api';

export default function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { signOut } = useAuth();
  const [subscription, setSubscription] = useState<any>(null);
  const [retentionMonths, setRetentionMonths] = useState<number>(6);

  useEffect(() => {
    getSubscriptionStatus()
      .then((data) => setSubscription(data.subscription))
      .catch(console.error);
    getProfile()
      .then((data) => setRetentionMonths(data.user.retention_months))
      .catch(console.error);
  }, []);

  const handleRetentionChange = async (months: number) => {
    try {
      await updateRetention(months);
      setRetentionMonths(months);
    } catch (err) {
      Alert.alert('오류', '보관 기간 변경에 실패했습니다.');
    }
  };

  const handleLogout = () => {
    Alert.alert('로그아웃', '정말 로그아웃 하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: signOut },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      '계정 삭제',
      '정말 탈퇴하시겠습니까?\n모든 데이터(QR 코드, 통화 기록, 메모, 사진)가 즉시 삭제되며 복구할 수 없습니다.\n\n구독 해지는 기기 설정 > 구독에서 별도로 진행해야 합니다.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '탈퇴하기',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount();
              signOut();
            } catch (err) {
              Alert.alert('오류', '계정 삭제에 실패했습니다.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>구독 정보</Text>
        <View style={styles.row}>
          <Text style={styles.label}>상태</Text>
          <View style={[
            styles.statusBadge,
            { backgroundColor: subscription?.status === 'active' ? '#ecfdf5' : '#fef2f2' }
          ]}>
            <Text style={{
              fontSize: 13, fontWeight: '700',
              color: subscription?.status === 'active' ? '#059669' : '#dc2626',
            }}>
              {subscription?.status === 'active' ? '구독 중' : '미구독'}
            </Text>
          </View>
        </View>
        {subscription?.expires_at && (
          <View style={styles.row}>
            <Text style={styles.label}>만료일</Text>
            <Text style={styles.value}>{new Date(subscription.expires_at).toLocaleDateString('ko-KR')}</Text>
          </View>
        )}
        <View style={[styles.row, styles.rowLast]}>
          <Text style={styles.label}>요금</Text>
          <Text style={styles.value}>$1.99/월</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>설정</Text>
        <View style={[styles.row, styles.rowLast]}>
          <Text style={styles.label}>번호 보관 기간</Text>
          <View style={styles.retentionToggle}>
            <TouchableOpacity
              style={[styles.retentionOption, retentionMonths === 6 && styles.retentionActive]}
              onPress={() => handleRetentionChange(6)}
              activeOpacity={0.7}
            >
              <Text style={[styles.retentionText, retentionMonths === 6 && styles.retentionTextActive]}>
                6개월
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.retentionOption, retentionMonths === 12 && styles.retentionActive]}
              onPress={() => handleRetentionChange(12)}
              activeOpacity={0.7}
            >
              <Text style={[styles.retentionText, retentionMonths === 12 && styles.retentionTextActive]}>
                12개월
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>약관 및 정책</Text>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('Terms')}
          activeOpacity={0.6}
        >
          <Text style={styles.linkLabel}>이용약관</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.row, styles.rowLast]}
          onPress={() => navigation.navigate('PrivacyPolicy')}
          activeOpacity={0.6}
        >
          <Text style={styles.linkLabel}>개인정보처리방침</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>앱 정보</Text>
        <View style={[styles.row, styles.rowLast]}>
          <Text style={styles.label}>버전</Text>
          <Text style={styles.value}>1.0.0</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.7}>
        <Text style={styles.logoutText}>로그아웃</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount} activeOpacity={0.7}>
        <Text style={styles.deleteText}>계정 삭제</Text>
      </TouchableOpacity>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const SHADOW = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
  android: { elevation: 2 },
}) as object;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16 },

  section: { backgroundColor: '#fff', borderRadius: 12, padding: 18, marginBottom: 12, ...SHADOW },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1a1a1a', marginBottom: 14 },

  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f5f5f5',
  },
  rowLast: { borderBottomWidth: 0 },
  label: { fontSize: 14, color: '#888' },
  linkLabel: { fontSize: 14, color: '#1a1a1a' },
  arrow: { fontSize: 18, color: '#ccc', fontWeight: '300' },
  value: { fontSize: 14, fontWeight: '600', color: '#1a1a1a' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },

  retentionToggle: { flexDirection: 'row', backgroundColor: '#f5f5f5', borderRadius: 8, padding: 2 },
  retentionOption: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6 },
  retentionActive: { backgroundColor: '#1a73e8' },
  retentionText: { fontSize: 13, fontWeight: '600', color: '#888' },
  retentionTextActive: { color: '#fff' },

  logoutButton: {
    backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center',
    marginTop: 8, borderWidth: 1, borderColor: '#fee2e2', ...SHADOW,
  },
  logoutText: { color: '#dc2626', fontSize: 15, fontWeight: '700' },

  deleteButton: {
    padding: 16, alignItems: 'center', marginTop: 12,
  },
  deleteText: { color: '#999', fontSize: 13 },
});

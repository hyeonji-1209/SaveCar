import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { getSubscriptionStatus, deleteAccount } from '../services/api';

export default function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { signOut } = useAuth();
  const [subscription, setSubscription] = useState<any>(null);

  useEffect(() => {
    getSubscriptionStatus()
      .then((data) => setSubscription(data.subscription))
      .catch(console.error);
  }, []);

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
      <Text style={styles.sectionTitle}>결제 정보</Text>
      <View style={styles.section}>
        {subscription?.expires_at && (
          <View style={styles.row}>
            <Text style={styles.label}>다음 결제일</Text>
            <Text style={styles.value}>{new Date(subscription.expires_at).toLocaleDateString('ko-KR')}</Text>
          </View>
        )}
        <TouchableOpacity
          style={[styles.row, styles.rowLast]}
          onPress={() => {
            const url = Platform.OS === 'ios'
              ? 'https://apps.apple.com/account/subscriptions'
              : 'https://play.google.com/store/account/subscriptions';
            Linking.openURL(url);
          }}
          activeOpacity={0.6}
        >
          <View>
            <Text style={styles.label}>구독 해지</Text>
            <Text style={styles.hint}>앱 삭제만으로는 구독이 해지되지 않습니다</Text>
            <Text style={styles.hint}>
              {Platform.OS === 'ios'
                ? '설정 > 구독에서 직접 취소해주세요'
                : '플레이스토어 > 결제 및 구독에서 직접 취소해주세요'}
            </Text>
          </View>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>전용 태그</Text>
      <View style={styles.section}>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('StickerOrder')}
          activeOpacity={0.6}
        >
          <Text style={styles.linkLabel}>태그 주문하기</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.row, styles.rowLast]}
          onPress={() => navigation.navigate('StickerOrders')}
          activeOpacity={0.6}
        >
          <Text style={styles.linkLabel}>주문 내역</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>약관 및 정책</Text>
      <View style={styles.section}>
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

      <Text style={styles.sectionTitle}>고객지원</Text>
      <View style={styles.section}>
        <TouchableOpacity
          style={[styles.row, styles.rowLast]}
          onPress={() => Linking.openURL('mailto:cubby9739@gmail.com?subject=' + encodeURIComponent('[QRing] 문의하기'))}
          activeOpacity={0.6}
        >
          <Text style={styles.linkLabel}>관리자에게 문의하기</Text>
          <Text style={styles.arrow}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>앱 정보</Text>
      <View style={styles.section}>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5', padding: 16, paddingTop: 8 },

  section: { backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 4, marginBottom: 14 },
  sectionTitle: { fontSize: 13, fontWeight: '600', color: '#999', marginBottom: 6, marginTop: 12, marginLeft: 4 },

  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#f0f0f0',
  },
  rowLast: { borderBottomWidth: 0 },
  label: { fontSize: 15, color: '#333' },
  hint: { fontSize: 11, color: '#bbb', marginTop: 2 },
  linkLabel: { fontSize: 15, color: '#333' },
  arrow: { fontSize: 20, color: '#d0d0d0', fontWeight: '300' },
  value: { fontSize: 15, fontWeight: '600', color: '#1a1a1a' },
  logoutButton: {
    backgroundColor: '#fff', borderRadius: 10, padding: 16, alignItems: 'center',
    marginTop: 4,
  },
  logoutText: { color: '#dc2626', fontSize: 15, fontWeight: '600' },

  deleteButton: {
    padding: 16, alignItems: 'center', marginTop: 8,
  },
  deleteText: { color: '#bbb', fontSize: 13 },
});

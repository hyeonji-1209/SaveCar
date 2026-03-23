import React from 'react';
import { ScrollView, Text, View, StyleSheet, Platform } from 'react-native';

export default function TermsScreen() {
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>이용약관</Text>
      <Text style={styles.date}>시행일: 2026년 3월 1일</Text>

      <Text style={styles.heading}>제1조 (목적)</Text>
      <Text style={styles.body}>
        본 약관은 QRing(이하 "서비스")의 이용 조건 및 절차, 이용자와 서비스 간의 권리·의무를 규정함을 목적으로 합니다.
      </Text>

      <Text style={styles.heading}>제2조 (서비스 내용)</Text>
      <Text style={styles.body}>
        - 차량용 QR 코드 생성 및 안심번호 연결{'\n'}
        - 안심번호를 통한 전화 포워딩{'\n'}
        - 통화 이력 조회, 메모 및 사진 첨부{'\n'}
        - 스팸 발신자 차단{'\n'}
        - QR 전용 태그 주문 및 배송
      </Text>

      <Text style={styles.heading}>제3조 (이용 요금)</Text>
      <Text style={styles.body}>
        - 서비스 이용료: 월 $1.99 (자동 갱신){'\n'}
        - 결제는 {Platform.OS === 'ios' ? 'Apple App Store' : 'Google Play'}를 통해 처리됩니다.{'\n'}
        - 구독은 현재 결제 기간 종료 최소 24시간 전에 자동 갱신이 해제되지 않으면 자동으로 갱신됩니다.{'\n'}
        - 구독 관리 및 해지는 기기의 설정 > 구독에서 가능합니다.{'\n'}
        - 태그 주문은 인앱 결제로 처리되며, 첫 1개는 무료로 제공됩니다.
      </Text>

      <Text style={styles.heading}>제4조 (이용자의 의무)</Text>
      <Text style={styles.body}>
        - 타인의 개인정보를 도용하여 서비스를 이용할 수 없습니다.{'\n'}
        - 서비스를 불법적인 목적으로 사용할 수 없습니다.{'\n'}
        - QR 코드를 악의적으로 배포하거나 위조할 수 없습니다.
      </Text>

      <Text style={styles.heading}>제5조 (서비스 중단)</Text>
      <Text style={styles.body}>
        서비스는 시스템 점검, 천재지변, 기타 불가항력적 사유로 인해 일시적으로 중단될 수 있으며, 이 경우 사전 공지를 원칙으로 합니다.
      </Text>

      <Text style={styles.heading}>제6조 (계정 탈퇴)</Text>
      <Text style={styles.body}>
        - 이용자는 언제든지 앱 내 설정에서 계정을 삭제할 수 있습니다.{'\n'}
        - 탈퇴 시 모든 개인정보, 통화 기록, QR 코드가 즉시 삭제되며 복구할 수 없습니다.{'\n'}
        - 구독 해지는 별도로 기기 설정에서 진행해야 합니다.
      </Text>

      <Text style={styles.heading}>제7조 (태그 주문)</Text>
      <Text style={styles.body}>
        - 주문한 태그는 접수 후 3~5일 내에 배송됩니다.{'\n'}
        - 태그 결제 후 제작이 시작된 주문은 취소/환불이 불가합니다.{'\n'}
        - 배송 중 분실 또는 파손 시 재배송을 요청할 수 있습니다.
      </Text>

      <Text style={styles.heading}>제8조 (면책)</Text>
      <Text style={styles.body}>
        - 서비스는 통신사 또는 Twilio의 장애로 인한 전화 연결 실패에 대해 책임지지 않습니다.{'\n'}
        - 이용자가 QR 코드를 분실하거나 유출하여 발생하는 문제에 대해 책임지지 않습니다.
      </Text>

      <Text style={styles.footer}>
        본 약관은 2026년 3월 1일부터 적용됩니다.
      </Text>
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  title: { fontSize: 20, fontWeight: '700', color: '#1a1a1a', marginBottom: 4 },
  date: { fontSize: 13, color: '#999', marginBottom: 24 },
  heading: { fontSize: 15, fontWeight: '700', color: '#1a1a1a', marginTop: 20, marginBottom: 8 },
  body: { fontSize: 14, color: '#444', lineHeight: 22 },
  footer: { fontSize: 13, color: '#999', marginTop: 32, marginBottom: 40, textAlign: 'center' },
});

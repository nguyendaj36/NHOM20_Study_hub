import React, { useState, useEffect } from 'react';
import { 
  View, Text, ScrollView, TouchableOpacity, Modal, 
  TextInput, FlatList, Alert, ActivityIndicator, StyleSheet, Dimensions 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LineChart, BarChart } from 'react-native-chart-kit'; 

// SỬ DỤNG ALIAS @ ĐỂ ĐẢM BẢO IMPORT CHUẨN XÁC 100% NHƯ BÊN LOGIN
import { lecturerApi } from '@/api/courseApi'; 
import apiClient from '@/api/apiClient'; 
import { useAuth } from '@/context/AuthContext'; 

const { width } = Dimensions.get('window');

export default function StatisticsScreen() {
  const router = useRouter();
  const { user } = useAuth(); 
  const currentUserId = user?.id || user?._id;

  // States Thống kê
  const [dailyData, setDailyData] = useState([]);
  const [statusData, setStatusData] = useState([]);
  const [monthlyRevenue, setMonthlyRevenue] = useState([]);
  const [summary, setSummary] = useState({ total_students: 0, total_revenue: 0 });
  const [isLoading, setIsLoading] = useState(true);

  // States Cài đặt / Thanh toán
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [activeSettingTab, setActiveSettingTab] = useState('bank'); 
  const [bankInfo, setBankInfo] = useState(null);
  const [withdrawalStatus, setWithdrawalStatus] = useState('idle');
  const [bankForm, setBankForm] = useState({ bankName: 'Vietcombank', accountName: '', accountNumber: '' });
  const [payoutHistory, setPayoutHistory] = useState([]);
  const [totalWithdrawn, setTotalWithdrawn] = useState(0);

  // States Học viên
  const [showStudentsModal, setShowStudentsModal] = useState(false);
  const [studentsList, setStudentsList] = useState([]);
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [realTotalStudents, setRealTotalStudents] = useState(0);

  useEffect(() => {
    fetchStatistics();
    if (currentUserId) {
      fetchPayoutHistory();
      checkBankInformation();
      fetchMyStudents();
    }
  }, [currentUserId]);

  // ================= API CALLS =================
  const fetchStatistics = async () => {
    try {
      setIsLoading(true);
      const response = await lecturerApi.getStatistics();
      const stats = response.data.data || {};
      
      setSummary(stats.summary || { total_students: 0, total_revenue: 0 });

      // Format dữ liệu cho BarChart 
      const processedDaily = (stats.daily_published || []).map(item => {
        const [year, month, day] = (item.date || '').split('-');
        return { label: `${day}/${month}`, value: item.total || 0 };
      });
      setDailyData(processedDaily);

      // Format dữ liệu Status
      setStatusData([
        { label: 'Nháp', value: stats.status_counts?.DRAFT || 0 },
        { label: 'Live', value: stats.status_counts?.PUBLISHED || 0 },
        { label: 'Thu hồi', value: stats.status_counts?.UNPUBLISHED || 0 }
      ]);

      // Format dữ liệu LineChart doanh thu
      const processedRevenue = (stats.monthly_revenue || []).map(item => ({
         label: item.month,
         value: Number(item.revenue) || 0
      }));
      setMonthlyRevenue(processedRevenue);
    } catch (error) {
      console.error("Lỗi thống kê:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMyStudents = async () => {
    try {
      setIsLoadingStudents(true);
      const response = await apiClient.get(`/lecturer/my-students?user_id=${currentUserId}`);
      if (response.data.success) {
        setStudentsList(response.data.data || []);
        setRealTotalStudents((response.data.data || []).length);
      }
    } catch (error) {
      console.error("Lỗi tải học viên", error);
    } finally {
      setIsLoadingStudents(false);
    }
  };

  const fetchPayoutHistory = async () => {
    try {
      const response = await apiClient.get(`/my-payouts?user_id=${currentUserId}`);
      if (response.data.success) {
        const payouts = response.data.payouts || [];
        setPayoutHistory(payouts);
        
        let withdrawn = 0;
        let hasPending = false;
        payouts.forEach(p => {
            if (p.status === 'completed') withdrawn += Number(p.amount) || 0;
            if (p.status === 'pending') hasPending = true;
        });
        setTotalWithdrawn(withdrawn);
        setWithdrawalStatus(hasPending ? 'pending' : 'idle'); 
      }
    } catch (error) {
      console.error("Lỗi lấy lịch sử rút tiền", error);
    }
  };

  const checkBankInformation = async () => {
    try {
      const response = await apiClient.get(`/get-bank-info?user_id=${currentUserId}`);
      if (response.data.success && response.data.bankInfo) {
          setBankInfo(response.data.bankInfo);
          setBankForm(response.data.bankInfo);
      }
    } catch (error) {
      console.error("Lỗi lấy thông tin NH", error);
    }
  };

  // ================= HANDLERS =================
  const handleSaveBankInfo = async () => {
    if(!bankForm.bankName || !bankForm.accountName || !bankForm.accountNumber) {
        Alert.alert('Thiếu thông tin', 'Vui lòng điền đầy đủ các trường!');
        return;
    }
    try {
        const response = await apiClient.post('/update-bank-info', {
            user_id: currentUserId,
            bank_name: bankForm.bankName,
            account_name: (bankForm.accountName || '').toUpperCase(),
            account_number: bankForm.accountNumber
        });
        if (response.data.success) {
            setBankInfo(bankForm);
            Alert.alert('Thành công', 'Đã lưu thông tin ngân hàng!');
        } else {
            Alert.alert('Lỗi', response.data.message);
        }
    } catch (error) {
        Alert.alert('Lỗi mạng', 'Không thể kết nối đến máy chủ');
    }
  };

  // Tính toán doanh thu và số dư (An toàn chống lỗi NaN)
  const totalRevenue = Number(summary?.total_revenue) || 0;
  const totalEarned = totalRevenue * 0.6;
  const walletBalance = Math.max(0, totalEarned - totalWithdrawn);

  const handleWithdrawRequest = () => {
    // Nếu ví 0đ thì báo lỗi thẳng lên màn hình chứ không ẩn nút nữa
    if (walletBalance <= 0) {
        Alert.alert('Không đủ số dư', 'Ví của bạn hiện không có số dư khả dụng để rút!');
        return;
    }

    if (!bankInfo) {
        Alert.alert('Chưa có tài khoản', 'Vui lòng cài đặt tài khoản ngân hàng trước.');
        setShowSettingsModal(true);
        setActiveSettingTab('bank');
        return;
    }
    
    Alert.alert(
      'Xác nhận rút tiền?',
      `Rút ${walletBalance.toLocaleString('vi-VN')} đ về ${bankInfo.bankName}?`,
      [
        { text: 'Hủy bỏ', style: 'cancel' },
        { 
          text: 'Gửi yêu cầu', 
          onPress: async () => {
            try {
                const response = await apiClient.post('/request-payout', { 
                  amount: walletBalance, bankInfo, user_id: currentUserId 
                });
                if (response.data.status === 'success') {
                    Alert.alert('Thành công', 'Yêu cầu đang chờ duyệt.');
                    fetchPayoutHistory(); 
                } else {
                    Alert.alert('Lỗi', response.data.message || 'Không thể gửi yêu cầu');
                }
            } catch (error) {
                Alert.alert('Lỗi mạng', 'Không thể kết nối');
            }
          }
        }
      ]
    );
  };

  const handleCancelRequest = () => {
      Alert.alert(
        'Hủy yêu cầu?',
        'Chắc chắn muốn hủy yêu cầu rút tiền đang chờ duyệt?',
        [
          { text: 'Không', style: 'cancel' },
          { 
            text: 'Có, hủy', 
            style: 'destructive',
            onPress: async () => {
              try {
                  const response = await apiClient.post('/cancel-payout', { user_id: currentUserId });
                  if (response.data.success) {
                      Alert.alert('Đã hủy', 'Yêu cầu đã bị hủy.');
                      fetchPayoutHistory();
                  }
              } catch (error) {
                  Alert.alert('Lỗi mạng', 'Không thể kết nối');
              }
            }
          }
        ]
      );
  };

  // ================= RENDER HELPERS =================
  const renderStudentItem = ({ item }) => (
    <View style={styles.studentItem}>
      <View style={{ flex: 1 }}>
        <Text style={styles.studentName}>{item.student_name}</Text>
        <Text style={styles.studentEmail}>{item.student_email}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', maxWidth: '40%' }}>
        <View style={styles.courseTag}>
          <Text style={styles.courseTagText} numberOfLines={1}>{item.course_name}</Text>
        </View>
        <Text style={styles.dateText}>
          {new Date(item.enrolled_at).toLocaleDateString('vi-VN')}
        </Text>
      </View>
    </View>
  );

  const chartConfig = {
    backgroundGradientFrom: "#fff",
    backgroundGradientTo: "#fff",
    color: (opacity = 1) => `rgba(79, 70, 229, ${opacity})`, 
    strokeWidth: 2, 
    barPercentage: 0.5,
    decimalPlaces: 0,
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' }}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 15 }}>
          <Ionicons name="arrow-back" size={24} color="#1E293B" />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Thống kê tổng quan</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* === KPI CARDS === */}
        <View style={styles.kpiGrid}>
          {/* Học viên */}
          <TouchableOpacity style={styles.kpiCard} onPress={() => setShowStudentsModal(true)}>
            <View style={[styles.iconBox, { backgroundColor: '#EEF2FF' }]}>
              <Text style={{ fontSize: 24 }}>👨‍🎓</Text>
            </View>
            <View style={styles.kpiInfo}>
              <Text style={styles.kpiLabel}>Tổng học viên</Text>
              <Text style={styles.kpiValue}>{realTotalStudents}</Text>
              <Text style={styles.kpiHint}>Bấm xem danh sách</Text>
            </View>
          </TouchableOpacity>

          {/* Doanh thu */}
          <View style={[styles.kpiCard, { backgroundColor: '#10B981', borderColor: '#10B981' }]}>
            <View style={[styles.iconBox, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
              <Text style={{ fontSize: 24 }}>💰</Text>
            </View>
            <View style={styles.kpiInfo}>
              <Text style={[styles.kpiLabel, { color: '#D1FAE5' }]}>Tổng doanh thu</Text>
              <Text style={[styles.kpiValue, { color: '#FFF' }]}>{totalEarned.toLocaleString('vi-VN')} đ</Text>
            </View>
          </View>

          {/* Ví (ĐÃ CHỈNH SỬA LẠI NÚT RÚT TIỀN) */}
          <View style={[styles.kpiCard, { borderColor: '#F59E0B', borderLeftWidth: 4, flexDirection: 'column', alignItems: 'stretch' }]}>
            <View style={styles.walletHeader}>
              <View>
                <Text style={styles.kpiLabel}>Số dư ví khả dụng</Text>
                <Text style={styles.kpiValue}>{walletBalance.toLocaleString('vi-VN')} đ</Text>
              </View>
              <TouchableOpacity onPress={() => setShowSettingsModal(true)} style={styles.settingsBtn}>
                <Ionicons name="settings-outline" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            
            {withdrawalStatus === 'pending' ? (
               <View style={{ marginTop: 15, gap: 8 }}>
                 <View style={styles.pendingAlert}>
                    <Ionicons name="time-outline" size={16} color="#B45309" />
                    <Text style={styles.pendingText}>Đang chờ Admin duyệt...</Text>
                 </View>
                 <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelRequest}>
                   <Text style={styles.cancelBtnText}>❌ Hủy yêu cầu rút</Text>
                 </TouchableOpacity>
               </View>
            ) : (
               <TouchableOpacity 
                  style={styles.withdrawBtn} 
                  onPress={handleWithdrawRequest}
               >
                 <Text style={styles.withdrawBtnText}>
                   💸 Yêu cầu rút tiền
                 </Text>
               </TouchableOpacity>
            )}
          </View>
        </View>

        {/* === CHARTS === */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Dòng tiền theo tháng</Text>
          {monthlyRevenue.length > 0 ? (
            <LineChart
              data={{
                labels: monthlyRevenue.map(d => d.label),
                datasets: [{ data: monthlyRevenue.map(d => d.value) }]
              }}
              width={width - 60} 
              height={220}
              yAxisSuffix="đ"
              chartConfig={{...chartConfig, color: () => '#10B981'}}
              bezier
              style={{ marginVertical: 8, borderRadius: 16 }}
            />
          ) : (
            <View style={styles.emptyChart}><Text style={styles.emptyText}>Chưa có dữ liệu</Text></View>
          )}
        </View>

        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Trạng thái khóa học</Text>
          {statusData.some(d => d.value > 0) ? (
            <BarChart
              data={{
                labels: statusData.map(d => d.label),
                datasets: [{ data: statusData.map(d => d.value) }]
              }}
              width={width - 60}
              height={220}
              chartConfig={{...chartConfig, color: () => '#F59E0B'}}
              style={{ marginVertical: 8, borderRadius: 16 }}
              showValuesOnTopOfBars
            />
          ) : (
             <View style={styles.emptyChart}><Text style={styles.emptyText}>Chưa có dữ liệu</Text></View>
          )}
        </View>

      </ScrollView>

      {/* ================= MODAL CÀI ĐẶT THANH TOÁN ================= */}
      <Modal visible={showSettingsModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Ví & Cài đặt</Text>
            <TouchableOpacity onPress={() => setShowSettingsModal(false)}>
              <Ionicons name="close-circle" size={28} color="#94A3B8" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.tabRow}>
            <TouchableOpacity onPress={() => setActiveSettingTab('bank')} style={[styles.tabBtn, activeSettingTab === 'bank' && styles.tabActive]}>
              <Text style={[styles.tabText, activeSettingTab === 'bank' && styles.tabTextActive]}>Tài khoản</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setActiveSettingTab('history')} style={[styles.tabBtn, activeSettingTab === 'history' && styles.tabActive]}>
              <Text style={[styles.tabText, activeSettingTab === 'history' && styles.tabTextActive]}>Lịch sử</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalBody}>
            {activeSettingTab === 'bank' ? (
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Tên Ngân hàng</Text>
                <TextInput style={styles.input} value={bankForm.bankName} onChangeText={t => setBankForm({...bankForm, bankName: t})} placeholder="VD: Vietcombank" />
                
                <Text style={styles.inputLabel}>Chủ tài khoản (In hoa không dấu)</Text>
                <TextInput style={styles.input} value={bankForm.accountName} onChangeText={t => setBankForm({...bankForm, accountName: t})} placeholder="NGUYEN VAN A" autoCapitalize="characters" />
                
                <Text style={styles.inputLabel}>Số tài khoản</Text>
                <TextInput style={styles.input} value={bankForm.accountNumber} onChangeText={t => setBankForm({...bankForm, accountNumber: t})} placeholder="Nhập số tài khoản" keyboardType="numeric" />
                
                <TouchableOpacity style={styles.submitBtn} onPress={handleSaveBankInfo}>
                  <Text style={styles.submitBtnText}>Lưu thông tin</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                {payoutHistory.length > 0 ? (
                  payoutHistory.map((item, idx) => (
                    <View key={idx} style={styles.historyItem}>
                      <View>
                        <Text style={styles.historyAmount}>{Number(item.amount).toLocaleString('vi-VN')} đ</Text>
                        <Text style={styles.historyDate}>{new Date(item.created_at).toLocaleString('vi-VN')}</Text>
                      </View>
                      <View style={[styles.statusBadge, item.status === 'completed' ? {backgroundColor: '#D1FAE5'} : {backgroundColor: '#FEF3C7'}]}>
                        <Text style={[styles.statusText, item.status === 'completed' ? {color: '#047857'} : {color: '#B45309'}]}>
                          {item.status === 'completed' ? 'Đã nhận' : 'Chờ duyệt'}
                        </Text>
                      </View>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyText}>Chưa có giao dịch nào.</Text>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* ================= MODAL DANH SÁCH HỌC VIÊN ================= */}
      <Modal visible={showStudentsModal} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>Danh sách học viên</Text>
              <Text style={{color: '#64748B', fontSize: 12}}>Tổng: {studentsList.length} người</Text>
            </View>
            <TouchableOpacity onPress={() => setShowStudentsModal(false)}>
              <Ionicons name="close-circle" size={28} color="#94A3B8" />
            </TouchableOpacity>
          </View>
          
          <View style={{ paddingHorizontal: 20, paddingBottom: 10 }}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={20} color="#94A3B8" style={{marginLeft: 10}} />
              <TextInput 
                style={styles.searchInput} 
                placeholder="Tìm tên, email..." 
                value={studentSearchTerm}
                onChangeText={setStudentSearchTerm}
              />
            </View>
          </View>

          {isLoadingStudents ? (
             <ActivityIndicator size="large" color="#4F46E5" style={{ marginTop: 50 }} />
          ) : (
            <FlatList
              data={studentsList.filter(s => 
                (s.student_name || '').toLowerCase().includes(studentSearchTerm.toLowerCase()) || 
                (s.student_email || '').toLowerCase().includes(studentSearchTerm.toLowerCase())
              )}
              keyExtractor={(item, index) => index.toString()}
              renderItem={renderStudentItem}
              contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30 }}
              ListEmptyComponent={<Text style={[styles.emptyText, {marginTop: 40}]}>Không tìm thấy học viên.</Text>}
            />
          )}
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#1E293B' },
  scrollContent: { padding: 20, paddingBottom: 50 },
  
  kpiGrid: { gap: 15, marginBottom: 25 },
  kpiCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2 },
  iconBox: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginRight: 15, padding: 10 },
  kpiInfo: { flex: 1 },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', textTransform: 'uppercase', marginBottom: 4 },
  kpiValue: { fontSize: 22, fontWeight: '900', color: '#0F172A' },
  kpiHint: { fontSize: 10, color: '#4F46E5', fontWeight: 'bold', marginTop: 4 },
  
  walletHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%' },
  settingsBtn: { padding: 6, backgroundColor: '#F1F5F9', borderRadius: 20 },
  
  // Nâng cấp giao diện nút rút tiền
  withdrawBtn: { marginTop: 15, backgroundColor: '#F59E0B', paddingVertical: 12, borderRadius: 10, alignItems: 'center', shadowColor: '#F59E0B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  withdrawBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
  
  pendingAlert: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FEF3C7', paddingVertical: 10, borderRadius: 10, gap: 6 },
  pendingText: { fontSize: 13, color: '#B45309', fontWeight: 'bold' },
  cancelBtn: { backgroundColor: '#FEE2E2', paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  cancelBtnText: { color: '#DC2626', fontWeight: 'bold', fontSize: 13 },

  chartCard: { backgroundColor: 'white', padding: 15, borderRadius: 20, marginBottom: 20, borderWidth: 1, borderColor: '#F1F5F9' },
  chartTitle: { fontSize: 16, fontWeight: 'bold', color: '#1E293B', marginBottom: 15 },
  emptyChart: { height: 220, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: '#CBD5E1', borderRadius: 10 },
  emptyText: { color: '#94A3B8', fontStyle: 'italic', textAlign: 'center' },

  modalContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  modalTitle: { fontSize: 20, fontWeight: '900', color: '#1E293B' },
  tabRow: { flexDirection: 'row', backgroundColor: 'white', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  tabBtn: { paddingVertical: 15, marginRight: 20, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#4F46E5' },
  tabText: { fontWeight: 'bold', color: '#64748B' },
  tabTextActive: { color: '#4F46E5' },
  modalBody: { padding: 20 },
  
  formGroup: { gap: 15 },
  inputLabel: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginBottom: -10 },
  input: { backgroundColor: 'white', borderWidth: 1, borderColor: '#CBD5E1', padding: 15, borderRadius: 12, fontSize: 15 },
  submitBtn: { backgroundColor: '#4F46E5', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  submitBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },

  historyItem: { backgroundColor: 'white', padding: 15, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  historyAmount: { fontSize: 16, fontWeight: 'bold', color: '#1E293B' },
  historyDate: { fontSize: 12, color: '#64748B', marginTop: 4 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 10, fontWeight: 'bold' },

  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, overflow: 'hidden' },
  searchInput: { flex: 1, padding: 12, fontSize: 14 },
  
  studentItem: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: 'white', padding: 15, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  studentName: { fontSize: 15, fontWeight: 'bold', color: '#1E293B' },
  studentEmail: { fontSize: 12, color: '#64748B', marginTop: 4 },
  courseTag: { backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, alignSelf: 'flex-end' },
  courseTagText: { color: '#4F46E5', fontSize: 10, fontWeight: 'bold' },
  dateText: { fontSize: 11, color: '#94A3B8', marginTop: 6, textAlign: 'right' }
});
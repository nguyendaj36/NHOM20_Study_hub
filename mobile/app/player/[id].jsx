import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, Text, ScrollView, TouchableOpacity, Image, 
  Alert, Modal, StyleSheet, Dimensions, ActivityIndicator,
  useColorScheme 
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { studentApi } from '@/api/courseApi';
import YoutubePlayer from 'react-native-youtube-iframe';
import { Video, ResizeMode } from 'expo-av';
import { BASE_URL } from '@/api/apiClient'; 

const { width } = Dimensions.get('window');

export default function CoursePlayerScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();

  // MỚI: Tự động lấy chế độ Sáng/Tối của điện thoại
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const styles = useMemo(() => getStyles(isDark), [isDark]);

  const [course, setCourse] = useState(null);
  const [activeItem, setActiveItem] = useState(null);
  const [accessMode, setAccessMode] = useState('loading');
  const [completedLessons, setCompletedLessons] = useState([]);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState({});
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    const fetchContent = async () => {
      try {
        const response = await studentApi.getCourseContent(id);
        const { data, access, completedLessons } = response.data;
        
        setCourse(data);
        setAccessMode(access);
        setCompletedLessons(completedLessons || []);
        
        if (data && data.courseData) {
           const allItems = data.courseData.flatMap(unit => unit.items || []);
           const firstAvailable = allItems.find(item => !item.is_locked) || allItems[0];
           setActiveItem(firstAvailable);
        }
      } catch (err) {
        console.error("Lỗi tải nội dung học:", err);
        Alert.alert("Lỗi", "Không thể tải nội dung khóa học");
      }
    };
    fetchContent();
  }, [id]);

  // --- HÀM PHỤ TRỢ ---
  const getYouTubeVideoId = (url) => {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const handleSelectAnswer = (blockId, qIndex, oIndex) => {
    if (quizSubmitted[blockId]) return; 
    setQuizAnswers(prev => ({ ...prev, [blockId]: { ...(prev[blockId] || {}), [qIndex]: oIndex } }));
  };

  const handleSubmitQuiz = (blockId) => { setQuizSubmitted(prev => ({ ...prev, [blockId]: true })); };

  const handleMarkAsComplete = async () => {
    if (!activeItem) return;
    try {
      const response = await studentApi.updateProgress(id, activeItem.id);
      if (response.data.success) {
        setCompletedLessons(response.data.completedLessons);
        handleNextLesson(); 
      }
    } catch (err) { Alert.alert("Lỗi", "Không thể cập nhật tiến độ"); }
  };

  const allLessons = course?.courseData?.flatMap(unit => unit.items || []) || [];
  const currentLessonIndex = allLessons.findIndex(item => item.id === activeItem?.id);

  const handlePrevLesson = () => { if (currentLessonIndex > 0) setActiveItem(allLessons[currentLessonIndex - 1]); };
  const handleNextLesson = () => { if (currentLessonIndex < allLessons.length - 1) setActiveItem(allLessons[currentLessonIndex + 1]); };

  const handleEnrollClick = () => { router.push(`/checkout/${id}`); };

  const fixImageUrl = (url) => {
      if (!url) return '';
      const ipAddress = BASE_URL.replace('/api', ''); 
      return url.replace('http://localhost:8000', ipAddress).replace('http://127.0.0.1:8000', ipAddress);
  };

  if (!course) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.loadingText}>Đang chuẩn bị lớp học...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      
      {/* HEADER BAR */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={isDark ? "#F8FAFC" : "#1E293B"} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{course.title}</Text>
        <TouchableOpacity onPress={() => setShowMenu(true)} style={styles.menuBtn}>
          <Ionicons name="list" size={26} color={isDark ? "#818CF8" : "#4F46E5"} />
        </TouchableOpacity>
      </View>

      {/* CẢNH BÁO HỌC THỬ */}
      {accessMode === 'trial' && (
        <View style={styles.trialBanner}>
          <Text style={styles.trialText}>🚀 Đang ở chế độ Học thử</Text>
          <TouchableOpacity onPress={handleEnrollClick} style={styles.trialBtn}>
            <Text style={styles.trialBtnText}>Mở khóa toàn bộ</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* KHU VỰC NỘI DUNG CHÍNH */}
      <ScrollView style={styles.contentArea} contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
        <Text style={styles.lessonTitle}>{activeItem?.title}</Text>

        {activeItem?.is_locked ? (
            <View style={styles.lockedContainer}>
                <Ionicons name="lock-closed" size={60} color={isDark ? "#475569" : "#CBD5E1"} />
                <Text style={styles.lockedTitle}>Bài học bị khóa!</Text>
                <Text style={styles.lockedDesc}>Vui lòng đăng ký khóa học để xem nội dung bài giảng và làm bài tập.</Text>
                <TouchableOpacity onPress={handleEnrollClick} style={styles.enrollBtn}>
                    <Text style={styles.enrollBtnText}>Đăng ký ngay</Text>
                </TouchableOpacity>
            </View>
        ) : (
            <View style={styles.blocksContainer}>
                {(!course.blocks || !course.blocks[activeItem?.id] || course.blocks[activeItem?.id].length === 0) && (
                  <View style={styles.emptyContainer}>
                    <Text style={styles.emptyText}>Giảng viên chưa cập nhật nội dung cho bài học này.</Text>
                  </View>
                )}

                {(course.blocks?.[activeItem?.id] || []).map((block) => (
                  <View key={block.id} style={styles.blockWrapper}>
                    
                    {block.type === 'text' && (
                        <Text style={styles.textBlock}>{block.content}</Text>
                    )}

                    {block.type === 'image' && block.content && (
                        <Image 
                            source={{ uri: fixImageUrl(block.content) }} 
                            style={styles.imageBlock} 
                            resizeMode="contain" 
                        />
                    )}

                    {block.type === 'video' && (
                      <View style={styles.videoContainer}>
                        {(() => {
                          const ytUrl = block.youtubeUrl || (block.videoType === 'link' ? block.url : null);
                          const upUrl = block.uploadUrl || (block.videoType === 'upload' ? block.url : null);
                          const ytId = getYouTubeVideoId(ytUrl);

                          if (!ytId && !upUrl) return <Text style={styles.emptyText}>Chưa cấu hình video</Text>;

                          return (
                            <>
                              {ytId && (
                                <View style={styles.youtubeWrapper}>
                                  <YoutubePlayer height={220} play={false} videoId={ytId} />
                                </View>
                              )}
                              {upUrl && (
                                <Video
                                  source={{ uri: fixImageUrl(upUrl) }}
                                  useNativeControls
                                  resizeMode={ResizeMode.CONTAIN}
                                  style={styles.nativeVideo}
                                />
                              )}
                            </>
                          );
                        })()}
                      </View>
                    )}

                    {block.type === 'quiz' && block.questions && (
                       <View style={styles.quizContainer}>
                         <Text style={styles.quizTitle}>📝 Kiểm tra kiến thức</Text>
                         {block.questions.map((q, qIdx) => {
                             const isSubmitted = quizSubmitted[block.id];
                             const selectedAnswer = quizAnswers[block.id]?.[qIdx];
                             return (
                               <View key={qIdx} style={styles.questionBox}>
                                 <Text style={styles.questionText}>
                                     <Text style={{color: isDark ? '#818CF8' : '#4F46E5'}}>Câu {qIdx + 1}: </Text>{q.question}
                                 </Text>
                                 {q.options.map((opt, oIdx) => {
                                     let isCorrect = isSubmitted && oIdx === q.correctAnswerIndex;
                                     let isWrong = isSubmitted && selectedAnswer === oIdx && oIdx !== q.correctAnswerIndex;
                                     let isSelected = selectedAnswer === oIdx;

                                     return (
                                       <TouchableOpacity 
                                            key={oIdx} 
                                            disabled={isSubmitted}
                                            onPress={() => handleSelectAnswer(block.id, qIdx, oIdx)} 
                                            style={[
                                                styles.optionBtn,
                                                isSelected && !isSubmitted && styles.optionSelected,
                                                isCorrect && styles.optionCorrect,
                                                isWrong && styles.optionWrong
                                            ]}
                                        >
                                         <Text style={[styles.optionText, (isCorrect || isWrong || isSelected) && {fontWeight: 'bold'}]}>
                                            {['A', 'B', 'C', 'D'][oIdx]}. {opt}
                                         </Text>
                                         {isCorrect && <Ionicons name="checkmark-circle" size={20} color={isDark ? "#4ADE80" : "#16A34A"} />}
                                         {isWrong && <Ionicons name="close-circle" size={20} color={isDark ? "#F87171" : "#DC2626"} />}
                                       </TouchableOpacity>
                                     );
                                 })}
                               </View>
                             );
                         })}
                         {!quizSubmitted[block.id] && (
                           <TouchableOpacity onPress={() => handleSubmitQuiz(block.id)} style={styles.submitQuizBtn}>
                               <Text style={styles.submitQuizBtnText}>Nộp bài kiểm tra</Text>
                           </TouchableOpacity>
                         )}
                       </View>
                    )}

                  </View>
                ))}
            </View>
        )}
      </ScrollView>

      {/* FOOTER */}
      <View style={styles.footer}>
          <TouchableOpacity onPress={handlePrevLesson} disabled={currentLessonIndex <= 0} style={[styles.navBtn, currentLessonIndex <= 0 && {opacity: 0.5}]}>
              <Text style={styles.navBtnText}>← Bài trước</Text>
          </TouchableOpacity>
          
          {accessMode === 'full' ? (
              !completedLessons.includes(activeItem?.id) ? (
                  <TouchableOpacity onPress={handleMarkAsComplete} disabled={activeItem?.is_locked} style={styles.completeBtn}>
                      <Text style={styles.completeBtnText}>Hoàn thành ✔</Text>
                  </TouchableOpacity>
              ) : (
                  <TouchableOpacity onPress={handleNextLesson} disabled={currentLessonIndex >= allLessons.length - 1} style={[styles.completeBtn, {backgroundColor: isDark ? '#3B82F6' : '#2563EB'}]}>
                      <Text style={styles.completeBtnText}>Bài tiếp theo →</Text>
                  </TouchableOpacity>
              )
          ) : (
              <TouchableOpacity onPress={handleEnrollClick} style={styles.buyFooterBtn}>
                  <Text style={styles.buyFooterBtnText}>Mua để lưu tiến độ</Text>
              </TouchableOpacity>
          )}
      </View>

      {/* MODAL MỤC LỤC */}
      <Modal visible={showMenu} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowMenu(false)}>
          <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Danh sách bài học</Text>
                  <TouchableOpacity onPress={() => setShowMenu(false)}>
                      <Ionicons name="close-circle" size={28} color={isDark ? "#94A3B8" : "#94A3B8"} />
                  </TouchableOpacity>
              </View>
              <ScrollView style={styles.modalContent}>
                  {course.courseData?.map((unit, uIdx) => (
                      <View key={unit.id} style={styles.menuUnit}>
                          <Text style={styles.menuUnitTitle}>Chương {uIdx + 1}: {unit.title}</Text>
                          {unit.items.map((item, iIdx) => {
                              const isLocked = item.is_locked;
                              const isActive = activeItem?.id === item.id;
                              const isCompleted = completedLessons.includes(item.id);
                              
                              return (
                                  <TouchableOpacity 
                                      key={item.id}
                                      onPress={() => { setActiveItem(item); setShowMenu(false); }}
                                      style={[styles.menuLesson, isActive && styles.menuLessonActive]}
                                  >
                                      <Ionicons 
                                          name={isLocked ? "lock-closed" : (isCompleted ? "checkmark-circle" : "play-circle")} 
                                          size={20} 
                                          color={isLocked ? (isDark ? "#475569" : "#94A3B8") : (isCompleted ? (isDark ? "#4ADE80" : "#16A34A") : (isActive ? (isDark ? "#818CF8" : "#4F46E5") : (isDark ? "#94A3B8" : "#64748B")))} 
                                      />
                                      <Text style={[styles.menuLessonText, isActive && {color: isDark ? '#818CF8' : '#4F46E5', fontWeight: 'bold'}, isLocked && {color: isDark ? '#64748B' : '#94A3B8'}]} numberOfLines={2}>
                                          {item.title}
                                      </Text>
                                      {accessMode === 'trial' && !isLocked && <Text style={styles.menuFreeBadge}>FREE</Text>}
                                  </TouchableOpacity>
                              )
                          })}
                      </View>
                  ))}
              </ScrollView>
          </View>
      </Modal>

    </View>
  );
}

// --- HÀM KHỞI TẠO STYLES ĐỘNG DỰA THEO CHẾ ĐỘ SÁNG/TỐI ---
const getStyles = (isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: isDark ? '#0F172A' : '#F8FAFC' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#0F172A' : '#F8FAFC' },
  loadingText: { marginTop: 10, color: isDark ? '#94A3B8' : '#64748B', fontWeight: 'bold' },
  
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, paddingTop: 50, backgroundColor: isDark ? '#1E293B' : 'white', borderBottomWidth: 1, borderBottomColor: isDark ? '#334155' : '#F1F5F9' },
  backBtn: { padding: 5 },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: 'bold', color: isDark ? '#F1F5F9' : '#1E293B', textAlign: 'center', paddingHorizontal: 10 },
  menuBtn: { padding: 5, backgroundColor: isDark ? '#312E81' : '#EEF2FF', borderRadius: 8 },
  
  trialBanner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: isDark ? '#78350F' : '#FFF7ED', padding: 12, borderBottomWidth: 1, borderBottomColor: isDark ? '#9A3412' : '#FFEDD5' },
  trialText: { color: isDark ? '#FDBA74' : '#C2410C', fontWeight: 'bold', fontSize: 12 },
  trialBtn: { backgroundColor: isDark ? '#EA580C' : '#EA580C', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  trialBtnText: { color: 'white', fontSize: 10, fontWeight: 'bold' },
  
  contentArea: { flex: 1 },
  lessonTitle: { fontSize: 22, fontWeight: '900', color: isDark ? '#FFFFFF' : '#0F172A', marginBottom: 20 },
  
  lockedContainer: { alignItems: 'center', padding: 40, backgroundColor: isDark ? '#1E293B' : 'white', borderRadius: 20, borderWidth: 1, borderColor: isDark ? '#334155' : '#F1F5F9', marginTop: 20 },
  lockedTitle: { fontSize: 20, fontWeight: 'bold', color: isDark ? '#F1F5F9' : '#1E293B', marginTop: 15, marginBottom: 10 },
  lockedDesc: { textAlign: 'center', color: isDark ? '#94A3B8' : '#64748B', marginBottom: 25, lineHeight: 22 },
  enrollBtn: { backgroundColor: isDark ? '#6366F1' : '#4F46E5', paddingHorizontal: 30, paddingVertical: 15, borderRadius: 12 },
  enrollBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },

  emptyContainer: { padding: 40, alignItems: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: isDark ? '#475569' : '#CBD5E1', borderRadius: 16 },
  emptyText: { color: isDark ? '#94A3B8' : '#94A3B8', fontStyle: 'italic' },
  
  blocksContainer: { gap: 20 },
  blockWrapper: { backgroundColor: isDark ? '#1E293B' : 'white', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: isDark ? '#334155' : '#F1F5F9' },
  textBlock: { fontSize: 15, color: isDark ? '#E2E8F0' : '#334155', lineHeight: 24 },
  imageBlock: { width: '100%', height: 200, borderRadius: 8, backgroundColor: isDark ? '#0F172A' : '#F8FAFC' },
  videoContainer: { width: '100%', overflow: 'hidden', borderRadius: 12 },
  youtubeWrapper: { width: '100%' },
  nativeVideo: { width: '100%', height: 220, backgroundColor: 'black' },
  
  quizContainer: { gap: 15 },
  quizTitle: { fontSize: 18, fontWeight: 'bold', color: isDark ? '#F1F5F9' : '#1E293B', borderBottomWidth: 1, borderBottomColor: isDark ? '#334155' : '#F1F5F9', paddingBottom: 10 },
  questionBox: { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', padding: 15, borderRadius: 12 },
  questionText: { fontSize: 15, fontWeight: 'bold', color: isDark ? '#F8FAFC' : '#1E293B', marginBottom: 15 },
  optionBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, backgroundColor: isDark ? '#1E293B' : 'white', borderWidth: 1, borderColor: isDark ? '#475569' : '#E2E8F0', borderRadius: 8, marginBottom: 10 },
  optionText: { flex: 1, color: isDark ? '#CBD5E1' : '#475569', fontSize: 14 },
  optionSelected: { borderColor: isDark ? '#818CF8' : '#4F46E5', backgroundColor: isDark ? '#312E81' : '#EEF2FF' },
  optionCorrect: { borderColor: isDark ? '#4ADE80' : '#16A34A', backgroundColor: isDark ? '#064E3B' : '#DCFCE7' },
  optionWrong: { borderColor: isDark ? '#F87171' : '#DC2626', backgroundColor: isDark ? '#7F1D1D' : '#FEE2E2' },
  submitQuizBtn: { backgroundColor: isDark ? '#6366F1' : '#4F46E5', padding: 15, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  submitQuizBtnText: { color: 'white', fontWeight: 'bold' },

  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, backgroundColor: isDark ? '#1E293B' : 'white', borderTopWidth: 1, borderTopColor: isDark ? '#334155' : '#E2E8F0', paddingBottom: 30 },
  navBtn: { paddingVertical: 10, paddingHorizontal: 15 },
  navBtnText: { color: isDark ? '#94A3B8' : '#64748B', fontWeight: 'bold' },
  completeBtn: { backgroundColor: isDark ? '#34D399' : '#10B981', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10 },
  completeBtnText: { color: isDark ? '#064E3B' : 'white', fontWeight: 'bold' },
  buyFooterBtn: { backgroundColor: isDark ? '#78350F' : '#FFF7ED', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10, borderWidth: 1, borderColor: isDark ? '#9A3412' : '#FED7AA' },
  buyFooterBtnText: { color: isDark ? '#FDBA74' : '#EA580C', fontWeight: 'bold' },

  modalContainer: { flex: 1, backgroundColor: isDark ? '#0F172A' : '#F8FAFC' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: isDark ? '#1E293B' : 'white', borderBottomWidth: 1, borderBottomColor: isDark ? '#334155' : '#E2E8F0' },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: isDark ? '#F1F5F9' : '#1E293B' },
  modalContent: { padding: 15 },
  menuUnit: { marginBottom: 20, backgroundColor: isDark ? '#1E293B' : 'white', padding: 15, borderRadius: 12, borderWidth: 1, borderColor: isDark ? '#334155' : '#F1F5F9' },
  menuUnitTitle: { fontSize: 13, fontWeight: 'bold', color: isDark ? '#94A3B8' : '#64748B', marginBottom: 10, textTransform: 'uppercase' },
  menuLesson: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: isDark ? '#334155' : '#F8FAFC', gap: 10 },
  menuLessonActive: { backgroundColor: isDark ? '#312E81' : '#EEF2FF', borderRadius: 8, paddingHorizontal: 10, marginHorizontal: -10 },
  menuLessonText: { flex: 1, fontSize: 14, color: isDark ? '#CBD5E1' : '#334155' },
  menuFreeBadge: { fontSize: 9, backgroundColor: isDark ? '#34D399' : '#10B981', color: isDark ? '#064E3B' : 'white', fontWeight: 'bold', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4 }
});
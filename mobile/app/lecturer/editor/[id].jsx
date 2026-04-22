import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, useMemo } from 'react';
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View, Modal, Image, 
  KeyboardAvoidingView, Platform, useColorScheme
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { lecturerApi } from '@/api/courseApi';
import { Button, Input } from '@/components/ui';
import { COLORS, RADIUS, SPACING } from '@/constants/theme';
import { BASE_URL } from '@/api/apiClient';

export default function CourseEditorScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();

  // Tự động nhận diện chế độ Sáng/Tối
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const styles = useMemo(() => getStyles(isDark), [isDark]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // --- States Cơ bản ---
  const [courseStatus, setCourseStatus] = useState('DRAFT');
  const [version, setVersion] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [price, setPrice] = useState('0');
  const [discountPrice, setDiscountPrice] = useState('');

  // --- States Nội dung (Curriculum) ---
  const [courseData, setCourseData] = useState([]);
  const [blocks, setBlocks] = useState({});

  // --- States cho Modals ---
  const [promptConfig, setPromptConfig] = useState({ visible: false, title: '', placeholder: '', onConfirm: null });
  const [promptText, setPromptText] = useState('');
  
  const [editingLesson, setEditingLesson] = useState(null); 
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => { void fetchCourse(); }, [id]);

  const fetchCourse = async () => {
    try {
      let res;
      try {
        res = await lecturerApi.getDraft(id);
      } catch {
        res = await lecturerApi.getPublishedCourse(id);
      }
      const d = res.data.data;
      setCourseStatus(d.status);
      setVersion(d.version);
      setTitle(d.title ?? '');
      setDescription(d.description ?? '');
      setTags(d.tags ?? '');
      setPrice(String(d.price ?? 0));
      setDiscountPrice(d.discountPrice != null ? String(d.discountPrice) : '');
      setCourseData(d.courseData ?? []);
      setBlocks(d.blocks ?? {});
    } catch {
      Alert.alert('Lỗi', 'Không tải được khoá học');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) { Alert.alert('Thiếu tiêu đề', 'Vui lòng nhập tiêu đề'); return; }
    setSaving(true);
    try {
      await lecturerApi.updateDraft(id, {
        title: title.trim(),
        description: description.trim(),
        tags: tags.trim(),
        price: parseInt(price, 10) || 0,
        courseData: courseData,
        blocks: blocks
      });
      Alert.alert('✅ Đã lưu', 'Bản nháp đã được cập nhật!', [{ text: 'OK' }]);
    } catch (e) {
      Alert.alert('Lỗi', e?.response?.data?.message ?? 'Lưu thất bại');
    } finally { setSaving(false); }
  };

  const handlePublish = () => {
    Alert.alert('Xuất bản khoá học', 'Khoá học sẽ được công khai. Tiếp tục?', [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Xuất bản 🚀', onPress: async () => {
        try {
          await lecturerApi.publishCourse(id);
          Alert.alert('Thành công!', 'Khoá học đã được xuất bản 🎉', [{ text: 'OK', onPress: () => router.back() }]);
        } catch (e) { Alert.alert('Lỗi', e?.response?.data?.message ?? 'Thất bại'); }
      }},
    ]);
  };

  // ================= QUẢN LÝ CURRICULUM =================
  const openPrompt = (title, placeholder, onConfirm) => {
    setPromptText('');
    setPromptConfig({ visible: true, title, placeholder, onConfirm });
  };

  const handleAddUnit = () => {
    openPrompt('Thêm Chương học', 'Tên chương...', (text) => {
      const newUnit = { id: `u${Date.now()}`, title: text, items: [] };
      setCourseData([...courseData, newUnit]);
    });
  };

  const handleAddLesson = (unitId) => {
    openPrompt('Thêm Bài học', 'Tên bài học...', (text) => {
      const newLesson = { id: `l${Date.now()}`, title: text, isPreview: false };
      setCourseData(courseData.map(u => u.id === unitId ? { ...u, items: [...u.items, newLesson] } : u));
      setBlocks({ ...blocks, [newLesson.id]: [] }); 
    });
  };

  const handleDeleteLesson = (unitId, lessonId) => {
    Alert.alert('Xoá bài học', 'Bạn có chắc muốn xoá bài học này?', [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Xoá', style: 'destructive', onPress: () => {
          setCourseData(courseData.map(u => u.id === unitId ? { ...u, items: u.items.filter(l => l.id !== lessonId) } : u));
      }}
    ]);
  };

  // ================= QUẢN LÝ BLOCKS (LESSON EDITOR) =================
  const handleAddBlock = (type) => {
    if (!editingLesson) return;
    const lessonId = editingLesson.lesson.id;
    const newBlock = { id: `b${Date.now()}`, type, content: '' };
    const currentBlocks = blocks[lessonId] || [];
    setBlocks({ ...blocks, [lessonId]: [...currentBlocks, newBlock] });
  };

  const handleUpdateBlock = (blockId, content) => {
    const lessonId = editingLesson.lesson.id;
    const updatedBlocks = blocks[lessonId].map(b => b.id === blockId ? { ...b, content } : b);
    setBlocks({ ...blocks, [lessonId]: updatedBlocks });
  };

  const handleDeleteBlock = (blockId) => {
    const lessonId = editingLesson.lesson.id;
    const updatedBlocks = blocks[lessonId].filter(b => b.id !== blockId);
    setBlocks({ ...blocks, [lessonId]: updatedBlocks });
  };

  // Logic Upload Ảnh chuẩn hóa cho Mobile (React Native + FormData)
  const handleUploadImageBlock = async (blockId) => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, 
      quality: 0.8,
    });
    
    if (!result.canceled) {
      setUploadingImage(true);
      try {
        const file = result.assets[0];
        const formData = new FormData();
        
        // Trích xuất tên và định dạng file cho React Native
        const fileName = file.uri.split('/').pop() || 'photo.jpg';
        const match = /\.(\w+)$/.exec(fileName);
        const fileType = match ? `image/${match[1]}` : `image/jpeg`;

        formData.append('image', { 
            uri: file.uri, 
            name: fileName, 
            type: fileType 
        });
        
        const res = await lecturerApi.uploadImage(formData);
        const imageUrl = res.data.imageUrl; 
        handleUpdateBlock(blockId, imageUrl);
      } catch (error) {
        console.log("=== LỖI UPLOAD ẢNH ===");
        console.log("Chi tiết:", error?.response?.data || error.message);
        const errorMsg = error?.response?.data?.message || 'Không thể tải ảnh lên, vui lòng thử lại!';
        Alert.alert('Lỗi tải ảnh', errorMsg);
      } finally {
        setUploadingImage(false);
      }
    }
  };

  // Hàm tự động đổi localhost thành IP LAN để hiển thị ảnh trên điện thoại
  const fixImageUrl = (url) => {
      if (!url) return '';
      const ipAddress = BASE_URL.replace('/api', ''); 
      return url.replace('http://localhost:8000', ipAddress).replace('http://127.0.0.1:8000', ipAddress);
  };

  // ================= RENDER =================
  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.primary} /></View>;

  const isDraft = courseStatus === 'DRAFT';
  const isPublished = courseStatus === 'PUBLISHED';
  const statusColor = isDraft ? (isDark ? '#94A3B8' : COLORS.textMuted) : isPublished ? COLORS.success : COLORS.warning;
  const statusLabel = isDraft ? 'Bản nháp' : isPublished ? `Đã xuất bản (v${version ?? 1})` : courseStatus;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color={isDark ? '#F8FAFC' : COLORS.textPrimary} /></TouchableOpacity>
        <Text style={styles.headerTitle}>Chỉnh sửa khoá học</Text>
        <TouchableOpacity onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Text style={styles.saveText}>Lưu</Text>}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.statusRow}>
          <View style={[styles.statusPill, { backgroundColor: statusColor + '22' }]}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Thông tin cơ bản</Text>
          <Input label="Tiêu đề *" value={title} onChangeText={setTitle} placeholder="Tiêu đề khoá học..." />
          <Input label="Mô tả" value={description} onChangeText={setDescription} placeholder="Mô tả nội dung..." multiline style={{ minHeight: 100, textAlignVertical: 'top' }} />
          <Input label="Giá gốc (₫)" value={price} onChangeText={setPrice} placeholder="0 = Miễn phí" keyboardType="number-pad" />
        </View>

        {/* === QUẢN LÝ CURRICULUM === */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Nội dung khoá học</Text>
            <TouchableOpacity onPress={handleAddUnit} style={styles.addBtn}>
              <Ionicons name="add" size={16} color="#fff" /><Text style={styles.addBtnText}>Thêm Chương</Text>
            </TouchableOpacity>
          </View>
          
          {courseData.length === 0 ? (
             <Text style={styles.emptyText}>Chưa có chương nào. Hãy thêm chương đầu tiên!</Text>
          ) : (
            courseData.map((unit, uIdx) => (
              <View key={unit.id} style={styles.unitCard}>
                <View style={styles.unitHeader}>
                  <Text style={styles.unitTitle}>Chương {uIdx + 1}: {unit.title}</Text>
                  <TouchableOpacity onPress={() => handleAddLesson(unit.id)}>
                    <Text style={styles.addLessonText}>+ Thêm bài</Text>
                  </TouchableOpacity>
                </View>
                
                <View style={styles.lessonsContainer}>
                  {unit.items.length === 0 && <Text style={styles.emptyLessonText}>Chưa có bài học.</Text>}
                  {unit.items.map((lesson, lIdx) => (
                    <TouchableOpacity key={lesson.id} style={styles.lessonItem} onPress={() => setEditingLesson({ unitId: unit.id, lesson })}>
                      <Ionicons name="document-text-outline" size={18} color={isDark ? '#94A3B8' : COLORS.textSecondary} />
                      <Text style={styles.lessonTitle}>{lesson.title}</Text>
                      <TouchableOpacity onPress={() => handleDeleteLesson(unit.id, lesson.id)} style={{padding: 5}}>
                         <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.actionsSection}>
          <Button title="Lưu thông tin" onPress={handleSave} loading={saving} variant="outline" style={{ marginBottom: SPACING.sm }} />
          {isDraft && <Button title="Xuất bản khoá học 🚀" onPress={handlePublish} />}
        </View>
        <View style={{ height: SPACING.xl }} />
      </ScrollView>

      {/* ================= MODAL: NHẬP VĂN BẢN (Tạo Chương/Bài) ================= */}
      <Modal visible={promptConfig.visible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.promptBox}>
            <Text style={styles.promptTitle}>{promptConfig.title}</Text>
            <TextInput 
                style={styles.promptInput} 
                placeholder={promptConfig.placeholder} 
                placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                value={promptText} 
                onChangeText={setPromptText} 
                autoFocus 
            />
            <View style={styles.promptActions}>
              <TouchableOpacity style={styles.promptBtnCancel} onPress={() => setPromptConfig({ ...promptConfig, visible: false })}>
                <Text style={styles.promptBtnTextCancel}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.promptBtnConfirm} onPress={() => {
                if (promptText.trim()) promptConfig.onConfirm(promptText.trim());
                setPromptConfig({ ...promptConfig, visible: false });
              }}>
                <Text style={styles.promptBtnTextConfirm}>Đồng ý</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ================= MODAL: LESSON BLOCK EDITOR ================= */}
      <Modal visible={!!editingLesson} animationType="slide" presentationStyle="pageSheet">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: isDark ? '#0F172A' : COLORS.background }}>
          <View style={styles.editorHeader}>
            <TouchableOpacity onPress={() => setEditingLesson(null)}><Text style={{ color: COLORS.danger, fontWeight: 'bold' }}>Đóng</Text></TouchableOpacity>
            <Text style={styles.editorTitle} numberOfLines={1}>{editingLesson?.lesson?.title}</Text>
            <TouchableOpacity onPress={() => setEditingLesson(null)}><Text style={{ color: COLORS.primary, fontWeight: 'bold' }}>Xong</Text></TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1, padding: SPACING.md }}>
             <View style={styles.infoBox}>
               <Ionicons name="information-circle" size={20} color={isDark ? '#60A5FA' : COLORS.primary} />
               <Text style={styles.infoText}>Thêm các khối Văn bản và Hình ảnh đan xen nhau. Nội dung sẽ tự động lưu vào bài học.</Text>
             </View>

             {(blocks[editingLesson?.lesson?.id] || []).map((block, idx) => (
                <View key={block.id} style={styles.blockCard}>
                  <View style={styles.blockHeader}>
                    <Text style={styles.blockType}>{block.type === 'text' ? '📝 Khối Văn bản' : '🖼 Khối Hình ảnh'}</Text>
                    <TouchableOpacity onPress={() => handleDeleteBlock(block.id)}>
                      <Ionicons name="close-circle" size={20} color={COLORS.danger} />
                    </TouchableOpacity>
                  </View>
                  
                  {block.type === 'text' ? (
                     <TextInput 
                        style={styles.blockTextInput} 
                        multiline 
                        placeholder="Nhập nội dung bài học..."
                        placeholderTextColor={isDark ? '#64748B' : '#94A3B8'}
                        value={block.content}
                        onChangeText={(text) => handleUpdateBlock(block.id, text)}
                     />
                  ) : (
                     <View style={styles.blockImageContainer}>
                       {block.content ? (
                         <>
                           <Image source={{ uri: fixImageUrl(block.content) }} style={styles.blockImage} resizeMode="cover" />
                           <TouchableOpacity style={styles.changeImageBtn} onPress={() => handleUploadImageBlock(block.id)}>
                              <Text style={styles.changeImageText}>Đổi ảnh khác</Text>
                           </TouchableOpacity>
                         </>
                       ) : (
                         <TouchableOpacity style={styles.uploadImageBtn} onPress={() => handleUploadImageBlock(block.id)} disabled={uploadingImage}>
                            {uploadingImage ? (
                               <ActivityIndicator size="small" color={COLORS.primary} />
                            ) : (
                               <Ionicons name="cloud-upload-outline" size={30} color={COLORS.primary} />
                            )}
                            <Text style={styles.uploadImageText}>{uploadingImage ? 'Đang tải lên...' : 'Bấm để chọn ảnh'}</Text>
                         </TouchableOpacity>
                       )}
                     </View>
                  )}
                </View>
             ))}

             {/* Công cụ thêm Block */}
             <View style={styles.addBlockToolbar}>
                <TouchableOpacity style={styles.addBlockBtn} onPress={() => handleAddBlock('text')}>
                   <Ionicons name="text-outline" size={20} color={isDark ? '#94A3B8' : COLORS.textSecondary} />
                   <Text style={styles.addBlockBtnText}>+ Thêm Văn bản</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.addBlockBtn} onPress={() => handleAddBlock('image')}>
                   <Ionicons name="image-outline" size={20} color={isDark ? '#94A3B8' : COLORS.textSecondary} />
                   <Text style={styles.addBlockBtnText}>+ Hình ảnh</Text>
                </TouchableOpacity>
             </View>
             <View style={{height: 100}} />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

    </View>
  );
}

// === TỰ ĐỘNG TẠO STYLE DỰA TRÊN CHẾ ĐỘ SÁNG/TỐI ===
const getStyles = (isDark) => StyleSheet.create({
  container: { flex: 1, backgroundColor: isDark ? '#0F172A' : COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#0F172A' : COLORS.background },
  
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.md, paddingTop: 56, paddingBottom: SPACING.md, borderBottomWidth: 1, borderBottomColor: isDark ? '#1E293B' : COLORS.border, backgroundColor: isDark ? '#0F172A' : 'white' },
  headerTitle: { color: isDark ? '#F8FAFC' : COLORS.textPrimary, fontSize: 17, fontWeight: '700' },
  saveText: { color: COLORS.primary, fontSize: 15, fontWeight: '700' },
  content: { flex: 1, paddingHorizontal: SPACING.md },
  
  statusRow: { marginTop: SPACING.md, marginBottom: SPACING.sm },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: RADIUS.full },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '600' },
  
  section: { marginBottom: SPACING.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  sectionTitle: { color: isDark ? '#F8FAFC' : COLORS.textPrimary, fontSize: 17, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.sm, gap: 4 },
  addBtnText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  
  emptyText: { textAlign: 'center', color: isDark ? '#94A3B8' : COLORS.textMuted, fontStyle: 'italic', padding: 20, backgroundColor: isDark ? '#1E293B' : COLORS.surface, borderRadius: RADIUS.md },
  
  // Curriculum
  unitCard: { backgroundColor: isDark ? '#1E293B' : COLORS.surface, borderRadius: RADIUS.md, marginBottom: SPACING.md, borderWidth: 1, borderColor: isDark ? '#334155' : COLORS.border, overflow: 'hidden' },
  unitHeader: { backgroundColor: isDark ? '#334155' : COLORS.border, padding: SPACING.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  unitTitle: { fontWeight: 'bold', color: isDark ? '#F8FAFC' : COLORS.textPrimary, fontSize: 14 },
  addLessonText: { color: isDark ? '#60A5FA' : COLORS.primary, fontSize: 12, fontWeight: 'bold' },
  lessonsContainer: { padding: SPACING.sm },
  emptyLessonText: { fontSize: 12, color: isDark ? '#94A3B8' : COLORS.textMuted, fontStyle: 'italic', textAlign: 'center', padding: 10 },
  lessonItem: { flexDirection: 'row', alignItems: 'center', padding: SPACING.sm, borderBottomWidth: 1, borderBottomColor: isDark ? '#334155' : COLORS.border, gap: 10 },
  lessonTitle: { flex: 1, color: isDark ? '#CBD5E1' : COLORS.textPrimary, fontSize: 14 },
  
  actionsSection: { marginBottom: SPACING.lg },

  // Prompt Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  promptBox: { backgroundColor: isDark ? '#1E293B' : 'white', borderRadius: RADIUS.md, padding: 20, shadowColor: '#000', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.3, elevation: 5 },
  promptTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, color: isDark ? '#F8FAFC' : COLORS.textPrimary },
  promptInput: { borderWidth: 1, borderColor: isDark ? '#475569' : COLORS.border, borderRadius: RADIUS.sm, padding: 12, fontSize: 16, marginBottom: 20, backgroundColor: isDark ? '#0F172A' : '#fff', color: isDark ? '#F8FAFC' : '#000' },
  promptActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  promptBtnCancel: { padding: 10 },
  promptBtnTextCancel: { color: isDark ? '#94A3B8' : COLORS.textMuted, fontWeight: 'bold' },
  promptBtnConfirm: { padding: 10, backgroundColor: COLORS.primary, borderRadius: RADIUS.sm },
  promptBtnTextConfirm: { color: 'white', fontWeight: 'bold' },

  // Lesson Editor Modal
  editorHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 15, borderBottomWidth: 1, borderBottomColor: isDark ? '#334155' : COLORS.border, backgroundColor: isDark ? '#1E293B' : 'white' },
  editorTitle: { fontWeight: 'bold', fontSize: 16, flex: 1, textAlign: 'center', marginHorizontal: 10, color: isDark ? '#F8FAFC' : '#000' },
  infoBox: { flexDirection: 'row', gap: 10, backgroundColor: isDark ? '#1E3A8A' : '#EFF6FF', padding: 12, borderRadius: RADIUS.md, marginBottom: 20 },
  infoText: { flex: 1, color: isDark ? '#DBEAFE' : '#1E3A8A', fontSize: 13, lineHeight: 18 },
  
  blockCard: { backgroundColor: isDark ? '#1E293B' : 'white', borderWidth: 1, borderColor: isDark ? '#334155' : COLORS.border, borderRadius: RADIUS.md, padding: 15, marginBottom: 15 },
  blockHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  blockType: { fontSize: 12, fontWeight: 'bold', color: isDark ? '#94A3B8' : COLORS.textMuted, textTransform: 'uppercase' },
  blockTextInput: { backgroundColor: isDark ? '#0F172A' : COLORS.background, borderWidth: 1, borderColor: isDark ? '#334155' : COLORS.border, borderRadius: RADIUS.sm, padding: 12, minHeight: 100, textAlignVertical: 'top', fontSize: 15, color: isDark ? '#F8FAFC' : COLORS.textPrimary },
  
  blockImageContainer: { alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? '#0F172A' : COLORS.background, borderRadius: RADIUS.sm, minHeight: 150, overflow: 'hidden' },
  blockImage: { width: '100%', height: 200, borderRadius: RADIUS.sm },
  uploadImageBtn: { alignItems: 'center', padding: 30 },
  uploadImageText: { color: COLORS.primary, marginTop: 10, fontWeight: 'bold' },
  changeImageBtn: { position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 5 },
  changeImageText: { color: 'white', fontSize: 12, fontWeight: 'bold' },

  addBlockToolbar: { flexDirection: 'row', gap: 10, justifyContent: 'center', marginTop: 10 },
  addBlockBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 12, backgroundColor: isDark ? '#1E293B' : 'white', borderWidth: 1, borderStyle: 'dashed', borderColor: isDark ? '#475569' : COLORS.textMuted, borderRadius: RADIUS.md, flex: 1, justifyContent: 'center' },
  addBlockBtnText: { color: isDark ? '#94A3B8' : COLORS.textSecondary, fontWeight: 'bold', fontSize: 13 }
});
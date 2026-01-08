import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { View, Text, StyleSheet } from 'react-native';

// Home Screens
import StudentHomeScreen from '../screens/home/StudentHomeScreen';
import InstructorHomeScreen from '../screens/home/InstructorHomeScreen';

// Course Screens
import CourseListScreen from '../screens/courses/CourseListScreen';
import CourseDetailScreen from '../screens/courses/CourseDetailScreen';
import CreateCourseScreen from '../screens/courses/CreateCourseScreen';
import CreateModuleScreen from '../screens/courses/CreateModuleScreen';
import EditModuleScreen from '../screens/courses/EditModuleScreen';
import AddContentScreen from '../screens/courses/AddContentScreen';
import ContentViewScreen from '../screens/courses/ContentViewScreen';
import VideoPlayerScreen from '../screens/courses/VideoPlayerScreen';
import PDFViewerScreen from '../screens/courses/PDFViewerScreen';
import QuizTakingScreen from '../screens/quiz/QuizTakingScreen';
import SubmissionsListScreen from '../screens/courses/SubmissionsListScreen';

// Question Bank Screens
import QuestionBankScreen from '../screens/questions/QuestionBankScreen';
import CreateQuestionScreen from '../screens/questions/CreateQuestionScreen';
import EditQuestionScreen from '../screens/questions/EditQuestionScreen';

// Exam Screens
import StudentExamNotificationsScreen from '../screens/exams/StudentExamNotificationsScreen';
import TeacherExamManagementScreen from '../screens/exams/TeacherExamManagementScreen';
import CreateExamScreen from '../screens/exams/CreateExamScreen';
import EditExamScreen from '../screens/exams/EditExamScreen';
import AssignExamScreen from '../screens/exams/AssignExamScreen';
import QuestionSelectionScreen from '../screens/exams/QuestionSelectionScreen';

// Profile Screens
import ProfileScreen from '../screens/profile/ProfileScreen';
import EditProfileScreen from '../screens/profile/EditProfileScreen';
import ChangePasswordScreen from '../screens/profile/ChangePasswordScreen';
import ChangeEmailScreen from '../screens/profile/ChangeEmailScreen';
import SettingsScreen from '../screens/profile/SettingsScreen';

// Other Screens
import OpticalFormReaderScreen from '../screens/scanner/OpticalFormReaderScreen';

// Student Screens
import MyGradesScreen from '../screens/student/MyGradesScreen';

// Admin Screens
import AdminDashboardScreen from '../screens/admin/AdminDashboardScreen';

// Auth context
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';

const Tab = createBottomTabNavigator();
const HomeStack = createStackNavigator();
const CourseStack = createStackNavigator();
const QuestionStack = createStackNavigator();
const ScannerStack = createStackNavigator();
const ExamStack = createStackNavigator();
const ProfileStack = createStackNavigator();
const AdminStack = createStackNavigator();
const GradesStack = createStackNavigator();

// Tab icon component with letters
const TabIcon = ({ name, focused }: { name: string; focused: boolean }) => {
  const { colors } = useTheme();

  const icons: Record<string, string> = {
    Home: 'H',
    Courses: 'C',
    Questions: 'Q',
    Scanner: 'S',
    Exams: 'E',
    Admin: 'A',
    Profile: 'P',
    Grades: 'G',
  };

  return (
    <View style={[
      styles.iconContainer,
      focused && { backgroundColor: colors.primary + '20' }
    ]}>
      <Text style={[
        styles.iconText,
        { color: focused ? colors.primary : colors.textMuted }
      ]}>
        {icons[name] || name[0]}
      </Text>
    </View>
  );
};

// Home Stack Navigator - Student
function StudentHomeStackNavigator() {
  const { colors } = useTheme();

  return (
    <HomeStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <HomeStack.Screen
        name="HomeScreen"
        component={StudentHomeScreen}
        options={{ headerShown: false }}
      />
    </HomeStack.Navigator>
  );
}

// Home Stack Navigator - Instructor
function InstructorHomeStackNavigator() {
  const { colors } = useTheme();

  return (
    <HomeStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <HomeStack.Screen
        name="HomeScreen"
        component={InstructorHomeScreen}
        options={{ headerShown: false }}
      />
    </HomeStack.Navigator>
  );
}

// Course Stack Navigator - Student version
function StudentCourseStackNavigator() {
  const { colors } = useTheme();

  return (
    <CourseStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <CourseStack.Screen
        name="CourseList"
        component={CourseListScreen}
        options={{ title: 'Courses', headerShown: false }}
      />
      <CourseStack.Screen
        name="CourseDetail"
        component={CourseDetailScreen}
        options={{ title: 'Course Details' }}
      />
      <CourseStack.Screen
        name="ContentView"
        component={ContentViewScreen}
        options={{ title: 'Content', headerShown: false }}
      />
      <CourseStack.Screen
        name="VideoPlayer"
        component={VideoPlayerScreen}
        options={{ title: 'Video', headerShown: false }}
      />
      <CourseStack.Screen
        name="QuizTaking"
        component={QuizTakingScreen}
        options={{ title: 'Quiz', headerShown: false }}
      />
      <CourseStack.Screen
        name="PDFViewer"
        component={PDFViewerScreen}
        options={{ title: 'PDF', headerShown: false }}
      />
    </CourseStack.Navigator>
  );
}

// Course Stack Navigator - Instructor version with management features
function InstructorCourseStackNavigator() {
  const { colors } = useTheme();

  return (
    <CourseStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <CourseStack.Screen
        name="CourseList"
        component={CourseListScreen}
        options={{ title: 'Courses', headerShown: false }}
      />
      <CourseStack.Screen
        name="CourseDetail"
        component={CourseDetailScreen}
        options={{ title: 'Course Details' }}
      />
      <CourseStack.Screen
        name="CreateCourse"
        component={CreateCourseScreen}
        options={{ title: 'Create Course', headerShown: false }}
      />
      <CourseStack.Screen
        name="CreateModule"
        component={CreateModuleScreen}
        options={{ title: 'Create Module', headerShown: false }}
      />
      <CourseStack.Screen
        name="AddContent"
        component={AddContentScreen}
        options={{ title: 'Add Content', headerShown: false }}
      />
      <CourseStack.Screen
        name="EditModule"
        component={EditModuleScreen}
        options={{ title: 'Edit Module', headerShown: false }}
      />
      <CourseStack.Screen
        name="ContentView"
        component={ContentViewScreen}
        options={{ title: 'Content', headerShown: false }}
      />
      <CourseStack.Screen
        name="VideoPlayer"
        component={VideoPlayerScreen}
        options={{ title: 'Video', headerShown: false }}
      />
      <CourseStack.Screen
        name="QuizTaking"
        component={QuizTakingScreen}
        options={{ title: 'Quiz', headerShown: false }}
      />
      <CourseStack.Screen
        name="PDFViewer"
        component={PDFViewerScreen}
        options={{ title: 'PDF', headerShown: false }}
      />
      <CourseStack.Screen
        name="SubmissionsList"
        component={SubmissionsListScreen}
        options={{ title: 'Submissions', headerShown: false }}
      />
    </CourseStack.Navigator>
  );
}

// Question Bank Stack Navigator - Only for Instructor/Admin
function QuestionStackNavigator() {
  const { colors } = useTheme();

  return (
    <QuestionStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <QuestionStack.Screen
        name="QuestionBank"
        component={QuestionBankScreen}
        options={{ title: 'Question Bank', headerShown: false }}
      />
      <QuestionStack.Screen
        name="CreateQuestion"
        component={CreateQuestionScreen}
        options={{ title: 'Create Question', headerShown: false }}
      />
      <QuestionStack.Screen
        name="EditQuestion"
        component={EditQuestionScreen}
        options={{ title: 'Edit Question', headerShown: false }}
      />
    </QuestionStack.Navigator>
  );
}

// Scanner Stack Navigator - Only for Instructor/Admin
function ScannerStackNavigator() {
  const { colors } = useTheme();

  return (
    <ScannerStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <ScannerStack.Screen
        name="OpticalFormReader"
        component={OpticalFormReaderScreen}
        options={{ title: 'OMR Scanner', headerShown: false }}
      />
    </ScannerStack.Navigator>
  );
}

// Student Exam Stack Navigator
function StudentExamStackNavigator() {
  const { colors } = useTheme();

  return (
    <ExamStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <ExamStack.Screen
        name="ExamNotifications"
        component={StudentExamNotificationsScreen}
        options={{ title: 'My Exams', headerShown: false }}
      />
    </ExamStack.Navigator>
  );
}

// Instructor Exam Stack Navigator
function InstructorExamStackNavigator() {
  const { colors } = useTheme();

  return (
    <ExamStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <ExamStack.Screen
        name="ExamManagement"
        component={TeacherExamManagementScreen}
        options={{ title: 'Exam Management', headerShown: false }}
      />
      <ExamStack.Screen
        name="CreateExam"
        component={CreateExamScreen}
        options={{ title: 'Create Exam' }}
      />
      <ExamStack.Screen
        name="EditExam"
        component={EditExamScreen}
        options={{ title: 'Edit Exam' }}
      />
      <ExamStack.Screen
        name="AssignExam"
        component={AssignExamScreen}
        options={{ title: 'Assign Exam' }}
      />
      <ExamStack.Screen
        name="OpticalFormReader"
        component={OpticalFormReaderScreen}
        options={{ title: 'OMR Scanner', headerShown: false }}
      />
      <ExamStack.Screen
        name="QuestionSelection"
        component={QuestionSelectionScreen}
        options={{ title: 'Select Questions', headerShown: false }}
      />
    </ExamStack.Navigator>
  );
}

// Profile Stack Navigator
function ProfileStackNavigator() {
  const { colors } = useTheme();

  return (
    <ProfileStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <ProfileStack.Screen
        name="ProfileScreen"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
      <ProfileStack.Screen
        name="EditProfile"
        component={EditProfileScreen}
        options={{ title: 'Edit Profile', headerShown: false }}
      />
      <ProfileStack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Change Password', headerShown: false }}
      />
      <ProfileStack.Screen
        name="ChangeEmail"
        component={ChangeEmailScreen}
        options={{ title: 'Change Email', headerShown: false }}
      />
      <ProfileStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings', headerShown: false }}
      />
    </ProfileStack.Navigator>
  );
}

// Admin Stack Navigator - Only for Admins
function AdminStackNavigator() {
  const { colors } = useTheme();

  return (
    <AdminStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.error },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <AdminStack.Screen
        name="AdminDashboard"
        component={AdminDashboardScreen}
        options={{ title: 'Admin Panel', headerShown: false }}
      />
    </AdminStack.Navigator>
  );
}

// Grades Stack Navigator - Student only (read-only view)
function GradesStackNavigator() {
  const { colors } = useTheme();

  return (
    <GradesStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: 'bold' },
      }}
    >
      <GradesStack.Screen
        name="MyGrades"
        component={MyGradesScreen}
        options={{ title: 'My Grades', headerShown: false }}
      />
    </GradesStack.Navigator>
  );
}

// Admin Tab Navigator - Full privileges
function AdminTabNavigator() {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        tabBarActiveTintColor: colors.error,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 8,
          paddingBottom: 8,
          height: 65,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 4,
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={InstructorHomeStackNavigator}
        options={{ tabBarLabel: t('tabs.home') }}
      />
      <Tab.Screen
        name="Admin"
        component={AdminStackNavigator}
        options={{ tabBarLabel: 'Admin' }}
      />
      <Tab.Screen
        name="Courses"
        component={InstructorCourseStackNavigator}
        options={{ tabBarLabel: t('tabs.courses') }}
      />
      <Tab.Screen
        name="Scanner"
        component={ScannerStackNavigator}
        options={{ tabBarLabel: t('tabs.scanner') }}
      />
      <Tab.Screen
        name="Exams"
        component={InstructorExamStackNavigator}
        options={{ tabBarLabel: t('tabs.exams') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
        options={{ tabBarLabel: t('tabs.profile') }}
      />
    </Tab.Navigator>
  );
}


// Instructor Tab Navigator
function InstructorTabNavigator() {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 8,
          paddingBottom: 8,
          height: 65,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 4,
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={InstructorHomeStackNavigator}
        options={{ tabBarLabel: t('tabs.home') }}
      />
      <Tab.Screen
        name="Courses"
        component={InstructorCourseStackNavigator}
        options={{ tabBarLabel: t('tabs.courses') }}
      />
      <Tab.Screen
        name="Questions"
        component={QuestionStackNavigator}
        options={{ tabBarLabel: 'Q.Bank' }}
      />
      <Tab.Screen
        name="Scanner"
        component={ScannerStackNavigator}
        options={{ tabBarLabel: t('tabs.scanner') }}
      />
      <Tab.Screen
        name="Exams"
        component={InstructorExamStackNavigator}
        options={{ tabBarLabel: t('tabs.exams') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
        options={{ tabBarLabel: t('tabs.profile') }}
      />
    </Tab.Navigator>
  );
}

// Student Tab Navigator
function StudentTabNavigator() {
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 8,
          paddingBottom: 8,
          height: 65,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 4,
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={StudentHomeStackNavigator}
        options={{ tabBarLabel: t('tabs.home') }}
      />
      <Tab.Screen
        name="Courses"
        component={StudentCourseStackNavigator}
        options={{ tabBarLabel: t('tabs.courses') }}
      />
      <Tab.Screen
        name="Grades"
        component={GradesStackNavigator}
        options={{ tabBarLabel: t('tabs.grades') }}
      />
      <Tab.Screen
        name="Exams"
        component={StudentExamStackNavigator}
        options={{ tabBarLabel: t('tabs.exams') }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
        options={{ tabBarLabel: t('tabs.profile') }}
      />
    </Tab.Navigator>
  );
}

// Main Tab Navigator - Switches based on user role
export default function TabNavigator() {
  const { user, isInstructor, isAdmin } = useAuth();

  // Check user role
  const userRole = user?.roles?.[0]?.name || 'student';

  // Admin gets full privileges including admin panel
  if (isAdmin || ['super_admin', 'admin'].includes(userRole)) {
    return <AdminTabNavigator />;
  }

  // Instructor/Assistant roles get instructor access
  const isInstructorRole = ['instructor', 'assistant'].includes(userRole) || isInstructor;
  if (isInstructorRole) {
    return <InstructorTabNavigator />;
  }

  // Students and guests get limited access
  return <StudentTabNavigator />;
}

const styles = StyleSheet.create({
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
});

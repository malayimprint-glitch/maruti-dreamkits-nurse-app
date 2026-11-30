import type { ComponentType } from 'react';
import { Redirect, Route, Switch } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { LanguageProvider } from '@/context/language-context';
import {
  DocumentsRequiredPage,
  HowItWorksPage,
  WelcomePage,
} from '@/pages/public/LandingPages';
import { LoginPage, RegisterPage } from '@/pages/public/AuthPages';
import { NurseDashboardPage } from '@/pages/nurse/NurseDashboardPage';
import { NurseProfilePage } from '@/pages/nurse/NurseProfilePage';
import {
  NurseDocumentsPage,
  NursePolicePage,
  NurseReviewSubmitPage,
  NurseScreeningPage,
} from '@/pages/nurse/NurseVerificationPages';
import {
  NurseDutiesPage,
  NurseVerifiedBadgePage,
} from '@/pages/nurse/NurseBadgeAndDutiesPages';
import {
  NurseCommunityPage,
  NurseHelpPage,
  NurseNotificationsPage,
} from '@/pages/nurse/NurseCommunityAndSupportPages';
import {
  AdminApplicationsPage,
  AdminDashboardPage,
} from '@/pages/admin/AdminDashboardAndListPages';
import { AdminApplicationDetailPage } from '@/pages/admin/AdminApplicationDetailPage';
import { AdminDutiesPage } from '@/pages/admin/AdminDutiesPage';
import NotFound from '@/pages/not-found';

function ProtectedRoute({
  component: Component,
  role,
}: {
  component: ComponentType;
  role: 'nurse' | 'admin';
}) {
  const { user } = useAuth();
  if (!user) return <Redirect to="/login" />;
  if (user.role !== role) {
    return <Redirect to={user.role === 'admin' ? '/admin/dashboard' : '/nurse/dashboard'} />;
  }
  return <Component />;
}

function AppRoutes() {
  return (
    <Switch>
      {/* Public Routes */}
      <Route path="/" component={WelcomePage} />
      <Route path="/how-it-works" component={HowItWorksPage} />
      <Route path="/documents-required" component={DocumentsRequiredPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/login" component={LoginPage} />

      {/* Nurse Portal Routes */}
      <Route path="/nurse/dashboard">{() => <ProtectedRoute role="nurse" component={NurseDashboardPage} />}</Route>
      <Route path="/nurse/profile">{() => <ProtectedRoute role="nurse" component={NurseProfilePage} />}</Route>
      <Route path="/nurse/documents">{() => <ProtectedRoute role="nurse" component={NurseDocumentsPage} />}</Route>
      <Route path="/nurse/police-verification">{() => <ProtectedRoute role="nurse" component={NursePolicePage} />}</Route>
      <Route path="/nurse/screening">{() => <ProtectedRoute role="nurse" component={NurseScreeningPage} />}</Route>
      <Route path="/nurse/review-submit">{() => <ProtectedRoute role="nurse" component={NurseReviewSubmitPage} />}</Route>
      <Route path="/nurse/verified-badge">{() => <ProtectedRoute role="nurse" component={NurseVerifiedBadgePage} />}</Route>
      <Route path="/nurse/duties">{() => <ProtectedRoute role="nurse" component={NurseDutiesPage} />}</Route>
      <Route path="/nurse/community">{() => <ProtectedRoute role="nurse" component={NurseCommunityPage} />}</Route>
      <Route path="/nurse/notifications">{() => <ProtectedRoute role="nurse" component={NurseNotificationsPage} />}</Route>
      <Route path="/nurse/help">{() => <ProtectedRoute role="nurse" component={NurseHelpPage} />}</Route>

      {/* Admin Portal Routes */}
      <Route path="/admin/dashboard">{() => <ProtectedRoute role="admin" component={AdminDashboardPage} />}</Route>
      <Route path="/admin/applications">{() => <ProtectedRoute role="admin" component={AdminApplicationsPage} />}</Route>
      <Route path="/admin/applications/:userId">{() => <ProtectedRoute role="admin" component={AdminApplicationDetailPage} />}</Route>
      <Route path="/admin/duties">{() => <ProtectedRoute role="admin" component={AdminDutiesPage} />}</Route>
      <Route path="/admin/community">{() => <ProtectedRoute role="admin" component={NurseCommunityPage} />}</Route>

      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
